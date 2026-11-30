import {
  pgTable,
  uuid,
  varchar,
  date,
  timestamp,
  unique,
  index,
  check,
} from "drizzle-orm/pg-core";

import { sql } from "drizzle-orm";

import { organizations } from "./organizations";
import { users } from "./users";

export const employees = pgTable(
  "employees",
  {
    id: uuid("id").primaryKey().defaultRandom(),

    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, {
        onDelete: "cascade",
      }),

    // Optional link to a system user account.
    userId: uuid("user_id").references(() => users.id, {
      onDelete: "set null",
    }),

    employeeNumber: varchar("employee_number", {
      length: 50,
    }).notNull(),

    fullName: varchar("full_name", {
      length: 255,
    }).notNull(),

    email: varchar("email", {
      length: 255,
    }),

    phone: varchar("phone", {
      length: 30,
    }),

    jobTitle: varchar("job_title", {
      length: 150,
    }),

    employmentType: varchar("employment_type", {
      length: 30,
    })
      .notNull()
      .default("full_time"),

    employmentStatus: varchar("employment_status", {
      length: 30,
    })
      .notNull()
      .default("active"),

    hireDate: date("hire_date", {
      mode: "string",
    }),

    createdAt: timestamp("created_at", {
      withTimezone: true,
    })
      .notNull()
      .defaultNow(),

    updatedAt: timestamp("updated_at", {
      withTimezone: true,
    })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    // Employee number must be unique within an organization.
    unique("employees_org_employee_number_unique").on(
      table.organizationId,
      table.employeeNumber
    ),

    // A user can only be linked to one employee per organization.
    unique("employees_org_user_unique").on(
      table.organizationId,
      table.userId
    ),

    // Allowed employment types.
    check(
      "employees_employment_type_check",
      sql`${table.employmentType} IN (
        'full_time',
        'part_time',
        'contract',
        'intern',
        'temporary'
      )`
    ),

    // Allowed employment statuses.
    check(
      "employees_employment_status_check",
      sql`${table.employmentStatus} IN (
        'active',
        'on_leave',
        'terminated'
      )`
    ),

    index("idx_employees_organization_id").on(
      table.organizationId
    ),

    index("idx_employees_user_id").on(table.userId),

    index("idx_employees_employment_status").on(
      table.organizationId,
      table.employmentStatus
    ),
  ]
);