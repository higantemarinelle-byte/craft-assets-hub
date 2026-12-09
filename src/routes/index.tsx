import { createFileRoute, Link } from "@tanstack/react-router";
import { SITE_URL } from "@/content/site";
import { pageHead } from "@/lib/seo";
import { SHARE_IMAGE_PATH } from "@/lib/storefront/event-photos";
import { STRIP_BUNDLED, THEME_BLOCK_BUNDLED } from "@/lib/storefront/events-content";
import { useEventsContent } from "@/lib/storefront/events";
import { EventPhoto } from "@/components/site/events/EventPhoto";
import { HeroCollage, ServiceCards, Steps } from "@/components/site/events/sections";
import { Band, Chips, QuoteLink, Split, Wrap, btnGhost, h2Class, leadClass } from "@/components/site/events/ui";

export const Route = createFileRoute("/")({
  head: () =>
    pageHead({
      title: "Craft & Cling — On-site souvenirs and photo booth for events",
      description:
        "Souvenirs your guests make on the spot. Our Pick & Press booth and photo booth are designed around your event's theme. Based in Angeles, Pampanga.",
      path: "/",
      image: `${SITE_URL}${SHARE_IMAGE_PATH}`,
    }),
  component: Home,
});

function Home() {
  const events = useEventsContent();
  const home = events.home;
  const printTitles = events.printServices.filter((p) => p.enabled).map((p) => p.title);

  return (
    <>
      <HeroCollage events={events} />

      <Band tone="paper">
        <Wrap>
          <h2 className={h2Class}>{home.servicesHeading}</h2>
          <ServiceCards events={events} />
        </Wrap>
      </Band>

      <Band>
        <Wrap>
          <h2 className={h2Class}>{home.stepsHeading}</h2>
          <p className={`${leadClass} mt-3`}>{home.stepsLead}</p>
          <Steps events={events} />
        </Wrap>
      </Band>

      <Band tone="paper">
        <Split>
          <div>
            <h2 className={h2Class}>{home.themeBlock.heading}</h2>
            <p className={`${leadClass} mt-3`}>{home.themeBlock.lead}</p>
            <p className="mt-4 mb-5 max-w-[62ch] text-ink">{home.themeBlock.body}</p>
            <QuoteLink />
          </div>
          <EventPhoto
            bundled={THEME_BLOCK_BUNDLED}
            assetId={home.themeBlock.photo.assetId}
            alt={home.themeBlock.photo.alt}
            sizes="(max-width: 767px) 100vw, 45vw"
            className="aspect-[4/3] w-full rounded-[22px] object-cover"
          />
        </Split>
      </Band>

      <Band>
        <Wrap>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className={h2Class}>{home.galleryHeading}</h2>
            <Link to="/gallery" className="font-black text-magenta hover:underline focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-cyan">
              View gallery
            </Link>
          </div>
          <ul className="mt-5 flex list-none snap-x snap-mandatory gap-3.5 overflow-x-auto p-0 [scrollbar-width:none] lg:grid lg:snap-none lg:grid-cols-[4fr_9fr_4fr_9fr_9fr] lg:items-start lg:overflow-visible [&::-webkit-scrollbar]:hidden" tabIndex={0} aria-label="Photos from a recent event">
            {home.strip.slice(0, STRIP_BUNDLED.length).map((slot, i) => (
              <li key={i} className="shrink-0 snap-start lg:min-w-0">
                <EventPhoto bundled={STRIP_BUNDLED[i]?.id ?? "06"} assetId={slot.assetId} alt={slot.alt} sizes="390px" className="h-[190px] w-auto rounded-2xl sm:h-[260px] lg:h-auto lg:w-full" />
              </li>
            ))}
          </ul>
        </Wrap>
      </Band>

      <Band tone="paper">
        <Split>
          <div>
            <h2 className={h2Class}>{home.printTeaser.heading}</h2>
            <p className={`${leadClass} mt-3 mb-5`}>{home.printTeaser.text}</p>
            <Link to="/print-services" className={btnGhost}>
              {home.printTeaser.linkLabel}
            </Link>
          </div>
          <Chips items={printTitles} />
        </Split>
      </Band>
    </>
  );
}
