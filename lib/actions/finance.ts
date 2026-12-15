"use server";

import "server-only";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { and, eq, sql } from "drizzle-orm";
import { withRLS } from "@/lib/db/with-rls";
import { financeAccounts, financialPeriods, financeExpenses, financeInvoices, financeInvoiceItems, financePayments, financeTransactions } from "@/lib/db/schema";
import { getActiveOrganization } from "@/lib/db/queries/organizations";
import { requireOrganizationRole } from "@/lib/auth/authorization";

async function resolveOrganization(slug: string) {
  if (!slug) throw new Error("Organization is required.");
  const organization = await getActiveOrganization(slug);
  if (!organization) throw new Error("Organization not found or access denied.");
  await requireOrganizationRole(organization.id, ["owner", "manager"]);
  return organization;
}

export async function toggleFinanceAccountStatusAction(formData: FormData) {
  const slug = String(formData.get("organization") ?? "");
  const accountId = String(formData.get("accountId") ?? "");
  const isActive = String(formData.get("isActive") ?? "") === "true";
  if (!z.string().uuid().safeParse(accountId).success) throw new Error("Invalid account.");
  const organization = await resolveOrganization(slug);
  await requireOrganizationRole(organization.id, ["owner"]);
  await withRLS(async (tx) => {
    const [account] = await tx.select({ id: financeAccounts.id }).from(financeAccounts).where(and(
      eq(financeAccounts.id, accountId), eq(financeAccounts.organizationId, organization.id),
    )).limit(1);
    if (!account) throw new Error("Account not found.");
    await tx.update(financeAccounts).set({ isActive, updatedAt: new Date() }).where(and(
      eq(financeAccounts.id, accountId), eq(financeAccounts.organizationId, organization.id),
    ));
  });
  revalidatePath("/dashboard/finance");
  revalidatePath("/dashboard/finance/accounts");
  redirect(`/dashboard/finance/accounts?organization=${encodeURIComponent(slug)}`);
}

const paymentSchema = z.object({
  invoiceId: z.string().uuid(),
  paymentNumber: z.string().trim().min(2).max(100),
  paymentDate: z.string().date(),
  amount: z.string().trim().regex(/^\d+(\.\d{1,2})?$/).refine((value) => Number(value) > 0),
  paymentMethod: z.enum(["cash", "bank_transfer", "credit_card", "other"]),
  referenceNumber: z.string().trim().max(150).optional(),
  notes: z.string().trim().max(2000).optional(),
  debitAccountId: z.string().uuid(),
  creditAccountId: z.string().uuid(),
});

