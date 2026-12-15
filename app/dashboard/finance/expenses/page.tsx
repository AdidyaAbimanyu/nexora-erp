import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getActiveOrganization } from "@/lib/db/queries/organizations";
import { getOrganizationAccess } from "@/lib/auth/authorization";
import { getExpenseAccounts, getFinanceExpenses, getFinanceAccountsByType } from "@/lib/db/queries/finance";
import { getSuppliers } from "@/lib/db/queries/procurement";
import { createFinanceExpenseAction, updateFinanceExpenseStatusAction } from "@/lib/actions/finance";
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

function statusVariant(status: string) {
  return status === "approved" || status === "paid" ? "secondary" : "outline";
}

export default async function FinanceExpensesPage({ searchParams }: Props) {
  await connection();
  const params = await searchParams;
  if (!params.organization) redirect("/dashboard");
  const organization = await getActiveOrganization(params.organization);
  if (!organization) redirect("/dashboard");

  const [expenses, accounts, supplierResult, assetAccounts, access] = await Promise.all([
    getFinanceExpenses(organization.id),
    getExpenseAccounts(organization.id),
    getSuppliers(organization.id, { page: 1, pageSize: 100, includeTotal: false }),
    getFinanceAccountsByType(organization.id, "asset"),
    getOrganizationAccess(organization.id),
  ]);
  const canManage = access.role === "owner" || access.role === "manager";

  return <div className="mx-auto w-full max-w-7xl space-y-6 p-6 lg:p-8">
    <div><Link href={`/dashboard/finance?organization=${organization.slug}`} className="text-sm text-muted-foreground hover:underline">Finance /</Link><h1 className="mt-1 text-2xl font-semibold">Expenses</h1><p className="text-sm text-muted-foreground">Record company expenses and manage their approval workflow.</p></div>

    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
      <Card className="shadow-none"><CardHeader className="border-b"><CardTitle className="text-base">Expense Records ({expenses.length})</CardTitle></CardHeader><CardContent className="p-0">
        <Table><TableHeader><TableRow><TableHead>Expense</TableHead><TableHead>Date</TableHead><TableHead>Account / Supplier</TableHead><TableHead>Amount</TableHead><TableHead>Status</TableHead><TableHead className="text-right">Action</TableHead></TableRow></TableHeader><TableBody>
          {expenses.length === 0 ? <TableRow><TableCell colSpan={6} className="h-28 text-center text-muted-foreground">No expenses recorded yet.</TableCell></TableRow> : expenses.map((expense) => <TableRow key={expense.id}>
            <TableCell><p className="font-medium">{expense.description}</p><p className="font-mono text-xs text-muted-foreground">{expense.expenseNumber}</p></TableCell>
            <TableCell className="whitespace-nowrap">{expense.expenseDate}</TableCell>
            <TableCell><p className="text-sm">{expense.accountCode} · {expense.accountName}</p><p className="text-xs text-muted-foreground">{expense.supplierName ?? "No supplier"}</p></TableCell>
            <TableCell className="whitespace-nowrap font-medium">{money(expense.amount, expense.currencyCode)}</TableCell>
            <TableCell><Badge variant={statusVariant(expense.status)} className="capitalize">{expense.status}</Badge></TableCell>
            <TableCell><div className="flex justify-end gap-1">
              {canManage && ({ draft: [["Submit", "submitted"], ["Cancel", "cancelled"]], submitted: [["Approve", "approved"], ["Reject", "rejected"]], approved: [["Mark Paid", "paid"], ["Cancel", "cancelled"]], rejected: [["Reopen", "draft"]] } as Record<string, string[][]>)[expense.status]?.map(([label, status]) => <form key={status} action={updateFinanceExpenseStatusAction} className="flex items-center gap-1"><input type="hidden" name="organization" value={organization.slug}/><input type="hidden" name="expenseId" value={expense.id}/><input type="hidden" name="status" value={status}/>{status === "paid" && <><select name="paymentMethod" required aria-label="Payment method" className="h-8 max-w-28 rounded-md border bg-background px-2 text-xs"><option value="">Method</option><option value="cash">Cash</option><option value="bank_transfer">Bank</option><option value="credit_card">Card</option><option value="other">Other</option></select><select name="paymentAccountId" required aria-label="Payment account" className="h-8 max-w-32 rounded-md border bg-background px-2 text-xs"><option value="">Cash/bank account</option>{assetAccounts.map((account) => <option key={account.id} value={account.id}>{account.accountCode} · {account.accountName}</option>)}</select></>}<Button type="submit" size="sm" variant={status === "approved" || status === "paid" ? "default" : "outline"} disabled={status === "paid" && assetAccounts.length === 0}>{label}</Button></form>)}
            </div></TableCell>
          </TableRow>)}
        </TableBody></Table>
      </CardContent></Card>

      <Card className="h-fit shadow-none"><CardHeader><CardTitle className="text-base">{canManage ? "Record Expense" : "Expense Entry"}</CardTitle></CardHeader><CardContent>
        {!canManage ? <p className="text-sm text-muted-foreground">Your role has read-only access to expense records.</p> : accounts.length === 0 ? <p className="text-sm text-muted-foreground">Create an active account with type “Expense” in Chart of Accounts before recording expenses.</p> : <form action={createFinanceExpenseAction} className="space-y-4">
          <input type="hidden" name="organization" value={organization.slug}/>
          <div className="space-y-1"><label htmlFor="expenseNumber" className="text-sm font-medium">Expense Number</label><input id="expenseNumber" name="expenseNumber" required maxLength={100} placeholder="EXP-2027-0001" className="h-10 w-full rounded-md border bg-background px-3 text-sm"/></div>
          <div className="space-y-1"><label htmlFor="expenseDate" className="text-sm font-medium">Expense Date</label><input id="expenseDate" name="expenseDate" type="date" required defaultValue={getBusinessDateString()} className="h-10 w-full rounded-md border bg-background px-3 text-sm"/></div>
          <div className="space-y-1"><label htmlFor="accountId" className="text-sm font-medium">Expense Account</label><select id="accountId" name="accountId" required className="h-10 w-full rounded-md border bg-background px-3 text-sm"><option value="">Select account</option>{accounts.map((account) => <option key={account.id} value={account.id}>{account.accountCode} · {account.accountName}</option>)}</select></div>
          <div className="space-y-1"><label htmlFor="supplierId" className="text-sm font-medium">Supplier (Optional)</label><select id="supplierId" name="supplierId" className="h-10 w-full rounded-md border bg-background px-3 text-sm"><option value="">No supplier</option>{supplierResult.suppliers.map((supplier) => <option key={supplier.id} value={supplier.id}>{supplier.name}</option>)}</select></div>
          <div className="space-y-1"><label htmlFor="description" className="text-sm font-medium">Description</label><textarea id="description" name="description" required minLength={3} rows={2} className="w-full rounded-md border bg-background px-3 py-2 text-sm"/></div>
          <div className="grid grid-cols-[1fr_100px] gap-3"><div className="space-y-1"><label htmlFor="amount" className="text-sm font-medium">Amount</label><input id="amount" name="amount" type="number" min="0.01" step="0.01" required className="h-10 w-full rounded-md border bg-background px-3 text-sm"/></div><div className="space-y-1"><label htmlFor="currencyCode" className="text-sm font-medium">Currency</label><input id="currencyCode" name="currencyCode" defaultValue="IDR" required maxLength={3} className="h-10 w-full rounded-md border bg-background px-3 text-sm uppercase"/></div></div>
          <div className="space-y-1"><label htmlFor="paymentMethod" className="text-sm font-medium">Payment Method</label><select id="paymentMethod" name="paymentMethod" className="h-10 w-full rounded-md border bg-background px-3 text-sm"><option value="">Not paid yet</option><option value="cash">Cash</option><option value="bank_transfer">Bank Transfer</option><option value="credit_card">Credit Card</option><option value="other">Other</option></select></div>
          <div className="space-y-1"><label htmlFor="notes" className="text-sm font-medium">Notes</label><textarea id="notes" name="notes" rows={2} className="w-full rounded-md border bg-background px-3 py-2 text-sm"/></div>
          <Button type="submit" className="w-full">Create Expense</Button>
        </form>}
      </CardContent></Card>
    </div>
  </div>;
}