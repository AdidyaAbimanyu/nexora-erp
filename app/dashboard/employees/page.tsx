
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
} from "lucide-react";

import { getActiveOrganization } from "@/lib/db/queries/organizations";
import { getEmployees } from "@/lib/db/queries/employees";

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

export const instant = false;

type EmployeesPageProps = {
    searchParams: Promise<{
        organization?: string;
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
            className={variants[status] ?? "border-slate-200 bg-slate-100 text-slate-600"}
        >
            <span className="mr-1.5 h-1.5 w-1.5 rounded-full bg-current" />
            {formatLabel(status)}
        </Badge>
    );
}

export default async function EmployeesPage({
    searchParams,
}: EmployeesPageProps) {
    await connection();

    const params = await searchParams;

    if (!params.organization) {
        redirect("/dashboard");
    }

    const organization = await getActiveOrganization(params.organization);

    if (!organization) {
        redirect("/dashboard");
    }

    const employees = await getEmployees(organization.id);

    const totalEmployees = employees.length;
    const activeEmployees = employees.filter(
        (employee) => employee.employmentStatus === "active"
    ).length;
    const employeesOnLeave = employees.filter(
        (employee) => employee.employmentStatus === "on_leave"
    ).length;
    const terminatedEmployees = employees.filter(
        (employee) => employee.employmentStatus === "terminated"
    ).length;

    const stats = [
        {
            title: "Total Employees",
            value: totalEmployees,
            description: "All registered employees",
            icon: Users,
        },
        {
            title: "Active Employees",
            value: activeEmployees,
            description: "Currently working",
            icon: UserCheck,
        },
        {
            title: "On Leave",
            value: employeesOnLeave,
            description: "Currently on leave",
            icon: UserRoundCheck,
        },
        {
            title: "Terminated",
            value: terminatedEmployees,
            description: "Employment ended",
            icon: UserX,
        },
    ];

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

                <Link href={`/dashboard/employees/new?organization=${organization.slug}`}>
                    <Button>
                        <Plus className="mr-2 h-4 w-4" />
                        Add Employee
                    </Button>
                </Link>
            </div>

            {/* Statistics */}
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {stats.map((stat) => {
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

                {employees.length === 0 ? (
                    <CardContent className="flex min-h-80 flex-col items-center justify-center px-6 text-center">
                        <div className="mb-4 rounded-full border bg-muted/40 p-4">
                            <Users className="h-7 w-7 text-muted-foreground" />
                        </div>

                        <h3 className="font-semibold">No employees yet</h3>

                        <p className="mt-1 max-w-sm text-sm text-muted-foreground">
                            Your employee directory is currently empty. Add your first
                            employee to start managing your organization&apos;s workforce.
                        </p>

                        <Link href={`/dashboard/employees/new?organization=${organization.slug}`}>
                            <Button className="mt-5">
                                <Plus className="mr-2 h-4 w-4" />
                                Add your first employee
                            </Button>
                        </Link>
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
                                                <StatusBadge status={employee.employmentStatus} />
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

                        <div className="border-t px-6 py-4">
                            <p className="text-xs text-muted-foreground">
                                Showing {totalEmployees} employees
                            </p>
                        </div>
                    </>
                )}
            </Card>
        </div>
    );
}
