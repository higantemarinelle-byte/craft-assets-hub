import { describe, expect, it } from "vitest";
import { filterByStatus, formatEventDate, formatReceived, summariseEventQuotes, type EventQuoteRow } from "./event-quotes-display";

// 9 Dec 2026, 10:00 in Manila
const NOW = new Date("2026-12-09T02:00:00Z");

const row = (over: Partial<EventQuoteRow>): EventQuoteRow => ({
  id: Math.random().toString(36).slice(2),
  created_at: "2026-12-08T03:00:00Z",
  status: "new",
  event_date: "2026-12-20",
  ...over,
});

describe("event quote display rules", () => {
  it("shows the event date like Sat, 20 Dec 2026", () => {
    expect(formatEventDate("2026-12-20")).toBe("Sun, 20 Dec 2026");
    expect(formatEventDate("2026-12-19")).toBe("Sat, 19 Dec 2026");
    expect(formatEventDate(null)).toBe("—");
  });

  it("shows received time in Manila time", () => {
    expect(formatReceived("2026-12-08T19:28:00Z")).toBe("9 Dec 2026, 3:28 am");
  });

  it("counts each status and requests received in the last 7 days", () => {
    const s = summariseEventQuotes(
      [
        row({ status: "new" }),
        row({ status: "new", created_at: "2026-11-20T00:00:00Z" }),
        row({ status: "contacted" }),
        row({ status: "quoted" }),
        row({ status: "booked" }),
        row({ status: "declined" }),
      ],
      NOW,
    );
    expect(s.counts).toEqual({ new: 2, contacted: 1, quoted: 1, booked: 1, declined: 1 });
    expect(s.receivedLast7Days).toBe(5);
  });

  it("lists upcoming events from today in Manila, soonest first, without declined, at most 8", () => {
    const s = summariseEventQuotes(
      [
        row({ id: "past", event_date: "2026-12-08" }),
        row({ id: "today", event_date: "2026-12-09" }),
        row({ id: "declined", event_date: "2026-12-10", status: "declined" }),
        row({ id: "later", event_date: "2027-01-05" }),
        row({ id: "soon", event_date: "2026-12-12", status: "booked" }),
      ],
      NOW,
    );
    expect(s.upcoming.map((r) => r.id)).toEqual(["today", "soon", "later"]);

    const many = Array.from({ length: 12 }, (_, i) => row({ event_date: `2026-12-${String(10 + i)}` }));
    expect(summariseEventQuotes(many, NOW).upcoming).toHaveLength(8);
  });

  it("lists the newest 5 requests first", () => {
    const rows = Array.from({ length: 7 }, (_, i) => row({ id: `r${i}`, created_at: `2026-12-0${i + 1}T00:00:00Z` }));
    expect(summariseEventQuotes(rows, NOW).latest.map((r) => r.id)).toEqual(["r6", "r5", "r4", "r3", "r2"]);
  });

  it("filters the list by status, and shows everything for All", () => {
    const rows = [row({ status: "new" }), row({ status: "booked" })];
    expect(filterByStatus(rows, "booked")).toHaveLength(1);
    expect(filterByStatus(rows, undefined)).toHaveLength(2);
  });
});
