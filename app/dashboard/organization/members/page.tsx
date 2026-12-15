import { redirect } from "next/navigation";
import { connection } from "next/server";
import { and, eq } from "drizzle-orm";
import { getActiveOrganization } from "@/lib/db/queries/organizations";
import { getOrganizationAccess } from "@/lib/auth/authorization";
import { withRLS } from "@/lib/db/with-rls";
import { memberships, roles, users } from "@/lib/db/schema";
import { updateOrganizationMemberRoleAction } from "@/lib/actions/organizations";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default async function OrganizationMembersPage({
  searchParams,
}: {
  searchParams: Promise<{ organization?: string }>;
}) {
  await connection();
  const params = await searchParams;
  if (!params.organization) redirect("/dashboard");

  const organization = await getActiveOrganization(params.organization);
  if (!organization) redirect("/dashboard");
  const access = await getOrganizationAccess(organization.id);
  if (access.role !== "owner") redirect(`/dashboard?organization=${encodeURIComponent(organization.slug)}`);

  const members = await withRLS((tx) =>
    tx.select({
      membershipId: memberships.id,
      userId: memberships.userId,
      fullName: users.fullName,
      roleId: roles.id,
      roleName: roles.name,
      joinedAt: memberships.joinedAt,
    })
    .from(memberships)
    .innerJoin(roles, and(
      eq(memberships.roleId, roles.id),
      eq(memberships.organizationId, roles.organizationId),
    ))
    .leftJoin(users, eq(memberships.userId, users.id))
    .where(and(
      eq(memberships.organizationId, organization.id),
      eq(memberships.status, "active"),
    ))
    .orderBy(users.fullName)
  );

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 p-6 lg:p-8">
      <div>
        <p className="text-sm font-medium text-blue-600">Organization Settings</p>
        <h1 className="mt-1 text-2xl font-semibold text-slate-900">Members & Access</h1>
        <p className="mt-2 text-sm text-slate-500">
          Manage organization roles. Only an Owner can change member access.
        </p>
      </div>

      <Card className="shadow-none">
        <CardHeader>
          <CardTitle className="text-base">Organization Members ({members.length})</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {members.map((member) => (
            <div key={member.membershipId} className="flex flex-col gap-3 border-b pb-4 last:border-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="font-medium text-slate-900">{member.fullName || "Unnamed user"}</p>
                <p className="text-xs text-slate-500">User ID: {member.userId}</p>
                <p className="text-xs text-slate-500">
                  Joined {member.joinedAt ? new Date(member.joinedAt).toLocaleDateString("id-ID") : "—"}
                </p>
              </div>
              <form action={updateOrganizationMemberRoleAction} className="flex flex-wrap items-center gap-2">
                <input type="hidden" name="organization" value={organization.slug} />
                <input type="hidden" name="membershipId" value={member.membershipId} />
                <select name="role" defaultValue={member.roleName} className="h-10 rounded-md border bg-white px-3 text-sm">
                  <option value="Owner">Owner</option>
                  <option value="Manager">Manager</option>
                  <option value="Member">Member</option>
                  <option value="Viewer">Viewer</option>
                </select>
                <button type="submit" className="h-10 rounded-md bg-blue-600 px-4 text-sm font-medium text-white hover:bg-blue-700">
                  Save Role
                </button>
              </form>
            </div>
          ))}
          {members.length === 0 && (
            <p className="py-6 text-center text-sm text-slate-500">No active organization members found.</p>
          )}
        </CardContent>
      </Card>

      <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600">
        Role changes apply to users who already have an active organization membership. This page does not invite new users.
      </div>
    </div>
  );
}
