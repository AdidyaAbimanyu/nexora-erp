
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";

import {
  Plus,
  Users,
  UserCheck,
  UserRoundCheck,
  UserX,
  BriefcaseBusiness,
  Mail,
  Search,
  FilterX,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";

import {
  getActiveOrganization,
} from "@/lib/db/queries/organizations";

import {
  getEmployees,
  getEmployeeStats,
} from "@/lib/db/queries/employees";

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

type EmployeesPageProps = {
  searchParams: Promise<{
    organization?: string;
    search?: string;
    status?: string;
    type?: string;
    page?: string;
  }>;
};

function getInitials(name: string) {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
}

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
    month: "short",
    year: "numeric",
  });
}

function StatusBadge({ status }: { status: string }) {
  const variants: Record<string, string> = {
    active: "border-emerald-200 bg-emerald-50 text-emerald-700",
    on_leave: "border-amber-200 bg-amber-50 text-amber-700",
    terminated: "border-slate-200 bg-slate-100 text-slate-600",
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
  type: string,
  page: number
) {
  const params = new URLSearchParams();

  params.set("organization", organization);

  if (search) params.set("search", search);
  if (status) params.set("status", status);
  if (type) params.set("type", type);
  if (page > 1) params.set("page", String(page));

  return `/dashboard/employees?${params.toString()}`;
}

export default async function EmployeesPage({
  searchParams,
}: EmployeesPageProps) {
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
  const type = params.type ?? "";

  const requestedPage = Number.parseInt(params.page ?? "1", 10);

  const currentPage =
    Number.isFinite(requestedPage) && requestedPage > 0
      ? requestedPage
      : 1;

  const [employeeResult, stats] = await Promise.all([
    getEmployees(organization.id, {
      search,
      status,
      type,
      page: currentPage,
      pageSize: 10,
    }),
    getEmployeeStats(organization.id),
  ]);

  // Redirect jika nomor halaman melebihi jumlah halaman.
  if (
    employeeResult.totalPages > 0 &&
    currentPage > employeeResult.totalPages
  ) {
    redirect(
      buildPageUrl(
        organization.slug,
        search,
        status,
        type,
        employeeResult.totalPages
      )
    );
  }

  const employees = employeeResult.employees;
  const totalEmployees = stats.total;

  const statsCards = [
    {
      title: "Total Employees",
      value: stats.total,
      description: "All registered employees",
      icon: Users,
    },
    {
      title: "Active Employees",
      value: stats.active,
      description: "Currently working",
      icon: UserCheck,
    },
    {
      title: "On Leave",
      value: stats.onLeave,
      description: "Currently on leave",
      icon: UserRoundCheck,
    },
    {
      title: "Terminated",
      value: stats.terminated,
      description: "Employment ended",
      icon: UserX,
    },
  ];

  const hasFilters = Boolean(search || status || type);

  const firstItem =
    employeeResult.total === 0
      ? 0
      : (employeeResult.page - 1) * employeeResult.pageSize + 1;

  const lastItem = Math.min(
    employeeResult.page * employeeResult.pageSize,
    employeeResult.total
  );

  return (
    <div className="mx-auto w-full max-w-7xl space-y-8 p-6 lg:p-8">
      {/* Page Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <span>Human Resources</span>
            <span>/</span>
            <span className="text-foreground">Employees</span>
          </div>

          <h1 className="text-2xl font-semibold tracking-tight">
            Employees
          </h1>

          <p className="text-sm text-muted-foreground">
            Manage employee information and employment records.
          </p>
        </div>

        <Link
          href={`/dashboard/employees/new?organization=${organization.slug}`}
        >
          <Button>
            <Plus className="mr-2 h-4 w-4" />
            Add Employee
          </Button>
        </Link>
      </div>

      {/* Statistics */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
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

      {/* Employee Directory */}
      <Card className="shadow-none">
        <CardHeader className="flex flex-row items-center justify-between space-y-0 border-b px-6 py-5">
          <div className="space-y-1">
            <CardTitle className="text-base font-semibold">
              Employee Directory
            </CardTitle>

            <p className="text-sm text-muted-foreground">
              A list of employees in {organization.name}.
            </p>
          </div>

          <Badge variant="secondary">
            {totalEmployees} employees
          </Badge>
        </CardHeader>

        {/* Search and Filters */}
        <div className="border-b p-4 sm:p-5">
          <form
            action="/dashboard/employees"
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
                placeholder="Search name, employee ID, email, or job title..."
                className="pl-9"
              />
            </div>

            <div className="grid grid-cols-2 gap-3 lg:flex">
              <select
                name="status"
                defaultValue={status}
                className="h-10 rounded-md border border-input bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-ring"
              >
                <option value="">All Statuses</option>
                <option value="active">Active</option>
                <option value="on_leave">On Leave</option>
                <option value="terminated">Terminated</option>
              </select>

              <select
                name="type"
                defaultValue={type}
                className="h-10 rounded-md border border-input bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-ring"
              >
                <option value="">All Types</option>
                <option value="full_time">Full Time</option>
                <option value="part_time">Part Time</option>
                <option value="contract">Contract</option>
                <option value="intern">Intern</option>
                <option value="temporary">Temporary</option>
              </select>
            </div>

            <div className="flex gap-2">
              <Button type="submit" className="flex-1 lg:flex-none">
                <Search className="mr-2 h-4 w-4" />
                Search
              </Button>

              {hasFilters && (
                <Link
                  href={`/dashboard/employees?organization=${organization.slug}`}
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

        {employees.length === 0 ? (
          <CardContent className="flex min-h-80 flex-col items-center justify-center px-6 text-center">
            <div className="mb-4 rounded-full border bg-muted/40 p-4">
              <Users className="h-7 w-7 text-muted-foreground" />
            </div>

            <h3 className="font-semibold">
              {hasFilters ? "No matching employees" : "No employees yet"}
            </h3>

            <p className="mt-1 max-w-sm text-sm text-muted-foreground">
              {hasFilters
                ? "Try changing your search keywords or filters."
                : "Your employee directory is currently empty. Add your first employee to start managing your organization's workforce."}
            </p>

            {hasFilters ? (
              <Link
                href={`/dashboard/employees?organization=${organization.slug}`}
              >
                <Button variant="outline" className="mt-5">
                  Clear filters
                </Button>
              </Link>
            ) : (
              <Link
                href={`/dashboard/employees/new?organization=${organization.slug}`}
              >
                <Button className="mt-5">
                  <Plus className="mr-2 h-4 w-4" />
                  Add your first employee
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
                    <TableHead className="pl-6">Employee</TableHead>
                    <TableHead>Employee ID</TableHead>
                    <TableHead>Job Title</TableHead>
                    <TableHead>Employment Type</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Hire Date</TableHead>
                    <TableHead className="pr-6 text-right">
                      Action
                    </TableHead>
                  </TableRow>
                </TableHeader>

                <TableBody>
                  {employees.map((employee) => (
                    <TableRow key={employee.id}>
                      <TableCell className="py-4 pl-6">
                        <div className="flex items-center gap-3">
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-semibold text-muted-foreground">
                            {getInitials(employee.fullName)}
                          </div>

                          <div className="min-w-0 space-y-1">
                            <p className="truncate font-medium">
                              {employee.fullName}
                            </p>

                            {employee.email ? (
                              <p className="flex items-center gap-1.5 truncate text-xs text-muted-foreground">
                                <Mail className="h-3 w-3 shrink-0" />
                                {employee.email}
                              </p>
                            ) : (
                              <p className="text-xs text-muted-foreground">
                                No email address
                              </p>
                            )}
                          </div>
                        </div>
                      </TableCell>

                      <TableCell className="font-mono text-xs text-muted-foreground">
                        {employee.employeeNumber}
                      </TableCell>

                      <TableCell>
                        <div className="flex items-center gap-2 text-sm">
                          <BriefcaseBusiness className="h-4 w-4 text-muted-foreground" />
                          {employee.jobTitle || "—"}
                        </div>
                      </TableCell>

                      <TableCell className="text-sm">
                        {formatLabel(employee.employmentType)}
                      </TableCell>

                      <TableCell>
                        <StatusBadge
                          status={employee.employmentStatus}
                        />
                      </TableCell>

                      <TableCell className="text-sm text-muted-foreground">
                        {formatDate(employee.hireDate)}
                      </TableCell>

                      <TableCell className="pr-6 text-right">
                        <Link
                          href={`/dashboard/employees/${employee.id}?organization=${organization.slug}`}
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
                {employeeResult.total} employees
              </p>

              <div className="flex items-center gap-2">
                <span className="mr-2 text-xs text-muted-foreground">
                  Page {employeeResult.page} of{" "}
                  {employeeResult.totalPages}
                </span>

                <Link
                  href={buildPageUrl(
                    organization.slug,
                    search,
                    status,
                    type,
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
                    type,
                    Math.min(
                      employeeResult.totalPages,
                      currentPage + 1
                    )
                  )}
                  aria-disabled={
                    currentPage >= employeeResult.totalPages
                  }
                  className={
                    currentPage >= employeeResult.totalPages
                      ? "pointer-events-none opacity-40"
                      : ""
                  }
                >
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    disabled={
                      currentPage >= employeeResult.totalPages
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
