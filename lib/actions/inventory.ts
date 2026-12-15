"use server";

import "server-only";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { eq, and } from "drizzle-orm";

import { withRLS } from "@/lib/db/with-rls";
import { items } from "@/lib/db/schema";
import { getActiveOrganization } from "@/lib/db/queries/organizations";
import { requireOrganizationRole } from "@/lib/auth/authorization";

const optionalString = z.preprocess(
  (value) => (value === "" || value === null ? null : value),
  z.string().trim().nullable()
);

const itemSchema = z.object({
  sku: z
    .string()
    .trim()
    .min(1, "SKU is required.")
    .max(100, "SKU must not exceed 100 characters."),

  name: z
    .string()
    .trim()
    .min(2, "Name must contain at least 2 characters.")
    .max(255, "Name must not exceed 255 characters."),

  category: optionalString,

  quantity: z.preprocess(
    (value) => (value === "" || value === null ? 0 : value),
    z.coerce
      .number()
      .int("Quantity must be an integer.")
      .min(0, "Quantity must be zero or greater.")
  ),

  unit: optionalString,

  status: z.enum(["active", "inactive"]),
});

type ItemActionState = {
  success: boolean;
  error: string;
  fieldErrors?: Record<string, string[] | undefined>;
};

const initialState: ItemActionState = {
  success: false,
  error: "",
};

function parseItemForm(formData: FormData) {
  return itemSchema.safeParse({
    sku: formData.get("sku"),
    name: formData.get("name"),
    category: formData.get("category"),
    quantity: formData.get("quantity"),
    unit: formData.get("unit"),
    status: formData.get("status"),
  });
}

function isUniqueViolation(error: unknown): boolean {
  if (
    typeof error === "object" &&
    error !== null &&
    "code" in error
  ) {
    return error.code === "23505";
  }

  return false;
}

async function resolveOrganization(slug: string) {
  if (!slug) {
    throw new Error("Organization is required.");
  }

  const organization = await getActiveOrganization(slug);

  if (!organization) {
    throw new Error("Organization not found or access denied.");
  }

  await requireOrganizationRole(organization.id, ["owner", "manager"]);
  return organization;
}

// CREATE
export async function createInventoryAction(
  _previousState: ItemActionState,
  formData: FormData
): Promise<ItemActionState> {
  const organizationSlug = String(
    formData.get("organization") ?? ""
  );

  const parsed = parseItemForm(formData);

  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid item data.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  try {
    const organization = await resolveOrganization(organizationSlug);

    await withRLS(async (tx) => {
      await tx.insert(items).values({
        organizationId: organization.id,
        sku: parsed.data.sku,
        name: parsed.data.name,
        category: parsed.data.category,
        quantity: parsed.data.quantity,
        unit: parsed.data.unit ?? "pcs",
        status: parsed.data.status,
      });
    });
  } catch (error) {
    console.error("Create inventory error:", error);

    return {
      success: false,
      error: isUniqueViolation(error)
        ? "This SKU is already used in this organization."
        : "Failed to create item. Check your permissions and try again.",
    };
  }

  revalidatePath("/dashboard/inventory");

  redirect(
    `/dashboard/inventory?organization=${organizationSlug}`
  );
}

// UPDATE
export async function updateInventoryAction(
  _previousState: ItemActionState,
  formData: FormData
): Promise<ItemActionState> {
  const organizationSlug = String(
    formData.get("organization") ?? ""
  );

  const itemId = String(
    formData.get("itemId") ?? ""
  );

  if (!itemId) {
    return {
      ...initialState,
      error: "Item ID is required.",
    };
  }

  const parsed = parseItemForm(formData);

  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid item data.",
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  try {
    const organization = await resolveOrganization(organizationSlug);

    await withRLS(async (tx) => {
      const result = await tx
        .update(items)
        .set({
          sku: parsed.data.sku,
          name: parsed.data.name,
          category: parsed.data.category,
          quantity: parsed.data.quantity,
          unit: parsed.data.unit ?? "pcs",
          status: parsed.data.status,
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(items.id, itemId),
            eq(items.organizationId, organization.id)
          )
        )
        .returning({ id: items.id });

      if (result.length === 0) {
        throw new Error(
          "Item not found or update permission denied."
        );
      }
    });
  } catch (error) {
    console.error("Update inventory error:", error);

    return {
      success: false,
      error: isUniqueViolation(error)
        ? "This SKU is already used by another item in this organization."
        : "Failed to update item. Check your permissions and try again.",
    };
  }

  revalidatePath("/dashboard/inventory");

  redirect(
    `/dashboard/inventory/${itemId}?organization=${organizationSlug}`
  );
}

// DELETE
export async function deleteInventoryAction(formData: FormData) {
  const organizationSlug = String(
    formData.get("organization") ?? ""
  );

  const itemId = String(
    formData.get("itemId") ?? ""
  );

  if (!itemId || !organizationSlug) {
    return {
      success: false,
      error: "Item ID and organization are required.",
    };
  }

  try {
    const organization = await resolveOrganization(organizationSlug);

    await withRLS(async (tx) => {
      const result = await tx
        .delete(items)
        .where(
          and(
            eq(items.id, itemId),
            eq(items.organizationId, organization.id)
          )
        )
        .returning({ id: items.id });

      if (result.length === 0) {
        throw new Error(
          "Item not found or delete permission denied."
        );
      }
    });

    revalidatePath("/dashboard/inventory");

    return {
      success: true,
      error: "",
    };
  } catch (error) {
    console.error("Delete inventory error:", error);

    return {
      success: false,
      error: "Failed to delete item. Check your permissions and try again.",
    };
  }
}
