// Server-only: Craft Shop admin. Callers are checked by the server function
// before anything here runs (staff for orders, owner for settings). The shop
// tables have RLS on with no policies, so everything uses the admin client.

import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { sendTemplateEmail } from "../email-templates/send-email";
import { SHOP_OWNER_EMAIL, shopOrderStatusData } from "./shop.email";
import { liveProducts, shopAccess, viewerIsStaff } from "./shop.server";
import { orderById, publicQrs, toOrderView } from "./shop-orders.server";
import { SHOP_PROOF_BUCKET, parsePaymentQrs, toOrderStatus, type PaymentMethod, type ShopOrderStatus, type ShopOrderView } from "./shop-order-rules";
import {
  canMoveOrder,
  isStatusEmailStatus,
  parseBusiness,
  parsePolicies,
  type AdminShopOrderRow,
  type AdminShopSettings,
  type ShopBusiness,
  type ShopPolicies,
  type ShopSettingsData,
  type StatusChange,
} from "./shop-admin-rules";

function fail(context: string, error: unknown, message = "Could not load the shop data. Please try again."): never {
  console.error(`[shop-admin.${context}]`, error);
  throw new Error(message);
}

// ---------- orders ----------

export async function listShopOrders(): Promise<AdminShopOrderRow[]> {
  const { data, error } = await supabaseAdmin
    .from("shop_orders")
    .select("id, reference, status, customer_name, total, payment_submitted_at, fulfilment, created_at")
    .order("created_at", { ascending: false })
    .limit(500);
  if (error) fail("list", error);
  return (data ?? []).map((o) => ({
    id: o.id,
    reference: o.reference ?? "",
    status: toOrderStatus(o.status),
    customerName: o.customer_name,
    total: Number(o.total),
    paymentSent: !!o.payment_submitted_at,
    fulfilment: o.fulfilment === "delivery" ? "delivery" : "pickup",
    placedAt: o.created_at,
  }));
}

export type AdminShopOrder = {
  id: string;
  order: ShopOrderView;
  paymentMethod: string | null;
  paidAt: string | null;
  internalNotes: string;
  /** A link to the payment screenshot that stops working after a few minutes. */
  proofUrl: string | null;
  events: Array<{ status: ShopOrderStatus; note: string | null; at: string; customerEmailed: boolean; byStaff: boolean }>;
};

export async function getShopOrder(id: string): Promise<AdminShopOrder | null> {
  const row = await orderById(id);
  if (!row) return null;
  const [extra, events] = await Promise.all([
    supabaseAdmin.from("shop_orders").select("payment_method, paid_at, internal_notes, payment_proof_path").eq("id", id).maybeSingle(),
    supabaseAdmin
      .from("shop_order_events")
      .select("status, note, created_at, customer_emailed, changed_by")
      .eq("order_id", id)
      .order("created_at", { ascending: true }),
  ]);
  if (extra.error) fail("order", extra.error);
  if (events.error) fail("events", events.error);

  let proofUrl: string | null = null;
  const path = extra.data?.payment_proof_path;
  if (path) {
    // Download link, not an inline view: the file came from a public form.
    const { data } = await supabaseAdmin.storage.from(SHOP_PROOF_BUCKET).createSignedUrl(path, 300, { download: true });
    proofUrl = data?.signedUrl ?? null;
  }
  return {
    id,
    order: await toOrderView(row),
    paymentMethod: extra.data?.payment_method ?? null,
    paidAt: extra.data?.paid_at ?? null,
    internalNotes: extra.data?.internal_notes ?? "",
    proofUrl,
    events: (events.data ?? []).map((e) => ({
      status: toOrderStatus(e.status),
      note: e.note,
      at: e.created_at,
      customerEmailed: e.customer_emailed,
      byStaff: !!e.changed_by,
    })),
  };
}

export type StatusChangeResult = { ok: true; emailed: boolean; emailNote: string | null } | { ok: false; message: string };

