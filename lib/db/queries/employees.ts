
import "server-only";

import { and, eq, asc } from "drizzle-orm";

import { withRLS } from "@/lib/db/with-rls";
import { employees } from "@/lib/db/schema";

export async function getEmployees(organizationId: string) {
  if (!organizationId) return [];

  return withRLS(async (tx) => {
    return tx
      .select({
        id: employees.id,
        employeeNumber: employees.employeeNumber,
        fullName: employees.fullName,
        email: employees.email,
        phone: employees.phone,
        jobTitle: employees.jobTitle,
        employmentType: employees.employmentType,
        employmentStatus: employees.employmentStatus,
        hireDate: employees.hireDate,
        createdAt: employees.createdAt,
      })
      .from(employees)
      .where(eq(employees.organizationId, organizationId))
      .orderBy(asc(employees.fullName));
  });
}

export async function getEmployeeById(
  organizationId: string,
  employeeId: string
) {
  if (!organizationId || !employeeId) return null;

  return withRLS(async (tx) => {
    const [employee] = await tx
      .select({
        id: employees.id,
        employeeNumber: employees.employeeNumber,
        fullName: employees.fullName,
        email: employees.email,
        phone: employees.phone,
        jobTitle: employees.jobTitle,
        employmentType: employees.employmentType,
        employmentStatus: employees.employmentStatus,
        hireDate: employees.hireDate,
        createdAt: employees.createdAt,
        updatedAt: employees.updatedAt,
      })
      .from(employees)
      .where(
        and(
          eq(employees.id, employeeId),
          eq(employees.organizationId, organizationId)
        )
      )
      .limit(1);

    return employee ?? null;
  });
}
