import "server-only";
import { and, count, eq, gte, lte, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { withRLS } from "@/lib/db/with-rls";
import {
  financeAccounts, financeTransactions, items, purchaseOrders,
  projects, projectTasks, projectMilestones,
} from "@/lib/db/schema";

export type AnalyticsFilters = {
  fromDate: string;
  toDate: string;
  currencyCode?: string;
};

export async function getAnalyticsData(organizationId: string, filters: AnalyticsFilters) {
  if (!organizationId) {
    return {
      financeTrend: [], purchaseTrend: [], inventory: { total: 0, active: 0, inactive: 0, outOfStock: 0, totalQuantity: 0, categories: [] },
      procurement: { total: 0, draft: 0, submitted: 0, approved: 0, ordered: 0, partiallyReceived: 0, received: 0, cancelled: 0 },
      projects: { total: 0, active: 0, completed: 0, overdue: 0, averageProgress: 0, tasks: { total: 0, todo: 0, inProgress: 0, inReview: 0, blocked: 0, completed: 0, cancelled: 0 }, milestones: { total: 0, completed: 0 } },
    };
  }

  return withRLS(async (tx) => {
    const debitAccount = alias(financeAccounts, "analytics_debit_account");
    const creditAccount = alias(financeAccounts, "analytics_credit_account");
    const currency = filters.currencyCode || "IDR";
    const dateConditions = [
      eq(financeTransactions.organizationId, organizationId),
      gte(financeTransactions.transactionDate, filters.fromDate),
      lte(financeTransactions.transactionDate, filters.toDate),
      eq(financeTransactions.currencyCode, currency),
    ];
    const [
      financeTrend, purchaseTrend, inventoryRow, categories, procurementRow,
      projectRow, taskRow, milestoneRow,
    ] = await Promise.all([
      tx.select({
        month: sql<string>`to_char(${financeTransactions.transactionDate}::date, 'YYYY-MM')`,
        revenue: sql<string>`COALESCE(SUM(CASE WHEN ${creditAccount.accountType} = 'revenue' THEN ${financeTransactions.amount} ELSE 0 END), 0)::text`,
        expenses: sql<string>`COALESCE(SUM(CASE WHEN ${debitAccount.accountType} = 'expense' THEN ${financeTransactions.amount} ELSE 0 END), 0)::text`,
      }).from(financeTransactions)
        .innerJoin(debitAccount, and(eq(financeTransactions.debitAccountId, debitAccount.id), eq(debitAccount.organizationId, organizationId)))
        .innerJoin(creditAccount, and(eq(financeTransactions.creditAccountId, creditAccount.id), eq(creditAccount.organizationId, organizationId)))
        .where(and(...dateConditions))
        .groupBy(sql`to_char(${financeTransactions.transactionDate}::date, 'YYYY-MM')`)
        .orderBy(sql`to_char(${financeTransactions.transactionDate}::date, 'YYYY-MM')`),
      tx.select({
        month: sql<string>`to_char(${purchaseOrders.orderDate}::date, 'YYYY-MM')`,
        total: count(),
      }).from(purchaseOrders).where(and(
        eq(purchaseOrders.organizationId, organizationId),
        gte(purchaseOrders.orderDate, filters.fromDate),
        lte(purchaseOrders.orderDate, filters.toDate),
      )).groupBy(sql`to_char(${purchaseOrders.orderDate}::date, 'YYYY-MM')`)
        .orderBy(sql`to_char(${purchaseOrders.orderDate}::date, 'YYYY-MM')`),
      tx.select({
        total: count(),
        active: sql<number>`count(*) filter (where ${items.status} = 'active')`,
        inactive: sql<number>`count(*) filter (where ${items.status} = 'inactive')`,
        outOfStock: sql<number>`count(*) filter (where ${items.quantity} = 0 and ${items.status} = 'active')`,
        totalQuantity: sql<number>`COALESCE(SUM(${items.quantity}), 0)`,
      }).from(items).where(eq(items.organizationId, organizationId)),
      tx.select({
        category: sql<string>`COALESCE(NULLIF(trim(${items.category}), ''), 'Uncategorized')`,
        total: count(),
        quantity: sql<number>`COALESCE(SUM(${items.quantity}), 0)`,
      }).from(items).where(and(eq(items.organizationId, organizationId), eq(items.status, "active")))
        .groupBy(sql`COALESCE(NULLIF(trim(${items.category}), ''), 'Uncategorized')`)
        .orderBy(sql`count(*) DESC`),
      tx.select({
        total: count(),
        draft: sql<number>`count(*) filter (where status = 'draft')`,
        submitted: sql<number>`count(*) filter (where status = 'submitted')`,
        approved: sql<number>`count(*) filter (where status = 'approved')`,
        ordered: sql<number>`count(*) filter (where status = 'ordered')`,
        partiallyReceived: sql<number>`count(*) filter (where status = 'partially_received')`,
        received: sql<number>`count(*) filter (where status = 'received')`,
        cancelled: sql<number>`count(*) filter (where status = 'cancelled')`,
      }).from(purchaseOrders).where(and(
        eq(purchaseOrders.organizationId, organizationId),
        gte(purchaseOrders.orderDate, filters.fromDate),
        lte(purchaseOrders.orderDate, filters.toDate),
      )),
      tx.select({
        total: count(),
        active: sql<number>`count(*) filter (where ${projects.status} = 'active')`,
        completed: sql<number>`count(*) filter (where ${projects.status} = 'completed')`,
        overdue: sql<number>`count(*) filter (where ${projects.dueDate} < CURRENT_DATE and ${projects.status} not in ('completed','cancelled'))`,
        averageProgress: sql<number>`COALESCE(ROUND(AVG(${projects.progress})), 0)`,
      }).from(projects).where(and(eq(projects.organizationId, organizationId),
        gte(projects.createdAt, new Date(filters.fromDate + "T00:00:00.000Z")),
        lte(projects.createdAt, new Date(filters.toDate + "T23:59:59.999Z")),
      )),
      tx.select({
        total: count(),
        todo: sql<number>`count(*) filter (where ${projectTasks.status} = 'todo')`,
        inProgress: sql<number>`count(*) filter (where ${projectTasks.status} = 'in_progress')`,
        inReview: sql<number>`count(*) filter (where ${projectTasks.status} = 'in_review')`,
        blocked: sql<number>`count(*) filter (where ${projectTasks.status} = 'blocked')`,
        completed: sql<number>`count(*) filter (where ${projectTasks.status} = 'completed')`,
        cancelled: sql<number>`count(*) filter (where ${projectTasks.status} = 'cancelled')`,
      }).from(projectTasks).where(and(eq(projectTasks.organizationId, organizationId),
        gte(projectTasks.createdAt, new Date(filters.fromDate + "T00:00:00.000Z")),
        lte(projectTasks.createdAt, new Date(filters.toDate + "T23:59:59.999Z")),
      )),
      tx.select({
        total: count(),
        completed: sql<number>`count(*) filter (where ${projectMilestones.status} = 'completed')`,
      }).from(projectMilestones).where(and(eq(projectMilestones.organizationId, organizationId),
        gte(projectMilestones.createdAt, new Date(filters.fromDate + "T00:00:00.000Z")),
        lte(projectMilestones.createdAt, new Date(filters.toDate + "T23:59:59.999Z")),
      )),
    ]);

    const inventory = inventoryRow[0];
    const procurement = procurementRow[0];
    const project = projectRow[0];
    const task = taskRow[0];
    const milestone = milestoneRow[0];
    return {
      financeTrend,
      purchaseTrend: purchaseTrend.map(row => ({ month: row.month, total: Number(row.total) })),
      inventory: {
        total: Number(inventory?.total ?? 0), active: Number(inventory?.active ?? 0),
        inactive: Number(inventory?.inactive ?? 0), outOfStock: Number(inventory?.outOfStock ?? 0),
        totalQuantity: Number(inventory?.totalQuantity ?? 0),
        categories: categories.map(row => ({ category: row.category, total: Number(row.total), quantity: Number(row.quantity) })),
      },
      procurement: {
        total: Number(procurement?.total ?? 0), draft: Number(procurement?.draft ?? 0),
        submitted: Number(procurement?.submitted ?? 0), approved: Number(procurement?.approved ?? 0),
        ordered: Number(procurement?.ordered ?? 0), partiallyReceived: Number(procurement?.partiallyReceived ?? 0),
        received: Number(procurement?.received ?? 0), cancelled: Number(procurement?.cancelled ?? 0),
      },
      projects: {
        total: Number(project?.total ?? 0), active: Number(project?.active ?? 0),
        completed: Number(project?.completed ?? 0), overdue: Number(project?.overdue ?? 0),
        averageProgress: Number(project?.averageProgress ?? 0),
        tasks: {
          total: Number(task?.total ?? 0), todo: Number(task?.todo ?? 0),
          inProgress: Number(task?.inProgress ?? 0), inReview: Number(task?.inReview ?? 0),
          blocked: Number(task?.blocked ?? 0), completed: Number(task?.completed ?? 0),
          cancelled: Number(task?.cancelled ?? 0),
        },
        milestones: { total: Number(milestone?.total ?? 0), completed: Number(milestone?.completed ?? 0) },
      },
    };
  });
}
