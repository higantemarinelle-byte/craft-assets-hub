// Event quote requests: public submit + staff-only admin functions.

import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { requireStaffAccess } from "@/lib/permissions.server";
import { adminUpdateEventQuoteSchema, eventQuoteSchema, isHoneypotFilled } from "./event-quotes.schema";
import {
  getEventQuote,
  insertEventQuote,
  listEventQuotes,
  notifyOwnerOfEventQuote,
  updateEventQuote,
} from "./event-quotes.server";

type SubmitResult = { ok: true; reference: string | null } | { ok: false; error: string };

/** Public: anyone can request a quote. No sign-in. */
export const submitEventQuote = createServerFn({ method: "POST" })
  .inputValidator((raw: unknown) => eventQuoteSchema.parse(raw))
  .handler(async ({ data }): Promise<SubmitResult> => {
    // Bots that fill the hidden field get a normal-looking success; nothing is saved.
    if (isHoneypotFilled(data)) return { ok: true, reference: null };
    try {
      const saved = await insertEventQuote(data);
      try {
        await notifyOwnerOfEventQuote(saved, data);
      } catch (e) {
        console.error("[event-quotes] email notification failed", e);
      }
      return { ok: true, reference: saved.reference };
    } catch {
      return { ok: false, error: "We couldn't send your request just now." };
    }
  });

export const adminListEventQuotes = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requireStaffAccess(context as any);
    return listEventQuotes();
  });

export const adminGetEventQuote = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: unknown) => z.object({ id: z.string().uuid() }).parse(raw))
  .handler(async ({ data, context }) => {
    await requireStaffAccess(context as any);
    return getEventQuote(data.id);
  });

export const adminUpdateEventQuote = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((raw: unknown) => adminUpdateEventQuoteSchema.parse(raw))
  .handler(async ({ data, context }) => {
    await requireStaffAccess(context as any);
    const patch: { status?: (typeof data)["status"] & string; internal_notes?: string } = {};
    if (data.status !== undefined) patch.status = data.status;
    if (data.internal_notes !== undefined) patch.internal_notes = data.internal_notes;
    await updateEventQuote(data.id, patch as any);
    return { ok: true };
  });
