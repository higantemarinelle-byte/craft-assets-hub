// Public (no sign-in) server function: hands the browser a one-file signed
// upload URL into the private artwork bucket. The object path is always
// generated here — the caller never chooses where a file lands.
import { createServerFn } from "@tanstack/react-start";
import {
  PROJECT_UPLOAD_BUCKET,
  PROJECT_UPLOAD_PREFIX,
  checkProjectUpload,
  safeFileSlug,
  uploadRequestSchema,
} from "@/lib/project-uploads";

export const createProjectUploadUrl = createServerFn({ method: "POST" })
  .inputValidator((raw: unknown) => uploadRequestSchema.parse(raw))
  .handler(async ({ data }) => {
    const check = checkProjectUpload(data);
    if (!check.ok) throw new Error(check.message);

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const path = `${PROJECT_UPLOAD_PREFIX}${crypto.randomUUID()}/${safeFileSlug(data.name)}.${check.ext}`;
    const { data: signed, error } = await supabaseAdmin.storage
      .from(PROJECT_UPLOAD_BUCKET)
      .createSignedUploadUrl(path);
    if (error || !signed) {
      console.error("[createProjectUploadUrl]", error?.message);
      throw new Error("Could not start the upload. Please try again.");
    }
    return { path, token: signed.token, contentType: check.contentType };
  });
