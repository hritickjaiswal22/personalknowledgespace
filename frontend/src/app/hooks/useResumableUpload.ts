// hooks/useResumableUpload.ts
import { useCallback, useRef, useState } from "react";
import {
  startResumableUpload,
  type UploadHandle,
  type UploadProgress,
} from "@/lib/upload-client";

export type UploadStatus =
  | "idle"
  | "hashing"
  | "registering"
  | "uploading"
  | "paused"
  | "completing"
  | "duplicate"
  | "done"
  | "error"
  | "aborted";

export function useResumableUpload() {
  const [status, setStatus] = useState<UploadStatus>("idle");
  const [progress, setProgress] = useState<UploadProgress | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [duplicateAssetId, setDuplicateAssetId] = useState<string | null>(null);
  const handleRef = useRef<UploadHandle | null>(null);

  const start = useCallback(async (file: File, accessToken: string) => {
    setError(null);
    setDuplicateAssetId(null);
    setProgress(null);

    const handle = startResumableUpload({
      file,
      accessToken,
      supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL!,
      bucket: "assets",
      onStatusChange: (s) => setStatus(s as UploadStatus),
      onProgress: setProgress,
      onDuplicate: setDuplicateAssetId,
    });

    handleRef.current = handle;

    try {
      await handle.promise;
    } catch (e: any) {
      setError(e?.message ?? "Upload failed");
      setStatus("error");
    }
  }, []);

  const pause = useCallback(() => handleRef.current?.pause(), []);
  const resume = useCallback(() => handleRef.current?.resume(), []);
  const abort = useCallback(() => handleRef.current?.abort(), []);

  return {
    status,
    progress,
    error,
    duplicateAssetId,
    start,
    pause,
    resume,
    abort,
  };
}
