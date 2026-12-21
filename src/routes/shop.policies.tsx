import { createFileRoute } from "@tanstack/react-router";
import { ShopError } from "@/components/shop/ShopParts";
import { ShopPoliciesPage } from "@/components/site/pages/ShopPolicies";
import { pageHead } from "@/lib/seo";
import { shopPoliciesQuery } from "@/lib/shop/shop.queries";

export const Route = createFileRoute("/shop/policies")({
  // The first answer is always a visitor's; staff get theirs once signed in.
  loader: ({ context }) => context.queryClient.ensureQueryData(shopPoliciesQuery("public")),
  head: ({ loaderData }) =>
    pageHead({
      title: "Delivery, exchanges and refunds | Craft Shop by Craft & Cling",
      description: "How Craft Shop orders from Craft & Cling are delivered, exchanged and refunded, with our business details.",
      path: "/shop/policies",
      noindex: loaderData?.status !== "open",
    }),
  component: ShopPoliciesPage,
  errorComponent: ShopError,
});
