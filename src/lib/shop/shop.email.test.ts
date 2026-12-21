import React from "react";
import { render } from "@react-email/render";
import { beforeEach, describe, expect, it, vi } from "vitest";

const sendTemplateEmail = vi.hoisted(() => vi.fn());
vi.mock("../email-templates/send-email", () => ({ sendTemplateEmail }));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: {} }));

import { template as confirmationTemplate } from "../email-templates/shop-order-confirmation";
import { template as ownerTemplate } from "../email-templates/shop-order-owner-alert";
import { TEMPLATES } from "../email-templates/registry";
import { template as statusTemplate } from "../email-templates/shop-order-status";
import { shopOrderConfirmationData, shopOrderOwnerAlertData, shopOrderStatusData } from "./shop.email";
import type { ShopOrderView } from "./shop-order-rules";
import { sendShopOrderEmails } from "./shop-orders.server";

const ORDER_ID = "99999999-8888-4777-8666-555555555555";

const order: ShopOrderView = {
  reference: "SHOP-2026-0042",
  status: "to_pay",
  placedAt: "2026-12-21T09:17:00Z",
  customerName: "TYPED-NAME",
  email: "buyer@example.com",
  mobile: "09170000001",
  fulfilment: "delivery",
  pickupLabel: "Pick up in Angeles",
  areaName: "Pampanga",
  address: { street: "TYPED-STREET", barangay: "TYPED-BARANGAY", city: "TYPED-CITY", province: "TYPED-PROVINCE", zip: "2009" },
  items: [{ name: "T-shirt with A3 front print", variant: "2XL", unitPrice: 700, quantity: 2, lineTotal: 1400 }],
  subtotal: 1400,
  deliveryFee: 120,
  total: 1520,
  paymentSubmittedAt: null,
  paymentReference: null,
  hasProof: false,
  courier: null,
  trackingNumber: null,
  history: [],
  qrs: [],
};

const TYPED = ["TYPED-", "09170000001"];

describe("shop order emails", () => {
  beforeEach(() => {
    sendTemplateEmail.mockReset();
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  it("tells the customer the reference, items, totals, area and where to pay, and nothing they typed", async () => {
    const data = shopOrderConfirmationData(order);
    const html = await render(React.createElement(confirmationTemplate.component, data));
    for (const typed of [...TYPED, "buyer@example.com"]) {
      expect(html).not.toContain(typed);
      expect(JSON.stringify(data)).not.toContain(typed);
    }
    for (const expected of ["SHOP-2026-0042", "T-shirt with A3 front print", "2XL", "₱700", "₱1,400", "Pampanga", "₱120", "₱1,520", "payment note"]) {
      expect(html).toContain(expected);
    }
    expect(html).toContain("https://craftandcling.shop/shop/order/SHOP-2026-0042");
    expect(confirmationTemplate.subject(data)).toBe("Your order SHOP-2026-0042: pay by QR to confirm – Craft & Cling");
  });

  it("shows pickup with the shop's own pickup label and no delivery fee", async () => {
    const data = shopOrderConfirmationData({ ...order, fulfilment: "pickup", areaName: null, address: null, deliveryFee: 0, total: 1400 });
    expect(data).toMatchObject({ fulfilment: "Pickup", place: "Pick up in Angeles", deliveryFee: "", total: "₱1,400" });
  });

  it("sends the owner the order facts and the admin link, to the fixed inbox", async () => {
    const data = shopOrderOwnerAlertData(order, ORDER_ID);
    const html = await render(React.createElement(ownerTemplate.component, data));
    for (const typed of TYPED) expect(html).not.toContain(typed);
    expect(html).toContain(`https://craftandcling.shop/portal-admin/shop-orders/${ORDER_ID}`);
    expect(html).toContain("₱1,520");
    expect(ownerTemplate.subject(data)).toBe("New shop order SHOP-2026-0042 – ₱1,520");
    expect(ownerTemplate.to).toBe("craftandcling.admin@gmail.com");
    expect(Object.keys(TEMPLATES)).toEqual(expect.arrayContaining(["shop-order-confirmation", "shop-order-owner-alert"]));
  });

  it("sends both once per order, keyed by the order", async () => {
    sendTemplateEmail.mockResolvedValue({ sent: true });
    await sendShopOrderEmails(ORDER_ID, order);
    expect(sendTemplateEmail).toHaveBeenCalledTimes(2);
    expect(sendTemplateEmail).toHaveBeenCalledWith(
      "shop-order-confirmation",
      "buyer@example.com",
      expect.objectContaining({ idempotencyKey: `shop-order-confirm-${ORDER_ID}`, replyTo: "craftandcling.admin@gmail.com" }),
    );
    expect(sendTemplateEmail).toHaveBeenCalledWith(
      "shop-order-owner-alert",
      "craftandcling.admin@gmail.com",
      expect.objectContaining({ idempotencyKey: `shop-order-owner-${ORDER_ID}`, replyTo: "buyer@example.com" }),
    );
  });

  it("never throws when a send fails, and still tries the other", async () => {
    sendTemplateEmail.mockRejectedValue(new Error("down"));
    await expect(sendShopOrderEmails(ORDER_ID, order)).resolves.toBeUndefined();
    expect(sendTemplateEmail).toHaveBeenCalledTimes(2);
  });

  it("tells the customer about Paid, Ready for pickup and Shipped with only order facts", async () => {
    const shipped = shopOrderStatusData({ ...order, status: "shipped", courier: "TEST Courier", trackingNumber: "TRK123" }, "shipped");
    const html = await render(React.createElement(statusTemplate.component, shipped));
    for (const typed of [...TYPED, "buyer@example.com"]) expect(html).not.toContain(typed);
    for (const expected of ["Your order is on its way", "SHOP-2026-0042", "TEST Courier", "TRK123", "https://craftandcling.shop/shop/order/SHOP-2026-0042"]) {
      expect(html).toContain(expected);
    }
    expect(statusTemplate.subject(shipped)).toBe("Your order is on its way (SHOP-2026-0042) – Craft & Cling");

    const ready = shopOrderStatusData({ ...order, courier: "TEST Courier", trackingNumber: "TRK123" }, "ready_for_pickup");
    expect(ready).toMatchObject({ headline: "Your order is ready for pickup", place: "Pick up in Angeles", courier: "", trackingNumber: "" });
    expect(shopOrderStatusData(order, "paid")).toMatchObject({ headline: "We received your payment", place: "", courier: "" });
  });
});
