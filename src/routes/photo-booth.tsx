import { createFileRoute } from "@tanstack/react-router";
import { Images, LayoutTemplate, PartyPopper, Users } from "lucide-react";
import { pageHead } from "@/lib/seo";
import { useEventsContent } from "@/lib/storefront/events";
import { PackageGrid } from "@/components/site/events/sections";
import { Band, IconTile, QuoteLink, Split, Wrap, cardClass, h1Class, h2Class, h3Class, leadClass } from "@/components/site/events/ui";

export const Route = createFileRoute("/photo-booth")({
  head: () =>
    pageHead({
      title: "Photo booth for events | Craft & Cling",
      description:
        "Instant 4R prints or half-4R strips with a print layout matched to your event's theme, plus backdrop, props and our staff on site. Request a quote.",
      path: "/photo-booth",
    }),
  component: PhotoBooth,
});

const INCLUDED = [
  { title: "4R prints or half-4R strips", text: "Choose full 4R prints or two strips from each 4R sheet.", Icon: Images, tone: "magenta" },
  { title: "A layout matched to your theme", text: "We design the print frame around your event, names and date.", Icon: LayoutTemplate, tone: "cyan" },
  { title: "Backdrop and props", text: "Everything guests need for a fun shot.", Icon: PartyPopper, tone: "yellow" },
  { title: "Our staff on site", text: "One to two people run the booth and hand out prints.", Icon: Users, tone: "magenta" },
] as const;

/** A drawing of the two print formats. Deliberately not a photo: we have no
 *  photo booth photos yet and never show a stand-in for one. */
function PrintFormatsDrawing() {
  return (
    <svg viewBox="0 0 520 360" role="img" aria-label="Drawing of a 4R print and a half-4R photo strip with themed frames" className="h-auto w-full">
      <g transform="rotate(-4 165 180)">
        <rect x="40" y="30" width="250" height="300" rx="10" className="fill-card stroke-ink/15" strokeWidth="3" />
        <rect x="60" y="50" width="210" height="160" rx="6" className="fill-cyan/15" />
        <circle cx="130" cy="120" r="30" className="fill-cyan/50" />
        <circle cx="200" cy="130" r="26" className="fill-magenta/45" />
        <rect x="60" y="225" width="210" height="34" rx="6" className="fill-yellow" />
        <text x="165" y="248" textAnchor="middle" fontWeight="900" fontSize="16" className="fill-ink">Your theme here</text>
        <text x="165" y="300" textAnchor="middle" fontWeight="700" fontSize="14" className="fill-ink/70">4R print</text>
      </g>
      <g transform="rotate(5 410 185)">
        <rect x="350" y="20" width="120" height="330" rx="8" className="fill-card stroke-ink/15" strokeWidth="3" />
        <rect x="364" y="34" width="92" height="70" rx="5" className="fill-magenta/15" />
        <rect x="364" y="112" width="92" height="70" rx="5" className="fill-cyan/15" />
        <rect x="364" y="190" width="92" height="70" rx="5" className="fill-yellow/40" />
        <rect x="364" y="270" width="92" height="30" rx="5" className="fill-ink" />
        <text x="410" y="290" textAnchor="middle" fontWeight="900" fontSize="12" className="fill-cream">Your event</text>
        <text x="410" y="330" textAnchor="middle" fontWeight="700" fontSize="12" className="fill-ink/70">Half-4R strip</text>
      </g>
    </svg>
  );
}

function PhotoBooth() {
  const events = useEventsContent();
  return (
    <>
      <Band tone="paper">
        <Split>
          <div>
            <h1 className={h1Class}>Photo booth</h1>
            <p className={`${leadClass} mt-4 mb-5`}>
              Instant prints your guests can take home, with a layout designed to match your event&apos;s theme.
            </p>
            <QuoteLink service="photo-booth" />
          </div>
          <PrintFormatsDrawing />
        </Split>
      </Band>

      <Band>
        <Wrap>
          <h2 className={h2Class}>What&apos;s included</h2>
          <div className="mt-[22px] grid gap-[22px] sm:grid-cols-2 lg:grid-cols-4">
            {INCLUDED.map(({ title, text, Icon, tone }) => (
              <div key={title} className={cardClass}>
                <IconTile tone={tone}>
                  <Icon className="size-[26px]" aria-hidden="true" />
                </IconTile>
                <h3 className={h3Class}>{title}</h3>
                <p className="mt-2 text-base text-ink/70">{text}</p>
              </div>
            ))}
          </div>
        </Wrap>
      </Band>

      <Band tone="paper">
        <Wrap>
          <h2 className={h2Class}>Photo booth packages</h2>
          <PackageGrid events={events} service="photo-booth" />
        </Wrap>
      </Band>
    </>
  );
}
