// Server-only reads for Craft Shop. The shop tables have RLS on with no
// policies, so everything goes through the admin client, and every read here
// applies the same three checks itself: shop visible (or staff), product
// published, go-live date passed.

import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { getOptionalUserId } from "@/lib/optional-auth.server";
import { hasPolicies, parsePolicies } from "./shop-admin-rules";
import {
  canSeeShop,
  colorImageFor,
  colorsOf,
  freeDeliveryFrom,
  isProductLive,
  parseColorImages,
  parseSizeChart,
  priceSummary,
  publishState,
  variantMaxQty,
  type FreeDelivery,
  type ShopCartResult,
  type ShopCartServerLine,
  type ShopConfig,
  type ShopListingResult,
  type ShopProductDetail,
  type ShopProductPreviewResult,
  type ShopProductResult,
  type ShopProductSummary,
  type ShopVariant,
} from "./shop-rules";

// The generated database types reach this draft with the next update from
// main, so the shop tables and new columns are read through local row types.
const db = () => supabaseAdmin as unknown as { from: (table: string) => any };

type VariantRow = {
  id: string;
  label: string;
  size: string | null;
  color: string | null;
  color_hex: string | null;
  price: number | string;
  stock: number;
  sort_order: number;
};

type ProductRow = {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  care_instructions: string | null;
  images: string[] | null;
  color_images: unknown;
  size_chart: unknown;
  size_chart_image: string | null;
  channel: string;
  is_published: boolean;
  publish_at: string | null;
  categories: { slug: string; name: string } | null;
  product_variants: VariantRow[] | null;
};

const PRODUCT_COLUMNS =
  "id, slug, name, description, care_instructions, images, color_images, size_chart, size_chart_image, channel, is_published, publish_at, " +
  "categories:category_id(slug, name), product_variants(id, label, size, color, color_hex, price, stock, sort_order)";

function fail(context: string, error: unknown): never {
  console.error(`[shop.${context}]`, error);
  throw new Error("The shop is unavailable right now. Please try again.");
}

async function readSettings(): Promise<{ visible: boolean; readyInText: string; hasPolicies: boolean; freeDelivery: FreeDelivery | null }> {
  const { data, error } = await db()
    .from("shop_settings")
    .select("shop_visible, ready_in_text, policies, free_delivery_enabled, free_delivery_min, free_delivery_title, free_delivery_note")
    .maybeSingle();
  if (error) fail("settings", error);
  // Delivery areas are looked up only while free delivery is switched on with a minimum.
  let freeDelivery = freeDeliveryFrom(data, true);
  if (freeDelivery) {
    const areas = await db().from("shop_delivery_areas").select("id").eq("is_active", true).limit(1);
    if (areas.error) fail("areas", areas.error);
    freeDelivery = freeDeliveryFrom(data, ((areas.data ?? []) as unknown[]).length > 0);
  }
  return {
    visible: data?.shop_visible === true,
    readyInText: typeof data?.ready_in_text === "string" ? data.ready_in_text : "",
    hasPolicies: hasPolicies(parsePolicies(data?.policies)),
    freeDelivery,
  };
}

export async function viewerIsStaff(): Promise<boolean> {
  const userId = await getOptionalUserId();
  if (!userId) return false;
  const { data, error } = await db().from("user_roles").select("role").eq("user_id", userId);
  if (error) fail("roles", error);
  return ((data ?? []) as Array<{ role: string }>).some((r) => r.role === "owner" || r.role === "employee");
}

export type ShopAccess = { open: boolean; staffPreview: boolean; readyInText: string; visible: boolean; freeDelivery: FreeDelivery | null };

/** Decided on the server for every shop read. Staff are only looked up while the shop is hidden. */
export async function shopAccess(): Promise<ShopAccess> {
  const settings = await readSettings();
  const staff = settings.visible ? false : await viewerIsStaff();
  return {
    visible: settings.visible,
    open: canSeeShop(settings.visible, staff),
    staffPreview: !settings.visible && staff,
    readyInText: settings.readyInText,
    freeDelivery: settings.freeDelivery,
  };
}

function toVariants(rows: VariantRow[] | null): ShopVariant[] {
  return [...(rows ?? [])]
    .sort((a, b) => a.sort_order - b.sort_order)
    .map((v) => ({
      id: v.id,
      label: v.label,
      size: v.size,
      color: v.color,
      colorHex: v.color_hex,
      price: Number(v.price),
      maxQty: variantMaxQty(v.stock),
    }))
    .filter((v) => v.price > 0);
}

export async function liveProducts(slug?: string): Promise<ProductRow[]> {
  let q = db().from("products").select(PRODUCT_COLUMNS).eq("channel", "shop").eq("is_published", true);
  if (slug) q = q.eq("slug", slug);
  const { data, error } = await q.order("sort_order", { ascending: true }).order("name");
  if (error) fail("products", error);
  const now = new Date();
  return ((data ?? []) as ProductRow[]).filter((p) => isProductLive(p, now));
}

export async function readShopConfig(): Promise<ShopConfig> {
  const access = await shopAccess();
  return { visible: access.visible, staffPreview: access.staffPreview, open: access.open };
}

