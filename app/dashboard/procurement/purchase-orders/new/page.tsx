import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { ArrowLeft } from "lucide-react";
import { getActiveOrganization } from "@/lib/db/queries/organizations";
import { getSuppliers } from "@/lib/db/queries/procurement";
import { getInventory } from "@/lib/db/queries/inventory";
import PurchaseOrderForm from "@/components/procurement/purchase-order-form";
export const instant = false;
export default async function NewPurchaseOrderPage({
    searchParams,
}: {
    searchParams: Promise<{ organization?: string }>;
}) {
    await connection();
    const p = await searchParams;
    if (!p.organization) redirect("/dashboard");
    const org = await getActiveOrganization(p.organization);
    if (!org) redirect("/dashboard");
    const [supplierResult, inventoryResult] = await Promise.all([
        getSuppliers(org.id, {
            status: "active",
            pageSize: 100,
            includeTotal: false,
        }),
        getInventory(org.id, {
            status: "active",
            pageSize: 100,
            includeTotal: false,
        }),
    ]);
    return (
        <div className="mx-auto max-w-5xl space-y-6 p-6 lg:p-8">
            <Link
                href={`/dashboard/procurement/purchase-orders?organization=${org.slug}`}
                className="inline-flex items-center gap-2 text-sm text-muted-foreground"
            >
                <ArrowLeft className="h-4 w-4" />
                Back to Purchase Orders
            </Link>
            <div>
                <p className="text-sm text-muted-foreground">
                    Procurement / Purchase Orders / New
                </p>
                <h1 className="text-2xl font-semibold">Create Purchase Order</h1>
                <p className="text-sm text-muted-foreground">
                    Create an order for {org.name}.
                </p>
            </div>
            {supplierResult.suppliers.length === 0 ? (
                <div className="rounded-lg border p-5 text-sm">
                    Create at least one active supplier before creating a purchase order.{" "}
                    <Link
                        className="text-primary underline"
                        href={`/dashboard/procurement/suppliers/new?organization=${org.slug}`}
                    >
                        Add supplier
                    </Link>
                    .
                </div>
            ) : (
                <PurchaseOrderForm
                    organizationSlug={org.slug}
                    suppliers={supplierResult.suppliers}
                    inventory={inventoryResult.items}
                />
            )}
        </div>
    );
}
