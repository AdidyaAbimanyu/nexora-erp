import {
  pgTable,
  uuid,
  varchar,
  text,
  date,
  numeric,
  integer,
  timestamp,
  unique,
  foreignKey,
  index,
  check,
} from "drizzle-orm/pg-core";

import { sql } from "drizzle-orm";

import { organizations } from "./organizations";
import { suppliers } from "./suppliers";
import { users } from "./users";
import { items } from "./inventory";

export const purchaseOrders = pgTable(
  "purchase_orders",
  {
    id: uuid("id").primaryKey().defaultRandom(),

    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, {
        onDelete: "cascade",
      }),

    supplierId: uuid("supplier_id").notNull(),
    poNumber: varchar("po_number", { length: 100 }).notNull(),

    status: varchar("status", { length: 30 })
      .notNull()
      .default("draft"),

    orderDate: date("order_date", { mode: "string" })
      .notNull()
      .default(sql`CURRENT_DATE`),

    expectedDeliveryDate: date("expected_delivery_date", {
      mode: "string",
    }),

    currencyCode: varchar("currency_code", { length: 3 })
      .notNull()
      .default("IDR"),

    notes: text("notes"),

    createdBy: uuid("created_by").references(() => users.id, {
      onDelete: "set null",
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
    unique("purchase_orders_org_number_unique").on(
      table.organizationId,
      table.poNumber
    ),

    unique("purchase_orders_id_org_unique").on(
      table.id,
      table.organizationId
    ),

    foreignKey({
      name: "purchase_orders_supplier_org_fk",
      columns: [table.supplierId, table.organizationId],
      foreignColumns: [suppliers.id, suppliers.organizationId],
    }).onDelete("restrict"),

    check(
      "purchase_orders_status_check",
      sql`${table.status} IN (
        'draft',
        'submitted',
        'approved',
        'ordered',
        'partially_received',
        'received',
        'cancelled'
      )`
    ),

    check(
      "purchase_orders_delivery_date_check",
      sql`${table.expectedDeliveryDate} IS NULL OR ${table.expectedDeliveryDate} >= ${table.orderDate}`
    ),

    index("idx_purchase_orders_organization_id").on(
      table.organizationId
    ),

    index("idx_purchase_orders_supplier").on(
      table.organizationId,
      table.supplierId
    ),

    index("idx_purchase_orders_status").on(
      table.organizationId,
      table.status
    ),

    index("idx_purchase_orders_order_date").on(
      table.organizationId,
      table.orderDate
    ),
  ]
);

export const purchaseOrderItems = pgTable(
  "purchase_order_items",
  {
    id: uuid("id").primaryKey().defaultRandom(),

    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, {
        onDelete: "cascade",
      }),

    purchaseOrderId: uuid("purchase_order_id").notNull(),

    itemId: uuid("item_id").references(() => items.id, {
      onDelete: "set null",
    }),

    lineNumber: integer("line_number").notNull(),
    description: varchar("description", { length: 255 }).notNull(),

    quantity: numeric("quantity", {
      precision: 14,
      scale: 2,
    }).notNull(),

    receivedQuantity: numeric("received_quantity", {
      precision: 14,
      scale: 2,
    })
      .notNull()
      .default("0"),

    unit: varchar("unit", { length: 30 }).notNull().default("pcs"),

    unitPrice: numeric("unit_price", {
      precision: 14,
      scale: 2,
    })
      .notNull()
      .default("0"),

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
    unique("purchase_order_items_line_unique").on(
      table.purchaseOrderId,
      table.lineNumber
    ),

    foreignKey({
      name: "purchase_order_items_po_org_fk",
      columns: [table.purchaseOrderId, table.organizationId],
      foreignColumns: [purchaseOrders.id, purchaseOrders.organizationId],
    }).onDelete("cascade"),

    check(
      "purchase_order_items_line_check",
      sql`${table.lineNumber} > 0`
    ),

    check(
      "purchase_order_items_quantity_check",
      sql`${table.quantity} > 0`
    ),

    check(
      "purchase_order_items_received_check",
      sql`${table.receivedQuantity} >= 0 AND ${table.receivedQuantity} <= ${table.quantity}`
    ),

    check(
      "purchase_order_items_price_check",
      sql`${table.unitPrice} >= 0`
    ),

    index("idx_purchase_order_items_po").on(
      table.purchaseOrderId
    ),

    index("idx_purchase_order_items_item").on(table.itemId),
  ]
);