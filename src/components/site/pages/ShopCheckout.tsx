// Craft Shop checkout: contact details, pickup or delivery, and the full
// total before the order is placed. Prices, the delivery fee and stock are
// worked out again on the server when the order is placed.

import { Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Band, Wrap, btnGhost, btnPrimary, h1Class, leadClass } from "@/components/site/events/ui";
import { ErrorNote, Field, TotalsList, describedBy, focusRing, inputClass, panelClass, panelTitleClass } from "@/components/shop/OrderParts";
import { ShopComingSoon, StaffPreviewNote } from "@/components/shop/ShopParts";
import { useAuth } from "@/lib/auth";
import { rememberOrderEmail } from "@/lib/shop/order-session";
import { useShopCart } from "@/lib/shop/shop-cart";
import { placeShopOrder } from "@/lib/shop/shop-orders.functions";
import {
  checkoutFieldErrors,
  checkoutSchema,
  feeLabel,
  orderTotals,
  placeOrderMessage,
  type CheckoutData,
  type CheckoutOptions,
  type Fulfilment,
} from "@/lib/shop/shop-order-rules";
import { shopCartQuery, shopCheckoutQuery, shopConfigQuery, useShopViewer } from "@/lib/shop/shop.queries";
import { amountToFreeDelivery, freeDeliveryApplies, lineTotal, peso, reconcileCart, reconciledTotals, type ShopCartLine } from "@/lib/shop/shop-rules";
import { PREVIEW_FORM_NOTE, useStudioPreview } from "@/lib/studio-preview/context";

type Values = {
  customer_name: string;
  mobile: string;
  email: string;
  fulfilment: Fulfilment;
  areaId: string;
  street: string;
  barangay: string;
  city: string;
  province: string;
  zip: string;
  consent: boolean;
  website: string;
};

const FIELD_IDS: Record<string, string> = {
  customer_name: "co-name",
  mobile: "co-mobile",
  email: "co-email",
  delivery_area_id: "co-area",
  address: "co-street",
  "address.street": "co-street",
  "address.barangay": "co-barangay",
  "address.city": "co-city",
  "address.province": "co-province",
  "address.zip": "co-zip",
  consent: "co-consent",
};

/** What decides the total: used to notice a cart that changed before placing. */
const cartSignature = (lines: ReadonlyArray<ShopCartLine>) =>
  lines.map((l) => `${l.variantId}:${l.state}:${l.quantity}:${Math.round(l.unitPrice * 100)}`).join("|");

function Message({ title, text }: { title: string; text: string }) {
  return (
    <Band>
      <Wrap>
        <h1 className={h1Class}>{title}</h1>
        <p className={`${leadClass} mt-5`} role="status">
          {text}
        </p>
        <div className="mt-7 flex flex-wrap gap-3">
          <Link to="/shop/cart" className={btnGhost}>
            Back to cart
          </Link>
          <Link to="/shop" className={btnPrimary}>
            Browse Craft Shop
          </Link>
        </div>
      </Wrap>
    </Band>
  );
}

