import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { ArrowLeft, Package } from "lucide-react";

import { getActiveOrganization } from "@/lib/db/queries/organizations";
import ItemForm from "@/components/inventory/item-form";

export const instant = false;

type NewInventoryPageProps = {
  searchParams: Promise<{
    organization?: string;
  }>;
};

export default async function NewInventoryPage({
  searchParams,
}: NewInventoryPageProps) {
  await connection();

  const params = await searchParams;

  if (!params.organization) {
    redirect("/dashboard");
  }

  const organization = await getActiveOrganization(params.organization);

  if (!organization) {
    redirect("/dashboard");
  }

  return (
    <div className="mx-auto w-full max-w-4xl space-y-8 p-6 lg:p-8">
      {/* Header */}
      <div className="space-y-4">
        <Link
          href={`/dashboard/inventory?organization=${organization.slug}`}
          className="inline-flex items-center gap-2 rounded-md px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Inventory
        </Link>

        <div className="flex items-start gap-3">
          <div className="rounded-lg border bg-muted/40 p-2.5">
            <Package className="h-5 w-5 text-muted-foreground" />
          </div>

          <div className="space-y-1">
            <div className="text-sm text-muted-foreground">
              Inventory / Items / New
            </div>

            <h1 className="text-2xl font-semibold tracking-tight">
              Add Item
            </h1>

            <p className="text-sm text-muted-foreground">
              Add a new item to {organization.name}.
            </p>
          </div>
        </div>
      </div>

      {/* Form */}
      <ItemForm organizationSlug={organization.slug} />
    </div>
  );
}
