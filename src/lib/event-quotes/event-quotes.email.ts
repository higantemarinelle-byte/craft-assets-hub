// Builds the data for the two event quote emails. Pure and server-safe.
// The customer confirmation is built from structured fields only: free-text
// fields (notes, theme, venue, item detail) are never passed to it, so the
// public form cannot be used to mail arbitrary text to another address.

import type { EventQuoteData } from "./event-quotes.schema";

export const EVENT_QUOTE_OWNER_EMAIL = "craftandcling.admin@gmail.com";
export const EVENT_QUOTE_ADMIN_URL = "https://craftandcling.shop/portal-admin/event-quotes";

export type SavedEventQuote = { id: string; reference: string | null; created_at: string | null };

const oneLine = (value: string) => value.replace(/\s+/g, " ").trim();

/** "2026-12-12" -> "Sat, 12 December 2026". Falls back to the raw value. */
export function formatEventDate(value: string): string {
  const date = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

/** "15:00" -> "3:00 PM". Falls back to the raw value. */
export function formatStartTime(value: string): string {
  const match = /^(\d{2}):(\d{2})$/.exec(value);
  if (!match) return value;
  const hours = Number(match[1]);
  const suffix = hours >= 12 ? "PM" : "AM";
  return `${hours % 12 === 0 ? 12 : hours % 12}:${match[2]} ${suffix}`;
}

function formatCreatedAt(value: string | null): string {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const text = new Intl.DateTimeFormat("en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
    hour12: true,
    timeZone: "Asia/Manila",
  }).format(date);
  return `${text} (Manila time)`;
}

/** First word of the name, capped, for the greeting. */
export function firstName(name: string): string {
  return (oneLine(name).split(" ")[0] ?? "").slice(0, 40);
}

/** Everything in the saved request, for the owner. */
export function ownerAlertEmailData(saved: SavedEventQuote, data: EventQuoteData) {
  return {
    id: saved.id,
    reference: saved.reference ?? "",
    name: oneLine(data.name),
    email: data.email,
    phone: data.phone,
    eventType: data.event_type,
    eventDate: formatEventDate(data.event_date),
    startTime: formatStartTime(data.start_time),
    venue: data.venue,
    city: data.city,
    service: data.service,
    package: data.package,
    theme: data.theme,
    expectedGuests: data.expected_guests,
    items: data.items.map((i) => ({ item: i.item, sizes: i.sizes, qty: i.qty, detail: i.detail })),
    prints: data.prints,
    notes: data.notes,
    sourcePage: data.source_page,
    createdAt: formatCreatedAt(saved.created_at),
  };
}

/** Structured fields only, for the customer. No notes, theme, venue or item detail. */
export function confirmationEmailData(saved: SavedEventQuote, data: EventQuoteData) {
  return {
    reference: saved.reference ?? "",
    firstName: firstName(data.name),
    service: data.service,
    package: data.package,
    eventDate: formatEventDate(data.event_date),
    startTime: formatStartTime(data.start_time),
    city: data.city,
    items: data.items.map((i) => ({ item: i.item, sizes: i.sizes, qty: i.qty })),
    prints: data.prints,
  };
}
