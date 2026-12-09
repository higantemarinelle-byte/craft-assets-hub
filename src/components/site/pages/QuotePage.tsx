// Page body, shared by the public route and the Craft Studio live preview.

import { CONTACT } from "@/content/site";
import { useEventsContent } from "@/lib/storefront/events";
import { QuoteForm } from "@/components/site/events/QuoteForm";
import { Band, Wrap, btnGhost, h1Class, leadClass } from "@/components/site/events/ui";

export function QuotePage({ search }: { search: { service?: string; package?: string } }) {
  const events = useEventsContent();
  return (
    <Band tone="paper">
      <Wrap>
        <h1 className={h1Class}>Request a quote</h1>
        <p className={`${leadClass} mt-4`}>
          Tell us about your event and we&apos;ll email you availability and a quote.
        </p>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <span className="text-ink/70">Prefer to chat?</span>
          <a href={CONTACT.messengerUrl} target="_blank" rel="noopener noreferrer" className={btnGhost}>
            Message us on Messenger
          </a>
        </div>
        <QuoteForm
          key={`${search.service ?? ""}|${search.package ?? ""}`}
          events={events}
          {...(search.service ? { initialService: search.service } : {})}
          {...(search.package ? { initialPackage: search.package } : {})}
        />
      </Wrap>
    </Band>
  );
}
