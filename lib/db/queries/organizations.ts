import "server-only";

import { and, eq } from "drizzle-orm";
import { cache } from "react";

import { withRLS } from "@/lib/db/with-rls";
import {
  memberships,
  organizations,
} from "@/lib/db/schema";

export const getUserOrganizations = cache(async function getUserOrganizations() {
  return withRLS(async (tx) => {
    return tx
      .select({
        id: organizations.id,
        name: organizations.name,
        slug: organizations.slug,
      })
      .from(memberships)
      .innerJoin(
        organizations,
        eq(memberships.organizationId, organizations.id)
      )
      .where(
        and(
          eq(memberships.status, "active"),
          eq(organizations.status, "active")
        )
      )
      .orderBy(organizations.name);
  });
});

export const getActiveOrganization = cache(async function getActiveOrganization(slug: string) {
  if (!slug) return null;

  return withRLS(async (tx) => {
    const [organization] = await tx
      .select({
        id: organizations.id,
        name: organizations.name,
        slug: organizations.slug,
      })
      .from(memberships)
      .innerJoin(
        organizations,
        eq(memberships.organizationId, organizations.id)
      )
      .where(
        and(
          eq(organizations.slug, slug),
          eq(memberships.status, "active"),
          eq(organizations.status, "active")
        )
      )
      .limit(1);

    return organization ?? null;
  });
});