export async function readShopListing(): Promise<ShopListingResult> {
  const access = await shopAccess();
  if (!access.open) return { status: "hidden" };

  const products: ShopProductSummary[] = [];
  const categories = new Map<string, string>();
  for (const p of await liveProducts()) {
    const variants = toVariants(p.product_variants);
    const price = priceSummary(variants);
    if (!price) continue; // nothing priced yet: not ready to sell
    if (p.categories) categories.set(p.categories.slug, p.categories.name);
    products.push({
      id: p.id,
      slug: p.slug,
      name: p.name,
      image: p.images?.[0] ?? null,
      category: p.categories?.name ?? null,
      categorySlug: p.categories?.slug ?? null,
      fromPrice: price.fromPrice,
      hasPriceRange: price.hasPriceRange,
      soldOut: variants.every((v) => v.maxQty < 1),
      colors: colorsOf(variants.filter((v) => v.maxQty > 0)),
    });
  }
  return {
    status: "open",
    staffPreview: access.staffPreview,
    readyInText: access.readyInText,
    products,
    categories: [...categories].map(([slug, name]) => ({ slug, name })),
  };
}

export async function readShopProduct(slug: string): Promise<ShopProductResult> {
  const access = await shopAccess();
  if (!access.open) return { status: "hidden" };
  const [p] = await liveProducts(slug);
  if (!p) return { status: "not_found" };
  const variants = toVariants(p.product_variants);
  if (!variants.length) return { status: "not_found" };
  const product: ShopProductDetail = {
    id: p.id,
    slug: p.slug,
    name: p.name,
    description: p.description,
    careInstructions: p.care_instructions,
    images: p.images ?? [],
    colorImages: parseColorImages(p.color_images, p.images ?? []),
    category: p.categories?.name ?? null,
    sizeChart: parseSizeChart(p.size_chart),
    sizeChartImage: p.size_chart_image?.trim() || null,
    variants,
  };
  return { status: "open", staffPreview: access.staffPreview, readyInText: access.readyInText, product, freeDelivery: access.freeDelivery };
}

/** Staff preview of one shop product by ID: drafts and scheduled products
 *  included. The caller must have been checked as staff already. */
export async function readShopProductPreview(id: string): Promise<ShopProductPreviewResult> {
  const { data, error } = await db().from("products").select(PRODUCT_COLUMNS).eq("id", id).maybeSingle();
  if (error) fail("preview", error);
  const p = data as ProductRow | null;
  if (!p) return { status: "not_found" };
  if (p.channel !== "shop") return { status: "not_shop", name: p.name };
  const settings = await readSettings();
  return {
    status: "ok",
    product: {
      id: p.id,
      slug: p.slug,
      name: p.name,
      description: p.description,
      careInstructions: p.care_instructions,
      images: p.images ?? [],
      colorImages: parseColorImages(p.color_images, p.images ?? []),
      category: p.categories?.name ?? null,
      sizeChart: parseSizeChart(p.size_chart),
      sizeChartImage: p.size_chart_image?.trim() || null,
      variants: toVariants(p.product_variants),
    },
    readyInText: settings.readyInText,
    state: publishState(p),
    publishAt: p.publish_at,
    shopVisible: settings.visible,
    freeDelivery: settings.freeDelivery,
  };
}

type CartVariantRow = VariantRow & {
  products: {
    id: string;
    slug: string;
    name: string;
    images: string[] | null;
    color_images: unknown;
    channel: string;
    is_published: boolean;
    publish_at: string | null;
  } | null;
};

/** Current name, price and stock for the variants in a shopper's cart. */
export async function readShopCartLines(variantIds: string[]): Promise<ShopCartResult> {
  const access = await shopAccess();
  if (!access.open) return { status: "hidden" };
  if (!variantIds.length) return { status: "open", staffPreview: access.staffPreview, lines: [], freeDelivery: access.freeDelivery };

  const { data, error } = await db()
    .from("product_variants")
    .select("id, label, size, color, color_hex, price, stock, sort_order, products!inner(id, slug, name, images, color_images, channel, is_published, publish_at)")
    .in("id", variantIds);
  if (error) fail("cart", error);

  const now = new Date();
  const lines: ShopCartServerLine[] = [];
  for (const v of (data ?? []) as CartVariantRow[]) {
    const p = v.products;
    if (!p || !isProductLive(p, now)) continue;
    const images = p.images ?? [];
    const colorImages = parseColorImages(p.color_images, images);
    lines.push({
      variantId: v.id,
      productId: p.id,
      slug: p.slug,
      name: p.name,
      variantLabel: v.label,
      unitPrice: Number(v.price),
      image: colorImageFor(colorImages, v.color ?? "") ?? images[0] ?? null,
      maxQty: variantMaxQty(v.stock),
    });
  }
  return { status: "open", staffPreview: access.staffPreview, lines, freeDelivery: access.freeDelivery };
}

/** Sitemap entries: nothing while the shop is hidden. */
export async function readSitemapShopPaths(): Promise<string[]> {
  const settings = await readSettings();
  if (!settings.visible) return [];
  const paths = ["/shop", ...(settings.hasPolicies ? ["/shop/policies"] : [])];
  for (const p of await liveProducts()) {
    if (toVariants(p.product_variants).length) paths.push(`/shop/${p.slug}`);
  }
  return paths;
}
