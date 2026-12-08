import { createFileRoute } from "@tanstack/react-router";
import { CONTACT } from "@/content/site";
import { pageHead } from "@/lib/seo";
import { useEventsContent } from "@/lib/storefront/events";
import { QuoteForm } from "@/components/site/events/QuoteForm";
import { Band, Wrap, btnGhost, h1Class, leadClass } from "@/components/site/events/ui";

type QuoteSearch = { service?: string; package?: string };

export const Route = createFileRoute("/quote/")({
  validateSearch: (search: Record<string, unknown>): QuoteSearch => {
    const service = search["service"];
    const pkg = search["package"];
    return {
      ...(typeof service === "string" && service ? { service: service.slice(0, 40) } : {}),
      ...(typeof pkg === "string" && pkg ? { package: pkg.slice(0, 80) } : {}),
    };
  },
  head: () =>
    pageHead({
      title: "Request a quote | Craft & Cling",
      description:
        "Tell us about your event and we'll email you availability and a quote for our Pick & Press booth, photo booth or print services.",
      path: "/quote",
    }),
  component: QuotePage,
});

function QuotePage() {
  const events = useEventsContent();
  const search = Route.useSearch();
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
