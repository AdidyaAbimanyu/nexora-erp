import "server-only";

import {
  and,
  asc,
  count,
  desc,
  eq,
  ilike,
  or,
  sql,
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
  includeTotal?: boolean;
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

    const supplierRows = await tx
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
        .offset(offset);
    const countResult = filters.includeTotal === false ? [] : await tx
      .select({ total: count() }).from(suppliers).where(conditions);
    const total = filters.includeTotal === false ? supplierRows.length : Number(countResult[0]?.total ?? 0);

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
    const [row] = await tx.select({
      total: count(),
      active: sql<number>`count(*) filter (where ${suppliers.status} = 'active')`,
      inactive: sql<number>`count(*) filter (where ${suppliers.status} = 'inactive')`,
    }).from(suppliers).where(eq(suppliers.organizationId, organizationId));
    return { total: Number(row?.total ?? 0), active: Number(row?.active ?? 0), inactive: Number(row?.inactive ?? 0) };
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
    const [row] = await tx.select({
      total: count(),
      draft: sql<number>`count(*) filter (where ${purchaseOrders.status} = 'draft')`,
      submitted: sql<number>`count(*) filter (where ${purchaseOrders.status} = 'submitted')`,
      approved: sql<number>`count(*) filter (where ${purchaseOrders.status} = 'approved')`,
      ordered: sql<number>`count(*) filter (where ${purchaseOrders.status} = 'ordered')`,
      partiallyReceived: sql<number>`count(*) filter (where ${purchaseOrders.status} = 'partially_received')`,
      received: sql<number>`count(*) filter (where ${purchaseOrders.status} = 'received')`,
      cancelled: sql<number>`count(*) filter (where ${purchaseOrders.status} = 'cancelled')`,
    }).from(purchaseOrders).where(eq(purchaseOrders.organizationId, organizationId));
    return {
      total: Number(row?.total ?? 0), draft: Number(row?.draft ?? 0),
      submitted: Number(row?.submitted ?? 0), approved: Number(row?.approved ?? 0),
      ordered: Number(row?.ordered ?? 0), partiallyReceived: Number(row?.partiallyReceived ?? 0),
      received: Number(row?.received ?? 0), cancelled: Number(row?.cancelled ?? 0),
    };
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
