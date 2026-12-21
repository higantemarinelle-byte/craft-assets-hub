// Find a Craft Shop order with its reference and the email it was placed with.

import { Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState, type FormEvent } from "react";
import { Band, Wrap, btnPrimary, h1Class, leadClass } from "@/components/site/events/ui";
import { ErrorNote, Field, describedBy, focusRing, inputClass } from "@/components/shop/OrderParts";
import { ShopComingSoon, StaffPreviewNote } from "@/components/shop/ShopParts";
import { rememberOrderEmail } from "@/lib/shop/order-session";
import { lookupShopOrder } from "@/lib/shop/shop-orders.functions";
import { orderAccessSchema } from "@/lib/shop/shop-order-rules";
import { shopConfigQuery, useShopViewer } from "@/lib/shop/shop.queries";
import { useStudioPreview } from "@/lib/studio-preview/context";

const NOT_FOUND = "We couldn't find an order with that reference and email. Please check both and try again.";

export function ShopTrackForm({
  staffPreview,
  busy,
  error,
  onLookup,
}: {
  staffPreview: boolean;
  busy: boolean;
  error: string | null;
  onLookup: (reference: string, email: string) => void;
}) {
  const [reference, setReference] = useState("");
  const [email, setEmail] = useState("");
  const [errors, setErrors] = useState<{ reference?: string; email?: string }>({});

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (busy) return;
    const ref = orderAccessSchema.shape.reference.safeParse(reference);
    const mail = orderAccessSchema.shape.email.safeParse(email);
    const next: { reference?: string; email?: string } = {};
    if (!ref.success) next.reference = "Enter the reference from your order email, like SHOP-2026-0001.";
    if (!mail.success || !mail.data) next.email = "Enter the email address you used for the order.";
    setErrors(next);
    if (!ref.success) return document.getElementById("track-ref")?.focus();
    if (!mail.success || !mail.data) return document.getElementById("track-email")?.focus();
    onLookup(ref.data, mail.data);
  };

  return (
    <Band tone="paper">
      <Wrap>
        <div className="mx-auto max-w-[560px]">
          {staffPreview && <StaffPreviewNote />}
          <h1 className={h1Class}>Track your order</h1>
          <p className={`${leadClass} mt-4`}>Enter your order reference and the email address you used at checkout.</p>
          {error && (
            <div className="mt-5">
              <ErrorNote>{error}</ErrorNote>
            </div>
          )}
          <form onSubmit={submit} noValidate className="mt-6" aria-label="Track your order">
            <Field id="track-ref" label="Order reference" hint="It looks like SHOP-2026-0001 and is in your order email." error={errors.reference}>
              <input
                id="track-ref"
                value={reference}
                onChange={(e) => setReference(e.target.value)}
                maxLength={40}
                autoComplete="off"
                autoCapitalize="characters"
                className={inputClass(!!errors.reference)}
                aria-invalid={!!errors.reference}
                aria-describedby={describedBy("track-ref", true, !!errors.reference)}
              />
            </Field>
            <Field id="track-email" label="Email" error={errors.email}>
              <input
                id="track-email"
                type="email"
                autoComplete="email"
                maxLength={255}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className={inputClass(!!errors.email)}
                aria-invalid={!!errors.email}
                aria-describedby={describedBy("track-email", false, !!errors.email)}
              />
            </Field>
            <button type="submit" disabled={busy} className={`${btnPrimary} disabled:opacity-60`}>
              {busy ? "Looking…" : "Find my order"}
            </button>
          </form>
          <p className="mt-6 text-[15px] text-ink/70">
            Have an account? Your orders are also under{" "}
            <Link to="/account" className={`font-bold text-magenta underline ${focusRing}`}>
              My Projects
            </Link>
            .
          </p>
        </div>
      </Wrap>
    </Band>
  );
}

export function ShopTrackPage() {
  const viewer = useShopViewer();
  const preview = useStudioPreview();
  const navigate = useNavigate();
  const lookup = useServerFn(lookupShopOrder);
  const config = useQuery(shopConfigQuery(viewer));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!config.data || !config.data.open) return <ShopComingSoon />;

  const onLookup = async (reference: string, email: string) => {
    if (preview.active) return;
    setBusy(true);
    setError(null);
    try {
      const result = await lookup({ data: { reference, email } });
      if (result.status !== "found") return setError(NOT_FOUND);
      rememberOrderEmail(reference, email);
      await navigate({ to: "/shop/order/$reference", params: { reference } });
    } catch {
      setError("We couldn't look that up just now. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return <ShopTrackForm staffPreview={config.data.staffPreview} busy={busy} error={error} onLookup={(r, e) => void onLookup(r, e)} />;
}
