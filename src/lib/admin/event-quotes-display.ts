// Display rules for event quote requests in the admin (dashboard and list).
// Pure and client-safe: dates are shown in Asia/Manila, where every event is.

import { EVENT_QUOTE_STATUSES, todayInManila, type EventQuoteStatus } from "@/lib/event-quotes/event-quotes.schema";

export type EventQuoteRow = {
  id: string;
  reference?: string | null;
  created_at: string;
  status: string;
  name?: string | null;
  event_type?: string | null;
  event_date?: string | null;
  service?: string | null;
  package?: string | null;
  city?: string | null;
};

export const EVENT_QUOTE_STATUS_LABELS: Record<EventQuoteStatus, string> = {
  new: "New",
  contacted: "Contacted",
  quoted: "Quoted",
  booked: "Booked",
  declined: "Declined",
};

export function isEventQuoteStatus(value: unknown): value is EventQuoteStatus {
  return typeof value === "string" && (EVENT_QUOTE_STATUSES as readonly string[]).includes(value);
}

function parts(date: Date, options: Intl.DateTimeFormatOptions): Record<string, string> {
  const out: Record<string, string> = {};
  for (const p of new Intl.DateTimeFormat("en-GB", options).formatToParts(date)) out[p.type] = p.value;
  return out;
}

/** "2026-12-20" -> "Sat, 20 Dec 2026". Returns "—" when there is no valid date. */
export function formatEventDate(value: string | null | undefined): string {
  if (!value) return "—";
  const d = new Date(`${value.slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return "—";
  const p = parts(d, { timeZone: "UTC", weekday: "short", day: "numeric", month: "short", year: "numeric" });
  return `${p["weekday"]}, ${p["day"]} ${p["month"]} ${p["year"]}`;
}

/** Timestamp -> "9 Dec 2026, 11:28 am" in Manila time. */
export function formatReceived(value: string | null | undefined): string {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  const p = parts(d, {
    timeZone: "Asia/Manila",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
  return `${p["day"]} ${p["month"]} ${p["year"]}, ${p["hour"]}:${p["minute"]} ${(p["dayPeriod"] ?? "").toLowerCase()}`.trim();
}

export function filterByStatus<T extends { status: string }>(rows: T[], status: EventQuoteStatus | undefined): T[] {
  return status ? rows.filter((r) => r.status === status) : rows;
}

export type EventQuoteDashboard<T> = {
  counts: Record<EventQuoteStatus, number>;
  receivedLast7Days: number;
  upcoming: T[];
  latest: T[];
};

/** Everything the dashboard shows, worked out from the list of requests. */
export function summariseEventQuotes<T extends EventQuoteRow>(rows: T[], now: Date = new Date()): EventQuoteDashboard<T> {
  const counts: Record<EventQuoteStatus, number> = { new: 0, contacted: 0, quoted: 0, booked: 0, declined: 0 };
  const weekAgo = now.getTime() - 7 * 24 * 60 * 60 * 1000;
  let receivedLast7Days = 0;
  for (const r of rows) {
    if (isEventQuoteStatus(r.status)) counts[r.status] += 1;
    const received = Date.parse(r.created_at);
    if (!Number.isNaN(received) && received >= weekAgo) receivedLast7Days += 1;
  }
  const today = todayInManila(now);
  const upcoming = rows
    .filter((r) => r.status !== "declined" && !!r.event_date && r.event_date.slice(0, 10) >= today)
    .sort((a, b) => (a.event_date ?? "").localeCompare(b.event_date ?? ""))
    .slice(0, 8);
  const latest = [...rows].sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 5);
  return { counts, receivedLast7Days, upcoming, latest };
}
