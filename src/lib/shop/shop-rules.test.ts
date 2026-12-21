import { describe, expect, it } from "vitest";
import {
  buyableVariants,
  canSeeShop,
  cartTotals,
  clampQty,
  isProductLive,
  lineTotal,
  parseSizeChart,
  peso,
  priceSummary,
  reconcileCart,
  reconciledTotals,
  type ShopCartItem,
  type ShopCartServerLine,
  type ShopVariant,
} from "./shop-rules";

const now = new Date("2026-12-21T08:00:00Z");
const base = { channel: "shop", is_published: true, publish_at: null as string | null };

describe("isProductLive", () => {
  it("shows a published shop product with no go-live date", () => {
    expect(isProductLive(base, now)).toBe(true);
  });
  it("hides an unpublished product", () => {
    expect(isProductLive({ ...base, is_published: false }, now)).toBe(false);
  });
  it("hides a product scheduled for later, even though it is published", () => {
    expect(isProductLive({ ...base, publish_at: "2027-01-01T00:00:00+08:00" }, now)).toBe(false);
  });
  it("shows a product whose go-live date has passed", () => {
    expect(isProductLive({ ...base, publish_at: "2026-12-21T07:59:59Z" }, now)).toBe(true);
    expect(isProductLive({ ...base, publish_at: "2026-12-21T08:00:00Z" }, now)).toBe(true);
  });
  it("never shows an old project product in the shop", () => {
    expect(isProductLive({ ...base, channel: "project" }, now)).toBe(false);
  });
  it("hides a product whose date cannot be read", () => {
    expect(isProductLive({ ...base, publish_at: "soon" }, now)).toBe(false);
  });
});

describe("canSeeShop", () => {
  it("is closed to the public while the shop is hidden, open to staff", () => {
    expect(canSeeShop(false, false)).toBe(false);
    expect(canSeeShop(false, true)).toBe(true);
    expect(canSeeShop(true, false)).toBe(true);
  });
});

describe("peso", () => {
  it("formats whole pesos without decimals", () => {
    expect(peso(700)).toBe("₱700");
    expect(peso(0)).toBe("₱0");
  });
  it("adds thousands separators", () => {
    expect(peso(1250)).toBe("₱1,250");
    expect(peso(12500)).toBe("₱12,500");
  });
  it("keeps centavos when there are any", () => {
    expect(peso(449.5)).toBe("₱449.50");
    expect(peso(1099.99)).toBe("₱1,099.99");
  });
});

describe("cart totals", () => {
  it("multiplies unit price by quantity per line", () => {
    expect(lineTotal(700, 3)).toBe(2100);
    expect(lineTotal(449.5, 3)).toBe(1348.5);
  });
  it("adds lines into a subtotal and an item count", () => {
    expect(cartTotals([{ unitPrice: 700, quantity: 2 }, { unitPrice: 450, quantity: 1 }])).toEqual({ count: 3, subtotal: 1850 });
    expect(cartTotals([])).toEqual({ count: 0, subtotal: 0 });
  });
  it("does not drift on centavo prices", () => {
    expect(cartTotals([{ unitPrice: 0.1, quantity: 3 }, { unitPrice: 0.2, quantity: 1 }]).subtotal).toBe(0.5);
  });
  it("keeps a quantity between 1 and what is left, never above 99", () => {
    expect(clampQty(5, 3)).toBe(3);
    expect(clampQty(0, 3)).toBe(1);
    expect(clampQty(500, 1000)).toBe(99);
    expect(clampQty(Number.NaN, 4)).toBe(1);
  });
});

const variant = (over: Partial<ShopVariant>): ShopVariant => ({
  id: "v", label: "2XL", size: "2XL", color: null, colorHex: null, price: 700, maxQty: 5, ...over,
});

describe("variants", () => {
  it("offers only priced, in-stock variants", () => {
    const list = [variant({ id: "a" }), variant({ id: "b", maxQty: 0 }), variant({ id: "c", price: 0 })];
    expect(buyableVariants(list).map((v) => v.id)).toEqual(["a"]);
  });
  it("shows the lowest in-stock price and whether prices differ", () => {
    expect(priceSummary([variant({ price: 700 }), variant({ price: 550, maxQty: 0 }), variant({ price: 800 })])).toEqual({
      fromPrice: 700,
      hasPriceRange: true,
    });
    expect(priceSummary([variant({ price: 700 })])).toEqual({ fromPrice: 700, hasPriceRange: false });
    expect(priceSummary([variant({ price: 0 })])).toBeNull();
  });
});

describe("parseSizeChart", () => {
  it("reads a list of sizes and ignores anything else", () => {
    expect(parseSizeChart([{ size: "2XL", chest: 26, length: "32" }, { chest: 1 }, "x"])).toEqual([
      { size: "2XL", chest: "26", length: "32" },
    ]);
    expect(parseSizeChart(null)).toBeNull();
    expect(parseSizeChart({ size: "L" })).toBeNull();
  });
});

describe("reconcileCart", () => {
  const item: ShopCartItem = {
    variantId: "v1", productId: "p1", slug: "tee", name: "Old name", variantLabel: "2XL", unitPrice: 1, image: null, quantity: 4,
  };
  const server: ShopCartServerLine = {
    variantId: "v1", productId: "p1", slug: "tee", name: "T-shirt", variantLabel: "2XL", unitPrice: 700, image: null, maxQty: 10,
  };
  it("uses the shop's price and name, not the saved ones", () => {
    const [line] = reconcileCart([item], [server]);
    expect(line).toMatchObject({ name: "T-shirt", unitPrice: 700, quantity: 4, state: "ok", priceChanged: true });
    expect(reconciledTotals([line!])).toEqual({ count: 4, subtotal: 2800 });
  });
  it("lowers the quantity to what is left", () => {
    const [line] = reconcileCart([item], [{ ...server, maxQty: 2 }]);
    expect(line).toMatchObject({ quantity: 2, state: "reduced" });
  });
  it("leaves out of the total anything that can no longer be bought", () => {
    const lines = reconcileCart([item, { ...item, variantId: "gone" }], [{ ...server, maxQty: 0 }]);
    expect(lines.map((l) => l.state)).toEqual(["unavailable", "unavailable"]);
    expect(reconciledTotals(lines)).toEqual({ count: 0, subtotal: 0 });
  });
});
