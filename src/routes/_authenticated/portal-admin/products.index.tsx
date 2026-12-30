import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  adminListProducts,
  adminDeleteProduct,
  adminListCategories,
  adminToggleProductFlag,
  adminReorderProducts,
} from "@/lib/admin.functions";
import { useMoney } from "@/lib/format";
import { publishBadgeLabel, publishState } from "@/lib/shop/shop-rules";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { ShopImage } from "@/components/shop/ShopParts";
import { Plus, Pencil, Trash2, ArrowUp, ArrowDown, Star, Eye } from "lucide-react";
import { toast } from "sonner";
import { useMemo, useState } from "react";

export const Route = createFileRoute("/_authenticated/portal-admin/products/")({
  head: () => ({ meta: [{ title: "Pre-made Products — Admin" }, { name: "robots", content: "noindex" }] }),
  component: ProductsPage,
});

const BADGE_TONE = {
  draft: "bg-slate-100 text-slate-600",
  scheduled: "bg-amber-100 text-amber-800",
  live: "bg-emerald-100 text-emerald-800",
} as const;

function PublishBadge({ product }: { product: { is_published: boolean; publish_at: string | null } }) {
  return (
    <span className={`rounded-full px-2 py-0.5 text-xs font-semibold whitespace-nowrap ${BADGE_TONE[publishState(product)]}`}>
      {publishBadgeLabel(product)}
    </span>
  );
}

function ProductThumbnail({ product }: { product: { image?: string | null } }) {
  if (!product.image) {
    return <div className="h-10 w-10 shrink-0 rounded border bg-gradient-to-br from-cyan via-magenta to-yellow" />;
  }
  return (
    <div className="h-10 w-10 shrink-0 overflow-hidden rounded border">
      <ShopImage src={product.image} alt="" className="h-full w-full object-cover" />
    </div>
  );
}

