import "server-only";

import { and, count, desc, eq, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { withRLS } from "@/lib/db/with-rls";
import {
  financeAccounts,
  financialPeriods,
  financeExpenses,
  financeInvoices,
  financePayments,
  financeTransactions,
  suppliers,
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
    const [[accounts], [periods], [expenses], [invoices], [payments], [journals]] = await Promise.all([
      tx.select({ total: count() }).from(financeAccounts)
        .where(and(eq(financeAccounts.organizationId, organizationId), eq(financeAccounts.isActive, true))),
      tx.select({ total: count() }).from(financialPeriods)
        .where(and(eq(financialPeriods.organizationId, organizationId), eq(financialPeriods.status, "open"))),
      tx.select({
        total: count(),
        pending: sql<number>`count(*) filter (where ${financeExpenses.status} in ('draft','submitted','approved'))`,
        amount: sql<string>`coalesce(sum(${financeExpenses.amount}) filter (where ${financeExpenses.status} <> 'cancelled' and ${financeExpenses.currencyCode} = 'IDR'), 0)::text`,
      }).from(financeExpenses).where(eq(financeExpenses.organizationId, organizationId)),
      tx.select({
        total: count(),
        outstanding: sql<number>`count(*) filter (where ${financeInvoices.status} in ('sent','partially_paid','overdue'))`,
        amount: sql<string>`coalesce(sum(${financeInvoices.totalAmount} - coalesce((select sum(p.amount) from finance_payments p where p.invoice_id = ${financeInvoices.id} and p.organization_id = ${organizationId}), 0)) filter (where ${financeInvoices.status} in ('sent','partially_paid','overdue') and ${financeInvoices.currencyCode} = 'IDR'), 0)::text`,
      }).from(financeInvoices).where(eq(financeInvoices.organizationId, organizationId)),
      tx.select({ total: count() }).from(financePayments)
        .where(eq(financePayments.organizationId, organizationId)),
      tx.select({ total: count() }).from(financeTransactions)
        .where(eq(financeTransactions.organizationId, organizationId)),
    ]);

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

export async function getFinancePayments(organizationId: string) {
  if (!organizationId) return [];
  return withRLS(async (tx) => tx.select({
    id: financePayments.id, paymentNumber: financePayments.paymentNumber,
    paymentDate: financePayments.paymentDate, amount: financePayments.amount,
    currencyCode: financePayments.currencyCode, paymentMethod: financePayments.paymentMethod,
    referenceNumber: financePayments.referenceNumber, invoiceNumber: financeInvoices.invoiceNumber,
    customerName: financeInvoices.customerName,
  }).from(financePayments).innerJoin(financeInvoices, and(
    eq(financePayments.invoiceId, financeInvoices.id),
    eq(financePayments.organizationId, financeInvoices.organizationId),
  )).where(eq(financePayments.organizationId, organizationId))
    .orderBy(desc(financePayments.paymentDate), desc(financePayments.createdAt)));
}

export async function getInvoicesWithBalances(organizationId: string) {
  if (!organizationId) return [];
  return withRLS(async (tx) => tx.select({
    id: financeInvoices.id, invoiceNumber: financeInvoices.invoiceNumber,
    customerName: financeInvoices.customerName, invoiceDate: financeInvoices.invoiceDate,
    totalAmount: financeInvoices.totalAmount, currencyCode: financeInvoices.currencyCode,
    status: financeInvoices.status,
    paidAmount: sql<string>`coalesce((select sum(p.amount) from finance_payments p where p.invoice_id = ${financeInvoices.id} and p.organization_id = ${organizationId}), 0)::text`,
  }).from(financeInvoices).where(and(
    eq(financeInvoices.organizationId, organizationId),
    sql`${financeInvoices.status} IN ('sent','partially_paid','overdue')`,
  )).orderBy(desc(financeInvoices.invoiceDate)));
}

export async function getFinanceAccountsByType(organizationId: string, accountType?: string) {
  if (!organizationId) return [];
  return withRLS(async (tx) => tx.select({
    id: financeAccounts.id, accountCode: financeAccounts.accountCode,
    accountName: financeAccounts.accountName, accountType: financeAccounts.accountType,
  }).from(financeAccounts).where(and(
    eq(financeAccounts.organizationId, organizationId), eq(financeAccounts.isActive, true),
    ...(accountType ? [eq(financeAccounts.accountType, accountType)] : []),
  )).orderBy(financeAccounts.accountCode));
}

export async function getOpenFinancialPeriods(organizationId: string) {
  if (!organizationId) return [];
  return withRLS(async (tx) => tx.select({
    id: financialPeriods.id, periodName: financialPeriods.periodName,
    startDate: financialPeriods.startDate, endDate: financialPeriods.endDate,
  }).from(financialPeriods).where(and(
    eq(financialPeriods.organizationId, organizationId), eq(financialPeriods.status, "open"),
  )).orderBy(desc(financialPeriods.startDate)));
}

export async function getFinanceJournalEntries(organizationId: string) {
  if (!organizationId) return [];
  const debitAccounts = alias(financeAccounts, "debit_accounts");
  const creditAccounts = alias(financeAccounts, "credit_accounts");
  return withRLS(async (tx) => tx.select({
    id: financeTransactions.id, transactionNumber: financeTransactions.transactionNumber,
    transactionDate: financeTransactions.transactionDate, description: financeTransactions.description,
    amount: financeTransactions.amount, currencyCode: financeTransactions.currencyCode,
    referenceType: financeTransactions.referenceType,
    debitCode: debitAccounts.accountCode, debitName: debitAccounts.accountName,
    creditCode: creditAccounts.accountCode, creditName: creditAccounts.accountName,
    periodName: financialPeriods.periodName,
  }).from(financeTransactions)
    .innerJoin(debitAccounts, and(eq(financeTransactions.debitAccountId, debitAccounts.id), eq(financeTransactions.organizationId, debitAccounts.organizationId)))
    .innerJoin(creditAccounts, and(eq(financeTransactions.creditAccountId, creditAccounts.id), eq(financeTransactions.organizationId, creditAccounts.organizationId)))
    .innerJoin(financialPeriods, and(eq(financeTransactions.periodId, financialPeriods.id), eq(financeTransactions.organizationId, financialPeriods.organizationId)))
    .where(eq(financeTransactions.organizationId, organizationId))
    .orderBy(desc(financeTransactions.transactionDate), desc(financeTransactions.createdAt)));
}

export async function getFinanceReportData(organizationId: string) {
  if (!organizationId) return { trialBalance: [], totals: { assets: "0", liabilities: "0", equity: "0", revenue: "0", expenses: "0", debits: "0", credits: "0" } };
  return withRLS(async (tx) => {
    const rows = await tx.select({
      id: financeAccounts.id, accountCode: financeAccounts.accountCode,
      accountName: financeAccounts.accountName, accountType: financeAccounts.accountType,
      debit: sql<string>`coalesce(sum(case when ${financeTransactions.debitAccountId} = ${financeAccounts.id} then ${financeTransactions.amount} else 0 end), 0)::text`,
      credit: sql<string>`coalesce(sum(case when ${financeTransactions.creditAccountId} = ${financeAccounts.id} then ${financeTransactions.amount} else 0 end), 0)::text`,
    }).from(financeAccounts).leftJoin(financeTransactions, and(
      eq(financeTransactions.organizationId, organizationId),
      eq(financeTransactions.currencyCode, "IDR"),
      sql`(${financeTransactions.debitAccountId} = ${financeAccounts.id} or ${financeTransactions.creditAccountId} = ${financeAccounts.id})`,
    )).where(eq(financeAccounts.organizationId, organizationId))
      .groupBy(financeAccounts.id).orderBy(financeAccounts.accountCode);
    const trialBalance = rows.map((row) => ({ ...row,
      balance: row.accountType === "asset" || row.accountType === "expense"
        ? (Number(row.debit) - Number(row.credit)).toFixed(2)
        : (Number(row.credit) - Number(row.debit)).toFixed(2),
    }));
    const sumType = (type: string) => trialBalance.filter((row) => row.accountType === type)
      .reduce((sum, row) => sum + Number(row.balance), 0).toFixed(2);
    const totalDebits = rows.reduce((sum, row) => sum + Number(row.debit), 0).toFixed(2);
    const totalCredits = rows.reduce((sum, row) => sum + Number(row.credit), 0).toFixed(2);
    return { trialBalance, totals: {
      assets: sumType("asset"), liabilities: sumType("liability"), equity: sumType("equity"),
      revenue: sumType("revenue"), expenses: sumType("expense"), debits: totalDebits, credits: totalCredits,
    } };
  });
}

export async function getFinanceCashMovement(organizationId: string, accountId: string) {
  if (!organizationId || !accountId) return null;
  return withRLS(async (tx) => {
    const [account] = await tx.select({ id: financeAccounts.id, accountCode: financeAccounts.accountCode, accountName: financeAccounts.accountName })
      .from(financeAccounts).where(and(
        eq(financeAccounts.id, accountId), eq(financeAccounts.organizationId, organizationId),
        eq(financeAccounts.accountType, "asset"),
      )).limit(1);
    if (!account) return null;
    const [movement] = await tx.select({
      debit: sql<string>`coalesce(sum(case when ${financeTransactions.debitAccountId} = ${accountId} then ${financeTransactions.amount} else 0 end), 0)::text`,
      credit: sql<string>`coalesce(sum(case when ${financeTransactions.creditAccountId} = ${accountId} then ${financeTransactions.amount} else 0 end), 0)::text`,
      entries: count(),
    }).from(financeTransactions).where(and(
      eq(financeTransactions.organizationId, organizationId),
      eq(financeTransactions.currencyCode, "IDR"),
      sql`(${financeTransactions.debitAccountId} = ${accountId} or ${financeTransactions.creditAccountId} = ${accountId})`,
    ));
    return { ...account, debit: movement?.debit ?? "0", credit: movement?.credit ?? "0", entries: Number(movement?.entries ?? 0), netMovement: (Number(movement?.debit ?? 0) - Number(movement?.credit ?? 0)).toFixed(2) };
  });
}

export async function getFinanceInvoices(organizationId: string) {
  if (!organizationId) return [];
  return withRLS(async (tx) => tx.select({
    id: financeInvoices.id,
    invoiceNumber: financeInvoices.invoiceNumber,
    customerName: financeInvoices.customerName,
    invoiceDate: financeInvoices.invoiceDate,
    dueDate: financeInvoices.dueDate,
    subtotal: financeInvoices.subtotal,
    taxAmount: financeInvoices.taxAmount,
    totalAmount: financeInvoices.totalAmount,
    currencyCode: financeInvoices.currencyCode,
    status: financeInvoices.status,
  }).from(financeInvoices)
    .where(eq(financeInvoices.organizationId, organizationId))
    .orderBy(desc(financeInvoices.invoiceDate), desc(financeInvoices.createdAt)));
}

export async function getExpenseAccounts(organizationId: string) {
  if (!organizationId) return [];
  return withRLS(async (tx) => tx.select({
    id: financeAccounts.id,
    accountCode: financeAccounts.accountCode,
    accountName: financeAccounts.accountName,
  }).from(financeAccounts).where(and(
    eq(financeAccounts.organizationId, organizationId),
    eq(financeAccounts.accountType, "expense"),
    eq(financeAccounts.isActive, true),
  )).orderBy(financeAccounts.accountCode));
}

export async function getFinanceExpenses(organizationId: string) {
  if (!organizationId) return [];
  return withRLS(async (tx) => tx.select({
    id: financeExpenses.id,
    expenseNumber: financeExpenses.expenseNumber,
    expenseDate: financeExpenses.expenseDate,
    description: financeExpenses.description,
    amount: financeExpenses.amount,
    currencyCode: financeExpenses.currencyCode,
    status: financeExpenses.status,
    paymentMethod: financeExpenses.paymentMethod,
    accountName: financeAccounts.accountName,
    accountCode: financeAccounts.accountCode,
    supplierName: suppliers.name,
  }).from(financeExpenses)
    .innerJoin(financeAccounts, and(
      eq(financeExpenses.accountId, financeAccounts.id),
      eq(financeExpenses.organizationId, financeAccounts.organizationId),
    ))
    .leftJoin(suppliers, and(
      eq(financeExpenses.supplierId, suppliers.id),
      eq(financeExpenses.organizationId, suppliers.organizationId),
    ))
    .where(eq(financeExpenses.organizationId, organizationId))
    .orderBy(desc(financeExpenses.expenseDate), desc(financeExpenses.createdAt)));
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