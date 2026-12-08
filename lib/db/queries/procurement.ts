import "server-only";

import {
  and,
  asc,
  count,
  desc,
  eq,
  ilike,
  or,
} from "drizzle-orm";

import { withRLS } from "@/lib/db/with-rls";
import {
  items,
  purchaseOrderItems,
  purchaseOrders,
  suppliers,
} from "@/lib/db/schema";

export type SupplierFilters = {
  search?: string;
  status?: string;
  page?: number;
  pageSize?: number;
};

export type PurchaseOrderFilters = {
  search?: string;
  status?: string;
  supplierId?: string;
  page?: number;
  pageSize?: number;
};

const validSupplierStatuses = ["active", "inactive"];

const validPurchaseOrderStatuses = [
  "draft",
  "submitted",
  "approved",
  "ordered",
  "partially_received",
  "received",
  "cancelled",
];

function getPagination(filters: {
  page?: number;
  pageSize?: number;
}) {
  const pageSize = Math.min(
    Math.max(Math.floor(filters.pageSize ?? 10), 1),
    100
  );
  const page = Math.max(Math.floor(filters.page ?? 1), 1);

  return {
    page,
    pageSize,
    offset: (page - 1) * pageSize,
  };
}

function buildSupplierConditions(
  organizationId: string,
  filters: SupplierFilters = {}
) {
  const conditions = [
    eq(suppliers.organizationId, organizationId),
  ];

  const search = filters.search?.trim();

  if (search) {
    const searchCondition = or(
      ilike(suppliers.name, `%${search}%`),
      ilike(suppliers.supplierCode, `%${search}%`),
      ilike(suppliers.contactPerson, `%${search}%`),
      ilike(suppliers.email, `%${search}%`)
    );

    if (searchCondition) {
      conditions.push(searchCondition);
    }
  }

  if (
    filters.status &&
    validSupplierStatuses.includes(filters.status)
  ) {
    conditions.push(
      eq(
        suppliers.status,
        filters.status as typeof suppliers.$inferSelect.status
      )
    );
  }

  return and(...conditions);
}

function buildPurchaseOrderConditions(
  organizationId: string,
  filters: PurchaseOrderFilters = {}
) {
  const conditions = [
    eq(purchaseOrders.organizationId, organizationId),
  ];

  const search = filters.search?.trim();

  if (search) {
    const searchCondition = or(
      ilike(purchaseOrders.poNumber, `%${search}%`),
      ilike(suppliers.name, `%${search}%`)
    );

    if (searchCondition) {
      conditions.push(searchCondition);
    }
  }

  if (
    filters.status &&
    validPurchaseOrderStatuses.includes(filters.status)
  ) {
    conditions.push(
      eq(
        purchaseOrders.status,
        filters.status as typeof purchaseOrders.$inferSelect.status
      )
    );
  }

  if (filters.supplierId) {
    conditions.push(
      eq(purchaseOrders.supplierId, filters.supplierId)
    );
  }

  return and(...conditions);
}

export async function getSuppliers(
  organizationId: string,
  filters: SupplierFilters = {}
) {
  if (!organizationId) {
    return {
      suppliers: [],
      total: 0,
      page: 1,
      pageSize: 10,
      totalPages: 0,
    };
  }

  const { page, pageSize, offset } = getPagination(filters);

  return withRLS(async (tx) => {
    const conditions = buildSupplierConditions(
      organizationId,
      filters
    );

    const [supplierRows, countResult] = await Promise.all([
      tx
        .select({
          id: suppliers.id,
          supplierCode: suppliers.supplierCode,
          name: suppliers.name,
          contactPerson: suppliers.contactPerson,
          email: suppliers.email,
          phone: suppliers.phone,
          status: suppliers.status,
          createdAt: suppliers.createdAt,
        })
        .from(suppliers)
        .where(conditions)
        .orderBy(asc(suppliers.name))
        .limit(pageSize)
        .offset(offset),

      tx
        .select({ total: count() })
        .from(suppliers)
        .where(conditions),
    ]);

    const total = Number(countResult[0]?.total ?? 0);

    return {
      suppliers: supplierRows,
      total,
      page,
      pageSize,
      totalPages: Math.ceil(total / pageSize),
    };
  });
}