export async function createFinancePaymentAction(formData: FormData) {
  const slug = String(formData.get("organization") ?? "");
  const parsed = paymentSchema.safeParse({
    invoiceId: formData.get("invoiceId"), paymentNumber: formData.get("paymentNumber"),
    paymentDate: formData.get("paymentDate"), amount: formData.get("amount"),
    paymentMethod: formData.get("paymentMethod"), referenceNumber: formData.get("referenceNumber") || undefined,
    notes: formData.get("notes") || undefined, debitAccountId: formData.get("debitAccountId"),
    creditAccountId: formData.get("creditAccountId"),
  });
  if (!parsed.success) throw new Error(parsed.error.issues[0]?.message ?? "Invalid payment data.");
  const organization = await resolveOrganization(slug);
  const amountCents = decimalToCents(parsed.data.amount);

  try {
    await withRLS(async (tx) => {
      const [invoice] = await tx.select({
        id: financeInvoices.id, status: financeInvoices.status, totalAmount: financeInvoices.totalAmount,
        currencyCode: financeInvoices.currencyCode, invoiceNumber: financeInvoices.invoiceNumber,
      }).from(financeInvoices).where(and(
        eq(financeInvoices.id, parsed.data.invoiceId), eq(financeInvoices.organizationId, organization.id),
      )).for("update").limit(1);
      if (!invoice || !["sent", "partially_paid", "overdue"].includes(invoice.status)) {
        throw new Error("Only sent or outstanding invoices can receive payments.");
      }
      const [invoiceJournal] = await tx.select({ receivableAccountId: financeTransactions.debitAccountId })
        .from(financeTransactions).where(and(
          eq(financeTransactions.organizationId, organization.id),
          eq(financeTransactions.referenceType, "invoice"), eq(financeTransactions.referenceId, invoice.id),
        )).limit(1);
      if (!invoiceJournal || invoiceJournal.receivableAccountId !== parsed.data.creditAccountId) {
        throw new Error("Select the same accounts receivable account used when the invoice was issued.");
      }
      const [paid] = await tx.select({ amount: sql<string>`coalesce(sum(${financePayments.amount}), 0)::text` })
        .from(financePayments).where(and(eq(financePayments.invoiceId, invoice.id), eq(financePayments.organizationId, organization.id)));
      const outstanding = decimalToCents(invoice.totalAmount) - decimalToCents(paid?.amount ?? "0");
      if (amountCents > outstanding) throw new Error("Payment exceeds the outstanding invoice balance.");

      const [debitAccount] = await tx.select({ id: financeAccounts.id }).from(financeAccounts).where(and(
        eq(financeAccounts.id, parsed.data.debitAccountId), eq(financeAccounts.organizationId, organization.id),
        eq(financeAccounts.accountType, "asset"), eq(financeAccounts.isActive, true),
      )).limit(1);
      const [creditAccount] = await tx.select({ id: financeAccounts.id }).from(financeAccounts).where(and(
        eq(financeAccounts.id, parsed.data.creditAccountId), eq(financeAccounts.organizationId, organization.id),
        eq(financeAccounts.accountType, "asset"), eq(financeAccounts.isActive, true),
      )).limit(1);
      if (!debitAccount || !creditAccount || debitAccount.id === creditAccount.id) {
        throw new Error("Choose two different active asset accounts for cash/bank and accounts receivable.");
      }

      const [period] = await tx.select({ id: financialPeriods.id }).from(financialPeriods).where(and(
        eq(financialPeriods.organizationId, organization.id), eq(financialPeriods.status, "open"),
        sql`${financialPeriods.startDate} <= ${parsed.data.paymentDate} AND ${financialPeriods.endDate} >= ${parsed.data.paymentDate}`,
      )).limit(1);
      if (!period) throw new Error("Create or open a financial period that includes the payment date before recording payment.");

      const [payment] = await tx.insert(financePayments).values({
        organizationId: organization.id, invoiceId: invoice.id, paymentNumber: parsed.data.paymentNumber,
        paymentDate: parsed.data.paymentDate, amount: centsToDecimal(amountCents), currencyCode: invoice.currencyCode,
        paymentMethod: parsed.data.paymentMethod, referenceNumber: parsed.data.referenceNumber || null,
        notes: parsed.data.notes || null,
      }).returning({ id: financePayments.id });

      await tx.insert(financeTransactions).values({
        organizationId: organization.id,
        transactionNumber: `PAY-${parsed.data.paymentNumber}`.slice(0, 100),
        transactionDate: parsed.data.paymentDate, periodId: period.id,
        debitAccountId: debitAccount.id, creditAccountId: creditAccount.id,
        amount: centsToDecimal(amountCents), currencyCode: invoice.currencyCode,
        description: `Receipt for invoice ${invoice.invoiceNumber}`,
        referenceType: "payment", referenceId: payment.id,
      });

      const newOutstanding = outstanding - amountCents;
      await tx.update(financeInvoices).set({
        status: newOutstanding === BigInt(0) ? "paid" : "partially_paid", updatedAt: new Date(),
      }).where(and(eq(financeInvoices.id, invoice.id), eq(financeInvoices.organizationId, organization.id)));
    });
  } catch (error) {
    console.error("Create finance payment error:", error);
    if (error instanceof Error && /Only sent|Payment exceeds|Choose two|Select a valid active|Select the same|financial period/.test(error.message)) throw error;
    if (typeof error === "object" && error !== null && "code" in error && error.code === "23505") throw new Error("Payment number or journal transaction number already exists.");
    throw new Error("Failed to record payment. Check the data and database permissions.");
  }
  revalidatePath("/dashboard/finance");
  revalidatePath("/dashboard/finance/invoices");
  revalidatePath("/dashboard/finance/journal");
  revalidatePath("/dashboard/finance/reports");
  revalidatePath("/dashboard/finance/payments");
  redirect(`/dashboard/finance/payments?organization=${encodeURIComponent(slug)}`);
}

