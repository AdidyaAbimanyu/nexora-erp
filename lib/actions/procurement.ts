"use server";

import "server-only";

import { and, eq, inArray, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { getActiveOrganization } from "@/lib/db/queries/organizations";
import { requireOrganizationRole } from "@/lib/auth/authorization";
import { withRLS } from "@/lib/db/with-rls";
import {
  items,
  purchaseOrderItems,
  purchaseOrders,
  suppliers,
} from "@/lib/db/schema";

const optionalText = z.preprocess(
  (value) => (typeof value === "string" ? value.trim() : value) === "" || value === null ? null : typeof value === "string" ? value.trim() : value,
  z.string().trim().nullable()
);

const supplierSchema = z.object({
  supplierCode: z.string().trim().min(1).max(50),
  name: z.string().trim().min(2).max(255),
  contactPerson: optionalText,
  email: optionalText.pipe(z.string().email("Invalid email address.").nullable()),
  phone: optionalText.pipe(z.string().max(30).nullable()),
  address: optionalText,
  taxNumber: optionalText.pipe(z.string().max(100).nullable()),
  status: z.enum(["active", "inactive"]),
});

const purchaseOrderSchema = z.object({
  poNumber: z.string().trim().min(1).max(100),
  supplierId: z.string().uuid("Select a valid supplier."),
  status: z.enum([
    "draft", "submitted", "approved", "ordered", "cancelled",
  ]),
  orderDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  expectedDeliveryDate: optionalText.pipe(
    z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable()
  ),
  currencyCode: z.string().trim().length(3).transform((value) => value.toUpperCase()),
  notes: optionalText,
  lines: z.array(z.object({
    itemId: optionalText.pipe(z.string().uuid().nullable()),
    description: z.string().trim().min(1).max(255),
    quantity: z.coerce.number().positive().max(999999999999),
    unit: z.string().trim().min(1).max(30),
    unitPrice: z.coerce.number().min(0).max(999999999999),
  })).min(1, "Add at least one purchase order item."),
}).refine(
  (value) => !value.expectedDeliveryDate || value.expectedDeliveryDate >= value.orderDate,
  { message: "Expected delivery date cannot be earlier than order date.", path: ["expectedDeliveryDate"] }
);

export type ProcurementActionState = {
  success: boolean;
  error: string;
  fieldErrors?: Record<string, string[] | undefined>;
};

const initialState: ProcurementActionState = { success: false, error: "" };

async function resolveOrganization(slug: string) {
  if (!slug) throw new Error("Organization is required.");
  const organization = await getActiveOrganization(slug);
  if (!organization) throw new Error("Organization not found or access denied.");
  await requireOrganizationRole(organization.id, ["owner", "manager"]);
  return organization;
}

function isForeignKeyViolation(error: unknown) {
  return typeof error === "object" && error !== null && "code" in error && error.code === "23503";
}

export async function receivePurchaseOrderAction(formData: FormData) {
  const organizationSlug = String(formData.get("organization") ?? "");
  const purchaseOrderId = String(formData.get("purchaseOrderId") ?? "");
  const lineIds = formData.getAll("lineId").map(String);
  const receivedValues = formData.getAll("receivedQuantity").map(Number);

  if (!purchaseOrderId || !lineIds.length || lineIds.length !== receivedValues.length || receivedValues.some((value) => !Number.isFinite(value) || value < 0)) {
    return { success: false, error: "Invalid received quantities." };
  }

  try {
    const organization = await resolveOrganization(organizationSlug);
    await withRLS(async (tx) => {
      const [order] = await tx.select({ status: purchaseOrders.status }).from(purchaseOrders)
        .where(and(eq(purchaseOrders.id, purchaseOrderId), eq(purchaseOrders.organizationId, organization.id))).limit(1);
      if (!order) throw new Error("Purchase order not found.");
      if (["draft", "cancelled", "received"].includes(order.status)) throw new Error("This purchase order cannot receive items in its current status.");

      const rows = await tx.select({ id: purchaseOrderItems.id, itemId: purchaseOrderItems.itemId, quantity: purchaseOrderItems.quantity, receivedQuantity: purchaseOrderItems.receivedQuantity })
        .from(purchaseOrderItems).where(and(eq(purchaseOrderItems.purchaseOrderId, purchaseOrderId), eq(purchaseOrderItems.organizationId, organization.id)));
      if (rows.length !== lineIds.length || rows.some((row) => !lineIds.includes(row.id))) throw new Error("Purchase order lines have changed. Refresh and try again.");

      for (let index = 0; index < rows.length; index++) {
        const row = rows.find((entry) => entry.id === lineIds[index]);
        if (!row) throw new Error("Purchase order line not found.");
        const nextReceived = receivedValues[index];
        if (nextReceived < Number(row.receivedQuantity) || nextReceived > Number(row.quantity)) throw new Error("Received quantity must be between the already received amount and the ordered quantity.");
        const newlyReceived = nextReceived - Number(row.receivedQuantity);
        if (row.itemId && newlyReceived > 0) {
          if (!Number.isInteger(newlyReceived)) throw new Error("Received quantities linked to inventory items must be whole numbers because inventory stock uses integer quantities.");
          await tx.update(items).set({ quantity: sql`${items.quantity} + ${newlyReceived}`, updatedAt: new Date() })
            .where(and(eq(items.id, row.itemId), eq(items.organizationId, organization.id)));
        }
        await tx.update(purchaseOrderItems).set({ receivedQuantity: String(nextReceived), updatedAt: new Date() })
          .where(and(eq(purchaseOrderItems.id, row.id), eq(purchaseOrderItems.organizationId, organization.id)));
      }

      const refreshed = await tx.select({ quantity: purchaseOrderItems.quantity, receivedQuantity: purchaseOrderItems.receivedQuantity })
        .from(purchaseOrderItems).where(and(eq(purchaseOrderItems.purchaseOrderId, purchaseOrderId), eq(purchaseOrderItems.organizationId, organization.id)));
      const allReceived = refreshed.every((row) => Number(row.receivedQuantity) >= Number(row.quantity));
      const anyReceived = refreshed.some((row) => Number(row.receivedQuantity) > 0);
      await tx.update(purchaseOrders).set({ status: allReceived ? "received" : anyReceived ? "partially_received" : "ordered", updatedAt: new Date() })
        .where(and(eq(purchaseOrders.id, purchaseOrderId), eq(purchaseOrders.organizationId, organization.id)));
    });
    revalidatePath("/dashboard/procurement/purchase-orders");
    revalidatePath(`/dashboard/procurement/purchase-orders/${purchaseOrderId}`);
    return { success: true, error: "" };
  } catch (error) {
    return { success: false, error: actionError(error, "Failed to record received items.") };
  }
}

function parseSupplier(formData: FormData) {
  return supplierSchema.safeParse({
    supplierCode: formData.get("supplierCode"),
    name: formData.get("name"),
    contactPerson: formData.get("contactPerson"),
    email: formData.get("email"),
    phone: formData.get("phone"),
    address: formData.get("address"),
    taxNumber: formData.get("taxNumber"),
    status: formData.get("status"),
  });
}

function parsePurchaseOrder(formData: FormData) {
  const descriptions = formData.getAll("description");
  const itemIds = formData.getAll("itemId");
  const quantities = formData.getAll("quantity");
  const units = formData.getAll("unit");
  const prices = formData.getAll("unitPrice");

  return purchaseOrderSchema.safeParse({
    poNumber: formData.get("poNumber"),
    supplierId: formData.get("supplierId"),
    status: formData.get("status"),
    orderDate: formData.get("orderDate"),
    expectedDeliveryDate: formData.get("expectedDeliveryDate"),
    currencyCode: formData.get("currencyCode"),
    notes: formData.get("notes"),
    lines: descriptions.map((description, index) => ({
      description,
      itemId: itemIds[index] ?? "",
      quantity: quantities[index],
      unit: units[index],
      unitPrice: prices[index],
    })),
  });
}

function isUniqueViolation(error: unknown) {
  return typeof error === "object" && error !== null && "code" in error && error.code === "23505";
}

function actionError(error: unknown, fallback: string) {
  console.error(fallback, error);
  if (isUniqueViolation(error)) {
    return "Supplier code or document number is already used in this organization.";
  }
  if (isForeignKeyViolation(error)) {
    return "The selected record is invalid or is still referenced by another record.";
  }

  const code = typeof error === "object" && error !== null && "code" in error
    ? String(error.code)
    : "";
  switch (code) {
    case "42501":
      return "Database permission denied (RLS). Check the role's procurement permissions and supplier policies.";
    case "23502":
      return "A required database field is missing. The supplier table may have a required column not handled by this form.";
    case "23514":
      return "Supplier data violates a database constraint. Check the status and field values.";
    case "22P02":
      return "One of the submitted values has an invalid database format.";
    case "42P01":
      return "The procurement database table is missing. Verify Phase 4 SQL setup in Supabase.";
    default:
      return fallback;
  }
}

export async function createSupplierAction(
  _previousState: ProcurementActionState,
  formData: FormData
): Promise<ProcurementActionState> {
  const organizationSlug = String(formData.get("organization") ?? "");
  const parsed = parseSupplier(formData);
  if (!parsed.success) return { success: false, error: parsed.error.issues[0]?.message ?? "Invalid supplier data.", fieldErrors: parsed.error.flatten().fieldErrors };

  try {
    const organization = await resolveOrganization(organizationSlug);
    await withRLS((tx) => tx.insert(suppliers).values({ organizationId: organization.id, ...parsed.data }));
  } catch (error) {
    return { ...initialState, error: actionError(error, "Failed to create supplier. Check your permissions and try again.") };
  }
  revalidatePath("/dashboard/procurement/suppliers");
  redirect(`/dashboard/procurement/suppliers?organization=${organizationSlug}`);
}

export async function updateSupplierAction(
  _previousState: ProcurementActionState,
  formData: FormData
): Promise<ProcurementActionState> {
  const organizationSlug = String(formData.get("organization") ?? "");
  const supplierId = String(formData.get("supplierId") ?? "");
  const parsed = parseSupplier(formData);
  if (!supplierId) return { ...initialState, error: "Supplier ID is required." };
  if (!parsed.success) return { success: false, error: parsed.error.issues[0]?.message ?? "Invalid supplier data.", fieldErrors: parsed.error.flatten().fieldErrors };

  try {
    const organization = await resolveOrganization(organizationSlug);
    await withRLS(async (tx) => {
      const result = await tx.update(suppliers).set({ ...parsed.data, updatedAt: new Date() })
        .where(and(eq(suppliers.id, supplierId), eq(suppliers.organizationId, organization.id)))
        .returning({ id: suppliers.id });
      if (!result.length) throw new Error("Supplier not found or update permission denied.");
    });
  } catch (error) {
    return { ...initialState, error: actionError(error, "Failed to update supplier. Check your permissions and try again.") };
  }
  revalidatePath("/dashboard/procurement/suppliers");
  redirect(`/dashboard/procurement/suppliers/${supplierId}?organization=${organizationSlug}`);
}

export async function deleteSupplierAction(formData: FormData) {
  const organizationSlug = String(formData.get("organization") ?? "");
  const supplierId = String(formData.get("supplierId") ?? "");
  try {
    const organization = await resolveOrganization(organizationSlug);
    await withRLS(async (tx) => {
      const result = await tx.delete(suppliers)
        .where(and(eq(suppliers.id, supplierId), eq(suppliers.organizationId, organization.id)))
        .returning({ id: suppliers.id });
      if (!result.length) throw new Error("Supplier not found or delete permission denied.");
    });
    revalidatePath("/dashboard/procurement/suppliers");
    return { success: true, error: "" };
  } catch (error) {
    return { success: false, error: actionError(error, "Unable to delete supplier. It may be referenced by a purchase order.") };
  }
}

export async function createPurchaseOrderAction(
  _previousState: ProcurementActionState,
  formData: FormData
): Promise<ProcurementActionState> {
  const organizationSlug = String(formData.get("organization") ?? "");
  const parsed = parsePurchaseOrder(formData);
  if (!parsed.success) return { success: false, error: parsed.error.issues[0]?.message ?? "Invalid purchase order data.", fieldErrors: parsed.error.flatten().fieldErrors };

  try {
    const organization = await resolveOrganization(organizationSlug);
    await withRLS(async (tx) => {
      const [supplier] = await tx.select({ id: suppliers.id }).from(suppliers)
        .where(and(eq(suppliers.id, parsed.data.supplierId), eq(suppliers.organizationId, organization.id)))
        .limit(1);
      if (!supplier) throw new Error("Selected supplier is not available in this organization.");

      const selectedItemIds = parsed.data.lines.flatMap((line) => line.itemId ? [line.itemId] : []);
      if (selectedItemIds.length) {
        const validItems = await tx.select({ id: items.id }).from(items)
          .where(and(eq(items.organizationId, organization.id), inArray(items.id, selectedItemIds)));
        const validIds = new Set(validItems.map((item) => item.id));
        if (selectedItemIds.some((id) => !validIds.has(id))) throw new Error("One or more selected inventory items are invalid.");
      }

      const [order] = await tx.insert(purchaseOrders).values({
        organizationId: organization.id,
        supplierId: parsed.data.supplierId,
        poNumber: parsed.data.poNumber,
        status: parsed.data.status,
        orderDate: parsed.data.orderDate,
        expectedDeliveryDate: parsed.data.expectedDeliveryDate,
        currencyCode: parsed.data.currencyCode,
        notes: parsed.data.notes,
      }).returning({ id: purchaseOrders.id });

      await tx.insert(purchaseOrderItems).values(parsed.data.lines.map((line, index) => ({
        organizationId: organization.id,
        purchaseOrderId: order.id,
        itemId: line.itemId,
        lineNumber: index + 1,
        description: line.description,
        quantity: String(line.quantity),
        unit: line.unit,
        unitPrice: String(line.unitPrice),
      })));
    });
  } catch (error) {
    return { ...initialState, error: actionError(error, "Failed to create purchase order. Check your permissions and try again.") };
  }
  revalidatePath("/dashboard/procurement/purchase-orders");
  redirect(`/dashboard/procurement/purchase-orders?organization=${organizationSlug}`);
}

export async function updatePurchaseOrderAction(
  _previousState: ProcurementActionState,
  formData: FormData
): Promise<ProcurementActionState> {
  const organizationSlug = String(formData.get("organization") ?? "");
  const purchaseOrderId = String(formData.get("purchaseOrderId") ?? "");
  const parsed = parsePurchaseOrder(formData);
  if (!purchaseOrderId) return { ...initialState, error: "Purchase order ID is required." };
  if (!parsed.success) return { success: false, error: parsed.error.issues[0]?.message ?? "Invalid purchase order data.", fieldErrors: parsed.error.flatten().fieldErrors };

  try {
    const organization = await resolveOrganization(organizationSlug);
    await withRLS(async (tx) => {
      const [supplier] = await tx.select({ id: suppliers.id }).from(suppliers)
        .where(and(eq(suppliers.id, parsed.data.supplierId), eq(suppliers.organizationId, organization.id))).limit(1);
      if (!supplier) throw new Error("Selected supplier is not available in this organization.");

      const [existing] = await tx.select({ id: purchaseOrders.id, status: purchaseOrders.status })
        .from(purchaseOrders).where(and(eq(purchaseOrders.id, purchaseOrderId), eq(purchaseOrders.organizationId, organization.id))).limit(1);
      if (!existing) throw new Error("Purchase order not found or update permission denied.");

      const receivedRows = await tx.select({ receivedQuantity: purchaseOrderItems.receivedQuantity })
        .from(purchaseOrderItems).where(and(eq(purchaseOrderItems.purchaseOrderId, purchaseOrderId), eq(purchaseOrderItems.organizationId, organization.id)));
      if (receivedRows.some((row) => Number(row.receivedQuantity) > 0)) throw new Error("This purchase order has received quantities and its lines cannot be replaced.");

      const selectedItemIds = parsed.data.lines.flatMap((line) => line.itemId ? [line.itemId] : []);
      if (selectedItemIds.length) {
        const validItems = await tx.select({ id: items.id }).from(items)
          .where(and(eq(items.organizationId, organization.id), inArray(items.id, selectedItemIds)));
        const validIds = new Set(validItems.map((item) => item.id));
        if (selectedItemIds.some((id) => !validIds.has(id))) throw new Error("One or more selected inventory items are invalid.");
      }

      await tx.update(purchaseOrders).set({
        supplierId: parsed.data.supplierId,
        poNumber: parsed.data.poNumber,
        status: parsed.data.status,
        orderDate: parsed.data.orderDate,
        expectedDeliveryDate: parsed.data.expectedDeliveryDate,
        currencyCode: parsed.data.currencyCode,
        notes: parsed.data.notes,
        updatedAt: new Date(),
      }).where(and(eq(purchaseOrders.id, purchaseOrderId), eq(purchaseOrders.organizationId, organization.id)));

      await tx.delete(purchaseOrderItems).where(and(eq(purchaseOrderItems.purchaseOrderId, purchaseOrderId), eq(purchaseOrderItems.organizationId, organization.id)));
      await tx.insert(purchaseOrderItems).values(parsed.data.lines.map((line, index) => ({
        organizationId: organization.id,
        purchaseOrderId,
        itemId: line.itemId,
        lineNumber: index + 1,
        description: line.description,
        quantity: String(line.quantity),
        unit: line.unit,
        unitPrice: String(line.unitPrice),
      })));
    });
  } catch (error) {
    return { ...initialState, error: actionError(error, "Failed to update purchase order. Check its status and permissions.") };
  }
  revalidatePath("/dashboard/procurement/purchase-orders");
  redirect(`/dashboard/procurement/purchase-orders/${purchaseOrderId}?organization=${organizationSlug}`);
}

export async function deletePurchaseOrderAction(formData: FormData) {
  const organizationSlug = String(formData.get("organization") ?? "");
  const purchaseOrderId = String(formData.get("purchaseOrderId") ?? "");
  try {
    const organization = await resolveOrganization(organizationSlug);
    await withRLS(async (tx) => {
      const result = await tx.delete(purchaseOrders).where(and(
        eq(purchaseOrders.id, purchaseOrderId),
        eq(purchaseOrders.organizationId, organization.id)
      )).returning({ id: purchaseOrders.id });
      if (!result.length) throw new Error("Purchase order not found or delete permission denied.");
    });
    revalidatePath("/dashboard/procurement/purchase-orders");
    return { success: true, error: "" };
  } catch (error) {
    return { success: false, error: actionError(error, "Failed to delete purchase order. Check your permissions and try again.") };
  }
}