// Costing server functions. Every one of them checks requireCostingAccess
// (owner, or staff the owner granted view_costing) before touching data.

import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { requireCostingAccess } from "@/lib/permissions.server";
import {
  costingImportSchema,
  idSchema,
  laborRateSchema,
  materialSchema,
  productCostingSchema,
  recipeSchema,
  settingsSchema,
} from "./costing.schemas";
import {
  applyCostingImport,
  deleteLaborRate,
  deleteMaterial,
  deleteRecipe,
  loadCatalog,
  loadMarginReport,
  loadProductCosting,
  loadSettings,
  saveLaborRate,
  saveMaterial,
  saveProductCosting,
  saveRecipe,
  saveSettings,
} from "./costing.server";

/** Tells the admin screens whether to show costing at all. Never returns costing data. */
export const getCostingAccess = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    try {
      await requireCostingAccess(context as any);
      return { allowed: true };
    } catch {
      return { allowed: false };
    }
  });

export const getCostingCatalog = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requireCostingAccess(context as any);
    const [settings, catalog] = await Promise.all([loadSettings(), loadCatalog()]);
    return { settings, catalog };
  });

export const getMarginReport = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requireCostingAccess(context as any);
    return loadMarginReport();
  });

export const getProductCosting = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: unknown) => idSchema.parse(raw))
  .handler(async ({ data, context }) => {
    await requireCostingAccess(context as any);
    return loadProductCosting(data.id);
  });

export const saveProductCostingFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: unknown) => productCostingSchema.parse(raw))
  .handler(async ({ data, context }) => {
    await requireCostingAccess(context as any);
    await saveProductCosting(data);
    return { ok: true };
  });

export const saveMaterialFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: unknown) => materialSchema.parse(raw))
  .handler(async ({ data, context }) => {
    await requireCostingAccess(context as any);
    await saveMaterial(data);
    return { ok: true };
  });

export const deleteMaterialFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: unknown) => idSchema.parse(raw))
  .handler(async ({ data, context }) => {
    await requireCostingAccess(context as any);
    await deleteMaterial(data.id);
    return { ok: true };
  });

export const saveLaborRateFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: unknown) => laborRateSchema.parse(raw))
  .handler(async ({ data, context }) => {
    await requireCostingAccess(context as any);
    await saveLaborRate(data);
    return { ok: true };
  });

export const deleteLaborRateFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: unknown) => idSchema.parse(raw))
  .handler(async ({ data, context }) => {
    await requireCostingAccess(context as any);
    await deleteLaborRate(data.id);
    return { ok: true };
  });

export const saveRecipeFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: unknown) => recipeSchema.parse(raw))
  .handler(async ({ data, context }) => {
    await requireCostingAccess(context as any);
    await saveRecipe(data);
    return { ok: true };
  });

export const deleteRecipeFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: unknown) => idSchema.parse(raw))
  .handler(async ({ data, context }) => {
    await requireCostingAccess(context as any);
    await deleteRecipe(data.id);
    return { ok: true };
  });

export const saveCostSettingsFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: unknown) => settingsSchema.parse(raw))
  .handler(async ({ data, context }) => {
    await requireCostingAccess(context as any);
    await saveSettings(data, (context as any).userId);
    return { ok: true };
  });

/** Applies an uploaded Materials or Labor rates sheet: new and changed rows only, 500 at most. */
export const applyCostingImportFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: unknown) => costingImportSchema.parse(raw))
  .handler(async ({ data, context }) => {
    await requireCostingAccess(context as any);
    return applyCostingImport(data);
  });
