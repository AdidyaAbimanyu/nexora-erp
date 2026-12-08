import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";

import {
  Plus,
  Package,
  PackageCheck,
  PackageX,
  Search,
  FilterX,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";

import {
  getActiveOrganization,
} from "@/lib/db/queries/organizations";

import {
  getInventory,
  getInventoryStats,
} from "@/lib/db/queries/inventory";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

import { Input } from "@/components/ui/input";

export const instant = false;

type InventoryPageProps = {
  searchParams: Promise<{
    organization?: string;
    search?: string;
    status?: string;
    category?: string;
    page?: string;
  }>;
};

function formatLabel(value: string) {
  return value
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

function StatusBadge({ status }: { status: string }) {
  const variants: Record<string, string> = {
    active: "border-emerald-200 bg-emerald-50 text-emerald-700",
    inactive: "border-slate-200 bg-slate-100 text-slate-600",
  };

  return (
    <Badge
      variant="outline"
      className={
        variants[status] ??
        "border-slate-200 bg-slate-100 text-slate-600"
      }
    >
      <span className="mr-1.5 h-1.5 w-1.5 rounded-full bg-current" />
      {formatLabel(status)}
    </Badge>
  );
}

function buildPageUrl(
  organization: string,
  search: string,
  status: string,
  category: string,
  page: number
) {
  const params = new URLSearchParams();

  params.set("organization", organization);

  if (search) params.set("search", search);
  if (status) params.set("status", status);
  if (category) params.set("category", category);
  if (page > 1) params.set("page", String(page));

  return `/dashboard/inventory?${params.toString()}`;
}

export default async function InventoryPage({
  searchParams,
}: InventoryPageProps) {
  await connection();

  const params = await searchParams;

  if (!params.organization) {
    redirect("/dashboard");
  }

  const organization = await getActiveOrganization(
    params.organization
  );

  if (!organization) {
    redirect("/dashboard");
  }

  const search = params.search?.trim() ?? "";
  const status = params.status ?? "";
  const category = params.category?.trim() ?? "";

  const requestedPage = Number.parseInt(params.page ?? "1", 10);

  const currentPage =
    Number.isFinite(requestedPage) && requestedPage > 0
      ? requestedPage
      : 1;

  const [inventoryResult, stats] = await Promise.all([
    getInventory(organization.id, {
      search,
      status,
      category,
      page: currentPage,
      pageSize: 10,
    }),
    getInventoryStats(organization.id),
  ]);

  // Redirect jika nomor halaman melebihi jumlah halaman.
  if (
    inventoryResult.totalPages > 0 &&
    currentPage > inventoryResult.totalPages
  ) {
    redirect(
      buildPageUrl(
        organization.slug,
        search,
        status,
        category,
        inventoryResult.totalPages
      )
    );
  }

  const inventory = inventoryResult.items;
  const totalItems = stats.total;

  const statsCards = [
    {
      title: "Total Items",
      value: stats.total,
      description: "All registered items",
      icon: Package,
    },
    {
      title: "Active Items",
      value: stats.active,
      description: "Currently active",
      icon: PackageCheck,
    },
    {
      title: "Inactive Items",
      value: stats.inactive,
      description: "Currently inactive",
      icon: PackageX,
    },
  ];

  const hasFilters = Boolean(search || status || category);

  const firstItem =
    inventoryResult.total === 0
      ? 0
      : (inventoryResult.page - 1) * inventoryResult.pageSize + 1;

  const lastItem = Math.min(
    inventoryResult.page * inventoryResult.pageSize,
    inventoryResult.total
  );

  return (
    <div className="mx-auto w-full max-w-7xl space-y-8 p-6 lg:p-8">
      {/* Page Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <span>Inventory</span>
            <span>/</span>
            <span className="text-foreground">Items</span>
          </div>

          <h1 className="text-2xl font-semibold tracking-tight">
            Inventory
          </h1>

          <p className="text-sm text-muted-foreground">
            Manage inventory items and stock levels.
          </p>
        </div>

        <Link
          href={`/dashboard/inventory/new?organization=${organization.slug}`}
        >
          <Button>
            <Plus className="mr-2 h-4 w-4" />
            Add Item
          </Button>
        </Link>
      </div>

      {/* Statistics */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {statsCards.map((stat) => {
          const Icon = stat.icon;

          return (
            <Card key={stat.title} className="shadow-none">
              <CardContent className="flex items-start justify-between p-5">
                <div className="space-y-2">
                  <p className="text-sm font-medium text-muted-foreground">
                    {stat.title}
                  </p>

                  <p className="text-3xl font-semibold tracking-tight">
                    {stat.value.toLocaleString("id-ID")}
                  </p>

                  <p className="text-xs text-muted-foreground">
                    {stat.description}
                  </p>
                </div>

                <div className="rounded-lg border bg-muted/40 p-2.5">
                  <Icon className="h-5 w-5 text-muted-foreground" />
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Inventory List */}
      <Card className="shadow-none">
        <CardHeader className="flex flex-row items-center justify-between space-y-0 border-b px-6 py-5">
          <div className="space-y-1">
            <CardTitle className="text-base font-semibold">
              Inventory List
            </CardTitle>

            <p className="text-sm text-muted-foreground">
              A list of items in {organization.name}.
            </p>
          </div>

          <Badge variant="secondary">
            {totalItems} items
          </Badge>
        </CardHeader>

        {/* Search and Filters */}
        <div className="border-b p-4 sm:p-5">
          <form
            action="/dashboard/inventory"
            method="GET"
            className="flex flex-col gap-3 lg:flex-row"
          >
            <input
              type="hidden"
              name="organization"
              value={organization.slug}
            />

            <div className="relative min-w-0 flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />

              <Input
                name="search"
                defaultValue={search}
                placeholder="Search name, SKU, or category..."
                className="pl-9"
              />
            </div>

            <select
              name="status"
              defaultValue={status}
              className="h-10 rounded-md border border-input bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-ring"
            >
              <option value="">All Statuses</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>

            <input
              name="category"
              defaultValue={category}
              placeholder="Category (exact match)"
              className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-ring lg:w-48"
            />

            <div className="flex gap-2">
              <Button type="submit" className="flex-1 lg:flex-none">
                <Search className="mr-2 h-4 w-4" />
                Search
              </Button>

              {hasFilters && (
                <Link
                  href={`/dashboard/inventory?organization=${organization.slug}`}
                >
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    title="Clear filters"
                  >
                    <FilterX className="h-4 w-4" />
                  </Button>
                </Link>
              )}
            </div>
          </form>
        </div>

        {inventory.length === 0 ? (
          <CardContent className="flex min-h-80 flex-col items-center justify-center px-6 text-center">
            <div className="mb-4 rounded-full border bg-muted/40 p-4">
              <Package className="h-7 w-7 text-muted-foreground" />
            </div>

            <h3 className="font-semibold">
              {hasFilters ? "No matching items" : "No items yet"}
            </h3>

            <p className="mt-1 max-w-sm text-sm text-muted-foreground">
              {hasFilters
                ? "Try changing your search keywords or filters."
                : "Your inventory is currently empty. Add your first item to start managing stock."}
            </p>

            {hasFilters ? (
              <Link
                href={`/dashboard/inventory?organization=${organization.slug}`}
              >
                <Button variant="outline" className="mt-5">
                  Clear filters
                </Button>
              </Link>
            ) : (
              <Link
                href={`/dashboard/inventory/new?organization=${organization.slug}`}
              >
                <Button className="mt-5">
                  <Plus className="mr-2 h-4 w-4" />
                  Add your first item
                </Button>
              </Link>
            )}
          </CardContent>
        ) : (
          <>
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/30 hover:bg-muted/30">
                    <TableHead className="pl-6">Name</TableHead>
                    <TableHead>SKU</TableHead>
                    <TableHead>Category</TableHead>
                    <TableHead>Unit</TableHead>
                    <TableHead>Quantity</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="pr-6 text-right">
                      Action
                    </TableHead>
                  </TableRow>
                </TableHeader>

                <TableBody>
                  {inventory.map((item) => (
                    <TableRow key={item.id}>
                      <TableCell className="py-4 pl-6">
                        <div className="flex items-center gap-3">
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-semibold text-muted-foreground">
                            {item.sku.slice(0, 2).toUpperCase()}
                          </div>

                          <div className="min-w-0 space-y-1">
                            <p className="truncate font-medium">
                              {item.name}
                            </p>
                          </div>
                        </div>
                      </TableCell>

                      <TableCell className="font-mono text-xs text-muted-foreground">
                        {item.sku}
                      </TableCell>

                      <TableCell>
                        <div className="min-w-0 truncate text-sm">
                          {item.category || "—"}
                        </div>
                      </TableCell>

                      <TableCell className="text-sm">
                        {item.unit}
                      </TableCell>

                      <TableCell className="text-sm">
                        {item.quantity}
                      </TableCell>

                      <TableCell>
                        <StatusBadge
                          status={item.status}
                        />
                      </TableCell>

                      <TableCell className="pr-6 text-right">
                        <Link
                          href={`/dashboard/inventory/${item.id}?organization=${organization.slug}`}
                          className="inline-flex h-8 items-center justify-center rounded-md px-3 text-sm font-medium transition-colors hover:bg-muted"
                        >
                          View
                        </Link>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

            {/* Pagination */}
            <div className="flex flex-col gap-4 border-t px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-xs text-muted-foreground">
                Showing {firstItem}–{lastItem} of{" "}
                {inventoryResult.total} items
              </p>

              <div className="flex items-center gap-2">
                <span className="mr-2 text-xs text-muted-foreground">
                  Page {inventoryResult.page} of{" "}
                  {inventoryResult.totalPages}
                </span>

                <Link
                  href={buildPageUrl(
                    organization.slug,
                    search,
                    status,
                    category,
                    Math.max(1, currentPage - 1)
                  )}
                  aria-disabled={currentPage <= 1}
                  className={
                    currentPage <= 1
                      ? "pointer-events-none opacity-40"
                      : ""
                  }
                >
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    disabled={currentPage <= 1}
                    aria-label="Previous page"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </Button>
                </Link>

                <Link
                  href={buildPageUrl(
                    organization.slug,
                    search,
                    status,
                    category,
                    Math.min(
                      inventoryResult.totalPages,
                      currentPage + 1
                    )
                  )}
                  aria-disabled={
                    currentPage >= inventoryResult.totalPages
                  }
                  className={
                    currentPage >= inventoryResult.totalPages
                      ? "pointer-events-none opacity-40"
                      : ""
                  }
                >
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    disabled={
                      currentPage >= inventoryResult.totalPages
                    }
                    aria-label="Next page"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                </Link>
              </div>
            </div>
          </>
        )}
      </Card>
    </div>
  );
}
