import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { ArrowLeft, Mail, Phone, Save } from "lucide-react";
import { toast } from "sonner";
import { adminGetEventQuote, adminUpdateEventQuote } from "@/lib/event-quotes/event-quotes.functions";
import { EVENT_QUOTE_STATUSES, type EventQuoteStatus } from "@/lib/event-quotes/event-quotes.schema";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export const Route = createFileRoute("/_authenticated/portal-admin/event-quotes/$id")({
  head: () => ({ meta: [{ title: "Event Quote — Craft & Cling admin" }, { name: "robots", content: "noindex" }] }),
  component: EventQuoteDetail,
});

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[140px_minmax(0,1fr)] gap-3 border-t py-2 text-sm first:border-t-0">
      <dt className="font-semibold text-slate-600">{label}</dt>
      <dd className="m-0 break-words whitespace-pre-wrap">{children}</dd>
    </div>
  );
}

function EventQuoteDetail() {
  const { id } = Route.useParams();
  const qc = useQueryClient();
  const getFn = useServerFn(adminGetEventQuote);
  const updateFn = useServerFn(adminUpdateEventQuote);

  const { data, isLoading, error } = useQuery({
    queryKey: ["event-quotes", "admin", "detail", id],
    queryFn: () => getFn({ data: { id } }),
    retry: false,
  });
  const row = data as Record<string, any> | null | undefined;

  const [status, setStatus] = useState<EventQuoteStatus>("new");
  const [notes, setNotes] = useState("");
  useEffect(() => {
    if (!row) return;
    setStatus((EVENT_QUOTE_STATUSES as readonly string[]).includes(row["status"]) ? (row["status"] as EventQuoteStatus) : "new");
    setNotes(row["internal_notes"] ?? "");
  }, [row]);

  const save = useMutation({
    mutationFn: () => updateFn({ data: { id, status, internal_notes: notes } }),
    onSuccess: async () => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["event-quotes", "admin", "list"] }),
        qc.invalidateQueries({ queryKey: ["event-quotes", "admin", "detail", id] }),
      ]);
      toast.success("Saved");
    },
    onError: (e: unknown) => toast.error(e instanceof Error ? e.message : "Could not save"),
  });

  const back = (
    <Link to="/portal-admin/event-quotes" className="inline-flex items-center gap-1 text-sm text-slate-600 hover:underline">
      <ArrowLeft className="h-4 w-4" /> Event Quotes
    </Link>
  );

  if (isLoading) return <div>{back}<p className="mt-4 text-sm text-slate-500">Loading…</p></div>;
  if (error || !row) {
    return (
      <div>
        {back}
        <p className="mt-4 text-sm text-rose-700">{error ? "This request could not be loaded." : "Request not found."}</p>
      </div>
    );
  }

  const items: Array<Record<string, any>> = Array.isArray(row["items"]) ? row["items"] : [];
  const prints: string[] = Array.isArray(row["prints"]) ? row["prints"] : [];
  const subject = encodeURIComponent(`Your Craft & Cling quote request ${row["reference"] ?? ""}`.trim());

  return (
    <div>
      {back}
      <div className="mt-3 flex flex-wrap items-baseline gap-3">
        <h1 className="text-2xl font-bold">{row["name"]}</h1>
        <span className="font-mono text-sm text-slate-500">{row["reference"] ?? "No reference"}</span>
      </div>
      <p className="mt-1 text-sm text-slate-500">Received {new Date(row["created_at"]).toLocaleString()}</p>

      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <div className="space-y-6">
          <section className="rounded-lg border bg-white p-4">
            <h2 className="mb-2 font-semibold">Contact</h2>
            <div className="flex flex-wrap gap-2">
              <a href={`mailto:${row["email"]}?subject=${subject}`} className="inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-sm font-medium hover:bg-slate-50">
                <Mail className="h-4 w-4" /> {row["email"]}
              </a>
              <a href={`tel:${String(row["phone"] ?? "").replace(/[^\d+]/g, "")}`} className="inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-sm font-medium hover:bg-slate-50">
                <Phone className="h-4 w-4" /> {row["phone"]}
              </a>
            </div>
          </section>

          <section className="rounded-lg border bg-white p-4">
            <h2 className="mb-2 font-semibold">Event</h2>
            <dl>
              <Row label="Event type">{row["event_type"]}</Row>
              <Row label="Date and time">{row["event_date"]} · {row["start_time"]}</Row>
              <Row label="Venue">{row["venue"]}</Row>
              <Row label="City">{row["city"]}</Row>
              <Row label="Theme">{row["theme"] || "—"}</Row>
              <Row label="Expected guests">{row["expected_guests"] ?? "—"}</Row>
              <Row label="Service">{row["service"] || "—"}</Row>
              <Row label="Package">{row["package"] || "—"}</Row>
              <Row label="Pick & Press items">
                {items.length === 0 ? "—" : (
                  <ul className="m-0 list-none space-y-1 p-0">
                    {items.map((i, idx) => (
                      <li key={idx}>
                        <span className="font-medium">{String(i["item"] ?? "")}</span>
                        {i["detail"] ? ` (${String(i["detail"])})` : ""}
                        {Array.isArray(i["sizes"]) && i["sizes"].length > 0 ? ` · sizes: ${i["sizes"].map(String).join(", ")} in` : ""}
                        {i["qty"] ? ` · qty: ${String(i["qty"])}` : ""}
                      </li>
                    ))}
                  </ul>
                )}
              </Row>
              <Row label="Photo booth prints">{prints.length ? prints.join(", ") : "—"}</Row>
              <Row label="Notes">{row["notes"] || "—"}</Row>
              <Row label="Sent from">{row["source_page"] || "—"}</Row>
            </dl>
          </section>
        </div>

        <section className="h-fit rounded-lg border bg-white p-4">
          <h2 className="mb-3 font-semibold">Follow-up</h2>
          <div className="space-y-1">
            <Label htmlFor="eq-status">Status</Label>
            <select
              id="eq-status"
              value={status}
              onChange={(e) => setStatus(e.target.value as EventQuoteStatus)}
              className="h-10 w-full rounded-md border bg-white px-3 text-sm capitalize"
            >
              {EVENT_QUOTE_STATUSES.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>
          <div className="mt-4 space-y-1">
            <Label htmlFor="eq-notes">Internal notes</Label>
            <Textarea id="eq-notes" rows={8} maxLength={5000} value={notes} onChange={(e) => setNotes(e.target.value)} />
            <p className="text-xs text-slate-500">Only staff can see these.</p>
          </div>
          <Button className="mt-4" onClick={() => save.mutate()} disabled={save.isPending}>
            <Save className="mr-2 h-4 w-4" /> {save.isPending ? "Saving…" : "Save"}
          </Button>
        </section>
      </div>
    </div>
  );
}
