import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { adminListEventQuotes } from "@/lib/event-quotes/event-quotes.functions";
import { EVENT_QUOTE_STATUSES, type EventQuoteStatus } from "@/lib/event-quotes/event-quotes.schema";
import { EventQuoteStatusChip } from "@/components/admin/EventQuoteStatusChip";
import {
  EVENT_QUOTE_STATUS_LABELS,
  filterByStatus,
  formatEventDate,
  formatReceived,
  isEventQuoteStatus,
  type EventQuoteRow,
} from "@/lib/admin/event-quotes-display";

export const Route = createFileRoute("/_authenticated/portal-admin/event-quotes/")({
  validateSearch: (search: Record<string, unknown>): { status?: EventQuoteStatus } => {
    const raw = search["status"];
    return isEventQuoteStatus(raw) ? { status: raw } : {};
  },
  head: () => ({ meta: [{ title: "Event Quotes — Craft & Cling admin" }, { name: "robots", content: "noindex" }] }),
  component: EventQuotesList,
});

function EventQuotesList() {
  const { status } = Route.useSearch();
  const list = useServerFn(adminListEventQuotes);
  const { data = [], isLoading, error } = useQuery({
    queryKey: ["event-quotes", "admin", "list"],
    queryFn: () => list(),
    retry: false,
  });
  const all = data as EventQuoteRow[];
  const rows = filterByStatus(all, status);
  const pill = "rounded-full border px-3 py-1 text-sm font-bold transition-colors";
  const on = "border-primary bg-primary text-primary-foreground";
  const off = "border-border bg-card hover:bg-muted";

  return (
    <div>
      <h1 className="text-2xl font-black">Event Quotes</h1>
      <p className="mt-1 text-sm text-muted-foreground">Requests sent from the &quot;Request a quote&quot; form on the events site.</p>

      <nav aria-label="Filter by status" className="mt-4 flex flex-wrap gap-2">
        <Link
          to="/portal-admin/event-quotes"
          search={{ status: undefined }}
          activeOptions={{ exact: true, explicitUndefined: true }}
          className={`${pill} ${!status ? on : off}`}
        >
          All
        </Link>
        {EVENT_QUOTE_STATUSES.map((s) => (
          <Link
            key={s}
            to="/portal-admin/event-quotes"
            search={{ status: s }}
            className={`${pill} ${status === s ? on : off}`}
          >
            {EVENT_QUOTE_STATUS_LABELS[s]}
          </Link>
        ))}
      </nav>

      {error && (
        <div role="alert" className="mt-4 rounded-md border border-border bg-card p-3 text-sm">
          Event quote requests could not be loaded. If the events site has only just been set up, its requests table may
          not have been created yet.
        </div>
      )}

      <div className="mt-4 overflow-x-auto rounded-lg border border-border bg-card">
        <table className="w-full text-sm">
          <thead className="bg-muted text-left">
            <tr>
              <th className="p-3">Reference</th>
              <th className="p-3">Received</th>
              <th className="p-3">Name</th>
              <th className="p-3">Event</th>
              <th className="p-3">Event date</th>
              <th className="p-3">Service</th>
              <th className="p-3 text-center">Status</th>
              <th className="p-3"></th>
            </tr>
          </thead>
          <tbody>
            {isLoading && (
              <tr><td colSpan={8} className="p-6 text-center text-muted-foreground">Loading…</td></tr>
            )}
            {!isLoading && !error && all.length === 0 && (
              <tr><td colSpan={8} className="p-6 text-center text-muted-foreground">No event quote requests yet.</td></tr>
            )}
            {!isLoading && !error && all.length > 0 && rows.length === 0 && status && (
              <tr><td colSpan={8} className="p-6 text-center text-muted-foreground">No {EVENT_QUOTE_STATUS_LABELS[status].toLowerCase()} requests.</td></tr>
            )}
            {rows.map((r) => (
              <tr key={r.id} className="border-t border-border hover:bg-muted/60">
                <td className="p-3 font-mono text-xs">{r.reference ?? "—"}</td>
                <td className="p-3 text-xs text-muted-foreground whitespace-nowrap">{formatReceived(r.created_at)}</td>
                <td className="p-3 font-bold">{r.name}</td>
                <td className="p-3">{r.event_type}</td>
                <td className="p-3 whitespace-nowrap">{formatEventDate(r.event_date)}</td>
                <td className="p-3">
                  {r.service ?? "—"}
                  {r.package ? <span className="text-muted-foreground"> · {r.package}</span> : null}
                </td>
                <td className="p-3 text-center"><EventQuoteStatusChip status={r.status} /></td>
                <td className="p-3 text-right">
                  <Link to="/portal-admin/event-quotes/$id" params={{ id: r.id }} className="font-bold text-magenta hover:underline whitespace-nowrap">
                    Open →
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
