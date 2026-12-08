import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Building2, FileText, ArrowRight } from "lucide-react";
import { getActiveOrganization } from "@/lib/db/queries/organizations";
import { getSupplierStats, getPurchaseOrderStats } from "@/lib/db/queries/procurement";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const instant = false;
export default async function ProcurementPage({searchParams}:{searchParams:Promise<{organization?:string}>}) {
  await connection();
  const params=await searchParams;
  if(!params.organization) redirect("/dashboard");
  const organization=await getActiveOrganization(params.organization);
  if(!organization) redirect("/dashboard");
  const [suppliers,orders]=await Promise.all([getSupplierStats(organization.id),getPurchaseOrderStats(organization.id)]);
  const cards=[{title:"Suppliers",value:suppliers.total,description:`${suppliers.active} active suppliers`,href:`/dashboard/procurement/suppliers?organization=${organization.slug}`,icon:Building2},{title:"Purchase Orders",value:orders.total,description:`${orders.ordered+orders.partiallyReceived} awaiting/partially received`,href:`/dashboard/procurement/purchase-orders?organization=${organization.slug}`,icon:FileText}];
  return <div className="mx-auto w-full max-w-7xl space-y-8 p-6 lg:p-8"><div><p className="text-sm text-muted-foreground">Operations</p><h1 className="text-2xl font-semibold tracking-tight">Procurement</h1><p className="mt-1 text-sm text-muted-foreground">Manage suppliers and purchase orders for {organization.name}.</p></div><div className="grid gap-5 md:grid-cols-2">{cards.map(card=><Link key={card.title} href={card.href}><Card className="h-full shadow-none transition-colors hover:border-primary/40"><CardHeader className="flex flex-row items-center justify-between"><CardTitle className="text-base">{card.title}</CardTitle><card.icon className="h-5 w-5 text-muted-foreground"/></CardHeader><CardContent><p className="text-3xl font-semibold">{card.value}</p><p className="mt-1 text-sm text-muted-foreground">{card.description}</p><span className="mt-5 inline-flex items-center text-sm font-medium">Open {card.title}<ArrowRight className="ml-2 h-4 w-4"/></span></CardContent></Card></Link>)}</div></div>;
}