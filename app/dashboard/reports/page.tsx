import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { BarChart3, Boxes, ClipboardList, FolderKanban, TrendingUp, AlertTriangle, Download, Wallet } from "lucide-react";
import { getActiveOrganization } from "@/lib/db/queries/organizations";
import { getAnalyticsData } from "@/lib/db/queries/analytics";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { FinanceTrendChart, ProcurementTrendChart, InventoryCategoryChart } from "@/components/dashboard/analytics-charts";

export const instant = false;
type Props = { searchParams: Promise<{ organization?: string; fromDate?: string; toDate?: string; currencyCode?: string }> };
const dateString = (date: Date) => date.toISOString().slice(0,10);
const money = (amount: string | number, currency: string) => new Intl.NumberFormat("id-ID", { style:"currency", currency, maximumFractionDigits:0 }).format(Number(amount));
const validDate = (value?: string) => !!value && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value));
const statusLabel: Record<string,string> = { draft:"Draft", submitted:"Submitted", approved:"Approved", ordered:"Ordered", partiallyReceived:"Partially received", received:"Received", cancelled:"Cancelled" };

export default async function AnalyticsPage({searchParams}:Props) {
  await connection();
  const params=await searchParams;
  if(!params.organization) redirect("/dashboard");
  const organization=await getActiveOrganization(params.organization);
  if(!organization) redirect("/dashboard");
  const today=new Date();
  const fromDefault=dateString(new Date(today.getFullYear(),0,1));
  const toDefault=dateString(today);
  const fromDate=validDate(params.fromDate)?params.fromDate!:fromDefault;
  const toDate=validDate(params.toDate)?params.toDate!:toDefault;
  if(fromDate>toDate) redirect(`/dashboard/reports?organization=${organization.slug}`);
  const currencyCode=(params.currencyCode??"IDR").toUpperCase();
  const currency=["IDR","USD","EUR","SGD","MYR"].includes(currencyCode)?currencyCode:"IDR";
  const data=await getAnalyticsData(organization.id,{fromDate,toDate,currencyCode:currency});
  const revenue=data.financeTrend.reduce((sum,row)=>sum+Number(row.revenue),0);
  const expenses=data.financeTrend.reduce((sum,row)=>sum+Number(row.expenses),0);
  const net=revenue-expenses;
  const kpis=[
    {label:"Revenue",value:money(revenue,currency),icon:TrendingUp,detail:`Journal entries · ${currency}`},
    {label:"Expenses",value:money(expenses,currency),icon:Wallet,detail:`Journal entries · ${currency}`},
    {label:"Net Result",value:money(net,currency),icon:BarChart3,detail:"Revenue minus expenses"},
    {label:"Purchase Orders",value:data.procurement.total.toLocaleString("id-ID"),icon:ClipboardList,detail:"Orders created in selected period"},
    {label:"Active Inventory",value:data.inventory.active.toLocaleString("id-ID"),icon:Boxes,detail:`${data.inventory.outOfStock} active items out of stock`},
    {label:"Active Projects",value:data.projects.active.toLocaleString("id-ID"),icon:FolderKanban,detail:`${data.projects.averageProgress}% average progress`},
  ];
  return <div className="mx-auto w-full max-w-7xl space-y-7 p-6 lg:p-8">
    <div className="flex flex-wrap items-start justify-between gap-4"><div><p className="text-sm text-muted-foreground">Reports & Analytics / {organization.name}</p><h1 className="text-2xl font-semibold">Reporting & Analytics</h1><p className="mt-1 text-sm text-muted-foreground">Operational and financial performance based on live organization data.</p></div><Link href={`/dashboard/finance/reports?organization=${organization.slug}`} className="text-sm font-medium text-primary hover:underline">Open Financial Reports →</Link></div>
    <Card className="shadow-none"><CardContent className="p-4"><form method="get" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_150px_auto_auto] lg:items-end">
      <input type="hidden" name="organization" value={organization.slug}/>
      <div><label htmlFor="fromDate" className="mb-1 block text-xs font-medium text-muted-foreground">From date</label><input id="fromDate" name="fromDate" type="date" required defaultValue={fromDate} className="h-10 w-full rounded-md border bg-background px-3 text-sm"/></div>
      <div><label htmlFor="toDate" className="mb-1 block text-xs font-medium text-muted-foreground">To date</label><input id="toDate" name="toDate" type="date" required defaultValue={toDate} className="h-10 w-full rounded-md border bg-background px-3 text-sm"/></div>
      <div><label htmlFor="currencyCode" className="mb-1 block text-xs font-medium text-muted-foreground">Finance currency</label><select id="currencyCode" name="currencyCode" defaultValue={currency} className="h-10 w-full rounded-md border bg-background px-3 text-sm">{["IDR","USD","EUR","SGD","MYR"].map(c=><option key={c}>{c}</option>)}</select></div>
      <button type="submit" className="h-10 rounded-md bg-blue-600 px-4 text-sm font-medium text-white hover:bg-blue-700">Apply Filters</button>
      <a href={`/dashboard/reports/export?organization=${organization.slug}&fromDate=${fromDate}&toDate=${toDate}&currencyCode=${currency}`} className="inline-flex h-10 items-center justify-center gap-2 rounded-md border px-4 text-sm font-medium hover:bg-muted"><Download className="h-4 w-4"/>Export CSV</a>
    </form></CardContent></Card>
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{kpis.map(k=>{const Icon=k.icon;return <Card key={k.label} className="shadow-none"><CardContent className="flex items-start justify-between p-5"><div><p className="text-sm text-muted-foreground">{k.label}</p><p className="mt-2 text-xl font-semibold">{k.value}</p><p className="mt-1 text-xs text-muted-foreground">{k.detail}</p></div><Icon className="h-5 w-5 text-muted-foreground"/></CardContent></Card>;})}</div>
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1.6fr)_minmax(320px,1fr)]">
      <Card className="shadow-none"><CardHeader><CardTitle className="text-base">Financial Performance</CardTitle><p className="text-sm text-muted-foreground">Revenue and expenses by month from posted journal entries.</p></CardHeader><CardContent><FinanceTrendChart data={data.financeTrend}/></CardContent></Card>
      <Card className="shadow-none"><CardHeader><CardTitle className="text-base">Inventory by Category</CardTitle><p className="text-sm text-muted-foreground">Active item counts by category.</p></CardHeader><CardContent><InventoryCategoryChart data={data.inventory.categories}/></CardContent></Card>
    </div>
    <div className="grid gap-6 xl:grid-cols-2">
      <Card className="shadow-none"><CardHeader><CardTitle className="text-base">Procurement Activity</CardTitle><p className="text-sm text-muted-foreground">Purchase orders created by month.</p></CardHeader><CardContent><ProcurementTrendChart data={data.purchaseTrend}/><div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">{Object.entries(data.procurement).filter(([key])=>key!=="total").map(([key,value])=><div key={key} className="rounded-md bg-slate-50 p-3"><p className="text-xs text-muted-foreground">{statusLabel[key]??key}</p><p className="mt-1 text-lg font-semibold">{value}</p></div>)}</div></CardContent></Card>
      <Card className="shadow-none"><CardHeader><CardTitle className="text-base">Project Delivery</CardTitle><p className="text-sm text-muted-foreground">Project and task status within the selected creation period.</p></CardHeader><CardContent className="space-y-4">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">{[{label:"Projects",value:data.projects.total},{label:"Completed",value:data.projects.completed},{label:"Overdue",value:data.projects.overdue},{label:"Avg. Progress",value:`${data.projects.averageProgress}%`}].map(x=><div key={x.label} className="rounded-md bg-slate-50 p-3"><p className="text-xs text-muted-foreground">{x.label}</p><p className="mt-1 text-lg font-semibold">{x.value}</p></div>)}</div>
        <div><div className="mb-2 flex items-center justify-between text-sm"><span className="font-medium">Task completion</span><span className="text-muted-foreground">{data.projects.tasks.completed} / {data.projects.tasks.total}</span></div><div className="h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-blue-600" style={{width:`${data.projects.tasks.total?data.projects.tasks.completed/data.projects.tasks.total*100:0}%`}}/></div></div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">{Object.entries(data.projects.tasks).filter(([key])=>key!=="total").map(([key,value])=><div key={key} className="flex justify-between rounded-md border px-3 py-2 text-sm"><span className="capitalize text-muted-foreground">{key.replace(/([A-Z])/g," $1")}</span><strong>{value}</strong></div>)}</div>
        <div className="flex items-center gap-2 text-xs text-amber-700"><AlertTriangle className="h-4 w-4"/>{data.projects.overdue} projects have passed their due date.</div>
      </CardContent></Card>
    </div>
    <Card className="shadow-none"><CardHeader><CardTitle className="text-base">Inventory Snapshot</CardTitle><p className="text-sm text-muted-foreground">Current stock levels; quantities are not monetary inventory valuation.</p></CardHeader><CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"><div><p className="text-xs text-muted-foreground">Total Items</p><p className="mt-1 text-2xl font-semibold">{data.inventory.total}</p></div><div><p className="text-xs text-muted-foreground">Active Items</p><p className="mt-1 text-2xl font-semibold">{data.inventory.active}</p></div><div><p className="text-xs text-muted-foreground">Out of Stock</p><p className="mt-1 text-2xl font-semibold">{data.inventory.outOfStock}</p></div><div><p className="text-xs text-muted-foreground">Total Units on Hand</p><p className="mt-1 text-2xl font-semibold">{data.inventory.totalQuantity.toLocaleString("id-ID")}</p></div></CardContent></Card>
    <p className="text-xs text-muted-foreground">Financial totals include only journal entries in the selected currency. No foreign-exchange conversion is applied. Procurement totals represent order counts, not purchase value. Project period filters use project, task, and milestone creation dates; overdue projects are checked against today.</p>
  </div>;
}
