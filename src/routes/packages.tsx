import { createFileRoute } from "@tanstack/react-router";
import { pageHead } from "@/lib/seo";
import { useEventsContent } from "@/lib/storefront/events";
import { PackageGrid, serviceLabel } from "@/components/site/events/sections";
import { Band, QuoteLink, Wrap, h1Class, h2Class, h3Class, leadClass } from "@/components/site/events/ui";

export const Route = createFileRoute("/packages")({
  head: () =>
    pageHead({
      title: "Event packages: Pick & Press and photo booth | Craft & Cling",
      description:
        "Compare our Pick & Press and photo booth packages, or book both as a bundle. Pick a starting point and we'll tailor a quote to your event.",
      path: "/packages",
    }),
  component: Packages,
});

function Packages() {
  const events = useEventsContent();
  const p = events.packages;
  return (
    <>
      <Band tone="paper">
        <Wrap>
          <h1 className={h1Class}>Packages</h1>
          <p className={`${leadClass} mt-4`}>{p.intro}</p>
        </Wrap>
      </Band>

      <Band>
        <Wrap>
          <h2 className={h2Class}>{serviceLabel(events, "pick-press")}</h2>
          <PackageGrid events={events} service="pick-press" />
          {p.pickPressNote && <p className="mt-[18px] max-w-[62ch] text-[15px] text-ink/70">{p.pickPressNote}</p>}
        </Wrap>
      </Band>

      <Band tone="paper">
        <Wrap>
          <h2 className={h2Class}>{serviceLabel(events, "photo-booth")}</h2>
          <PackageGrid events={events} service="photo-booth" />
        </Wrap>
      </Band>

      <Band>
        <Wrap>
          <div className="flex max-w-[760px] flex-col items-start rounded-[22px] border-2 border-cyan bg-card p-[26px]">
            {p.bundle.tag && (
              <span className="mb-2.5 rounded-full bg-cyan px-3 py-1 text-[13px] font-black text-ink">{p.bundle.tag}</span>
            )}
            <h2 className={h3Class}>{p.bundle.title}</h2>
            <p className="mt-2 mb-5 max-w-[62ch] text-ink/80">{p.bundle.text}</p>
            <QuoteLink service="bundle" />
          </div>
        </Wrap>
      </Band>
    </>
  );
}
