
"use server";

import "server-only";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { eq, and } from "drizzle-orm";

import { withRLS } from "@/lib/db/with-rls";
import { employees } from "@/lib/db/schema";
import { getActiveOrganization } from "@/lib/db/queries/organizations";
import { requireOrganizationRole } from "@/lib/auth/authorization";

const optionalString = z.preprocess(
  (value) => (value === "" || value === null ? null : value),
  z.string().trim().nullable()
);

const employeeSchema = z.object({
  employeeNumber: z
    .string()
    .trim()
    .min(1, "Employee number is required.")
    .max(50, "Employee number must not exceed 50 characters."),

  fullName: z
    .string()
    .trim()
    .min(2, "Full name must contain at least 2 characters.")
    .max(255, "Full name must not exceed 255 characters."),

  email: optionalString.pipe(
    z.string().email("Invalid email address.").nullable()
  ),

  phone: optionalString.pipe(
    z.string().max(30, "Phone number must not exceed 30 characters.").nullable()
  ),

  jobTitle: optionalString.pipe(
    z.string().max(150, "Job title must not exceed 150 characters.").nullable()
  ),

  employmentType: z.enum([
    "full_time",
    "part_time",
    "contract",
    "intern",
    "temporary",
  ]),

  employmentStatus: z.enum([
    "active",
    "on_leave",
    "terminated",
  ]),

  hireDate: z.preprocess(
    (value) => (value === "" || value === null ? null : value),
    z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid hire date.").nullable()
  ),
});

type EmployeeActionState = {
  success: boolean;
  error: string;
  fieldErrors?: Record<string, string[] | undefined>;
};

const initialState: EmployeeActionState = {
  success: false,
  error: "",
};

function parseEmployeeForm(formData: FormData) {
  return employeeSchema.safeParse({
    employeeNumber: formData.get("employeeNumber"),
    fullName: formData.get("fullName"),
    email: formData.get("email"),
    phone: formData.get("phone"),
    jobTitle: formData.get("jobTitle"),
    employmentType: formData.get("employmentType"),
    employmentStatus: formData.get("employmentStatus"),
    hireDate: formData.get("hireDate"),
  });
}

function isUniqueViolation(error: unknown): boolean {
  if (
    typeof error === "object" &&
    error !== null &&
    "code" in error
  ) {
    return error.code === "23505";
  }

  return false;
}

async function resolveOrganization(slug: string) {
  if (!slug) {
    throw new Error("Organization is required.");
  }

  const organization = await getActiveOrganization(slug);

  if (!organization) {
    throw new Error("Organization not found or access denied.");
  }

  await requireOrganizationRole(organization.id, ["owner", "manager"]);
  return organization;
}

// CREATE
export async function createEmployeeAction(
  _previousState: EmployeeActionState,
  formData: FormData
): Promise<EmployeeActionState> {
  const organizationSlug = String(
    formData.get("organization") ?? ""
  );

  const parsed = parseEmployeeForm(formData);

  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid employee data.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  try {
    const organization = await resolveOrganization(organizationSlug);

    await withRLS(async (tx) => {
      await tx.insert(employees).values({
        organizationId: organization.id,
        employeeNumber: parsed.data.employeeNumber,
        fullName: parsed.data.fullName,
        email: parsed.data.email,
        phone: parsed.data.phone,
        jobTitle: parsed.data.jobTitle,
        employmentType: parsed.data.employmentType,
        employmentStatus: parsed.data.employmentStatus,
        hireDate: parsed.data.hireDate,
      });
    });
  } catch (error) {
    console.error("Create employee error:", error);

    return {
      success: false,
      error: isUniqueViolation(error)
        ? "This employee number is already used in this organization."
        : "Failed to create employee. Check your permissions and try again.",
    };
  }

  revalidatePath("/dashboard/employees");

  redirect(
    `/dashboard/employees?organization=${organizationSlug}`
  );
}

// UPDATE
export async function updateEmployeeAction(
  _previousState: EmployeeActionState,
  formData: FormData
): Promise<EmployeeActionState> {
  const organizationSlug = String(
    formData.get("organization") ?? ""
  );

  const employeeId = String(
    formData.get("employeeId") ?? ""
  );

  if (!employeeId) {
    return {
      ...initialState,
      error: "Employee ID is required.",
    };
  }

  const parsed = parseEmployeeForm(formData);

  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid employee data.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  try {
    const organization = await resolveOrganization(organizationSlug);

    await withRLS(async (tx) => {
      const result = await tx
        .update(employees)
        .set({
          employeeNumber: parsed.data.employeeNumber,
          fullName: parsed.data.fullName,
          email: parsed.data.email,
          phone: parsed.data.phone,
          jobTitle: parsed.data.jobTitle,
          employmentType: parsed.data.employmentType,
          employmentStatus: parsed.data.employmentStatus,
          hireDate: parsed.data.hireDate,
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(employees.id, employeeId),
            eq(employees.organizationId, organization.id)
          )
        )
        .returning({ id: employees.id });

      if (result.length === 0) {
        throw new Error(
          "Employee not found or update permission denied."
        );
      }
    });
  } catch (error) {
    console.error("Update employee error:", error);

    return {
      success: false,
      error: isUniqueViolation(error)
        ? "This employee number is already used by another employee in this organization."
        : "Failed to update employee. Check your permissions and try again.",
    };
  }

  revalidatePath("/dashboard/employees");

  redirect(
    `/dashboard/employees/${employeeId}?organization=${organizationSlug}`
  );
}

// DELETE
export async function deleteEmployeeAction(formData: FormData) {
  const organizationSlug = String(
    formData.get("organization") ?? ""
  );

  const employeeId = String(
    formData.get("employeeId") ?? ""
  );

  if (!employeeId || !organizationSlug) {
    return {
      success: false,
      error: "Employee ID and organization are required.",
    };
  }

  try {
    const organization = await resolveOrganization(organizationSlug);

    await withRLS(async (tx) => {
      const result = await tx
        .delete(employees)
        .where(
          and(
            eq(employees.id, employeeId),
            eq(employees.organizationId, organization.id)
          )
        )
        .returning({ id: employees.id });

      if (result.length === 0) {
        throw new Error(
          "Employee not found or delete permission denied."
        );
      }
    });

    revalidatePath("/dashboard/employees");

    return {
      success: true,
      error: "",
    };
  } catch (error) {
    console.error("Delete employee error:", error);

    return {
      success: false,
      error: "Failed to delete employee. Check your permissions and try again.",
    };
  }
}
