import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { requireOwnerAccess } from "@/lib/permissions.server";
import { extractAssetRefs } from "@/lib/storefront/asset-usage";
import { mergeTheme } from "@/lib/theme";
import { validateThemeDraft } from "@/lib/storefront/tokens.validation";

async function syncThemeUsage(
  admin: any,
  scope: "draft" | "published",
  draft: unknown,
): Promise<void> {
  const theme = mergeTheme(draft as any);
  const refs = extractAssetRefs(theme);
  // Replace all theme-scoped rows for this scope. Future non-theme sources
  // (products, campaigns) are synced from their own writers.
  await admin
    .from("craft_asset_usages" as any)
    .delete()
    .eq("usage_scope", scope)
    .eq("source_type", "theme");
  if (refs.length === 0) return;
  await admin.from("craft_asset_usages" as any).upsert(
    refs.map((r) => ({
      asset_id: r.assetId,
      source_type: r.source_type,
      source_id: r.source_id,
      field_path: r.field_path,
      usage_scope: scope,
      metadata: {},
    })),
    { onConflict: "asset_id,source_type,source_id,field_path,usage_scope" },
  );
}

async function serviceClient(): Promise<any> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

export type PublishedThemeResult = {
  status: "ok" | "empty" | "error";
  theme: any;
  published_at: string | null;
};

// Public: read published theme JSON for the storefront.
// Uses the centralized server-only admin client because theme_settings RLS
// permits SELECT only to staff. Only published fields are returned.
// Failures are reported as status "error" — never disguised as an empty theme.
export const getPublishedTheme = createServerFn({ method: "GET" }).handler(
  async (): Promise<PublishedThemeResult> => {
    try {
      const { getRequest, setResponseHeader } = await import("@tanstack/react-start/server");
      // Only on the answer itself. A page that is drawn with this theme would get the
      // header too, and no-store makes Back forget a half-filled form.
      if (new URL(getRequest().url).pathname.startsWith("/_serverFn")) setResponseHeader("Cache-Control", "no-store");
    } catch {
      /* header is best-effort */
    }
    try {
      const admin = await serviceClient();
      const { data, error } = await admin
        .from("theme_settings" as any)
        .select("published, published_at")
        .limit(1)
        .maybeSingle();
      if (error) {
        console.error("[getPublishedTheme] supabase error:", {
          message: error.message,
          code: (error as any).code,
        });
        return { status: "error", theme: {}, published_at: null };
      }
      const published = (data?.published as any) ?? null;
      if (!published || Object.keys(published).length === 0) {
        return { status: "empty", theme: {}, published_at: data?.published_at ?? null };
      }
      return { status: "ok", theme: published, published_at: data?.published_at ?? null };
    } catch (e: any) {
      console.error("[getPublishedTheme] failed to load published theme:", e?.message ?? String(e));
      return { status: "error", theme: {}, published_at: null };
    }
  },
);

// Staff: read both draft and published.
export const adminGetTheme = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requireOwnerAccess(context as any);
    const admin = await serviceClient();
    const { data, error } = await admin.from("theme_settings" as any).select("*").limit(1).maybeSingle();
    if (error) throw new Error(error.message);
    return data;
  });

// Owner-only: save draft (Craft Studio is owner-gated).
export const adminSaveThemeDraft = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { draft: any }) => input)
  .handler(async ({ data, context }) => {
    await requireOwnerAccess(context as any);
    const validation = validateThemeDraft(data.draft);
    if (!validation.ok) throw new Error(`Invalid theme: ${validation.error}`);
    const safeDraft = validation.draft;
    const admin = await serviceClient();
    const { data: row } = await admin.from("theme_settings" as any).select("id").limit(1).maybeSingle();
    if (!row) throw new Error("Theme row missing");
    const { error } = await admin
      .from("theme_settings" as any)
      .update({ draft: safeDraft, draft_updated_at: new Date().toISOString(), updated_by: context.userId })
      .eq("id", row.id);
    if (error) throw new Error(error.message);
    // Best-effort: don't fail the save if usage tracking table isn't ready.
    try { await syncThemeUsage(admin, "draft", safeDraft); } catch (e) { console.warn("syncThemeUsage(draft) failed:", e); }
    return { ok: true };
  });

// Owner-only: publish draft → published, snapshot to versions.
export const adminPublishTheme = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { label?: string }) => input)
  .handler(async ({ data, context }) => {
    await requireOwnerAccess(context as any);
    const admin = await serviceClient();
    const { data: row, error: readErr } = await admin.from("theme_settings" as any).select("*").limit(1).maybeSingle();
    if (readErr || !row) throw new Error(readErr?.message ?? "Theme row missing");
    // Re-validate draft before publishing to prevent bad data reaching prod.
    const validation = validateThemeDraft(row.draft);
    if (!validation.ok) throw new Error(`Invalid draft cannot be published: ${validation.error}`);
    const safeDraft = validation.draft;
    // Snapshot current published (if any) into versions BEFORE overwriting.
    if (row.published && Object.keys(row.published as any).length) {
      await admin.from("theme_versions" as any).insert({
        snapshot: row.published,
        label: data.label ?? `Auto-snapshot ${new Date().toLocaleString()}`,
        published_by: context.userId,
      });
    }
    const publishedAt = new Date().toISOString();
    const { error } = await admin
      .from("theme_settings" as any)
      .update({ published: safeDraft, published_at: publishedAt, updated_by: context.userId })
      .eq("id", row.id);
    if (error) throw new Error(error.message);
    try { await syncThemeUsage(admin, "published", safeDraft); } catch (e) { console.warn("syncThemeUsage(published) failed:", e); }
    console.log("[adminPublishTheme] published", { rowId: row.id, publishedAt, ok: true });
    return { ok: true, published_at: publishedAt };
  });

// Owner-only: list version history.
export const adminListThemeVersions = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requireOwnerAccess(context as any);
    const admin = await serviceClient();
    const { data } = await admin
      .from("theme_versions" as any)
      .select("id, label, created_at, published_by")
      .order("created_at", { ascending: false })
      .limit(30);
    return data ?? [];
  });

// Owner: revert to a previous published snapshot (loads into draft).
export const adminRevertThemeVersion = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { versionId: string }) => input)
  .handler(async ({ data, context }) => {
    await requireOwnerAccess(context as any);
    const admin = await serviceClient();
    const { data: v } = await admin.from("theme_versions" as any).select("snapshot").eq("id", data.versionId).maybeSingle();
    if (!v) throw new Error("Version not found");
    const { data: row } = await admin.from("theme_settings" as any).select("id").limit(1).maybeSingle();
    if (!row) throw new Error("Theme row missing");
    await admin
      .from("theme_settings" as any)
      .update({ draft: v.snapshot, draft_updated_at: new Date().toISOString(), updated_by: context.userId })
      .eq("id", row.id);
    return { ok: true };
  });
