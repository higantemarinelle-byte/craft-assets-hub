// Shared pieces of the Craft Shop checkout and order pages. Token classes
// only, so the Craft Studio colours and Lato keep applying.

import { Check } from "lucide-react";
import type { ReactNode } from "react";
import { StorefrontAssetImage } from "@/components/site/StorefrontAssetImage";
import { peso } from "@/lib/shop/shop-rules";
import { PAYMENT_METHOD_LABELS, feeLabel, type OrderStep, type PaymentQr } from "@/lib/shop/shop-order-rules";

export const focusRing = "focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-cyan";
const inputBase = `w-full min-h-12 rounded-xl border-2 bg-card px-3.5 py-3 text-base text-ink ${focusRing}`;
export const inputClass = (bad: boolean) => `${inputBase} ${bad ? "border-destructive" : "border-ink/15"}`;
export const labelClass = "mb-1.5 block font-black text-ink";
export const panelClass = "rounded-[20px] border border-ink/10 bg-card p-5 sm:p-6";
export const panelTitleClass = "text-display text-[21px] font-black leading-tight text-ink";

export function Field({
  id,
  label,
  hint,
  error,
  children,
}: {
  id: string;
  label: string;
  hint?: string;
  error?: string | undefined;
  children: ReactNode;
}) {
  return (
    <div className="mb-[18px]">
      <label htmlFor={id} className={labelClass}>
        {label}
      </label>
      {children}
      {hint && (
        <p id={`${id}-hint`} className="mt-1 text-sm text-ink/70">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className="mt-1 text-sm font-bold text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

export function describedBy(id: string, hint: boolean, error: boolean): string | undefined {
  return [hint ? `${id}-hint` : "", error ? `${id}-error` : ""].filter(Boolean).join(" ") || undefined;
}

export function ErrorNote({ children }: { children: ReactNode }) {
  return (
    <div role="alert" className="rounded-xl border-2 border-destructive bg-card p-4 font-bold text-ink">
      {children}
    </div>
  );
}

/** Subtotal, delivery fee and total. `fee` is null until a delivery area is chosen. */
export function TotalsList({
  subtotal,
  feeName,
  fee,
  total,
  totalLabel = "Total",
}: {
  subtotal: number;
  feeName: string;
  fee: number | null;
  total: number;
  totalLabel?: string;
}) {
  return (
    <dl className="flex flex-col gap-2 text-[16px] text-ink">
      <div className="flex items-baseline justify-between gap-4">
        <dt>Subtotal</dt>
        <dd className="font-bold">{peso(subtotal)}</dd>
      </div>
      <div className="flex items-baseline justify-between gap-4">
        <dt className="min-w-0">{feeName}</dt>
        <dd className="shrink-0 font-bold">{fee === null ? "Choose an area" : feeLabel(fee)}</dd>
      </div>
      <div className="mt-1 flex items-baseline justify-between gap-4 border-t border-ink/10 pt-3">
        <dt className="text-[17px] font-black">{totalLabel}</dt>
        <dd className="text-[26px] font-black">{peso(total)}</dd>
      </div>
    </dl>
  );
}

export function OrderStepper({ steps }: { steps: OrderStep[] }) {
  return (
    <ol className="grid gap-3 sm:grid-cols-4 sm:gap-2" aria-label="Order progress">
      {steps.map((step, i) => {
        const done = step.state === "done";
        const current = step.state === "current";
        return (
          <li
            key={step.key}
            {...(current ? { "aria-current": "step" as const } : {})}
            className={`flex items-center gap-3 rounded-2xl border-2 px-3.5 py-3 ${
              current ? "border-magenta bg-magenta/10" : done ? "border-ink/15 bg-card" : "border-dashed border-ink/15 bg-transparent"
            }`}
          >
            <span
              className={`grid size-8 shrink-0 place-items-center rounded-full text-[15px] font-black ${
                current ? "bg-magenta text-cream" : done ? "bg-ink text-cream" : "bg-ink/10 text-ink/60"
              }`}
              aria-hidden="true"
            >
              {done ? <Check className="size-4" /> : i + 1}
            </span>
            <span className={`min-w-0 text-[15px] leading-tight font-black ${done || current ? "text-ink" : "text-ink/60"}`}>
              {step.label}
              <span className="sr-only">{done ? " (done)" : current ? " (now)" : " (not yet)"}</span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}

/** The QR codes to pay with, the exact amount and what to write in the payment note. */
export function QrPayPanel({ qrs, total, reference }: { qrs: PaymentQr[]; total: number; reference: string }) {
  return (
    <section className={panelClass} aria-labelledby="qr-pay-title">
      <h2 id="qr-pay-title" className={panelTitleClass}>
        Pay by QR
      </h2>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <p className="rounded-2xl bg-cream p-4">
          <span className="block text-sm font-bold text-ink/70">Pay exactly</span>
          <span className="block text-[30px] leading-tight font-black text-ink">{peso(total)}</span>
        </p>
        <p className="rounded-2xl bg-cream p-4">
          <span className="block text-sm font-bold text-ink/70">Put this in the payment note</span>
          <span className="block text-[22px] leading-tight font-black break-all text-ink">{reference}</span>
        </p>
      </div>
      {qrs.length === 0 ? (
        <p className="mt-4 font-bold text-ink">
          Our QR code isn&apos;t showing right now. Please reply to your order email and we&apos;ll send the payment details.
        </p>
      ) : (
        <ul className={`mt-5 grid gap-4 ${qrs.length > 1 ? "sm:grid-cols-2" : ""}`}>
          {qrs.map((qr) => (
            <li key={qr.method} className="flex flex-col items-center rounded-2xl border border-ink/10 p-4 text-center">
              <p className="text-[17px] font-black text-ink">{PAYMENT_METHOD_LABELS[qr.method]}</p>
              {qr.accountName && <p className="text-[15px] text-ink/70">{qr.accountName}</p>}
              <div className="mt-3 grid aspect-square w-full max-w-[280px] place-items-center overflow-hidden rounded-xl bg-white p-2">
                <StorefrontAssetImage
                  assetId={qr.assetId}
                  alt={`${PAYMENT_METHOD_LABELS[qr.method]} QR code`}
                  className="h-full w-full object-contain"
                  loading="eager"
                />
              </div>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-4 text-[15px] text-ink/70">Scan with your banking or e-wallet app, then enter your payment reference number below.</p>
    </section>
  );
}