export function ShopCheckoutForm({
  options,
  prefill,
  lines,
  staffPreview,
  busy,
  error,
  previewOnly = false,
  onSubmit,
}: {
  options: CheckoutOptions;
  prefill: { name: string; email: string } | null;
  lines: ShopCartLine[];
  staffPreview: boolean;
  busy: boolean;
  error: string | null;
  previewOnly?: boolean;
  onSubmit: (data: CheckoutData) => void;
}) {
  const canDeliver = options.areas.length > 0;
  const [v, setV] = useState<Values>(() => ({
    customer_name: prefill?.name ?? "",
    mobile: "",
    email: prefill?.email ?? "",
    fulfilment: options.pickupEnabled ? "pickup" : "delivery",
    areaId: !options.pickupEnabled && options.areas.length === 1 ? (options.areas[0]?.id ?? "") : "",
    street: "",
    barangay: "",
    city: "",
    province: "",
    zip: "",
    consent: false,
    website: "",
  }));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [cartProblem, setCartProblem] = useState(false);
  const set = <K extends keyof Values>(key: K, value: Values[K]) => setV((prev) => ({ ...prev, [key]: value }));

  // A signed-in customer's details can arrive after the form is shown.
  useEffect(() => {
    if (!prefill) return;
    setV((prev) => ({
      ...prev,
      customer_name: prev.customer_name || prefill.name,
      email: prev.email || prefill.email,
    }));
  }, [prefill]);

  const buyable = lines.filter((l) => l.state !== "unavailable");
  const left = lines.filter((l) => l.state === "unavailable");
  const delivery = v.fulfilment === "delivery";
  const area = delivery ? options.areas.find((a) => a.id === v.areaId) : undefined;
  // Free delivery is shown here and decided again by the database when the order is placed.
  const subtotal = reconciledTotals(lines).subtotal;
  const freeDelivery = options.freeDelivery;
  const deliveryIsFree = freeDeliveryApplies(subtotal, freeDelivery);
  const fee = delivery ? (area ? (deliveryIsFree ? 0 : area.fee) : null) : 0;
  const totals = orderTotals(subtotal, fee ?? 0);

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (previewOnly || busy) return;
    const parsed = checkoutSchema.safeParse({
      customer_name: v.customer_name,
      mobile: v.mobile,
      email: v.email,
      fulfilment: v.fulfilment,
      consent: v.consent,
      website: v.website,
      items: buyable.map((l) => ({ variantId: l.variantId, quantity: l.quantity })),
      ...(delivery
        ? {
            ...(area ? { delivery_area_id: area.id } : {}),
            address: { street: v.street, barangay: v.barangay, city: v.city, province: v.province, zip: v.zip },
          }
        : {}),
    });
    if (!parsed.success) {
      const next = checkoutFieldErrors(parsed.error);
      setErrors(next);
      const first = Object.keys(next).map((k) => FIELD_IDS[k]).find(Boolean);
      if (first) document.getElementById(first)?.focus();
      // A problem that belongs to no field on this page is a problem with the cart.
      setCartProblem(!first);
      return;
    }
    setErrors({});
    setCartProblem(false);
    onSubmit(parsed.data);
  };

  const text = (key: keyof Values & string, id: string, errorKey: string, extra: Record<string, unknown> = {}) => ({
    id,
    value: v[key] as string,
    onChange: (e: { target: { value: string } }) => set(key, e.target.value as never),
    className: inputClass(!!errors[errorKey]),
    "aria-invalid": !!errors[errorKey],
    "aria-describedby": describedBy(id, false, !!errors[errorKey]),
    ...extra,
  });

  const choice = (checked: boolean) =>
    `flex cursor-pointer items-start gap-3 rounded-2xl border-2 p-4 ${checked ? "border-magenta bg-magenta/10" : "border-ink/15 bg-card"}`;
  const radio = `mt-1 size-5 shrink-0 accent-magenta ${focusRing}`;

  return (
    <Band>
      <Wrap>
        {staffPreview && <StaffPreviewNote />}
        <h1 className={h1Class}>Checkout</h1>
        <form
          onSubmit={submit}
          noValidate
          aria-label="Checkout"
          className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start"
          {...(previewOnly ? { "data-studio-preview-form": "" } : {})}
        >
          <div className="flex min-w-0 flex-col gap-6">
            <section className={panelClass} aria-labelledby="co-details">
              <h2 id="co-details" className={`${panelTitleClass} mb-4`}>
                Your details
              </h2>
              <Field id="co-name" label="Full name" error={errors["customer_name"]}>
                <input {...text("customer_name", "co-name", "customer_name", { autoComplete: "name", maxLength: 100 })} />
              </Field>
              <div className="grid gap-x-3.5 sm:grid-cols-2">
                <Field id="co-mobile" label="Mobile number" error={errors["mobile"]}>
                  <input
                    {...text("mobile", "co-mobile", "mobile", { type: "tel", inputMode: "tel", autoComplete: "tel", maxLength: 30, placeholder: "0917 123 4567" })}
                  />
                </Field>
                <Field id="co-email" label="Email" error={errors["email"]}>
                  <input {...text("email", "co-email", "email", { type: "email", autoComplete: "email", maxLength: 255 })} />
                </Field>
              </div>
              <p className="text-sm text-ink/70">We send your order confirmation and updates to this email.</p>
            </section>

            <section className={panelClass} aria-labelledby="co-receive">
              <h2 id="co-receive" className={`${panelTitleClass} mb-4`}>
                Pickup or delivery
              </h2>
              <div role="radiogroup" aria-labelledby="co-receive" className="grid gap-3 sm:grid-cols-2">
                {options.pickupEnabled && (
                  <label className={choice(!delivery)}>
                    <input type="radio" name="fulfilment" className={radio} checked={!delivery} onChange={() => set("fulfilment", "pickup")} />
                    <span className="min-w-0">
                      <span className="block font-black text-ink">{options.pickupLabel}</span>
                      <span className="block text-[15px] text-ink/70">Free</span>
                    </span>
                  </label>
                )}
                {canDeliver && (
                  <label className={choice(delivery)}>
                    <input type="radio" name="fulfilment" className={radio} checked={delivery} onChange={() => set("fulfilment", "delivery")} />
                    <span className="min-w-0">
                      <span className="block font-black text-ink">Delivery</span>
                      <span className="block text-[15px] text-ink/70">{deliveryIsFree ? "Free on this order" : "The fee depends on your area"}</span>
                    </span>
                  </label>
                )}
              </div>

              {delivery && (
                <div className="mt-6">
                  <fieldset className="mb-[18px]">
                    <legend className="mb-2 font-black text-ink">Delivery area</legend>
                    <div className="flex flex-col gap-2.5">
                      {options.areas.map((a, i) => (
                        <label key={a.id} className={choice(v.areaId === a.id)}>
                          <input
                            type="radio"
                            name="area"
                            {...(i === 0 ? { id: "co-area" } : {})}
                            className={radio}
                            checked={v.areaId === a.id}
                            onChange={() => set("areaId", a.id)}
                          />
                          <span className="grid min-w-0 flex-1 grid-cols-[minmax(0,1fr)_auto] gap-3">
                            <span className="min-w-0">
                              <span className="block font-black text-ink">{a.name}</span>
                              {a.daysText && <span className="block text-[15px] text-ink/70">{a.daysText}</span>}
                            </span>
                            {deliveryIsFree && a.fee > 0 ? (
                              <span className="text-right font-black text-ink">
                                Free <s className="block text-[14px] font-bold text-ink/50">{peso(a.fee)}</s>
                              </span>
                            ) : (
                              <span className="font-black text-ink">{feeLabel(a.fee)}</span>
                            )}
                          </span>
                        </label>
                      ))}
                    </div>
                    {errors["delivery_area_id"] && <p className="mt-1.5 text-sm font-bold text-destructive">{errors["delivery_area_id"]}</p>}
                  </fieldset>

                  <Field id="co-street" label="House number and street" error={errors["address.street"]}>
                    <input {...text("street", "co-street", "address.street", { autoComplete: "address-line1", maxLength: 160 })} />
                  </Field>
                  <div className="grid gap-x-3.5 sm:grid-cols-2">
                    <Field id="co-barangay" label="Barangay" error={errors["address.barangay"]}>
                      <input {...text("barangay", "co-barangay", "address.barangay", { autoComplete: "address-line2", maxLength: 80 })} />
                    </Field>
                    <Field id="co-city" label="City or municipality" error={errors["address.city"]}>
                      <input {...text("city", "co-city", "address.city", { autoComplete: "address-level2", maxLength: 80 })} />
                    </Field>
                    <Field id="co-province" label="Province" error={errors["address.province"]}>
                      <input {...text("province", "co-province", "address.province", { autoComplete: "address-level1", maxLength: 80 })} />
                    </Field>
                    <Field id="co-zip" label="ZIP code" error={errors["address.zip"]}>
                      <input {...text("zip", "co-zip", "address.zip", { inputMode: "numeric", autoComplete: "postal-code", maxLength: 4 })} />
                    </Field>
                  </div>
                </div>
              )}
            </section>
          </div>

          <aside className="rounded-[20px] border border-ink/10 bg-cream p-5 sm:p-6 lg:sticky lg:top-24" aria-label="Order summary">
            <h2 className={panelTitleClass}>Your order</h2>
            <ul className="mt-4 flex flex-col gap-3 border-b border-ink/10 pb-4">
              {buyable.map((l) => (
                <li key={l.variantId} className="grid grid-cols-[minmax(0,1fr)_auto] gap-3 text-[16px] text-ink">
                  <span className="min-w-0">
                    <span className="block font-black">{l.name}</span>
                    <span className="block text-[15px] text-ink/70">
                      {l.variantLabel} · {l.quantity} × {peso(l.unitPrice)}
                    </span>
                    {l.state === "reduced" && <span className="block text-sm font-bold text-destructive">Only {l.maxQty} left, so we lowered the quantity.</span>}
                  </span>
                  <span className="font-bold">{peso(lineTotal(l.unitPrice, l.quantity))}</span>
                </li>
              ))}
            </ul>
            {left.length > 0 && (
              <p className="mt-3 text-sm font-bold text-destructive">
                Not included because {left.length === 1 ? "it is" : "they are"} no longer available: {left.map((l) => l.name).join(", ")}.
              </p>
            )}
            <div className="mt-4">
              <TotalsList
                subtotal={totals.subtotal}
                feeName={delivery ? (area ? `Delivery to ${area.name}` : "Delivery") : "Pickup"}
                fee={fee}
                total={totals.total}
                totalLabel="Total to pay"
              />
            </div>
            {freeDelivery && !deliveryIsFree && (
              <p className="mt-2 text-[15px] font-bold text-ink">Add {peso(amountToFreeDelivery(subtotal, freeDelivery))} more for free delivery</p>
            )}
            <p className="mt-3 text-[15px] text-ink/70">You pay by QR (QR Ph, GCash or Maya) on the next page. We hold your items once the order is placed.</p>

            <label className="mt-5 flex cursor-pointer items-start gap-3 text-[15px] text-ink">
              <input
                id="co-consent"
                type="checkbox"
                className={`mt-0.5 size-[22px] shrink-0 accent-magenta ${focusRing}`}
                checked={v.consent}
                onChange={(e) => set("consent", e.target.checked)}
                aria-invalid={!!errors["consent"]}
                aria-describedby={describedBy("co-consent", false, !!errors["consent"])}
              />
              <span>
                I agree that Craft &amp; Cling may collect and use my details to process and deliver this order, under the Data Privacy Act of 2012. See our{" "}
                <Link to="/privacy" target="_blank" className={`font-bold text-magenta underline ${focusRing}`}>
                  privacy notice
                </Link>{" "}
                and our{" "}
                <Link to="/shop/policies" target="_blank" className={`font-bold text-magenta underline ${focusRing}`}>
                  delivery, exchanges and refunds
                </Link>
                .
              </span>
            </label>
            {errors["consent"] && (
              <p id="co-consent-error" className="mt-1 text-sm font-bold text-destructive">
                {errors["consent"]}
              </p>
            )}

            {/* Honeypot: off-screen, skipped by keyboards and screen readers. */}
            <div className="absolute -left-[9999px]" aria-hidden="true">
              <label htmlFor="co-website">Website</label>
              <input id="co-website" name="website" tabIndex={-1} autoComplete="off" value={v.website} onChange={(e) => set("website", e.target.value)} />
            </div>

            {(error || cartProblem) && (
              <div className="mt-4">
                <ErrorNote>{error ?? "Something in your cart needs another look. Please go back to your cart and try again."}</ErrorNote>
              </div>
            )}
            {previewOnly && (
              <p role="note" className="mt-4 rounded-lg border border-ink/20 bg-card px-3 py-2 text-sm font-bold text-ink">
                {PREVIEW_FORM_NOTE}
              </p>
            )}
            <button type="submit" disabled={busy} className={`${btnPrimary} mt-5 w-full disabled:opacity-60`}>
              {busy ? "Placing your order…" : `Place order · ${peso(totals.total)}`}
            </button>
            <Link to="/shop/cart" className={`mt-4 block text-center font-black text-magenta hover:underline ${focusRing}`}>
              Back to cart
            </Link>
          </aside>
        </form>
      </Wrap>
    </Band>
  );
}

