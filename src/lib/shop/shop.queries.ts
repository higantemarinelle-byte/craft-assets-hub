// Query options for the shop pages. The viewer is part of every key: staff
// may see the shop while it is hidden, so their answer differs from a
// visitor's and is fetched again once the browser knows who is signed in.

import { queryOptions } from "@tanstack/react-query";
import { useAuth } from "@/lib/auth";
import { getShopCartLines, getShopConfig, getShopListing, getShopProduct } from "./shop.functions";
import { SHOP_SLUG_PATTERN, type ShopProductResult } from "./shop-rules";
import { getShopCheckout, listMyShopOrders, lookupShopOrder } from "./shop-orders.functions";
import { getShopPolicies } from "./shop-admin.functions";
import { SHOP_REFERENCE_PATTERN, type ShopOrderResult } from "./shop-order-rules";

export type ShopViewer = "public" | "staff";

export function useShopViewer(): ShopViewer {
  return useAuth().isStaff ? "staff" : "public";
}

export const shopConfigQuery = (viewer: ShopViewer) =>
  queryOptions({ queryKey: ["shop", "config", viewer], queryFn: () => getShopConfig(), staleTime: 60_000 });

export const shopListingQuery = (viewer: ShopViewer) =>
  queryOptions({ queryKey: ["shop", "listing", viewer], queryFn: () => getShopListing(), staleTime: 30_000 });

export const shopProductQuery = (slug: string, viewer: ShopViewer) =>
  queryOptions({
    queryKey: ["shop", "product", slug, viewer],
    queryFn: async (): Promise<ShopProductResult> => {
      if (SHOP_SLUG_PATTERN.test(slug)) return getShopProduct({ data: { slug } });
      // An address that cannot be a product: still let the server say whether the shop is open.
      return (await getShopConfig()).open ? { status: "not_found" } : { status: "hidden" };
    },
    staleTime: 30_000,
  });

export const shopCartQuery = (variantIds: string[], viewer: ShopViewer) =>
  queryOptions({
    queryKey: ["shop", "cart", [...variantIds].sort().join(","), viewer],
    queryFn: () => getShopCartLines({ data: { variantIds } }),
    staleTime: 15_000,
  });

// ---------- checkout and orders ----------
// The signed-in customer is part of these keys: their details are prefilled
// and their own orders open without an email.

export const shopCheckoutQuery = (viewer: ShopViewer, userId: string | null) =>
  queryOptions({ queryKey: ["shop", "checkout", viewer, userId], queryFn: () => getShopCheckout(), staleTime: 15_000 });

export const shopOrderQuery = (reference: string, email: string | null, userId: string | null, viewer: ShopViewer) =>
  queryOptions({
    queryKey: ["shop", "order", reference, email, userId, viewer],
    queryFn: async (): Promise<ShopOrderResult> => {
      if (SHOP_REFERENCE_PATTERN.test(reference)) {
        return lookupShopOrder({ data: { reference, ...(email ? { email } : {}) } });
      }
      // Not an order reference: still let the server say whether the shop is open.
      return (await getShopConfig()).open ? { status: "not_found" } : { status: "hidden" };
    },
    staleTime: 15_000,
    retry: false,
  });

export const myShopOrdersQuery = (userId: string | null) =>
  queryOptions({ queryKey: ["shop", "my-orders", userId], queryFn: () => listMyShopOrders(), staleTime: 30_000 });

export const shopPoliciesQuery = (viewer: ShopViewer) =>
  queryOptions({ queryKey: ["shop", "policies", viewer], queryFn: () => getShopPolicies(), staleTime: 60_000 });
