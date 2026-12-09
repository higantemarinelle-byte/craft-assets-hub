// Page body, shared by the public route and the Craft Studio live preview.

import { BUNDLED_GALLERY } from "@/lib/storefront/events-content";
import { useEventsContent } from "@/lib/storefront/events";
import { StorefrontAssetImage } from "@/components/site/StorefrontAssetImage";
import { EventPhoto } from "@/components/site/events/EventPhoto";
import { Band, Wrap, h1Class, leadClass } from "@/components/site/events/ui";

const imgClass = "w-full rounded-2xl";
const sizes = "(max-width: 600px) 100vw, (max-width: 900px) 50vw, 33vw";

export function Gallery() {
  const events = useEventsContent();
  const chosen = events.gallery.photos;
  return (
    <Band>
      <Wrap>
        <h1 className={h1Class}>Gallery</h1>
        {events.gallery.intro && <p className={`${leadClass} mt-4`}>{events.gallery.intro}</p>}
        <div className="mt-[22px] gap-4 [column-width:260px] [columns:3]">
          {chosen.length > 0
            ? chosen.map((p, i) => (
                <figure key={p.id} className="m-0 mb-4 break-inside-avoid">
                  <StorefrontAssetImage
                    assetId={p.assetId}
                    alt={p.alt || p.caption}
                    className={imgClass}
                    {...(i === 0 ? {} : { loading: "lazy" as const })}
                  />
                  {p.caption && <figcaption className="px-1 py-1.5 text-sm text-ink/70">{p.caption}</figcaption>}
                </figure>
              ))
            : BUNDLED_GALLERY.map((p, i) => (
                <figure key={p.id} className="m-0 mb-4 break-inside-avoid">
                  <EventPhoto bundled={p.id} alt={p.caption} sizes={sizes} priority={i === 0} className={`${imgClass} h-auto`} />
                  <figcaption className="px-1 py-1.5 text-sm text-ink/70">{p.caption}</figcaption>
                </figure>
              ))}
        </div>
      </Wrap>
    </Band>
  );
}
