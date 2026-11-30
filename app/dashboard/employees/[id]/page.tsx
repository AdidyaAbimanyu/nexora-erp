
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";

import {
    ArrowLeft,
    BriefcaseBusiness,
    CalendarDays,
    Mail,
    Pencil,
    Phone,
    UserRound,
} from "lucide-react";

import { getActiveOrganization } from "@/lib/db/queries/organizations";
import { getEmployeeById } from "@/lib/db/queries/employees";
import DeleteEmployeeDialog from "@/components/employees/delete-employee-dialog";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
    Card,
    CardContent,
    CardHeader,
    CardTitle,
} from "@/components/ui/card";

export const instant = false;

type EmployeeDetailPageProps = {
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
        case "on_leave":
            return "border-amber-200 bg-amber-50 text-amber-700";
        case "terminated":
            return "border-slate-200 bg-slate-100 text-slate-600";
        default:
            return "border-slate-200 bg-slate-100 text-slate-600";
    }
}

export default async function EmployeeDetailPage({
    params,
    searchParams,
}: EmployeeDetailPageProps) {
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

    const employee = await getEmployeeById(organization.id, id);

    if (!employee) {
        notFound();
    }

    const initials = employee.fullName
        .split(" ")
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part[0])
        .join("")
        .toUpperCase();

    return (
        <div className="mx-auto w-full max-w-5xl space-y-8 p-6 lg:p-8">
            {/* Header */}
            <div className="space-y-4">
                <Link
                    href={`/dashboard/employees?organization=${organization.slug}`}
                    className="inline-flex items-center gap-2 rounded-md px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                >
                    <ArrowLeft className="h-4 w-4" />
                    Back to Employees
                </Link>

                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                        <p className="text-sm text-muted-foreground">
                            Human Resources / Employees / Detail
                        </p>

                        <h1 className="mt-1 text-2xl font-semibold tracking-tight">
                            Employee Details
                        </h1>

                        <p className="mt-1 text-sm text-muted-foreground">
                            View employee information and employment details.
                        </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        <Link
                            href={`/dashboard/employees/${employee.id}/edit?organization=${organization.slug}`}
                            className="inline-flex h-10 items-center justify-center gap-2 rounded-md border border-input bg-background px-4 py-2 text-sm font-medium shadow-sm transition-colors hover:bg-accent hover:text-accent-foreground"
                        >
                            <Pencil className="h-4 w-4" />
                            Edit Employee
                        </Link>

                        <DeleteEmployeeDialog
                            employeeId={employee.id}
                            employeeName={employee.fullName}
                            organizationSlug={organization.slug}
                        />
                    </div>
                </div>
            </div>

            {/* Profile */}
            <Card className="shadow-none">
                <CardContent className="flex flex-col gap-5 p-6 sm:flex-row sm:items-center">
                    <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-muted text-xl font-semibold text-muted-foreground">
                        {initials}
                    </div>

                    <div className="min-w-0 flex-1 space-y-2">
                        <div className="flex flex-wrap items-center gap-3">
                            <h2 className="text-xl font-semibold">
                                {employee.fullName}
                            </h2>

                            <Badge
                                variant="outline"
                                className={getStatusStyle(employee.employmentStatus)}
                            >
                                {formatLabel(employee.employmentStatus)}
                            </Badge>
                        </div>

                        <p className="text-sm text-muted-foreground">
                            {employee.jobTitle || "No job title assigned"}
                        </p>

                        <p className="font-mono text-xs text-muted-foreground">
                            {employee.employeeNumber}
                        </p>
                    </div>
                </CardContent>
            </Card>

            {/* Personal Information */}
            <Card className="shadow-none">
                <CardHeader>
                    <CardTitle className="text-base">
                        Personal Information
                    </CardTitle>
                </CardHeader>

                <CardContent className="grid gap-6 sm:grid-cols-2">
                    <div className="flex items-start gap-3">
                        <Mail className="mt-0.5 h-4 w-4 text-muted-foreground" />

                        <div>
                            <p className="text-sm text-muted-foreground">
                                Email Address
                            </p>
                            <p className="mt-1 text-sm font-medium">
                                {employee.email || "Not provided"}
                            </p>
                        </div>
                    </div>

                    <div className="flex items-start gap-3">
                        <Phone className="mt-0.5 h-4 w-4 text-muted-foreground" />

                        <div>
                            <p className="text-sm text-muted-foreground">
                                Phone Number
                            </p>
                            <p className="mt-1 text-sm font-medium">
                                {employee.phone || "Not provided"}
                            </p>
                        </div>
                    </div>
                </CardContent>
            </Card>

            {/* Employment Information */}
            <Card className="shadow-none">
                <CardHeader>
                    <CardTitle className="text-base">
                        Employment Information
                    </CardTitle>
                </CardHeader>

                <CardContent className="grid gap-6 sm:grid-cols-2">
                    <div className="flex items-start gap-3">
                        <BriefcaseBusiness className="mt-0.5 h-4 w-4 text-muted-foreground" />

                        <div>
                            <p className="text-sm text-muted-foreground">
                                Job Title
                            </p>
                            <p className="mt-1 text-sm font-medium">
                                {employee.jobTitle || "Not assigned"}
                            </p>
                        </div>
                    </div>

                    <div className="flex items-start gap-3">
                        <UserRound className="mt-0.5 h-4 w-4 text-muted-foreground" />

                        <div>
                            <p className="text-sm text-muted-foreground">
                                Employment Type
                            </p>
                            <p className="mt-1 text-sm font-medium">
                                {formatLabel(employee.employmentType)}
                            </p>
                        </div>
                    </div>

                    <div className="flex items-start gap-3">
                        <CalendarDays className="mt-0.5 h-4 w-4 text-muted-foreground" />

                        <div>
                            <p className="text-sm text-muted-foreground">
                                Hire Date
                            </p>
                            <p className="mt-1 text-sm font-medium">
                                {formatDate(employee.hireDate)}
                            </p>
                        </div>
                    </div>
                </CardContent>
            </Card>

            {/* Metadata */}
            <div className="text-xs text-muted-foreground">
                <p>Created: {formatDate(employee.createdAt.toISOString().slice(0, 10))}</p>
                <p className="mt-1">
                    Last updated: {formatDate(employee.updatedAt.toISOString().slice(0, 10))}
                </p>
            </div>
        </div>
    );
}
