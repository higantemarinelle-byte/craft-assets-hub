// Shared layout pieces for the events pages. Token classes only (ink,
// magenta, cyan, yellow, cream, card) so Craft Studio colours keep applying.

import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { QUOTE_CTA_LABEL } from "@/content/site";
import type { ServiceKey } from "@/lib/storefront/events-content";

const focus = "focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-cyan";

export const btnBase = `inline-flex min-h-12 items-center justify-center gap-2 rounded-full border-2 px-6 text-lg font-black whitespace-nowrap transition ${focus}`;
export const btnPrimary = `${btnBase} border-magenta bg-magenta text-cream hover:border-ink hover:bg-ink`;
export const btnGhost = `${btnBase} border-ink bg-transparent text-ink hover:bg-ink hover:text-cream`;
export const btnOnMagenta = `${btnBase} border-card bg-card text-magenta hover:border-ink hover:bg-ink hover:text-cream`;

export const h1Class = "text-display text-[clamp(34px,5.4vw,58px)] font-black leading-[1.08] text-balance text-ink";
export const h2Class = "text-display text-[clamp(28px,3.6vw,42px)] font-black leading-[1.08] text-balance text-ink";
export const h3Class = "text-display text-[21px] font-black leading-tight text-ink";
export const leadClass = "max-w-[62ch] text-[19px] leading-relaxed text-ink/70";
export const cardClass = "flex flex-col rounded-[20px] border border-ink/10 bg-card p-6";
export const moreLinkClass = `mt-auto font-black text-magenta hover:underline ${focus}`;

export function Band({
  tone = "plain",
  id,
  className = "",
  children,
}: {
  tone?: "plain" | "paper";
  id?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section
      id={id}
      className={`${tone === "paper" ? "bg-cream" : "bg-card"} scroll-mt-24 py-[clamp(44px,6vw,88px)] ${className}`}
    >
      {children}
    </section>
  );
}

export function Wrap({ className = "", children }: { className?: string; children: ReactNode }) {
  return <div className={`mx-auto w-full max-w-[1240px] px-[max(5vw,16px)] ${className}`}>{children}</div>;
}

export function Split({ children }: { children: ReactNode }) {
  return <Wrap className="grid items-center gap-[clamp(24px,4vw,56px)] md:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">{children}</Wrap>;
}

export function CardGrid({ className = "", children }: { className?: string; children: ReactNode }) {
  return <div className={`grid gap-[22px] sm:grid-cols-2 lg:grid-cols-3 ${className}`}>{children}</div>;
}

/** The one call to action. Optionally pre-fills the quote form. */
export function QuoteLink({
  service,
  pkg,
  label = QUOTE_CTA_LABEL,
  className = btnPrimary,
}: {
  service?: ServiceKey;
  pkg?: string;
  label?: string;
  className?: string;
}) {
  const search = { ...(service ? { service } : {}), ...(pkg ? { package: pkg } : {}) };
  return (
    <Link to="/quote" search={search} className={className}>
      {label}
    </Link>
  );
}

const TILE_TONES = {
  magenta: "bg-magenta/10 text-magenta",
  cyan: "bg-cyan/15 text-cyan",
  yellow: "bg-yellow/30 text-ink",
} as const;

export function IconTile({ tone, children }: { tone: keyof typeof TILE_TONES; children: ReactNode }) {
  return <div className={`mb-3.5 grid size-[52px] place-items-center rounded-[14px] ${TILE_TONES[tone]}`}>{children}</div>;
}

export function Chips({ items }: { items: string[] }) {
  return (
    <ul className="my-3.5 flex flex-wrap gap-2">
      {items.map((t) => (
        <li key={t} className="rounded-full border border-ink/10 bg-card px-3.5 py-1.5 text-[15px] font-bold text-ink">
          {t}
        </li>
      ))}
    </ul>
  );
}
