import { describe, expect, it } from "vitest";
import {
  MAX_PROOF_BYTES,
  canSubmitPayment,
  canViewOrder,
  checkProofUpload,
  checkoutFieldErrors,
  checkoutReady,
  checkoutSchema,
  feeLabel,
  isProofPathForOrder,
  normalizeMobile,
  orderAccessSchema,
  orderSteps,
  orderTotals,
  parsePaymentQrs,
  paymentDetailsSchema,
  placeOrderFailure,
  placeOrderMessage,
  proofPath,
  type CheckoutOptions,
} from "./shop-order-rules";

const VARIANT = "11111111-2222-4333-8444-555555555555";
const AREA = "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee";
const ORDER = "99999999-8888-4777-8666-555555555555";
const FILE = "12345678-1234-4234-8234-123456789012";
const ASSET = "0f0f0f0f-1111-4222-8333-444444444444";

const pickupOrder = {
  customer_name: "Ana Reyes",
  mobile: "0917 123 4567",
  email: " Ana@Example.com ",
  fulfilment: "pickup",
  consent: true,
  items: [{ variantId: VARIANT, quantity: 2 }],
};
const address = { street: "12 Mabini St", barangay: "Balibago", city: "Angeles", province: "Pampanga", zip: "2009" };

describe("checkout form", () => {
  it("accepts a pickup order and tidies the email and mobile", () => {
    const parsed = checkoutSchema.parse(pickupOrder);
    expect(parsed.email).toBe("ana@example.com");
    expect(parsed.mobile).toBe("09171234567");
  });

  it("needs an area and a full Philippine address for delivery", () => {
    const missing = checkoutSchema.safeParse({ ...pickupOrder, fulfilment: "delivery" });
    expect(missing.success).toBe(false);
    if (!missing.success) {
      const errors = checkoutFieldErrors(missing.error);
      expect(errors["delivery_area_id"]).toBe("Choose a delivery area.");
      expect(errors["address"]).toBe("Enter your delivery address.");
    }
    const badZip = checkoutSchema.safeParse({ ...pickupOrder, fulfilment: "delivery", delivery_area_id: AREA, address: { ...address, zip: "20" } });
    expect(badZip.success).toBe(false);
    if (!badZip.success) expect(checkoutFieldErrors(badZip.error)["address.zip"]).toBe("Enter a 4-digit ZIP code.");
    expect(checkoutSchema.safeParse({ ...pickupOrder, fulfilment: "delivery", delivery_area_id: AREA, address }).success).toBe(true);
  });

  it("refuses a missing consent tick, a bad mobile, a bad email and an empty cart", () => {
    const parsed = checkoutSchema.safeParse({ ...pickupOrder, consent: false, mobile: "12345", email: "nope", items: [] });
    expect(parsed.success).toBe(false);
    if (!parsed.success) {
      const errors = checkoutFieldErrors(parsed.error);
      expect(Object.keys(errors).sort()).toEqual(["consent", "email", "items", "mobile"]);
    }
  });

  it("refuses more than 99 of one item", () => {
    expect(checkoutSchema.safeParse({ ...pickupOrder, items: [{ variantId: VARIANT, quantity: 100 }] }).success).toBe(false);
  });

  it("reads Philippine mobile numbers in their usual forms", () => {
    expect(normalizeMobile("+63 917 123 4567")).toBe("09171234567");
    expect(normalizeMobile("639171234567")).toBe("09171234567");
    expect(normalizeMobile("0917-123-4567")).toBe("09171234567");
    expect(normalizeMobile("0288881234")).toBeNull();
  });
});

describe("checkout availability", () => {
  const qr = { method: "gcash" as const, assetId: ASSET, accountName: "TEST" };
  const area = { id: AREA, name: "Pampanga", fee: 120, daysText: null };
  const options = (o: Partial<CheckoutOptions>): CheckoutOptions => ({ pickupEnabled: false, pickupLabel: "Pick up in Angeles", areas: [], qrs: [], freeDelivery: null, ...o });

  it("is closed without a payment QR", () => {
    expect(checkoutReady(options({ pickupEnabled: true, areas: [area] }))).toBe(false);
  });
  it("is closed with a QR but neither pickup nor an active delivery area", () => {
    expect(checkoutReady(options({ qrs: [qr] }))).toBe(false);
  });
  it("is open with a QR and pickup, or a QR and a delivery area", () => {
    expect(checkoutReady(options({ qrs: [qr], pickupEnabled: true }))).toBe(true);
    expect(checkoutReady(options({ qrs: [qr], areas: [area] }))).toBe(true);
  });
  it("keeps only well-formed QR entries, one per payment method", () => {
    expect(
      parsePaymentQrs([
        { method: "gcash", assetId: ASSET, accountName: " TEST " },
        { method: "gcash", assetId: ASSET, accountName: "again" },
        { method: "cash", assetId: ASSET },
        { method: "maya", assetId: "not-an-id" },
        "junk",
      ]),
    ).toEqual([{ method: "gcash", assetId: ASSET, accountName: "TEST" }]);
    expect(parsePaymentQrs({})).toEqual([]);
  });
});

describe("totals shown before paying", () => {
  it("adds the delivery fee to the subtotal", () => {
    expect(orderTotals(1400, 120)).toEqual({ subtotal: 1400, deliveryFee: 120, total: 1520 });
  });
  it("keeps centavos exact", () => {
    expect(orderTotals(449.5, 0.1).total).toBe(449.6);
  });
  it("shows pickup and free delivery as Free, and a fee in pesos", () => {
    expect(feeLabel(0)).toBe("Free");
    expect(feeLabel(120)).toBe("₱120");
  });
});

