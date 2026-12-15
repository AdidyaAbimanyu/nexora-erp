"use server";
import "server-only";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, eq, ne, sql } from "drizzle-orm";
import { z } from "zod";
import { withRLS } from "@/lib/db/with-rls";
import { requireAuth } from "@/lib/supabase/auth";
import {
  projects, projectMembers, projectMilestones, projectTasks, projectTaskComments, memberships,
} from "@/lib/db/schema";
import { getActiveOrganization } from "@/lib/db/queries/organizations";
import { requireOrganizationRole, requireProjectRole, requireAssignedTaskAccess, requireTaskCommentDeleteAccess } from "@/lib/auth/authorization";

async function context(slug: string) {
  if (!slug) throw new Error("Organization is required.");
  const organization = await getActiveOrganization(slug);
  if (!organization) throw new Error("Organization not found or access denied.");
  const user = await requireAuth();
  return { organization, user };
}
const optional = (value: unknown) => value === "" || value == null ? null : value;
const dateValue = z.preprocess(optional, z.string().date().nullable());
const projectSchema = z.object({
  projectCode: z.string().trim().min(1).max(50),
  name: z.string().trim().min(2).max(255),
  description: z.string().trim().max(5000).optional(),
  status: z.enum(["planning","active","on_hold","completed","cancelled"]),
  priority: z.enum(["low","medium","high","urgent"]),
  startDate: dateValue,
  dueDate: dateValue,
  budget: z.preprocess(optional, z.string().regex(/^\d+(\.\d{1,2})?$/).nullable()),
  currencyCode: z.string().trim().length(3).transform(v => v.toUpperCase()),
  progress: z.coerce.number().int().min(0).max(100),
}).refine(v => !v.startDate || !v.dueDate || v.dueDate >= v.startDate, {
  message: "Due date cannot be earlier than start date.", path: ["dueDate"],
});
const taskSchema = z.object({
  taskCode: z.string().trim().min(1).max(50),
  title: z.string().trim().min(2).max(255),
  description: z.string().trim().max(5000).optional(),
  status: z.enum(["todo","in_progress","in_review","blocked","completed","cancelled"]),
  priority: z.enum(["low","medium","high","urgent"]),
  assignedTo: z.preprocess(optional, z.string().uuid().nullable()),
  milestoneId: z.preprocess(optional, z.string().uuid().nullable()),
  startDate: dateValue,
  dueDate: dateValue,
  estimatedHours: z.preprocess(optional, z.string().regex(/^\d+(\.\d{1,2})?$/).nullable()),
  actualHours: z.preprocess(optional, z.string().regex(/^\d+(\.\d{1,2})?$/).nullable()),
}).refine(v => !v.startDate || !v.dueDate || v.dueDate >= v.startDate, {
  message: "Due date cannot be earlier than start date.", path: ["dueDate"],
});
function val(fd: FormData, key: string) { return String(fd.get(key) ?? ""); }
async function refresh(slug: string, projectId?: string) {
  revalidatePath("/dashboard/projects");
  revalidatePath(`/dashboard/projects/${projectId ?? ""}`);
  revalidatePath(`/dashboard?organization=${slug}`);
}

export async function createProjectAction(fd: FormData) {
  const slug = val(fd, "organization");
  const parsed = projectSchema.safeParse({
    projectCode: val(fd,"projectCode"), name: val(fd,"name"), description: val(fd,"description") || undefined,
    status: val(fd,"status"), priority: val(fd,"priority"), startDate: val(fd,"startDate"),
    dueDate: val(fd,"dueDate"), budget: val(fd,"budget"), currencyCode: val(fd,"currencyCode") || "IDR",
    progress: val(fd,"progress") || "0",
  });
  if (!parsed.success) throw new Error(parsed.error.issues[0]?.message ?? "Invalid project data.");
  const { organization, user } = await context(slug);
  await requireOrganizationRole(organization.id, ["owner", "manager"]);
  const [created] = await withRLS(tx => tx.insert(projects).values({
    organizationId: organization.id, ...parsed.data, description: parsed.data.description || null,
    createdBy: user.id,
  }).returning({ id: projects.id }));
  await refresh(slug, created.id);
  redirect(`/dashboard/projects/${created.id}?organization=${encodeURIComponent(slug)}`);
}

