// Page body, shared by the public route and the Craft Studio live preview.

import { BookOpen, CreditCard, IdCard, Shirt, Printer } from "lucide-react";
import { useEventsContent } from "@/lib/storefront/events";
import { Band, IconTile, QuoteLink, Wrap, cardClass, h1Class, h3Class, leadClass } from "@/components/site/events/ui";

const ICONS = [Shirt, CreditCard, IdCard, BookOpen] as const;
const TONES = ["magenta", "cyan", "yellow", "magenta"] as const;

export function PrintServices() {
  const events = useEventsContent();
  const cards = events.printServices.filter((c) => c.enabled);
  return (
    <>
      <Band tone="paper">
        <Wrap>
          <h1 className={h1Class}>Print services</h1>
          <p className={`${leadClass} mt-4`}>Beyond events, we print for teams, schools and businesses.</p>
        </Wrap>
      </Band>
      <Band>
        <Wrap>
          <div className="grid gap-[22px] sm:grid-cols-2 lg:grid-cols-4">
            {cards.map((card, i) => {
              const Icon = ICONS[i] ?? Printer;
              return (
                <div key={card.id} className={cardClass}>
                  <IconTile tone={TONES[i % TONES.length] ?? "magenta"}>
                    <Icon className="size-[26px]" aria-hidden="true" />
                  </IconTile>
                  <h2 className={h3Class}>{card.title}</h2>
                  <p className="mt-2 text-base text-ink/70">{card.text}</p>
                </div>
              );
            })}
          </div>
          <div className="mt-7">
            <QuoteLink service="print" />
          </div>
        </Wrap>
      </Band>
    </>
  );
}
