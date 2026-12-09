import { createFileRoute } from "@tanstack/react-router";
import { pageHead } from "@/lib/seo";
import { PICK_PRESS_BUNDLED } from "@/lib/storefront/events-content";
import { useEventsContent } from "@/lib/storefront/events";
import { EventPhoto } from "@/components/site/events/EventPhoto";
import { FaqList, PackageGrid, Steps } from "@/components/site/events/sections";
import { Band, CardGrid, Chips, QuoteLink, Split, Wrap, cardClass, h1Class, h2Class, h3Class, leadClass } from "@/components/site/events/ui";

export const Route = createFileRoute("/pick-and-press")({
  head: () =>
    pageHead({
      title: "Pick & Press souvenir booth for events | Craft & Cling",
      description:
        "An on-site souvenir station: guests choose an item and designs made for your theme, and our team heat-presses it on the spot. Based in Angeles, Pampanga.",
      path: "/pick-and-press",
    }),
  component: PickAndPress,
});

const POINTS = [
  { title: "About 15 designs, made for your event", text: "We create a set of designs that match your theme, plus letters so guests can add a name." },
  { title: "Our team runs the booth", text: "Three to four staff set up, help guests choose, press every piece and pack down." },
  { title: "Ready to take home", text: "Each souvenir is pressed while the guest waits, so it goes home the same day." },
];

function PickAndPress() {
  const events = useEventsContent();
  return (
    <>
      <Band tone="paper">
        <Split>
          <div>
            <h1 className={h1Class}>Pick &amp; Press booth</h1>
            <p className={`${leadClass} mt-4`}>
              An on-site souvenir station. Your guests choose an item and their designs, and our team heat-presses it on
              the spot, so everyone leaves with something made just for them.
            </p>
            <Chips items={["Totes", "Shirts", "Caps", "Pouches", "and more"]} />
            <div className="mt-5">
              <QuoteLink service="pick-press" />
            </div>
          </div>
          <EventPhoto
            bundled={PICK_PRESS_BUNDLED}
            assetId={events.pages.pickPress.photo.assetId}
            alt={events.pages.pickPress.photo.alt}
            sizes="(max-width: 767px) 100vw, 45vw"
            priority
            className="aspect-[4/3] w-full rounded-[22px] object-cover"
          />
        </Split>
      </Band>

      <Band>
        <Wrap>
          <CardGrid>
            {POINTS.map((p) => (
              <div key={p.title} className={cardClass}>
                <h2 className={h3Class}>{p.title}</h2>
                <p className="mt-2 text-base text-ink/70">{p.text}</p>
              </div>
            ))}
          </CardGrid>
        </Wrap>
      </Band>

      <Band tone="paper" id="how">
        <Wrap>
          <h2 className={h2Class}>How it works</h2>
          <Steps events={events} />
        </Wrap>
      </Band>

      <Band>
        <Wrap>
          <h2 className={h2Class}>Pick &amp; Press packages</h2>
          <p className={`${leadClass} mt-3`}>Every event is different, so we quote each one. Minimum 50 souvenirs.</p>
          <PackageGrid events={events} service="pick-press" />
        </Wrap>
      </Band>

      <Band tone="paper">
        <Wrap>
          <h2 className={h2Class}>Good to know</h2>
          <FaqList events={events} />
        </Wrap>
      </Band>
    </>
  );
}
