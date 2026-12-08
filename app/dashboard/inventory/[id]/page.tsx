import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";

import {
    ArrowLeft,
} from "lucide-react";

import { getActiveOrganization } from "@/lib/db/queries/organizations";
import { getInventoryById } from "@/lib/db/queries/inventory";
import DeleteInventoryDialog from "@/components/inventory/delete-inventory-dialog";

import { Badge } from "@/components/ui/badge";
import {
    Card,
    CardContent,
    CardHeader,
    CardTitle,
} from "@/components/ui/card";

export const instant = false;

type InventoryDetailPageProps = {
    params: Promise<{
        id: string;
    }>;
    searchParams: Promise<{
        organization?: string;
    }>;
};

function formatLabel(value: string) {
    return value
        .split("_")
        .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
        .join(" ");
}

function formatDate(date: string | null) {
    if (!date) return "—";

    return new Date(`${date}T00:00:00`).toLocaleDateString("id-ID", {
        day: "numeric",
        month: "long",
        year: "numeric",
    });
}

function getStatusStyle(status: string) {
    switch (status) {
        case "active":
            return "border-emerald-200 bg-emerald-50 text-emerald-700";
        case "inactive":
            return "border-slate-200 bg-slate-100 text-slate-600";
        default:
            return "border-slate-200 bg-slate-100 text-slate-600";
    }
}

export default async function InventoryDetailPage({
    params,
    searchParams,
}: InventoryDetailPageProps) {
    await connection();

    const [{ id }, query] = await Promise.all([
        params,
        searchParams,
    ]);

    if (!query.organization) {
        redirect("/dashboard");
    }

    const organization = await getActiveOrganization(query.organization);

    if (!organization) {
        redirect("/dashboard");
    }

    const item = await getInventoryById(organization.id, id);

    if (!item) {
        notFound();
    }

    return (
        <div className="mx-auto w-full max-w-5xl space-y-8 p-6 lg:p-8">
            {/* Header */}
            <div className="space-y-4">
                <Link
                    href={`/dashboard/inventory?organization=${organization.slug}`}
                    className="inline-flex items-center gap-2 rounded-md px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                >
                    <ArrowLeft className="h-4 w-4" />
                    Back to Inventory
                </Link>

                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                        <p className="text-sm text-muted-foreground">
                            Inventory / Items / Detail
                        </p>

                        <h1 className="mt-1 text-2xl font-semibold tracking-tight">
                            Item Details
                        </h1>

                        <p className="mt-1 text-sm text-muted-foreground">
                            View item information and details.
                        </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        <Link
                            href={`/dashboard/inventory/${item.id}/edit?organization=${organization.slug}`}
                            className="inline-flex h-10 items-center justify-center gap-2 rounded-md border border-input bg-background px-4 py-2 text-sm font-medium shadow-sm transition-colors hover:bg-accent hover:text-accent-foreground"
                        >
                            Edit Item
                        </Link>

                        <DeleteInventoryDialog
                            itemId={item.id}
                            itemName={item.name}
                            organizationSlug={organization.slug}
                        />
                    </div>
                </div>
            </div>

            {/* Profile */}
            <Card className="shadow-none">
                <CardContent className="flex flex-col gap-5 p-6 sm:flex-row sm:items-center">
                    <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-muted text-xl font-semibold text-muted-foreground">
                        {item.sku.slice(0, 2).toUpperCase()}
                    </div>

                    <div className="min-w-0 flex-1 space-y-2">
                        <div className="flex flex-wrap items-center gap-3">
                            <h2 className="text-xl font-semibold">
                                {item.name}
                            </h2>

                            <Badge
                                variant="outline"
                                className={getStatusStyle(item.status)}
                            >
                                {formatLabel(item.status)}
                            </Badge>
                        </div>

                        <p className="font-mono text-xs text-muted-foreground">
                            {item.sku}
                        </p>
                    </div>
                </CardContent>
            </Card>

            {/* Item Information */}
            <Card className="shadow-none">
                <CardHeader>
                    <CardTitle className="text-base">
                        Item Information
                    </CardTitle>
                </CardHeader>

                <CardContent className="grid gap-6 sm:grid-cols-2">
                    <div className="flex items-start gap-3">
                        <div>
                            <p className="text-sm text-muted-foreground">
                                SKU
                            </p>
                            <p className="mt-1 text-sm font-medium">
                                {item.sku}
                            </p>
                        </div>
                    </div>
                    <div className="flex items-start gap-3">
                        <div>
                            <p className="text-sm text-muted-foreground">
                                Category
                            </p>
                            <p className="mt-1 text-sm font-medium">
                                {item.category || "Not provided"}
                            </p>
                        </div>
                    </div>
                    <div className="flex items-start gap-3">
                        <div>
                            <p className="text-sm text-muted-foreground">
                                Unit
                            </p>
                            <p className="mt-1 text-sm font-medium">
                                {item.unit}
                            </p>
                        </div>
                    </div>
                    <div className="flex items-start gap-3">
                        <div>
                            <p className="text-sm text-muted-foreground">
                                Quantity
                            </p>
                            <p className="mt-1 text-sm font-medium">
                                {item.quantity}
                            </p>
                        </div>
                    </div>
                    <div className="flex items-start gap-3">
                        <div>
                            <p className="text-sm text-muted-foreground">
                                Status
                            </p>
                            <p className="mt-1 text-sm font-medium">
                                {formatLabel(item.status)}
                            </p>
                        </div>
                    </div>
                    <div className="flex items-start gap-3">
                        <div>
                            <p className="text-sm text-muted-foreground">
                                Created
                            </p>
                            <p className="mt-1 text-sm font-medium">
                                {formatDate(
                                    item.createdAt.toISOString().slice(0, 10)
                                )}
                            </p>
                        </div>
                    </div>
                </CardContent>
            </Card>

            {/* Metadata */}
            <div className="text-xs text-muted-foreground">
                <p>Created: {formatDate(item.createdAt.toISOString().slice(0, 10))}</p>
                <p className="mt-1">
                    Last updated: {formatDate(item.updatedAt.toISOString().slice(0, 10))}
                </p>
            </div>
        </div>
    );
}
