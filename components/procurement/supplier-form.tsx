"use client";

import Link from "next/link";
import { useActionState } from "react";
import { createSupplierAction, updateSupplierAction } from "@/lib/actions/procurement";
import type { ProcurementActionState } from "@/lib/actions/procurement";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

type Supplier = { id:string; supplierCode:string; name:string; contactPerson:string|null; email:string|null; phone:string|null; address:string|null; taxNumber:string|null; status:string };
const initialState: ProcurementActionState = { success:false, error:"" };

export default function SupplierForm({ organizationSlug, supplier }: { organizationSlug:string; supplier?:Supplier }) {
  const [state, action, pending] = useActionState(supplier ? updateSupplierAction : createSupplierAction, initialState);
  return <form action={action} className="space-y-6">
    <input type="hidden" name="organization" value={organizationSlug}/>
    {supplier && <input type="hidden" name="supplierId" value={supplier.id}/>}
    <Card className="shadow-none"><CardHeader><CardTitle>Supplier Information</CardTitle></CardHeader><CardContent className="grid gap-5 sm:grid-cols-2">
      <div className="space-y-2"><Label htmlFor="supplierCode">Supplier Code *</Label><Input id="supplierCode" name="supplierCode" required defaultValue={supplier?.supplierCode}/></div>
      <div className="space-y-2"><Label htmlFor="name">Supplier Name *</Label><Input id="name" name="name" required defaultValue={supplier?.name}/></div>
      <div className="space-y-2"><Label htmlFor="contactPerson">Contact Person</Label><Input id="contactPerson" name="contactPerson" defaultValue={supplier?.contactPerson ?? ""}/></div>
      <div className="space-y-2"><Label htmlFor="email">Email</Label><Input id="email" name="email" type="email" defaultValue={supplier?.email ?? ""}/></div>
      <div className="space-y-2"><Label htmlFor="phone">Phone</Label><Input id="phone" name="phone" defaultValue={supplier?.phone ?? ""}/></div>
      <div className="space-y-2"><Label htmlFor="taxNumber">Tax Number</Label><Input id="taxNumber" name="taxNumber" defaultValue={supplier?.taxNumber ?? ""}/></div>
      <div className="space-y-2 sm:col-span-2"><Label htmlFor="address">Address</Label><textarea id="address" name="address" rows={3} defaultValue={supplier?.address ?? ""} className="flex min-h-20 w-full rounded-md border border-input bg-background px-3 py-2 text-sm shadow-sm"/></div>
      <div className="space-y-2"><Label>Status *</Label><Select name="status" defaultValue={supplier?.status ?? "active"}><SelectTrigger><SelectValue/></SelectTrigger><SelectContent><SelectItem value="active">Active</SelectItem><SelectItem value="inactive">Inactive</SelectItem></SelectContent></Select></div>
    </CardContent></Card>
    {state.error && <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">{state.error}</p>}
    <div className="flex justify-between"><Link href={`/dashboard/procurement/suppliers?organization=${organizationSlug}`}><Button type="button" variant="outline">Cancel</Button></Link><Button disabled={pending}>{pending ? "Saving..." : supplier ? "Save Changes" : "Create Supplier"}</Button></div>
  </form>;
}