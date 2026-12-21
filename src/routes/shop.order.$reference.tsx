import { createFileRoute } from "@tanstack/react-router";
import { ShopError } from "@/components/shop/ShopParts";
import { ShopOrderPage } from "@/components/site/pages/ShopOrder";
import { pageHead } from "@/lib/seo";
import { shopConfigQuery } from "@/lib/shop/shop.queries";

export const Route = createFileRoute("/shop/order/$reference")({
  // Only whether the shop is open is read here. The order itself is read in
  // the browser, where the signed-in customer or the guest's email is known.
  loader: ({ context }) => context.queryClient.ensureQueryData(shopConfigQuery("public")),
  head: ({ params }) =>
    pageHead({
      title: "Your order | Craft Shop by Craft & Cling",
      description: "Your Craft Shop order: status, items, total and how to pay.",
      path: `/shop/order/${params.reference}`,
      noindex: true,
    }),
  component: ShopOrderRoute,
  errorComponent: ShopError,
});

function ShopOrderRoute() {
  const { reference } = Route.useParams();
  return <ShopOrderPage reference={reference} />;
}
