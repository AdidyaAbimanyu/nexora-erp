"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { getBusinessDateString } from "@/lib/date";
import { Plus, Trash2 } from "lucide-react";
import { createPurchaseOrderAction, updatePurchaseOrderAction } from "@/lib/actions/procurement";
import type { ProcurementActionState } from "@/lib/actions/procurement";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

type SupplierOption = {id:string; name:string; supplierCode:string};
type InventoryOption = {id:string; name:string; sku:string; unit:string};
type Line = {key:number; itemId:string; description:string; quantity:string; unit:string; unitPrice:string};
type ExistingOrder = {id:string; poNumber:string; supplierId:string; status:string; orderDate:string; expectedDeliveryDate:string|null; currencyCode:string; notes:string|null; items:{itemId:string|null; description:string; quantity:string; unit:string; unitPrice:string}[]};
const initialState:ProcurementActionState={success:false,error:""};
const statuses = ["draft","submitted","approved","ordered","cancelled"];

export default function PurchaseOrderForm({organizationSlug,suppliers,inventory,order}:{organizationSlug:string;suppliers:SupplierOption[];inventory:InventoryOption[];order?:ExistingOrder}) {
  const [state,action,pending]=useActionState(order?updatePurchaseOrderAction:createPurchaseOrderAction,initialState);
  const [lines,setLines]=useState<Line[]>(()=>order?.items.map((line,index)=>({...line,key:index+1,itemId:line.itemId??""}))??[{key:1,itemId:"",description:"",quantity:"1",unit:"pcs",unitPrice:"0"}]);
  function updateLine(key:number,field:keyof Omit<Line,"key">,value:string) { setLines(current=>current.map(line=>line.key===key?{...line,[field]:value}:line)); }
  function selectItem(key:number,id:string) {
    const item=inventory.find(entry=>entry.id===id);
    setLines(current=>current.map(line=>line.key===key?{...line,itemId:id,description:item?.name??line.description,unit:item?.unit??line.unit}:line));
  }
  return <form action={action} className="space-y-6">
    <input type="hidden" name="organization" value={organizationSlug}/>
    {order&&<input type="hidden" name="purchaseOrderId" value={order.id}/>}
    <Card className="shadow-none"><CardHeader><CardTitle>Purchase Order Details</CardTitle></CardHeader><CardContent className="grid gap-5 sm:grid-cols-2">
      <div className="space-y-2"><Label>PO Number *</Label><Input name="poNumber" required defaultValue={order?.poNumber}/></div>
      <div className="space-y-2"><Label>Supplier *</Label><Select name="supplierId" required defaultValue={order?.supplierId}><SelectTrigger><SelectValue placeholder="Select supplier"/></SelectTrigger><SelectContent>{suppliers.map(s=><SelectItem key={s.id} value={s.id}>{s.supplierCode} — {s.name}</SelectItem>)}</SelectContent></Select></div>
      <div className="space-y-2"><Label>Order Date *</Label><Input type="date" name="orderDate" required defaultValue={order?.orderDate??getBusinessDateString()}/></div>
      <div className="space-y-2"><Label>Expected Delivery</Label><Input type="date" name="expectedDeliveryDate" defaultValue={order?.expectedDeliveryDate??""}/></div>
      <div className="space-y-2"><Label>Currency *</Label><Input name="currencyCode" maxLength={3} defaultValue={order?.currencyCode??"IDR"} required/></div>
      <div className="space-y-2"><Label>Status *</Label><Select name="status" defaultValue={order?.status??"draft"}><SelectTrigger><SelectValue/></SelectTrigger><SelectContent>{statuses.map(status=><SelectItem key={status} value={status}>{status.replaceAll("_"," ")}</SelectItem>)}</SelectContent></Select></div>
      <div className="space-y-2 sm:col-span-2"><Label>Notes</Label><textarea name="notes" rows={3} defaultValue={order?.notes??""} className="flex min-h-20 w-full rounded-md border border-input bg-background px-3 py-2 text-sm shadow-sm"/></div>
    </CardContent></Card>
    <Card className="shadow-none"><CardHeader className="flex flex-row items-center justify-between"><CardTitle>Order Items</CardTitle><Button type="button" variant="outline" size="sm" onClick={()=>setLines(current=>[...current,{key:Math.max(0,...current.map(line=>line.key))+1,itemId:"",description:"",quantity:"1",unit:"pcs",unitPrice:"0"}])}><Plus className="mr-2 h-4 w-4"/>Add Item</Button></CardHeader><CardContent className="space-y-4">
      {lines.map((line)=><div key={line.key} className="grid gap-3 rounded-lg border p-4 sm:grid-cols-2 lg:grid-cols-5">
        <div className="space-y-2 lg:col-span-2"><Label>Inventory Item (optional)</Label><Select value={line.itemId||"none"} onValueChange={value=>selectItem(line.key,String(value??"") === "none" ? "" : String(value??""))}><SelectTrigger><SelectValue placeholder="Select inventory item"/></SelectTrigger><SelectContent><SelectItem value="none">Custom item</SelectItem>{inventory.map(item=><SelectItem key={item.id} value={item.id}>{item.sku} — {item.name}</SelectItem>)}</SelectContent></Select><input type="hidden" name="itemId" value={line.itemId}/><Input name="description" placeholder="Description" required value={line.description} onChange={e=>updateLine(line.key,"description",e.target.value)}/></div>
        <div className="space-y-2"><Label>Quantity</Label><Input name="quantity" type="number" min="0.01" step="0.01" required value={line.quantity} onChange={e=>updateLine(line.key,"quantity",e.target.value)}/></div>
        <div className="space-y-2"><Label>Unit</Label><Input name="unit" required value={line.unit} onChange={e=>updateLine(line.key,"unit",e.target.value)}/></div>
        <div className="space-y-2"><Label>Unit Price</Label><div className="flex gap-2"><Input name="unitPrice" type="number" min="0" step="0.01" required value={line.unitPrice} onChange={e=>updateLine(line.key,"unitPrice",e.target.value)}/><Button type="button" variant="outline" size="icon" disabled={lines.length===1} onClick={()=>setLines(current=>current.filter(entry=>entry.key!==line.key))}><Trash2 className="h-4 w-4"/></Button></div></div>
      </div>)}
      <p className="text-xs text-muted-foreground">Line items linked to inventory are references only; receiving stock is recorded separately.</p>
    </CardContent></Card>
    {state.error&&<p role="alert" className="rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">{state.error}</p>}
    <div className="flex justify-between"><Link href={`/dashboard/procurement/purchase-orders?organization=${organizationSlug}`}><Button type="button" variant="outline">Cancel</Button></Link><Button type="submit" disabled={pending||suppliers.length===0}>{pending?"Saving...":order?"Save Changes":"Create Purchase Order"}</Button></div>
  </form>;
}