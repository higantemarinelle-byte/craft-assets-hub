// Client-safe validation for the costing server functions.
import { z } from "zod";

const uuid = z.string().uuid();
const amount = z.number().finite().min(0).max(100_000_000);
const quantity = z.number().finite().positive().max(1_000_000);
const text = (max: number) => z.string().trim().max(max);

/** True only for a real http:// or https:// link. */
export function isHttpUrl(value: string): boolean {
  if (!/^https?:\/\//i.test(value) || /\s/.test(value)) return false;
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

/** Optional link: empty becomes null, anything that is not http(s) is rejected. */
export const buyUrlSchema = z
  .string()
  .trim()
  .max(2000, "The link is too long (2000 characters at most).")
  .refine((v) => v === "" || isHttpUrl(v), "The link must start with http:// or https://")
  .transform((v) => (v === "" ? null : v))
  .nullable()
  .optional();

export const idSchema = z.object({ id: uuid });

export const materialSchema = z.object({
  id: uuid.optional(),
  name: text(120).min(1),
  unit: text(40).min(1),
  packPrice: amount,
  vendorPrice: amount.nullable().optional(),
  deliveryFee: amount.nullable().optional(),
  packsPerDelivery: quantity.nullable().optional(),
  unitsPerPack: quantity,
  supplier: text(160),
  buyUrl: buyUrlSchema,
  notes: text(1000),
  isActive: z.boolean(),
});

export const laborRateSchema = z.object({
  id: uuid.optional(),
  activity: text(120).min(1),
  hourlyRate: amount,
});

export const IMPORT_MAX_ROWS = 500;

/** One sheet upload: only the new and changed rows, already matched to their IDs. */
export const costingImportSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("materials"), rows: z.array(materialSchema).min(1).max(IMPORT_MAX_ROWS) }),
  z.object({ kind: z.literal("labor"), rows: z.array(laborRateSchema).min(1).max(IMPORT_MAX_ROWS) }),
]);

export const recipeLineSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("material"), materialId: uuid, quantity }),
  z.object({ kind: z.literal("labor"), laborRateId: uuid, minutes: z.number().finite().positive().max(100_000) }),
  z.object({ kind: z.literal("other"), label: text(120).min(1), amount }),
]);

export const recipeSchema = z.object({
  id: uuid.optional(),
  name: text(120).min(1),
  notes: text(1000),
  isActive: z.boolean(),
  lines: z.array(recipeLineSchema).max(40),
});

export const settingsSchema = z
  .object({
    targetMarginPct: z.number().finite().min(0).max(99.99),
    minMarginPct: z.number().finite().min(0).max(99.99),
    feePct: z.number().finite().min(0).max(99.99),
    fixedFee: amount,
    monthlyOverhead: amount,
    unitsPerMonth: quantity,
    wastePct: z.number().finite().min(0).max(100),
    vatRegistered: z.boolean(),
    vatRatePct: z.number().finite().min(0).max(99.99),
  })
  .refine((s) => s.minMarginPct <= s.targetMarginPct, {
    message: "The minimum margin can't be higher than the target margin.",
  });

export const productCostingSchema = z.object({
  productId: uuid,
  blankMaterialId: uuid.nullable(),
  packagingMaterialId: uuid.nullable(),
  packagingQuantity: z.number().finite().min(0).max(1_000_000),
  recipes: z.array(z.object({ recipeId: uuid, quantity })).max(20),
  variantBlanks: z.array(z.object({ variantId: uuid, blankMaterialId: uuid.nullable() })).max(200),
});

export type MaterialInput = z.infer<typeof materialSchema>;
export type LaborRateInput = z.infer<typeof laborRateSchema>;
export type RecipeInput = z.infer<typeof recipeSchema>;
export type CostingImportInput = z.infer<typeof costingImportSchema>;
export type SettingsInput = z.infer<typeof settingsSchema>;
export type ProductCostingInput = z.infer<typeof productCostingSchema>;