const journalSchema = z.object({
  transactionNumber: z.string().trim().min(2).max(100), transactionDate: z.string().date(),
  periodId: z.string().uuid(), debitAccountId: z.string().uuid(), creditAccountId: z.string().uuid(),
  amount: z.string().trim().regex(/^\d+(\.\d{1,2})?$/).refine((value) => Number(value) > 0),
  currencyCode: z.string().trim().length(3).transform((value) => value.toUpperCase()),
  description: z.string().trim().min(3).max(2000),
});

export async function createFinanceJournalAction(formData: FormData) {
  const slug = String(formData.get("organization") ?? "");
  const parsed = journalSchema.safeParse({
    transactionNumber: formData.get("transactionNumber"), transactionDate: formData.get("transactionDate"),
    periodId: formData.get("periodId"), debitAccountId: formData.get("debitAccountId"),
    creditAccountId: formData.get("creditAccountId"), amount: formData.get("amount"),
    currencyCode: formData.get("currencyCode") ?? "IDR", description: formData.get("description"),
  });
  if (!parsed.success) throw new Error(parsed.error.issues[0]?.message ?? "Invalid journal entry.");
  if (parsed.data.debitAccountId === parsed.data.creditAccountId) throw new Error("Debit and credit accounts must be different.");
  const organization = await resolveOrganization(slug);
  await requireOrganizationRole(organization.id, ["owner"]);
  await withRLS(async (tx) => {
    const [period] = await tx.select({ id: financialPeriods.id }).from(financialPeriods).where(and(
      eq(financialPeriods.id, parsed.data.periodId), eq(financialPeriods.organizationId, organization.id),
      eq(financialPeriods.status, "open"),
      sql`${financialPeriods.startDate} <= ${parsed.data.transactionDate} AND ${financialPeriods.endDate} >= ${parsed.data.transactionDate}`,
    )).limit(1);
    const accountIds = [parsed.data.debitAccountId, parsed.data.creditAccountId];
    const accounts = await tx.select({ id: financeAccounts.id }).from(financeAccounts).where(and(
      eq(financeAccounts.organizationId, organization.id), eq(financeAccounts.isActive, true),
      sql`${financeAccounts.id} IN (${sql.join(accountIds.map((id) => sql`${id}::uuid`), sql`, `)})`,
    ));
    if (!period) throw new Error("Select an open financial period that includes the journal date.");
    if (accounts.length !== 2) throw new Error("Select two active accounts from this organization.");
    await tx.insert(financeTransactions).values({
      organizationId: organization.id, transactionNumber: parsed.data.transactionNumber,
      transactionDate: parsed.data.transactionDate, periodId: period.id,
      debitAccountId: parsed.data.debitAccountId, creditAccountId: parsed.data.creditAccountId,
      amount: parsed.data.amount, currencyCode: parsed.data.currencyCode, description: parsed.data.description,
      referenceType: "manual",
    });
  });
  revalidatePath("/dashboard/finance");
  revalidatePath("/dashboard/finance/journal");
  revalidatePath("/dashboard/finance/reports");
  redirect(`/dashboard/finance/journal?organization=${encodeURIComponent(slug)}`);
}

const invoiceLineSchema = z.object({
  description: z.string().trim().min(2).max(255),
  quantity: z.string().trim().regex(/^\d+(\.\d{1,2})?$/).refine((value) => Number(value) > 0, "Quantity must be greater than zero."),
  unitPrice: z.string().trim().regex(/^\d+(\.\d{1,2})?$/),
});

