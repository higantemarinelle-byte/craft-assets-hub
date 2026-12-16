// Server-only: the only code that touches booth_shares, booth_keys and the
// private booth-shares bucket. Both tables have row-level security on with no
// policies, so everything goes through the admin client. The booth key and
// its hash are never logged or returned.

import {
  BOOTH_BUCKET,
  BOOTH_SHARE_DAYS,
  BOOTH_SIGNED_URL_SECONDS,
  boothDownloadName,
  isBoothKind,
  sha256Hex,
  type BoothKind,
  type BoothShareResult,
} from "./booth-shares";

async function adminClient() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

/** A failure with a short reason that is safe to send back to the booth. */
export class BoothStoreError extends Error {}

export async function isBoothKeyValid(key: string): Promise<boolean> {
  const admin = await adminClient();
  const keyHash = await sha256Hex(key);
  const { data, error } = await admin
    .from("booth_keys")
    .select("id")
    .eq("key_hash", keyHash)
    .is("revoked_at", null)
    .limit(1);
  if (error) {
    console.error("[booth] key lookup failed:", error.message);
    throw new BoothStoreError("could not check the key");
  }
  return (data ?? []).length > 0;
}

export async function saveBoothShare(input: {
  code: string;
  kind: BoothKind;
  contentType: string;
  filePath: string;
  eventName: string | null;
  body: ArrayBuffer;
}): Promise<void> {
  const admin = await adminClient();
  const bucket = admin.storage.from(BOOTH_BUCKET);

  // A resend with another kind changes the file name; remember the old one.
  const { data: previous } = await admin
    .from("booth_shares")
    .select("file_path")
    .eq("code", input.code)
    .maybeSingle();

  const upload = await bucket.upload(input.filePath, input.body, {
    contentType: input.contentType,
    upsert: true,
  });
  if (upload.error) {
    console.error("[booth] file upload failed:", upload.error.message);
    throw new BoothStoreError("could not store the file");
  }

  const expiresAt = new Date(Date.now() + BOOTH_SHARE_DAYS * 24 * 60 * 60 * 1000).toISOString();
  const { error } = await admin.from("booth_shares").upsert(
    {
      code: input.code,
      kind: input.kind,
      file_path: input.filePath,
      content_type: input.contentType,
      bytes: input.body.byteLength,
      event_name: input.eventName,
      expires_at: expiresAt,
    },
    { onConflict: "code" },
  );
  if (error) {
    console.error("[booth] share save failed:", error.message);
    throw new BoothStoreError("could not save the share");
  }

  if (previous?.file_path && previous.file_path !== input.filePath) {
    const removed = await bucket.remove([previous.file_path]);
    if (removed.error) console.error("[booth] old file not removed:", removed.error.message);
  }
}

/** Removes up to 50 shares past their date, and their files. Never throws. */
export async function cleanupExpiredBoothShares(): Promise<void> {
  try {
    const admin = await adminClient();
    const now = new Date().toISOString();
    const { data: expired, error } = await admin
      .from("booth_shares")
      .select("code")
      .lt("expires_at", now)
      .limit(50);
    if (error) throw new Error(error.message);
    const codes = (expired ?? []).map((r) => r.code);
    if (codes.length === 0) return;

    // Only rows still expired are deleted, so a share resent meanwhile survives.
    const { data: deleted, error: deleteError } = await admin
      .from("booth_shares")
      .delete()
      .in("code", codes)
      .lt("expires_at", now)
      .select("file_path");
    if (deleteError) throw new Error(deleteError.message);
    const paths = (deleted ?? []).map((r) => r.file_path);
    if (paths.length === 0) return;
    const removed = await admin.storage.from(BOOTH_BUCKET).remove(paths);
    if (removed.error) throw new Error(removed.error.message);
  } catch (e) {
    console.error("[booth] cleanup failed:", e instanceof Error ? e.message : "unknown error");
  }
}

export async function readBoothShare(code: string): Promise<BoothShareResult> {
  const admin = await adminClient();
  const { data: row, error } = await admin
    .from("booth_shares")
    .select("kind, file_path, event_name, expires_at")
    .eq("code", code)
    .maybeSingle();
  if (error) {
    console.error("[booth] share read failed:", error.message);
    throw new Error("We couldn't load this page just now.");
  }
  if (!row) return { status: "waiting" };
  if (new Date(row.expires_at).getTime() <= Date.now()) return { status: "expired" };

  const kind: BoothKind = isBoothKind(row.kind) ? row.kind : "photo";
  const bucket = admin.storage.from(BOOTH_BUCKET);
  const [view, download] = await Promise.all([
    bucket.createSignedUrl(row.file_path, BOOTH_SIGNED_URL_SECONDS),
    bucket.createSignedUrl(row.file_path, BOOTH_SIGNED_URL_SECONDS, {
      download: boothDownloadName(code, kind),
    }),
  ]);
  if (view.error || download.error || !view.data || !download.data) {
    console.error("[booth] signed link failed:", (view.error ?? download.error)?.message);
    throw new Error("We couldn't load this page just now.");
  }
  return {
    status: "ready",
    kind,
    eventName: row.event_name,
    expiresAt: row.expires_at,
    viewUrl: view.data.signedUrl,
    downloadUrl: download.data.signedUrl,
  };
}