export async function updateProjectAction(fd: FormData) {
  const slug = val(fd,"organization"), projectId = val(fd,"projectId");
  const parsed = projectSchema.safeParse({
    projectCode: val(fd,"projectCode"), name: val(fd,"name"), description: val(fd,"description") || undefined,
    status: val(fd,"status"), priority: val(fd,"priority"), startDate: val(fd,"startDate"),
    dueDate: val(fd,"dueDate"), budget: val(fd,"budget"), currencyCode: val(fd,"currencyCode") || "IDR",
    progress: val(fd,"progress") || "0",
  });
  if (!z.string().uuid().safeParse(projectId).success || !parsed.success) throw new Error(parsed.success ? "Invalid project." : parsed.error.issues[0]?.message ?? "Invalid project.");
  const { organization } = await context(slug);
  await requireProjectRole(organization.id, projectId, ["manager"]);
  await withRLS(async tx => {
    const result = await tx.update(projects).set({
      ...parsed.data, description: parsed.data.description || null, updatedAt: new Date(),
    }).where(and(eq(projects.id, projectId),eq(projects.organizationId,organization.id))).returning({id:projects.id});
    if (!result.length) throw new Error("Project not found.");
  });
  await refresh(slug,projectId);
  redirect(`/dashboard/projects/${projectId}?organization=${encodeURIComponent(slug)}`);
}

export async function deleteProjectAction(fd: FormData) {
  const slug=val(fd,"organization"), projectId=val(fd,"projectId");
  const {organization}=await context(slug);
  await requireOrganizationRole(organization.id, ["owner", "manager"]);
  const result=await withRLS(tx=>tx.delete(projects).where(and(eq(projects.id,projectId),eq(projects.organizationId,organization.id))).returning({id:projects.id}));
  if (!result.length) throw new Error("Project not found.");
  revalidatePath("/dashboard/projects");
  redirect(`/dashboard/projects?organization=${encodeURIComponent(slug)}`);
}

export async function addProjectMemberAction(fd: FormData) {
  const slug=val(fd,"organization"), projectId=val(fd,"projectId"), userId=val(fd,"userId"), role=val(fd,"role");
  if (!z.string().uuid().safeParse(userId).success || !["manager","member","viewer"].includes(role)) throw new Error("Select a valid member and role.");
  const {organization}=await context(slug);
  await requireProjectRole(organization.id, projectId, ["manager"]);
  await withRLS(async tx=>{
    const [member]=await tx.select({userId:memberships.userId}).from(memberships).where(and(
      eq(memberships.organizationId,organization.id),eq(memberships.userId,userId),eq(memberships.status,"active")
    )).limit(1);
    if(!member) throw new Error("User is not an active member of this organization.");
    await tx.insert(projectMembers).values({organizationId:organization.id,projectId,userId,role});
  });
  await refresh(slug,projectId);
}
export async function removeProjectMemberAction(fd: FormData) {
  const slug=val(fd,"organization"), projectId=val(fd,"projectId"), memberId=val(fd,"memberId");
  const {organization}=await context(slug);
  await requireProjectRole(organization.id, projectId, ["manager"]);
  await withRLS(tx=>tx.delete(projectMembers).where(and(eq(projectMembers.id,memberId),eq(projectMembers.projectId,projectId),eq(projectMembers.organizationId,organization.id))));
  await refresh(slug,projectId);
}