const invoiceSchema = z.object({
  invoiceNumber: z.string().trim().min(2).max(100),
  customerName: z.string().trim().min(2).max(255),
  customerEmail: z.union([z.string().trim().email().max(255), z.literal("")]).optional(),
  invoiceDate: z.string().date(),
  dueDate: z.union([z.string().date(), z.literal("")]).optional(),
  currencyCode: z.string().trim().length(3).transform((value) => value.toUpperCase()),
  taxRate: z.string().trim().regex(/^\d{1,3}(\.\d{1,2})?$/).refine((value) => Number(value) <= 100, "Tax rate cannot exceed 100%."),
  notes: z.string().trim().max(2000).optional(),
  items: z.array(invoiceLineSchema).min(1).max(20),
}).refine((value) => !value.dueDate || value.dueDate >= value.invoiceDate, {
  message: "Due date must be on or after invoice date.", path: ["dueDate"],
});

function decimalToCents(value: string) {
  const [whole, fraction = ""] = value.split(".");
  return BigInt(whole) * BigInt(100) + BigInt(fraction.padEnd(2, "0"));
}

function centsToDecimal(value: bigint) {
  return `${value / BigInt(100)}.${(value % BigInt(100)).toString().padStart(2, "0")}`;
}

export async function createFinanceInvoiceAction(formData: FormData) {
  const slug = String(formData.get("organization") ?? "");
  const descriptions = formData.getAll("itemDescription").map(String);
  const quantities = formData.getAll("itemQuantity").map(String);
  const unitPrices = formData.getAll("itemUnitPrice").map(String);
  if (descriptions.length !== quantities.length || descriptions.length !== unitPrices.length) {
    throw new Error("Invoice line items are incomplete.");
  }
  const items = descriptions.map((description, index) => ({
    description,
    quantity: quantities[index],
    unitPrice: unitPrices[index],
  })).filter((item) => item.description.trim() || item.quantity.trim() || item.unitPrice.trim());

  const parsed = invoiceSchema.safeParse({
    invoiceNumber: formData.get("invoiceNumber"),
    customerName: formData.get("customerName"),
    customerEmail: formData.get("customerEmail") ?? "",
    invoiceDate: formData.get("invoiceDate"),
    dueDate: formData.get("dueDate") ?? "",
    currencyCode: formData.get("currencyCode") ?? "IDR",
    taxRate: formData.get("taxRate") ?? "0",
    notes: formData.get("notes") || undefined,
    items,
  });
  if (!parsed.success) throw new Error(parsed.error.issues[0]?.message ?? "Invalid invoice data.");

  const organization = await resolveOrganization(slug);
  const lineValues = parsed.data.items.map((item) => {
    const quantityHundredths = decimalToCents(item.quantity);
    const unitPriceCents = decimalToCents(item.unitPrice);
    const lineTotalCents = (quantityHundredths * unitPriceCents + BigInt(50)) / BigInt(100);
    return { ...item, lineTotalCents };
  });
  const subtotalCents = lineValues.reduce((sum, item) => sum + item.lineTotalCents, BigInt(0));
  const taxRateHundredths = decimalToCents(parsed.data.taxRate);
  const taxCents = (subtotalCents * taxRateHundredths + BigInt(5000)) / BigInt(10000);
  const totalCents = subtotalCents + taxCents;
  if (totalCents <= BigInt(0)) throw new Error("Invoice total must be greater than zero.");
  const maxCents = BigInt("99999999999999");
  if (totalCents > maxCents || lineValues.some((item) => item.lineTotalCents > maxCents)) {
    throw new Error("Invoice amount exceeds the supported limit.");
  }

  try {
    await withRLS(async (tx) => {
      const [invoice] = await tx.insert(financeInvoices).values({
        organizationId: organization.id,
        invoiceNumber: parsed.data.invoiceNumber,
        customerName: parsed.data.customerName,
        customerEmail: parsed.data.customerEmail || null,
        invoiceDate: parsed.data.invoiceDate,
        dueDate: parsed.data.dueDate || null,
        subtotal: centsToDecimal(subtotalCents),
        taxAmount: centsToDecimal(taxCents),
        totalAmount: centsToDecimal(totalCents),
        currencyCode: parsed.data.currencyCode,
        status: "draft",
        notes: parsed.data.notes || null,
      }).returning({ id: financeInvoices.id });

      await tx.insert(financeInvoiceItems).values(lineValues.map((item) => ({
        organizationId: organization.id,
        invoiceId: invoice.id,
        description: item.description,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
        lineTotal: centsToDecimal(item.lineTotalCents),
      })));
    });
  } catch (error) {
    console.error("Create finance invoice error:", error);
    if (typeof error === "object" && error !== null && "code" in error && error.code === "23505") {
      throw new Error("Invoice number already exists in this organization.");
    }
    throw new Error("Failed to create invoice. Check the submitted data and database permissions.");
  }

  revalidatePath("/dashboard/finance");
  revalidatePath("/dashboard/finance/invoices");
  revalidatePath("/dashboard/finance/journal");
  revalidatePath("/dashboard/finance/reports");
  redirect(`/dashboard/finance/invoices?organization=${encodeURIComponent(slug)}`);
}

