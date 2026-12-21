// Builds the data for the two Craft Shop order emails. Pure and server-safe.
// Both are built only from what the shop itself knows: the reference, item
// names and prices from the database, totals, and the pickup label or
// delivery area name from shop settings. Nothing the buyer typed (name,
// address, mobile) is ever passed in, so checkout cannot be used to mail
// arbitrary text to another address.

import { SITE_URL } from "@/content/site";
import { peso } from "./shop-rules";
import { feeLabel, formatOrderTime, type ShopOrderView } from "./shop-order-rules";

export const SHOP_OWNER_EMAIL = "craftandcling.admin@gmail.com";

function shared(order: ShopOrderView) {
  const pickup = order.fulfilment === "pickup";
  return {
    reference: order.reference,
    items: order.items.map((i) => ({
      name: i.name,
      variant: i.variant ?? "",
      quantity: i.quantity,
      unitPrice: peso(i.unitPrice),
      lineTotal: peso(i.lineTotal),
    })),
    subtotal: peso(order.subtotal),
    deliveryFee: pickup ? "" : feeLabel(order.deliveryFee),
    total: peso(order.total),
    fulfilment: pickup ? "Pickup" : "Delivery",
    place: pickup ? order.pickupLabel : (order.areaName ?? ""),
  };
}

/** For the customer: what they ordered, what to pay and where to pay it. */
export function shopOrderConfirmationData(order: ShopOrderView) {
  return { ...shared(order), orderUrl: `${SITE_URL}/shop/order/${encodeURIComponent(order.reference)}` };
}

/** For the owner: the same order facts and a link to it in the admin. */
export function shopOrderOwnerAlertData(order: ShopOrderView, orderId: string) {
  return {
    ...shared(order),
    placedAt: formatOrderTime(order.placedAt),
    adminUrl: `${SITE_URL}/portal-admin/shop-orders/${encodeURIComponent(orderId)}`,
  };
}

const STATUS_COPY = {
  paid: { headline: "We received your payment", text: "Thank you! Your payment is confirmed and we are now making your order." },
  ready_for_pickup: { headline: "Your order is ready for pickup", text: "Your order is ready. Please bring your order reference when you pick it up." },
  shipped: { headline: "Your order is on its way", text: "We have handed your order to the courier." },
} as const;

/** For the customer when staff move an order to Paid, Ready for pickup or
 *  Shipped. Order facts and what staff entered (courier, tracking number)
 *  only; nothing the buyer typed and no staff note. */
export function shopOrderStatusData(order: ShopOrderView, status: keyof typeof STATUS_COPY) {
  const copy = STATUS_COPY[status];
  return {
    reference: order.reference,
    status,
    headline: copy.headline,
    text: copy.text,
    place: status === "ready_for_pickup" ? order.pickupLabel : "",
    courier: status === "shipped" ? (order.courier ?? "") : "",
    trackingNumber: status === "shipped" ? (order.trackingNumber ?? "") : "",
    total: peso(order.total),
    orderUrl: `${SITE_URL}/shop/order/${encodeURIComponent(order.reference)}`,
  };
}
