// components/AssetUploader.tsx
"use client";

import { useResumableUpload } from "@/app/hooks/useResumableUpload";
import { createClient } from "@/lib/supabase/client";

export default function AssetUploader() {
  const {
    status,
    progress,
    error,
    duplicateAssetId,
    start,
    pause,
    resume,
    abort,
  } = useResumableUpload();

  async function onFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    const supabase = createClient();
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    if (!token) {
      alert("Not signed in");
      return;
    }

    start(file, token);
  }

  return (
    <div>
      <input type="file" onChange={onFileChange} />

      <p>Status: {status}</p>

      {progress && (
        <div>
          <progress value={progress.percentage} max={100} />
          <span>{progress.percentage.toFixed(1)}%</span>
        </div>
      )}

      {status === "uploading" && <button onClick={pause}>Pause</button>}
      {status === "paused" && <button onClick={resume}>Resume</button>}
      {(status === "uploading" || status === "paused") && (
        <button onClick={abort}>Cancel</button>
      )}

      {duplicateAssetId && (
        <p>Duplicate detected — using existing asset {duplicateAssetId}</p>
      )}

      {error && <p style={{ color: "red" }}>{error}</p>}
    </div>
  );
}
