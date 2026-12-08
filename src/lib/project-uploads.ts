// Client-safe rules for project artwork / reference uploads. Shared by the
// cart UI, the signed-upload server function and the submit schema so the
// limits can never drift apart.
import { z } from "zod";

export const PROJECT_UPLOAD_BUCKET = "quote-artwork";
export const PROJECT_UPLOAD_PREFIX = "projects/pending/";
export const MAX_PROJECT_FILE_BYTES = 25 * 1024 * 1024;

/** Allowed extensions and the MIME types browsers report for each.
 *  The first entry is the content type we store the file under.
 *  "" is allowed only where browsers commonly report no type (AI, PSD). */
const MIME_BY_EXT: Record<string, readonly string[]> = {
  png: ["image/png"],
  jpg: ["image/jpeg", "image/pjpeg"],
  jpeg: ["image/jpeg", "image/pjpeg"],
  webp: ["image/webp"],
  svg: ["image/svg+xml"],
  pdf: ["application/pdf"],
  ai: [
    "application/postscript",
    "application/illustrator",
    "application/vnd.adobe.illustrator",
    "application/pdf",
    "application/octet-stream",
    "",
  ],
  psd: [
    "image/vnd.adobe.photoshop",
    "image/x-photoshop",
    "image/psd",
    "application/x-photoshop",
    "application/photoshop",
    "application/psd",
    "application/octet-stream",
    "",
  ],
};

export const PROJECT_UPLOAD_EXTENSIONS = Object.keys(MIME_BY_EXT);
export const PROJECT_UPLOAD_ACCEPT = PROJECT_UPLOAD_EXTENSIONS.map((e) => `.${e}`).join(",");

export function fileExtension(name: string): string {
  const i = name.lastIndexOf(".");
  return i > 0 ? name.slice(i + 1).toLowerCase() : "";
}

export type ProjectUploadCheck =
  | { ok: true; ext: string; contentType: string }
  | { ok: false; message: string };

export function checkProjectUpload(file: { name: string; size: number; type: string }): ProjectUploadCheck {
  if (!Number.isFinite(file.size) || file.size <= 0) return { ok: false, message: "That file is empty." };
  if (file.size > MAX_PROJECT_FILE_BYTES) return { ok: false, message: "That file is larger than 25 MB." };
  const ext = fileExtension(file.name);
  const mimes = MIME_BY_EXT[ext];
  if (!mimes) return { ok: false, message: "Use a PNG, JPG, WEBP, SVG, PDF, AI or PSD file." };
  const type = (file.type ?? "").trim().toLowerCase();
  if (!mimes.includes(type)) return { ok: false, message: "That file's type doesn't match its extension." };
  return { ok: true, ext, contentType: mimes[0] ?? "application/octet-stream" };
}

export function safeFileSlug(name: string): string {
  const i = name.lastIndexOf(".");
  const base = i > 0 ? name.slice(0, i) : name;
  return (
    base
      .toLowerCase()
      .replace(/[^a-z0-9_-]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60) || "file"
  );
}

const PENDING_PATH_RE = new RegExp(
  `^projects/pending/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[a-z0-9_-]{1,60}\\.(${PROJECT_UPLOAD_EXTENSIONS.join("|")})$`,
);

/** Only paths this app generated itself (projects/pending/{uuid}/{slug}.{ext}). */
export function isPendingProjectPath(p: unknown): p is string {
  return typeof p === "string" && p.startsWith(PROJECT_UPLOAD_PREFIX) && PENDING_PATH_RE.test(p);
}

export const uploadRequestSchema = z
  .object({
    name: z.string().trim().min(1).max(255),
    size: z.number().int().positive().max(MAX_PROJECT_FILE_BYTES),
    type: z.string().max(150),
  })
  .superRefine((v, ctx) => {
    const c = checkProjectUpload(v);
    if (!c.ok) ctx.addIssue({ code: z.ZodIssueCode.custom, message: c.message });
  });

export type UploadState = "uploading" | "done" | "failed";

/** Where a cart attachment stands. Anything without a stored path that is
 *  not actively uploading counts as failed — the file has not reached us. */
export function attachmentUploadState(a: { storage_path?: string; uploadStatus?: string }): UploadState {
  if (a.storage_path) return "done";
  if (a.uploadStatus === "uploading") return "uploading";
  return "failed";
}

export function cartUploadSummary(
  items: Array<{ artwork?: { storage_path?: string; uploadStatus?: string }; reference?: { storage_path?: string; uploadStatus?: string } }>,
) {
  let uploading = 0;
  let failed = 0;
  for (const it of items) {
    for (const a of [it.artwork, it.reference]) {
      if (!a) continue;
      const s = attachmentUploadState(a);
      if (s === "uploading") uploading++;
      else if (s === "failed") failed++;
    }
  }
  return { uploading, failed };
}
