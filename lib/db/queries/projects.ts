import "server-only";
import { and, asc, count, desc, eq, ilike, or, sql } from "drizzle-orm";
import { withRLS } from "@/lib/db/with-rls";
import {
  projects, projectMembers, projectMilestones, projectTasks, projectTaskComments,
  users, memberships,
} from "@/lib/db/schema";

export async function getProjects(organizationId: string, filters: { search?: string; status?: string } = {}) {
  if (!organizationId) return [];
  return withRLS(async (tx) => {
    const conditions = [eq(projects.organizationId, organizationId)];
    if (filters.status) conditions.push(eq(projects.status, filters.status));
    if (filters.search?.trim()) {
      const term = `%${filters.search.trim()}%`;
      const searchCondition = or(ilike(projects.name, term), ilike(projects.projectCode, term), ilike(projects.description, term));
      if (searchCondition) conditions.push(searchCondition);
    }
    const rows = await tx.select({
      id: projects.id, projectCode: projects.projectCode, name: projects.name,
      description: projects.description, status: projects.status, priority: projects.priority,
      startDate: projects.startDate, dueDate: projects.dueDate, budget: projects.budget,
      currencyCode: projects.currencyCode, progress: projects.progress, createdAt: projects.createdAt,
    }).from(projects).where(and(...conditions)).orderBy(desc(projects.updatedAt), asc(projects.name));
    return Promise.all(rows.map(async (project) => {
      const [taskCount] = await tx.select({ total: count() }).from(projectTasks)
        .where(and(eq(projectTasks.organizationId, organizationId), eq(projectTasks.projectId, project.id)));
      const [memberCount] = await tx.select({ total: count() }).from(projectMembers)
        .where(and(eq(projectMembers.organizationId, organizationId), eq(projectMembers.projectId, project.id)));
      return { ...project, taskCount: Number(taskCount?.total ?? 0), memberCount: Number(memberCount?.total ?? 0) };
    }));
  });
}

export async function getProjectById(organizationId: string, projectId: string) {
  if (!organizationId || !projectId) return null;
  return withRLS(async (tx) => {
    const [project] = await tx.select().from(projects).where(and(
      eq(projects.id, projectId), eq(projects.organizationId, organizationId),
    )).limit(1);
    if (!project) return null;
    const [tasks, milestones, members] = await Promise.all([
      tx.select({
        id: projectTasks.id, taskCode: projectTasks.taskCode, title: projectTasks.title,
        description: projectTasks.description, status: projectTasks.status, priority: projectTasks.priority,
        assignedTo: projectTasks.assignedTo, startDate: projectTasks.startDate, dueDate: projectTasks.dueDate,
        estimatedHours: projectTasks.estimatedHours, actualHours: projectTasks.actualHours,
        milestoneId: projectTasks.milestoneId, createdAt: projectTasks.createdAt,
        assigneeName: users.fullName,
      }).from(projectTasks).leftJoin(users, eq(projectTasks.assignedTo, users.id))
        .where(and(eq(projectTasks.organizationId, organizationId), eq(projectTasks.projectId, projectId)))
        .orderBy(asc(projectTasks.dueDate), desc(projectTasks.createdAt)),
      tx.select().from(projectMilestones).where(and(
        eq(projectMilestones.organizationId, organizationId), eq(projectMilestones.projectId, projectId),
      )).orderBy(asc(projectMilestones.dueDate)),
      tx.select({
        id: projectMembers.id, userId: projectMembers.userId, role: projectMembers.role,
        joinedAt: projectMembers.joinedAt, fullName: users.fullName,
      }).from(projectMembers).innerJoin(users, eq(projectMembers.userId, users.id))
        .where(and(eq(projectMembers.organizationId, organizationId), eq(projectMembers.projectId, projectId))),
    ]);
    const comments = tasks.length ? await tx.select({
      id: projectTaskComments.id, taskId: projectTaskComments.taskId, comment: projectTaskComments.comment,
      createdAt: projectTaskComments.createdAt, createdBy: projectTaskComments.createdBy,
      authorName: users.fullName,
    }).from(projectTaskComments).leftJoin(users, eq(projectTaskComments.createdBy, users.id))
      .where(and(eq(projectTaskComments.organizationId, organizationId), sql`${projectTaskComments.taskId} IN (${sql.join(tasks.map(t => sql`${t.id}`), sql`, `)})`))
      .orderBy(asc(projectTaskComments.createdAt)) : [];
    return { ...project, tasks, milestones, members, comments };
  });
}

export async function getOrganizationProjectUsers(organizationId: string) {
  if (!organizationId) return [];
  return withRLS(async (tx) => tx.select({
    id: users.id, fullName: users.fullName,
  }).from(memberships).innerJoin(users, eq(memberships.userId, users.id))
    .where(and(eq(memberships.organizationId, organizationId), eq(memberships.status, "active")))
    .orderBy(asc(users.fullName)));
}
