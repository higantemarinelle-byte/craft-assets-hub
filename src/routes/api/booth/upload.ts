// POST /api/booth/upload: our photo booth program sends one guest photo or
// boomerang as the raw body. The caller is checked by its booth key before
// anything else is read. The key and its hash are never logged.

import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { SITE_URL } from "@/content/site";
import { BOOTH_MAX_BYTES, checkBoothBodySize, checkBoothUpload } from "@/lib/booth/booth-shares";

function json(status: number, body: Record<string, unknown>, extra?: Record<string, string>): Response {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store", ...extra } });
}

async function handleUpload(request: Request): Promise<Response> {
  const key = request.headers.get("x-booth-key") ?? "";
  if (!key) return json(401, { error: "bad key" });

  const store = await import("@/lib/booth/booth-shares.server");
  try {
    if (!(await store.isBoothKeyValid(key))) return json(401, { error: "bad key" });

    const check = checkBoothUpload({
      code: request.headers.get("x-share-code"),
      kind: request.headers.get("x-share-kind"),
      contentType: request.headers.get("content-type"),
      eventName: request.headers.get("x-event-name"),
    });
    if (!check.ok) return json(check.status, { error: check.error });

    // Refuse an oversized file before reading it, when the booth says its size.
    const declared = Number(request.headers.get("content-length") ?? "");
    if (Number.isFinite(declared) && declared > BOOTH_MAX_BYTES) {
      return json(413, { error: "file is over 30 MB" });
    }
    const body = await request.arrayBuffer();
    const sizeProblem = checkBoothBodySize(body.byteLength);
    if (sizeProblem) return json(sizeProblem.status, { error: sizeProblem.error });

    await store.saveBoothShare({
      code: check.code,
      kind: check.kind,
      contentType: check.contentType,
      filePath: check.filePath,
      eventName: check.eventName,
      body,
    });

    // Housekeeping; it reports its own failures and never fails the upload.
    await store.cleanupExpiredBoothShares();

    return json(200, { ok: true, url: `${SITE_URL}/p/${check.code}` });
  } catch (e) {
    if (e instanceof store.BoothStoreError) return json(500, { error: e.message });
    console.error("[booth] upload failed:", e instanceof Error ? e.message : "unknown error");
    return json(500, { error: "server error" });
  }
}

export const Route = createFileRoute("/api/booth/upload")({
  server: {
    handlers: {
      ANY: async ({ request }) => {
        if (request.method !== "POST") return json(405, { error: "method not allowed" }, { Allow: "POST" });
        return handleUpload(request);
      },
    },
  },
});