export async function getSupplierStats(organizationId: string) {
  if (!organizationId) {
    return { total: 0, active: 0, inactive: 0 };
  }

  return withRLS(async (tx) => {
    const [totalResult, statusCounts] = await Promise.all([
      tx
        .select({ total: count() })
        .from(suppliers)
        .where(eq(suppliers.organizationId, organizationId)),

      tx
        .select({
          status: suppliers.status,
          total: count(),
        })
        .from(suppliers)
        .where(eq(suppliers.organizationId, organizationId))
        .groupBy(suppliers.status),
    ]);

    const stats = {
      total: Number(totalResult[0]?.total ?? 0),
      active: 0,
      inactive: 0,
    };

    for (const row of statusCounts) {
      if (row.status === "active") {
        stats.active = Number(row.total);
      } else if (row.status === "inactive") {
        stats.inactive = Number(row.total);
      }
    }

    return stats;
  });
}

export async function getSupplierById(
  organizationId: string,
  supplierId: string
) {
  if (!organizationId || !supplierId) {
    return null;
  }

  return withRLS(async (tx) => {
    const [supplier] = await tx
      .select({
        id: suppliers.id,
        supplierCode: suppliers.supplierCode,
        name: suppliers.name,
        contactPerson: suppliers.contactPerson,
        email: suppliers.email,
        phone: suppliers.phone,
        address: suppliers.address,
        taxNumber: suppliers.taxNumber,
        status: suppliers.status,
        createdAt: suppliers.createdAt,
        updatedAt: suppliers.updatedAt,
      })
      .from(suppliers)
      .where(
        and(
          eq(suppliers.id, supplierId),
          eq(suppliers.organizationId, organizationId)
        )
      )
      .limit(1);

    return supplier ?? null;
  });
}

export async function getPurchaseOrders(
  organizationId: string,
  filters: PurchaseOrderFilters = {}
) {
  if (!organizationId) {
    return {
      purchaseOrders: [],
      total: 0,
      page: 1,
      pageSize: 10,
      totalPages: 0,
    };
  }

  const { page, pageSize, offset } = getPagination(filters);

  return withRLS(async (tx) => {
    const conditions = buildPurchaseOrderConditions(
      organizationId,
      filters
    );

    const [orderRows, countResult] = await Promise.all([
      tx
        .select({
          id: purchaseOrders.id,
          poNumber: purchaseOrders.poNumber,
          status: purchaseOrders.status,
          orderDate: purchaseOrders.orderDate,
          expectedDeliveryDate: purchaseOrders.expectedDeliveryDate,
          currencyCode: purchaseOrders.currencyCode,
          supplierId: suppliers.id,
          supplierCode: suppliers.supplierCode,
          supplierName: suppliers.name,
          createdAt: purchaseOrders.createdAt,
        })
        .from(purchaseOrders)
        .innerJoin(
          suppliers,
          eq(purchaseOrders.supplierId, suppliers.id)
        )
        .where(conditions)
        .orderBy(desc(purchaseOrders.orderDate), desc(purchaseOrders.createdAt))
        .limit(pageSize)
        .offset(offset),

      tx
        .select({ total: count() })
        .from(purchaseOrders)
        .innerJoin(
          suppliers,
          eq(purchaseOrders.supplierId, suppliers.id)
        )
        .where(conditions),
    ]);

    const total = Number(countResult[0]?.total ?? 0);

    return {
      purchaseOrders: orderRows,
      total,
      page,
      pageSize,
      totalPages: Math.ceil(total / pageSize),
    };
  });
}

