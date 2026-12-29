import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { MediaPicker } from "@/components/admin/craft-studio/MediaPicker";
import { FreeDeliveryBanner } from "@/components/shop/ShopParts";
import { StorefrontAssetImage } from "@/components/site/StorefrontAssetImage";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { ownerGetShopSettings, ownerSaveShopSettings } from "@/lib/shop/shop-admin.functions";
import {
  BUSINESS_FIELDS,
  FREE_DELIVERY_NOTE_MAX,
  FREE_DELIVERY_TITLE_MAX,
  POLICY_SECTIONS,
  settingsFieldErrors,
  shopSettingsSchema,
  hasPolicies,
  visibilityWarnings,
  type AdminShopSettings,
  type ShopBusiness,
  type ShopPolicies,
} from "@/lib/shop/shop-admin-rules";
import { PAYMENT_METHODS, PAYMENT_METHOD_LABELS, type PaymentMethod } from "@/lib/shop/shop-order-rules";
import { freeDeliveryTitle } from "@/lib/shop/shop-rules";

export const Route = createFileRoute("/_authenticated/portal-admin/shop-settings")({
  head: () => ({ meta: [{ title: "Shop Settings — Craft & Cling admin" }, { name: "robots", content: "noindex" }] }),
  component: ShopSettings,
});

type QrRow = { method: PaymentMethod; assetId: string; accountName: string };
type AreaRow = { key: string; id?: string; name: string; fee: string; daysText: string; isActive: boolean };
type Form = {
  shopVisible: boolean;
  pickupEnabled: boolean;
  pickupLabel: string;
  readyInText: string;
  paymentQrs: QrRow[];
  areas: AreaRow[];
  freeDeliveryEnabled: boolean;
  freeDeliveryMin: string;
  freeDeliveryTitle: string;
  freeDeliveryNote: string;
  policies: ShopPolicies;
  business: ShopBusiness;
};

const card = "rounded-lg border border-border bg-card p-5";
const errorText = "mt-1 text-sm font-bold text-destructive";

function toForm(s: AdminShopSettings): Form {
  return {
    shopVisible: s.shopVisible,
    pickupEnabled: s.pickupEnabled,
    pickupLabel: s.pickupLabel,
    readyInText: s.readyInText,
    paymentQrs: s.paymentQrs.map((q) => ({ ...q })),
    areas: s.areas.map((a, i) => ({ key: a.id ?? `saved-${i}`, ...(a.id ? { id: a.id } : {}), name: a.name, fee: String(a.fee), daysText: a.daysText, isActive: a.isActive })),
    freeDeliveryEnabled: s.freeDeliveryEnabled,
    freeDeliveryMin: s.freeDeliveryMin === null ? "" : String(s.freeDeliveryMin),
    freeDeliveryTitle: s.freeDeliveryTitle,
    freeDeliveryNote: s.freeDeliveryNote,
    policies: { ...s.policies },
    business: { ...s.business },
  };
}

const NOTE_PLACEHOLDER = "Applied automatically at checkout.";

function move<T>(list: T[], index: number, by: number): T[] {
  const to = index + by;
  if (to < 0 || to >= list.length) return list;
  const next = [...list];
  const [item] = next.splice(index, 1);
  if (item !== undefined) next.splice(to, 0, item);
  return next;
}