export async function updateFinanceInvoiceStatusAction(formData: FormData) {
  const slug = String(formData.get("organization") ?? "");
  const invoiceId = String(formData.get("invoiceId") ?? "");
  const nextStatus = String(formData.get("status") ?? "");
  const receivableAccountId = String(formData.get("receivableAccountId") ?? "");
  const revenueAccountId = String(formData.get("revenueAccountId") ?? "");
  if (!z.string().uuid().safeParse(invoiceId).success) throw new Error("Invalid invoice.");
  if (!( ["sent", "cancelled"] as const).includes(nextStatus as "sent" | "cancelled")) throw new Error("Invalid invoice status.");
  const organization = await resolveOrganization(slug);

  await withRLS(async (tx) => {
    const [invoice] = await tx.select({ id: financeInvoices.id, status: financeInvoices.status, invoiceNumber: financeInvoices.invoiceNumber, invoiceDate: financeInvoices.invoiceDate, totalAmount: financeInvoices.totalAmount, currencyCode: financeInvoices.currencyCode }).from(financeInvoices).where(and(
      eq(financeInvoices.id, invoiceId),
      eq(financeInvoices.organizationId, organization.id),
    )).limit(1);
    if (!invoice) throw new Error("Invoice not found.");
    const allowed: Record<string, string[]> = { draft: ["sent", "cancelled"] };
    if (!allowed[invoice.status]?.includes(nextStatus)) throw new Error("This invoice status transition is not allowed.");
    if (nextStatus === "sent") {
      if (!z.string().uuid().safeParse(receivableAccountId).success || !z.string().uuid().safeParse(revenueAccountId).success || receivableAccountId === revenueAccountId) throw new Error("Select different receivable and revenue accounts.");
      const [period] = await tx.select({ id: financialPeriods.id }).from(financialPeriods).where(and(
        eq(financialPeriods.organizationId, organization.id), eq(financialPeriods.status, "open"),
        sql`${financialPeriods.startDate} <= ${invoice.invoiceDate} AND ${financialPeriods.endDate} >= ${invoice.invoiceDate}`,
      )).limit(1);
      const [receivable] = await tx.select({ id: financeAccounts.id }).from(financeAccounts).where(and(
        eq(financeAccounts.id, receivableAccountId), eq(financeAccounts.organizationId, organization.id),
        eq(financeAccounts.accountType, "asset"), eq(financeAccounts.isActive, true),
      )).limit(1);
      const [revenue] = await tx.select({ id: financeAccounts.id }).from(financeAccounts).where(and(
        eq(financeAccounts.id, revenueAccountId), eq(financeAccounts.organizationId, organization.id),
        eq(financeAccounts.accountType, "revenue"), eq(financeAccounts.isActive, true),
      )).limit(1);
      if (!period) throw new Error("An open financial period covering the invoice date is required.");
      if (!receivable || !revenue) throw new Error("Select a valid active receivable asset account and revenue account.");
      await tx.insert(financeTransactions).values({
        organizationId: organization.id, transactionNumber: `INV-${invoice.invoiceNumber}`.slice(0, 100),
        transactionDate: invoice.invoiceDate, periodId: period.id, debitAccountId: receivable.id,
        creditAccountId: revenue.id, amount: invoice.totalAmount, currencyCode: invoice.currencyCode,
        description: `Invoice issued to customer: ${invoice.invoiceNumber}`,
        referenceType: "invoice", referenceId: invoice.id,
      });
    }
    await tx.update(financeInvoices).set({ status: nextStatus, updatedAt: new Date() }).where(and(
      eq(financeInvoices.id, invoiceId),
      eq(financeInvoices.organizationId, organization.id),
    ));
  });

  revalidatePath("/dashboard/finance");
  revalidatePath("/dashboard/finance/invoices");
  redirect(`/dashboard/finance/invoices?organization=${encodeURIComponent(slug)}`);
}

