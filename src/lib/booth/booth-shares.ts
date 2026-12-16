// Photo booth digital copies: the one place for the upload rules (code, kind,
// file type, size, event name) shared by the upload route, the page's server
// function and the tests. Client-safe: no secrets, no database access.

export const BOOTH_BUCKET = "booth-shares";
export const BOOTH_MAX_BYTES = 30 * 1024 * 1024;
export const BOOTH_SHARE_DAYS = 30;
export const BOOTH_SIGNED_URL_SECONDS = 60 * 60;
export const BOOTH_EVENT_NAME_MAX = 80;
export const BOOTH_CODE_PATTERN = /^[a-z0-9]{6,20}$/;
export const BOOTH_KINDS = ["photo", "boomerang", "test"] as const;

export type BoothKind = (typeof BOOTH_KINDS)[number];

export type BoothShareResult =
  | { status: "waiting" }
  | { status: "expired" }
  | {
      status: "ready";
      kind: BoothKind;
      eventName: string | null;
      expiresAt: string;
      viewUrl: string;
      downloadUrl: string;
    };

export function isBoothCode(value: unknown): value is string {
  return typeof value === "string" && BOOTH_CODE_PATTERN.test(value);
}

export function isBoothKind(value: unknown): value is BoothKind {
  return typeof value === "string" && (BOOTH_KINDS as readonly string[]).includes(value);
}

/** Boomerangs are videos; photos and test shots are JPEGs. */
export function boothContentType(kind: BoothKind): "image/jpeg" | "video/mp4" {
  return kind === "boomerang" ? "video/mp4" : "image/jpeg";
}

export function boothFilePath(code: string, kind: BoothKind): string {
  return `${code}.${kind === "boomerang" ? "mp4" : "jpg"}`;
}

export function isBoothVideo(kind: BoothKind): boolean {
  return kind === "boomerang";
}

export function boothDownloadName(code: string, kind: BoothKind): string {
  return `craft-and-cling-${boothFilePath(code, kind)}`;
}

/** The header is percent-encoded; a broken encoding falls back to the raw text. */
export function decodeBoothEventName(raw: string | null): string | null {
  if (!raw) return null;
  let text = raw;
  try {
    text = decodeURIComponent(raw);
  } catch {
    text = raw;
  }
  // eslint-disable-next-line no-control-regex
  const clean = text.replace(/[\u0000-\u001f\u007f]/g, " ").trim();
  const cut = Array.from(clean).slice(0, BOOTH_EVENT_NAME_MAX).join("").trim();
  return cut.length > 0 ? cut : null;
}

export type BoothUploadFailure = { ok: false; status: 400 | 413 | 415; error: string };

export type BoothUploadCheck =
  | {
      ok: true;
      code: string;
      kind: BoothKind;
      contentType: "image/jpeg" | "video/mp4";
      filePath: string;
      eventName: string | null;
    }
  | BoothUploadFailure;

/** Checks the booth's headers, in the order the booth program expects. */
export function checkBoothUpload(input: {
  code: string | null;
  kind: string | null;
  contentType: string | null;
  eventName: string | null;
}): BoothUploadCheck {
  if (!isBoothCode(input.code)) return { ok: false, status: 400, error: "bad share code" };
  if (!isBoothKind(input.kind)) return { ok: false, status: 400, error: "bad share kind" };
  const expected = boothContentType(input.kind);
  const sent = (input.contentType ?? "").split(";")[0]?.trim().toLowerCase() ?? "";
  if (sent !== expected) return { ok: false, status: 415, error: `content type must be ${expected}` };
  return {
    ok: true,
    code: input.code,
    kind: input.kind,
    contentType: expected,
    filePath: boothFilePath(input.code, input.kind),
    eventName: decodeBoothEventName(input.eventName),
  };
}

export function checkBoothBodySize(bytes: number): BoothUploadFailure | null {
  if (bytes > BOOTH_MAX_BYTES) return { ok: false, status: 413, error: "file is over 30 MB" };
  if (bytes <= 0) return { ok: false, status: 400, error: "empty body" };
  return null;
}

/** Lowercase hex SHA-256, the form stored in booth_keys.key_hash. */
export async function sha256Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

/** "15 Jan 2027", in Manila time so the server and the phone agree. */
export function formatBoothExpiry(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Manila",
  }).format(d);
}
