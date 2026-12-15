import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { ArrowLeft } from "lucide-react";
import { getActiveOrganization } from "@/lib/db/queries/organizations";
import { getOrganizationAccess } from "@/lib/auth/authorization";
import { createProjectAction } from "@/lib/actions/projects";
import { Button } from "@/components/ui/button";

export const instant=false;
export default async function NewProjectPage({searchParams}:{searchParams:Promise<{organization?:string}>}) {
  await connection(); const p=await searchParams;
  if(!p.organization) redirect("/dashboard");
  const org=await getActiveOrganization(p.organization); if(!org) redirect("/dashboard");
  const access=await getOrganizationAccess(org.id);
  if(access.role!=="owner"&&access.role!=="manager") redirect(`/dashboard/projects?organization=${org.slug}`);
  return <div className="mx-auto max-w-4xl space-y-6 p-6 lg:p-8">
    <Link href={`/dashboard/projects?organization=${org.slug}`} className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="h-4 w-4"/>Back to Projects</Link>
    <div><p className="text-sm text-muted-foreground">Project Management / New Project</p><h1 className="text-2xl font-semibold">Create Project</h1><p className="text-sm text-muted-foreground">Set up a project for {org.name}.</p></div>
    <form action={createProjectAction} className="space-y-6 rounded-xl border bg-white p-6 shadow-sm">
      <input type="hidden" name="organization" value={org.slug}/>
      <div className="grid gap-5 sm:grid-cols-2">
        <div className="space-y-1"><label htmlFor="projectCode" className="text-sm font-medium">Project Code *</label><input id="projectCode" name="projectCode" required maxLength={50} placeholder="PRJ-001" className="h-10 w-full rounded-md border px-3 text-sm"/></div>
        <div className="space-y-1"><label htmlFor="name" className="text-sm font-medium">Project Name *</label><input id="name" name="name" required minLength={2} maxLength={255} placeholder="Website Redesign" className="h-10 w-full rounded-md border px-3 text-sm"/></div>
        <div className="space-y-1"><label htmlFor="status" className="text-sm font-medium">Status</label><select id="status" name="status" className="h-10 w-full rounded-md border px-3 text-sm"><option value="planning">Planning</option><option value="active">Active</option><option value="on_hold">On Hold</option><option value="completed">Completed</option><option value="cancelled">Cancelled</option></select></div>
        <div className="space-y-1"><label htmlFor="priority" className="text-sm font-medium">Priority</label><select id="priority" name="priority" className="h-10 w-full rounded-md border px-3 text-sm"><option value="low">Low</option><option value="medium" selected>Medium</option><option value="high">High</option><option value="urgent">Urgent</option></select></div>
        <div className="space-y-1"><label htmlFor="startDate" className="text-sm font-medium">Start Date</label><input id="startDate" name="startDate" type="date" className="h-10 w-full rounded-md border px-3 text-sm"/></div>
        <div className="space-y-1"><label htmlFor="dueDate" className="text-sm font-medium">Due Date</label><input id="dueDate" name="dueDate" type="date" className="h-10 w-full rounded-md border px-3 text-sm"/></div>
        <div className="space-y-1"><label htmlFor="budget" className="text-sm font-medium">Budget</label><input id="budget" name="budget" type="number" min="0" step="0.01" placeholder="0.00" className="h-10 w-full rounded-md border px-3 text-sm"/></div>
        <div className="space-y-1"><label htmlFor="currencyCode" className="text-sm font-medium">Currency</label><input id="currencyCode" name="currencyCode" defaultValue="IDR" maxLength={3} required className="h-10 w-full rounded-md border px-3 text-sm"/></div>
      </div>
      <div className="space-y-1"><label htmlFor="description" className="text-sm font-medium">Description</label><textarea id="description" name="description" rows={4} maxLength={5000} placeholder="Describe the project scope and expected outcome..." className="w-full rounded-md border px-3 py-2 text-sm"/></div>
      <input type="hidden" name="progress" value="0"/>
      <div className="flex justify-end gap-2"><Link href={`/dashboard/projects?organization=${org.slug}`}><Button type="button" variant="outline">Cancel</Button></Link><Button type="submit">Create Project</Button></div>
    </form>
  </div>;
}