function ProductsPage() {
  // Shown in the store currency chosen in Craft Studio.
  const money = useMoney();
  const fetchProducts = useServerFn(adminListProducts);
  const fetchCats = useServerFn(adminListCategories);
  const delProduct = useServerFn(adminDeleteProduct);
  const toggleFlag = useServerFn(adminToggleProductFlag);
  const reorder = useServerFn(adminReorderProducts);
  const qc = useQueryClient();
  const { data = [] } = useQuery({ queryKey: ["admin", "catalog", "products"], queryFn: () => fetchProducts() });
  const { data: categories = [] } = useQuery({ queryKey: ["admin", "catalog", "categories"], queryFn: () => fetchCats() });

  const [q, setQ] = useState("");
  const [catFilter, setCatFilter] = useState<string>("");
  const [statusFilter, setStatusFilter] = useState<"all" | "published" | "scheduled" | "draft" | "featured">("all");
  const [channelFilter, setChannelFilter] = useState<"" | "shop" | "project">("");

  const filtered = useMemo(() => {
    return data.filter((p: any) => {
      if (q && !p.name.toLowerCase().includes(q.toLowerCase())) return false;
      if (catFilter && p.category_id !== catFilter) return false;
      if (channelFilter && p.channel !== channelFilter) return false;
      const state = publishState(p);
      if (statusFilter === "published" && state !== "live") return false;
      if (statusFilter === "scheduled" && state !== "scheduled") return false;
      if (statusFilter === "draft" && state !== "draft") return false;
      if (statusFilter === "featured" && !p.is_featured) return false;
      return true;
    });
  }, [data, q, catFilter, statusFilter, channelFilter]);

  const invalidateAll = () => {
    qc.invalidateQueries({ queryKey: ["admin", "catalog", "products"] });
    qc.invalidateQueries({ queryKey: ["products"] });
    qc.invalidateQueries({ queryKey: ["catalog", "products"] });
    qc.invalidateQueries({ queryKey: ["catalog", "featured"] });
  };

  const onToggle = async (id: string, field: "is_featured" | "is_published", value: boolean) => {
    await toggleFlag({ data: { id, field, value } });
    invalidateAll();
  };

  const move = async (idx: number, dir: -1 | 1) => {
    // Reorder based on the full list ordering (not filtered) to keep sort_order coherent.
    const ids = data.map((p: any) => p.id);
    const realIdx = ids.indexOf(filtered[idx].id);
    const j = realIdx + dir;
    if (j < 0 || j >= ids.length) return;
    [ids[realIdx], ids[j]] = [ids[j], ids[realIdx]];
    await reorder({ data: { ids } });
    invalidateAll();
  };

  const onDelete = async (id: string) => {
    if (!confirm("Delete this product?")) return;
    await delProduct({ data: { id } });
    toast.success("Deleted");
    invalidateAll();
  };

  return (
    <div>
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Pre-made Products</h1>
          <p className="mt-1 text-sm text-slate-500">
            Manages pre-made products across the shop, category pages, and Popular Designs.
          </p>
        </div>
        <Link to="/portal-admin/products/new">
          <Button>
            <Plus className="mr-1 h-4 w-4" /> New product
          </Button>
        </Link>
      </div>

      <div className="mt-6 flex flex-wrap items-center gap-3">
        <Input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search by name…"
          className="w-full sm:w-auto sm:max-w-xs"
        />
        <select
          value={catFilter}
          onChange={(e) => setCatFilter(e.target.value)}
          className="max-w-full rounded-md border bg-white px-3 py-2 text-sm"
        >
          <option value="">All categories</option>
          {categories.map((c: any) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <select
          value={channelFilter}
          onChange={(e) => setChannelFilter(e.target.value as "" | "shop" | "project")}
          aria-label="Filter by where it is sold"
          className="max-w-full rounded-md border bg-white px-3 py-2 text-sm"
        >
          <option value="">Shop and project</option>
          <option value="shop">Craft Shop</option>
          <option value="project">Project catalogue</option>
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as any)}
          className="max-w-full rounded-md border bg-white px-3 py-2 text-sm"
        >
          <option value="all">All statuses</option>
          <option value="published">Live</option>
          <option value="scheduled">Scheduled</option>
          <option value="draft">Draft</option>
          <option value="featured">Popular designs</option>
        </select>
        <div className="ml-auto text-xs text-slate-500">
          {filtered.length} of {data.length}
        </div>
      </div>

      <div className="mt-4 space-y-3 md:hidden">
        {filtered.map((p: any, i: number) => (
          <div key={p.id} className="rounded-lg border bg-white p-4">
            <div className="flex items-start gap-3">
              <ProductThumbnail product={p} />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold">{p.name}</span>
                  <PublishBadge product={p} />
                </div>
                <div className="mt-1 break-words text-xs text-slate-500">
                  {p.channel === "shop" ? "Craft Shop" : "Project catalogue"} · /{p.slug}
                </div>
                <div className="mt-1 text-xs text-slate-500">{p.category ?? "—"}</div>
              </div>
            </div>

            <div className="mt-3 flex items-center justify-between gap-3 text-sm">
              <span className="font-semibold">{money(p.base_price)}</span>
              <span className="text-slate-500">Stock: {p.total_stock}</span>
            </div>

            <div className="mt-3 grid grid-cols-2 gap-3">
              <label htmlFor={`live-${p.id}`} className="flex min-h-11 items-center justify-between gap-2 rounded-md border px-3 py-2 text-sm font-medium">
                Live
                <Switch
                  id={`live-${p.id}`}
                  checked={p.is_published}
                  onCheckedChange={(v) => onToggle(p.id, "is_published", v)}
                  aria-label={`Live: ${p.name}`}
                />
              </label>
              <label htmlFor={`popular-${p.id}`} className="flex min-h-11 items-center justify-between gap-2 rounded-md border px-3 py-2 text-sm font-medium">
                Popular
                <Switch
                  id={`popular-${p.id}`}
                  checked={p.is_featured}
                  onCheckedChange={(v) => onToggle(p.id, "is_featured", v)}
                  aria-label={`Popular: ${p.name}`}
                />
              </label>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-2 border-t pt-3">
              {p.channel === "shop" && (
                <Link to="/portal-admin/products/$id/preview" params={{ id: p.id }}>
                  <Button variant="outline" className="h-11 px-3"><Eye className="mr-1 h-4 w-4" />Preview</Button>
                </Link>
              )}
              <Link to="/portal-admin/products/$id" params={{ id: p.id }}>
                <Button variant="outline" className="h-11 px-3"><Pencil className="mr-1 h-4 w-4" />Edit</Button>
              </Link>
              <Button variant="outline" className="h-11 px-3" onClick={() => onDelete(p.id)}>
                <Trash2 className="mr-1 h-4 w-4" />Delete
              </Button>
              <div className="ml-auto flex gap-1">
                <Button size="icon" variant="ghost" className="h-11 w-11" onClick={() => move(i, -1)} aria-label="Move up">
                  <ArrowUp className="h-4 w-4" />
                </Button>
                <Button size="icon" variant="ghost" className="h-11 w-11" onClick={() => move(i, 1)} aria-label="Move down">
                  <ArrowDown className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </div>
        ))}
        {filtered.length === 0 && (
          <div className="rounded-lg border bg-white p-10 text-center text-slate-500">No products match your filters.</div>
        )}
      </div>

      <div className="mt-4 hidden overflow-hidden rounded-lg border bg-white md:block">
        <table className="w-full text-sm">
          <thead className="bg-slate-100 text-slate-700">
            <tr>
              <th className="p-3 text-left">Order</th>
              <th className="p-3 text-left">Product</th>
              <th className="p-3 text-left">Category</th>
              <th className="p-3 text-right">Price</th>
              <th className="p-3 text-right">Stock</th>
              <th className="p-3 text-center">Live</th>
              <th className="p-3 text-center">Popular</th>
              <th className="p-3"></th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((p: any, i: number) => (
              <tr key={p.id} className="border-t">
                <td className="p-3">
                  <div className="flex gap-1">
                    <Button size="icon" variant="ghost" onClick={() => move(i, -1)} aria-label="Move up">
                      <ArrowUp className="h-4 w-4" />
                    </Button>
                    <Button size="icon" variant="ghost" onClick={() => move(i, 1)} aria-label="Move down">
                      <ArrowDown className="h-4 w-4" />
                    </Button>
                  </div>
                </td>
                <td className="p-3">
                  <div className="flex items-center gap-3">
                    <ProductThumbnail product={p} />
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold">{p.name}</span>
                        <PublishBadge product={p} />
                      </div>
                      <div className="text-xs text-slate-500">
                        {p.channel === "shop" ? "Craft Shop" : "Project catalogue"} · /{p.slug}
                      </div>
                    </div>
                  </div>
                </td>
                <td className="p-3 text-slate-500">{p.category ?? "—"}</td>
                <td className="p-3 text-right font-semibold">{money(p.base_price)}</td>
                <td className="p-3 text-right">{p.total_stock}</td>
                <td className="p-3 text-center">
                  <Switch
                    checked={p.is_published}
                    onCheckedChange={(v) => onToggle(p.id, "is_published", v)}
                    aria-label="Toggle published"
                  />
                </td>
                <td className="p-3 text-center">
                  <Switch
                    checked={p.is_featured}
                    onCheckedChange={(v) => onToggle(p.id, "is_featured", v)}
                    aria-label="Toggle featured / popular"
                  />
                </td>
                <td className="p-3">
                  <div className="flex justify-end gap-1">
                    {p.channel === "shop" && (
                      <Link to="/portal-admin/products/$id/preview" params={{ id: p.id }}>
                        <Button size="icon" variant="ghost" aria-label="Preview" title="Preview the shop page"><Eye className="h-4 w-4" /></Button>
                      </Link>
                    )}
                    <Link to="/portal-admin/products/$id" params={{ id: p.id }}>
                      <Button size="icon" variant="ghost" aria-label="Edit"><Pencil className="h-4 w-4" /></Button>
                    </Link>
                    <Button size="icon" variant="ghost" aria-label="Delete" onClick={() => onDelete(p.id)}>
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr><td colSpan={8} className="p-10 text-center text-slate-500">No products match your filters.</td></tr>
            )}
          </tbody>
        </table>
      </div>

      <p className="mt-3 text-xs text-slate-500">
        <Star className="mr-1 inline h-3 w-3" /> <b>Popular</b> shows the product in the “Popular designs” storefront section.
        <Eye className="ml-4 mr-1 inline h-3 w-3" /> <b>Live</b> makes it visible in the public shop (from its “Go live on” time, when one is set). Use the arrows to reorder.
      </p>
    </div>
  );
}
