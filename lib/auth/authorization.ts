"use server";

import "server-only";

import { and, eq } from "drizzle-orm";
import { memberships, roles, projectMembers, projectTasks, projectTaskComments } from "@/lib/db/schema";
import { withRLS } from "@/lib/db/with-rls";
import { requireAuth } from "@/lib/supabase/auth";

export type OrganizationRole = "owner" | "manager" | "member" | "viewer";
export type ProjectRole = "manager" | "member" | "viewer";

function normalizeRole(value: string): OrganizationRole | null {
  const role = value.trim().toLowerCase();
  if (role === "owner" || role === "manager" || role === "member" || role === "viewer") return role;
  return null;
}

export async function getOrganizationAccess(organizationId: string) {
  const user = await requireAuth();
  return withRLS(async (tx) => {
    await tx.insert(roles).values([
      { organizationId, name: "Owner", description: "Organization owner with full access." },
      { organizationId, name: "Manager", description: "Manages operational modules and projects." },
      { organizationId, name: "Member", description: "Reads operational data and updates assigned project work." },
      { organizationId, name: "Viewer", description: "Read-only access to organization data." },
    ]).onConflictDoNothing({ target: [roles.organizationId, roles.name] });

    const [membership] = await tx
      .select({ roleName: roles.name, membershipId: memberships.id })
      .from(memberships)
      .innerJoin(roles, eq(memberships.roleId, roles.id))
      .where(and(
        eq(memberships.organizationId, organizationId),
        eq(memberships.userId, user.id),
        eq(memberships.status, "active"),
      ))
      .limit(1);

    const role = membership ? normalizeRole(membership.roleName) : null;
    if (!role) throw new Error("You do not have an active role in this organization.");
    return { userId: user.id, role };
  });
}

export async function requireOrganizationRole(
  organizationId: string,
  allowedRoles: readonly OrganizationRole[],
) {
  const access = await getOrganizationAccess(organizationId);
  if (!allowedRoles.includes(access.role)) {
    throw new Error("You do not have permission to perform this action.");
  }
  return access;
}

export async function requireProjectRole(
  organizationId: string,
  projectId: string,
  allowedRoles: readonly ProjectRole[],
) {
  const access = await getOrganizationAccess(organizationId);
  if (access.role === "owner" || access.role === "manager") return { ...access, projectRole: null as ProjectRole | null };

  const projectRole = await withRLS(async (tx) => {
    const [membership] = await tx
      .select({ role: projectMembers.role })
      .from(projectMembers)
      .where(and(
        eq(projectMembers.organizationId, organizationId),
        eq(projectMembers.projectId, projectId),
        eq(projectMembers.userId, access.userId),
      ))
      .limit(1);
    return membership?.role as ProjectRole | undefined;
  });

  if (!projectRole || !allowedRoles.includes(projectRole)) {
    throw new Error("You do not have permission to manage this project.");
  }
  return { ...access, projectRole };
}

export async function requireAssignedTaskAccess(
  organizationId: string,
  projectId: string,
  taskId: string,
  allowedRoles: readonly ProjectRole[] = ["manager", "member"],
) {
  const access = await getOrganizationAccess(organizationId);
  if (access.role === "owner" || access.role === "manager") return { ...access, projectRole: null as ProjectRole | null };

  const result = await withRLS(async (tx) => {
    const [projectMembership] = await tx
      .select({ role: projectMembers.role })
      .from(projectMembers)
      .where(and(
        eq(projectMembers.organizationId, organizationId),
        eq(projectMembers.projectId, projectId),
        eq(projectMembers.userId, access.userId),
      ))
      .limit(1);
    const [task] = await tx
      .select({ assignedTo: projectTasks.assignedTo })
      .from(projectTasks)
      .where(and(
        eq(projectTasks.organizationId, organizationId),
        eq(projectTasks.projectId, projectId),
        eq(projectTasks.id, taskId),
      ))
      .limit(1);
    return { projectRole: projectMembership?.role as ProjectRole | undefined, assignedTo: task?.assignedTo };
  });

  if (
    !result.projectRole ||
    !allowedRoles.includes(result.projectRole) ||
    (result.projectRole !== "manager" && result.assignedTo !== access.userId)
  ) {
    throw new Error("You can only update tasks assigned to you.");
  }
  return { ...access, projectRole: result.projectRole };
}

export async function requireTaskCommentDeleteAccess(
  organizationId: string,
  projectId: string,
  commentId: string,
) {
  const access = await getOrganizationAccess(organizationId);
  if (access.role === "owner" || access.role === "manager") return access;

  const comment = await withRLS(async (tx) => {
    const [row] = await tx
      .select({ createdBy: projectTaskComments.createdBy, taskId: projectTaskComments.taskId })
      .from(projectTaskComments)
      .where(and(
        eq(projectTaskComments.id, commentId),
        eq(projectTaskComments.organizationId, organizationId),
      ))
      .limit(1);
    if (!row) return null;

    const [projectMembership] = await tx
      .select({ role: projectMembers.role })
      .from(projectMembers)
      .where(and(
        eq(projectMembers.organizationId, organizationId),
        eq(projectMembers.projectId, projectId),
        eq(projectMembers.userId, access.userId),
      ))
      .limit(1);
    const [task] = await tx
      .select({ id: projectTasks.id })
      .from(projectTasks)
      .where(and(
        eq(projectTasks.id, row.taskId),
        eq(projectTasks.projectId, projectId),
        eq(projectTasks.organizationId, organizationId),
      ))
      .limit(1);

    return { createdBy: row.createdBy, projectRole: projectMembership?.role, taskExists: Boolean(task) };
  });

  if (!comment || !comment.taskExists || (comment.projectRole !== "manager" && (comment.createdBy !== access.userId || comment.projectRole !== "member"))) {
    throw new Error("You can only delete your own comments in projects where you are a member.");
  }
  return access;
}
