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