const accountSchema = z.object({
  accountCode: z.string().trim().min(1).max(30),
  accountName: z.string().trim().min(2).max(150),
  accountType: z.enum(["asset", "liability", "equity", "revenue", "expense"]),
  description: z.string().trim().max(2000).optional(),
});

export async function createFinanceAccountAction(formData: FormData) {
  const slug = String(formData.get("organization") ?? "");
  const parsed = accountSchema.safeParse({
    accountCode: formData.get("accountCode"),
    accountName: formData.get("accountName"),
    accountType: formData.get("accountType"),
    description: formData.get("description") || undefined,
  });
  if (!parsed.success) throw new Error(parsed.error.issues[0]?.message ?? "Invalid account data.");
  const organization = await resolveOrganization(slug);
  await requireOrganizationRole(organization.id, ["owner"]);
  try {
    await withRLS(async (tx) => tx.insert(financeAccounts).values({
      organizationId: organization.id,
      accountCode: parsed.data.accountCode,
      accountName: parsed.data.accountName,
      accountType: parsed.data.accountType,
      description: parsed.data.description || null,
    }));
  } catch (error) {
    console.error("Create finance account error:", error);
    if (typeof error === "object" && error !== null && "code" in error && error.code === "23505") {
      throw new Error("Account code already exists in this organization.");
    }
    throw new Error("Failed to create account. Check database permissions and try again.");
  }
  revalidatePath("/dashboard/finance");
  redirect(`/dashboard/finance/accounts?organization=${encodeURIComponent(slug)}`);
}

const periodSchema = z.object({
  periodName: z.string().trim().min(2).max(100),
  startDate: z.string().date(),
  endDate: z.string().date(),
}).refine((value) => value.endDate >= value.startDate, { message: "End date must be on or after start date.", path: ["endDate"] });

export async function createFinancialPeriodAction(formData: FormData) {
  const slug = String(formData.get("organization") ?? "");
  const parsed = periodSchema.safeParse({
    periodName: formData.get("periodName"),
    startDate: formData.get("startDate"),
    endDate: formData.get("endDate"),
  });
  if (!parsed.success) throw new Error(parsed.error.issues[0]?.message ?? "Invalid period data.");
  const organization = await resolveOrganization(slug);
  await requireOrganizationRole(organization.id, ["owner"]);
  try {
    await withRLS(async (tx) => {
      const [overlap] = await tx.select({ id: financialPeriods.id }).from(financialPeriods).where(and(
        eq(financialPeriods.organizationId, organization.id),
        sql`${financialPeriods.startDate} <= ${parsed.data.endDate} AND ${financialPeriods.endDate} >= ${parsed.data.startDate}`,
      )).limit(1);
      if (overlap) throw new Error("Financial periods cannot overlap.");
      await tx.insert(financialPeriods).values({
        organizationId: organization.id,
        periodName: parsed.data.periodName,
        startDate: parsed.data.startDate,
        endDate: parsed.data.endDate,
      });
    });
  } catch (error) {
    console.error("Create financial period error:", error);
    if (error instanceof Error && error.message === "Financial periods cannot overlap.") throw error;
    if (typeof error === "object" && error !== null && "code" in error && error.code === "23505") {
      throw new Error("Period name already exists in this organization.");
    }
    throw new Error("Failed to create financial period. Check database permissions and try again.");
  }
  revalidatePath("/dashboard/finance");
  redirect(`/dashboard/finance/periods?organization=${encodeURIComponent(slug)}`);
}

