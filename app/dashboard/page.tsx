import { redirect } from "next/navigation";
import { connection } from "next/server";
import DashboardHeader from "@/components/dashboard/dashboard-header";
import Link from "next/link";
import { getAnalyticsData } from "@/lib/db/queries/analytics";
import { FinanceTrendChart } from "@/components/dashboard/analytics-charts";
import { getBusinessDateString } from "@/lib/date";

import {
  getActiveOrganization,
  getUserOrganizations,
} from "@/lib/db/queries/organizations";

import {
  BarChart3,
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

  const today = getBusinessDateString();
  const fromDate = `${today.slice(0, 4)}-01-01`;
  const toDate = today;
  const analytics = await getAnalyticsData(selectedOrganization.id, { fromDate, toDate, currencyCode: "IDR" });
  const revenue = analytics.financeTrend.reduce((sum, row) => sum + Number(row.revenue), 0);
  const expenses = analytics.financeTrend.reduce((sum, row) => sum + Number(row.expenses), 0);
  const formatMoney = (value: number) => new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(value);

  return (
    <div>
      <DashboardHeader />

      <div className="nx-page">
        <section className="nx-page-head">
          <div>
            <p className="nx-page-kicker">Organization overview</p>
            <h1 className="nx-page-title">{selectedOrganization.name}</h1>
            <p className="nx-page-description">Current business activity across your workspace.</p>
          </div>
          <Link href={`/dashboard/reports?organization=${selectedOrganization.slug}`} className="nx-action-link"><BarChart3 size={15}/> View reports</Link>
        </section>

        <section className="nx-metric-grid" aria-label="Business summary">
          {[
            { title: "Revenue · YTD", value: formatMoney(revenue), detail: "Posted journal entries" },
            { title: "Expenses · YTD", value: formatMoney(expenses), detail: "Posted journal entries" },
            { title: "Inventory items", value: analytics.inventory.total.toLocaleString("id-ID"), detail: `${analytics.inventory.outOfStock} out of stock` },
            { title: "Active projects", value: analytics.projects.active.toLocaleString("id-ID"), detail: `${analytics.projects.averageProgress}% average progress` },
          ].map((stat) => <article key={stat.title} className="nx-metric"><p className="nx-metric-label">{stat.title}</p><p className="nx-metric-value">{stat.value}</p><p className="nx-metric-detail">{stat.detail}</p></article>)}
        </section>

        <section className="nx-dashboard-grid">
          <div className="nx-panel">
            <div className="nx-panel-heading"><div><h2 className="nx-panel-title">Financial activity</h2><p className="nx-panel-subtitle">Revenue and expenses from posted journal entries · IDR</p></div><span className="nx-page-kicker">Year to date</span></div>
            <div className="nx-chart-wrap"><FinanceTrendChart data={analytics.financeTrend} /></div>
          </div>
          <div className="nx-panel">
            <div className="nx-panel-heading"><div><h2 className="nx-panel-title">Operational summary</h2><p className="nx-panel-subtitle">Records across this organization</p></div></div>
            <div className="nx-snapshot">
              <div className="nx-snapshot-row"><span>Purchase orders</span><strong>{analytics.procurement.total}</strong></div>
              <div className="nx-snapshot-row"><span>Received orders</span><strong>{analytics.procurement.received}</strong></div>
              <div className="nx-snapshot-row"><span>Tasks completed</span><strong>{analytics.projects.tasks.completed}</strong></div>
              <div className="nx-snapshot-row"><span>Overdue projects</span><strong>{analytics.projects.overdue}</strong></div>
              <div className="nx-snapshot-row"><span>Units on hand</span><strong>{analytics.inventory.totalQuantity.toLocaleString("id-ID")}</strong></div>
            </div>
            <Link href={`/dashboard/reports?organization=${selectedOrganization.slug}`} className="nx-panel-link">Open detailed reports <span aria-hidden="true">→</span></Link>
          </div>
        </section>
      </div>
    </div>
  );
}