import {
  pgTable,
  uuid,
  varchar,
  text,
  timestamp,
  unique,
  index,
  check,
} from "drizzle-orm/pg-core";

import { sql } from "drizzle-orm";

import { organizations } from "./organizations";

export const suppliers = pgTable(
  "suppliers",
  {
    id: uuid("id").primaryKey().defaultRandom(),

    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, {
        onDelete: "cascade",
      }),

    supplierCode: varchar("supplier_code", { length: 50 }).notNull(),
    name: varchar("name", { length: 255 }).notNull(),
    contactPerson: varchar("contact_person", { length: 255 }),
    email: varchar("email", { length: 255 }),
    phone: varchar("phone", { length: 30 }),
    address: text("address"),
    taxNumber: varchar("tax_number", { length: 100 }),

    status: varchar("status", { length: 30 })
      .notNull()
      .default("active"),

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
    unique("suppliers_org_code_unique").on(
      table.organizationId,
      table.supplierCode
    ),

    unique("suppliers_id_org_unique").on(
      table.id,
      table.organizationId
    ),

    check(
      "suppliers_status_check",
      sql`${table.status} IN ('active', 'inactive')`
    ),

    index("idx_suppliers_organization_id").on(
      table.organizationId
    ),

    index("idx_suppliers_status").on(
      table.organizationId,
      table.status
    ),
  ]
);