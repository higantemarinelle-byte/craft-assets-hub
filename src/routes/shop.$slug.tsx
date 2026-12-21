import { createFileRoute } from "@tanstack/react-router";
import { ShopError, ShopProductNotFound } from "@/components/shop/ShopParts";
import { ShopProductPage } from "@/components/site/pages/ShopProduct";
import { pageHead } from "@/lib/seo";
import { shopProductQuery } from "@/lib/shop/shop.queries";

export const Route = createFileRoute("/shop/$slug")({
  // The first answer is always a visitor's; staff get theirs once signed in.
  loader: ({ context, params }) => context.queryClient.ensureQueryData(shopProductQuery(params.slug, "public")),
  head: ({ loaderData, params }) => {
    const product = loaderData?.status === "open" ? loaderData.product : null;
    return pageHead({
      title: product ? `${product.name} | Craft Shop by Craft & Cling` : "Craft Shop | Craft & Cling",
      description:
        product?.description?.slice(0, 155) ||
        (product ? `${product.name}, a ready-made design from Craft & Cling in Angeles, Pampanga.` : "Ready-made designs from Craft & Cling."),
      path: `/shop/${params.slug}`,
      noindex: !product,
    });
  },
  component: ShopProductRoute,
  errorComponent: ShopError,
  notFoundComponent: ShopProductNotFound,
});

function ShopProductRoute() {
  const { slug } = Route.useParams();
  return <ShopProductPage slug={slug} />;
}
