import { createFileRoute } from "@tanstack/react-router";
import { ShopError } from "@/components/shop/ShopParts";
import { ShopListingPage, type ShopFilter } from "@/components/site/pages/ShopListing";
import { pageHead } from "@/lib/seo";
import { shopListingQuery } from "@/lib/shop/shop.queries";

const text = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim().slice(0, 80) : undefined);

export const Route = createFileRoute("/shop/")({
  validateSearch: (search: Record<string, unknown>): ShopFilter => {
    const category = text(search["category"]);
    const q = text(search["q"]);
    return { ...(category ? { category } : {}), ...(q ? { q } : {}) };
  },
  // The first answer is always a visitor's; staff get theirs once signed in.
  loader: ({ context }) => context.queryClient.ensureQueryData(shopListingQuery("public")),
  head: ({ loaderData }) =>
    pageHead({
      title: "Craft Shop: ready-made designs | Craft & Cling",
      description: "Ready-made designs from Craft & Cling, printed in Angeles, Pampanga. Pick up or have them delivered.",
      path: "/shop",
      noindex: loaderData?.status !== "open",
    }),
  component: ShopRoute,
  errorComponent: ShopError,
});

function ShopRoute() {
  const filter = Route.useSearch();
  const navigate = Route.useNavigate();
  return <ShopListingPage filter={filter} onFilter={(next) => void navigate({ search: next, replace: true })} />;
}
