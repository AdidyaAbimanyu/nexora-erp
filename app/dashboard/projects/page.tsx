import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Plus, FolderKanban, ListTodo, Users } from "lucide-react";
import { getActiveOrganization } from "@/lib/db/queries/organizations";
import { getOrganizationAccess } from "@/lib/auth/authorization";
import { getProjects } from "@/lib/db/queries/projects";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";

export const instant = false;
type Props = { searchParams: Promise<{ organization?: string; search?: string; status?: string }> };
const statuses = ["planning","active","on_hold","completed","cancelled"];
const statusClass: Record<string,string> = {
  planning:"border-slate-200 bg-slate-100 text-slate-700",
  active:"border-blue-200 bg-blue-50 text-blue-700",
  on_hold:"border-amber-200 bg-amber-50 text-amber-700",
  completed:"border-emerald-200 bg-emerald-50 text-emerald-700",
  cancelled:"border-rose-200 bg-rose-50 text-rose-700",
};
export default async function ProjectsPage({searchParams}:Props) {
  await connection();
  const p=await searchParams;
  if(!p.organization) redirect("/dashboard");
  const org=await getActiveOrganization(p.organization);
  if(!org) redirect("/dashboard");
  const [projects, access]=await Promise.all([getProjects(org.id,{search:p.search,status:p.status}),getOrganizationAccess(org.id)]);
  const canCreateProject=access.role==="owner"||access.role==="manager";
  const total=projects.length, active=projects.filter(p=>p.status==="active").length;
  const completed=projects.filter(p=>p.status==="completed").length;
  const tasks=projects.reduce((sum,p)=>sum+p.taskCount,0);
  return <div className="mx-auto w-full max-w-7xl space-y-7 p-6 lg:p-8">
    <div className="flex flex-wrap items-center justify-between gap-4">
      <div><p className="text-sm text-muted-foreground">Operations / Project Management</p><h1 className="text-2xl font-semibold">Projects</h1><p className="text-sm text-muted-foreground">Plan projects, coordinate teams, and track delivery.</p></div>
      {canCreateProject&&<Link href={`/dashboard/projects/new?organization=${org.slug}`}><Button><Plus className="mr-2 h-4 w-4"/>New Project</Button></Link>}
    </div>
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {[{label:"Total Projects",value:total,icon:FolderKanban},{label:"Active Projects",value:active,icon:FolderKanban},{label:"Completed",value:completed,icon:FolderKanban},{label:"Tracked Tasks",value:tasks,icon:ListTodo}].map(item=>{const Icon=item.icon;return <Card key={item.label} className="shadow-none"><CardContent className="flex items-center justify-between p-5"><div><p className="text-sm text-muted-foreground">{item.label}</p><p className="mt-2 text-2xl font-semibold">{item.value}</p></div><Icon className="h-5 w-5 text-muted-foreground"/></CardContent></Card>;})}
    </div>
    <form className="flex flex-wrap gap-2">
      <input type="hidden" name="organization" value={org.slug}/>
      <Input name="search" placeholder="Search project name or code..." defaultValue={p.search} className="min-w-55 flex-1"/>
      <select name="status" defaultValue={p.status??""} className="h-10 rounded-md border bg-background px-3 text-sm"><option value="">All statuses</option>{statuses.map(s=><option key={s} value={s}>{s.replace("_"," ")}</option>)}</select>
      <Button type="submit" variant="outline">Filter</Button>
      <Link href={`/dashboard/projects?organization=${org.slug}`}><Button type="button" variant="ghost">Reset</Button></Link>
    </form>
    {projects.length===0 ? <Card className="shadow-none"><CardContent className="flex flex-col items-center py-16 text-center"><FolderKanban className="h-10 w-10 text-muted-foreground"/><h2 className="mt-4 font-semibold">No projects found</h2><p className="mt-1 text-sm text-muted-foreground">{canCreateProject?"Create a project to start planning work and assigning tasks.":"No projects are available in this organization yet."}</p>{canCreateProject&&<Link className="mt-4" href={`/dashboard/projects/new?organization=${org.slug}`}><Button><Plus className="mr-2 h-4 w-4"/>Create Project</Button></Link>}</CardContent></Card> :
    <div className="grid gap-4 lg:grid-cols-2">{projects.map(project=><Card key={project.id} className="shadow-none"><CardContent className="space-y-4 p-5">
      <div className="flex items-start justify-between gap-3"><div className="min-w-0"><p className="font-mono text-xs text-muted-foreground">{project.projectCode}</p><Link href={`/dashboard/projects/${project.id}?organization=${org.slug}`} className="mt-1 block truncate text-lg font-semibold hover:text-primary hover:underline">{project.name}</Link></div><Badge variant="outline" className={statusClass[project.status]??""}>{project.status.replace("_"," ")}</Badge></div>
      <p className="line-clamp-2 min-h-10 text-sm text-muted-foreground">{project.description||"No project description."}</p>
      <div className="flex items-center justify-between text-xs text-muted-foreground"><span>{project.priority.toUpperCase()} priority</span><span>{project.startDate??"No start date"} · {project.dueDate??"No due date"}</span></div>
      <div><div className="mb-1 flex justify-between text-xs"><span className="text-muted-foreground">Progress</span><span className="font-medium">{project.progress}%</span></div><div className="h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-blue-600" style={{width:`${project.progress}%`}}/></div></div>
      <div className="flex items-center justify-between border-t pt-3 text-xs text-muted-foreground"><span className="inline-flex items-center gap-1"><ListTodo className="h-3.5 w-3.5"/>{project.taskCount} tasks</span><span className="inline-flex items-center gap-1"><Users className="h-3.5 w-3.5"/>{project.memberCount} members</span><Link href={`/dashboard/projects/${project.id}?organization=${org.slug}`} className="font-medium text-primary hover:underline">Manage project →</Link></div>
    </CardContent></Card>)}</div>}
  </div>;
}
