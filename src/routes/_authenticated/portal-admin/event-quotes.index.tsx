import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { adminListEventQuotes } from "@/lib/event-quotes/event-quotes.functions";

export const Route = createFileRoute("/_authenticated/portal-admin/event-quotes/")({
  head: () => ({ meta: [{ title: "Event Quotes — Craft OS" }, { name: "robots", content: "noindex" }] }),
  component: EventQuotesList,
});

const EVENT_QUOTE_STATUS_STYLES: Record<string, string> = {
  new: "bg-blue-100 text-blue-700",
  contacted: "bg-amber-100 text-amber-700",
  quoted: "bg-violet-100 text-violet-700",
  booked: "bg-emerald-100 text-emerald-700",
  declined: "bg-rose-100 text-rose-700",
};

function EventQuotesList() {
  const list = useServerFn(adminListEventQuotes);
  const { data = [], isLoading, error } = useQuery({
    queryKey: ["event-quotes", "admin", "list"],
    queryFn: () => list(),
    retry: false,
  });
  const rows = data as Array<Record<string, any>>;

  return (
    <div>
      <h1 className="text-2xl font-bold">Event Quotes</h1>
      <p className="mt-1 text-sm text-slate-500">Requests sent from the &quot;Request a quote&quot; form on the events site.</p>

      {error && (
        <div className="mt-4 rounded-md border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">
          Event quote requests could not be loaded. If the events site has only just been set up, its requests table may
          not have been created yet.
        </div>
      )}

      <div className="mt-6 overflow-x-auto rounded-lg border bg-white">
        <table className="w-full text-sm">
          <thead className="bg-slate-100 text-slate-700">
            <tr>
              <th className="p-3 text-left">Reference</th>
              <th className="p-3 text-left">Received</th>
              <th className="p-3 text-left">Name</th>
              <th className="p-3 text-left">Event</th>
              <th className="p-3 text-left">Event date</th>
              <th className="p-3 text-left">Service</th>
              <th className="p-3 text-center">Status</th>
              <th className="p-3"></th>
            </tr>
          </thead>
          <tbody>
            {isLoading && (
              <tr><td colSpan={8} className="p-6 text-center text-slate-500">Loading…</td></tr>
            )}
            {!isLoading && !error && rows.length === 0 && (
              <tr><td colSpan={8} className="p-6 text-center text-slate-500">No event quote requests yet.</td></tr>
            )}
            {rows.map((r) => (
              <tr key={r["id"]} className="border-t hover:bg-slate-50">
                <td className="p-3 font-mono text-xs">{r["reference"] ?? "—"}</td>
                <td className="p-3 text-xs text-slate-500">{new Date(r["created_at"]).toLocaleString()}</td>
                <td className="p-3 font-medium">{r["name"]}</td>
                <td className="p-3">{r["event_type"]}</td>
                <td className="p-3">{r["event_date"]}</td>
                <td className="p-3">
                  {r["service"] ?? "—"}
                  {r["package"] ? <span className="text-slate-500"> · {r["package"]}</span> : null}
                </td>
                <td className="p-3 text-center">
                  <span className={`inline-block rounded px-2 py-0.5 text-xs font-semibold capitalize ${EVENT_QUOTE_STATUS_STYLES[r["status"]] ?? "bg-slate-100"}`}>
                    {r["status"]}
                  </span>
                </td>
                <td className="p-3 text-right">
                  <Link to="/portal-admin/event-quotes/$id" params={{ id: r["id"] }} className="font-semibold text-magenta hover:underline">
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
