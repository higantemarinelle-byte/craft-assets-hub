// Craft Shop admin: orders for staff, settings for the owner. Every function
// checks the caller on the server.

import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { requireOwnerAccess, requireStaffAccess } from "@/lib/permissions.server";
import { internalNotesSchema, shopSettingsSchema, statusChangeSchema } from "./shop-admin-rules";
import {
  changeShopOrderStatus,
  getShopOrder,
  listShopOrders,
  readShopPolicies,
  readShopSettings,
  saveShopOrderNotes,
  saveShopSettings,
} from "./shop-admin.server";
import { readShopProductPreview } from "./shop.server";

/** Staff preview of a shop product, live or not. */
export const adminPreviewShopProduct = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: unknown) => z.object({ id: z.string().uuid() }).parse(raw))
  .handler(async ({ data, context }) => {
    await requireStaffAccess(context as any);
    return readShopProductPreview(data.id);
  });

export const adminListShopOrders = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requireStaffAccess(context as any);
    return listShopOrders();
  });

export const adminGetShopOrder = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: unknown) => z.object({ id: z.string().uuid() }).parse(raw))
  .handler(async ({ data, context }) => {
    await requireStaffAccess(context as any);
    return getShopOrder(data.id);
  });

export const adminChangeShopOrderStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: unknown) => statusChangeSchema.parse(raw))
  .handler(async ({ data, context }) => {
    await requireStaffAccess(context as any);
    return changeShopOrderStatus(data, context.userId);
  });

export const adminSaveShopOrderNotes = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: unknown) => internalNotesSchema.parse(raw))
  .handler(async ({ data, context }) => {
    await requireStaffAccess(context as any);
    await saveShopOrderNotes(data.id, data.notes);
    return { ok: true };
  });

export const ownerGetShopSettings = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requireOwnerAccess(context as any);
    return readShopSettings();
  });

export const ownerSaveShopSettings = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: unknown) => shopSettingsSchema.parse(raw))
  .handler(async ({ data, context }) => {
    await requireOwnerAccess(context as any);
    return saveShopSettings(data, context.userId);
  });

/** Public: the shop's policies and business details (shop visible, or staff). */
export const getShopPolicies = createServerFn({ method: "GET" }).handler(async () => readShopPolicies());
