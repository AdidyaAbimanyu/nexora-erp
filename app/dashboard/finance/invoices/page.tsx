import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getActiveOrganization } from "@/lib/db/queries/organizations";
import { getOrganizationAccess } from "@/lib/auth/authorization";
import { getFinanceInvoices, getFinanceAccountsByType } from "@/lib/db/queries/finance";
import { createFinanceInvoiceAction, updateFinanceInvoiceStatusAction } from "@/lib/actions/finance";
import { getBusinessDateString } from "@/lib/date";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export const instant = false;
type Props = { searchParams: Promise<{ organization?: string }> };

function money(amount: string, currency: string) {
  return new Intl.NumberFormat("id-ID", { style: "currency", currency, maximumFractionDigits: 2 }).format(Number(amount));
}

export default async function FinanceInvoicesPage({ searchParams }: Props) {
  await connection();
  const params = await searchParams;
  if (!params.organization) redirect("/dashboard");
  const organization = await getActiveOrganization(params.organization);
  if (!organization) redirect("/dashboard");
  const [invoices, receivableAccounts, revenueAccounts, access] = await Promise.all([
    getFinanceInvoices(organization.id), getFinanceAccountsByType(organization.id, "asset"),
    getFinanceAccountsByType(organization.id, "revenue"),
    getOrganizationAccess(organization.id),
  ]);
  const canManage = access.role === "owner" || access.role === "manager";

  return <div className="mx-auto w-full max-w-7xl space-y-6 p-6 lg:p-8">
    <div><Link href={`/dashboard/finance?organization=${organization.slug}`} className="text-sm text-muted-foreground hover:underline">Finance /</Link><h1 className="mt-1 text-2xl font-semibold">Customer Invoices</h1><p className="text-sm text-muted-foreground">Create invoices, calculate tax, and track customer billing.</p></div>

    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_440px]">
      <Card className="shadow-none"><CardHeader className="border-b"><CardTitle className="text-base">Invoices ({invoices.length})</CardTitle></CardHeader><CardContent className="p-0">
        <Table><TableHeader><TableRow><TableHead>Invoice</TableHead><TableHead>Customer</TableHead><TableHead>Dates</TableHead><TableHead>Total</TableHead><TableHead>Status</TableHead><TableHead className="text-right">Action</TableHead></TableRow></TableHeader><TableBody>
          {invoices.length === 0 ? <TableRow><TableCell colSpan={6} className="h-28 text-center text-muted-foreground">No invoices created yet.</TableCell></TableRow> : invoices.map((invoice) => <TableRow key={invoice.id}>
            <TableCell><p className="font-medium">{invoice.invoiceNumber}</p><p className="text-xs text-muted-foreground">Subtotal {money(invoice.subtotal, invoice.currencyCode)} · Tax {money(invoice.taxAmount, invoice.currencyCode)}</p></TableCell>
            <TableCell>{invoice.customerName}<p className="text-xs text-muted-foreground">{invoice.currencyCode}</p></TableCell>
            <TableCell className="whitespace-nowrap"><p>{invoice.invoiceDate}</p><p className="text-xs text-muted-foreground">Due: {invoice.dueDate ?? "—"}</p></TableCell>
            <TableCell className="whitespace-nowrap font-medium">{money(invoice.totalAmount, invoice.currencyCode)}</TableCell>
            <TableCell><Badge variant={invoice.status === "paid" ? "secondary" : "outline"} className="capitalize">{invoice.status.replaceAll("_", " ")}</Badge></TableCell>
             <TableCell><div className="flex flex-col items-end gap-1">{canManage && invoice.status === "draft" && <><form action={updateFinanceInvoiceStatusAction} className="flex flex-col items-end gap-1"><input type="hidden" name="organization" value={organization.slug}/><input type="hidden" name="invoiceId" value={invoice.id}/><input type="hidden" name="status" value="sent"/><select name="receivableAccountId" required aria-label="Accounts receivable" className="h-8 max-w-44 rounded-md border bg-background px-2 text-xs"><option value="">Receivable account</option>{receivableAccounts.map((account) => <option key={account.id} value={account.id}>{account.accountCode} · {account.accountName}</option>)}</select><select name="revenueAccountId" required aria-label="Revenue account" className="h-8 max-w-44 rounded-md border bg-background px-2 text-xs"><option value="">Revenue account</option>{revenueAccounts.map((account) => <option key={account.id} value={account.id}>{account.accountCode} · {account.accountName}</option>)}</select><Button type="submit" size="sm" disabled={receivableAccounts.length === 0 || revenueAccounts.length === 0}>Mark Sent</Button></form><form action={updateFinanceInvoiceStatusAction}><input type="hidden" name="organization" value={organization.slug}/><input type="hidden" name="invoiceId" value={invoice.id}/><input type="hidden" name="status" value="cancelled"/><Button type="submit" size="sm" variant="outline">Cancel</Button></form></>}</div></TableCell>
          </TableRow>)}
        </TableBody></Table>
      </CardContent></Card>

      <Card className="h-fit shadow-none"><CardHeader><CardTitle className="text-base">{canManage ? "Create Invoice" : "Invoice Entry"}</CardTitle></CardHeader><CardContent>{canManage ? <form action={createFinanceInvoiceAction} className="space-y-4">
        <input type="hidden" name="organization" value={organization.slug}/>
        <div className="grid grid-cols-2 gap-3"><div className="space-y-1"><label htmlFor="invoiceNumber" className="text-sm font-medium">Invoice Number</label><input id="invoiceNumber" name="invoiceNumber" required maxLength={100} placeholder="INV-2027-0001" className="h-10 w-full rounded-md border bg-background px-3 text-sm"/></div><div className="space-y-1"><label htmlFor="currencyCode" className="text-sm font-medium">Currency</label><input id="currencyCode" name="currencyCode" required defaultValue="IDR" maxLength={3} className="h-10 w-full rounded-md border bg-background px-3 text-sm uppercase"/></div></div>
        <div className="space-y-1"><label htmlFor="customerName" className="text-sm font-medium">Customer Name</label><input id="customerName" name="customerName" required maxLength={255} className="h-10 w-full rounded-md border bg-background px-3 text-sm"/></div>
        <div className="space-y-1"><label htmlFor="customerEmail" className="text-sm font-medium">Customer Email (Optional)</label><input id="customerEmail" name="customerEmail" type="email" maxLength={255} className="h-10 w-full rounded-md border bg-background px-3 text-sm"/></div>
        <div className="grid grid-cols-2 gap-3"><div className="space-y-1"><label htmlFor="invoiceDate" className="text-sm font-medium">Invoice Date</label><input id="invoiceDate" name="invoiceDate" type="date" required defaultValue={getBusinessDateString()} className="h-10 w-full rounded-md border bg-background px-3 text-sm"/></div><div className="space-y-1"><label htmlFor="dueDate" className="text-sm font-medium">Due Date</label><input id="dueDate" name="dueDate" type="date" className="h-10 w-full rounded-md border bg-background px-3 text-sm"/></div></div>

        <div className="space-y-2"><div><h3 className="text-sm font-semibold">Invoice Items</h3><p className="text-xs text-muted-foreground">Add up to five lines. Leave unused rows empty.</p></div>
          {Array.from({ length: 5 }, (_, index) => <div key={index} className="rounded-md border p-3"><p className="mb-2 text-xs font-medium text-muted-foreground">Item {index + 1}</p><input name="itemDescription" aria-label={`Item ${index + 1} description`} placeholder="Description" required={index === 0} maxLength={255} className="mb-2 h-9 w-full rounded-md border bg-background px-3 text-sm"/><div className="grid grid-cols-2 gap-2"><input name="itemQuantity" aria-label={`Item ${index + 1} quantity`} type="number" min="0.01" step="0.01" placeholder="Quantity" required={index === 0} className="h-9 w-full rounded-md border bg-background px-3 text-sm"/><input name="itemUnitPrice" aria-label={`Item ${index + 1} unit price`} type="number" min="0" step="0.01" placeholder="Unit price" required={index === 0} className="h-9 w-full rounded-md border bg-background px-3 text-sm"/></div></div>)}
        </div>
        <div className="grid grid-cols-2 gap-3"><div className="space-y-1"><label htmlFor="taxRate" className="text-sm font-medium">Tax Rate (%)</label><input id="taxRate" name="taxRate" type="number" min="0" max="100" step="0.01" defaultValue="0" required className="h-10 w-full rounded-md border bg-background px-3 text-sm"/></div><div className="space-y-1"><label htmlFor="notes" className="text-sm font-medium">Notes</label><input id="notes" name="notes" maxLength={2000} className="h-10 w-full rounded-md border bg-background px-3 text-sm"/></div></div>
        <p className="text-xs text-muted-foreground">Invoice totals are calculated and saved by the server. New invoices start as Draft.</p>
        <Button type="submit" className="w-full">Create Invoice</Button>
      </form> : <p className="text-sm text-muted-foreground">Your role has read-only access to customer invoices.</p>}</CardContent></Card>
    </div>
  </div>;
}