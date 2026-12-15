import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { ArrowLeft, CalendarDays, ListTodo, Users, Flag } from "lucide-react";
import { getActiveOrganization } from "@/lib/db/queries/organizations";
import { getOrganizationAccess } from "@/lib/auth/authorization";
import { getProjectById, getOrganizationProjectUsers } from "@/lib/db/queries/projects";
import {
  updateProjectAction, deleteProjectAction, addProjectMemberAction, removeProjectMemberAction,
  createMilestoneAction, updateMilestoneAction, deleteMilestoneAction,
  createProjectTaskAction, updateProjectTaskAction, deleteProjectTaskAction,
  createTaskCommentAction, deleteTaskCommentAction,
} from "@/lib/actions/projects";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const instant=false;
const taskStatuses=["todo","in_progress","in_review","blocked","completed","cancelled"];
const taskPriorities=["low","medium","high","urgent"];
const milestoneStatuses=["pending","in_progress","completed","cancelled"];
const input="h-10 w-full rounded-md border bg-background px-3 text-sm";
const label="mb-1 block text-xs font-medium text-muted-foreground";
const statusClass:Record<string,string>={todo:"bg-slate-100 text-slate-700",in_progress:"bg-blue-50 text-blue-700",in_review:"bg-violet-50 text-violet-700",blocked:"bg-rose-50 text-rose-700",completed:"bg-emerald-50 text-emerald-700",cancelled:"bg-slate-100 text-slate-500"};
export default async function ProjectDetailPage({params,searchParams}:{params:Promise<{id:string}>;searchParams:Promise<{organization?:string}>}) {
  await connection(); const [route,p]=await Promise.all([params,searchParams]);
  if(!p.organization) redirect("/dashboard");
  const org=await getActiveOrganization(p.organization); if(!org) redirect("/dashboard");
  const [project,users,access]=await Promise.all([getProjectById(org.id,route.id),getOrganizationProjectUsers(org.id),getOrganizationAccess(org.id)]);
  if(!project) notFound();
  const projectRole=project.members.find(member=>member.userId===access.userId)?.role;
  const canManageProject=access.role==="owner"||access.role==="manager"||projectRole==="manager";
  const isProjectMember=projectRole==="member";
  const canCreateTask=canManageProject||isProjectMember;
  const commentsByTask=new Map<string,typeof project.comments>();
  for(const comment of project.comments){const arr=commentsByTask.get(comment.taskId)??[];arr.push(comment);commentsByTask.set(comment.taskId,arr);}

  return <div className="mx-auto w-full max-w-7xl space-y-7 p-6 lg:p-8">
    <Link href={`/dashboard/projects?organization=${org.slug}`} className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="h-4 w-4"/>Back to Projects</Link>
    <div className="flex flex-wrap items-start justify-between gap-4"><div><p className="font-mono text-xs text-muted-foreground">{project.projectCode} · Project Management</p><h1 className="mt-1 text-2xl font-semibold">{project.name}</h1><p className="mt-1 max-w-3xl text-sm text-muted-foreground">{project.description||"No project description."}</p></div><Badge variant="outline" className="capitalize">{project.status.replace("_"," ")}</Badge></div>
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {[{label:"Progress",value:`${project.progress}%`,icon:Flag},{label:"Tasks",value:String(project.tasks.length),icon:ListTodo},{label:"Milestones",value:String(project.milestones.length),icon:CalendarDays},{label:"Team Members",value:String(project.members.length),icon:Users}].map(x=>{const Icon=x.icon;return <Card key={x.label} className="shadow-none"><CardContent className="flex items-center justify-between p-5"><div><p className="text-sm text-muted-foreground">{x.label}</p><p className="mt-2 text-2xl font-semibold">{x.value}</p></div><Icon className="h-5 w-5 text-muted-foreground"/></CardContent></Card>;})}
    </div>
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
      <div className="space-y-6">
        <Card className="shadow-none"><CardHeader><CardTitle className="text-base">Project Tasks</CardTitle></CardHeader><CardContent className="space-y-4">
          {project.tasks.length===0?<p className="py-6 text-center text-sm text-muted-foreground">No tasks yet. Add the first task below.</p>:project.tasks.map(task=><div key={task.id} className="space-y-3 rounded-lg border p-4">
            <div className="flex flex-wrap items-start justify-between gap-2"><div><p className="font-mono text-xs text-muted-foreground">{task.taskCode}</p><h3 className="font-semibold">{task.title}</h3><p className="text-xs text-muted-foreground">{task.assigneeName??"Unassigned"} · Due {task.dueDate??"not set"}</p></div><Badge variant="outline" className={statusClass[task.status]??""}>{task.status.replace("_"," ")}</Badge></div>
            {task.description&&<p className="text-sm text-muted-foreground">{task.description}</p>}
            {(canManageProject||(isProjectMember&&task.assignedTo===access.userId))&&<details className="rounded-md bg-slate-50 p-3"><summary className="cursor-pointer text-sm font-medium">Edit task</summary>
              <form action={updateProjectTaskAction} className="mt-3 grid gap-3 sm:grid-cols-2">
                <input type="hidden" name="organization" value={org.slug}/><input type="hidden" name="projectId" value={project.id}/><input type="hidden" name="taskId" value={task.id}/>
                <div><label className={label}>Task Code</label><input className={input} name="taskCode" required defaultValue={task.taskCode}/></div>
                <div><label className={label}>Title</label><input className={input} name="title" required defaultValue={task.title}/></div>
                <div><label className={label}>Status</label><select className={input} name="status" defaultValue={task.status}>{taskStatuses.map(s=><option key={s} value={s}>{s.replace("_"," ")}</option>)}</select></div>
                <div><label className={label}>Priority</label><select className={input} name="priority" defaultValue={task.priority}>{taskPriorities.map(s=><option key={s} value={s}>{s}</option>)}</select></div>
                <div><label className={label}>Assignee</label>{isProjectMember&&!canManageProject?<><input type="hidden" name="assignedTo" value={access.userId}/><div className="flex h-10 items-center rounded-md border bg-slate-50 px-3 text-sm">Assigned to you</div></>:<select className={input} name="assignedTo" defaultValue={task.assignedTo??""}><option value="">Unassigned</option>{users.map(u=><option key={u.id} value={u.id}>{u.fullName??"Unnamed user"}</option>)}</select>}</div>
                <div><label className={label}>Milestone</label><select className={input} name="milestoneId" defaultValue={task.milestoneId??""}><option value="">No milestone</option>{project.milestones.map(m=><option key={m.id} value={m.id}>{m.name}</option>)}</select></div>
                <div><label className={label}>Start Date</label><input className={input} type="date" name="startDate" defaultValue={task.startDate??""}/></div>
                <div><label className={label}>Due Date</label><input className={input} type="date" name="dueDate" defaultValue={task.dueDate??""}/></div>
                <div><label className={label}>Estimated Hours</label><input className={input} type="number" min="0" step="0.25" name="estimatedHours" defaultValue={task.estimatedHours??""}/></div>
                <div><label className={label}>Actual Hours</label><input className={input} type="number" min="0" step="0.25" name="actualHours" defaultValue={task.actualHours??""}/></div>
                <div className="sm:col-span-2"><label className={label}>Description</label><textarea className="w-full rounded-md border bg-background px-3 py-2 text-sm" rows={2} name="description" defaultValue={task.description??""}/></div>
                <div className="flex gap-2 sm:col-span-2"><Button size="sm" type="submit">Save Task</Button></div>
              </form>
            </details>}
            <div className="space-y-2 border-t pt-3"><p className="text-xs font-semibold text-muted-foreground">Comments</p>
              {(commentsByTask.get(task.id)??[]).map(comment=><div key={comment.id} className="flex items-start justify-between gap-3 text-sm"><div><p>{comment.comment}</p><p className="text-xs text-muted-foreground">{comment.authorName??"User"} · {new Date(comment.createdAt).toLocaleString("id-ID")}</p></div>{(canManageProject||(isProjectMember&&comment.createdBy===access.userId))&&<form action={deleteTaskCommentAction}><input type="hidden" name="organization" value={org.slug}/><input type="hidden" name="projectId" value={project.id}/><input type="hidden" name="commentId" value={comment.id}/><button className="text-xs text-rose-600 hover:underline" type="submit">Delete</button></form>}</div>)}
              {(canManageProject||(isProjectMember&&task.assignedTo===access.userId))&&<form action={createTaskCommentAction} className="flex gap-2"><input type="hidden" name="organization" value={org.slug}/><input type="hidden" name="projectId" value={project.id}/><input type="hidden" name="taskId" value={task.id}/><input name="comment" required maxLength={5000} placeholder="Write a comment..." className="h-9 min-w-0 flex-1 rounded-md border px-3 text-sm"/><Button size="sm" type="submit">Comment</Button></form>}
            </div>
            {canManageProject&&<form action={deleteProjectTaskAction} className="text-right"><input type="hidden" name="organization" value={org.slug}/><input type="hidden" name="projectId" value={project.id}/><input type="hidden" name="taskId" value={task.id}/><button type="submit" className="text-xs text-rose-600 hover:underline">Delete task</button></form>}
          </div>)}
         </CardContent></Card>
        {canCreateTask&&<Card className="shadow-none"><CardHeader><CardTitle className="text-base">Add Task</CardTitle></CardHeader><CardContent><form action={createProjectTaskAction} className="grid gap-3 sm:grid-cols-2">
          <input type="hidden" name="organization" value={org.slug}/><input type="hidden" name="projectId" value={project.id}/>
          <div><label className={label}>Task Code *</label><input className={input} name="taskCode" required placeholder="TASK-001"/></div><div><label className={label}>Title *</label><input className={input} name="title" required placeholder="Prepare project brief"/></div>
          <div><label className={label}>Status</label><select className={input} name="status" defaultValue="todo">{taskStatuses.map(s=><option key={s} value={s}>{s.replace("_"," ")}</option>)}</select></div><div><label className={label}>Priority</label><select className={input} name="priority" defaultValue="medium">{taskPriorities.map(s=><option key={s} value={s}>{s}</option>)}</select></div>
          <div><label className={label}>Assignee</label>{isProjectMember&&!canManageProject?<><input type="hidden" name="assignedTo" value={access.userId}/><div className="flex h-10 items-center rounded-md border bg-slate-50 px-3 text-sm">Assigned to you</div></>:<select className={input} name="assignedTo"><option value="">Unassigned</option>{users.map(u=><option key={u.id} value={u.id}>{u.fullName??"Unnamed user"}</option>)}</select>}</div><div><label className={label}>Milestone</label><select className={input} name="milestoneId"><option value="">No milestone</option>{project.milestones.map(m=><option key={m.id} value={m.id}>{m.name}</option>)}</select></div>
          <div><label className={label}>Start Date</label><input className={input} type="date" name="startDate"/></div><div><label className={label}>Due Date</label><input className={input} type="date" name="dueDate"/></div>
          <div><label className={label}>Estimated Hours</label><input className={input} type="number" min="0" step="0.25" name="estimatedHours"/></div><div><label className={label}>Actual Hours</label><input className={input} type="number" min="0" step="0.25" name="actualHours"/></div>
          <div className="sm:col-span-2"><label className={label}>Description</label><textarea className="w-full rounded-md border px-3 py-2 text-sm" name="description" rows={2}/></div><div className="sm:col-span-2"><Button type="submit">Add Task</Button></div>
        </form></CardContent></Card>}
      </div>
      <aside className="space-y-6">
        {canManageProject&&<Card className="shadow-none"><CardHeader><CardTitle className="text-base">Project Details</CardTitle></CardHeader><CardContent><form action={updateProjectAction} className="space-y-3">
          <input type="hidden" name="organization" value={org.slug}/><input type="hidden" name="projectId" value={project.id}/>
          <div><label className={label}>Project Code</label><input className={input} name="projectCode" required defaultValue={project.projectCode}/></div><div><label className={label}>Project Name</label><input className={input} name="name" required defaultValue={project.name}/></div>
          <div><label className={label}>Status</label><select className={input} name="status" defaultValue={project.status}>{["planning","active","on_hold","completed","cancelled"].map(s=><option key={s} value={s}>{s.replace("_"," ")}</option>)}</select></div>
          <div><label className={label}>Priority</label><select className={input} name="priority" defaultValue={project.priority}>{taskPriorities.map(s=><option key={s} value={s}>{s}</option>)}</select></div>
          <div><label className={label}>Start Date</label><input className={input} type="date" name="startDate" defaultValue={project.startDate??""}/></div><div><label className={label}>Due Date</label><input className={input} type="date" name="dueDate" defaultValue={project.dueDate??""}/></div>
          <div><label className={label}>Budget</label><input className={input} type="number" min="0" step="0.01" name="budget" defaultValue={project.budget??""}/></div><div><label className={label}>Currency</label><input className={input} name="currencyCode" maxLength={3} defaultValue={project.currencyCode}/></div>
          <div><label className={label}>Progress — calculated from completed tasks</label><input type="hidden" name="progress" value={project.progress}/><div className="flex h-10 items-center rounded-md border bg-slate-50 px-3 text-sm font-medium">{project.progress}%</div></div>
          <div><label className={label}>Description</label><textarea className="w-full rounded-md border px-3 py-2 text-sm" rows={3} name="description" defaultValue={project.description??""}/></div>
          <Button type="submit" className="w-full">Save Project</Button>
        </form><form action={deleteProjectAction} className="mt-3 border-t pt-3"><input type="hidden" name="organization" value={org.slug}/><input type="hidden" name="projectId" value={project.id}/><button type="submit" className="w-full text-sm text-rose-600 hover:underline">Delete project and its related data</button></form></CardContent></Card>}
        {canManageProject&&<Card className="shadow-none"><CardHeader><CardTitle className="text-base">Milestones</CardTitle></CardHeader><CardContent className="space-y-4">
          {project.milestones.map(m=><div key={m.id} className="rounded-md border p-3"><p className="font-medium">{m.name}</p><p className="text-xs text-muted-foreground">{m.status.replace("_"," ")} · {m.dueDate??"No due date"}</p><details className="mt-2"><summary className="cursor-pointer text-xs font-medium text-primary">Edit milestone</summary><form action={updateMilestoneAction} className="mt-2 space-y-2"><input type="hidden" name="organization" value={org.slug}/><input type="hidden" name="projectId" value={project.id}/><input type="hidden" name="milestoneId" value={m.id}/><input className={input} name="name" required defaultValue={m.name}/><select className={input} name="status" defaultValue={m.status}>{milestoneStatuses.map(s=><option key={s} value={s}>{s.replace("_"," ")}</option>)}</select><input className={input} type="date" name="dueDate" defaultValue={m.dueDate??""}/><textarea className="w-full rounded-md border px-3 py-2 text-sm" name="description" defaultValue={m.description??""}/><Button size="sm" type="submit">Save</Button></form></details><form action={deleteMilestoneAction} className="mt-2 text-right"><input type="hidden" name="organization" value={org.slug}/><input type="hidden" name="projectId" value={project.id}/><input type="hidden" name="milestoneId" value={m.id}/><button className="text-xs text-rose-600 hover:underline" type="submit">Delete</button></form></div>)}
          <form action={createMilestoneAction} className="space-y-2 border-t pt-4"><p className="text-sm font-semibold">Add Milestone</p><input type="hidden" name="organization" value={org.slug}/><input type="hidden" name="projectId" value={project.id}/><input className={input} name="name" required placeholder="Milestone name"/><input className={input} type="date" name="dueDate"/><select className={input} name="status"><option value="pending">Pending</option><option value="in_progress">In Progress</option><option value="completed">Completed</option></select><textarea className="w-full rounded-md border px-3 py-2 text-sm" rows={2} name="description" placeholder="Description"/><Button type="submit" className="w-full" size="sm">Add Milestone</Button></form>
        </CardContent></Card>}
        {canManageProject&&<Card className="shadow-none"><CardHeader><CardTitle className="text-base">Project Team</CardTitle></CardHeader><CardContent className="space-y-3">
          {project.members.map(m=><div key={m.id} className="flex items-center justify-between gap-2 text-sm"><div><p className="font-medium">{m.fullName??"Unnamed user"}</p><p className="text-xs capitalize text-muted-foreground">{m.role}</p></div><form action={removeProjectMemberAction}><input type="hidden" name="organization" value={org.slug}/><input type="hidden" name="projectId" value={project.id}/><input type="hidden" name="memberId" value={m.id}/><button className="text-xs text-rose-600 hover:underline" type="submit">Remove</button></form></div>)}
          <form action={addProjectMemberAction} className="space-y-2 border-t pt-4"><p className="text-sm font-semibold">Add Team Member</p><input type="hidden" name="organization" value={org.slug}/><input type="hidden" name="projectId" value={project.id}/><select className={input} name="userId" required defaultValue=""><option value="" disabled>Select organization user</option>{users.filter(u=>!project.members.some(m=>m.userId===u.id)).map(u=><option key={u.id} value={u.id}>{u.fullName??"Unnamed user"}</option>)}</select><select className={input} name="role"><option value="member">Member</option><option value="manager">Manager</option><option value="viewer">Viewer</option></select><Button type="submit" size="sm" className="w-full">Add Member</Button></form>
         </CardContent></Card>}
       </aside>
    </div>
  </div>;
}
