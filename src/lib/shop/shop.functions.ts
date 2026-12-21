// Craft Shop: what the public shop pages read. Each one decides on the
// server whether the caller may see the shop (visible, or signed-in staff).

import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { MAX_CART_LINES, SHOP_SLUG_PATTERN } from "./shop-rules";
import { readShopCartLines, readShopConfig, readShopListing, readShopProduct } from "./shop.server";

export const getShopConfig = createServerFn({ method: "GET" }).handler(async () => readShopConfig());

export const getShopListing = createServerFn({ method: "GET" }).handler(async () => readShopListing());

export const getShopProduct = createServerFn({ method: "GET" })
  .inputValidator((raw: unknown) => z.object({ slug: z.string().regex(SHOP_SLUG_PATTERN) }).parse(raw))
  .handler(async ({ data }) => readShopProduct(data.slug));

export const getShopCartLines = createServerFn({ method: "POST" })
  .inputValidator((raw: unknown) =>
    z.object({ variantIds: z.array(z.string().uuid()).max(MAX_CART_LINES) }).parse(raw),
  )
  .handler(async ({ data }) => readShopCartLines(data.variantIds));
