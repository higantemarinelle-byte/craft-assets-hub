// Query options for the shop pages. The viewer is part of every key: staff
// may see the shop while it is hidden, so their answer differs from a
// visitor's and is fetched again once the browser knows who is signed in.

import { queryOptions } from "@tanstack/react-query";
import { useAuth } from "@/lib/auth";
import { getShopCartLines, getShopConfig, getShopListing, getShopProduct } from "./shop.functions";
import { SHOP_SLUG_PATTERN, type ShopProductResult } from "./shop-rules";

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
