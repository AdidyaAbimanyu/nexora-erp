"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { receivePurchaseOrderAction } from "@/lib/actions/procurement";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export default function ReceivePurchaseOrderForm({organizationSlug,purchaseOrderId,lines}:{organizationSlug:string;purchaseOrderId:string;lines:{id:string;description:string;quantity:string;receivedQuantity:string}[]}) {
  const [values,setValues]=useState(lines.map(line=>line.receivedQuantity));
  const [error,setError]=useState("");
  const [pending,start]=useTransition();
  const router=useRouter();
  function submit() {
    const data=new FormData();
    data.set("organization",organizationSlug);
    data.set("purchaseOrderId",purchaseOrderId);
    lines.forEach((line,index)=>{data.append("lineId",line.id);data.append("receivedQuantity",values[index]??"0");});
    start(async()=>{const result=await receivePurchaseOrderAction(data);if(!result.success){setError(result.error);return;}router.refresh();});
  }
  return <div className="space-y-4 rounded-lg border p-5"><div><h3 className="font-semibold">Receive Items</h3><p className="text-sm text-muted-foreground">Enter the cumulative quantity received for each line.</p></div>{lines.map((line,index)=><div key={line.id} className="grid gap-2 sm:grid-cols-[1fr_180px] sm:items-center"><Label htmlFor={line.id}>{line.description} <span className="text-muted-foreground">({line.receivedQuantity}/{line.quantity})</span></Label><Input id={line.id} type="number" min={Number(line.receivedQuantity)} max={Number(line.quantity)} step="0.01" value={values[index]} onChange={e=>setValues(current=>current.map((value,i)=>i===index?e.target.value:value))}/></div>)}{error&&<p className="text-sm text-destructive">{error}</p>}<Button type="button" disabled={pending} onClick={submit}>{pending?"Saving...":"Save Received Quantities"}</Button></div>;
}