export async function changeShopOrderStatus(input: StatusChange, staffId: string): Promise<StatusChangeResult> {
  const row = await orderById(input.id);
  if (!row) return { ok: false, message: "This order could not be found." };
  const from = toOrderStatus(row.status);
  const fulfilment = row.fulfilment === "delivery" ? "delivery" : "pickup";
  if (!canMoveOrder(from, input.to, fulfilment)) {
    return { ok: false, message: "That change isn't allowed for this order. Reload the page to see where it stands." };
  }
  const note = input.note || null;

  if (input.to === "cancelled") {
    // One database step: the stock comes back exactly once.
    const { error } = await supabaseAdmin.rpc("shop_cancel_order", { p_order_id: input.id, p_note: note ?? "", p_changed_by: staffId });
    if (error) fail("cancel", error, "The order could not be cancelled. Please reload and try again.");
    return { ok: true, emailed: false, emailNote: null };
  }

  const { data: updated, error } = await supabaseAdmin
    .from("shop_orders")
    .update({
      status: input.to,
      ...(input.to === "paid" ? { paid_at: new Date().toISOString() } : {}),
      ...(input.to === "shipped" ? { courier: input.courier, tracking_number: input.trackingNumber } : {}),
    })
    .eq("id", input.id)
    .eq("status", from)
    .select("id");
  if (error) fail("status", error, "The change could not be saved. Please try again.");
  if (!updated?.length) return { ok: false, message: "Someone else just changed this order. Reload the page to see where it stands." };

  const { data: event, error: eventError } = await supabaseAdmin
    .from("shop_order_events")
    .insert({ order_id: input.id, status: input.to, note, changed_by: staffId })
    .select("id")
    .single();
  if (eventError) console.error("[shop-admin.status] history not written", input.id);

  if (!input.emailCustomer || !isStatusEmailStatus(input.to)) return { ok: true, emailed: false, emailNote: null };
  // The status is saved whatever happens to the email.
  try {
    const fresh = await orderById(input.id);
    if (!fresh) return { ok: true, emailed: false, emailNote: "The customer was not emailed." };
    const view = await toOrderView(fresh);
    const result = await sendTemplateEmail("shop-order-status", view.email, {
      templateData: shopOrderStatusData(view, input.to),
      idempotencyKey: `shop-order-status-${input.id}-${input.to}`,
      replyTo: SHOP_OWNER_EMAIL,
    });
    if (!result.sent) return { ok: true, emailed: false, emailNote: "The customer has unsubscribed from our emails, so no email was sent." };
    if (event) await supabaseAdmin.from("shop_order_events").update({ customer_emailed: true }).eq("id", event.id);
    return { ok: true, emailed: true, emailNote: null };
  } catch (e) {
    console.error("[shop-admin.status] customer email failed", input.id, e);
    return { ok: true, emailed: false, emailNote: "The status was saved, but the email to the customer could not be sent." };
  }
}

export async function saveShopOrderNotes(id: string, notes: string): Promise<void> {
  const { error } = await supabaseAdmin.from("shop_orders").update({ internal_notes: notes || null }).eq("id", id);
  if (error) fail("notes", error, "The notes could not be saved.");
}

// ---------- settings (owner) ----------

export async function readShopSettings(): Promise<AdminShopSettings> {
  const [settings, areas, live] = await Promise.all([
    supabaseAdmin.from("shop_settings").select("*").maybeSingle(),
    supabaseAdmin.from("shop_delivery_areas").select("id, name, fee, days_text, is_active").order("sort_order", { ascending: true }).order("name"),
    liveProducts(),
  ]);
  if (settings.error || !settings.data) fail("settings", settings.error ?? "missing");
  if (areas.error) fail("areas", areas.error);
  const s = settings.data;
  const qrs = parsePaymentQrs(s.payment_qrs);
  const shown = new Set((await publicQrs(s.payment_qrs)).map((q) => q.method));
  return {
    shopVisible: s.shop_visible,
    pickupEnabled: s.pickup_enabled,
    pickupLabel: s.pickup_label,
    readyInText: s.ready_in_text,
    paymentQrs: qrs,
    areas: (areas.data ?? []).map((a) => ({ id: a.id, name: a.name, fee: Number(a.fee), daysText: a.days_text ?? "", isActive: a.is_active })),
    freeDeliveryEnabled: s.free_delivery_enabled,
    freeDeliveryMin: s.free_delivery_min === null ? null : Number(s.free_delivery_min),
    freeDeliveryTitle: s.free_delivery_title,
    freeDeliveryNote: s.free_delivery_note,
    policies: parsePolicies(s.policies),
    business: parseBusiness(s.business),
    liveProducts: live.length,
    hiddenQrMethods: qrs.filter((q) => !shown.has(q.method)).map((q) => q.method),
  };
}

