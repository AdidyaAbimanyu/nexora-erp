import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getActiveOrganization } from "@/lib/db/queries/organizations";
import { getFinanceReportData, getFinanceAccountsByType, getFinanceCashMovement } from "@/lib/db/queries/finance";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export const instant = false;
type Props = { searchParams: Promise<{ organization?: string; cashAccountId?: string }> };
const money = (amount: string) => new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 2 }).format(Number(amount));

export default async function FinanceReportsPage({ searchParams }: Props) {
  await connection();
  const params = await searchParams;
  if (!params.organization) redirect("/dashboard");
  const organization = await getActiveOrganization(params.organization);
  if (!organization) redirect("/dashboard");
  const [report, cashAccounts] = await Promise.all([
    getFinanceReportData(organization.id), getFinanceAccountsByType(organization.id, "asset"),
  ]);
  const selectedCashAccount = params.cashAccountId && cashAccounts.some((account) => account.id === params.cashAccountId) ? params.cashAccountId : "";
  const cashMovement = selectedCashAccount ? await getFinanceCashMovement(organization.id, selectedCashAccount) : null;
  const netProfit = (Number(report.totals.revenue) - Number(report.totals.expenses)).toFixed(2);
  const balanceDifference = (Number(report.totals.assets) - Number(report.totals.liabilities) - Number(report.totals.equity) - Number(netProfit)).toFixed(2);
  const summary = [
    ["Assets", report.totals.assets], ["Liabilities", report.totals.liabilities],
    ["Equity", report.totals.equity], ["Revenue", report.totals.revenue], ["Expenses", report.totals.expenses],
    ["Net Profit / Loss", netProfit], ["Balance Difference", balanceDifference],
  ];
  return <div className="mx-auto w-full max-w-7xl space-y-6 p-6 lg:p-8">
    <div><Link href={`/dashboard/finance?organization=${organization.slug}`} className="text-sm text-muted-foreground hover:underline">Finance /</Link><h1 className="mt-1 text-2xl font-semibold">Financial Reports</h1><p className="text-sm text-muted-foreground">Account balances calculated from posted double-entry journal transactions.</p></div>
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">{summary.map(([label, value]) => <Card key={label} className="shadow-none"><CardContent className="p-5"><p className="text-sm text-muted-foreground">{label}</p><p className="mt-2 text-xl font-semibold">{money(value)}</p></CardContent></Card>)}</div>
    <Card className="shadow-none"><CardHeader className="border-b"><CardTitle className="text-base">Trial Balance</CardTitle></CardHeader><CardContent className="p-0"><Table><TableHeader><TableRow><TableHead>Account Code</TableHead><TableHead>Account Name</TableHead><TableHead>Type</TableHead><TableHead className="text-right">Debit</TableHead><TableHead className="text-right">Credit</TableHead><TableHead className="text-right">Net Balance</TableHead></TableRow></TableHeader><TableBody>{report.trialBalance.length === 0 ? <TableRow><TableCell colSpan={6} className="h-28 text-center text-muted-foreground">No accounts available.</TableCell></TableRow> : report.trialBalance.map((row) => <TableRow key={row.id}><TableCell className="font-mono">{row.accountCode}</TableCell><TableCell className="font-medium">{row.accountName}</TableCell><TableCell className="capitalize">{row.accountType}</TableCell><TableCell className="text-right">{money(row.debit)}</TableCell><TableCell className="text-right">{money(row.credit)}</TableCell><TableCell className="text-right font-medium">{money(row.balance)}</TableCell></TableRow>)}</TableBody></Table></CardContent><div className="flex flex-wrap justify-end gap-6 border-t px-6 py-4 text-sm"><span>Total Debit: <strong>{money(report.totals.debits)}</strong></span><span>Total Credit: <strong>{money(report.totals.credits)}</strong></span></div></Card>
    <Card className="shadow-none"><CardHeader><CardTitle className="text-base">Cash / Bank Movement</CardTitle></CardHeader><CardContent className="space-y-4"><form method="get" className="flex flex-col gap-3 sm:flex-row"><input type="hidden" name="organization" value={organization.slug}/><select name="cashAccountId" defaultValue={selectedCashAccount} className="h-10 min-w-0 flex-1 rounded-md border bg-background px-3 text-sm"><option value="">Select a cash or bank asset account</option>{cashAccounts.map((account) => <option key={account.id} value={account.id}>{account.accountCode} · {account.accountName}</option>)}</select><button type="submit" className="h-10 rounded-md border px-4 text-sm font-medium hover:bg-muted">View Movement</button></form>{cashMovement ? <div className="grid gap-4 sm:grid-cols-4"><div><p className="text-xs text-muted-foreground">Account</p><p className="font-medium">{cashMovement.accountCode} · {cashMovement.accountName}</p></div><div><p className="text-xs text-muted-foreground">Total Debit / Inflow</p><p className="font-semibold">{money(cashMovement.debit)}</p></div><div><p className="text-xs text-muted-foreground">Total Credit / Outflow</p><p className="font-semibold">{money(cashMovement.credit)}</p></div><div><p className="text-xs text-muted-foreground">Net Movement</p><p className="font-semibold">{money(cashMovement.netMovement)}</p></div></div> : <p className="text-sm text-muted-foreground">Select a cash or bank asset account to view its total inflow and outflow from journal entries.</p>}</CardContent></Card>
    <p className="text-xs text-muted-foreground">Profit &amp; Loss, Balance Sheet, and cash movement are derived from posted journal entries. Invoices and expenses are reflected after their workflow posts the corresponding journal. For consolidated reports, use one base currency; foreign-exchange conversion is not implemented yet.</p>
  </div>;
}