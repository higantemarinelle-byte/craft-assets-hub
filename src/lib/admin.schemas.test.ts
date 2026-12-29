import { describe, expect, it } from "vitest";
import { isReservedProductSlug, productColumns, productSchema, RESERVED_PRODUCT_SLUGS, variantColumns } from "./admin.schemas";
import { isProductLive, parseSizeChart, publishBadgeLabel, publishState, isoToManilaInput, manilaInputToIso } from "./shop/shop-rules";

const base = { slug: "ink-tee", name: "Ink tee", base_price: 700 };

describe("product save rules", () => {
  it("saves a new product as a draft unless Live is switched on", () => {
    expect(productSchema.parse(base).is_published).toBe(false);
    expect(productSchema.parse({ ...base, is_published: true }).is_published).toBe(true);
  });

  it("refuses the slugs the shop pages use", () => {
    expect([...RESERVED_PRODUCT_SLUGS]).toEqual(["cart", "checkout", "order", "track", "policies"]);
    for (const slug of RESERVED_PRODUCT_SLUGS) {
      expect(productSchema.safeParse({ ...base, slug }).success).toBe(false);
    }
    expect(isReservedProductSlug(" Cart ")).toBe(true);
    expect(productSchema.safeParse({ ...base, slug: "cart-tee" }).success).toBe(true);
  });

  it("needs a shop-safe slug for shop products only", () => {
    expect(productSchema.safeParse({ ...base, slug: "Ink Tee", channel: "shop" }).success).toBe(false);
    expect(productSchema.safeParse({ ...base, slug: "Ink Tee", channel: "project" }).success).toBe(true);
    expect(productSchema.safeParse({ ...base, channel: "elsewhere" }).success).toBe(false);
  });

  it("keeps a size chart in the shape the shop page reads", () => {
    const parsed = productSchema.parse({
      ...base,
      size_chart: [{ size: " 2XL ", chest: "24", length: "30" }, { size: "3XL" }],
    });
    expect(parsed.size_chart).toEqual([
      { size: "2XL", chest: "24", length: "30" },
      { size: "3XL", chest: "", length: "" },
    ]);
    expect(parseSizeChart(parsed.size_chart)).toEqual(parsed.size_chart);
    expect(productSchema.parse({ ...base, size_chart: [] }).size_chart).toBeNull();
    expect(productSchema.safeParse({ ...base, size_chart: [{ size: "", chest: "24" }] }).success).toBe(false);
  });

  it("stores the go-live time as a timestamp, or nothing when empty", () => {
    expect(productSchema.parse({ ...base, publish_at: "2027-01-01T09:00:00+08:00" }).publish_at).toBe("2027-01-01T01:00:00.000Z");
    expect(productSchema.parse({ ...base, publish_at: "" }).publish_at).toBeNull();
    expect(productSchema.safeParse({ ...base, publish_at: "next week" }).success).toBe(false);
  });

  it("checks variant size, colour and swatch", () => {
    const v = { label: "Black / 2XL", price: 700, stock: 3 };
    const parsed = productSchema.parse({ ...base, variants: [{ ...v, size: "2XL", color: " Black ", color_hex: "#1C242C" }, { ...v, color: "", color_hex: "" }] });
    expect(parsed.variants[0]).toMatchObject({ size: "2XL", color: "Black", color_hex: "#1C242C" });
    expect(parsed.variants[1]).toMatchObject({ color: null, color_hex: null });
    expect(productSchema.safeParse({ ...base, variants: [{ ...v, color_hex: "black" }] }).success).toBe(false);
  });

  it("validates colour photos and saves an empty mapping as null", () => {
    const parsed = productSchema.parse({ ...base, color_images: { " Black ": " asset:black " } });
    expect(parsed.color_images).toEqual({ Black: "asset:black" });
    expect(productSchema.parse({ ...base, color_images: {} }).color_images).toBeNull();
    expect(productSchema.parse({ ...base, color_images: null }).color_images).toBeNull();
    expect(productSchema.safeParse({ ...base, color_images: { "": "asset:black" } }).success).toBe(false);
    expect(productSchema.safeParse({ ...base, color_images: { Black: "" } }).success).toBe(false);
    const tooMany = Object.fromEntries(Array.from({ length: 31 }, (_, i) => [`Colour ${i}`, "asset:photo"]));
    expect(productSchema.safeParse({ ...base, color_images: tooMany }).success).toBe(false);
  });

  it("leaves shop fields untouched when a request does not send them", () => {
    const columns = productColumns(productSchema.parse({ ...base, id: "6c09ede3-94c5-4c13-894e-82e5ac46837d" }));
    expect(columns).not.toHaveProperty("id");
    expect(columns).not.toHaveProperty("variants");
    expect(columns).not.toHaveProperty("channel");
    expect(columns).not.toHaveProperty("publish_at");
    expect(columns).not.toHaveProperty("size_chart");
    expect(columns).not.toHaveProperty("size_chart_image");
    expect(columns).not.toHaveProperty("color_images");
    expect(productColumns(productSchema.parse({ ...base, size_chart_image: " asset:abc " }))).toMatchObject({ size_chart_image: "asset:abc" });
    expect(productColumns(productSchema.parse({ ...base, size_chart_image: "" }))).toMatchObject({ size_chart_image: null });
    expect(productSchema.safeParse({ ...base, size_chart_image: "x".repeat(501) }).success).toBe(false);
    expect(productColumns(productSchema.parse({ ...base, color_images: { Black: "asset:black" } }))).toMatchObject({ color_images: { Black: "asset:black" } });
    expect(productColumns(productSchema.parse({ ...base, color_images: {} }))).toMatchObject({ color_images: null });
    const sent = productColumns(productSchema.parse({ ...base, channel: "shop", publish_at: null, size_chart: null }));
    expect(sent).toMatchObject({ channel: "shop", publish_at: null, size_chart: null });
    const variant = productSchema.parse({ ...base, variants: [{ label: "2XL", price: 700, stock: 1 }] }).variants[0]!;
    expect(variantColumns(variant)).toEqual({ label: "2XL", price: 700, stock: 1, sort_order: 0 });
  });
});

