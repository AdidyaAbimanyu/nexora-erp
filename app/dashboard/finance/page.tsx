import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import {
  Wallet, BookOpen, CalendarDays, ReceiptText, FileText,
  CreditCard, ClipboardList, ArrowUpRight, TrendingDown,
} from "lucide-react";
import { getActiveOrganization } from "@/lib/db/queries/organizations";
import { getFinanceOverview, getRecentFinanceExpenses } from "@/lib/db/queries/finance";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export const instant = false;

type Props = { searchParams: Promise<{ organization?: string }> };

const modules = [
  { title: "Chart of Accounts", description: "Manage company financial accounts.", href: "accounts", icon: BookOpen },
  { title: "Financial Periods", description: "Manage open and closed accounting periods.", href: "periods", icon: CalendarDays },
  { title: "Expenses", description: "Record and track company expenses.", href: "expenses", icon: ReceiptText },
  { title: "Invoices", description: "Create customer invoices and monitor balances.", href: "invoices", icon: FileText },
  { title: "Payments", description: "Record incoming invoice payments.", href: "payments", icon: CreditCard },
  { title: "Journal Entries", description: "Review debit and credit transactions.", href: "journal", icon: ClipboardList },
  { title: "Financial Reports", description: "Review account balances and trial balance.", href: "reports", icon: TrendingDown },
];

function rupiah(value: string | number) {
  return new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(Number(value));
}

export default async function FinancePage({ searchParams }: Props) {
  await connection();
  const params = await searchParams;
  if (!params.organization) redirect("/dashboard");
  const organization = await getActiveOrganization(params.organization);
  if (!organization) redirect("/dashboard");

  const [stats, recentExpenses] = await Promise.all([
    getFinanceOverview(organization.id),
    getRecentFinanceExpenses(organization.id),
  ]);
  const orgQuery = `?organization=${encodeURIComponent(organization.slug)}`;
  const cards = [
    { label: "Active Accounts", value: stats.accounts, detail: "Chart of accounts", icon: BookOpen },
    { label: "Open Periods", value: stats.openPeriods, detail: "Available for posting", icon: CalendarDays },
    { label: "Expenses", value: stats.expenses, detail: `${stats.pendingExpenses} awaiting action`, icon: TrendingDown },
    { label: "Outstanding Invoices", value: stats.outstandingInvoices, detail: rupiah(stats.invoiceTotal), icon: FileText },
  ];

  return (
    <div className="mx-auto w-full max-w-7xl space-y-8 p-6 lg:p-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <p className="text-sm text-muted-foreground">Finance / Overview</p>
          <h1 className="text-2xl font-semibold tracking-tight">Finance Management</h1>
          <p className="text-sm text-muted-foreground">Financial overview for {organization.name}.</p>
        </div>
        <Badge variant="outline" className="w-fit">Phase 5</Badge>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map((card) => {
          const Icon = card.icon;
          return <Card key={card.label} className="shadow-none"><CardContent className="flex items-start justify-between p-5">
            <div className="space-y-2"><p className="text-sm font-medium text-muted-foreground">{card.label}</p><p className="text-3xl font-semibold tracking-tight">{card.value.toLocaleString("id-ID")}</p><p className="text-xs text-muted-foreground">{card.detail}</p></div>
            <div className="rounded-lg border bg-muted/40 p-2.5"><Icon className="h-5 w-5 text-muted-foreground" /></div>
          </CardContent></Card>;
        })}
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {modules.map((module) => {
          const Icon = module.icon;
          return <Link key={module.href} href={`/dashboard/finance/${module.href}${orgQuery}`} className="group">
            <Card className="h-full shadow-none transition-colors group-hover:border-slate-400"><CardContent className="flex items-start gap-4 p-5">
              <div className="rounded-lg border bg-muted/40 p-2.5"><Icon className="h-5 w-5 text-muted-foreground" /></div>
              <div className="min-w-0 flex-1"><div className="flex items-center justify-between gap-2"><h2 className="font-semibold">{module.title}</h2><ArrowUpRight className="h-4 w-4 text-muted-foreground transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" /></div><p className="mt-1 text-sm text-muted-foreground">{module.description}</p></div>
            </CardContent></Card>
          </Link>;
        })}
      </div>

      <Card className="shadow-none">
        <CardHeader className="border-b"><CardTitle className="text-base">Recent Expenses</CardTitle></CardHeader>
        {recentExpenses.length === 0 ? <CardContent className="flex min-h-36 flex-col items-center justify-center text-center"><Wallet className="mb-2 h-6 w-6 text-muted-foreground" /><p className="text-sm font-medium">No expenses recorded</p><p className="text-xs text-muted-foreground">Expense records will appear here.</p></CardContent> : <div className="divide-y">{recentExpenses.map((expense) => <div key={expense.id} className="flex flex-col gap-2 px-6 py-4 sm:flex-row sm:items-center sm:justify-between"><div><p className="font-medium">{expense.description}</p><p className="text-xs text-muted-foreground">{expense.number} · {expense.date}</p></div><div className="flex items-center gap-3"><span className="text-sm font-medium">{rupiah(expense.amount)}</span><Badge variant="outline">{expense.status}</Badge></div></div>)}</div>}
      </Card>
    </div>
  );
}