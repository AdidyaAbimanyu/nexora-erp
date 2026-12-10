"use client";

import dynamic from "next/dynamic";

const BusinessChart = dynamic(() => import("@/components/dashboard/business-chart"), {
  loading: () => <div className="h-64 animate-pulse rounded-lg bg-slate-100" />,
});

export default function DashboardChart() {
  return <BusinessChart />;
}
