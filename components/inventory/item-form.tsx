"use client";

import Link from "next/link";
import { useActionState } from "react";
import { ArrowLeft } from "lucide-react";

import {
    createInventoryAction,
    updateInventoryAction,
} from "@/lib/actions/inventory";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from "@/components/ui/card";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";

type Item = {
    id: string;
    sku: string;
    name: string;
    category: string | null;
    quantity: number;
    unit: string;
    status: string;
};

type ItemFormProps = {
    organizationSlug: string;
    item?: Item;
};

const initialState = {
    success: false,
    error: "",
};

export default function ItemForm({
    organizationSlug,
    item,
}: ItemFormProps) {
    const action = item
        ? updateInventoryAction
        : createInventoryAction;

    const [state, formAction, isPending] = useActionState(
        action,
        initialState
    );

    const isEditing = Boolean(item);

    return (
        <form action={formAction} className="space-y-6">
            <input
                type="hidden"
                name="organization"
                value={organizationSlug}
            />

            {item && (
                <input
                    type="hidden"
                    name="itemId"
                    value={item.id}
                />
            )}

            <div className="flex items-center justify-between">
                <div>
                    <h2 className="text-lg font-semibold">
                        {isEditing ? "Item Information" : "Item Information"}
                    </h2>
                    <p className="text-sm text-muted-foreground">
                        {isEditing
                            ? "Update item details."
                            : "Enter the item details."}
                    </p>
                </div>
            </div>

            <Card className="shadow-none">
                <CardHeader>
                    <CardTitle className="text-base">Item Details</CardTitle>
                    <CardDescription>
                        Basic information about the item.
                    </CardDescription>
                </CardHeader>

                <CardContent className="grid gap-5 sm:grid-cols-2">
                    <div className="space-y-2">
                        <Label htmlFor="sku">SKU *</Label>
                        <Input
                            id="sku"
                            name="sku"
                            placeholder="e.g. SKU-001"
                            defaultValue={item?.sku ?? ""}
                            required
                        />
                    </div>

                    <div className="space-y-2">
                        <Label htmlFor="name">Name *</Label>
                        <Input
                            id="name"
                            name="name"
                            placeholder="e.g. Laptop"
                            defaultValue={item?.name ?? ""}
                            required
                        />
                    </div>

                    <div className="space-y-2">
                        <Label htmlFor="category">Category</Label>
                        <Input
                            id="category"
                            name="category"
                            placeholder="e.g. Electronics"
                            defaultValue={item?.category ?? ""}
                        />
                    </div>

                    <div className="space-y-2">
                        <Label htmlFor="quantity">Quantity *</Label>
                        <Input
                            id="quantity"
                            name="quantity"
                            type="number"
                            min={0}
                            defaultValue={item?.quantity ?? 0}
                        />
                    </div>

                    <div className="space-y-2">
                        <Label htmlFor="unit">Unit</Label>
                        <Input
                            id="unit"
                            name="unit"
                            placeholder="e.g. pcs"
                            defaultValue={item?.unit ?? "pcs"}
                        />
                    </div>

                    <div className="space-y-2">
                        <Label htmlFor="status">Status *</Label>
                        <Select
                            name="status"
                            defaultValue={item?.status ?? "active"}
                            required
                        >
                            <SelectTrigger id="status">
                                <SelectValue placeholder="Select status" />
                            </SelectTrigger>

                            <SelectContent>
                                <SelectItem value="active">Active</SelectItem>
                                <SelectItem value="inactive">Inactive</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>
                </CardContent>
            </Card>

            {state.error && (
                <div
                    role="alert"
                    className="rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive"
                >
                    {state.error}
                </div>
            )}

            <div className="flex items-center justify-between">
                <Link href={`/dashboard/inventory?organization=${organizationSlug}`}>
                    <Button variant="outline" type="button">
                        <ArrowLeft className="mr-2 h-4 w-4" />
                        Cancel
                    </Button>
                </Link>
                <Button type="submit" disabled={isPending}>
                    {isPending
                        ? "Saving..."
                        : isEditing
                            ? "Save Changes"
                            : "Create Item"}
                </Button>
            </div>
        </form>
    );
}
