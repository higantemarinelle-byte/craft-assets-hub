import { describe, expect, it } from "vitest";
import {
  allowedNextStatuses,
  businessRows,
  canMoveOrder,
  deliveryAreaSchema,
  isStatusEmailStatus,
  parseBusiness,
  settingsFieldErrors,
  shopSettingsSchema,
  statusChangeSchema,
  hasPolicies,
  parsePolicies,
  visibilityWarnings,
} from "./shop-admin-rules";

const ID = "99999999-8888-4777-8666-555555555555";
const ASSET = "0f0f0f0f-1111-4222-8333-444444444444";

describe("allowed status moves", () => {
  it("lets a To pay order be marked paid or cancelled only", () => {
    expect(allowedNextStatuses("to_pay", "pickup")).toEqual(["paid", "cancelled"]);
    expect(canMoveOrder("to_pay", "shipped", "delivery")).toBe(false);
    expect(canMoveOrder("to_pay", "completed", "pickup")).toBe(false);
  });
  it("moves a paid pickup order to Ready for pickup, never Shipped", () => {
    expect(canMoveOrder("paid", "ready_for_pickup", "pickup")).toBe(true);
    expect(canMoveOrder("paid", "shipped", "pickup")).toBe(false);
  });
  it("moves a paid delivery order to Shipped, never Ready for pickup", () => {
    expect(canMoveOrder("paid", "shipped", "delivery")).toBe(true);
    expect(canMoveOrder("paid", "ready_for_pickup", "delivery")).toBe(false);
  });
  it("allows cancelling until the order is shipped or closed", () => {
    expect(canMoveOrder("paid", "cancelled", "delivery")).toBe(true);
    expect(canMoveOrder("ready_for_pickup", "cancelled", "pickup")).toBe(true);
    expect(canMoveOrder("shipped", "cancelled", "delivery")).toBe(false);
  });
  it("allows nothing after Completed or Cancelled", () => {
    expect(allowedNextStatuses("completed", "pickup")).toEqual([]);
    expect(allowedNextStatuses("cancelled", "delivery")).toEqual([]);
  });
  it("needs a courier and tracking number to mark shipped", () => {
    expect(statusChangeSchema.safeParse({ id: ID, to: "shipped" }).success).toBe(false);
    expect(statusChangeSchema.safeParse({ id: ID, to: "shipped", courier: "TEST", trackingNumber: " " }).success).toBe(false);
    expect(statusChangeSchema.safeParse({ id: ID, to: "shipped", courier: "TEST", trackingNumber: "T1" }).success).toBe(true);
    expect(statusChangeSchema.safeParse({ id: ID, to: "paid" }).success).toBe(true);
  });
  it("emails the customer only for Paid, Ready for pickup and Shipped", () => {
    expect(["paid", "ready_for_pickup", "shipped"].every(isStatusEmailStatus)).toBe(true);
    expect(["to_pay", "completed", "cancelled"].some(isStatusEmailStatus)).toBe(false);
  });
});

