// Server-only helpers for the Craft OS admin server functions.
// Kept out of *.functions.ts so the server-function splitter never strips
// these runtime siblings from the server bundle.
import { requireStaffAccess, requireOwnerAccess } from "@/lib/permissions.server";

/**
 * Verify the caller is staff (or owner when `ownerOnly`) and return the
 * centralized Supabase admin client.
 */
export async function getStaffAdmin(ctx: any, ownerOnly = false) {
  const access = ownerOnly
    ? await requireOwnerAccess(ctx)
    : await requireStaffAccess(ctx);
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return { admin: supabaseAdmin, roles: access.roles };
}

/** user ids that hold the view_costing grant. Empty when the table can't be read. */
export async function listCostingGrants(admin: any): Promise<Set<string>> {
  const { data, error } = await admin.from("staff_permissions").select("user_id").eq("permission", "view_costing");
  if (error) {
    console.error("[staff] costing grants could not be read", error);
    return new Set();
  }
  return new Set(((data ?? []) as Array<{ user_id: string }>).map((r) => r.user_id));
}

/** Owner-only caller. Grants go only to people who are staff. */
export async function setCostingGrant(admin: any, userId: string, allowed: boolean, grantedBy: string) {
  if (!allowed) {
    const { error } = await admin.from("staff_permissions").delete().eq("user_id", userId).eq("permission", "view_costing");
    if (error) throw new Error("Could not remove costing access.");
    return;
  }
  const { data: roles, error: roleError } = await admin
    .from("user_roles").select("role").eq("user_id", userId).in("role", ["owner", "employee"]);
  if (roleError) throw new Error("Could not give costing access.");
  if (!roles?.length) throw new Error("Only staff can be given costing access.");
  const { error } = await admin
    .from("staff_permissions")
    .upsert({ user_id: userId, permission: "view_costing", granted_by: grantedBy }, { onConflict: "user_id,permission" });
  if (error) {
    console.error("[staff] costing grant failed", error);
    throw new Error("Could not give costing access.");
  }
}
