// Reusable sections for the events pages. All copy comes from the theme's
// `events` slice (Craft Studio), never from this file.

import { Link } from "@tanstack/react-router";
import { Camera, Check, Gift, LayoutGrid, ShoppingBag, Stamp } from "lucide-react";
import {
  COLLAGE_BUNDLED,
  STEP_BUNDLED,
  enabledPackages,
  type EventsContent,
  type EventsPackage,
  type ServiceKey,
} from "@/lib/storefront/events-content";
import { EventPhoto } from "./EventPhoto";
import {
  CardGrid,
  IconTile,
  QuoteLink,
  Wrap,
  btnGhost,
  btnOnMagenta,
  btnPrimary,
  cardClass,
  h1Class,
  h3Class,
  leadClass,
  moreLinkClass,
} from "./ui";

// Stacking: the bottom photo sits lowest and the right photo highest, so a
// photo only ever overlaps another photo's picture, never its caption.
const COLLAGE_POS = [
  "left-0 top-[4%] z-[2] h-[54%] w-[60%] -rotate-[5deg]",
  "right-0 top-[20%] z-[3] h-[50%] w-[44%] rotate-[4deg]",
  "bottom-0 left-[14%] z-[1] h-[41%] w-[48%] rotate-[2deg]",
] as const;

/** Styled collage hero: text left, three tilted photos right, soft brand
 *  shapes in the far top-right corner behind the photos and clear of the text. */
export function HeroCollage({ events }: { events: EventsContent }) {
  const hero = events.home.hero;
  return (
    <section className="relative isolate overflow-hidden bg-linear-to-br from-card via-cream to-magenta/15">
      <svg
        className="pointer-events-none absolute inset-0 -z-10 size-full"
        viewBox="0 0 1200 700"
        preserveAspectRatio="xMidYMid slice"
        aria-hidden="true"
      >
        <polygon points="1040,40 1180,10 1110,150" className="fill-magenta/80" />
        <polygon points="1120,170 1200,140 1170,260" className="fill-cyan/75" />
      </svg>
      <Wrap className="grid items-center gap-[clamp(24px,4vw,56px)] py-[clamp(36px,6vw,84px)] md:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
        <div>
          {hero.eyebrow && (
            <span className="mb-4 inline-block rounded-full border-2 border-ink bg-card px-3.5 py-1 text-[15px] font-black text-ink">
              {hero.eyebrow}
            </span>
          )}
          <h1 className={h1Class}>{hero.headline}</h1>
          <p className={`${leadClass} mt-4`}>{hero.body}</p>
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <QuoteLink label={hero.primaryLabel} />
            <Link to="/pick-and-press" hash="how" className={btnGhost}>
              {hero.secondaryLabel}
            </Link>
          </div>
          <p className="mt-4 max-w-[62ch] text-[15px] text-ink/70">{events.home.serviceArea}</p>
        </div>
        <div className="relative mx-auto aspect-[1/0.92] w-full max-w-[460px] md:max-w-[620px]">
          {hero.collage.slice(0, 3).map((slot, i) => (
            <figure
              key={i}
              className={`absolute m-0 rounded-md bg-card p-2.5 pb-[38px] shadow-[0_22px_44px_rgb(0_0_0/0.2)] motion-reduce:rotate-0 ${COLLAGE_POS[i] ?? ""}`}
            >
              <EventPhoto
                bundled={COLLAGE_BUNDLED[i] ?? "04"}
                assetId={slot.assetId}
                alt={slot.alt}
                sizes="(max-width: 767px) 60vw, 30vw"
                priority={i === 0}
                className={`size-full rounded-[3px] object-cover ${i === 1 ? "object-[50%_20%]" : ""}`}
              />
              {slot.caption && (
                <figcaption className="absolute inset-x-0 bottom-[9px] text-center text-sm font-black text-ink">
                  {slot.caption}
                </figcaption>
              )}
            </figure>
          ))}
          {hero.sticker && (
            <div className="absolute right-[4%] top-0 z-[4] max-w-[150px] rotate-[4deg] rounded-2xl bg-yellow px-3 py-2.5 text-center text-sm font-black leading-tight text-ink shadow-[0_8px_0_rgb(0_0_0/0.18)] motion-reduce:rotate-0 sm:max-w-[190px] sm:px-[18px] sm:py-4 sm:text-[17px]">
              {hero.sticker}
            </div>
          )}
        </div>
      </Wrap>
    </section>
  );
}

const SERVICE_CARD_META = [
  { to: "/pick-and-press", tone: "magenta", Icon: ShoppingBag },
  { to: "/photo-booth", tone: "cyan", Icon: Camera },
  { to: "/packages", tone: "yellow", Icon: Gift },
] as const;

