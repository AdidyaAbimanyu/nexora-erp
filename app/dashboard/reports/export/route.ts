import { NextRequest, NextResponse } from "next/server";
import { getActiveOrganization } from "@/lib/db/queries/organizations";
import { getAnalyticsData } from "@/lib/db/queries/analytics";

function csvCell(value: unknown) {
  const text = String(value ?? "");
  return `"${text.replace(/"/g, '""')}"`;
}
function csvRow(values: unknown[]) { return values.map(csvCell).join(","); }
function validDate(value: string | null): value is string {
  return !!value && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value));
}

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const slug = params.get("organization");
  const fromDate = params.get("fromDate");
  const toDate = params.get("toDate");
  const currencyCode = (params.get("currencyCode") || "IDR").toUpperCase();
  if (!slug || !validDate(fromDate) || !validDate(toDate) || fromDate > toDate) {
    return NextResponse.json({ error: "Invalid report filters." }, { status: 400 });
  }
  if (!["IDR","USD","EUR","SGD","MYR"].includes(currencyCode)) {
    return NextResponse.json({ error: "Unsupported currency." }, { status: 400 });
  }
  const organization = await getActiveOrganization(slug);
  if (!organization) return NextResponse.json({ error: "Organization not found." }, { status: 404 });
  const data = await getAnalyticsData(organization.id, { fromDate, toDate, currencyCode });
  const rows: string[] = [
    csvRow(["Nexora ERP - Reporting & Analytics"]),
    csvRow(["Organization", organization.name]),
    csvRow(["Period", fromDate, toDate]),
    csvRow(["Finance Currency", currencyCode]),
    "",
    csvRow(["FINANCIAL PERFORMANCE"]),
    csvRow(["Month","Revenue","Expenses","Net Result"]),
    ...data.financeTrend.map(row => csvRow([row.month,row.revenue,row.expenses,Number(row.revenue)-Number(row.expenses)])),
    "",
    csvRow(["PROCUREMENT BY MONTH"]),
    csvRow(["Month","Purchase Orders"]),
    ...data.purchaseTrend.map(row => csvRow([row.month,row.total])),
    "",
    csvRow(["PROCUREMENT STATUS"]),
    csvRow(["Status","Count"]),
    ...Object.entries(data.procurement).map(([key,value]) => csvRow([key,value])),
    "",
    csvRow(["INVENTORY BY CATEGORY"]),
    csvRow(["Category","Item Count","Quantity"]),
    ...data.inventory.categories.map(row => csvRow([row.category,row.total,row.quantity])),
    "",
    csvRow(["INVENTORY SUMMARY"]),
    csvRow(["Metric","Value"]),
    ...Object.entries({
      totalItems:data.inventory.total,activeItems:data.inventory.active,inactiveItems:data.inventory.inactive,
      activeItemsOutOfStock:data.inventory.outOfStock,totalUnitsOnHand:data.inventory.totalQuantity,
    }).map(([key,value]) => csvRow([key,value])),
    "",
    csvRow(["PROJECT SUMMARY"]),
    csvRow(["Metric","Value"]),
    ...Object.entries({
      totalProjects:data.projects.total,activeProjects:data.projects.active,completedProjects:data.projects.completed,
      overdueProjects:data.projects.overdue,averageProgressPercent:data.projects.averageProgress,
      totalTasks:data.projects.tasks.total,completedTasks:data.projects.tasks.completed,
      totalMilestones:data.projects.milestones.total,completedMilestones:data.projects.milestones.completed,
    }).map(([key,value]) => csvRow([key,value])),
  ];
  const csv = "\uFEFF" + rows.join("\r\n");
  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="nexora-analytics-${fromDate}-to-${toDate}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
