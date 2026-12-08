import {
  pgTable,
  uuid,
  varchar,
  integer,
  timestamp,
  unique,
  index,
  check,
} from "drizzle-orm/pg-core";

import { sql } from "drizzle-orm";

import { organizations } from "./organizations";

export const items = pgTable(
  "items",
  {
    id: uuid("id").primaryKey().defaultRandom(),

    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, {
        onDelete: "cascade",
      }),

    sku: varchar("sku", { length: 100 }).notNull(),

    name: varchar("name", { length: 255 }).notNull(),

    category: varchar("category", { length: 100 }),

    quantity: integer("quantity").notNull().default(0),

    unit: varchar("unit", { length: 30 }).notNull().default("pcs"),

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
    // A SKU is unique within an organization.
    unique("items_org_sku_unique").on(
      table.organizationId,
      table.sku
    ),

    // Allowed statuses.
    check(
      "items_status_check",
      sql`${table.status} IN ('active', 'inactive')`
    ),

    // Quantity cannot be negative.
    check(
      "items_quantity_check",
      sql`${table.quantity} >= 0`
    ),

    index("idx_items_organization_id").on(table.organizationId),
    index("idx_items_category").on(table.organizationId, table.category),
    index("idx_items_status").on(table.organizationId, table.status),
  ]
);
