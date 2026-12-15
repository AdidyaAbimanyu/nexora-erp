import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getActiveOrganization } from "@/lib/db/queries/organizations";
import { getOrganizationAccess } from "@/lib/auth/authorization";
import { getFinanceJournalEntries, getFinanceAccountsByType, getOpenFinancialPeriods } from "@/lib/db/queries/finance";
import { createFinanceJournalAction } from "@/lib/actions/finance";
import { getBusinessDateString } from "@/lib/date";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export const instant = false;
type Props = { searchParams: Promise<{ organization?: string }> };
const money = (amount: string, currency: string) => new Intl.NumberFormat("id-ID", { style: "currency", currency, maximumFractionDigits: 2 }).format(Number(amount));

export default async function FinanceJournalPage({ searchParams }: Props) {
  await connection();
  const params = await searchParams;
  if (!params.organization) redirect("/dashboard");
  const organization = await getActiveOrganization(params.organization);
  if (!organization) redirect("/dashboard");
  const [entries, accounts, periods, access] = await Promise.all([
    getFinanceJournalEntries(organization.id), getFinanceAccountsByType(organization.id), getOpenFinancialPeriods(organization.id), getOrganizationAccess(organization.id),
  ]);
  const canManage = access.role === "owner";
  return <div className="mx-auto w-full max-w-7xl space-y-6 p-6 lg:p-8">
    <div><Link href={`/dashboard/finance?organization=${organization.slug}`} className="text-sm text-muted-foreground hover:underline">Finance /</Link><h1 className="mt-1 text-2xl font-semibold">Journal Entries</h1><p className="text-sm text-muted-foreground">Double-entry records for finance transactions.</p></div>
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
      <Card className="shadow-none"><CardHeader className="border-b"><CardTitle className="text-base">Journal Ledger ({entries.length})</CardTitle></CardHeader><CardContent className="p-0"><Table><TableHeader><TableRow><TableHead>Entry</TableHead><TableHead>Date / Period</TableHead><TableHead>Description</TableHead><TableHead>Debit</TableHead><TableHead>Credit</TableHead><TableHead className="text-right">Amount</TableHead></TableRow></TableHeader><TableBody>{entries.length === 0 ? <TableRow><TableCell colSpan={6} className="h-28 text-center text-muted-foreground">No journal entries yet.</TableCell></TableRow> : entries.map((entry) => <TableRow key={entry.id}><TableCell className="font-medium">{entry.transactionNumber}<p className="text-xs capitalize text-muted-foreground">{entry.referenceType ?? "manual"}</p></TableCell><TableCell className="whitespace-nowrap">{entry.transactionDate}<p className="text-xs text-muted-foreground">{entry.periodName}</p></TableCell><TableCell>{entry.description}</TableCell><TableCell>{entry.debitCode} · {entry.debitName}</TableCell><TableCell>{entry.creditCode} · {entry.creditName}</TableCell><TableCell className="whitespace-nowrap text-right font-medium">{money(entry.amount, entry.currencyCode)}</TableCell></TableRow>)}</TableBody></Table></CardContent></Card>
      <Card className="h-fit shadow-none"><CardHeader><CardTitle className="text-base">Manual Journal Entry</CardTitle></CardHeader><CardContent>{!canManage ? <p className="text-sm text-muted-foreground">Only the organization Owner can post manual journal entries.</p> : periods.length === 0 || accounts.length < 2 ? <p className="text-sm text-muted-foreground">Create an open financial period and at least two active accounts before adding a journal entry.</p> : <form action={createFinanceJournalAction} className="space-y-4">
        <input type="hidden" name="organization" value={organization.slug}/>
        <div className="space-y-1"><label htmlFor="transactionNumber" className="text-sm font-medium">Entry Number</label><input id="transactionNumber" name="transactionNumber" required maxLength={100} placeholder="JE-2027-0001" className="h-10 w-full rounded-md border bg-background px-3 text-sm"/></div>
        <div className="grid grid-cols-2 gap-3"><div className="space-y-1"><label htmlFor="transactionDate" className="text-sm font-medium">Date</label><input id="transactionDate" name="transactionDate" type="date" required defaultValue={getBusinessDateString()} className="h-10 w-full rounded-md border bg-background px-3 text-sm"/></div><div className="space-y-1"><label htmlFor="journalAmount" className="text-sm font-medium">Amount</label><input id="journalAmount" name="amount" type="number" min="0.01" step="0.01" required className="h-10 w-full rounded-md border bg-background px-3 text-sm"/></div></div>
        <div className="space-y-1"><label htmlFor="periodId" className="text-sm font-medium">Financial Period</label><select id="periodId" name="periodId" required className="h-10 w-full rounded-md border bg-background px-3 text-sm"><option value="">Select period</option>{periods.map((period) => <option key={period.id} value={period.id}>{period.periodName} ({period.startDate} – {period.endDate})</option>)}</select></div>
        <div className="space-y-1"><label htmlFor="debitAccountId" className="text-sm font-medium">Debit Account</label><select id="debitAccountId" name="debitAccountId" required className="h-10 w-full rounded-md border bg-background px-3 text-sm"><option value="">Select debit</option>{accounts.map((account) => <option key={account.id} value={account.id}>{account.accountCode} · {account.accountName}</option>)}</select></div>
        <div className="space-y-1"><label htmlFor="creditAccountId" className="text-sm font-medium">Credit Account</label><select id="creditAccountId" name="creditAccountId" required className="h-10 w-full rounded-md border bg-background px-3 text-sm"><option value="">Select credit</option>{accounts.map((account) => <option key={account.id} value={account.id}>{account.accountCode} · {account.accountName}</option>)}</select></div>
        <div className="space-y-1"><label htmlFor="journalCurrency" className="text-sm font-medium">Currency</label><input id="journalCurrency" name="currencyCode" defaultValue="IDR" required maxLength={3} className="h-10 w-full rounded-md border bg-background px-3 text-sm uppercase"/></div>
        <div className="space-y-1"><label htmlFor="journalDescription" className="text-sm font-medium">Description</label><textarea id="journalDescription" name="description" required minLength={3} rows={3} className="w-full rounded-md border bg-background px-3 py-2 text-sm"/></div>
        <Button type="submit" className="w-full">Post Journal Entry</Button>
      </form>}</CardContent></Card>
    </div>
  </div>;
}