import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";

export default async function DashboardContent() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  return (
    <div>
      <h1>Welcome, {user.email}</h1>
      <p>Your User ID: {user.id}</p>
    </div>
  );
}
