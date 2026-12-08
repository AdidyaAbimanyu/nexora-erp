import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { ArrowLeft, Pencil } from "lucide-react";

import { getActiveOrganization } from "@/lib/db/queries/organizations";
import { getInventoryById } from "@/lib/db/queries/inventory";
import ItemForm from "@/components/inventory/item-form";

export const instant = false;

type EditInventoryPageProps = {
  params: Promise<{
    id: string;
  }>;
  searchParams: Promise<{
    organization?: string;
  }>;
};

export default async function EditInventoryPage({
  params,
  searchParams,
}: EditInventoryPageProps) {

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
    <div className="mx-auto w-full max-w-4xl space-y-8 p-6 lg:p-8">
      <div className="space-y-4">
        <Link
          href={`/dashboard/inventory/${item.id}?organization=${organization.slug}`}
          className="inline-flex items-center gap-2 rounded-md px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Item Details
        </Link>

        <div className="flex items-start gap-3">
          <div className="rounded-lg border bg-muted/40 p-2.5">
            <Pencil className="h-5 w-5 text-muted-foreground" />
          </div>

          <div className="space-y-1">
            <p className="text-sm text-muted-foreground">
              Inventory / Items / Edit
            </p>

            <h1 className="text-2xl font-semibold tracking-tight">
              Edit Item
            </h1>

            <p className="text-sm text-muted-foreground">
              Update information for {item.name}.
            </p>
          </div>
        </div>
      </div>

      <ItemForm
        organizationSlug={organization.slug}
        item={item}
      />
    </div>
  );
}
