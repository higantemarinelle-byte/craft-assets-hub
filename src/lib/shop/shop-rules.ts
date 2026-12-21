// Craft Shop rules shared by the server and the pages. Pure: no database,
// no browser APIs. Prices are Philippine pesos.

export const SHOP_SLUG_PATTERN = /^[a-z0-9](?:[a-z0-9-]{0,118}[a-z0-9])?$/;
export const MAX_LINE_QTY = 99;
export const MAX_CART_LINES = 50;

// ---------- who may see what ----------

/** The shop is open to a visitor when it is switched on, or the visitor is staff. */
export function canSeeShop(shopVisible: boolean, isStaff: boolean): boolean {
  return shopVisible || isStaff;
}

/** A product is live when it is a shop product, published, and its
 *  "go live on" date is empty or has passed. */
export function isProductLive(
  product: { channel: string; is_published: boolean; publish_at: string | null },
  now: Date = new Date(),
): boolean {
  if (product.channel !== "shop" || !product.is_published) return false;
  if (!product.publish_at) return true;
  const at = Date.parse(product.publish_at);
  return Number.isFinite(at) && at <= now.getTime();
}

// ---------- money ----------

const toCentavos = (n: number) => Math.round(n * 100);

/** ₱700, ₱1,250, ₱449.50 */
export function peso(amount: number): string {
  const centavos = toCentavos(Number.isFinite(amount) ? amount : 0);
  const whole = centavos % 100 === 0;
  return `₱${(centavos / 100).toLocaleString("en-PH", {
    minimumFractionDigits: whole ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

export function lineTotal(unitPrice: number, quantity: number): number {
  return (toCentavos(unitPrice) * quantity) / 100;
}

export function cartTotals(lines: ReadonlyArray<{ unitPrice: number; quantity: number }>): {
  count: number;
  subtotal: number;
} {
  let count = 0;
  let centavos = 0;
  for (const line of lines) {
    count += line.quantity;
    centavos += toCentavos(line.unitPrice) * line.quantity;
  }
  return { count, subtotal: centavos / 100 };
}

/** A whole quantity between 1 and what can be bought (never above 99). */
export function clampQty(quantity: number, maxQty: number): number {
  const max = Math.max(1, Math.min(MAX_LINE_QTY, Math.floor(maxQty)));
  const q = Number.isFinite(quantity) ? Math.floor(quantity) : 1;
  return Math.min(max, Math.max(1, q));
}

// ---------- products ----------

export type ShopVariant = {
  id: string;
  label: string;
  size: string | null;
  color: string | null;
  colorHex: string | null;
  price: number;
  /** How many can be bought now; 0 means sold out. */
  maxQty: number;
};

export type ShopColor = { name: string; hex: string | null };

export type ShopProductSummary = {
  id: string;
  slug: string;
  name: string;
  image: string | null;
  category: string | null;
  categorySlug: string | null;
  fromPrice: number;
  hasPriceRange: boolean;
  soldOut: boolean;
  colors: ShopColor[];
};

export type SizeChartRow = { size: string; chest: string; length: string };

export type ShopProductDetail = {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  careInstructions: string | null;
  images: string[];
  category: string | null;
  sizeChart: SizeChartRow[] | null;
  /** Priced variants only; sold-out ones have maxQty 0. */
  variants: ShopVariant[];
};

export function variantMaxQty(stock: number): number {
  return Math.max(0, Math.min(MAX_LINE_QTY, Math.floor(stock)));
}

/** Variants a shopper can pick: priced and in stock. */
export function buyableVariants(variants: ReadonlyArray<ShopVariant>): ShopVariant[] {
  return variants.filter((v) => v.price > 0 && v.maxQty > 0);
}

/** Lowest price to show on a card: in-stock variants first, else any priced one. */
export function priceSummary(variants: ReadonlyArray<ShopVariant>): { fromPrice: number; hasPriceRange: boolean } | null {
  const priced = variants.filter((v) => v.price > 0);
  if (!priced.length) return null;
  const buyable = buyableVariants(priced);
  const prices = (buyable.length ? buyable : priced).map((v) => v.price);
  const min = Math.min(...prices);
  return { fromPrice: min, hasPriceRange: Math.max(...prices) > min };
}

export function colorsOf(variants: ReadonlyArray<ShopVariant>): ShopColor[] {
  const seen = new Map<string, ShopColor>();
  for (const v of variants) {
    if (v.color && !seen.has(v.color)) seen.set(v.color, { name: v.color, hex: v.colorHex });
  }
  return [...seen.values()];
}

/** The text on a size button: the size, or the variant's label when it has none. */
export function variantChoiceLabel(v: ShopVariant): string {
  return v.size ?? v.label;
}

/** Size chart saved as a list of { size, chest, length }; anything else is ignored. */
export function parseSizeChart(raw: unknown): SizeChartRow[] | null {
  if (!Array.isArray(raw)) return null;
  const rows: SizeChartRow[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const r = item as Record<string, unknown>;
    const cell = (v: unknown) => (typeof v === "string" || typeof v === "number" ? String(v).trim().slice(0, 40) : "");
    const size = cell(r["size"]);
    if (!size) continue;
    rows.push({ size, chest: cell(r["chest"]), length: cell(r["length"]) });
  }
  return rows.length ? rows.slice(0, 40) : null;
}

// ---------- cart ----------

export type ShopCartItem = {
  variantId: string;
  productId: string;
  slug: string;
  name: string;
  variantLabel: string;
  unitPrice: number;
  image: string | null;
  quantity: number;
};

/** What the shop says about a variant right now. */
export type ShopCartServerLine = {
  variantId: string;
  productId: string;
  slug: string;
  name: string;
  variantLabel: string;
  unitPrice: number;
  image: string | null;
  maxQty: number;
};

export type ShopCartLine = ShopCartItem & {
  /** ok: as saved. reduced: fewer left than asked. unavailable: cannot be bought now. */
  state: "ok" | "reduced" | "unavailable";
  maxQty: number;
  priceChanged: boolean;
};

/** Re-price and re-check a saved cart against the shop. Names, prices and
 *  stock always come from the shop, never from what the browser saved. */
export function reconcileCart(
  items: ReadonlyArray<ShopCartItem>,
  server: ReadonlyArray<ShopCartServerLine>,
): ShopCartLine[] {
  const byId = new Map(server.map((s) => [s.variantId, s]));
  return items.map((item) => {
    const s = byId.get(item.variantId);
    if (!s || s.maxQty < 1 || s.unitPrice <= 0) {
      return { ...item, state: "unavailable", maxQty: 0, priceChanged: false };
    }
    const quantity = clampQty(item.quantity, s.maxQty);
    return {
      variantId: s.variantId,
      productId: s.productId,
      slug: s.slug,
      name: s.name,
      variantLabel: s.variantLabel,
      unitPrice: s.unitPrice,
      image: s.image,
      quantity,
      maxQty: s.maxQty,
      state: quantity < item.quantity ? "reduced" : "ok",
      priceChanged: toCentavos(s.unitPrice) !== toCentavos(item.unitPrice),
    };
  });
}

/** Totals count only what can actually be bought. */
export function reconciledTotals(lines: ReadonlyArray<ShopCartLine>) {
  return cartTotals(lines.filter((l) => l.state !== "unavailable"));
}

// ---------- results the pages receive ----------

export type ShopConfig = { visible: boolean; staffPreview: boolean; open: boolean };

type Open = { status: "open"; staffPreview: boolean; readyInText: string };

export type ShopListingResult =
  | { status: "hidden" }
  | (Open & { products: ShopProductSummary[]; categories: Array<{ slug: string; name: string }> });

export type ShopProductResult = { status: "hidden" } | { status: "not_found" } | (Open & { product: ShopProductDetail });

export type ShopCartResult = { status: "hidden" } | { status: "open"; staffPreview: boolean; lines: ShopCartServerLine[] };
