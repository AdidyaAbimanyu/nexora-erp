import Link from "next/link";
import { notFound,redirect } from "next/navigation";
import { connection } from "next/server";
import { ArrowLeft } from "lucide-react";
import { getActiveOrganization } from "@/lib/db/queries/organizations";
import { getSupplierById } from "@/lib/db/queries/procurement";
import SupplierForm from "@/components/procurement/supplier-form";
export const instant=false;
export default async function EditSupplierPage({params,searchParams}:{params:Promise<{id:string}>;searchParams:Promise<{organization?:string}>}) {await connection();const [{id},p]=await Promise.all([params,searchParams]);if(!p.organization)redirect("/dashboard");const org=await getActiveOrganization(p.organization);if(!org)redirect("/dashboard");const supplier=await getSupplierById(org.id,id);if(!supplier)notFound();return <div className="mx-auto max-w-4xl space-y-6 p-6 lg:p-8"><Link href={`/dashboard/procurement/suppliers/${id}?organization=${org.slug}`} className="inline-flex items-center gap-2 text-sm text-muted-foreground"><ArrowLeft className="h-4 w-4"/>Back to Supplier</Link><div><p className="text-sm text-muted-foreground">Procurement / Suppliers / Edit</p><h1 className="text-2xl font-semibold">Edit Supplier</h1></div><SupplierForm organizationSlug={org.slug} supplier={supplier}/></div>; }