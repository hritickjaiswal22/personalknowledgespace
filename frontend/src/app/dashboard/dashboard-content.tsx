// frontend/app/dashboard/page.tsx (updated)
import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";

import ResumableUploader from "@/app/components/uploader";

export default async function DashboardPage() {
  const supabase = await createClient();
  const {
    data: { session },
  } = await supabase.auth.getSession();

  if (!session) {
    redirect("/login");
  }

  // Forward the access token to your FastAPI backend
  const res = await fetch("http://localhost:8000/api/me", {
    headers: {
      Authorization: `Bearer ${session.access_token}`,
    },
    // Disable Next.js caching for user-specific data
    cache: "no-store",
  });

  const backendUser = res.ok ? await res.json() : null;

  return (
    <div>
      <h1>Welcome, {session.user.email}</h1>
      <p>FastAPI User ID: {backendUser?.user_id}</p>

      <ResumableUploader />
    </div>
  );
}
