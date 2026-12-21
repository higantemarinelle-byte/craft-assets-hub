import { createFileRoute } from "@tanstack/react-router";
import { ShopError } from "@/components/shop/ShopParts";
import { ShopCheckoutPage } from "@/components/site/pages/ShopCheckout";
import { pageHead } from "@/lib/seo";
import { shopConfigQuery } from "@/lib/shop/shop.queries";

export const Route = createFileRoute("/shop/checkout")({
  loader: ({ context }) => context.queryClient.ensureQueryData(shopConfigQuery("public")),
  head: () =>
    pageHead({
      title: "Checkout | Craft Shop by Craft & Cling",
      description: "Choose pickup or delivery and see your full total before you pay by QR.",
      path: "/shop/checkout",
      noindex: true,
    }),
  component: ShopCheckoutPage,
  errorComponent: ShopError,
});
