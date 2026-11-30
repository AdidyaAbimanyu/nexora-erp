
"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Trash2, Loader2 } from "lucide-react";

import { deleteEmployeeAction } from "@/lib/actions/employees";

import { Button } from "@/components/ui/button";
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
    AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

type DeleteEmployeeDialogProps = {
    employeeId: string;
    employeeName: string;
    organizationSlug: string;
};

export default function DeleteEmployeeDialog({
    employeeId,
    employeeName,
    organizationSlug,
}: DeleteEmployeeDialogProps) {
    const router = useRouter();
    const [isPending, startTransition] = useTransition();
    const [error, setError] = useState("");

    function handleDelete() {
        setError("");

        const formData = new FormData();
        formData.set("employeeId", employeeId);
        formData.set("organization", organizationSlug);

        startTransition(async () => {
            const result = await deleteEmployeeAction(formData);

            if (!result.success) {
                setError(result.error);
                return;
            }

            router.push(
                `/dashboard/employees?organization=${organizationSlug}`
            );
            router.refresh();
        });
    }

    return (
        <AlertDialog>
            <AlertDialogTrigger className="inline-flex h-10 items-center justify-center gap-2 rounded-md bg-destructive px-4 py-2 text-sm font-medium text-destructive-foreground shadow-sm transition-colors hover:bg-destructive/90">
                <Trash2 className="h-4 w-4" />
                Delete Employee
            </AlertDialogTrigger>

            <AlertDialogContent>
                <AlertDialogHeader>
                    <AlertDialogTitle>Delete Employee?</AlertDialogTitle>

                    <AlertDialogDescription>
                        Are you sure you want to delete{" "}
                        <span className="font-semibold text-foreground">
                            {employeeName}
                        </span>
                        ? This action cannot be undone.
                    </AlertDialogDescription>
                </AlertDialogHeader>

                {error && (
                    <p className="text-sm text-destructive">{error}</p>
                )}

                <AlertDialogFooter>
                    <AlertDialogCancel disabled={isPending}>
                        Cancel
                    </AlertDialogCancel>

                    <AlertDialogAction
                        onClick={(event) => {
                            event.preventDefault();
                            handleDelete();
                        }}
                        disabled={isPending}
                        className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                    >
                        {isPending ? (
                            <>
                                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                Deleting...
                            </>
                        ) : (
                            "Delete Employee"
                        )}
                    </AlertDialogAction>
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
    );
}
