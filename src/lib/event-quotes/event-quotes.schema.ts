// Event quote request: one schema shared by the form (inline messages) and
// the server function. The item, print, service and package lists are
// editable in Craft Studio, so the server checks shape and length only —
// never against the published lists — so a customer is not rejected because
// a list changed while their form was open.

import { z } from "zod";

export const EVENT_QUOTE_STATUSES = ["new", "contacted", "quoted", "booked", "declined"] as const;
export type EventQuoteStatus = (typeof EVENT_QUOTE_STATUSES)[number];

export const QUOTE_LIMITS = {
  text: 200,
  notes: 2000,
  items: 20,
  itemName: 80,
  sizes: 20,
  size: 40,
  detail: 200,
  prints: 10,
  print: 80,
  maxQty: 100000,
} as const;

/** Today's date (YYYY-MM-DD) in Manila, where every event takes place. */
export function todayInManila(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Manila", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

/** 7 to 15 digits once spaces, dashes, dots, brackets and a leading + are removed. */
export function isPhoneLike(value: string): boolean {
  return /^\d{7,15}$/.test(value.replace(/[\s\-().+]/g, ""));
}

const required = (message: string) => z.string().trim().min(1, message).max(QUOTE_LIMITS.text, "That's a little long. Please shorten it.");
const optionalText = (max: number) => z.string().trim().max(max, "That's a little long. Please shorten it.").optional().default("");
const qty = z.number().int().min(1).max(QUOTE_LIMITS.maxQty).nullable().optional().default(null);

export const quoteItemSchema = z.object({
  item: z.string().trim().min(1).max(QUOTE_LIMITS.itemName),
  sizes: z.array(z.string().trim().min(1).max(QUOTE_LIMITS.size)).max(QUOTE_LIMITS.sizes).optional().default([]),
  qty,
  detail: z.string().trim().max(QUOTE_LIMITS.detail).optional().default(""),
});
export type QuoteItem = z.infer<typeof quoteItemSchema>;

export const eventQuoteSchema = z.object({
  name: required("Please enter your name."),
  event_type: required("Please choose an event type."),
  event_date: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Please choose a date from today on.")
    .refine((v) => !Number.isNaN(Date.parse(`${v}T00:00:00Z`)) && v >= todayInManila(), "Please choose a date from today on."),
  start_time: z.string().trim().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Please add a start time."),
  venue: required("Please add the venue."),
  city: required("Please add the city."),
  email: z.string().trim().min(1, "Please enter a valid email.").max(255, "Please enter a valid email.").email("Please enter a valid email."),
  phone: z.string().trim().max(40, "Please enter a phone number.").refine(isPhoneLike, "Please enter a phone number."),
  service: optionalText(80),
  package: optionalText(80),
  theme: optionalText(QUOTE_LIMITS.text),
  expected_guests: z.number().int("Please enter a whole number.").min(1, "Please enter a number above zero.").max(QUOTE_LIMITS.maxQty, "That number looks too large.").nullable().optional().default(null),
  items: z.array(quoteItemSchema).max(QUOTE_LIMITS.items).optional().default([]),
  prints: z.array(z.string().trim().min(1).max(QUOTE_LIMITS.print)).max(QUOTE_LIMITS.prints).optional().default([]),
  notes: optionalText(QUOTE_LIMITS.notes),
  source_page: optionalText(200),
  /** Honeypot: real visitors never see or fill this. */
  website: z.string().max(200).optional().default(""),
});

export type EventQuoteInput = z.input<typeof eventQuoteSchema>;
export type EventQuoteData = z.infer<typeof eventQuoteSchema>;

export function isHoneypotFilled(data: { website?: string | undefined }): boolean {
  return !!data.website && data.website.trim().length > 0;
}

/** First message per field, for inline display. */
export function fieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "form");
    if (!out[key]) out[key] = issue.message;
  }
  return out;
}

export const adminUpdateEventQuoteSchema = z.object({
  id: z.string().uuid(),
  status: z.enum(EVENT_QUOTE_STATUSES).optional(),
  internal_notes: z.string().max(5000).optional(),
});

/** What the thanks page keeps in the browser tab (never in the address bar). */
export const THANKS_STORAGE_KEY = "cc-event-quote";
export type ThanksSummary = Pick<
  EventQuoteData,
  "name" | "event_type" | "event_date" | "start_time" | "venue" | "city" | "email" | "service" | "package" | "theme" | "items" | "prints"
> & { reference: string | null };