describe("shop settings", () => {
  it("needs a minimum order above 0 before free delivery can be offered", () => {
    const off = shopSettingsSchema.safeParse({ ...base, freeDeliveryEnabled: true, freeDeliveryMin: null });
    expect(off.success).toBe(false);
    if (!off.success) expect(settingsFieldErrors(off.error)["freeDeliveryMin"]).toBe("Enter a minimum order above 0 to offer free delivery.");
    expect(shopSettingsSchema.safeParse({ ...base, freeDeliveryEnabled: true, freeDeliveryMin: 0 }).success).toBe(false);
    expect(shopSettingsSchema.safeParse({ ...base, freeDeliveryEnabled: true, freeDeliveryMin: Number.NaN }).success).toBe(false);
    expect(shopSettingsSchema.safeParse({ ...base, freeDeliveryEnabled: true, freeDeliveryMin: 1500 }).success).toBe(true);
    // Switched off: the minimum may be empty, but never 0 or below.
    expect(shopSettingsSchema.safeParse({ ...base, freeDeliveryMin: null }).success).toBe(true);
    expect(shopSettingsSchema.safeParse({ ...base, freeDeliveryMin: 0 }).success).toBe(false);
  });
  it("keeps the free delivery headline to 80 and the small line to 120 characters", () => {
    expect(shopSettingsSchema.safeParse({ ...base, freeDeliveryTitle: "x".repeat(80), freeDeliveryNote: "x".repeat(120) }).success).toBe(true);
    expect(shopSettingsSchema.safeParse({ ...base, freeDeliveryTitle: "x".repeat(81) }).success).toBe(false);
    expect(shopSettingsSchema.safeParse({ ...base, freeDeliveryNote: "x".repeat(121) }).success).toBe(false);
  });

  const base = {
    shopVisible: false,
    pickupEnabled: true,
    pickupLabel: "Pick up in Angeles",
    readyInText: "",
    paymentQrs: [{ method: "gcash", assetId: ASSET, accountName: "TEST" }],
    areas: [{ name: "Pampanga", fee: 0, daysText: "", isActive: false }],
    freeDeliveryEnabled: false,
    freeDeliveryMin: null,
    freeDeliveryTitle: "",
    freeDeliveryNote: "",
    policies: { delivery: "", exchanges: "", refunds: "" },
    business: { name: "", address: "", mobile: "", dti: "", tin: "" },
  };

  it("accepts the starting settings with areas off at fee 0", () => {
    expect(shopSettingsSchema.safeParse(base).success).toBe(true);
  });
  it("refuses to switch an area on while its fee is 0", () => {
    const parsed = shopSettingsSchema.safeParse({ ...base, areas: [{ name: "Pampanga", fee: 0, isActive: true }] });
    expect(parsed.success).toBe(false);
    if (!parsed.success) expect(settingsFieldErrors(parsed.error)["areas.0.isActive"]).toBe("Enter a fee above 0 before switching this area on.");
  });
  it("allows an area on with a fee above 0, and refuses negative or odd fees", () => {
    expect(deliveryAreaSchema.safeParse({ name: "Pampanga", fee: 120, isActive: true }).success).toBe(true);
    expect(deliveryAreaSchema.safeParse({ name: "Pampanga", fee: -1, isActive: false }).success).toBe(false);
    expect(deliveryAreaSchema.safeParse({ name: "Pampanga", fee: 1.234, isActive: false }).success).toBe(false);
    expect(deliveryAreaSchema.safeParse({ name: "Pampanga", fee: Number.NaN, isActive: false }).success).toBe(false);
    expect(deliveryAreaSchema.safeParse({ name: " ", fee: 10, isActive: false }).success).toBe(false);
  });
  it("needs a picture and an account name for each QR, one per method", () => {
    expect(shopSettingsSchema.safeParse({ ...base, paymentQrs: [{ method: "bank", assetId: "", accountName: "TEST" }] }).success).toBe(false);
    expect(shopSettingsSchema.safeParse({ ...base, paymentQrs: [{ method: "bank", assetId: ASSET, accountName: "" }] }).success).toBe(false);
    expect(shopSettingsSchema.safeParse({ ...base, paymentQrs: [{ method: "cash", assetId: ASSET, accountName: "TEST" }] }).success).toBe(false);
    const twice = { method: "maya", assetId: ASSET, accountName: "TEST" };
    expect(shopSettingsSchema.safeParse({ ...base, paymentQrs: [twice, twice] }).success).toBe(false);
  });
  it("warns before showing a shop nobody can order from", () => {
    expect(visibilityWarnings({ qrCount: 1, pickupEnabled: true, activeAreas: 0, liveProducts: 1 })).toEqual([]);
    expect(visibilityWarnings({ qrCount: 1, pickupEnabled: false, activeAreas: 1, liveProducts: 1 })).toEqual([]);
    expect(visibilityWarnings({ qrCount: 0, pickupEnabled: false, activeAreas: 0, liveProducts: 0 })).toHaveLength(3);
  });
  it("knows when no policy has been written", () => {
    expect(hasPolicies(parsePolicies({}))).toBe(false);
    expect(hasPolicies(parsePolicies({ refunds: "   " }))).toBe(false);
    expect(hasPolicies(parsePolicies({ refunds: "TEST" }))).toBe(true);
  });
});

describe("business details on the policies page", () => {
  const business = parseBusiness({ name: " TEST Co ", dti: 123, extra: "x" });
  it("shows the public only what is filled in", () => {
    expect(businessRows(business, false)).toEqual([{ label: "Registered business name", value: "TEST Co", toAdd: false }]);
  });
  it("shows staff which details are still to add", () => {
    const rows = businessRows(business, true);
    expect(rows).toHaveLength(5);
    expect(rows.filter((r) => r.toAdd).map((r) => r.label)).toEqual(["Business address", "Mobile", "DTI number", "BIR TIN"]);
  });
});