export function ServiceCards({ events }: { events: EventsContent }) {
  return (
    <CardGrid className="mt-[26px]">
      {events.home.serviceCards.slice(0, 3).map((card, i) => {
        const meta = SERVICE_CARD_META[i] ?? SERVICE_CARD_META[0];
        const Icon = meta.Icon;
        return (
          <div key={i} className={cardClass}>
            <IconTile tone={meta.tone}>
              <Icon className="size-[26px]" aria-hidden="true" />
            </IconTile>
            <h3 className={h3Class}>{card.title}</h3>
            <p className="mt-2 mb-4 text-base text-ink/70">{card.text}</p>
            {card.linkLabel && (
              <Link to={meta.to} className={moreLinkClass}>
                {card.linkLabel}
              </Link>
            )}
          </div>
        );
      })}
    </CardGrid>
  );
}

const STEP_ICONS = [Check, LayoutGrid, Stamp] as const;

export function Steps({ events }: { events: EventsContent }) {
  return (
    <ol className="mt-[26px] grid list-none gap-[22px] p-0 sm:grid-cols-2 lg:grid-cols-3">
      {events.home.steps.slice(0, 3).map((step, i) => {
        const Icon = STEP_ICONS[i] ?? Check;
        return (
          <li key={i} className="overflow-hidden rounded-[20px] border border-ink/10 bg-card">
            <EventPhoto
              bundled={STEP_BUNDLED[i] ?? "03"}
              assetId={step.assetId}
              alt={step.alt}
              sizes="(max-width: 639px) 100vw, (max-width: 1023px) 50vw, 400px"
              className="aspect-[4/3] w-full object-cover"
            />
            <div className="px-[22px] py-5">
              <h3 className={`${h3Class} flex items-center gap-2.5`}>
                <Icon className="size-6 shrink-0 text-magenta" strokeWidth={2.6} aria-hidden="true" />
                {step.title}
              </h3>
              <p className="mt-2 text-base text-ink/70">{step.text}</p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

export function PackageCard({
  service,
  serviceLabel,
  pkg,
}: {
  service: ServiceKey;
  serviceLabel: string;
  pkg: EventsPackage;
}) {
  return (
    <div className={`flex flex-col rounded-[22px] border-2 bg-card p-[26px] ${pkg.tag ? "border-cyan" : "border-ink/10"}`}>
      {pkg.tag && (
        <span className="mb-2.5 self-start rounded-full bg-cyan px-3 py-1 text-[13px] font-black text-ink">{pkg.tag}</span>
      )}
      <h3 className={h3Class}>
        {serviceLabel} {pkg.name}
      </h3>
      <p className="mt-1 mb-3 font-black text-ink/60">Price on request</p>
      <ul className="mb-[22px] list-none p-0">
        {pkg.inclusions.map((line, i) => (
          <li key={i} className="flex gap-2.5 border-b border-dashed border-ink/15 py-1.5 text-base text-ink">
            <Check className="mt-1 size-4 shrink-0 text-magenta" strokeWidth={3} aria-hidden="true" />
            <span>{line}</span>
          </li>
        ))}
      </ul>
      <QuoteLink service={service} pkg={pkg.name} className={`${btnPrimary} mt-auto w-full`} />
    </div>
  );
}

export function serviceLabel(events: EventsContent, key: ServiceKey): string {
  return events.form.services.find((s) => s.key === key)?.label ?? key;
}

export function PackageGrid({ events, service }: { events: EventsContent; service: "pick-press" | "photo-booth" }) {
  const list = enabledPackages(service === "pick-press" ? events.packages.pickPress : events.packages.photoBooth);
  const label = serviceLabel(events, service);
  return (
    <CardGrid className="mt-[22px]">
      {list.map((pkg) => (
        <PackageCard key={pkg.id} service={service} serviceLabel={label} pkg={pkg} />
      ))}
    </CardGrid>
  );
}

export function FaqList({ events }: { events: EventsContent }) {
  const faqs = events.faqs.filter((f) => f.enabled);
  return (
    <div className="mt-[18px] max-w-[820px]">
      {faqs.map((f) => (
        <details key={f.id} className="mb-2.5 rounded-[14px] border border-ink/10 bg-card px-5 py-1">
          <summary className="cursor-pointer py-3.5 text-lg font-black text-ink focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-cyan">
            {f.question}
          </summary>
          <p className="max-w-[62ch] pb-4 text-ink/80">{f.answer}</p>
        </details>
      ))}
    </div>
  );
}

/** Closing band shown above the footer on every public page. */
export function CtaBand({ events }: { events: EventsContent }) {
  const cta = events.home.cta;
  return (
    <section className="bg-card py-[clamp(44px,6vw,88px)]">
      <Wrap>
        <div className="flex flex-wrap items-center justify-between gap-6 rounded-[26px] bg-magenta p-[clamp(28px,4vw,48px)] text-cream">
          <div>
            <h2 className="text-display text-[clamp(28px,3.6vw,42px)] font-black leading-[1.08] text-cream">{cta.heading}</h2>
            <p className="mt-1.5 text-cream">{cta.text}</p>
          </div>
          <QuoteLink label={cta.buttonLabel} className={btnOnMagenta} />
        </div>
      </Wrap>
    </section>
  );
}
