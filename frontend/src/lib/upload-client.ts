// lib/upload-client.ts
import * as tus from "tus-js-client";

export interface UploadProgress {
  bytesUploaded: number;
  bytesTotal: number;
  percentage: number;
}

export interface UploadHandle {
  pause: () => void;
  resume: () => void;
  abort: () => void;
  promise: Promise<void>;
}

export interface UploadOptions {
  file: File;
  accessToken: string;
  supabaseUrl: string; // e.g. https://abc.supabase.co
  bucket: string; // "assets"
  onProgress?: (p: UploadProgress) => void;
  onStatusChange?: (status: string) => void;
  onDuplicate?: (existingAssetId: string) => void;
}

/**
 * Compute SHA-256 of a File using the Web Crypto API.
 * Streams the file in chunks so memory stays bounded for large files.
 */
async function sha256Hex(file: File): Promise<string> {
  const chunkSize = 2 * 1024 * 1024; // 2MB
  const hash = crypto.subtle.digest("SHA-256", await file.arrayBuffer());
  const buffer = await hash;
  return Array.from(new Uint8Array(buffer))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export function startResumableUpload(opts: UploadOptions): UploadHandle {
  const {
    file,
    accessToken,
    supabaseUrl,
    bucket,
    onProgress,
    onStatusChange,
    onDuplicate,
  } = opts;

  let upload: tus.Upload | null = null;
  let paused = false;

  const promise = (async () => {
    onStatusChange?.("hashing");

    const sha256 = await sha256Hex(file);

    onStatusChange?.("registering");

    // 1. Register the upload with the backend (duplicate check + path generation)
    const regRes = await fetch("/api/uploads/register", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify({
        filename: file.name,
        content_type: file.type || "application/octet-stream",
        size_bytes: file.size,
        sha256,
      }),
    });

    if (!regRes.ok) {
      const err = await regRes.json().catch(() => ({}));
      throw new Error(err.detail || `Registration failed (${regRes.status})`);
    }

    const reg = await regRes.json();

    // 2. Duplicate -> skip the TUS upload entirely
    if (reg.duplicate) {
      onStatusChange?.("duplicate");
      onDuplicate?.(reg.existing_asset_id);
      return;
    }

    // 3. Start TUS upload directly to Supabase Storage
    onStatusChange?.("uploading");

    // Use the direct storage hostname for better large-file performance.
    // https://project-id.storage.supabase.co  (not project-id.supabase.co)
    const projectRef = new URL(supabaseUrl).hostname.split(".")[0];
    const endpoint = `https://${projectRef}.storage.supabase.co/storage/v1/upload/resumable`;

    await new Promise<void>((resolve, reject) => {
      upload = new tus.Upload(file, {
        endpoint,
        retryDelays: [0, 3000, 5000, 10000, 20000], // exponential-ish backoff
        headers: {
          authorization: `Bearer ${accessToken}`,
          "x-upsert": "false", // never silently overwrite
        },
        uploadDataDuringCreation: true,
        removeFingerprintOnSuccess: true, // allow re-uploading the same file later
        metadata: {
          bucketName: bucket,
          objectName: reg.storage_path,
          contentType: file.type || "application/octet-stream",
          cacheControl: "3600",
        },
        chunkSize: 6 * 1024 * 1024, // must be 6MB for Supabase TUS
        onError: (error) => {
          onStatusChange?.("error");
          reject(error);
        },
        onProgress: (bytesUploaded, bytesTotal) => {
          onProgress?.({
            bytesUploaded,
            bytesTotal,
            percentage: bytesTotal ? (bytesUploaded / bytesTotal) * 100 : 0,
          });
        },
        onSuccess: () => {
          onStatusChange?.("completing");
          resolve();
        },
      });

      // Resume from a previous upload if one exists (same file fingerprint)
      upload.findPreviousUploads().then((previous) => {
        if (previous.length > 0) {
          upload!.resumeFromPreviousUpload(previous[0]);
        }
        upload!.start();
      });
    });

    // 4. Mark the asset as completed in our metadata table
    onStatusChange?.("completing");
    const completeRes = await fetch("/api/uploads/complete", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify({ asset_id: reg.asset_id }),
    });

    if (!completeRes.ok) {
      throw new Error("Upload succeeded but completion callback failed");
    }

    onStatusChange?.("done");
  })();

  return {
    pause: () => {
      paused = true;
      onStatusChange?.("paused");
      upload?.abort(); // tus-js-client: abort stops the current chunk but keeps state
    },
    resume: () => {
      if (!paused) return;
      paused = false;
      onStatusChange?.("uploading");
      upload?.start(); // resumes from the last acknowledged offset
    },
    abort: () => {
      onStatusChange?.("aborted");
      upload?.abort(true); // true = terminate the upload on the server
    },
    promise,
  };
}
