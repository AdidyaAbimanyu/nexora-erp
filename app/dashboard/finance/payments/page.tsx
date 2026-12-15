import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getActiveOrganization } from "@/lib/db/queries/organizations";
import { getOrganizationAccess } from "@/lib/auth/authorization";
import { getFinancePayments, getInvoicesWithBalances, getFinanceAccountsByType } from "@/lib/db/queries/finance";
import { createFinancePaymentAction } from "@/lib/actions/finance";
import { getBusinessDateString } from "@/lib/date";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";

export const instant = false;
type Props = { searchParams: Promise<{ organization?: string }> };
const money = (amount: string, currency: string) => new Intl.NumberFormat("id-ID", { style: "currency", currency, maximumFractionDigits: 2 }).format(Number(amount));

export default async function FinancePaymentsPage({ searchParams }: Props) {
  await connection();
  const params = await searchParams;
  if (!params.organization) redirect("/dashboard");
  const organization = await getActiveOrganization(params.organization);
  if (!organization) redirect("/dashboard");
  const [payments, invoices, assetAccounts, access] = await Promise.all([
    getFinancePayments(organization.id), getInvoicesWithBalances(organization.id),
    getFinanceAccountsByType(organization.id, "asset"),
    getOrganizationAccess(organization.id),
  ]);
  const canManage = access.role === "owner" || access.role === "manager";
  return <div className="mx-auto w-full max-w-7xl space-y-6 p-6 lg:p-8">
    <div><Link href={`/dashboard/finance?organization=${organization.slug}`} className="text-sm text-muted-foreground hover:underline">Finance /</Link><h1 className="mt-1 text-2xl font-semibold">Customer Payments</h1><p className="text-sm text-muted-foreground">Record full or partial invoice payments. Each payment creates a balanced journal transaction.</p></div>
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_400px]">
      <Card className="shadow-none"><CardHeader className="border-b"><CardTitle className="text-base">Payment History ({payments.length})</CardTitle></CardHeader><CardContent className="p-0"><Table><TableHeader><TableRow><TableHead>Payment</TableHead><TableHead>Invoice / Customer</TableHead><TableHead>Date</TableHead><TableHead>Method</TableHead><TableHead>Amount</TableHead></TableRow></TableHeader><TableBody>{payments.length === 0 ? <TableRow><TableCell colSpan={5} className="h-28 text-center text-muted-foreground">No payments recorded.</TableCell></TableRow> : payments.map((payment) => <TableRow key={payment.id}><TableCell className="font-medium">{payment.paymentNumber}{payment.referenceNumber && <p className="text-xs text-muted-foreground">Ref: {payment.referenceNumber}</p>}</TableCell><TableCell>{payment.invoiceNumber}<p className="text-xs text-muted-foreground">{payment.customerName}</p></TableCell><TableCell>{payment.paymentDate}</TableCell><TableCell><Badge variant="outline" className="capitalize">{payment.paymentMethod.replaceAll("_", " ")}</Badge></TableCell><TableCell className="whitespace-nowrap font-medium">{money(payment.amount, payment.currencyCode)}</TableCell></TableRow>)}</TableBody></Table></CardContent></Card>
      <Card className="h-fit shadow-none"><CardHeader><CardTitle className="text-base">{canManage ? "Record Payment" : "Payment Entry"}</CardTitle></CardHeader><CardContent>
        {!canManage ? <p className="text-sm text-muted-foreground">Your role has read-only access to payment records.</p> : invoices.length === 0 ? <p className="text-sm text-muted-foreground">There are no outstanding invoices. Mark a draft invoice as Sent before recording payment.</p> : assetAccounts.length < 2 ? <p className="text-sm text-muted-foreground">Create at least two active Asset accounts in Chart of Accounts (for example, Bank and Accounts Receivable) before recording payments.</p> : <form action={createFinancePaymentAction} className="space-y-4">
          <input type="hidden" name="organization" value={organization.slug}/>
          <div className="space-y-1"><label htmlFor="paymentNumber" className="text-sm font-medium">Payment Number</label><input id="paymentNumber" name="paymentNumber" required maxLength={100} placeholder="PAY-2027-0001" className="h-10 w-full rounded-md border bg-background px-3 text-sm"/></div>
          <div className="space-y-1"><label htmlFor="invoiceId" className="text-sm font-medium">Invoice</label><select id="invoiceId" name="invoiceId" required className="h-10 w-full rounded-md border bg-background px-3 text-sm"><option value="">Select invoice</option>{invoices.map((invoice) => { const balance = Math.max(0, Number(invoice.totalAmount) - Number(invoice.paidAmount)); return <option key={invoice.id} value={invoice.id} disabled={balance <= 0}>{invoice.invoiceNumber} · {invoice.customerName} · Balance {money(balance.toFixed(2), invoice.currencyCode)}</option>; })}</select></div>
          <div className="grid grid-cols-2 gap-3"><div className="space-y-1"><label htmlFor="paymentDate" className="text-sm font-medium">Payment Date</label><input id="paymentDate" name="paymentDate" type="date" required defaultValue={getBusinessDateString()} className="h-10 w-full rounded-md border bg-background px-3 text-sm"/></div><div className="space-y-1"><label htmlFor="amount" className="text-sm font-medium">Amount</label><input id="amount" name="amount" type="number" min="0.01" step="0.01" required className="h-10 w-full rounded-md border bg-background px-3 text-sm"/></div></div>
          <div className="space-y-1"><label htmlFor="paymentMethod" className="text-sm font-medium">Payment Method</label><select id="paymentMethod" name="paymentMethod" required className="h-10 w-full rounded-md border bg-background px-3 text-sm"><option value="bank_transfer">Bank Transfer</option><option value="cash">Cash</option><option value="credit_card">Credit Card</option><option value="other">Other</option></select></div>
          <div className="space-y-1"><label htmlFor="debitAccountId" className="text-sm font-medium">Deposit Account (Debit)</label><select id="debitAccountId" name="debitAccountId" required className="h-10 w-full rounded-md border bg-background px-3 text-sm"><option value="">Select cash/bank account</option>{assetAccounts.map((account) => <option key={account.id} value={account.id}>{account.accountCode} · {account.accountName}</option>)}</select></div>
          <div className="space-y-1"><label htmlFor="creditAccountId" className="text-sm font-medium">Receivable Account (Credit)</label><select id="creditAccountId" name="creditAccountId" required className="h-10 w-full rounded-md border bg-background px-3 text-sm"><option value="">Select accounts receivable</option>{assetAccounts.map((account) => <option key={account.id} value={account.id}>{account.accountCode} · {account.accountName}</option>)}</select></div>
          <div className="space-y-1"><label htmlFor="referenceNumber" className="text-sm font-medium">Reference Number</label><input id="referenceNumber" name="referenceNumber" maxLength={150} className="h-10 w-full rounded-md border bg-background px-3 text-sm"/></div>
          <div className="space-y-1"><label htmlFor="paymentNotes" className="text-sm font-medium">Notes</label><textarea id="paymentNotes" name="notes" rows={2} className="w-full rounded-md border bg-background px-3 py-2 text-sm"/></div>
          <p className="text-xs text-muted-foreground">Payment amount cannot exceed the invoice balance. The date must fall within an open financial period.</p>
          <Button type="submit" className="w-full">Record Payment</Button>
        </form>}
      </CardContent></Card>
    </div>
  </div>;
}