export async function createMilestoneAction(fd: FormData) {
  const slug=val(fd,"organization"), projectId=val(fd,"projectId");
  const name=val(fd,"name").trim(), dueDate=val(fd,"dueDate") || null, description=val(fd,"description").trim();
  const status=val(fd,"status") || "pending";
  if(name.length<2 || name.length>255 || !["pending","in_progress","completed","cancelled"].includes(status) || (dueDate && !z.string().date().safeParse(dueDate).success)) throw new Error("Invalid milestone data.");
  const {organization,user}=await context(slug);
  await requireProjectRole(organization.id, projectId, ["manager"]);
  await withRLS(tx=>tx.insert(projectMilestones).values({
    organizationId:organization.id,projectId,name,dueDate,description:description||null,status,
    createdBy:user.id,completedAt:status==="completed"?new Date():null,
  }));
  await refresh(slug,projectId);
}
export async function updateMilestoneAction(fd: FormData) {
  const slug=val(fd,"organization"), projectId=val(fd,"projectId"), milestoneId=val(fd,"milestoneId");
  const status=val(fd,"status"), dueDate=val(fd,"dueDate")||null, name=val(fd,"name").trim();
  if(name.length<2 || !["pending","in_progress","completed","cancelled"].includes(status) || (dueDate && !z.string().date().safeParse(dueDate).success)) throw new Error("Invalid milestone data.");
  const {organization}=await context(slug);
  await requireProjectRole(organization.id, projectId, ["manager"]);
  await withRLS(tx=>tx.update(projectMilestones).set({name,status,dueDate,description:val(fd,"description").trim()||null,completedAt:status==="completed"?new Date():null,updatedAt:new Date()}).where(and(
    eq(projectMilestones.id,milestoneId),eq(projectMilestones.projectId,projectId),eq(projectMilestones.organizationId,organization.id)
  )));
  await refresh(slug,projectId);
}
export async function deleteMilestoneAction(fd: FormData) {
  const slug=val(fd,"organization"), projectId=val(fd,"projectId"), milestoneId=val(fd,"milestoneId");
  const {organization}=await context(slug);
  await requireProjectRole(organization.id, projectId, ["manager"]);
  await withRLS(tx=>tx.delete(projectMilestones).where(and(eq(projectMilestones.id,milestoneId),eq(projectMilestones.projectId,projectId),eq(projectMilestones.organizationId,organization.id))));
  await refresh(slug,projectId);
}

export async function createProjectTaskAction(fd: FormData) {
  const slug=val(fd,"organization"), projectId=val(fd,"projectId");
  const parsed=taskSchema.safeParse({
    taskCode:val(fd,"taskCode"),title:val(fd,"title"),description:val(fd,"description")||undefined,
    status:val(fd,"status"),priority:val(fd,"priority"),assignedTo:val(fd,"assignedTo"),milestoneId:val(fd,"milestoneId"),
    startDate:val(fd,"startDate"),dueDate:val(fd,"dueDate"),estimatedHours:val(fd,"estimatedHours"),actualHours:val(fd,"actualHours"),
  });
  if(!parsed.success) throw new Error(parsed.error.issues[0]?.message ?? "Invalid task data.");
  const {organization,user}=await context(slug);
  const projectAccess = await requireProjectRole(organization.id, projectId, ["manager", "member"]);
  if (projectAccess.projectRole === "member" && parsed.data.assignedTo !== user.id) {
    throw new Error("Members can only create tasks assigned to themselves.");
  }
  await withRLS(async tx=>{
    if(parsed.data.assignedTo) {
      const [member]=await tx.select({userId:memberships.userId}).from(memberships).where(and(eq(memberships.organizationId,organization.id),eq(memberships.userId,parsed.data.assignedTo),eq(memberships.status,"active"))).limit(1);
      if(!member) throw new Error("Assignee must be an active organization member.");
    }
    if(parsed.data.milestoneId) {
      const [milestone]=await tx.select({id:projectMilestones.id}).from(projectMilestones).where(and(
        eq(projectMilestones.id,parsed.data.milestoneId),eq(projectMilestones.projectId,projectId),eq(projectMilestones.organizationId,organization.id)
      )).limit(1);
      if(!milestone) throw new Error("Selected milestone does not belong to this project.");
    }
    if(parsed.data.milestoneId) {
      const [milestone]=await tx.select({id:projectMilestones.id}).from(projectMilestones).where(and(
        eq(projectMilestones.id,parsed.data.milestoneId),eq(projectMilestones.projectId,projectId),eq(projectMilestones.organizationId,organization.id)
      )).limit(1);
      if(!milestone) throw new Error("Selected milestone does not belong to this project.");
    }
    await tx.insert(projectTasks).values({
      organizationId:organization.id,projectId,...parsed.data,
      description:parsed.data.description||null,createdBy:user.id,
      completedAt:parsed.data.status==="completed"?new Date():null,
    });
    await updateProjectProgress(tx,organization.id,projectId);
  });
  await refresh(slug,projectId);
}
export async function updateProjectTaskAction(fd: FormData) {
  const slug=val(fd,"organization"), projectId=val(fd,"projectId"), taskId=val(fd,"taskId");
  const parsed=taskSchema.safeParse({
    taskCode:val(fd,"taskCode"),title:val(fd,"title"),description:val(fd,"description")||undefined,
    status:val(fd,"status"),priority:val(fd,"priority"),assignedTo:val(fd,"assignedTo"),milestoneId:val(fd,"milestoneId"),
    startDate:val(fd,"startDate"),dueDate:val(fd,"dueDate"),estimatedHours:val(fd,"estimatedHours"),actualHours:val(fd,"actualHours"),
  });
  if(!parsed.success) throw new Error(parsed.error.issues[0]?.message ?? "Invalid task data.");
  const {organization}=await context(slug);
  const taskAccess = await requireAssignedTaskAccess(organization.id, projectId, taskId);
  if (taskAccess.projectRole === "member" && parsed.data.assignedTo !== taskAccess.userId) {
    throw new Error("Members cannot reassign their tasks to another user.");
  }
  await withRLS(async tx=>{
    if(parsed.data.assignedTo) {
      const [member]=await tx.select({userId:memberships.userId}).from(memberships).where(and(eq(memberships.organizationId,organization.id),eq(memberships.userId,parsed.data.assignedTo),eq(memberships.status,"active"))).limit(1);
      if(!member) throw new Error("Assignee must be an active organization member.");
    }
    const result=await tx.update(projectTasks).set({
      ...parsed.data,description:parsed.data.description||null,
      completedAt:parsed.data.status==="completed"?new Date():null,updatedAt:new Date(),
    }).where(and(eq(projectTasks.id,taskId),eq(projectTasks.projectId,projectId),eq(projectTasks.organizationId,organization.id))).returning({id:projectTasks.id});
    if(!result.length) throw new Error("Task not found.");
    await updateProjectProgress(tx,organization.id,projectId);
  });
  await refresh(slug,projectId);
}
export async function deleteProjectTaskAction(fd: FormData) {
  const slug=val(fd,"organization"), projectId=val(fd,"projectId"), taskId=val(fd,"taskId");
  const {organization}=await context(slug);
  await requireProjectRole(organization.id, projectId, ["manager"]);
  await withRLS(async tx=>{
    await tx.delete(projectTasks).where(and(eq(projectTasks.id,taskId),eq(projectTasks.projectId,projectId),eq(projectTasks.organizationId,organization.id)));
    await updateProjectProgress(tx,organization.id,projectId);
  });
  await refresh(slug,projectId);
}
async function updateProjectProgress(tx: Parameters<Parameters<typeof withRLS>[0]>[0], organizationId:string, projectId:string) {
  const [stats]=await tx.select({
    total:sql<number>`count(*)`,
    completed:sql<number>`count(*) filter (where ${projectTasks.status}='completed')`,
  }).from(projectTasks).where(and(eq(projectTasks.organizationId,organizationId),eq(projectTasks.projectId,projectId),ne(projectTasks.status,"cancelled")));
  const total=Number(stats?.total??0), completed=Number(stats?.completed??0);
  await tx.update(projects).set({progress:total?Math.round(completed/total*100):0,updatedAt:new Date()}).where(and(eq(projects.id,projectId),eq(projects.organizationId,organizationId)));
}