describe("draft, scheduled and live badges", () => {
  const now = new Date("2026-12-21T04:00:00Z");
  it("is a draft whenever Live is off", () => {
    expect(publishBadgeLabel({ is_published: false, publish_at: null }, now)).toBe("Draft");
    expect(publishBadgeLabel({ is_published: false, publish_at: "2027-01-01T01:00:00Z" }, now)).toBe("Draft");
  });
  it("is scheduled when Live is on and the go-live time is ahead, in Manila time", () => {
    const p = { is_published: true, publish_at: "2026-12-31T01:00:00Z" };
    expect(publishState(p, now)).toBe("scheduled");
    expect(publishBadgeLabel(p, now)).toBe("Scheduled: 31 Dec, 9:00 am");
    expect(publishBadgeLabel({ is_published: true, publish_at: "2027-01-01T06:30:00Z" }, now)).toBe("Scheduled: 1 Jan 2027, 2:30 pm");
  });
  it("is live when Live is on and the time is empty or has passed", () => {
    expect(publishBadgeLabel({ is_published: true, publish_at: null }, now)).toBe("Live");
    expect(publishBadgeLabel({ is_published: true, publish_at: "2026-12-21T04:00:00Z" }, now)).toBe("Live");
  });
  it("agrees with what the public shop shows", () => {
    for (const publish_at of [null, "2026-12-01T00:00:00Z", "2027-01-01T01:00:00Z"]) {
      for (const is_published of [true, false]) {
        const p = { channel: "shop", is_published, publish_at };
        expect(isProductLive(p, now)).toBe(publishState(p, now) === "live");
      }
    }
  });
  it("reads and writes the go-live field in Manila time", () => {
    expect(manilaInputToIso("2027-01-01T09:00")).toBe("2027-01-01T01:00:00.000Z");
    expect(isoToManilaInput("2027-01-01T01:00:00.000Z")).toBe("2027-01-01T09:00");
    expect(manilaInputToIso("")).toBeNull();
    expect(isoToManilaInput(null)).toBe("");
  });
});
