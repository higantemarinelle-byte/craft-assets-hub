import { createFileRoute } from "@tanstack/react-router";
import { ShopError } from "@/components/shop/ShopParts";
import { ShopCartPage } from "@/components/site/pages/ShopCart";
import { pageHead } from "@/lib/seo";
import { shopConfigQuery } from "@/lib/shop/shop.queries";

export const Route = createFileRoute("/shop/cart")({
  loader: ({ context }) => context.queryClient.ensureQueryData(shopConfigQuery("public")),
  head: () =>
    pageHead({
      title: "Your cart | Craft Shop by Craft & Cling",
      description: "The Craft Shop designs you have picked.",
      path: "/shop/cart",
      noindex: true,
    }),
  component: ShopCartPage,
  errorComponent: ShopError,
});