const expenseSchema = z.object({
  expenseNumber: z.string().trim().min(2).max(100),
  expenseDate: z.string().date(),
  accountId: z.string().uuid(),
  supplierId: z.union([z.string().uuid(), z.literal("")]).optional(),
  description: z.string().trim().min(3).max(2000),
  amount: z.string().trim().regex(/^\d+(\.\d{1,2})?$/).refine((value) => Number(value) > 0, "Amount must be greater than zero."),
  currencyCode: z.string().trim().length(3).transform((value) => value.toUpperCase()),
  paymentMethod: z.string().trim().max(50).optional(),
  notes: z.string().trim().max(2000).optional(),
});

export async function createFinanceExpenseAction(formData: FormData) {
  const slug = String(formData.get("organization") ?? "");
  const parsed = expenseSchema.safeParse({
    expenseNumber: formData.get("expenseNumber"),
    expenseDate: formData.get("expenseDate"),
    accountId: formData.get("accountId"),
    supplierId: formData.get("supplierId") ?? "",
    description: formData.get("description"),
    amount: formData.get("amount"),
    currencyCode: formData.get("currencyCode") ?? "IDR",
    paymentMethod: formData.get("paymentMethod") || undefined,
    notes: formData.get("notes") || undefined,
  });
  if (!parsed.success) throw new Error(parsed.error.issues[0]?.message ?? "Invalid expense data.");
  const organization = await resolveOrganization(slug);

  try {
    await withRLS(async (tx) => {
      const [account] = await tx.select({ id: financeAccounts.id }).from(financeAccounts).where(and(
        eq(financeAccounts.id, parsed.data.accountId),
        eq(financeAccounts.organizationId, organization.id),
        eq(financeAccounts.accountType, "expense"),
        eq(financeAccounts.isActive, true),
      )).limit(1);
      if (!account) throw new Error("Select an active expense account from this organization.");

      await tx.insert(financeExpenses).values({
        organizationId: organization.id,
        expenseNumber: parsed.data.expenseNumber,
        expenseDate: parsed.data.expenseDate,
        accountId: parsed.data.accountId,
        supplierId: parsed.data.supplierId || null,
        description: parsed.data.description,
        amount: parsed.data.amount,
        currencyCode: parsed.data.currencyCode,
        paymentMethod: parsed.data.paymentMethod || null,
        notes: parsed.data.notes || null,
      });
    });
  } catch (error) {
    console.error("Create finance expense error:", error);
    if (typeof error === "object" && error !== null && "code" in error && error.code === "23505") {
      throw new Error("Expense number already exists in this organization.");
    }
    if (error instanceof Error && error.message.startsWith("Select an active expense account")) throw error;
    throw new Error("Failed to create expense. Check the selected supplier and database permissions.");
  }

  revalidatePath("/dashboard/finance");
  revalidatePath("/dashboard/finance/expenses");
  revalidatePath("/dashboard/finance/journal");
  revalidatePath("/dashboard/finance/reports");
  redirect(`/dashboard/finance/expenses?organization=${encodeURIComponent(slug)}`);
}

