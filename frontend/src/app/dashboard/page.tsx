import { Suspense } from "react";
import DashboardContent from "./dashboard-content"; // Move your current page logic here
import { DashboardSkeleton } from "./skeleton"; // A simple loading fallback

export default function DashboardPage() {
  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <DashboardContent />
    </Suspense>
  );
}
