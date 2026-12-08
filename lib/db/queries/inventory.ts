import "server-only";

import {
  and,
  asc,
  count,
  eq,
  ilike,
  or,
} from "drizzle-orm";

import { withRLS } from "@/lib/db/with-rls";
import { items } from "@/lib/db/schema";

export type InventoryFilters = {
  search?: string;
  status?: string;
  category?: string;
  page?: number;
  pageSize?: number;
};

const validStatuses = ["active", "inactive"];

function buildItemConditions(
  organizationId: string,
  filters: InventoryFilters = {}
) {
  const conditions = [
    eq(items.organizationId, organizationId),
  ];

  const search = filters.search?.trim();

  if (search) {
    const searchCondition = or(
      ilike(items.name, `%${search}%`),
      ilike(items.sku, `%${search}%`),
      ilike(items.category, `%${search}%`)
    );

    if (searchCondition) {
      conditions.push(searchCondition);
    }
  }

  if (filters.status && validStatuses.includes(filters.status)) {
    conditions.push(
      eq(
        items.status,
        filters.status as typeof items.$inferSelect.status
      )
    );
  }

  if (filters.category?.trim()) {
    conditions.push(eq(items.category, filters.category.trim()));
  }

  return and(...conditions);
}

export async function getInventory(
  organizationId: string,
  filters: InventoryFilters = {}
) {
  if (!organizationId) {
    return {
      items: [],
      total: 0,
      page: 1,
      pageSize: 10,
      totalPages: 0,
    };
  }

  const pageSize = Math.min(
    Math.max(filters.pageSize ?? 10, 1),
    100
  );

  const page = Math.max(
    Math.floor(filters.page ?? 1),
    1
  );

  const offset = (page - 1) * pageSize;

  return withRLS(async (tx) => {
    const conditions = buildItemConditions(
      organizationId,
      filters
    );

    const [itemRows, countResult] = await Promise.all([
      tx
        .select({
          id: items.id,
          sku: items.sku,
          name: items.name,
          category: items.category,
          quantity: items.quantity,
          unit: items.unit,
          status: items.status,
          createdAt: items.createdAt,
        })
        .from(items)
        .where(conditions)
        .orderBy(asc(items.name))
        .limit(pageSize)
        .offset(offset),

      tx
        .select({
          total: count(),
        })
        .from(items)
        .where(conditions),
    ]);

    const total = Number(countResult[0]?.total ?? 0);

    return {
      items: itemRows,
      total,
      page,
      pageSize,
      totalPages: Math.ceil(total / pageSize),
    };
  });
}

export async function getInventoryStats(
  organizationId: string
) {
  if (!organizationId) {
    return {
      total: 0,
      active: 0,
      inactive: 0,
    };
  }

  return withRLS(async (tx) => {
    const [result] = await tx
      .select({
        total: count(),
      })
      .from(items)
      .where(eq(items.organizationId, organizationId));

    const statusCounts = await tx
      .select({
        status: items.status,
        total: count(),
      })
      .from(items)
      .where(eq(items.organizationId, organizationId))
      .groupBy(items.status);

    const stats = {
      total: Number(result?.total ?? 0),
      active: 0,
      inactive: 0,
    };

    for (const item of statusCounts) {
      const total = Number(item.total);

      if (item.status === "active") {
        stats.active = total;
      } else if (item.status === "inactive") {
        stats.inactive = total;
      }
    }

    return stats;
  });
}

export async function getInventoryById(
  organizationId: string,
  itemId: string
) {
  if (!organizationId || !itemId) {
    return null;
  }

  return withRLS(async (tx) => {
    const [item] = await tx
      .select({
        id: items.id,
        sku: items.sku,
        name: items.name,
        category: items.category,
        quantity: items.quantity,
        unit: items.unit,
        status: items.status,
        createdAt: items.createdAt,
        updatedAt: items.updatedAt,
      })
      .from(items)
      .where(
        and(
          eq(items.id, itemId),
          eq(items.organizationId, organizationId)
        )
      )
      .limit(1);

    return item ?? null;
  });
}
