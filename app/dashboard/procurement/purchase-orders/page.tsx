import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Plus, Search } from "lucide-react";
import { getActiveOrganization } from "@/lib/db/queries/organizations";
import {
    getPurchaseOrders,
    getPurchaseOrderStats,
} from "@/lib/db/queries/procurement";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
export const instant = false;
const labels = [
    "draft",
    "submitted",
    "approved",
    "ordered",
    "partially_received",
    "received",
    "cancelled",
];
export default async function PurchaseOrdersPage({
    searchParams,
}: {
    searchParams: Promise<{
        organization?: string;
        search?: string;
        status?: string;
        page?: string;
    }>;
}) {
    await connection();
    const p = await searchParams;
    if (!p.organization) redirect("/dashboard");
    const org = await getActiveOrganization(p.organization);
    if (!org) redirect("/dashboard");
    const search = p.search?.trim() ?? "";
    const status = p.status ?? "";
    const page = Math.max(1, Number(p.page) || 1);
    const [result, stats] = await Promise.all([
        getPurchaseOrders(org.id, { search, status, page, pageSize: 10 }),
        getPurchaseOrderStats(org.id),
    ]);
    const query = (next: number) => {
        const q = new URLSearchParams({ organization: org.slug });
        if (search) q.set("search", search);
        if (status) q.set("status", status);
        if (next > 1) q.set("page", String(next));
        return `/dashboard/procurement/purchase-orders?${q}`;
    };
    return (
        <div className="mx-auto max-w-7xl space-y-7 p-6 lg:p-8">
            <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                    <p className="text-sm text-muted-foreground">Procurement</p>
                    <h1 className="text-2xl font-semibold">Purchase Orders</h1>
                    <p className="text-sm text-muted-foreground">
                        Create and track supplier purchase orders.
                    </p>
                </div>
                <Link
                    href={`/dashboard/procurement/purchase-orders/new?organization=${org.slug}`}
                >
                    <Button>
                        <Plus className="mr-2 h-4 w-4" />
                        Create Purchase Order
                    </Button>
                </Link>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {[
                    { label: "Total", value: stats.total },
                    { label: "Draft", value: stats.draft },
                    {
                        label: "In Progress",
                        value:
                            stats.submitted +
                            stats.approved +
                            stats.ordered +
                            stats.partiallyReceived,
                    },
                    { label: "Received", value: stats.received },
                ].map((s) => (
                    <Card key={s.label} className="shadow-none">
                        <CardContent className="p-5">
                            <p className="text-sm text-muted-foreground">{s.label}</p>
                            <p className="mt-2 text-2xl font-semibold">{s.value}</p>
                        </CardContent>
                    </Card>
                ))}
            </div>
            <form className="flex flex-wrap gap-2">
                <input type="hidden" name="organization" value={org.slug} />
                <div className="relative min-w-55 flex-1">
                    <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                        name="search"
                        defaultValue={search}
                        placeholder="Search PO number or supplier"
                        className="pl-9"
                    />
                </div>
                <select
                    name="status"
                    defaultValue={status}
                    className="h-10 rounded-md border bg-background px-3 text-sm"
                >
                    <option value="">All statuses</option>
                    {labels.map((s) => (
                        <option key={s} value={s}>
                            {s.replaceAll("_", " ")}
                        </option>
                    ))}
                </select>
                <Button type="submit" variant="outline">
                    Apply
                </Button>
                <Link
                    href={`/dashboard/procurement/purchase-orders?organization=${org.slug}`}
                >
                    <Button type="button" variant="ghost">
                        Reset
                    </Button>
                </Link>
            </form>
            <Card className="shadow-none">
                <CardContent className="p-0">
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>PO Number</TableHead>
                                <TableHead>Supplier</TableHead>
                                <TableHead>Order Date</TableHead>
                                <TableHead>Expected Delivery</TableHead>
                                <TableHead>Status</TableHead>
                                <TableHead className="text-right" />
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {result.purchaseOrders.length ? (
                                result.purchaseOrders.map((po) => (
                                    <TableRow key={po.id}>
                                        <TableCell className="font-mono font-medium">
                                            <Link
                                                className="hover:underline"
                                                href={`/dashboard/procurement/purchase-orders/${po.id}?organization=${org.slug}`}
                                            >
                                                {po.poNumber}
                                            </Link>
                                        </TableCell>
                                        <TableCell>
                                            {po.supplierName}
                                            <p className="text-xs text-muted-foreground">
                                                {po.supplierCode}
                                            </p>
                                        </TableCell>
                                        <TableCell>{po.orderDate}</TableCell>
                                        <TableCell>{po.expectedDeliveryDate ?? "—"}</TableCell>
                                        <TableCell>
                                            <Badge variant="outline">
                                                {po.status.replaceAll("_", " ")}
                                            </Badge>
                                        </TableCell>
                                        <TableCell className="text-right">
                                            <Link
                                                className="text-sm text-primary hover:underline"
                                                href={`/dashboard/procurement/purchase-orders/${po.id}?organization=${org.slug}`}
                                            >
                                                View
                                            </Link>
                                        </TableCell>
                                    </TableRow>
                                ))
                            ) : (
                                <TableRow>
                                    <TableCell
                                        colSpan={6}
                                        className="h-28 text-center text-muted-foreground"
                                    >
                                        No purchase orders found.
                                    </TableCell>
                                </TableRow>
                            )}
                        </TableBody>
                    </Table>
                </CardContent>
            </Card>
            <div className="flex items-center justify-between text-sm text-muted-foreground">
                <span>{result.total} purchase order(s)</span>
                <div className="flex gap-2">
                    <Link
                        href={query(Math.max(1, result.page - 1))}
                        className={`rounded-md border px-3 py-2 ${result.page <= 1 ? "pointer-events-none opacity-40" : ""}`}
                    >
                        Previous
                    </Link>
                    <span className="px-2 py-2">
                        Page {result.page} of {Math.max(1, result.totalPages)}
                    </span>
                    <Link
                        href={query(Math.min(result.totalPages, result.page + 1))}
                        className={`rounded-md border px-3 py-2 ${result.page >= result.totalPages ? "pointer-events-none opacity-40" : ""}`}
                    >
                        Next
                    </Link>
                </div>
            </div>
        </div>
    );
}
