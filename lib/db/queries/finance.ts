import "server-only";

import { and, count, desc, eq, sql } from "drizzle-orm";
import { withRLS } from "@/lib/db/with-rls";
import {
  financeAccounts,
  financialPeriods,
  financeExpenses,
  financeInvoices,
  financePayments,
  financeTransactions,
} from "@/lib/db/schema";

export async function getFinanceOverview(organizationId: string) {
  if (!organizationId) {
    return {
      accounts: 0, openPeriods: 0, expenses: 0, pendingExpenses: 0,
      invoices: 0, outstandingInvoices: 0, payments: 0,
      journalEntries: 0, expenseTotal: "0", invoiceTotal: "0",
    };
  }

  return withRLS(async (tx) => {
    const [accounts] = await tx.select({ total: count() }).from(financeAccounts)
      .where(and(eq(financeAccounts.organizationId, organizationId), eq(financeAccounts.isActive, true)));
    const [periods] = await tx.select({ total: count() }).from(financialPeriods)
      .where(and(eq(financialPeriods.organizationId, organizationId), eq(financialPeriods.status, "open")));
    const [expenses] = await tx.select({
      total: count(),
      pending: sql<number>`count(*) filter (where ${financeExpenses.status} in ('draft','submitted','approved'))`,
      amount: sql<string>`coalesce(sum(${financeExpenses.amount}) filter (where ${financeExpenses.status} <> 'cancelled'), 0)::text`,
    }).from(financeExpenses).where(eq(financeExpenses.organizationId, organizationId));
    const [invoices] = await tx.select({
      total: count(),
      outstanding: sql<number>`count(*) filter (where ${financeInvoices.status} in ('sent','partially_paid','overdue'))`,
      amount: sql<string>`coalesce(sum(${financeInvoices.totalAmount}) filter (where ${financeInvoices.status} in ('sent','partially_paid','overdue')), 0)::text`,
    }).from(financeInvoices).where(eq(financeInvoices.organizationId, organizationId));
    const [payments] = await tx.select({ total: count() }).from(financePayments)
      .where(eq(financePayments.organizationId, organizationId));
    const [journals] = await tx.select({ total: count() }).from(financeTransactions)
      .where(eq(financeTransactions.organizationId, organizationId));

    return {
      accounts: Number(accounts?.total ?? 0),
      openPeriods: Number(periods?.total ?? 0),
      expenses: Number(expenses?.total ?? 0),
      pendingExpenses: Number(expenses?.pending ?? 0),
      expenseTotal: expenses?.amount ?? "0",
      invoices: Number(invoices?.total ?? 0),
      outstandingInvoices: Number(invoices?.outstanding ?? 0),
      invoiceTotal: invoices?.amount ?? "0",
      payments: Number(payments?.total ?? 0),
      journalEntries: Number(journals?.total ?? 0),
    };
  });
}

export async function getFinanceAccounts(organizationId: string) {
  if (!organizationId) return [];
  return withRLS(async (tx) => tx.select().from(financeAccounts)
    .where(eq(financeAccounts.organizationId, organizationId))
    .orderBy(financeAccounts.accountCode));
}

export async function getFinancialPeriods(organizationId: string) {
  if (!organizationId) return [];
  return withRLS(async (tx) => tx.select().from(financialPeriods)
    .where(eq(financialPeriods.organizationId, organizationId))
    .orderBy(desc(financialPeriods.startDate)));
}

export async function getRecentFinanceExpenses(organizationId: string) {
  if (!organizationId) return [];
  return withRLS(async (tx) => tx.select({
    id: financeExpenses.id,
    number: financeExpenses.expenseNumber,
    description: financeExpenses.description,
    amount: financeExpenses.amount,
    date: financeExpenses.expenseDate,
    status: financeExpenses.status,
  }).from(financeExpenses)
    .where(eq(financeExpenses.organizationId, organizationId))
    .orderBy(desc(financeExpenses.expenseDate), desc(financeExpenses.createdAt))
    .limit(5));
}