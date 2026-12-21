import { createFileRoute } from "@tanstack/react-router";
import { ShopError } from "@/components/shop/ShopParts";
import { ShopTrackPage } from "@/components/site/pages/ShopTrack";
import { pageHead } from "@/lib/seo";
import { shopConfigQuery } from "@/lib/shop/shop.queries";

export const Route = createFileRoute("/shop/track")({
  loader: ({ context }) => context.queryClient.ensureQueryData(shopConfigQuery("public")),
  head: () =>
    pageHead({
      title: "Track your order | Craft Shop by Craft & Cling",
      description: "Find your Craft Shop order with its reference and your email address.",
      path: "/shop/track",
      noindex: true,
    }),
  component: ShopTrackPage,
  errorComponent: ShopError,
});
