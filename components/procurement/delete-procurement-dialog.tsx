"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { deleteSupplierAction, deletePurchaseOrderAction } from "@/lib/actions/procurement";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";

export default function DeleteProcurementDialog({ kind, id, label, organizationSlug }: { kind:"supplier"|"purchase-order"; id:string; label:string; organizationSlug:string }) {
  const [pending,start] = useTransition();
  const [error,setError] = useState("");
  const router = useRouter();
  function remove() {
    const data = new FormData();
    data.set("organization",organizationSlug);
    data.set(kind === "supplier" ? "supplierId" : "purchaseOrderId",id);
    start(async () => {
      const result = kind === "supplier" ? await deleteSupplierAction(data) : await deletePurchaseOrderAction(data);
      if (!result.success) { setError(result.error); return; }
      router.push(`/dashboard/procurement/${kind === "supplier" ? "suppliers" : "purchase-orders"}?organization=${organizationSlug}`);
      router.refresh();
    });
  }
  return <AlertDialog><AlertDialogTrigger className="inline-flex h-10 items-center gap-2 rounded-md bg-destructive px-4 text-sm font-medium text-destructive-foreground hover:bg-destructive/90"><Trash2 className="h-4 w-4"/>Delete</AlertDialogTrigger><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>Delete this record?</AlertDialogTitle><AlertDialogDescription>Are you sure you want to delete {label}? This action cannot be undone.</AlertDialogDescription></AlertDialogHeader>{error && <p className="text-sm text-destructive">{error}</p>}<AlertDialogFooter><AlertDialogCancel disabled={pending}>Cancel</AlertDialogCancel><AlertDialogAction disabled={pending} onClick={e=>{e.preventDefault();remove();}} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">{pending ? "Deleting..." : "Delete"}</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>;
}