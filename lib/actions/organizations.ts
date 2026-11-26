
"use server";

import "server-only";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { withRLS } from "@/lib/db/with-rls";
import {
  organizations,
  roles,
  memberships,
} from "@/lib/db/schema";
import { requireAuth } from "@/lib/supabase/auth";

const createOrganizationSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Organization name must contain at least 2 characters.")
    .max(255, "Organization name must not exceed 255 characters."),
});

function generateSlug(name: string) {
  const baseSlug = name
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 70)
    .replace(/-+$/g, "");

  const suffix = randomUUID().replace(/-/g, "").slice(0, 12);

  return `${baseSlug || "organization"}-${suffix}`;
}

export async function createOrganizationAction(
  _previousState: {
    success: boolean;
    error: string;
    organizationId: string;
  },
  formData: FormData
) {
  const parsed = createOrganizationSchema.safeParse({
    name: formData.get("name"),
  });

  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid organization name.",
      organizationId: "",
    };
  }

  const organizationId = randomUUID();

  try {
    const user = await requireAuth();

    const ownerRoleId = randomUUID();
    const membershipId = randomUUID();

    const organizationName = parsed.data.name;

    await withRLS(async (tx) => {
      // 1. Create organization
      await tx.insert(organizations).values({
        id: organizationId,
        name: organizationName,
        slug: generateSlug(organizationName),
        status: "active",
        createdBy: user.id,
      });

      // 2. Create Owner role
      await tx.insert(roles).values({
        id: ownerRoleId,
        organizationId,
        name: "Owner",
        description: "Organization owner with full access.",
      });

      // 3. Create initial Owner membership
      await tx.insert(memberships).values({
        id: membershipId,
        organizationId,
        userId: user.id,
        roleId: ownerRoleId,
        status: "active",
      });
    });

    revalidatePath("/dashboard");
  } catch (error) {
    console.error("Create organization error:", error);

    return {
      success: false,
      error: "Failed to create organization. Please try again.",
      organizationId: "",
    };
  }

  // Redirect after successful transaction
  redirect(`/dashboard?organization=${organizationId}`);
}