export function ShopCheckoutPage() {
  const viewer = useShopViewer();
  const auth = useAuth();
  const cart = useShopCart();
  const preview = useStudioPreview();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const place = useServerFn(placeShopOrder);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const leaving = useRef(false);

  const config = useQuery(shopConfigQuery(viewer));
  const open = config.data?.open === true;
  const checkout = useQuery({ ...shopCheckoutQuery(viewer, auth.user?.id ?? null), enabled: open && !auth.loading });
  const ids = cart.items.map((i) => i.variantId);
  const cartLines = useQuery({ ...shopCartQuery(ids, viewer), enabled: open && cart.ready && ids.length > 0 });

  if (!config.data || !open || checkout.data?.status === "hidden" || cartLines.data?.status === "hidden") return <ShopComingSoon />;
  if (checkout.isError || cartLines.isError) {
    return <Message title="Checkout" text="We couldn't load checkout just now. Please reload the page." />;
  }
  if (!cart.ready || !checkout.data || (ids.length > 0 && !cartLines.data) || leaving.current) {
    return (
      <Band>
        <Wrap>
          <h1 className={h1Class}>Checkout</h1>
          <p className={`${leadClass} mt-6`} role="status">
            {leaving.current ? "Opening your order…" : "Checking prices and stock…"}
          </p>
        </Wrap>
      </Band>
    );
  }

  const lines = reconcileCart(cart.items, cartLines.data?.status === "open" ? cartLines.data.lines : []);
  if (!lines.some((l) => l.state !== "unavailable")) {
    return <Message title="Checkout" text={lines.length ? "Nothing in your cart can be bought right now." : "Your cart is empty."} />;
  }
  if (!checkout.data.ready) {
    return <Message title="Checkout is being set up" text="We can't take orders just yet. Your cart is saved, so please check back soon." />;
  }

  const onSubmit = async (data: CheckoutData) => {
    if (preview.active || busy) return;
    setBusy(true);
    setError(null);
    try {
      // Read the cart from the shop again: what is ordered must be what was shown.
      const fresh = await queryClient.fetchQuery({ ...shopCartQuery(ids, viewer), staleTime: 0 });
      if (fresh.status !== "open") {
        setError(placeOrderMessage({ status: "hidden" }));
        return;
      }
      if (cartSignature(reconcileCart(cart.items, fresh.lines)) !== cartSignature(lines)) {
        setError("Your cart changed while you were here: a price or the stock is different. Please check the new total, then place your order again.");
        return;
      }
      const result = await place({ data });
      if (result.status === "placed") {
        rememberOrderEmail(result.reference, data.email);
        leaving.current = true;
        await navigate({ to: "/shop/order/$reference", params: { reference: result.reference } });
        cart.clear();
        return;
      }
      const variantId = "variantId" in result ? result.variantId : null;
      setError(placeOrderMessage(result, lines.find((l) => l.variantId === variantId)?.name));
      void queryClient.invalidateQueries({ queryKey: ["shop", "cart"] });
      void queryClient.invalidateQueries({ queryKey: ["shop", "checkout"] });
    } catch (e) {
      console.error("[checkout] could not place the order");
      setError(placeOrderMessage({ status: "failed" }));
    } finally {
      setBusy(false);
    }
  };

  return (
    <ShopCheckoutForm
      options={checkout.data.options}
      prefill={checkout.data.prefill}
      lines={lines}
      staffPreview={checkout.data.staffPreview}
      busy={busy}
      error={error}
      previewOnly={preview.active}
      onSubmit={(data) => void onSubmit(data)}
    />
  );
}
