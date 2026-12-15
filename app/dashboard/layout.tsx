import { Suspense } from "react";
import { connection } from "next/server";

import Sidebar from "@/components/layout/sidebar";
import MobileSidebar from "@/components/layout/mobile-sidebar";
import { requireAuth } from "@/lib/supabase/auth";
import { getUserOrganizations } from "@/lib/db/queries/organizations";

async function AuthenticatedDashboard({
  children,
}: {
  children: React.ReactNode;
}) {
  await connection();
  await requireAuth();
  const organizations = await getUserOrganizations();

  return (
    <div className="nx-dashboard-shell">
      <Sidebar organizations={organizations} />
      <MobileSidebar organizations={organizations} />
      <main className="nx-dashboard-main">
        {children}
      </main>
    </div>
  );
}

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense
      fallback={
        <div className="nx-dashboard-fallback">
          Loading workspace…
        </div>
      }
    >
      <AuthenticatedDashboard>
        {children}
      </AuthenticatedDashboard>
    </Suspense>
  );
}