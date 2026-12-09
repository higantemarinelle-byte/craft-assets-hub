// Server-only helpers for event quote requests. The table has row-level
// security on and no policies, so every read and write goes through the
// service-role client here, after the caller has been checked by the
// server function that calls in.

import { sendTemplateEmail } from "../email-templates/send-email";
import {
  EVENT_QUOTE_OWNER_EMAIL,
  confirmationEmailData,
  ownerAlertEmailData,
  type SavedEventQuote,
} from "./event-quotes.email";
import type { EventQuoteData, EventQuoteStatus } from "./event-quotes.schema";

const TABLE = "event_quote_requests";

async function adminClient() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  // The table is newer than the generated types.
  return supabaseAdmin as any;
}

export async function insertEventQuote(data: EventQuoteData): Promise<SavedEventQuote> {
  const admin = await adminClient();
  const { data: row, error } = await admin
    .from(TABLE)
    .insert({
      name: data.name,
      event_type: data.event_type,
      event_date: data.event_date,
      start_time: data.start_time,
      venue: data.venue,
      city: data.city,
      email: data.email,
      phone: data.phone,
      service: data.service || null,
      package: data.package || null,
      theme: data.theme || null,
      expected_guests: data.expected_guests ?? null,
      items: data.items,
      prints: data.prints,
      notes: data.notes || null,
      source_page: data.source_page || null,
    })
    .select("id, reference, created_at")
    .single();
  if (error || !row) {
    console.error("[event-quotes] insert failed", error);
    throw new Error("SAVE_FAILED");
  }
  return {
    id: row.id as string,
    reference: (row.reference as string | null) ?? null,
    created_at: (row.created_at as string | null) ?? null,
  };
}

export async function listEventQuotes() {
  const admin = await adminClient();
  const { data, error } = await admin
    .from(TABLE)
    .select("id, reference, created_at, status, name, event_type, event_date, service, package, city")
    .order("created_at", { ascending: false })
    .limit(300);
  if (error) {
    console.error("[event-quotes] list failed", error);
    throw new Error("Could not load event quote requests.");
  }
  return (data ?? []) as Array<Record<string, any>>;
}

export async function getEventQuote(id: string) {
  const admin = await adminClient();
  const { data, error } = await admin.from(TABLE).select("*").eq("id", id).maybeSingle();
  if (error) {
    console.error("[event-quotes] get failed", error);
    throw new Error("Could not load this request.");
  }
  return (data ?? null) as Record<string, any> | null;
}

export async function updateEventQuote(id: string, patch: { status?: EventQuoteStatus; internal_notes?: string }) {
  const admin = await adminClient();
  const update: Record<string, unknown> = {};
  if (patch.status !== undefined) update["status"] = patch.status;
  if (patch.internal_notes !== undefined) update["internal_notes"] = patch.internal_notes;
  if (Object.keys(update).length === 0) return;
  const { error } = await admin.from(TABLE).update(update).eq("id", id);
  if (error) {
    console.error("[event-quotes] update failed", error);
    throw new Error("Could not save the changes.");
  }
}

/**
 * Emails for a newly saved event quote request: an alert to the owner (reply
 * goes to the customer) and a confirmation to the customer (reply goes to the
 * owner). Runs after the request is saved. Each send fails on its own and
 * neither ever throws: a failed email must not lose the request.
 */
export async function notifyOwnerOfEventQuote(saved: SavedEventQuote, data: EventQuoteData): Promise<void> {
  const ownerAlert = async () => {
    try {
      await sendTemplateEmail("event-quote-owner-alert", EVENT_QUOTE_OWNER_EMAIL, {
        templateData: ownerAlertEmailData(saved, data),
        idempotencyKey: `event-quote-owner-${saved.id}`,
        replyTo: data.email,
      });
    } catch (e) {
      console.error("[event-quotes] owner alert email failed", saved.id, e);
    }
  };
  const confirmation = async () => {
    try {
      await sendTemplateEmail("event-quote-confirmation", data.email, {
        templateData: confirmationEmailData(saved, data),
        idempotencyKey: `event-quote-confirm-${saved.id}`,
        replyTo: EVENT_QUOTE_OWNER_EMAIL,
      });
    } catch (e) {
      console.error("[event-quotes] confirmation email failed", saved.id, e);
    }
  };
  await Promise.all([ownerAlert(), confirmation()]);
}
