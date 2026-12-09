// The one place the quote form hands a request to the server. Inside the
// Craft Studio live preview it never does: no request, no row, no emails.

import { PREVIEW_FORM_NOTE } from "@/lib/studio-preview/context";

export type PreviewBlocked = { ok: false; error: string; previewOnly: true };

export async function sendQuoteRequest<P, R>(opts: {
  preview: boolean;
  submit: (args: { data: P }) => Promise<R>;
  payload: P;
}): Promise<R | PreviewBlocked> {
  if (opts.preview) return { ok: false, error: PREVIEW_FORM_NOTE, previewOnly: true };
  return opts.submit({ data: opts.payload });
}
