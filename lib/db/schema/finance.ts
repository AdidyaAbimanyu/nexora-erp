import {
  pgTable,
  uuid,
  varchar,
  text,
  date,
  numeric,
  boolean,
  timestamp,
  unique,
  foreignKey,
  index,
  check,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { organizations } from "./organizations";
import { users } from "./users";
import { suppliers } from "./suppliers";

export const financeAccounts = pgTable("finance_accounts", {
  id: uuid("id").primaryKey().defaultRandom(),
  organizationId: uuid("organization_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
  accountCode: varchar("account_code", { length: 30 }).notNull(),
  accountName: varchar("account_name", { length: 150 }).notNull(),
  accountType: varchar("account_type", { length: 20 }).notNull(),
  description: text("description"),
  isActive: boolean("is_active").notNull().default(true),
  createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  unique("finance_accounts_org_code_unique").on(table.organizationId, table.accountCode),
  unique("finance_accounts_id_org_unique").on(table.id, table.organizationId),
  check("finance_accounts_type_check", sql`${table.accountType} IN ('asset','liability','equity','revenue','expense')`),
  index("idx_finance_accounts_org").on(table.organizationId),
]);

export const financialPeriods = pgTable("financial_periods", {
  id: uuid("id").primaryKey().defaultRandom(),
  organizationId: uuid("organization_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
  periodName: varchar("period_name", { length: 100 }).notNull(),
  startDate: date("start_date", { mode: "string" }).notNull(),
  endDate: date("end_date", { mode: "string" }).notNull(),
  status: varchar("status", { length: 20 }).notNull().default("open"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  unique("financial_periods_org_name_unique").on(table.organizationId, table.periodName),
  unique("financial_periods_id_org_unique").on(table.id, table.organizationId),
  check("financial_periods_date_check", sql`${table.endDate} >= ${table.startDate}`),
  check("financial_periods_status_check", sql`${table.status} IN ('open','closed')`),
  index("idx_financial_periods_org_dates").on(table.organizationId, table.startDate, table.endDate),
]);

export const financeExpenses = pgTable("finance_expenses", {
  id: uuid("id").primaryKey().defaultRandom(),
  organizationId: uuid("organization_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
  expenseNumber: varchar("expense_number", { length: 100 }).notNull(),
  expenseDate: date("expense_date", { mode: "string" }).notNull().default(sql`CURRENT_DATE`),
  accountId: uuid("account_id").notNull(),
  supplierId: uuid("supplier_id"),
  description: text("description").notNull(),
  amount: numeric("amount", { precision: 14, scale: 2 }).notNull(),
  currencyCode: varchar("currency_code", { length: 3 }).notNull().default("IDR"),
  status: varchar("status", { length: 20 }).notNull().default("draft"),
  paymentMethod: varchar("payment_method", { length: 50 }),
  notes: text("notes"),
  createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  unique("finance_expenses_org_number_unique").on(table.organizationId, table.expenseNumber),
  foreignKey({ name: "finance_expenses_account_org_fk", columns: [table.accountId, table.organizationId], foreignColumns: [financeAccounts.id, financeAccounts.organizationId] }).onDelete("restrict"),
  foreignKey({ name: "finance_expenses_supplier_org_fk", columns: [table.supplierId, table.organizationId], foreignColumns: [suppliers.id, suppliers.organizationId] }).onDelete("restrict"),
  check("finance_expenses_amount_check", sql`${table.amount} > 0`),
  check("finance_expenses_status_check", sql`${table.status} IN ('draft','submitted','approved','paid','rejected','cancelled')`),
  index("idx_finance_expenses_org_date").on(table.organizationId, table.expenseDate),
  index("idx_finance_expenses_org_status").on(table.organizationId, table.status),
]);

export const financeInvoices = pgTable("finance_invoices", {
  id: uuid("id").primaryKey().defaultRandom(),
  organizationId: uuid("organization_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
  invoiceNumber: varchar("invoice_number", { length: 100 }).notNull(),
  customerName: varchar("customer_name", { length: 255 }).notNull(),
  customerEmail: varchar("customer_email", { length: 255 }),
  invoiceDate: date("invoice_date", { mode: "string" }).notNull().default(sql`CURRENT_DATE`),
  dueDate: date("due_date", { mode: "string" }),
  subtotal: numeric("subtotal", { precision: 14, scale: 2 }).notNull().default("0"),
  taxAmount: numeric("tax_amount", { precision: 14, scale: 2 }).notNull().default("0"),
  totalAmount: numeric("total_amount", { precision: 14, scale: 2 }).notNull().default("0"),
  currencyCode: varchar("currency_code", { length: 3 }).notNull().default("IDR"),
  status: varchar("status", { length: 20 }).notNull().default("draft"),
  notes: text("notes"),
  createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  unique("finance_invoices_org_number_unique").on(table.organizationId, table.invoiceNumber),
  unique("finance_invoices_id_org_unique").on(table.id, table.organizationId),
  check("finance_invoices_amount_check", sql`${table.subtotal} >= 0 AND ${table.taxAmount} >= 0 AND ${table.totalAmount} >= 0`),
  check("finance_invoices_status_check", sql`${table.status} IN ('draft','sent','partially_paid','paid','overdue','cancelled')`),
  check("finance_invoices_due_date_check", sql`${table.dueDate} IS NULL OR ${table.dueDate} >= ${table.invoiceDate}`),
  index("idx_finance_invoices_org_date").on(table.organizationId, table.invoiceDate),
  index("idx_finance_invoices_org_status").on(table.organizationId, table.status),
]);

export const financeInvoiceItems = pgTable("finance_invoice_items", {
  id: uuid("id").primaryKey().defaultRandom(),
  organizationId: uuid("organization_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
  invoiceId: uuid("invoice_id").notNull(),
  description: varchar("description", { length: 255 }).notNull(),
  quantity: numeric("quantity", { precision: 14, scale: 2 }).notNull(),
  unitPrice: numeric("unit_price", { precision: 14, scale: 2 }).notNull(),
  lineTotal: numeric("line_total", { precision: 14, scale: 2 }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  foreignKey({ name: "finance_invoice_items_invoice_org_fk", columns: [table.invoiceId, table.organizationId], foreignColumns: [financeInvoices.id, financeInvoices.organizationId] }).onDelete("cascade"),
  check("finance_invoice_items_values_check", sql`${table.quantity} > 0 AND ${table.unitPrice} >= 0 AND ${table.lineTotal} >= 0`),
  index("idx_finance_invoice_items_invoice").on(table.organizationId, table.invoiceId),
]);

export const financePayments = pgTable("finance_payments", {
  id: uuid("id").primaryKey().defaultRandom(),
  organizationId: uuid("organization_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
  invoiceId: uuid("invoice_id").notNull(),
  paymentNumber: varchar("payment_number", { length: 100 }).notNull(),
  paymentDate: date("payment_date", { mode: "string" }).notNull().default(sql`CURRENT_DATE`),
  amount: numeric("amount", { precision: 14, scale: 2 }).notNull(),
  currencyCode: varchar("currency_code", { length: 3 }).notNull().default("IDR"),
  paymentMethod: varchar("payment_method", { length: 50 }).notNull(),
  referenceNumber: varchar("reference_number", { length: 150 }),
  notes: text("notes"),
  createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  unique("finance_payments_org_number_unique").on(table.organizationId, table.paymentNumber),
  foreignKey({ name: "finance_payments_invoice_org_fk", columns: [table.invoiceId, table.organizationId], foreignColumns: [financeInvoices.id, financeInvoices.organizationId] }).onDelete("restrict"),
  check("finance_payments_amount_check", sql`${table.amount} > 0`),
  index("idx_finance_payments_invoice").on(table.organizationId, table.invoiceId),
  index("idx_finance_payments_date").on(table.organizationId, table.paymentDate),
]);

export const financeTransactions = pgTable("finance_transactions", {
  id: uuid("id").primaryKey().defaultRandom(),
  organizationId: uuid("organization_id").notNull().references(() => organizations.id, { onDelete: "cascade" }),
  transactionNumber: varchar("transaction_number", { length: 100 }).notNull(),
  transactionDate: date("transaction_date", { mode: "string" }).notNull().default(sql`CURRENT_DATE`),
  periodId: uuid("period_id").notNull(),
  debitAccountId: uuid("debit_account_id").notNull(),
  creditAccountId: uuid("credit_account_id").notNull(),
  amount: numeric("amount", { precision: 14, scale: 2 }).notNull(),
  currencyCode: varchar("currency_code", { length: 3 }).notNull().default("IDR"),
  description: text("description").notNull(),
  referenceType: varchar("reference_type", { length: 50 }),
  referenceId: uuid("reference_id"),
  createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  unique("finance_transactions_org_number_unique").on(table.organizationId, table.transactionNumber),
  foreignKey({ name: "finance_transactions_period_org_fk", columns: [table.periodId, table.organizationId], foreignColumns: [financialPeriods.id, financialPeriods.organizationId] }).onDelete("restrict"),
  foreignKey({ name: "finance_transactions_debit_org_fk", columns: [table.debitAccountId, table.organizationId], foreignColumns: [financeAccounts.id, financeAccounts.organizationId] }).onDelete("restrict"),
  foreignKey({ name: "finance_transactions_credit_org_fk", columns: [table.creditAccountId, table.organizationId], foreignColumns: [financeAccounts.id, financeAccounts.organizationId] }).onDelete("restrict"),
  check("finance_transactions_amount_check", sql`${table.amount} > 0`),
  check("finance_transactions_accounts_check", sql`${table.debitAccountId} <> ${table.creditAccountId}`),
  index("idx_finance_transactions_org_date").on(table.organizationId, table.transactionDate),
  index("idx_finance_transactions_period").on(table.organizationId, table.periodId),
]);