export type SaveSettingsResult = { ok: true } | { ok: false; message: string };

export async function saveShopSettings(data: ShopSettingsData, ownerId: string): Promise<SaveSettingsResult> {
  // A QR picture must be in the library, active and marked "show on the website".
  if (data.paymentQrs.length) {
    const { data: assets, error } = await supabaseAdmin
      .from("craft_assets")
      .select("id")
      .in("id", data.paymentQrs.map((q) => q.assetId))
      .eq("status", "active")
      .eq("is_public", true);
    if (error) fail("qr-assets", error, "The settings could not be saved. Please try again.");
    const ok = new Set((assets ?? []).map((a) => a.id));
    const bad: PaymentMethod[] = data.paymentQrs.filter((q) => !ok.has(q.assetId)).map((q) => q.method);
    if (bad.length) {
      return { ok: false, message: 'A QR picture is not marked "show on the website" in the Media Library (or was archived). Switch that on for the picture, then save again.' };
    }
  }

  const { data: saved, error } = await supabaseAdmin
    .from("shop_settings")
    .update({
      shop_visible: data.shopVisible,
      pickup_enabled: data.pickupEnabled,
      pickup_label: data.pickupLabel,
      ready_in_text: data.readyInText,
      payment_qrs: data.paymentQrs,
      free_delivery_enabled: data.freeDeliveryEnabled,
      free_delivery_min: data.freeDeliveryMin,
      free_delivery_title: data.freeDeliveryTitle,
      free_delivery_note: data.freeDeliveryNote,
      policies: data.policies,
      business: data.business,
      updated_by: ownerId,
    })
    .eq("singleton", true)
    .select("id");
  if (error || !saved?.length) fail("save", error ?? "no settings row", "The settings could not be saved. Please try again.");

  const { data: existing, error: areasError } = await supabaseAdmin.from("shop_delivery_areas").select("id");
  if (areasError) fail("areas", areasError, "The delivery areas could not be saved. Please try again.");
  const known = new Set((existing ?? []).map((a) => a.id));
  const kept = new Set<string>();
  for (const [index, a] of data.areas.entries()) {
    const values = { name: a.name, fee: a.fee, days_text: a.daysText || null, is_active: a.isActive, sort_order: index + 1 };
    if (a.id && known.has(a.id)) {
      kept.add(a.id);
      const { error: e } = await supabaseAdmin.from("shop_delivery_areas").update(values).eq("id", a.id);
      if (e) fail("area-update", e, "The delivery areas could not be saved. Please try again.");
    } else {
      const { error: e } = await supabaseAdmin.from("shop_delivery_areas").insert(values);
      if (e) fail("area-insert", e, "The delivery areas could not be saved. Please try again.");
    }
  }
  const removed = [...known].filter((id) => !kept.has(id));
  if (removed.length) {
    const { error: e } = await supabaseAdmin.from("shop_delivery_areas").delete().in("id", removed);
    if (e) fail("area-delete", e, "The delivery areas could not be saved. Please try again.");
  }
  return { ok: true };
}

// ---------- public policies page ----------

export type ShopPoliciesResult =
  | { status: "hidden" }
  | { status: "open"; staffPreview: boolean; isStaff: boolean; policies: ShopPolicies; business: ShopBusiness };

export async function readShopPolicies(): Promise<ShopPoliciesResult> {
  const access = await shopAccess();
  if (!access.open) return { status: "hidden" };
  const [{ data, error }, isStaff] = await Promise.all([
    supabaseAdmin.from("shop_settings").select("policies, business").maybeSingle(),
    access.staffPreview ? Promise.resolve(true) : viewerIsStaff(),
  ]);
  if (error) fail("policies", error, "The shop is unavailable right now. Please try again.");
  return { status: "open", staffPreview: access.staffPreview, isStaff, policies: parsePolicies(data?.policies), business: parseBusiness(data?.business) };
}