function ShopSettings() {
  const qc = useQueryClient();
  const getFn = useServerFn(ownerGetShopSettings);
  const saveFn = useServerFn(ownerSaveShopSettings);
  const { data, isLoading, error } = useQuery({ queryKey: ["shop-admin", "settings"], queryFn: () => getFn(), retry: false });
  const [form, setForm] = useState<Form | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [newKey, setNewKey] = useState(0);
  useEffect(() => {
    if (data) setForm(toForm(data));
  }, [data]);

  const save = useMutation({
    mutationFn: (input: unknown) => saveFn({ data: input as never }),
    onSuccess: async (res) => {
      if (!res.ok) return void toast.error(res.message);
      await Promise.all([qc.invalidateQueries({ queryKey: ["shop-admin", "settings"] }), qc.invalidateQueries({ queryKey: ["shop"] })]);
      toast.success("Shop settings saved");
    },
    onError: (e: unknown) => toast.error(e instanceof Error ? e.message : "The settings could not be saved."),
  });

  if (isLoading) return <p className="text-sm text-muted-foreground">Loading…</p>;
  if (error || !data || !form) {
    return <p role="alert" className="text-sm">Shop settings could not be loaded. Only the owner can open this page.</p>;
  }

  const set = <K extends keyof Form>(key: K, value: Form[K]) => setForm((f) => (f ? { ...f, [key]: value } : f));
  const setQr = (i: number, patch: Partial<QrRow>) => set("paymentQrs", form.paymentQrs.map((q, n) => (n === i ? { ...q, ...patch } : q)));
  const setArea = (i: number, patch: Partial<AreaRow>) => set("areas", form.areas.map((a, n) => (n === i ? { ...a, ...patch } : a)));
  const freeMethod = PAYMENT_METHODS.find((m) => !form.paymentQrs.some((q) => q.method === m));

  const warnings = form.shopVisible
    ? visibilityWarnings({
        qrCount: form.paymentQrs.filter((q) => q.assetId).length,
        pickupEnabled: form.pickupEnabled,
        activeAreas: form.areas.filter((a) => a.isActive).length,
        liveProducts: data.liveProducts,
      })
    : [];

  // What the banner would say for the minimum typed so far.
  const typedMin = Number(form.freeDeliveryMin);
  const previewMin = form.freeDeliveryMin.trim() !== "" && Number.isFinite(typedMin) && typedMin > 0 ? typedMin : null;
  const defaultHeadline = previewMin === null ? "Free delivery on orders of ₱… or more" : freeDeliveryTitle({ minimum: previewMin, title: "", note: "" });
  const anyAreaOn = form.areas.some((a) => a.isActive);

  const submit = () => {
    const parsed = shopSettingsSchema.safeParse({
      ...form,
      areas: form.areas.map((a) => ({ ...(a.id ? { id: a.id } : {}), name: a.name, fee: a.fee.trim() === "" ? Number.NaN : Number(a.fee), daysText: a.daysText, isActive: a.isActive })),
      freeDeliveryMin: form.freeDeliveryMin.trim() === "" ? null : Number(form.freeDeliveryMin),
    });
    if (!parsed.success) {
      setErrors(settingsFieldErrors(parsed.error));
      toast.error("Please fix the highlighted fields.");
      return;
    }
    setErrors({});
    save.mutate(parsed.data);
  };

  return (
    <div className="max-w-3xl">
      <h1 className="text-2xl font-black">Shop Settings</h1>
      <p className="mt-1 text-sm text-muted-foreground">Craft Shop visibility, pickup, payment QR codes, delivery fees and policies. Owner only.</p>

      <div className="mt-5 flex flex-col gap-5">
        <section className={card} aria-labelledby="ss-visible">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 id="ss-visible" className="text-lg font-black">Shop visible</h2>
              <p className="text-sm text-muted-foreground">Off: the public sees "coming soon" and only staff can see the shop.</p>
            </div>
            <Switch checked={form.shopVisible} onCheckedChange={(v) => set("shopVisible", v)} aria-labelledby="ss-visible" />
          </div>
          {warnings.length > 0 && (
            <div role="alert" className="mt-3 rounded-md border border-destructive p-3 text-sm">
              <p className="font-bold">Before you show the shop:</p>
              <ul className="mt-1 list-disc pl-5">{warnings.map((w) => <li key={w}>{w}</li>)}</ul>
              <p className="mt-1">You can still save, but buyers will not be able to order.</p>
            </div>
          )}
        </section>

        <section className={card} aria-labelledby="ss-pickup">
          <h2 id="ss-pickup" className="text-lg font-black">Pickup and "ready in"</h2>
          <div className="mt-3 flex items-center gap-3">
            <Switch id="ss-pickup-on" checked={form.pickupEnabled} onCheckedChange={(v) => set("pickupEnabled", v)} />
            <Label htmlFor="ss-pickup-on">Offer pickup (free)</Label>
          </div>
          <div className="mt-3">
            <Label htmlFor="ss-pickup-label">Pickup label</Label>
            <Input id="ss-pickup-label" value={form.pickupLabel} maxLength={80} onChange={(e) => set("pickupLabel", e.target.value)} />
            {errors["pickupLabel"] && <p className={errorText}>{errors["pickupLabel"]}</p>}
          </div>
          <div className="mt-3">
            <Label htmlFor="ss-ready">"Ready in" text shown on product pages (leave empty to hide)</Label>
            <Input id="ss-ready" value={form.readyInText} maxLength={200} onChange={(e) => set("readyInText", e.target.value)} />
          </div>
        </section>

        <section className={card} aria-labelledby="ss-qr">
          <h2 id="ss-qr" className="text-lg font-black">Payment QR codes</h2>
          <p className="text-sm text-muted-foreground">
            One per payment method, shown to buyers in this order. The picture must be in the Media Library and marked "show on the website", or buyers
            cannot see it.
          </p>
          <div className="mt-3 flex flex-col gap-3">
            {form.paymentQrs.map((q, i) => (
              <div key={q.method} className="rounded-md border border-border p-3">
                <div className="grid gap-3 sm:grid-cols-[150px_minmax(0,1fr)_auto]">
                  <div>
                    <Label htmlFor={`ss-qr-method-${i}`}>Method</Label>
                    <select
                      id={`ss-qr-method-${i}`}
                      value={q.method}
                      onChange={(e) => setQr(i, { method: e.target.value as PaymentMethod })}
                      className="h-9 w-full rounded-md border border-input bg-card px-2 text-sm"
                    >
                      {PAYMENT_METHODS.map((m) => (
                        <option key={m} value={m} disabled={m !== q.method && form.paymentQrs.some((x) => x.method === m)}>
                          {PAYMENT_METHOD_LABELS[m]}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <Label htmlFor={`ss-qr-name-${i}`}>Account name</Label>
                    <Input id={`ss-qr-name-${i}`} value={q.accountName} maxLength={120} onChange={(e) => setQr(i, { accountName: e.target.value })} />
                    {errors[`paymentQrs.${i}.accountName`] && <p className={errorText}>{errors[`paymentQrs.${i}.accountName`]}</p>}
                  </div>
                  <div className="flex items-end gap-1">
                    <Button type="button" variant="ghost" size="icon" aria-label="Move up" disabled={i === 0} onClick={() => set("paymentQrs", move(form.paymentQrs, i, -1))}><ArrowUp className="h-4 w-4" /></Button>
                    <Button type="button" variant="ghost" size="icon" aria-label="Move down" disabled={i === form.paymentQrs.length - 1} onClick={() => set("paymentQrs", move(form.paymentQrs, i, 1))}><ArrowDown className="h-4 w-4" /></Button>
                    <Button type="button" variant="ghost" size="icon" aria-label="Remove this QR code" onClick={() => set("paymentQrs", form.paymentQrs.filter((_, n) => n !== i))}><Trash2 className="h-4 w-4" /></Button>
                  </div>
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-3">
                  {q.assetId && (
                    <div className="grid h-24 w-24 place-items-center overflow-hidden rounded border border-border bg-white text-center text-[11px] text-muted-foreground">
                      <StorefrontAssetImage assetId={q.assetId} alt={`${PAYMENT_METHOD_LABELS[q.method]} QR code`} className="h-full w-full object-contain" />
                    </div>
                  )}
                  <MediaPicker value={null} onChange={(v) => setQr(i, { assetId: v?.assetId ?? "" })} triggerLabel={q.assetId ? "Change picture" : "Choose picture"} />
                  {q.assetId && data.hiddenQrMethods.includes(q.method) && data.paymentQrs.some((s) => s.assetId === q.assetId) && (
                    <p className="text-sm font-bold text-destructive">Buyers can't see this picture: mark it "show on the website" in the Media Library.</p>
                  )}
                </div>
                {errors[`paymentQrs.${i}.assetId`] && <p className={errorText}>{errors[`paymentQrs.${i}.assetId`]}</p>}
                {errors[`paymentQrs.${i}.method`] && <p className={errorText}>{errors[`paymentQrs.${i}.method`]}</p>}
              </div>
            ))}
          </div>
          {freeMethod && (
            <Button type="button" variant="outline" className="mt-3" onClick={() => set("paymentQrs", [...form.paymentQrs, { method: freeMethod, assetId: "", accountName: "" }])}>
              <Plus className="mr-1 h-4 w-4" /> Add a QR code
            </Button>
          )}
        </section>

        <section className={card} aria-labelledby="ss-areas">
          <h2 id="ss-areas" className="text-lg font-black">Delivery areas</h2>
          <p className="text-sm text-muted-foreground">Fees are in pesos. An area can be switched on only once its fee is above 0.</p>
          <div className="mt-3 flex flex-col gap-3">
            {form.areas.map((a, i) => (
              <div key={a.key} className="rounded-md border border-border p-3">
                <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_110px_minmax(0,1fr)]">
                  <div>
                    <Label htmlFor={`ss-area-name-${i}`}>Area</Label>
                    <Input id={`ss-area-name-${i}`} value={a.name} maxLength={80} onChange={(e) => setArea(i, { name: e.target.value })} />
                    {errors[`areas.${i}.name`] && <p className={errorText}>{errors[`areas.${i}.name`]}</p>}
                  </div>
                  <div>
                    <Label htmlFor={`ss-area-fee-${i}`}>Fee (₱)</Label>
                    <Input id={`ss-area-fee-${i}`} inputMode="decimal" value={a.fee} onChange={(e) => setArea(i, { fee: e.target.value })} />
                    {errors[`areas.${i}.fee`] && <p className={errorText}>{errors[`areas.${i}.fee`]}</p>}
                  </div>
                  <div>
                    <Label htmlFor={`ss-area-days-${i}`}>Delivery time text (optional)</Label>
                    <Input id={`ss-area-days-${i}`} value={a.daysText} maxLength={80} onChange={(e) => setArea(i, { daysText: e.target.value })} />
                  </div>
                </div>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <Switch id={`ss-area-on-${i}`} checked={a.isActive} onCheckedChange={(v) => setArea(i, { isActive: v })} />
                    <Label htmlFor={`ss-area-on-${i}`}>Offer this area at checkout</Label>
                  </div>
                  <div className="flex gap-1">
                    <Button type="button" variant="ghost" size="icon" aria-label="Move up" disabled={i === 0} onClick={() => set("areas", move(form.areas, i, -1))}><ArrowUp className="h-4 w-4" /></Button>
                    <Button type="button" variant="ghost" size="icon" aria-label="Move down" disabled={i === form.areas.length - 1} onClick={() => set("areas", move(form.areas, i, 1))}><ArrowDown className="h-4 w-4" /></Button>
                    <Button type="button" variant="ghost" size="icon" aria-label="Remove this area" onClick={() => set("areas", form.areas.filter((_, n) => n !== i))}><Trash2 className="h-4 w-4" /></Button>
                  </div>
                </div>
                {errors[`areas.${i}.isActive`] && <p className={errorText}>{errors[`areas.${i}.isActive`]}</p>}
              </div>
            ))}
          </div>
          <Button
            type="button"
            variant="outline"
            className="mt-3"
            onClick={() => {
              set("areas", [...form.areas, { key: `new-${newKey}`, name: "", fee: "0", daysText: "", isActive: false }]);
              setNewKey((k) => k + 1);
            }}
          >
            <Plus className="mr-1 h-4 w-4" /> Add an area
          </Button>
        </section>

        <section className={card} aria-labelledby="ss-free">
          <h2 id="ss-free" className="text-lg font-black">Free delivery</h2>
          <p className="text-sm text-muted-foreground">
            Applies to every delivery area. Pickup is always free. The banner only shows while at least one delivery area is switched on.
          </p>
          <div className="mt-3 flex items-center gap-3">
            <Switch id="ss-free-on" checked={form.freeDeliveryEnabled} onCheckedChange={(v) => set("freeDeliveryEnabled", v)} />
            <Label htmlFor="ss-free-on">Offer free delivery</Label>
          </div>
          <div className="mt-3 grid gap-3 sm:grid-cols-[180px_minmax(0,1fr)]">
            <div>
              <Label htmlFor="ss-free-min">Minimum order (₱)</Label>
              <Input
                id="ss-free-min"
                type="number"
                inputMode="decimal"
                min="0"
                step="0.01"
                value={form.freeDeliveryMin}
                aria-invalid={!!errors["freeDeliveryMin"]}
                onChange={(e) => set("freeDeliveryMin", e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="ss-free-title">Banner headline (optional)</Label>
              <Input
                id="ss-free-title"
                value={form.freeDeliveryTitle}
                maxLength={FREE_DELIVERY_TITLE_MAX}
                placeholder={defaultHeadline}
                onChange={(e) => set("freeDeliveryTitle", e.target.value)}
              />
              {errors["freeDeliveryTitle"] && <p className={errorText}>{errors["freeDeliveryTitle"]}</p>}
            </div>
          </div>
          {errors["freeDeliveryMin"] && <p role="alert" className={errorText}>{errors["freeDeliveryMin"]}</p>}
          <div className="mt-3">
            <Label htmlFor="ss-free-note">Small line under it (optional)</Label>
            <Input
              id="ss-free-note"
              value={form.freeDeliveryNote}
              maxLength={FREE_DELIVERY_NOTE_MAX}
              placeholder={NOTE_PLACEHOLDER}
              onChange={(e) => set("freeDeliveryNote", e.target.value)}
            />
            {errors["freeDeliveryNote"] && <p className={errorText}>{errors["freeDeliveryNote"]}</p>}
          </div>
          <div className="mt-4">
            <p className="text-sm font-bold">Preview</p>
            {previewMin === null ? (
              <p className="mt-1 text-sm text-muted-foreground">Enter a minimum order to see the banner.</p>
            ) : (
              <FreeDeliveryBanner
                className="mt-1 max-w-md"
                freeDelivery={{ minimum: previewMin, title: form.freeDeliveryTitle, note: form.freeDeliveryNote }}
              />
            )}
            {form.freeDeliveryEnabled && !anyAreaOn && (
              <p className="mt-2 text-sm font-semibold">No delivery area is switched on, so buyers will not see this banner yet.</p>
            )}
            {!form.freeDeliveryEnabled && previewMin !== null && (
              <p className="mt-2 text-sm text-muted-foreground">Free delivery is off, so buyers do not see this.</p>
            )}
          </div>
        </section>

        <section className={card} aria-labelledby="ss-policies">
          <h2 id="ss-policies" className="text-lg font-black">Policies</h2>
          <p className="text-sm text-muted-foreground">Shown on the public "Delivery, exchanges and refunds" page. Empty sections are left out.</p>
          {!hasPolicies(form.policies) && (
            <p className="mt-2 text-sm font-semibold">Nothing is written yet, so that page asks buyers to message you before they order.</p>
          )}
          {POLICY_SECTIONS.map((s) => (
            <div key={s.key} className="mt-3">
              <Label htmlFor={`ss-policy-${s.key}`}>{s.title}</Label>
              <Textarea id={`ss-policy-${s.key}`} rows={5} maxLength={4000} value={form.policies[s.key]} onChange={(e) => set("policies", { ...form.policies, [s.key]: e.target.value })} />
            </div>
          ))}
        </section>

        <section className={card} aria-labelledby="ss-business">
          <h2 id="ss-business" className="text-lg font-black">Business details</h2>
          <p className="text-sm text-muted-foreground">Shown on the policies page. Empty ones are hidden from the public.</p>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {BUSINESS_FIELDS.map((f) => (
              <div key={f.key} className={f.key === "address" ? "sm:col-span-2" : ""}>
                <Label htmlFor={`ss-biz-${f.key}`}>{f.label}</Label>
                <Input id={`ss-biz-${f.key}`} value={form.business[f.key]} maxLength={200} onChange={(e) => set("business", { ...form.business, [f.key]: e.target.value })} />
              </div>
            ))}
          </div>
        </section>

        <div className="sticky bottom-0 -mx-1 border-t border-border bg-background px-1 py-3">
          <Button type="button" onClick={submit} disabled={save.isPending}>
            {save.isPending ? "Saving…" : "Save shop settings"}
          </Button>
        </div>
      </div>
    </div>
  );
}