export async function createTaskCommentAction(fd: FormData) {
  const slug=val(fd,"organization"), projectId=val(fd,"projectId"), taskId=val(fd,"taskId"), comment=val(fd,"comment").trim();
  if(!comment || comment.length>5000) throw new Error("Comment must contain 1–5000 characters.");
  const {organization,user}=await context(slug);
  await requireAssignedTaskAccess(organization.id, projectId, taskId);
  await withRLS(async tx=>{
    const [task]=await tx.select({id:projectTasks.id}).from(projectTasks).where(and(
      eq(projectTasks.id,taskId),eq(projectTasks.projectId,projectId),eq(projectTasks.organizationId,organization.id)
    )).limit(1);
    if(!task) throw new Error("Task does not belong to this project.");
    await tx.insert(projectTaskComments).values({organizationId:organization.id,taskId,comment,createdBy:user.id});
  });
  await refresh(slug,projectId);
}
export async function deleteTaskCommentAction(fd: FormData) {
  const slug=val(fd,"organization"), projectId=val(fd,"projectId"), commentId=val(fd,"commentId");
  const {organization}=await context(slug);
  await requireTaskCommentDeleteAccess(organization.id, projectId, commentId);
  await withRLS(tx=>tx.delete(projectTaskComments).where(and(eq(projectTaskComments.id,commentId),eq(projectTaskComments.organizationId,organization.id))));
  await refresh(slug,projectId);
}