export async function getPurchaseOrderStats(
  organizationId: string
) {
  if (!organizationId) {
    return {
      total: 0,
      draft: 0,
      submitted: 0,
      approved: 0,
      ordered: 0,
      partiallyReceived: 0,
      received: 0,
      cancelled: 0,
    };
  }

  return withRLS(async (tx) => {
    const [totalResult, statusCounts] = await Promise.all([
      tx
        .select({ total: count() })
        .from(purchaseOrders)
        .where(eq(purchaseOrders.organizationId, organizationId)),

      tx
        .select({
          status: purchaseOrders.status,
          total: count(),
        })
        .from(purchaseOrders)
        .where(eq(purchaseOrders.organizationId, organizationId))
        .groupBy(purchaseOrders.status),
    ]);

    const stats = {
      total: Number(totalResult[0]?.total ?? 0),
      draft: 0,
      submitted: 0,
      approved: 0,
      ordered: 0,
      partiallyReceived: 0,
      received: 0,
      cancelled: 0,
    };

    for (const row of statusCounts) {
      const total = Number(row.total);

      switch (row.status) {
        case "draft":
          stats.draft = total;
          break;
        case "submitted":
          stats.submitted = total;
          break;
        case "approved":
          stats.approved = total;
          break;
        case "ordered":
          stats.ordered = total;
          break;
        case "partially_received":
          stats.partiallyReceived = total;
          break;
        case "received":
          stats.received = total;
          break;
        case "cancelled":
          stats.cancelled = total;
          break;
      }
    }

    return stats;
  });
}

export async function getPurchaseOrderById(
  organizationId: string,
  purchaseOrderId: string
) {
  if (!organizationId || !purchaseOrderId) {
    return null;
  }

  return withRLS(async (tx) => {
    const [purchaseOrder] = await tx
      .select({
        id: purchaseOrders.id,
        poNumber: purchaseOrders.poNumber,
        status: purchaseOrders.status,
        orderDate: purchaseOrders.orderDate,
        expectedDeliveryDate: purchaseOrders.expectedDeliveryDate,
        currencyCode: purchaseOrders.currencyCode,
        notes: purchaseOrders.notes,
        supplierId: suppliers.id,
        supplierCode: suppliers.supplierCode,
        supplierName: suppliers.name,
        supplierContactPerson: suppliers.contactPerson,
        supplierEmail: suppliers.email,
        supplierPhone: suppliers.phone,
        createdBy: purchaseOrders.createdBy,
        createdAt: purchaseOrders.createdAt,
        updatedAt: purchaseOrders.updatedAt,
      })
      .from(purchaseOrders)
      .innerJoin(
        suppliers,
        eq(purchaseOrders.supplierId, suppliers.id)
      )
      .where(
        and(
          eq(purchaseOrders.id, purchaseOrderId),
          eq(purchaseOrders.organizationId, organizationId)
        )
      )
      .limit(1);

    if (!purchaseOrder) {
      return null;
    }

    const lineItems = await tx
      .select({
        id: purchaseOrderItems.id,
        itemId: purchaseOrderItems.itemId,
        itemName: items.name,
        itemSku: items.sku,
        lineNumber: purchaseOrderItems.lineNumber,
        description: purchaseOrderItems.description,
        quantity: purchaseOrderItems.quantity,
        receivedQuantity: purchaseOrderItems.receivedQuantity,
        unit: purchaseOrderItems.unit,
        unitPrice: purchaseOrderItems.unitPrice,
      })
      .from(purchaseOrderItems)
      .leftJoin(items, eq(purchaseOrderItems.itemId, items.id))
      .where(
        and(
          eq(purchaseOrderItems.purchaseOrderId, purchaseOrderId),
          eq(purchaseOrderItems.organizationId, organizationId)
        )
      )
      .orderBy(asc(purchaseOrderItems.lineNumber));

    return {
      ...purchaseOrder,
      items: lineItems,
    };
  });
}
