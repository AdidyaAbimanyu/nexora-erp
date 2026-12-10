"use server";

import "server-only";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { withRLS } from "@/lib/db/with-rls";
import { financeAccounts, financialPeriods } from "@/lib/db/schema";
import { getActiveOrganization } from "@/lib/db/queries/organizations";

async function resolveOrganization(slug: string) {
  if (!slug) throw new Error("Organization is required.");
  const organization = await getActiveOrganization(slug);
  if (!organization) throw new Error("Organization not found or access denied.");
  return organization;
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
  try {
    await withRLS(async (tx) => tx.insert(financialPeriods).values({
      organizationId: organization.id,
      periodName: parsed.data.periodName,
      startDate: parsed.data.startDate,
      endDate: parsed.data.endDate,
    }));
  } catch (error) {
    console.error("Create financial period error:", error);
    if (typeof error === "object" && error !== null && "code" in error && error.code === "23505") {
      throw new Error("Period name already exists in this organization.");
    }
    throw new Error("Failed to create financial period. Check database permissions and try again.");
  }
  revalidatePath("/dashboard/finance");
  redirect(`/dashboard/finance/periods?organization=${encodeURIComponent(slug)}`);
}

export async function closeFinancialPeriodAction(formData: FormData) {
  const slug = String(formData.get("organization") ?? "");
  const periodId = String(formData.get("periodId") ?? "");
  if (!periodId) throw new Error("Period ID is required.");
  const organization = await resolveOrganization(slug);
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