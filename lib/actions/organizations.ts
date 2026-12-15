
"use server";

import "server-only";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { and, count, eq } from "drizzle-orm";
import { getActiveOrganization } from "@/lib/db/queries/organizations";
import { requireOrganizationRole } from "@/lib/auth/authorization";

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
  const organizationSlug = generateSlug(parsed.data.name);

  try {
    const user = await requireAuth();

    const ownerRoleId = randomUUID();
    const membershipId = randomUUID();

    const organizationName = parsed.data.name;
    const defaultRoles = [
      { id: ownerRoleId, name: "Owner", description: "Organization owner with full access." },
      { id: randomUUID(), name: "Manager", description: "Manages operational modules and projects." },
      { id: randomUUID(), name: "Member", description: "Reads operational data and updates assigned project work." },
      { id: randomUUID(), name: "Viewer", description: "Read-only access to organization data." },
    ];

    await withRLS(async (tx) => {
      // 1. Create organization
      await tx.insert(organizations).values({
        id: organizationId,
        name: organizationName,
        slug: organizationSlug,
        status: "active",
        createdBy: user.id,
      });

      // 2. Create the standard organization roles
      await tx.insert(roles).values(
        defaultRoles.map((role) => ({ ...role, organizationId }))
      );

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
  redirect(`/dashboard?organization=${organizationSlug}`);
}

export async function updateOrganizationMemberRoleAction(formData: FormData) {
  const slug = String(formData.get("organization") ?? "");
  const membershipId = String(formData.get("membershipId") ?? "");
  const roleName = String(formData.get("role") ?? "");

  if (!z.string().uuid().safeParse(membershipId).success || !["Owner", "Manager", "Member", "Viewer"].includes(roleName)) {
    throw new Error("Select a valid organization member and role.");
  }

  const organization = await getActiveOrganization(slug);
  if (!organization) throw new Error("Organization not found or access denied.");
  const access = await requireOrganizationRole(organization.id, ["owner"]);

  await withRLS(async (tx) => {
    const [target] = await tx
      .select({ id: memberships.id, userId: memberships.userId, roleId: memberships.roleId })
      .from(memberships)
      .where(and(
        eq(memberships.id, membershipId),
        eq(memberships.organizationId, organization.id),
        eq(memberships.status, "active"),
      ))
      .limit(1);
    if (!target) throw new Error("Active organization membership not found.");

    if (target.userId === access.userId && roleName !== "Owner") {
      throw new Error("You cannot remove your own Owner access.");
    }

    const [newRole] = await tx
      .select({ id: roles.id })
      .from(roles)
      .where(and(
        eq(roles.organizationId, organization.id),
        eq(roles.name, roleName),
      ))
      .limit(1);
    if (!newRole) throw new Error("The selected organization role is unavailable.");

    if (target.roleId !== newRole.id) {
      const [currentRole] = await tx
        .select({ name: roles.name })
        .from(roles)
        .where(eq(roles.id, target.roleId))
        .limit(1);

      if (currentRole?.name.toLowerCase() === "owner" && roleName !== "Owner") {
        const [ownerCount] = await tx
          .select({ total: count() })
          .from(memberships)
          .innerJoin(roles, and(
            eq(memberships.roleId, roles.id),
            eq(memberships.organizationId, roles.organizationId),
          ))
          .where(and(
            eq(memberships.organizationId, organization.id),
            eq(memberships.status, "active"),
            eq(roles.name, "Owner"),
          ));
        if (Number(ownerCount?.total ?? 0) <= 1) {
          throw new Error("An organization must retain at least one active Owner.");
        }
      }

      await tx.update(memberships)
        .set({ roleId: newRole.id, updatedAt: new Date() })
        .where(and(
          eq(memberships.id, membershipId),
          eq(memberships.organizationId, organization.id),
        ));
    }
  });

  revalidatePath("/dashboard/organization/members");
  revalidatePath("/dashboard");
  redirect(`/dashboard/organization/members?organization=${encodeURIComponent(slug)}`);
}
