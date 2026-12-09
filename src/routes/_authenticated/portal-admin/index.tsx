import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { adminListEventQuotes } from "@/lib/event-quotes/event-quotes.functions";
import { useAuth } from "@/lib/auth";
import { isOwnerUser } from "@/lib/permissions";
import { EventQuoteStatusChip } from "@/components/admin/EventQuoteStatusChip";
import {
  EVENT_QUOTE_STATUS_LABELS,
  formatEventDate,
  formatReceived,
  summariseEventQuotes,
  type EventQuoteRow,
} from "@/lib/admin/event-quotes-display";

export const Route = createFileRoute("/_authenticated/portal-admin/")({
  head: () => ({ meta: [{ title: "Dashboard — Craft & Cling admin" }, { name: "robots", content: "noindex" }] }),
  component: Dashboard,
});

const TILE_STATUSES = ["new", "contacted", "quoted", "booked"] as const;

function Dashboard() {
  const { user } = useAuth();
  const canEditSite = isOwnerUser(user);
  const list = useServerFn(adminListEventQuotes);
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["event-quotes", "admin", "list"],
    queryFn: () => list(),
    retry: false,
  });
  const rows = (data ?? []) as EventQuoteRow[];
  const summary = useMemo(() => summariseEventQuotes(rows), [rows]);
  const ready = !isLoading && !error;

  return (
    <div>
      <h1 className="text-3xl font-black">Dashboard</h1>
      <p className="mt-1 text-sm text-muted-foreground">Your event quote requests at a glance.</p>

      <div className="mt-4 flex flex-wrap gap-2 text-sm">
        {canEditSite && (
          <Link to="/portal-admin/craft-studio/events" className="rounded-md bg-primary px-3 py-2 font-bold text-primary-foreground hover:opacity-90">
            Edit the events site
          </Link>
        )}
        <a href="/" target="_blank" rel="noreferrer" className="rounded-md border border-border bg-card px-3 py-2 font-bold hover:bg-muted">
          View site
        </a>
        <Link to="/portal-admin/event-quotes" className="rounded-md border border-border bg-card px-3 py-2 font-bold hover:bg-muted">
          All event quotes
        </Link>
      </div>

      {isLoading && <p className="mt-8 text-sm text-muted-foreground">Loading your event quote requests…</p>}

      {error && (
        <div role="alert" className="mt-8 rounded-lg border border-border bg-card p-5 text-sm">
          <p className="font-bold">We couldn&apos;t load your event quote requests.</p>
          <p className="mt-1 text-muted-foreground">Check your connection and try again.</p>
          <button onClick={() => refetch()} className="mt-3 rounded-md bg-primary px-3 py-2 font-bold text-primary-foreground hover:opacity-90">
            Try again
          </button>
        </div>
      )}

      {ready && (
        <>
          <div className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
            {TILE_STATUSES.map((status) => (
              <Link
                key={status}
                to="/portal-admin/event-quotes"
                search={{ status }}
                data-status={status}
                className="status-tile rounded-lg border border-border bg-card p-5 transition-shadow hover:shadow-md"
              >
                <div className="text-xs font-bold uppercase tracking-widest text-muted-foreground">
                  {EVENT_QUOTE_STATUS_LABELS[status]}
                </div>
                <div className="mt-2 text-4xl font-black">{summary.counts[status]}</div>
              </Link>
            ))}
          </div>
          <p className="mt-3 text-sm text-muted-foreground">
            Received in the last 7 days: {summary.receivedLast7Days} · Declined: {summary.counts.declined}
          </p>

          {rows.length === 0 ? (
            <div className="mt-6 rounded-lg border border-border bg-card p-8 text-center text-sm text-muted-foreground">
              No event quote requests yet.
            </div>
          ) : (
            <div className="mt-6 grid gap-6 xl:grid-cols-2">
              <section className="rounded-lg border border-border bg-card p-5">
                <h2 className="text-lg font-black">Upcoming events</h2>
                {summary.upcoming.length === 0 ? (
                  <p className="mt-3 text-sm text-muted-foreground">No upcoming events.</p>
                ) : (
                  <ul className="mt-3 divide-y divide-border">
                    {summary.upcoming.map((r) => (
                      <li key={r.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3 py-3">
                        <div className="min-w-0">
                          <div className="text-sm font-bold">{formatEventDate(r.event_date)}</div>
                          <div className="truncate text-sm">
                            {r.name} <span className="text-muted-foreground">· {r.event_type}</span>
                          </div>
                          <div className="truncate text-xs text-muted-foreground">
                            {[r.service, r.package, r.city].filter(Boolean).join(" · ") || "—"}
                          </div>
                        </div>
                        <div className="flex shrink-0 flex-col items-end gap-2">
                          <EventQuoteStatusChip status={r.status} />
                          <Link to="/portal-admin/event-quotes/$id" params={{ id: r.id }} className="text-sm font-bold text-magenta hover:underline">
                            Open →
                          </Link>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              <section className="rounded-lg border border-border bg-card p-5">
                <h2 className="text-lg font-black">Latest requests</h2>
                <ul className="mt-3 divide-y divide-border">
                  {summary.latest.map((r) => (
                    <li key={r.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3 py-3">
                      <div className="min-w-0">
                        <div className="text-sm font-bold">
                          <span className="font-mono text-xs">{r.reference ?? "—"}</span> · {r.name}
                        </div>
                        <div className="truncate text-sm text-muted-foreground">{r.event_type}</div>
                        <div className="text-xs text-muted-foreground">Received {formatReceived(r.created_at)}</div>
                      </div>
                      <div className="flex shrink-0 flex-col items-end gap-2">
                        <EventQuoteStatusChip status={r.status} />
                        <Link to="/portal-admin/event-quotes/$id" params={{ id: r.id }} className="text-sm font-bold text-magenta hover:underline">
                          Open →
                        </Link>
                      </div>
                    </li>
                  ))}
                </ul>
              </section>
            </div>
          )}
        </>
      )}
    </div>
  );
}
