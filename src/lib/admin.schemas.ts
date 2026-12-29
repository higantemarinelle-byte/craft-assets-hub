// Client-safe validation schemas for the admin server functions.
import { z } from "zod";
import { SHOP_SLUG_PATTERN } from "@/lib/shop/shop-rules";

export const uuidSchema = z.string().uuid();

// Addresses under /shop/ that belong to shop pages, so no product may use them.
export const RESERVED_PRODUCT_SLUGS = ["cart", "checkout", "order", "track", "policies"] as const;

export function isReservedProductSlug(slug: string): boolean {
  return (RESERVED_PRODUCT_SLUGS as readonly string[]).includes(slug.trim().toLowerCase());
}

/** Text that may be left out (unchanged), or emptied (saved as null). */
const optionalText = (max: number) =>
  z.string().trim().max(max).nullable().optional()
    .transform((v) => (v === undefined ? undefined : v || null));

const sizeChartRowSchema = z.object({
  size: z.string().trim().min(1).max(40),
  chest: z.string().trim().max(40).default(""),
  length: z.string().trim().max(40).default(""),
});

const colorImagesSchema = z.record(
  z.string().trim().min(1).max(60),
  z.string().trim().min(1).max(500),
).refine((value) => Object.keys(value).length <= 30, "Choose photos for at most 30 colours");

export const productSchema = z.object({
  id: z.string().uuid().optional(),
  slug: z.string().trim().min(1)
    .refine((s) => !isReservedProductSlug(s), "This slug is used by a shop page. Please choose another."),
  name: z.string().min(1),
  description: z.string().optional().nullable(),
  care_instructions: z.string().optional().nullable(),
  category_id: z.string().uuid().optional().nullable(),
  base_price: z.number().nonnegative(),
  images: z.array(z.string()).default([]),
  tags: z.array(z.string()).default([]),
  is_featured: z.boolean().default(false),
  // New products are drafts until Live is switched on.
  is_published: z.boolean().default(false),
  // Left out = unchanged (the database default for a new product is 'project').
  channel: z.enum(["shop", "project"]).optional(),
  // "Go live on": a timestamp, or null/empty for "as soon as Live is on".
  publish_at: z.string().trim().nullable().optional()
    .refine((v) => !v || Number.isFinite(Date.parse(v)), "Go live on is not a valid date and time")
    .transform((v) => (v === undefined ? undefined : v ? new Date(v).toISOString() : null)),
  // Same shape parseSizeChart (shop-rules.ts) reads; an empty list is saved as null.
  size_chart: z.array(sizeChartRowSchema).max(40).nullable().optional()
    .transform((rows) => (rows === undefined ? undefined : rows && rows.length ? rows : null)),
  // One picture reference, same format as an entry in images; empty is saved as null.
  size_chart_image: optionalText(500),
  // Colour name -> one of the product Images; an empty object is saved as null.
  color_images: colorImagesSchema.nullable().optional()
    .transform((value) => (value === undefined ? undefined : value && Object.keys(value).length ? value : null)),
  variants: z.array(z.object({
    id: z.string().uuid().optional(),
    label: z.string().min(1),
    price: z.number().nonnegative(),
    stock: z.number().int().nonnegative(),
    sort_order: z.number().int().default(0),
    size: optionalText(40),
    color: optionalText(40),
    color_hex: z.preprocess(
      (v) => (typeof v === "string" && v.trim() === "" ? null : v),
      z.string().trim().regex(/^#[0-9A-Fa-f]{6}$/, "Colour swatch must look like #1C242C").nullable().optional(),
    ),
  })).default([]),
}).superRefine((p, ctx) => {
  if (p.channel === "shop" && !SHOP_SLUG_PATTERN.test(p.slug)) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["slug"],
      message: "Shop slugs use lowercase letters, numbers and dashes only",
    });
  }
});

type ProductInput = z.output<typeof productSchema>;

/** Product columns to write: fields left out of the request are not touched. */
export function productColumns(product: ProductInput) {
  const { id: _id, variants: _variants, channel, publish_at, size_chart, size_chart_image, color_images, ...rest } = product;
  return {
    ...rest,
    ...(channel !== undefined ? { channel } : {}),
    ...(publish_at !== undefined ? { publish_at } : {}),
    ...(size_chart !== undefined ? { size_chart } : {}),
    ...(size_chart_image !== undefined ? { size_chart_image } : {}),
    ...(color_images !== undefined ? { color_images } : {}),
  };
}

/** Variant columns to write: fields left out of the request are not touched. */
export function variantColumns(v: ProductInput["variants"][number]) {
  return {
    label: v.label,
    price: v.price,
    stock: v.stock,
    sort_order: v.sort_order,
    ...(v.size !== undefined ? { size: v.size } : {}),
    ...(v.color !== undefined ? { color: v.color } : {}),
    ...(v.color_hex !== undefined ? { color_hex: v.color_hex } : {}),
  };
}

export const discountSchema = z.object({
  id: z.string().uuid().optional(),
  code: z.string().min(1),
  kind: z.enum(["percent", "fixed"]),
  amount: z.number().positive(),
  max_uses: z.number().int().positive().optional().nullable(),
  expires_at: z.string().optional().nullable(),
  is_active: z.boolean().default(true),
});

export const categorySchema = z.object({
  id: z.string().uuid().optional(),
  slug: z.string().min(1).regex(/^[a-z0-9-]+$/, "lowercase letters, numbers, dashes only"),
  name: z.string().min(1),
  description: z.string().optional().nullable(),
  image_url: z.string().optional().nullable(),
  accent: z.string().optional().nullable(),
  sort_order: z.number().int().default(0),
});
