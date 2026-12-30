import { useEffect, useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { adminSaveProduct, adminListCategories } from "@/lib/admin.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { MediaPicker } from "@/components/admin/craft-studio/MediaPicker";
import { Trash2, Plus, ArrowUp, ArrowDown, ImagePlus, ExternalLink } from "lucide-react";
import { toast } from "sonner";
import { resolvePublicAssets } from "@/lib/storefront/assets.functions";
import { isReservedProductSlug } from "@/lib/admin.schemas";
import { colorImageFor, isoToManilaInput, manilaInputToIso, parseColorImages, parseSizeChart, type SizeChartRow } from "@/lib/shop/shop-rules";
import { ProductCostingPanel } from "@/components/admin/costing/ProductCostingPanel";

type Variant = {
  id?: string;
  label: string;
  price: number;
  stock: number;
  sort_order: number;
  size?: string | null;
  color?: string | null;
  color_hex?: string | null;
};
type VariantColor = { name: string; hex: string | null };
type Channel = "shop" | "project";
const HEX_PATTERN = /^#[0-9A-Fa-f]{6}$/;
type Initial = {
  id?: string;
  slug?: string;
  name?: string;
  description?: string | null;
  care_instructions?: string | null;
  category_id?: string | null;
  base_price?: number;
  images?: string[];
  color_images?: unknown;
  tags?: string[];
  is_featured?: boolean;
  is_published?: boolean;
  channel?: string;
  publish_at?: string | null;
  size_chart?: unknown;
  size_chart_image?: string | null;
  product_variants?: Variant[];
} | null;

type SaveMode = "close" | "continue";

const ARCHIVED_TAG = "archived";

export function ProductForm({
  initial,
  onSaved,
  onCancel,
}: {
  initial: Initial;
  onSaved: (id: string, mode: SaveMode) => void;
  onCancel?: () => void;
}) {
  const save = useServerFn(adminSaveProduct);
  const fetchCats = useServerFn(adminListCategories);
  const qc = useQueryClient();
  const { data: categories = [] } = useQuery({
    queryKey: ["admin", "catalog", "categories"],
    queryFn: () => fetchCats(),
  });

  const initialTags = initial?.tags ?? [];
  const initialStatus: "active" | "archived" = initialTags.includes(ARCHIVED_TAG) ? "archived" : "active";

  const [form, setForm] = useState({
    slug: initial?.slug ?? "",
    name: initial?.name ?? "",
    description: initial?.description ?? "",
    care_instructions: initial?.care_instructions ?? "",
    category_id: initial?.category_id ?? "",
    base_price: initial?.base_price ?? 0,
    tags: initialTags.filter((t) => t !== ARCHIVED_TAG).join(", "),
    is_featured: initial?.is_featured ?? false,
    // New products start as drafts in Craft Shop.
    is_published: initial?.is_published ?? false,
    channel: (initial?.id ? (initial.channel === "shop" ? "shop" : "project") : "shop") as Channel,
    publish_at: isoToManilaInput(initial?.publish_at),
    status: initialStatus,
  });
  const [sizeChart, setSizeChart] = useState<SizeChartRow[]>(() => parseSizeChart(initial?.size_chart) ?? []);
  const [sizeChartImage, setSizeChartImage] = useState<string | null>(initial?.size_chart_image || null);
  const [images, setImages] = useState<string[]>(initial?.images ?? []);
  const [colorImages, setColorImages] = useState<Record<string, string>>(() => parseColorImages(initial?.color_images, initial?.images ?? []));
  const [variants, setVariants] = useState<Variant[]>(
    initial?.product_variants?.length
      ? initial.product_variants
      : [{ label: "Default", price: 0, stock: 0, sort_order: 0 }],
  );
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);

  // Auto-derive slug from name for new products.
  useEffect(() => {
    if (!initial?.id && form.name && !form.slug) {
      setForm((f) => ({
        ...f,
        slug: form.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""),
      }));
    }
  }, [form.name, form.slug, initial?.id]);

  // Mark dirty on any state change after mount.
  useEffect(() => {
    setDirty(true);
  }, [form, images, colorImages, variants, sizeChart, sizeChartImage]);
  // Reset dirty flag once on mount.
  useEffect(() => {
    setDirty(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Warn on browser navigation with unsaved changes.
  useEffect(() => {
    if (!dirty) return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [dirty]);

  const patchField = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) =>
    setForm((f) => ({ ...f, [key]: value }));

  const invalidateCatalog = () => {
    qc.invalidateQueries({ queryKey: ["admin", "catalog", "products"] });
    qc.invalidateQueries({ queryKey: ["admin", "catalog", "product"] });
    // Legacy admin keys (still referenced from list page).
    qc.invalidateQueries({ queryKey: ["admin:products"] });
    qc.invalidateQueries({ queryKey: ["admin:product"] });
    // Storefront caches.
    qc.invalidateQueries({ queryKey: ["products"] });
    qc.invalidateQueries({ queryKey: ["product"] });
    qc.invalidateQueries({ queryKey: ["product:related"] });
    qc.invalidateQueries({ queryKey: ["catalog", "products"] });
    qc.invalidateQueries({ queryKey: ["catalog", "featured"] });
  };

  const submit = async (e: React.FormEvent, mode: SaveMode) => {
    e.preventDefault();
    if (!form.name.trim()) {
      toast.error("Name is required");
      return;
    }
    if (!form.slug.trim()) {
      toast.error("Slug is required");
      return;
    }
    if (isReservedProductSlug(form.slug)) {
      toast.error("That slug is used by a shop page", { description: "Please choose another slug." });
      return;
    }
    for (const v of variants) {
      if (!v.label.trim()) {
        toast.error("Every variant needs a label");
        return;
      }
      if (v.color_hex?.trim() && !HEX_PATTERN.test(v.color_hex.trim())) {
        toast.error("Colour swatch must look like #1C242C", { description: `Check variant "${v.label}".` });
        return;
      }
    }
    if (form.publish_at && !manilaInputToIso(form.publish_at)) {
      toast.error("Go live on is not a valid date and time");
      return;
    }
    setSaving(true);
    try {
      const cleanTags = form.tags.split(",").map((s) => s.trim()).filter(Boolean);
      const isArchived = form.status === "archived";
      const finalTags = isArchived
        ? [...cleanTags.filter((t) => t !== ARCHIVED_TAG), ARCHIVED_TAG]
        : cleanTags.filter((t) => t !== ARCHIVED_TAG);
      const finalPublished = isArchived ? false : form.is_published;
      const colorNames = new Set(variantColors.map((color) => color.name.toLowerCase()));
      const cleanColorImages = Object.fromEntries(
        Object.entries(colorImages).filter(([name, image]) => colorNames.has(name.trim().toLowerCase()) && images.includes(image)),
      );

      const result = await save({
        data: {
          id: initial?.id,
          slug: form.slug,
          name: form.name,
          description: form.description || null,
          care_instructions: form.care_instructions || null,
          category_id: form.category_id || null,
          base_price: Number(form.base_price),
          images,
          tags: finalTags,
          is_featured: finalPublished ? form.is_featured : false,
          is_published: finalPublished,
          channel: form.channel,
          publish_at: form.publish_at ? manilaInputToIso(form.publish_at) : null,
          size_chart: sizeChart
            .map((r) => ({ size: r.size.trim(), chest: r.chest.trim(), length: r.length.trim() }))
            .filter((r) => r.size),
          size_chart_image: sizeChartImage,
          ...(form.channel === "shop" ? { color_images: cleanColorImages } : {}),
          variants: variants.map((v, i) => ({
            ...v,
            price: Number(v.price),
            stock: Number(v.stock),
            sort_order: i,
            size: v.size?.trim() || null,
            color: v.color?.trim() || null,
            color_hex: v.color_hex?.trim() || null,
          })),
        },
      });
      toast.success("Product saved");
      setDirty(false);
      invalidateCatalog();
      onSaved(result.id, mode);
    } catch (err: any) {
      toast.error("Could not save product", { description: err?.message });
    } finally {
      setSaving(false);
    }
  };

  const requestCancel = () => {
    if (dirty && !confirm("Discard unsaved changes?")) return;
    onCancel?.();
  };

  const moveVariant = (idx: number, dir: -1 | 1) => {
    const j = idx + dir;
    if (j < 0 || j >= variants.length) return;
    const next = variants.slice();
    [next[idx], next[j]] = [next[j], next[idx]];
    setVariants(next);
  };

  // The staff preview shows the last saved version, drafts and scheduled products included.
  const previewId = initial?.id && initial.channel === "shop" ? initial.id : null;
  const patchVariant = (idx: number, patch: Partial<Variant>) =>
    setVariants((prev) => prev.map((x, i) => (i === idx ? { ...x, ...patch } : x)));

  const variantColors = useMemo(() => {
    const seen = new Map<string, VariantColor>();
    for (const variant of variants) {
      const name = variant.color?.trim() ?? "";
      if (!name || seen.has(name.toLowerCase())) continue;
      const hex = variant.color_hex?.trim() ?? "";
      seen.set(name.toLowerCase(), { name, hex: HEX_PATTERN.test(hex) ? hex : null });
    }
    return [...seen.values()];
  }, [variants]);

  return (
    <form onSubmit={(e) => submit(e, "close")} className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-display text-3xl">
          {initial?.id ? "Edit pre-made product" : "New pre-made product"}
        </h1>
        <div className="flex flex-wrap gap-2">
          {onCancel && (
            <Button type="button" variant="outline" onClick={requestCancel} disabled={saving}>
              Cancel
            </Button>
          )}
          {previewId ? (
            <Button asChild type="button" variant="outline" title="Opens the last saved version in a new tab">
              <Link to="/portal-admin/products/$id/preview" params={{ id: previewId }} target="_blank">
                <ExternalLink className="mr-1 h-4 w-4" /> Preview
              </Link>
            </Button>
          ) : (
            <Button
              type="button"
              variant="outline"
              disabled
              title={form.channel === "shop" ? "Save the product first to preview it" : "Preview is for Craft Shop products"}
            >
              <ExternalLink className="mr-1 h-4 w-4" /> Preview
            </Button>
          )}
          <Button
            type="button"
            variant="outline"
            disabled={saving}
            onClick={(e) => submit(e as any, "continue")}
          >
            {saving ? "Saving…" : "Save and continue editing"}
          </Button>
          <Button type="submit" disabled={saving} className="border-2 border-ink bg-ink font-bold text-cream hover:bg-magenta hover:border-magenta">
            {saving ? "Saving…" : "Save"}
          </Button>
        </div>
      </div>

      <div className="grid gap-4 rounded-lg border-2 border-ink bg-cream p-5 md:grid-cols-2">
        <div>
          <Label>Name</Label>
          <Input required value={form.name} onChange={(e) => patchField("name", e.target.value)} className="border-2 border-ink" />
        </div>
        <div>
          <Label>Slug</Label>
          <Input required value={form.slug} onChange={(e) => patchField("slug", e.target.value)} className="border-2 border-ink" />
        </div>
        <div className="md:col-span-2">
          <Label>Description</Label>
          <Textarea value={form.description ?? ""} onChange={(e) => patchField("description", e.target.value)} className="border-2 border-ink" rows={4} />
        </div>
        <div className="md:col-span-2">
          <Label>Care / application</Label>
          <Textarea value={form.care_instructions ?? ""} onChange={(e) => patchField("care_instructions", e.target.value)} className="border-2 border-ink" />
        </div>
        <div>
          <Label>Category</Label>
          <select
            value={form.category_id ?? ""}
            onChange={(e) => patchField("category_id", e.target.value)}
            className="mt-1 w-full rounded-md border-2 border-ink bg-cream px-3 py-2 text-sm"
          >
            <option value="">— none —</option>
            {categories.map((c: any) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </div>
        <div>
          <Label>Base price (₱)</Label>
          <Input type="number" step="0.01" value={form.base_price} onChange={(e) => patchField("base_price", +e.target.value as any)} className="border-2 border-ink" />
        </div>
        <div className="md:col-span-2">
          <Label>Tags (comma-separated)</Label>
          <Input value={form.tags} onChange={(e) => patchField("tags", e.target.value)} className="border-2 border-ink" placeholder="e.g. summer, new" />
        </div>

        <div className="md:col-span-2 grid gap-4 rounded-md border-2 border-ink/10 bg-white p-4 md:grid-cols-3">
          <div>
            <Label>Status</Label>
            <select
              value={form.status}
              onChange={(e) => patchField("status", e.target.value as "active" | "archived")}
              className="mt-1 w-full rounded-md border-2 border-ink bg-cream px-3 py-2 text-sm"
            >
              <option value="active">Active</option>
              <option value="archived">Archived (hidden)</option>
            </select>
            <p className="mt-1 text-xs text-muted-foreground">
              Archived products stay editable but never appear on the storefront.
            </p>
          </div>
          <div className="flex flex-col justify-center gap-1">
            <div className="flex items-center gap-3">
              <Switch checked={form.is_published} onCheckedChange={(v) => patchField("is_published", v)} disabled={form.status === "archived"} />
              <Label>Live on storefront</Label>
            </div>
            <p className="text-xs text-muted-foreground">Turn off to save as a draft.</p>
          </div>
          <div className="flex flex-col justify-center gap-1">
            <div className="flex items-center gap-3">
              <Switch checked={form.is_featured} onCheckedChange={(v) => patchField("is_featured", v)} disabled={form.status === "archived" || !form.is_published} />
              <Label>Show in Popular Designs</Label>
            </div>
            <p className="text-xs text-muted-foreground">
              Adds this product to the homepage “Popular Designs” section.
            </p>
          </div>
          <div>
            <Label htmlFor="product-channel">Sell in</Label>
            <select
              id="product-channel"
              value={form.channel}
              onChange={(e) => patchField("channel", e.target.value as Channel)}
              className="mt-1 w-full rounded-md border-2 border-ink bg-cream px-3 py-2 text-sm"
            >
              <option value="shop">Craft Shop</option>
              <option value="project">Project catalogue</option>
            </select>
            <p className="mt-1 text-xs text-muted-foreground">
              Craft Shop sells at a fixed price. Project catalogue products are not shown in the shop.
            </p>
          </div>
          <div className="md:col-span-2">
            <Label htmlFor="product-publish-at">Go live on (Manila time, optional)</Label>
            <div className="mt-1 flex flex-wrap items-center gap-2">
              <Input
                id="product-publish-at"
                type="datetime-local"
                value={form.publish_at}
                onChange={(e) => patchField("publish_at", e.target.value)}
                className="w-auto border-2 border-ink"
              />
              {form.publish_at && (
                <Button type="button" size="sm" variant="ghost" onClick={() => patchField("publish_at", "")}>
                  Clear
                </Button>
              )}
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              With Live on, the product appears on its own at this time. Leave empty to go live as soon as Live is on.
            </p>
          </div>
        </div>
      </div>

      <ImagesEditor images={images} onChange={setImages} />

      {form.channel === "shop" && <SizeChartEditor rows={sizeChart} onChange={setSizeChart} />}
      {form.channel === "shop" && <SizeChartImageField value={sizeChartImage} onChange={setSizeChartImage} />}

      <div className="rounded-lg border-2 border-ink bg-cream p-5">
        <div className="mb-3 flex items-center justify-between">
          <div className="text-sm font-bold uppercase tracking-widest">Variants</div>
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="border-2 border-ink"
            onClick={() => setVariants((v) => [...v, { label: "", price: 0, stock: 0, sort_order: v.length }])}
          >
            <Plus className="mr-1 h-3 w-3" /> Add variant
          </Button>
        </div>
        <div className="space-y-2">
          {variants.map((v, idx) => (
            <div key={v.id ?? `new-${idx}`} className="rounded-md border-2 border-ink/10 bg-white p-2">
              <div className="grid grid-cols-1 items-end gap-2 sm:grid-cols-[64px_minmax(0,1fr)_110px_90px_40px]">
              <div className="flex gap-1">
                <Button type="button" size="icon" variant="ghost" onClick={() => moveVariant(idx, -1)} aria-label="Move up"><ArrowUp className="h-4 w-4" /></Button>
                <Button type="button" size="icon" variant="ghost" onClick={() => moveVariant(idx, 1)} aria-label="Move down"><ArrowDown className="h-4 w-4" /></Button>
              </div>
              <div>
                <Label className="text-xs">Label</Label>
                <Input placeholder="e.g. Black / 2XL" value={v.label} onChange={(e) => patchVariant(idx, { label: e.target.value })} className="border-2 border-ink" />
              </div>
              <div>
                <Label className="text-xs">Price (₱)</Label>
                <Input type="number" step="0.01" min="0" value={v.price} onChange={(e) => patchVariant(idx, { price: +e.target.value })} className="border-2 border-ink" />
              </div>
              <div>
                <Label className="text-xs">Stock</Label>
                <Input type="number" min="0" value={v.stock} onChange={(e) => patchVariant(idx, { stock: +e.target.value })} className="border-2 border-ink" />
              </div>
              <Button
                type="button"
                size="icon"
                variant="ghost"
                aria-label="Delete variant"
                onClick={() => {
                  if (variants.length === 1) {
                    toast.error("A product needs at least one variant");
                    return;
                  }
                  if (!confirm(`Delete variant "${v.label || "(unnamed)"}"?`)) return;
                  setVariants((prev) => prev.filter((_, i) => i !== idx));
                }}
              >
                <Trash2 className="h-4 w-4" />
              </Button>
              </div>
              <div className="mt-2 grid gap-2 pl-[72px] sm:grid-cols-[110px_minmax(0,1fr)_minmax(0,1fr)]">
                <div>
                  <Label className="text-xs">Size</Label>
                  <Input placeholder="e.g. 2XL" maxLength={40} value={v.size ?? ""} onChange={(e) => patchVariant(idx, { size: e.target.value })} className="border-2 border-ink" />
                </div>
                <div>
                  <Label className="text-xs">Colour name</Label>
                  <Input placeholder="e.g. Black" maxLength={40} value={v.color ?? ""} onChange={(e) => patchVariant(idx, { color: e.target.value })} className="border-2 border-ink" />
                </div>
                <div>
                  <Label className="text-xs">Colour swatch</Label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      aria-label="Pick colour swatch"
                      value={HEX_PATTERN.test(v.color_hex ?? "") ? (v.color_hex as string) : "#ffffff"}
                      onChange={(e) => patchVariant(idx, { color_hex: e.target.value })}
                      className="h-9 w-10 shrink-0 cursor-pointer rounded border-2 border-ink bg-white p-0.5"
                    />
                    <Input placeholder="#1C242C" maxLength={7} value={v.color_hex ?? ""} onChange={(e) => patchVariant(idx, { color_hex: e.target.value })} className="border-2 border-ink font-mono" />
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {form.channel === "shop" && (
        <ColorImagesEditor colors={variantColors} images={images} value={colorImages} onChange={setColorImages} />
      )}

      {/* Private costing: renders nothing for staff without costing access. */}
      <ProductCostingPanel productId={initial?.id} basePrice={Number(form.base_price) || 0} variants={variants} onUsePrice={(idx, price) => patchVariant(idx, { price })} />
    </form>
  );
}

// ---------------------------------------------------------------------------
// Colour photos (Craft Shop products): one gallery photo per colour.
// ---------------------------------------------------------------------------

function ColorImagesEditor({
  colors,
  images,
  value,
  onChange,
}: {
  colors: VariantColor[];
  images: string[];
  value: Record<string, string>;
  onChange: (next: Record<string, string>) => void;
}) {
  const assetIds = useMemo(() => images.filter(isAssetRef).map(assetIdFromRef), [images]);
  const resolveFn = useServerFn(resolvePublicAssets);
  const { data: resolved } = useQuery({
    queryKey: ["admin", "catalog", "product-images", assetIds],
    queryFn: () => resolveFn({ data: { ids: assetIds } }),
    enabled: assetIds.length > 0,
    staleTime: 5 * 60_000,
  });
  const urlByAsset = useMemo(() => {
    const map = new Map<string, string>();
    for (const asset of resolved?.assets ?? []) if (asset?.url) map.set(asset.id, asset.url);
    return map;
  }, [resolved]);

  const setPhoto = (name: string, photo: string | null) => {
    const next = Object.fromEntries(
      Object.entries(value).filter(([key]) => key.trim().toLowerCase() !== name.trim().toLowerCase()),
    );
    if (photo) next[name] = photo;
    onChange(next);
  };

  return (
    <div className="rounded-lg border-2 border-ink bg-cream p-5">
      <div className="text-sm font-bold uppercase tracking-widest">Photo for each colour</div>
      <p className="mt-1 text-xs text-muted-foreground">
        Pick the photo shoppers see when they choose this colour. Add the photos under Images first.
      </p>
      {colors.length === 0 && (
        <p className="mt-4 rounded border-2 border-dashed border-ink/20 p-4 text-sm text-muted-foreground">
          Add a colour name to your variants to match photos to colours.
        </p>
      )}
      {images.length === 0 && (
        <p className="mt-4 rounded border-2 border-dashed border-ink/20 p-4 text-sm text-muted-foreground">
          Add photos under Images first.
        </p>
      )}
      {colors.length > 0 && images.length > 0 && (
        <div className="mt-4 space-y-3">
          {colors.map((color) => {
            const mapped = colorImageFor(value, color.name);
            const selected = mapped && images.includes(mapped) ? mapped : null;
            return (
              <div key={color.name.toLowerCase()} className="rounded-md border-2 border-ink/10 bg-white p-3">
                <div className="mb-3 flex items-center gap-2">
                  <span
                    className="size-5 rounded-full border border-ink/25 bg-white"
                    style={color.hex ? { backgroundColor: color.hex } : undefined}
                  />
                  <span className="text-sm font-bold">{color.name}</span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {images.map((entry, idx) => {
                    const url = isAssetRef(entry) ? urlByAsset.get(assetIdFromRef(entry)) ?? "" : entry;
                    const active = selected === entry;
                    return (
                      <button
                        key={`${entry}-${idx}`}
                        type="button"
                        aria-label={`${color.name}: photo ${idx + 1}`}
                        aria-pressed={active}
                        onClick={() => setPhoto(color.name, active ? null : entry)}
                        className={`grid size-14 place-items-center overflow-hidden rounded border-2 bg-white text-xs text-muted-foreground ${
                          active ? "border-ink" : "border-ink/15 hover:border-ink"
                        }`}
                      >
                        {url ? <img src={url} alt="" className="h-full w-full object-cover" /> : "…"}
                      </button>
                    );
                  })}
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    aria-pressed={!selected}
                    onClick={() => setPhoto(color.name, null)}
                    className={`h-14 border-2 ${selected ? "border-ink/20" : "border-ink"}`}
                  >
                    None
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Size chart editor (Craft Shop products): rows of size / chest / length.
// ---------------------------------------------------------------------------

function SizeChartEditor({ rows, onChange }: { rows: SizeChartRow[]; onChange: (next: SizeChartRow[]) => void }) {
  const patch = (idx: number, change: Partial<SizeChartRow>) =>
    onChange(rows.map((r, i) => (i === idx ? { ...r, ...change } : r)));
  const move = (idx: number, dir: -1 | 1) => {
    const j = idx + dir;
    const a = rows[idx];
    const b = rows[j];
    if (!a || !b) return;
    const next = rows.slice();
    next[idx] = b;
    next[j] = a;
    onChange(next);
  };
  return (
    <div className="rounded-lg border-2 border-ink bg-cream p-5">
      <div className="mb-3 flex items-center justify-between gap-3">
        <div>
          <div className="text-sm font-bold uppercase tracking-widest">Size chart</div>
          <div className="text-xs text-muted-foreground">
            Shown behind the “Size chart” link on the shop page. Measured flat, in inches. Leave empty for no chart.
          </div>
        </div>
        <Button
          type="button"
          size="sm"
          variant="outline"
          className="border-2 border-ink"
          disabled={rows.length >= 40}
          onClick={() => onChange([...rows, { size: "", chest: "", length: "" }])}
        >
          <Plus className="mr-1 h-3 w-3" /> Add size
        </Button>
      </div>
      {rows.length === 0 ? (
        <div className="rounded border-2 border-dashed border-ink/20 p-4 text-center text-sm text-muted-foreground">
          No size chart yet.
        </div>
      ) : (
        <div className="space-y-2">
          {rows.map((r, idx) => (
            <div key={idx} className="grid grid-cols-1 items-center gap-2 sm:grid-cols-[64px_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_40px]">
              <div className="flex gap-1">
                <Button type="button" size="icon" variant="ghost" onClick={() => move(idx, -1)} aria-label="Move size up"><ArrowUp className="h-4 w-4" /></Button>
                <Button type="button" size="icon" variant="ghost" onClick={() => move(idx, 1)} aria-label="Move size down"><ArrowDown className="h-4 w-4" /></Button>
              </div>
              <Input aria-label="Size" placeholder="Size, e.g. 2XL" maxLength={40} value={r.size} onChange={(e) => patch(idx, { size: e.target.value })} className="border-2 border-ink" />
              <Input aria-label="Chest" placeholder="Chest, e.g. 24" maxLength={40} value={r.chest} onChange={(e) => patch(idx, { chest: e.target.value })} className="border-2 border-ink" />
              <Input aria-label="Length" placeholder="Length, e.g. 30" maxLength={40} value={r.length} onChange={(e) => patch(idx, { length: e.target.value })} className="border-2 border-ink" />
              <Button type="button" size="icon" variant="ghost" aria-label="Remove size" onClick={() => onChange(rows.filter((_, i) => i !== idx))}>
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Images editor — mixes MediaPicker (Asset IDs) and legacy raw URLs.
// ---------------------------------------------------------------------------

const ASSET_PREFIX = "asset:";
function isAssetRef(value: string) {
  return value.startsWith(ASSET_PREFIX);
}
function assetIdFromRef(value: string) {
  return value.slice(ASSET_PREFIX.length);
}

// ---------------------------------------------------------------------------
// Size chart picture (Craft Shop products): one image reference, stored in
// the same format as an entry in Images.
// ---------------------------------------------------------------------------

function SizeChartImageField({ value, onChange }: { value: string | null; onChange: (next: string | null) => void }) {
  const assetId = value && isAssetRef(value) ? assetIdFromRef(value) : null;
  const resolveFn = useServerFn(resolvePublicAssets);
  const { data: resolved, isSuccess } = useQuery({
    queryKey: ["admin", "catalog", "product-images", [assetId]],
    queryFn: () => resolveFn({ data: { ids: assetId ? [assetId] : [] } }),
    enabled: !!assetId,
    staleTime: 5 * 60_000,
  });
  const url = assetId ? (resolved?.assets ?? []).find((a) => a?.id === assetId)?.url ?? "" : value ?? "";
  const pick = (v: { assetId?: string | null } | null) => {
    if (v?.assetId) onChange(`${ASSET_PREFIX}${v.assetId}`);
  };
  return (
    <div className="rounded-lg border-2 border-ink bg-cream p-5">
      <div className="text-sm font-bold uppercase tracking-widest">Size chart picture</div>
      <div className="text-xs text-muted-foreground">
        Optional. Upload your size chart as a picture. It shows in the Size chart pop-up, above the table if you fill one in.
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        {value && (
          <div className="grid h-24 w-24 shrink-0 place-items-center overflow-hidden rounded border bg-white text-xs text-muted-foreground">
            {url ? <img src={url} alt="Size chart picture" className="h-full w-full object-contain" /> : "…"}
          </div>
        )}
        <MediaPicker value={null} onChange={pick}>
          <Button type="button" variant="outline" className="border-2 border-ink">
            <ImagePlus className="mr-1 h-4 w-4" /> {value ? "Replace" : "Add from library"}
          </Button>
        </MediaPicker>
        {value && (
          <Button type="button" variant="ghost" onClick={() => onChange(null)}>
            <Trash2 className="mr-1 h-4 w-4" /> Remove
          </Button>
        )}
      </div>
      {assetId && isSuccess && !url && (
        <p className="mt-2 text-sm font-bold text-destructive">
          Buyers can't see this picture: mark it "show on the website" in the Media Library.
        </p>
      )}
    </div>
  );
}

function ImagesEditor({
  images,
  onChange,
}: {
  images: string[];
  onChange: (next: string[]) => void;
}) {
  // Resolve any asset:<id> refs to signed URLs for preview.
  const assetIds = useMemo(
    () => images.filter(isAssetRef).map(assetIdFromRef),
    [images],
  );
  const resolveFn = useServerFn(resolvePublicAssets);
  const { data: resolved } = useQuery({
    queryKey: ["admin", "catalog", "product-images", assetIds],
    queryFn: () => resolveFn({ data: { ids: assetIds } }),
    enabled: assetIds.length > 0,
    staleTime: 5 * 60_000,
  });
  const urlByAsset = useMemo(() => {
    const map = new Map<string, string>();
    for (const a of resolved?.assets ?? []) if (a?.url) map.set(a.id, a.url);
    return map;
  }, [resolved]);

  const move = (idx: number, dir: -1 | 1) => {
    const j = idx + dir;
    if (j < 0 || j >= images.length) return;
    const next = images.slice();
    [next[idx], next[j]] = [next[j], next[idx]];
    onChange(next);
  };

  return (
    <div className="rounded-lg border-2 border-ink bg-cream p-5">
      <div className="mb-3 flex items-center justify-between">
        <div>
          <div className="text-sm font-bold uppercase tracking-widest">Images</div>
          <div className="text-xs text-muted-foreground">
            The first image is the primary. Drag order with the arrows.
          </div>
        </div>
        <MediaPicker
          value={null}
          onChange={(v) => {
            if (v?.assetId) onChange([...images, `${ASSET_PREFIX}${v.assetId}`]);
          }}
        >
          <Button type="button" variant="outline" className="border-2 border-ink">
            <ImagePlus className="mr-1 h-4 w-4" /> Add from library
          </Button>
        </MediaPicker>
      </div>

      {images.length === 0 ? (
        <div className="rounded border-2 border-dashed border-ink/20 p-6 text-center text-sm text-muted-foreground">
          No images yet. Add one from the media library.
        </div>
      ) : (
        <div className="grid gap-2 sm:grid-cols-2">
          {images.map((entry, idx) => {
            const url = isAssetRef(entry) ? urlByAsset.get(assetIdFromRef(entry)) ?? "" : entry;
            const isPrimary = idx === 0;
            return (
              <div key={`${entry}-${idx}`} className="flex items-center gap-3 rounded border-2 border-ink/10 bg-white p-2">
                <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded border">
                  {url ? (
                    <img src={url} alt="" className="h-full w-full object-cover" />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-xs text-muted-foreground">…</div>
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="truncate font-mono text-xs">{entry}</div>
                  {isPrimary && (
                    <div className="mt-1 inline-block rounded bg-magenta px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-widest text-cream">
                      Primary
                    </div>
                  )}
                </div>
                <div className="flex gap-1">
                  <Button type="button" size="icon" variant="ghost" aria-label="Move up" onClick={() => move(idx, -1)}><ArrowUp className="h-4 w-4" /></Button>
                  <Button type="button" size="icon" variant="ghost" aria-label="Move down" onClick={() => move(idx, 1)}><ArrowDown className="h-4 w-4" /></Button>
                  <Button type="button" size="icon" variant="ghost" aria-label="Remove image" onClick={() => onChange(images.filter((_, i) => i !== idx))}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}