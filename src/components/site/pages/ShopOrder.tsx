// A Craft Shop order: progress, items, totals, and while it waits for
// payment, the QR codes and the form for the payment reference number.

import { Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { Band, Wrap, btnGhost, btnPrimary, h1Class, leadClass } from "@/components/site/events/ui";
import {
  ErrorNote,
  Field,
  OrderStepper,
  QrPayPanel,
  TotalsList,
  describedBy,
  focusRing,
  inputClass,
  panelClass,
  panelTitleClass,
} from "@/components/shop/OrderParts";
import { ShopComingSoon, StaffPreviewNote } from "@/components/shop/ShopParts";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { recallOrderEmail, rememberOrderEmail } from "@/lib/shop/order-session";
import { createShopProofUpload, submitShopPayment } from "@/lib/shop/shop-orders.functions";
import {
  PAYMENT_METHOD_LABELS,
  PROOF_ACCEPT,
  SHOP_PROOF_BUCKET,
  canSubmitPayment,
  checkProofUpload,
  formatOrderTime,
  normalizeReference,
  orderAccessSchema,
  orderSteps,
  paymentDetailsSchema,
  statusLabel,
  type PaymentMethod,
  type ShopOrderView as Order,
} from "@/lib/shop/shop-order-rules";
import { shopConfigQuery, shopOrderQuery, useShopViewer } from "@/lib/shop/shop.queries";
import { peso } from "@/lib/shop/shop-rules";
import { PREVIEW_FORM_NOTE, useStudioPreview } from "@/lib/studio-preview/context";

export type PaymentValues = { paymentReference: string; method: PaymentMethod | undefined; file: File | null };

/** Payment reference number and an optional screenshot. `onSend` answers with a message when it fails. */
export function PaymentForm({
  order,
  previewOnly = false,
  onSend,
}: {
  order: Order;
  previewOnly?: boolean;
  onSend: (values: PaymentValues) => Promise<string | null>;
}) {
  const [reference, setReference] = useState("");
  const [method, setMethod] = useState<PaymentMethod | undefined>(order.qrs.length === 1 ? order.qrs[0]?.method : undefined);
  const [file, setFile] = useState<File | null>(null);
  const [fileKey, setFileKey] = useState(0);
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const sent = !!order.paymentSubmittedAt;

  const pick = (picked: File | null) => {
    setFileError(null);
    if (!picked) return setFile(null);
    const check = checkProofUpload(picked);
    if (!check.ok) {
      setFile(null);
      setFileKey((k) => k + 1);
      return setFileError(check.message);
    }
    setFile(picked);
  };

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (previewOnly || busy) return;
    const parsed = paymentDetailsSchema.safeParse({ paymentReference: reference });
    if (!parsed.success) {
      setFieldError(parsed.error.issues[0]?.message ?? "Enter the reference number from your payment app.");
      document.getElementById("pay-ref")?.focus();
      return;
    }
    setFieldError(null);
    setError(null);
    setBusy(true);
    try {
      const message = await onSend({ paymentReference: parsed.data.paymentReference, method, file });
      if (message) return setError(message);
      setReference("");
      setFile(null);
      setFileKey((k) => k + 1);
    } catch {
      setError("We couldn't save your payment details just now. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className={panelClass} aria-labelledby="pay-title">
      <h2 id="pay-title" className={panelTitleClass}>
        {sent ? "Payment details sent" : "After you pay"}
      </h2>
      {sent && (
        <p role="status" className="mt-3 rounded-xl border border-cyan bg-cyan/10 px-4 py-3 text-[15px] font-bold text-ink">
          We got your payment details on {formatOrderTime(order.paymentSubmittedAt ?? "")}
          {order.paymentReference ? ` (reference ${order.paymentReference}${order.hasProof ? ", with a screenshot" : ""})` : ""}. We&apos;ll check it and
          email you once your order is confirmed. Sent the wrong number? Send it again below.
        </p>
      )}
      <form onSubmit={(e) => void submit(e)} noValidate className="mt-4" aria-label="Payment details" {...(previewOnly ? { "data-studio-preview-form": "" } : {})}>
        <Field
          id="pay-ref"
          label="Payment reference number"
          hint="The reference or transaction number your banking or e-wallet app shows after you pay."
          error={fieldError ?? undefined}
        >
          <input
            id="pay-ref"
            value={reference}
            onChange={(e) => setReference(e.target.value)}
            maxLength={60}
            autoComplete="off"
            className={inputClass(!!fieldError)}
            aria-invalid={!!fieldError}
            aria-describedby={describedBy("pay-ref", true, !!fieldError)}
          />
        </Field>

        {order.qrs.length > 1 && (
          <fieldset className="mb-[18px]">
            <legend className="mb-2 font-black text-ink">How did you pay? (optional)</legend>
            <div className="flex flex-wrap gap-2">
              {order.qrs.map((qr) => (
                <label key={qr.method} className="relative cursor-pointer">
                  <input type="radio" name="pay-method" className="peer sr-only" checked={method === qr.method} onChange={() => setMethod(qr.method)} />
                  <span className="inline-flex min-h-11 items-center rounded-full border-2 border-ink/15 bg-card px-4 py-2 font-bold text-ink peer-checked:border-magenta peer-checked:bg-magenta peer-checked:text-cream peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-cyan">
                    {PAYMENT_METHOD_LABELS[qr.method]}
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
        )}

        <Field id="pay-proof" label="Screenshot of your payment (optional)" hint="JPG, PNG or WEBP, up to 8 MB." error={fileError ?? undefined}>
          <input
            key={fileKey}
            id="pay-proof"
            type="file"
            accept={PROOF_ACCEPT}
            onChange={(e) => pick(e.target.files?.[0] ?? null)}
            className={`block w-full text-[15px] text-ink file:mr-3 file:min-h-11 file:cursor-pointer file:rounded-full file:border-2 file:border-ink file:bg-transparent file:px-4 file:font-black file:text-ink ${focusRing}`}
            aria-describedby={describedBy("pay-proof", true, !!fileError)}
          />
        </Field>

        {error && (
          <div className="mb-4">
            <ErrorNote>{error}</ErrorNote>
          </div>
        )}
        {previewOnly && (
          <p role="note" className="mb-3 max-w-fit rounded-lg border border-ink/20 bg-card px-3 py-2 text-sm font-bold text-ink">
            {PREVIEW_FORM_NOTE}
          </p>
        )}
        <button type="submit" disabled={busy} className={`${btnPrimary} disabled:opacity-60`}>
          {busy ? "Sending…" : sent ? "Send again" : "Send payment details"}
        </button>
      </form>
    </section>
  );
}

function Detail({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-sm font-bold text-ink/70">{label}</dt>
      <dd className="text-[16px] text-ink">{children}</dd>
    </div>
  );
}

export function ShopOrderView({ order, staffPreview, payment }: { order: Order; staffPreview: boolean; payment?: ReactNode }) {
  const steps = orderSteps(order.status, order.fulfilment);
  const pickup = order.fulfilment === "pickup";
  const address = order.address;
  return (
    <Band>
      <Wrap>
        {staffPreview && <StaffPreviewNote />}
        <p className="text-[15px] font-black tracking-[0.08em] text-magenta uppercase">Craft Shop order</p>
        <h1 className={`${h1Class} mt-1 break-words`}>{order.reference}</h1>
        <p className="mt-2 text-[16px] text-ink/70">
          Placed {formatOrderTime(order.placedAt)} · <span className="font-bold text-ink">{statusLabel(order.status)}</span>
        </p>

        <div className="mt-6">
          {steps ? (
            <OrderStepper steps={steps} />
          ) : (
            <p role="status" className="rounded-2xl border-2 border-ink/15 bg-cream px-4 py-4 text-[17px] font-black text-ink">
              This order was cancelled. If you already paid, reply to your order email and we&apos;ll sort it out.
            </p>
          )}
        </div>

        {order.status === "to_pay" && (
          <p className="mt-5 max-w-[70ch] text-[17px] text-ink">
            {order.paymentSubmittedAt
              ? "Thanks! We're checking your payment. This page updates when your order is confirmed."
              : "We're holding your items. Pay by QR below, then send us your payment reference number to confirm the order."}
          </p>
        )}
        {order.status === "shipped" && (order.courier || order.trackingNumber) && (
          <p className="mt-5 rounded-2xl bg-cream px-4 py-4 text-[17px] text-ink">
            <span className="font-black">On its way{order.courier ? ` with ${order.courier}` : ""}.</span>
            {order.trackingNumber && (
              <>
                {" "}
                Tracking number: <span className="font-black break-all">{order.trackingNumber}</span>
              </>
            )}
          </p>
        )}

        <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start">
          <div className="flex min-w-0 flex-col gap-6">
            {canSubmitPayment(order.status) && <QrPayPanel qrs={order.qrs} total={order.total} reference={order.reference} />}
            {canSubmitPayment(order.status) && payment}

            <section className={panelClass} aria-labelledby="order-items">
              <h2 id="order-items" className={panelTitleClass}>
                Items
              </h2>
              <ul className="mt-3 divide-y divide-ink/10">
                {order.items.map((item, i) => (
                  <li key={i} className="grid grid-cols-[minmax(0,1fr)_auto] gap-3 py-3 text-[16px] text-ink">
                    <span className="min-w-0">
                      <span className="block font-black">{item.name}</span>
                      <span className="block text-[15px] text-ink/70">
                        {item.variant ? `${item.variant} · ` : ""}
                        {item.quantity} × {peso(item.unitPrice)}
                      </span>
                    </span>
                    <span className="font-bold">{peso(item.lineTotal)}</span>
                  </li>
                ))}
              </ul>
            </section>
          </div>

          <aside className="flex flex-col gap-6">
            <section className="rounded-[20px] border border-ink/10 bg-cream p-5 sm:p-6" aria-label="Order total">
              <TotalsList
                subtotal={order.subtotal}
                feeName={pickup ? "Pickup" : `Delivery${order.areaName ? ` to ${order.areaName}` : ""}`}
                fee={order.deliveryFee}
                total={order.total}
                totalLabel={order.status === "to_pay" ? "Total to pay" : "Total"}
              />
            </section>

            <section className={panelClass} aria-labelledby="order-receive">
              <h2 id="order-receive" className={panelTitleClass}>
                {pickup ? "Pickup" : "Delivery"}
              </h2>
              <dl className="mt-3 flex flex-col gap-3">
                {pickup ? (
                  <Detail label="Where">{order.pickupLabel}</Detail>
                ) : (
                  <>
                    {order.areaName && <Detail label="Area">{order.areaName}</Detail>}
                    {address && (
                      <Detail label="Address">
                        {address.street}
                        <br />
                        {address.barangay}, {address.city}
                        <br />
                        {address.province} {address.zip}
                      </Detail>
                    )}
                  </>
                )}
                <Detail label="Name">{order.customerName}</Detail>
                <Detail label="Mobile">{order.mobile}</Detail>
                <Detail label="Email">
                  <span className="break-all">{order.email}</span>
                </Detail>
              </dl>
            </section>

            {order.history.length > 0 && (
              <section className={panelClass} aria-labelledby="order-history">
                <h2 id="order-history" className={panelTitleClass}>
                  History
                </h2>
                <ol className="mt-3 flex flex-col gap-2">
                  {order.history.map((h, i) => (
                    <li key={i} className="grid grid-cols-[minmax(0,1fr)_auto] gap-3 text-[15px] text-ink">
                      <span className="font-bold">{h.status === "to_pay" ? "Order placed" : statusLabel(h.status)}</span>
                      <span className="text-ink/70">{formatOrderTime(h.at)}</span>
                    </li>
                  ))}
                </ol>
              </section>
            )}
          </aside>
        </div>

        <div className="mt-8">
          <Link to="/shop" className={btnGhost}>
            Back to Craft Shop
          </Link>
        </div>
      </Wrap>
    </Band>
  );
}

/** Asks for the email an order was placed with. Used when the order can't be opened yet. */
export function OrderEmailForm({ reference, tried, onEmail }: { reference: string; tried: boolean; onEmail: (email: string) => void }) {
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const parsed = orderAccessSchema.shape.email.safeParse(email);
    if (!parsed.success || !parsed.data) return setError("Enter the email address you used for this order.");
    setError(null);
    onEmail(parsed.data);
  };
  return (
    <Band tone="paper">
      <Wrap>
        <div className="mx-auto max-w-[560px]">
          <h1 className={h1Class}>Open your order</h1>
          <p className={`${leadClass} mt-4`}>
            To show order <span className="font-black break-all text-ink">{reference}</span>, enter the email address it was placed with.
          </p>
          {tried && (
            <div className="mt-5">
              <ErrorNote>We couldn&apos;t find an order with that reference and email. Please check both and try again.</ErrorNote>
            </div>
          )}
          <form onSubmit={submit} noValidate className="mt-6" aria-label="Open your order">
            <Field id="order-email" label="Email" error={error ?? undefined}>
              <input
                id="order-email"
                type="email"
                autoComplete="email"
                maxLength={255}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className={inputClass(!!error)}
                aria-invalid={!!error}
                aria-describedby={describedBy("order-email", false, !!error)}
              />
            </Field>
            <div className="flex flex-wrap gap-3">
              <button type="submit" className={btnPrimary}>
                Show my order
              </button>
              <Link to="/shop/track" className={btnGhost}>
                Use another reference
              </Link>
            </div>
          </form>
        </div>
      </Wrap>
    </Band>
  );
}

export function ShopOrderPage({ reference: rawReference }: { reference: string }) {
  const reference = normalizeReference(rawReference);
  const viewer = useShopViewer();
  const auth = useAuth();
  const preview = useStudioPreview();
  const queryClient = useQueryClient();
  const requestUpload = useServerFn(createShopProofUpload);
  const sendPayment = useServerFn(submitShopPayment);
  const [email, setEmail] = useState<string | null>(null);
  const [recalled, setRecalled] = useState(false);

  useEffect(() => {
    setEmail(recallOrderEmail(reference));
    setRecalled(true);
  }, [reference]);

  const config = useQuery(shopConfigQuery(viewer));
  const open = config.data?.open === true;
  const userId = auth.user?.id ?? null;
  const order = useQuery({ ...shopOrderQuery(reference, email, userId, viewer), enabled: open && recalled && !auth.loading });

  // Keep the email for this browser session once it has opened the order.
  const found = order.data?.status === "found";
  useEffect(() => {
    if (found && email) rememberOrderEmail(reference, email);
  }, [found, email, reference]);

  if (!config.data || !open || order.data?.status === "hidden") return <ShopComingSoon />;
  if (order.isError) {
    return (
      <Band>
        <Wrap>
          <h1 className={h1Class}>Your order</h1>
          <p className={`${leadClass} mt-6`} role="status">
            We couldn&apos;t load your order just now. Please reload the page.
          </p>
        </Wrap>
      </Band>
    );
  }
  if (!order.data) {
    return (
      <Band>
        <Wrap>
          <h1 className={h1Class}>Your order</h1>
          <p className={`${leadClass} mt-6`} role="status">
            Finding your order…
          </p>
        </Wrap>
      </Band>
    );
  }
  if (order.data.status !== "found") {
    return <OrderEmailForm key={email ?? ""} reference={reference} tried={email !== null} onEmail={setEmail} />;
  }

  const access = { reference, ...(email ? { email } : {}) };
  const gone = "This order can't be found any more. Please reload the page.";
  const onSend = async ({ paymentReference, method, file }: PaymentValues): Promise<string | null> => {
    if (preview.active) return null;
    let proofPath: string | undefined;
    if (file) {
      const upload = await requestUpload({ data: { ...access, size: file.size, type: file.type } });
      if (upload.status === "invalid") return upload.message;
      if (upload.status === "closed") return "This order is no longer waiting for payment, so the screenshot wasn't needed.";
      if (upload.status !== "ok") return gone;
      const { error } = await supabase.storage.from(SHOP_PROOF_BUCKET).uploadToSignedUrl(upload.path, upload.token, file, { contentType: upload.contentType });
      if (error) return "Your screenshot didn't upload. Please try again, or send your reference number without it.";
      proofPath = upload.path;
    }
    const result = await sendPayment({
      data: { ...access, paymentReference, ...(method ? { method } : {}), ...(proofPath ? { proofPath } : {}) },
    });
    await queryClient.invalidateQueries({ queryKey: ["shop", "order", reference] });
    if (result.status === "saved") return null;
    if (result.status === "invalid") return result.message;
    if (result.status === "closed") return "This order is no longer waiting for payment.";
    return gone;
  };

  return (
    <ShopOrderView
      order={order.data.order}
      staffPreview={order.data.staffPreview}
      payment={<PaymentForm order={order.data.order} previewOnly={preview.active} onSend={onSend} />}
    />
  );
}
