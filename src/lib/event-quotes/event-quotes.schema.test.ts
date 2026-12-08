import { describe, expect, it } from "vitest";
import { eventQuoteSchema, isHoneypotFilled, isPhoneLike, todayInManila } from "./event-quotes.schema";

const tomorrow = () => todayInManila(new Date(Date.now() + 36 * 60 * 60 * 1000));

const valid = () => ({
  name: "Ana Reyes",
  event_type: "Birthday",
  event_date: tomorrow(),
  start_time: "15:00",
  venue: "Clubhouse",
  city: "Angeles",
  email: "ana@example.com",
  phone: "0917 123 4567",
});

describe("event quote request rules", () => {
  it("accepts a request with only the required fields, defaulting the optional ones", () => {
    const parsed = eventQuoteSchema.parse(valid());
    expect(parsed.items).toEqual([]);
    expect(parsed.prints).toEqual([]);
    expect(parsed.expected_guests).toBeNull();
  });

  it.each(["name", "event_type", "event_date", "start_time", "venue", "city", "email", "phone"] as const)(
    "requires %s",
    (field) => {
      expect(eventQuoteSchema.safeParse({ ...valid(), [field]: "" }).success).toBe(false);
    },
  );

  it("accepts Philippine mobile, +63 and landline formats and rejects non-numbers", () => {
    for (const ok of ["09171234567", "0917 123 4567", "+63 917 123 4567", "(045) 888-1234"]) {
      expect(isPhoneLike(ok)).toBe(true);
    }
    for (const bad of ["", "12345", "call me", "0917 123 4567 ext 9"]) {
      expect(isPhoneLike(bad)).toBe(false);
    }
  });

  it("rejects an event date in the past and accepts today", () => {
    expect(eventQuoteSchema.safeParse({ ...valid(), event_date: "2020-01-01" }).success).toBe(false);
    expect(eventQuoteSchema.safeParse({ ...valid(), event_date: todayInManila() }).success).toBe(true);
  });

  it("rejects a malformed email", () => {
    expect(eventQuoteSchema.safeParse({ ...valid(), email: "ana@" }).success).toBe(false);
  });

  it("keeps chosen items, sizes, quantities and prints", () => {
    const parsed = eventQuoteSchema.parse({
      ...valid(),
      items: [
        { item: "Tote bag", sizes: ["8 x 10", "12 x 14"], qty: 50 },
        { item: "Something else", detail: "fans" },
      ],
      prints: ["Standard print", "Magnetic photo print"],
    });
    expect(parsed.items[0]).toEqual({ item: "Tote bag", sizes: ["8 x 10", "12 x 14"], qty: 50, detail: "" });
    expect(parsed.items[1]).toEqual({ item: "Something else", sizes: [], qty: null, detail: "fans" });
    expect(parsed.prints).toHaveLength(2);
  });

  it("accepts item and print names that are not on any list (lists are editable), within the length limits", () => {
    expect(eventQuoteSchema.safeParse({ ...valid(), items: [{ item: "Apron" }], prints: ["Polaroid"] }).success).toBe(true);
    expect(eventQuoteSchema.safeParse({ ...valid(), items: [{ item: "x".repeat(81) }] }).success).toBe(false);
    expect(eventQuoteSchema.safeParse({ ...valid(), prints: ["x".repeat(81)] }).success).toBe(false);
  });

  it("caps items at 20, sizes at 20, prints at 10 and notes at 2000 characters", () => {
    const item = { item: "Tote bag" };
    expect(eventQuoteSchema.safeParse({ ...valid(), items: Array(21).fill(item) }).success).toBe(false);
    expect(eventQuoteSchema.safeParse({ ...valid(), items: [{ item: "Tote bag", sizes: Array(21).fill("8 x 10") }] }).success).toBe(false);
    expect(eventQuoteSchema.safeParse({ ...valid(), prints: Array(11).fill("Standard print") }).success).toBe(false);
    expect(eventQuoteSchema.safeParse({ ...valid(), notes: "x".repeat(2001) }).success).toBe(false);
    expect(eventQuoteSchema.safeParse({ ...valid(), notes: "x".repeat(2000) }).success).toBe(true);
  });

  it("rejects zero, fractional and oversized guest counts and quantities", () => {
    for (const n of [0, 1.5, 100001]) {
      expect(eventQuoteSchema.safeParse({ ...valid(), expected_guests: n }).success).toBe(false);
      expect(eventQuoteSchema.safeParse({ ...valid(), items: [{ item: "Cap", qty: n }] }).success).toBe(false);
    }
    expect(eventQuoteSchema.safeParse({ ...valid(), expected_guests: 120 }).success).toBe(true);
  });

  it("flags a filled honeypot and ignores an empty one", () => {
    expect(isHoneypotFilled(eventQuoteSchema.parse({ ...valid(), website: "http://spam.example" }))).toBe(true);
    expect(isHoneypotFilled(eventQuoteSchema.parse(valid()))).toBe(false);
  });
});
