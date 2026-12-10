import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { ArrowLeft } from "lucide-react";
import { getActiveOrganization } from "@/lib/db/queries/organizations";
import SupplierForm from "@/components/procurement/supplier-form";
export const instant = false;
export default async function NewSupplierPage({
    searchParams,
}: {
    searchParams: Promise<{ organization?: string }>;
}) {
    await connection();
    const p = await searchParams;
    if (!p.organization) redirect("/dashboard");
    const org = await getActiveOrganization(p.organization);
    if (!org) redirect("/dashboard");
    return (
        <div className="mx-auto max-w-4xl space-y-6 p-6 lg:p-8">
            <Link
                href={`/dashboard/procurement/suppliers?organization=${org.slug}`}
                className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
            >
                <ArrowLeft className="h-4 w-4" />
                Back to Suppliers
            </Link>
            <div>
                <p className="text-sm text-muted-foreground">
                    Procurement / Suppliers / New
                </p>
                <h1 className="text-2xl font-semibold">Add Supplier</h1>
                <p className="text-sm text-muted-foreground">
                    Create a supplier record for {org.name}.
                </p>
            </div>
            <SupplierForm organizationSlug={org.slug} />
        </div>
    );
}
