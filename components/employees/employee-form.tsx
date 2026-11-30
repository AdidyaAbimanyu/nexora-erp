
"use client";

import Link from "next/link";
import { useActionState } from "react";
import { ArrowLeft, Save, UserPlus } from "lucide-react";

import {
    createEmployeeAction,
    updateEmployeeAction,
} from "@/lib/actions/employees";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from "@/components/ui/card";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";

type Employee = {
    id: string;
    employeeNumber: string;
    fullName: string;
    email: string | null;
    phone: string | null;
    jobTitle: string | null;
    employmentType: string;
    employmentStatus: string;
    hireDate: string | null;
};

type EmployeeFormProps = {
    organizationSlug: string;
    employee?: Employee;
};

const initialState = {
    success: false,
    error: "",
};

export default function EmployeeForm({
    organizationSlug,
    employee,
}: EmployeeFormProps) {
    const action = employee
        ? updateEmployeeAction
        : createEmployeeAction;

    const [state, formAction, isPending] = useActionState(
        action,
        initialState
    );

    const isEditing = Boolean(employee);

    return (
        <form action={formAction} className="space-y-6">
            <input
                type="hidden"
                name="organization"
                value={organizationSlug}
            />

            {employee && (
                <input
                    type="hidden"
                    name="employeeId"
                    value={employee.id}
                />
            )}

            <div className="flex items-center justify-between">
                <div>
                    <h2 className="text-lg font-semibold">
                        {isEditing ? "Employee Information" : "Employee Information"}
                    </h2>
                    <p className="text-sm text-muted-foreground">
                        Enter the employee&apos;s personal and employment details.
                    </p>
                </div>
            </div>

            <Card className="shadow-none">
                <CardHeader>
                    <CardTitle className="text-base">Personal Information</CardTitle>
                    <CardDescription>
                        Basic information about the employee.
                    </CardDescription>
                </CardHeader>

                <CardContent className="grid gap-5 sm:grid-cols-2">
                    <div className="space-y-2">
                        <Label htmlFor="fullName">Full Name *</Label>
                        <Input
                            id="fullName"
                            name="fullName"
                            placeholder="e.g. John Doe"
                            defaultValue={employee?.fullName ?? ""}
                            required
                        />
                    </div>

                    <div className="space-y-2">
                        <Label htmlFor="employeeNumber">Employee Number *</Label>
                        <Input
                            id="employeeNumber"
                            name="employeeNumber"
                            placeholder="e.g. EMP-001"
                            defaultValue={employee?.employeeNumber ?? ""}
                            required
                        />
                    </div>

                    <div className="space-y-2">
                        <Label htmlFor="email">Email Address</Label>
                        <Input
                            id="email"
                            name="email"
                            type="email"
                            placeholder="employee@company.com"
                            defaultValue={employee?.email ?? ""}
                        />
                    </div>

                    <div className="space-y-2">
                        <Label htmlFor="phone">Phone Number</Label>
                        <Input
                            id="phone"
                            name="phone"
                            placeholder="+62 812..."
                            defaultValue={employee?.phone ?? ""}
                        />
                    </div>
                </CardContent>
            </Card>

            <Card className="shadow-none">
                <CardHeader>
                    <CardTitle className="text-base">Employment Details</CardTitle>
                    <CardDescription>
                        Employee&apos;s position and employment information.
                    </CardDescription>
                </CardHeader>

                <CardContent className="grid gap-5 sm:grid-cols-2">
                    <div className="space-y-2">
                        <Label htmlFor="jobTitle">Job Title</Label>
                        <Input
                            id="jobTitle"
                            name="jobTitle"
                            placeholder="e.g. Software Engineer"
                            defaultValue={employee?.jobTitle ?? ""}
                        />
                    </div>

                    <div className="space-y-2">
                        <Label htmlFor="hireDate">Hire Date</Label>
                        <Input
                            id="hireDate"
                            name="hireDate"
                            type="date"
                            defaultValue={employee?.hireDate ?? ""}
                        />
                    </div>

                    <div className="space-y-2">
                        <Label htmlFor="employmentType">Employment Type *</Label>
                        <Select
                            name="employmentType"
                            defaultValue={employee?.employmentType ?? "full_time"}
                            required
                        >
                            <SelectTrigger id="employmentType">
                                <SelectValue placeholder="Select employment type" />
                            </SelectTrigger>

                            <SelectContent>
                                <SelectItem value="full_time">Full Time</SelectItem>
                                <SelectItem value="part_time">Part Time</SelectItem>
                                <SelectItem value="contract">Contract</SelectItem>
                                <SelectItem value="intern">Intern</SelectItem>
                                <SelectItem value="temporary">Temporary</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>

                    <div className="space-y-2">
                        <Label htmlFor="employmentStatus">Employment Status *</Label>
                        <Select
                            name="employmentStatus"
                            defaultValue={employee?.employmentStatus ?? "active"}
                            required
                        >
                            <SelectTrigger id="employmentStatus">
                                <SelectValue placeholder="Select employment status" />
                            </SelectTrigger>

                            <SelectContent>
                                <SelectItem value="active">Active</SelectItem>
                                <SelectItem value="on_leave">On Leave</SelectItem>
                                <SelectItem value="terminated">Terminated</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>
                </CardContent>
            </Card>

            {state.error && (
                <div
                    role="alert"
                    className="rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive"
                >
                    {state.error}
                </div>
            )}

            <div className="flex items-center justify-between">
                <Link href={`/dashboard/employees?organization=${organizationSlug}`}>
                    <Button variant="outline" type="button">
                        <ArrowLeft className="mr-2 h-4 w-4" />
                        Cancel
                    </Button>
                </Link>
                <Button type="submit" disabled={isPending}>
                    {isEditing ? (
                        <Save className="mr-2 h-4 w-4" />
                    ) : (
                        <UserPlus className="mr-2 h-4 w-4" />
                    )}

                    {isPending
                        ? "Saving..."
                        : isEditing
                            ? "Save Changes"
                            : "Create Employee"}
                </Button>
            </div>
        </form>
    );
}
