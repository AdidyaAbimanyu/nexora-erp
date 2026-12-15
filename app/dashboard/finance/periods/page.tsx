import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getActiveOrganization } from "@/lib/db/queries/organizations";
import { getOrganizationAccess } from "@/lib/auth/authorization";
import { getFinancialPeriods } from "@/lib/db/queries/finance";
import { closeFinancialPeriodAction, createFinancialPeriodAction } from "@/lib/actions/finance";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export const instant = false;
type Props = { searchParams: Promise<{ organization?: string }> };

export default async function FinancialPeriodsPage({ searchParams }: Props) {
  await connection();
  const params = await searchParams;
  if (!params.organization) redirect("/dashboard");
  const organization = await getActiveOrganization(params.organization);
  if (!organization) redirect("/dashboard");
  const [periods, access] = await Promise.all([getFinancialPeriods(organization.id), getOrganizationAccess(organization.id)]);
  const canManage = access.role === "owner";
  return <div className="mx-auto w-full max-w-7xl space-y-6 p-6 lg:p-8">
    <div><Link href={`/dashboard/finance?organization=${organization.slug}`} className="text-sm text-muted-foreground hover:underline">Finance /</Link><h1 className="mt-1 text-2xl font-semibold">Financial Periods</h1><p className="text-sm text-muted-foreground">Manage accounting periods for {organization.name}.</p></div>
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
      <Card className="shadow-none"><CardHeader className="border-b"><CardTitle className="text-base">Periods ({periods.length})</CardTitle></CardHeader>
        {periods.length === 0 ? <CardContent className="py-12 text-center text-sm text-muted-foreground">No financial periods created yet.</CardContent> : <div className="divide-y">{periods.map((period) => <div key={period.id} className="flex flex-col gap-3 px-6 py-4 sm:flex-row sm:items-center sm:justify-between"><div><p className="font-medium">{period.periodName}</p><p className="text-xs text-muted-foreground">{period.startDate} — {period.endDate}</p></div><div className="flex items-center gap-3"><Badge variant={period.status === "open" ? "secondary" : "outline"}>{period.status}</Badge>{canManage && period.status === "open" && <form action={closeFinancialPeriodAction}><input type="hidden" name="organization" value={organization.slug} /><input type="hidden" name="periodId" value={period.id} /><Button type="submit" variant="outline" size="sm">Close Period</Button></form>}</div></div>)}</div>}
      </Card>
      <Card className="h-fit shadow-none"><CardHeader><CardTitle className="text-base">{canManage ? "Create Period" : "Period Management"}</CardTitle></CardHeader><CardContent>{canManage ? <form action={createFinancialPeriodAction} className="space-y-4">
        <input type="hidden" name="organization" value={organization.slug} />
        <div className="space-y-1"><label className="text-sm font-medium" htmlFor="periodName">Period Name</label><input id="periodName" name="periodName" required maxLength={100} placeholder="January 2027" className="h-10 w-full rounded-md border bg-background px-3 text-sm" /></div>
        <div className="space-y-1"><label className="text-sm font-medium" htmlFor="startDate">Start Date</label><input id="startDate" name="startDate" type="date" required className="h-10 w-full rounded-md border bg-background px-3 text-sm" /></div>
        <div className="space-y-1"><label className="text-sm font-medium" htmlFor="endDate">End Date</label><input id="endDate" name="endDate" type="date" required className="h-10 w-full rounded-md border bg-background px-3 text-sm" /></div>
        <Button type="submit" className="w-full">Create Period</Button>
      </form> : <p className="text-sm text-muted-foreground">Only the organization Owner can create or close financial periods.</p>}</CardContent></Card>
    </div>
  </div>;
}