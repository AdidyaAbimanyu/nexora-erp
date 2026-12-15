import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getActiveOrganization } from "@/lib/db/queries/organizations";
import { getOrganizationAccess } from "@/lib/auth/authorization";
import { getFinanceAccounts } from "@/lib/db/queries/finance";
import { createFinanceAccountAction, toggleFinanceAccountStatusAction } from "@/lib/actions/finance";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export const instant = false;
type Props = { searchParams: Promise<{ organization?: string }> };

export default async function FinanceAccountsPage({ searchParams }: Props) {
  await connection();
  const params = await searchParams;
  if (!params.organization) redirect("/dashboard");
  const organization = await getActiveOrganization(params.organization);
  if (!organization) redirect("/dashboard");
  const [accounts, access] = await Promise.all([getFinanceAccounts(organization.id), getOrganizationAccess(organization.id)]);
  const canManage = access.role === "owner";
  return <div className="mx-auto w-full max-w-7xl space-y-6 p-6 lg:p-8">
    <div><Link href={`/dashboard/finance?organization=${organization.slug}`} className="text-sm text-muted-foreground hover:underline">Finance /</Link><h1 className="mt-1 text-2xl font-semibold">Chart of Accounts</h1><p className="text-sm text-muted-foreground">Manage the financial account structure for {organization.name}.</p></div>
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
      <Card className="shadow-none"><CardHeader className="border-b"><CardTitle className="text-base">Accounts ({accounts.length})</CardTitle></CardHeader>
        {accounts.length === 0 ? <CardContent className="py-12 text-center text-sm text-muted-foreground">No accounts created yet.</CardContent> : <div className="divide-y">{accounts.map((account) => <div key={account.id} className="flex items-center justify-between gap-4 px-6 py-4"><div><p className="font-medium">{account.accountCode} · {account.accountName}</p><p className="text-xs capitalize text-muted-foreground">{account.accountType}</p></div><div className="flex items-center gap-2"><Badge variant={account.isActive ? "secondary" : "outline"}>{account.isActive ? "Active" : "Inactive"}</Badge>{canManage && <form action={toggleFinanceAccountStatusAction}><input type="hidden" name="organization" value={organization.slug}/><input type="hidden" name="accountId" value={account.id}/><input type="hidden" name="isActive" value={String(!account.isActive)}/><Button type="submit" size="sm" variant="outline">{account.isActive ? "Deactivate" : "Activate"}</Button></form>}</div></div>)}</div>}
      </Card>
      <Card className="h-fit shadow-none"><CardHeader><CardTitle className="text-base">{canManage ? "Add Account" : "Account Management"}</CardTitle></CardHeader><CardContent>{canManage ? <form action={createFinanceAccountAction} className="space-y-4">
        <input type="hidden" name="organization" value={organization.slug} />
        <div className="space-y-1"><label className="text-sm font-medium" htmlFor="accountCode">Account Code</label><input id="accountCode" name="accountCode" required maxLength={30} placeholder="1000" className="h-10 w-full rounded-md border bg-background px-3 text-sm" /></div>
        <div className="space-y-1"><label className="text-sm font-medium" htmlFor="accountName">Account Name</label><input id="accountName" name="accountName" required maxLength={150} placeholder="Cash and Cash Equivalents" className="h-10 w-full rounded-md border bg-background px-3 text-sm" /></div>
        <div className="space-y-1"><label className="text-sm font-medium" htmlFor="accountType">Account Type</label><select id="accountType" name="accountType" required className="h-10 w-full rounded-md border bg-background px-3 text-sm"><option value="asset">Asset</option><option value="liability">Liability</option><option value="equity">Equity</option><option value="revenue">Revenue</option><option value="expense">Expense</option></select></div>
        <div className="space-y-1"><label className="text-sm font-medium" htmlFor="description">Description</label><textarea id="description" name="description" rows={3} className="w-full rounded-md border bg-background px-3 py-2 text-sm" /></div>
        <Button type="submit" className="w-full">Create Account</Button>
      </form> : <p className="text-sm text-muted-foreground">Only the organization Owner can create, activate, or deactivate accounts.</p>}</CardContent></Card>
    </div>
  </div>;
}