describe("status steps", () => {
  const states = (s: ReturnType<typeof orderSteps>) => (s ?? []).map((x) => `${x.label}:${x.state}`);

  it("starts at To pay, with Ready for pickup as the third step of a pickup order", () => {
    expect(states(orderSteps("to_pay", "pickup"))).toEqual(["To pay:current", "Paid:upcoming", "Ready for pickup:upcoming", "Completed:upcoming"]);
  });
  it("uses Shipped as the third step of a delivery order", () => {
    expect(states(orderSteps("shipped", "delivery"))).toEqual(["To pay:done", "Paid:done", "Shipped:current", "Completed:upcoming"]);
  });
  it("marks every step done when completed", () => {
    expect(states(orderSteps("completed", "pickup")).every((s) => s.endsWith(":done"))).toBe(true);
  });
  it("has no steps for a cancelled order", () => {
    expect(orderSteps("cancelled", "delivery")).toBeNull();
  });
});

describe("who may open an order", () => {
  const order = { userId: "user-1", email: "Ana@Example.com" };
  it("lets the signed-in customer who placed it in", () => {
    expect(canViewOrder(order, { userId: "user-1" })).toBe(true);
  });
  it("lets a guest in with the order's email, whatever the letter case", () => {
    expect(canViewOrder({ ...order, userId: null }, { userId: null, email: " ana@example.COM " })).toBe(true);
  });
  it("refuses another customer, a wrong email and no email", () => {
    expect(canViewOrder(order, { userId: "user-2" })).toBe(false);
    expect(canViewOrder(order, { userId: null, email: "other@example.com" })).toBe(false);
    expect(canViewOrder({ userId: null, email: "" }, { userId: null, email: "" })).toBe(false);
  });
  it("accepts only references shaped like SHOP-2026-0001", () => {
    expect(orderAccessSchema.parse({ reference: " shop-2026-0001 " }).reference).toBe("SHOP-2026-0001");
    expect(orderAccessSchema.safeParse({ reference: "EQ-2026-0001" }).success).toBe(false);
  });
});

describe("payment screenshot rules", () => {
  it("takes JPG, PNG and WEBP up to 8 MB", () => {
    expect(checkProofUpload({ size: 1000, type: "image/jpeg" })).toEqual({ ok: true, ext: "jpg", contentType: "image/jpeg" });
    expect(checkProofUpload({ size: MAX_PROOF_BYTES, type: "image/webp" }).ok).toBe(true);
    expect(checkProofUpload({ size: 1000, type: "image/png" }).ok).toBe(true);
  });
  it("refuses other file types, empty files and files over 8 MB", () => {
    expect(checkProofUpload({ size: 1000, type: "application/pdf" }).ok).toBe(false);
    expect(checkProofUpload({ size: 1000, type: "image/svg+xml" }).ok).toBe(false);
    expect(checkProofUpload({ size: 0, type: "image/png" }).ok).toBe(false);
    expect(checkProofUpload({ size: MAX_PROOF_BYTES + 1, type: "image/png" }).ok).toBe(false);
  });
  it("accepts only a path the server made for that order", () => {
    const path = proofPath(ORDER, FILE, "png");
    expect(path).toBe(`${ORDER}/${FILE}.png`);
    expect(isProofPathForOrder(path, ORDER)).toBe(true);
    expect(isProofPathForOrder(path, VARIANT)).toBe(false);
    expect(isProofPathForOrder(`${ORDER}/../${VARIANT}/${FILE}.png`, ORDER)).toBe(false);
    expect(isProofPathForOrder(`${ORDER}/${FILE}.svg`, ORDER)).toBe(false);
  });
  it("is taken only while the order is To pay", () => {
    expect(canSubmitPayment("to_pay")).toBe(true);
    for (const s of ["paid", "ready_for_pickup", "shipped", "completed", "cancelled"] as const) expect(canSubmitPayment(s)).toBe(false);
  });
  it("needs a plain payment reference number", () => {
    expect(paymentDetailsSchema.parse({ paymentReference: " 1234 567 890 " }).paymentReference).toBe("1234 567 890");
    expect(paymentDetailsSchema.safeParse({ paymentReference: "12" }).success).toBe(false);
    expect(paymentDetailsSchema.safeParse({ paymentReference: "<b>1234</b>" }).success).toBe(false);
  });
});

describe("why an order was refused", () => {
  it("names sold out, unavailable item and unavailable area, and keeps the cart", () => {
    expect(placeOrderFailure(`insufficient_stock:${VARIANT}`)).toEqual({ status: "sold_out", variantId: VARIANT });
    expect(placeOrderFailure(`item_unavailable:${VARIANT}`)).toEqual({ status: "item_unavailable", variantId: VARIANT });
    expect(placeOrderFailure("delivery_area_unavailable")).toEqual({ status: "area_unavailable" });
    expect(placeOrderFailure("something else")).toEqual({ status: "failed" });
    expect(placeOrderMessage({ status: "sold_out", variantId: VARIANT }, "Tee")).toContain('"Tee" just sold out');
    expect(placeOrderMessage({ status: "item_unavailable", variantId: null })).toContain("One of your items is no longer available");
    expect(placeOrderMessage({ status: "area_unavailable" })).toContain("can't deliver to that area");
    for (const r of [{ status: "sold_out", variantId: null }, { status: "failed" }] as const) {
      expect(placeOrderMessage(r)).toContain("Your cart is still here");
    }
  });
});
