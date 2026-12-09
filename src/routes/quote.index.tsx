import { createFileRoute } from "@tanstack/react-router";
import { pageHead } from "@/lib/seo";
import { QuotePage } from "@/components/site/pages/QuotePage";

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
  component: QuoteRoute,
});

function QuoteRoute() {
  return <QuotePage search={Route.useSearch()} />;
}
