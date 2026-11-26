import "server-only";

import { and, eq } from "drizzle-orm";

import { withRLS } from "@/lib/db/with-rls";
import {
  memberships,
  organizations,
} from "@/lib/db/schema";

export async function getUserOrganizations() {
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
}