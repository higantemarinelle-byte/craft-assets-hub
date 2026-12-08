import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { CONTACT } from "@/content/site";
import { pageHead } from "@/lib/seo";
import { THANKS_STORAGE_KEY, type ThanksSummary } from "@/lib/event-quotes/event-quotes.schema";
import { Band, Wrap, btnGhost, h1Class, h3Class, leadClass } from "@/components/site/events/ui";

type ThanksSearch = { ref?: string };

export const Route = createFileRoute("/quote/thanks")({
  validateSearch: (search: Record<string, unknown>): ThanksSearch => {
    const ref = search["ref"];
    return typeof ref === "string" && /^[A-Za-z0-9-]{1,40}$/.test(ref) ? { ref } : {};
  },
  head: () =>
    pageHead({
      title: "Thanks, we've got your request | Craft & Cling",
      description: "Your quote request has been received.",
      path: "/quote/thanks",
      noindex: true,
    }),
  component: ThanksPage,
});

function formatDate(iso: string): string {
  const d = new Date(`${iso}T00:00:00`);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString("en-PH", { day: "numeric", month: "long", year: "numeric" });
}

function itemLine(i: ThanksSummary["items"][number]): string {
  const parts = [i.item];
  if (i.detail) parts.push(`(${i.detail})`);
  if (i.sizes.length) parts.push(`· ${i.sizes.join(", ")} in`);
  if (i.qty) parts.push(`· ${i.qty} pcs`);
  return parts.join(" ");
}

function ThanksPage() {
  const { ref } = Route.useSearch();
  // The details live in this browser tab only, so the email and phone are
  // never in the address bar. Read after mount (not available on the server).
  const [summary, setSummary] = useState<ThanksSummary | null>(null);
  useEffect(() => {
    try {
      const raw = window.sessionStorage.getItem(THANKS_STORAGE_KEY);
      if (raw) setSummary(JSON.parse(raw) as ThanksSummary);
    } catch {
      setSummary(null);
    }
  }, []);

  const reference = summary?.reference ?? ref ?? null;
  const rows: Array<[string, string]> = [];
  if (reference) rows.push(["Reference", reference]);
  if (summary) {
    rows.push(["Name", summary.name]);
    rows.push(["Event", summary.event_type]);
    rows.push(["Date and time", `${formatDate(summary.event_date)}, ${summary.start_time}`]);
    rows.push(["Venue", `${summary.venue}, ${summary.city}`]);
    if (summary.service) rows.push(["Service", summary.package ? `${summary.service} · ${summary.package}` : summary.service]);
    if (summary.theme) rows.push(["Theme", summary.theme]);
  }

  return (
    <Band tone="paper">
      <Wrap>
        <div className="max-w-[720px] rounded-[22px] border border-ink/10 bg-card p-[clamp(24px,4vw,40px)]">
          <h1 className={h1Class}>Thanks, we&apos;ve got your request</h1>
          <p className={`${leadClass} mt-4`}>
            {summary?.email ? `We'll email your quote to ${summary.email}.` : "We'll email your quote to the address you gave us."}
          </p>

          {rows.length > 0 && (
            <dl className="my-[18px] grid grid-cols-[auto_minmax(0,1fr)] gap-x-[18px] gap-y-1.5 text-ink">
              {rows.map(([k, val]) => (
                <div key={k} className="contents">
                  <dt className="font-black">{k}</dt>
                  <dd className="m-0 break-words">{val}</dd>
                </div>
              ))}
              {summary && summary.items.length > 0 && (
                <div className="contents">
                  <dt className="font-black">Items</dt>
                  <dd className="m-0">
                    <ul className="list-none p-0">
                      {summary.items.map((i, idx) => (
                        <li key={idx}>{itemLine(i)}</li>
                      ))}
                    </ul>
                  </dd>
                </div>
              )}
              {summary && summary.prints.length > 0 && (
                <div className="contents">
                  <dt className="font-black">Prints</dt>
                  <dd className="m-0">{summary.prints.join(", ")}</dd>
                </div>
              )}
            </dl>
          )}

          <h2 className={`${h3Class} mt-6`}>What happens next</h2>
          <p className="mt-2 max-w-[62ch] text-ink">
            We&apos;ll check our availability for your date and send your quote. Your date is reserved once your booking
            is confirmed.
            {reference ? ` Keep your reference ${reference} handy if you message us.` : ""}
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            <a href={CONTACT.messengerUrl} target="_blank" rel="noopener noreferrer" className={btnGhost}>
              Message us on Messenger
            </a>
            <Link to="/" className={btnGhost}>
              Back to home
            </Link>
          </div>
        </div>
      </Wrap>
    </Band>
  );
}
