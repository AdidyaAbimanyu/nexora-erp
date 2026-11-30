
import "server-only";

import {
  and,
  asc,
  count,
  eq,
  ilike,
  or,
} from "drizzle-orm";

import { withRLS } from "@/lib/db/with-rls";
import { employees } from "@/lib/db/schema";

export type EmployeeFilters = {
  search?: string;
  status?: string;
  type?: string;
  page?: number;
  pageSize?: number;
};

const validStatuses = ["active", "on_leave", "terminated"];
const validTypes = [
  "full_time",
  "part_time",
  "contract",
  "intern",
  "temporary",
];

function buildEmployeeConditions(
  organizationId: string,
  filters: EmployeeFilters = {}
) {
  const conditions = [
    eq(employees.organizationId, organizationId),
  ];

  const search = filters.search?.trim();

  if (search) {
    const searchCondition = or(
      ilike(employees.fullName, `%${search}%`),
      ilike(employees.employeeNumber, `%${search}%`),
      ilike(employees.email, `%${search}%`),
      ilike(employees.jobTitle, `%${search}%`)
    );

    if (searchCondition) {
      conditions.push(searchCondition);
    }
  }

  if (
    filters.status &&
    validStatuses.includes(filters.status)
  ) {
    conditions.push(
      eq(
        employees.employmentStatus,
        filters.status as typeof employees.$inferSelect.employmentStatus
      )
    );
  }

  if (
    filters.type &&
    validTypes.includes(filters.type)
  ) {
    conditions.push(
      eq(
        employees.employmentType,
        filters.type as typeof employees.$inferSelect.employmentType
      )
    );
  }

  return and(...conditions);
}

export async function getEmployees(
  organizationId: string,
  filters: EmployeeFilters = {}
) {
  if (!organizationId) {
    return {
      employees: [],
      total: 0,
      page: 1,
      pageSize: 10,
      totalPages: 0,
    };
  }

  const pageSize = Math.min(
    Math.max(filters.pageSize ?? 10, 1),
    100
  );

  const page = Math.max(
    Math.floor(filters.page ?? 1),
    1
  );

  const offset = (page - 1) * pageSize;

  return withRLS(async (tx) => {
    const conditions = buildEmployeeConditions(
      organizationId,
      filters
    );

    const [employeeRows, countResult] = await Promise.all([
      tx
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
        .where(conditions)
        .orderBy(asc(employees.fullName))
        .limit(pageSize)
        .offset(offset),

      tx
        .select({
          total: count(),
        })
        .from(employees)
        .where(conditions),
    ]);

    const total = Number(countResult[0]?.total ?? 0);

    return {
      employees: employeeRows,
      total,
      page,
      pageSize,
      totalPages: Math.ceil(total / pageSize),
    };
  });
}

export async function getEmployeeStats(
  organizationId: string
) {
  if (!organizationId) {
    return {
      total: 0,
      active: 0,
      onLeave: 0,
      terminated: 0,
    };
  }

  return withRLS(async (tx) => {
    const [result] = await tx
      .select({
        total: count(),
      })
      .from(employees)
      .where(eq(employees.organizationId, organizationId));

    const statusCounts = await tx
      .select({
        status: employees.employmentStatus,
        total: count(),
      })
      .from(employees)
      .where(eq(employees.organizationId, organizationId))
      .groupBy(employees.employmentStatus);

    const stats = {
      total: Number(result?.total ?? 0),
      active: 0,
      onLeave: 0,
      terminated: 0,
    };

    for (const item of statusCounts) {
      const total = Number(item.total);

      if (item.status === "active") {
        stats.active = total;
      } else if (item.status === "on_leave") {
        stats.onLeave = total;
      } else if (item.status === "terminated") {
        stats.terminated = total;
      }
    }

    return stats;
  });
}

export async function getEmployeeById(
  organizationId: string,
  employeeId: string
) {
  if (!organizationId || !employeeId) {
    return null;
  }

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
