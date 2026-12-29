import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { StorefrontThemeScope } from "@/components/site/StorefrontThemeScope";
import { ShopProductView } from "@/components/site/pages/ShopProduct";
import { adminPreviewShopProduct } from "@/lib/shop/shop-admin.functions";
import { formatManilaShort } from "@/lib/shop/shop-rules";

// Staff-only preview of a Craft Shop product, drafts and scheduled ones
// included. The data comes from a staff-checked server function, and the
// page never adds to the cart or places an order.
export const Route = createFileRoute("/_authenticated/portal-admin/products/$id_/preview")({
  head: () => ({ meta: [{ title: "Product preview — Admin" }, { name: "robots", content: "noindex, nofollow" }] }),
  component: ProductPreview,
});

function ProductPreview() {
  const { id } = Route.useParams();
  const fetchPreview = useServerFn(adminPreviewShopProduct);
  const query = useQuery({
    queryKey: ["admin", "catalog", "product-preview", id],
    queryFn: () => fetchPreview({ data: { id } }),
    retry: false,
  });

  const back = (
    <div className="flex flex-wrap gap-2">
      <Link to="/portal-admin/products/$id" params={{ id }}>
        <Button variant="outline">Back to editing</Button>
      </Link>
      <Link to="/portal-admin/products">
        <Button variant="ghost">All products</Button>
      </Link>
    </div>
  );

  if (query.isLoading) {
    return (
      <div className="flex items-center gap-2 p-8 text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" /> Loading preview…
      </div>
    );
  }
  const data = query.data;
  if (query.isError || !data || data.status !== "ok") {
    const message = query.isError
      ? "The preview could not be loaded. Please try again."
      : data?.status === "not_shop"
        ? `“${data.name}” is a project catalogue product. Preview is for Craft Shop products.`
        : "This product was not found. It may have been deleted.";
    return (
      <div className="mx-auto max-w-lg space-y-4 p-8 text-center">
        <h1 className="text-2xl font-bold">No preview</h1>
        <p className="text-sm text-muted-foreground">{message}</p>
        <div className="flex justify-center">{back}</div>
      </div>
    );
  }

  const status =
    data.state === "draft"
      ? "This product is a draft. Shoppers cannot see it until Live is switched on."
      : data.state === "scheduled"
        ? `Scheduled. It goes live on its own on ${formatManilaShort(data.publishAt ?? "")} (Manila time).`
        : data.shopVisible
          ? "This product is live in the shop."
          : "This product is set live, but the shop itself is still hidden from the public.";

  return (
    <div>
      <div role="status" className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border-2 border-amber-400 bg-amber-50 px-4 py-3">
        <div>
          <div className="font-bold text-amber-900">Preview, not live</div>
          <p className="text-sm text-amber-900/80">
            {status} This shows the last saved version; adding to cart is switched off here.
          </p>
          {data.product.variants.length === 0 && (
            <p className="mt-1 text-sm font-semibold text-amber-900">
              No variant has a price above ₱0 yet, so shoppers would not be able to buy it.
            </p>
          )}
        </div>
        {back}
      </div>
      <StorefrontThemeScope className="overflow-hidden rounded-lg border bg-background">
        <ShopProductView key={data.product.id} product={data.product} readyInText={data.readyInText} staffPreview={false} freeDelivery={data.freeDelivery} preview />
      </StorefrontThemeScope>
    </div>
  );
}
