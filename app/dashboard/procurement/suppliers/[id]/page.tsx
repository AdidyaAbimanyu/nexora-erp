import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { ArrowLeft } from "lucide-react";
import { getActiveOrganization } from "@/lib/db/queries/organizations";
import { getSupplierById } from "@/lib/db/queries/procurement";
import DeleteProcurementDialog from "@/components/procurement/delete-procurement-dialog";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
export const instant = false;
function Field({ label, value }: { label: string; value: string | null }) {
    return (
        <div>
            <p className="text-sm text-muted-foreground">{label}</p>
            <p className="mt-1 text-sm font-medium whitespace-pre-wrap">
                {value || "—"}
            </p>
        </div>
    );
}
export default async function SupplierDetailPage({
    params,
    searchParams,
}: {
    params: Promise<{ id: string }>;
    searchParams: Promise<{ organization?: string }>;
}) {
    await connection();
    const [{ id }, p] = await Promise.all([params, searchParams]);
    if (!p.organization) redirect("/dashboard");
    const org = await getActiveOrganization(p.organization);
    if (!org) redirect("/dashboard");
    const supplier = await getSupplierById(org.id, id);
    if (!supplier) notFound();
    return (
        <div className="mx-auto max-w-5xl space-y-7 p-6 lg:p-8">
            <Link
                href={`/dashboard/procurement/suppliers?organization=${org.slug}`}
                className="inline-flex items-center gap-2 text-sm text-muted-foreground"
            >
                <ArrowLeft className="h-4 w-4" />
                Back to Suppliers
            </Link>
            <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                    <p className="text-sm text-muted-foreground">
                        Procurement / Suppliers
                    </p>
                    <div className="mt-1 flex items-center gap-3">
                        <h1 className="text-2xl font-semibold">{supplier.name}</h1>
                        <Badge variant="outline">{supplier.status}</Badge>
                    </div>
                    <p className="font-mono text-sm text-muted-foreground">
                        {supplier.supplierCode}
                    </p>
                </div>
                <div className="flex gap-2">
                    <Link
                        href={`/dashboard/procurement/suppliers/${id}/edit?organization=${org.slug}`}
                        className="inline-flex h-10 items-center rounded-md border px-4 text-sm font-medium hover:bg-accent"
                    >
                        Edit Supplier
                    </Link>
                    <DeleteProcurementDialog
                        kind="supplier"
                        id={id}
                        label={supplier.name}
                        organizationSlug={org.slug}
                    />
                </div>
            </div>
            <Card className="shadow-none">
                <CardHeader>
                    <CardTitle className="text-base">Supplier Information</CardTitle>
                </CardHeader>
                <CardContent className="grid gap-6 sm:grid-cols-2">
                    <Field label="Supplier Code" value={supplier.supplierCode} />
                    <Field label="Supplier Name" value={supplier.name} />
                    <Field label="Contact Person" value={supplier.contactPerson} />
                    <Field label="Email" value={supplier.email} />
                    <Field label="Phone" value={supplier.phone} />
                    <Field label="Tax Number" value={supplier.taxNumber} />
                    <div className="sm:col-span-2">
                        <Field label="Address" value={supplier.address} />
                    </div>
                    <Field
                        label="Created"
                        value={supplier.createdAt.toLocaleDateString("id-ID")}
                    />
                    <Field
                        label="Last Updated"
                        value={supplier.updatedAt.toLocaleDateString("id-ID")}
                    />
                </CardContent>
            </Card>
        </div>
    );
}