export async function updateFinanceExpenseStatusAction(formData: FormData) {
  const slug = String(formData.get("organization") ?? "");
  const expenseId = String(formData.get("expenseId") ?? "");
  const nextStatus = String(formData.get("status") ?? "");
  const paymentAccountId = String(formData.get("paymentAccountId") ?? "");
  if (!z.string().uuid().safeParse(expenseId).success) throw new Error("Invalid expense.");
  if (!(["submitted", "approved", "rejected", "paid", "cancelled"] as const).includes(nextStatus as "submitted" | "approved" | "rejected" | "paid" | "cancelled")) throw new Error("Invalid expense status.");
  const organization = await resolveOrganization(slug);

  await withRLS(async (tx) => {
    const paymentMethod = String(formData.get("paymentMethod") ?? "");
    const [expense] = await tx.select({ id: financeExpenses.id, status: financeExpenses.status, expenseNumber: financeExpenses.expenseNumber, expenseDate: financeExpenses.expenseDate, amount: financeExpenses.amount, currencyCode: financeExpenses.currencyCode, description: financeExpenses.description, accountId: financeExpenses.accountId }).from(financeExpenses).where(and(
      eq(financeExpenses.id, expenseId),
      eq(financeExpenses.organizationId, organization.id),
    )).limit(1);
    if (!expense) throw new Error("Expense not found.");

    const allowed: Record<string, string[]> = {
      draft: ["submitted", "cancelled"],
      submitted: ["approved", "rejected", "cancelled"],
      approved: ["paid", "cancelled"],
      rejected: ["draft", "cancelled"],
    };
    if (!allowed[expense.status]?.includes(nextStatus)) throw new Error("This expense status transition is not allowed.");
    if (nextStatus === "paid" && !["cash", "bank_transfer", "credit_card", "other"].includes(paymentMethod)) {
      throw new Error("Select a valid payment method before marking this expense as paid.");
    }

    if (nextStatus === "paid") {
      if (!z.string().uuid().safeParse(paymentAccountId).success) throw new Error("Select a cash or bank account for this expense payment.");
      const [period] = await tx.select({ id: financialPeriods.id }).from(financialPeriods).where(and(
        eq(financialPeriods.organizationId, organization.id), eq(financialPeriods.status, "open"),
        sql`${financialPeriods.startDate} <= ${expense.expenseDate} AND ${financialPeriods.endDate} >= ${expense.expenseDate}`,
      )).limit(1);
      const [cashAccount] = await tx.select({ id: financeAccounts.id }).from(financeAccounts).where(and(
        eq(financeAccounts.id, paymentAccountId), eq(financeAccounts.organizationId, organization.id),
        eq(financeAccounts.accountType, "asset"), eq(financeAccounts.isActive, true),
      )).limit(1);
      if (!period) throw new Error("An open financial period covering the expense date is required.");
      if (!cashAccount || cashAccount.id === expense.accountId) throw new Error("Select a valid asset account different from the expense account.");
      await tx.insert(financeTransactions).values({
        organizationId: organization.id, transactionNumber: `EXP-${expense.expenseNumber}`.slice(0, 100),
        transactionDate: expense.expenseDate, periodId: period.id, debitAccountId: expense.accountId,
        creditAccountId: cashAccount.id, amount: expense.amount, currencyCode: expense.currencyCode,
        description: `Expense paid: ${expense.description}`, referenceType: "expense", referenceId: expense.id,
      });
    }

    await tx.update(financeExpenses).set({ status: nextStatus, ...(nextStatus === "paid" ? { paymentMethod } : {}), updatedAt: new Date() }).where(and(
      eq(financeExpenses.id, expenseId),
      eq(financeExpenses.organizationId, organization.id),
    ));
  });

  revalidatePath("/dashboard/finance");
  revalidatePath("/dashboard/finance/expenses");
  revalidatePath("/dashboard/finance/journal");
  revalidatePath("/dashboard/finance/reports");
  redirect(`/dashboard/finance/expenses?organization=${encodeURIComponent(slug)}`);
}

export async function closeFinancialPeriodAction(formData: FormData) {
  const slug = String(formData.get("organization") ?? "");
  const periodId = String(formData.get("periodId") ?? "");
  if (!periodId) throw new Error("Period ID is required.");
  const organization = await resolveOrganization(slug);
  await requireOrganizationRole(organization.id, ["owner"]);
  await withRLS(async (tx) => {
    const [period] = await tx.select({ id: financialPeriods.id }).from(financialPeriods)
      .where(and(eq(financialPeriods.id, periodId), eq(financialPeriods.organizationId, organization.id), eq(financialPeriods.status, "open"))).limit(1);
    if (!period) throw new Error("Open financial period not found.");
    await tx.update(financialPeriods).set({ status: "closed", updatedAt: new Date() })
      .where(and(eq(financialPeriods.id, periodId), eq(financialPeriods.organizationId, organization.id)));
  });
  revalidatePath("/dashboard/finance");
  redirect(`/dashboard/finance/periods?organization=${encodeURIComponent(slug)}`);
}