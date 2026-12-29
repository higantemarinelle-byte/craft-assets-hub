// Small shared pieces of the Craft Shop pages. Token classes only, so the
// Craft Studio colours and Lato keep applying.

import { Link, useRouter, type ErrorComponentProps } from "@tanstack/react-router";
import { Shirt, Truck } from "lucide-react";
import type { ReactNode } from "react";
import { StorefrontAssetImage } from "@/components/site/StorefrontAssetImage";
import { Band, Wrap, btnGhost, btnPrimary, h1Class, leadClass } from "@/components/site/events/ui";
import { freeDeliveryTitle, type FreeDelivery } from "@/lib/shop/shop-rules";

const ASSET_PREFIX = "asset:";

/** The flat light-grey stage every product photo sits on. */
export const stageClass = "relative aspect-square overflow-hidden rounded-[18px] bg-ink/[0.06]";

/** A product photo: a Media Library ID ("asset:<id>") or a plain address. */
export function ShopImage({
  src,
  alt,
  priority = false,
  className = "h-full w-full object-contain",
}: {
  src: string | null | undefined;
  alt: string;
  priority?: boolean;
  className?: string;
}) {
  const loading = priority ? ({ loading: "eager", fetchPriority: "high" } as const) : ({ loading: "lazy" } as const);
  if (src?.startsWith(ASSET_PREFIX)) {
    return <StorefrontAssetImage assetId={src.slice(ASSET_PREFIX.length)} alt={alt} className={className} {...loading} />;
  }
  if (src) return <img src={src} alt={alt} className={className} {...loading} />;
  return (
    <div className="grid h-full w-full place-items-center text-ink/25" role="img" aria-label={`${alt}: photo coming soon`}>
      <Shirt className="size-[38%]" strokeWidth={1.25} aria-hidden="true" />
    </div>
  );
}

/** The free delivery offer: headline, with the owner's small line under it. */
export function FreeDeliveryBanner({ freeDelivery, className = "" }: { freeDelivery: FreeDelivery; className?: string }) {
  const note = freeDelivery.note.trim();
  return (
    <div className={`flex items-center gap-3 rounded-2xl border border-cyan/50 bg-cyan/10 px-4 py-3 ${className}`}>
      <span className="grid size-10 shrink-0 place-items-center rounded-full bg-cyan text-white">
        <Truck className="size-5" aria-hidden="true" />
      </span>
      <span className="min-w-0">
        <span className="block text-[16px] leading-snug font-black text-ink">{freeDeliveryTitle(freeDelivery)}</span>
        {note && <span className="block text-[14px] leading-snug text-ink/70">{note}</span>}
      </span>
    </div>
  );
}

export function StaffPreviewNote() {
  return (
    <p role="status" className="mb-6 rounded-xl border border-yellow bg-yellow/25 px-4 py-3 text-[15px] font-bold text-ink">
      The shop is hidden from the public. Only signed-in staff can see this page.
    </p>
  );
}

function Message({ title, text, children }: { title: string; text: string; children?: ReactNode }) {
  return (
    <Band tone="paper">
      <Wrap>
        <div className="mx-auto flex max-w-[600px] flex-col items-center text-center">
          <h1 className={h1Class}>{title}</h1>
          <p className={`${leadClass} mt-4`}>{text}</p>
          {children && <div className="mt-7 flex flex-wrap justify-center gap-3">{children}</div>}
        </div>
      </Wrap>
    </Band>
  );
}

export function ShopComingSoon() {
  return (
    <Message
      title="Craft Shop is coming soon"
      text="We're getting our ready-made designs ready. Until then, we'd love to help with your event or your printing."
    >
      <Link to="/quote" className={btnPrimary}>Request a quote</Link>
      <Link to="/print-services" className={btnGhost}>Print services</Link>
    </Message>
  );
}

export function ShopProductNotFound() {
  return (
    <Message title="We couldn't find that design" text="It may have sold out for good or the link may be wrong.">
      <Link to="/shop" className={btnPrimary}>Back to Craft Shop</Link>
    </Message>
  );
}

export function ShopError({ reset }: ErrorComponentProps) {
  const router = useRouter();
  return (
    <Message title="The shop didn't load just now" text="Please try again in a moment.">
      <button
        type="button"
        className={btnGhost}
        onClick={() => {
          void router.invalidate();
          reset();
        }}
      >
        Try again
      </button>
    </Message>
  );
}
