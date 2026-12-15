import { redirect } from "next/navigation";
import { connection } from "next/server";
import DashboardHeader from "@/components/dashboard/dashboard-header";
import Link from "next/link";
import { getAnalyticsData } from "@/lib/db/queries/analytics";
import { FinanceTrendChart } from "@/components/dashboard/analytics-charts";

import {
  getActiveOrganization,
  getUserOrganizations,
} from "@/lib/db/queries/organizations";

import {
  BarChart3, Boxes, FolderKanban, Wallet,
} from "lucide-react";

export const instant = false;

type DashboardPageProps = {
  searchParams: Promise<{
    organization?: string;
  }>;
};

export default async function DashboardPage({
  searchParams,
}: DashboardPageProps) {
  await connection();

  const params = await searchParams;

  let selectedOrganization = params.organization
    ? await getActiveOrganization(params.organization)
    : null;

  // If no valid organization is selected, get the user's organizations.
  if (!selectedOrganization) {
    const organizations = await getUserOrganizations();

    if (organizations.length === 0) {
      redirect("/dashboard/onboarding");
    }

    selectedOrganization = organizations[0];
  }

  if (params.organization !== selectedOrganization.slug) {
    redirect(`/dashboard?organization=${selectedOrganization.slug}`);
  }

  const today = new Date();
  const fromDate = `${today.getFullYear()}-01-01`;
  const toDate = today.toISOString().slice(0, 10);
  const analytics = await getAnalyticsData(selectedOrganization.id, { fromDate, toDate, currencyCode: "IDR" });
  const revenue = analytics.financeTrend.reduce((sum, row) => sum + Number(row.revenue), 0);
  const expenses = analytics.financeTrend.reduce((sum, row) => sum + Number(row.expenses), 0);
  const formatMoney = (value: number) => new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(value);

  return (
    <div>
      <DashboardHeader />

      <div className="space-y-8 p-6 lg:p-8">
        <section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <p className="text-sm text-slate-500">
              Current Organization
            </p>

            <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
              {selectedOrganization.name}
            </h1>

            <p className="mt-1 text-sm text-slate-500">
              Here is what is happening across your organization today.
            </p>
          </div>

          <Link href={`/dashboard/reports?organization=${selectedOrganization.slug}`} className="flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white shadow-sm transition hover:bg-blue-700">
            <BarChart3 size={17} />
            View Analytics
          </Link>
        </section>

        <section className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
          {[
            { title: "Revenue (YTD)", value: formatMoney(revenue), detail: "Posted journal entries", icon: Wallet },
            { title: "Expenses (YTD)", value: formatMoney(expenses), detail: "Posted journal entries", icon: Wallet },
            { title: "Inventory Items", value: analytics.inventory.total.toLocaleString("id-ID"), detail: `${analytics.inventory.outOfStock} active items out of stock`, icon: Boxes },
            { title: "Active Projects", value: analytics.projects.active.toLocaleString("id-ID"), detail: `${analytics.projects.averageProgress}% average progress`, icon: FolderKanban },
          ].map((stat) => { const Icon = stat.icon; return <div key={stat.title} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"><div className="flex items-center justify-between"><p className="text-sm font-medium text-slate-500">{stat.title}</p><Icon size={19} className="text-slate-500"/></div><h2 className="mt-4 text-2xl font-bold tracking-tight text-slate-900">{stat.value}</h2><p className="mt-2 text-xs text-slate-400">{stat.detail}</p></div>; })}
        </section>

        <section className="grid gap-6 xl:grid-cols-3">
          <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm xl:col-span-2">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-semibold text-slate-900">
                  Business Overview
                </h2>

                <p className="mt-1 text-sm text-slate-500">
                  Revenue and expenses from posted journal entries · IDR
                </p>
              </div>
              <span className="text-xs text-slate-500">Year to date</span>
            </div>

            <div className="mt-8 h-64">
              <FinanceTrendChart data={analytics.financeTrend} />
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="font-semibold text-slate-900">Operational Snapshot</h2>
            <p className="mt-1 text-sm text-slate-500">Current organization status</p>
            <div className="mt-6 space-y-5">
              <div className="flex items-center justify-between"><span className="text-sm text-slate-600">Purchase Orders</span><strong className="text-lg">{analytics.procurement.total}</strong></div>
              <div className="flex items-center justify-between"><span className="text-sm text-slate-600">Received Orders</span><strong className="text-lg">{analytics.procurement.received}</strong></div>
              <div className="flex items-center justify-between"><span className="text-sm text-slate-600">Tasks Completed</span><strong className="text-lg">{analytics.projects.tasks.completed}</strong></div>
              <div className="flex items-center justify-between"><span className="text-sm text-slate-600">Overdue Projects</span><strong className="text-lg">{analytics.projects.overdue}</strong></div>
              <div className="flex items-center justify-between"><span className="text-sm text-slate-600">Units on Hand</span><strong className="text-lg">{analytics.inventory.totalQuantity.toLocaleString("id-ID")}</strong></div>
            </div>
            <Link href={`/dashboard/reports?organization=${selectedOrganization.slug}`} className="mt-6 inline-flex text-sm font-medium text-blue-600 hover:underline">View detailed reports →</Link>
          </div>
        </section>
      </div>
    </div>
  );
}