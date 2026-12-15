"use client";

import {
  ResponsiveContainer, CartesianGrid, XAxis, YAxis, Tooltip, Legend,
  BarChart, Bar, LineChart, Line, PieChart, Pie, Cell,
} from "recharts";

type FinancePoint = { month: string; revenue: string; expenses: string };
type PurchasePoint = { month: string; total: number };
type CategoryPoint = { category: string; total: number; quantity: number };
const palette = ["#2563eb", "#0d9488", "#d97706", "#7c3aed", "#e11d48", "#64748b", "#0891b2"];
const compact = (value: number) => new Intl.NumberFormat("id-ID", { notation: "compact", maximumFractionDigits: 1 }).format(value);
const monthLabel = (month: string) => {
  const [year, number] = month.split("-");
  return new Date(Number(year), Number(number) - 1, 1).toLocaleDateString("id-ID", { month: "short", year: "2-digit" });
};

export function FinanceTrendChart({ data }: { data: FinancePoint[] }) {
  const formatted = data.map(row => ({ ...row, label: monthLabel(row.month), revenue: Number(row.revenue), expenses: Number(row.expenses) }));
  return <div className="h-80 w-full">
    {formatted.length ? <ResponsiveContainer width="100%" height="100%"><LineChart data={formatted} margin={{ top: 12, right: 12, left: 4, bottom: 4 }}>
      <CartesianGrid strokeDasharray="3 3" vertical={false}/><XAxis dataKey="label" tickLine={false} axisLine={false}/><YAxis tickFormatter={compact} tickLine={false} axisLine={false}/><Tooltip formatter={(v) => new Intl.NumberFormat("id-ID",{style:"currency",currency:"IDR",maximumFractionDigits:0}).format(Number(v))}/><Legend/><Line type="monotone" dataKey="revenue" name="Revenue" stroke="#2563eb" strokeWidth={2.5} dot={false}/><Line type="monotone" dataKey="expenses" name="Expenses" stroke="#d97706" strokeWidth={2.5} dot={false}/>
    </LineChart></ResponsiveContainer> : <EmptyChart/>}
  </div>;
}
export function ProcurementTrendChart({ data }: { data: PurchasePoint[] }) {
  const formatted = data.map(row => ({ ...row, label: monthLabel(row.month) }));
  return <div className="h-72 w-full">
    {formatted.length ? <ResponsiveContainer width="100%" height="100%"><BarChart data={formatted} margin={{ top: 12, right: 12, left: 4, bottom: 4 }}><CartesianGrid strokeDasharray="3 3" vertical={false}/><XAxis dataKey="label" tickLine={false} axisLine={false}/><YAxis allowDecimals={false} tickLine={false} axisLine={false}/><Tooltip/><Bar dataKey="total" name="Purchase Orders" fill="#2563eb" radius={[5,5,0,0]}/></BarChart></ResponsiveContainer> : <EmptyChart/>}
  </div>;
}
export function InventoryCategoryChart({ data }: { data: CategoryPoint[] }) {
  return <div className="h-72 w-full">
    {data.length ? <ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={data} dataKey="total" nameKey="category" cx="50%" cy="50%" outerRadius={92} innerRadius={48} paddingAngle={2}>{data.map((entry,index)=><Cell key={entry.category} fill={palette[index%palette.length]}/>)}</Pie><Tooltip/><Legend verticalAlign="bottom" height={40}/></PieChart></ResponsiveContainer> : <EmptyChart/>}
  </div>;
}
function EmptyChart() { return <div className="flex h-full items-center justify-center text-sm text-muted-foreground">No data available for this period.</div>; }
