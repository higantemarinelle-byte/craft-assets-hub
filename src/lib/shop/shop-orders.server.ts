// Server-only: Craft Shop checkout, orders and payment details. The shop
// tables have RLS on with no policies, so everything goes through the admin
// client here, and every entry point first asks shopAccess() whether the
// caller may use the shop (visible, or signed-in staff).

import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { getOptionalUserId } from "@/lib/optional-auth.server";
import { sendTemplateEmail } from "../email-templates/send-email";
import { shopAccess } from "./shop.server";
import { freeDeliveryFrom } from "./shop-rules";
import { SHOP_OWNER_EMAIL, shopOrderConfirmationData, shopOrderOwnerAlertData } from "./shop.email";
import {
  SHOP_PROOF_BUCKET,
  canSubmitPayment,
  canViewOrder,
  checkProofUpload,
  checkoutReady,
  isHoneypotFilled,
  isProofPathForOrder,
  parseOrderAddress,
  parsePaymentQrs,
  placeOrderFailure,
  proofPath,
  toOrderStatus,
  type CheckoutData,
  type CheckoutOptions,
  type MyShopOrder,
  type PaymentMethod,
  type PaymentQr,
  type PaymentSubmitResult,
  type PlaceOrderResult,
  type ProofUploadResult,
  type ShopCheckoutResult,
  type ShopOrderResult,
  type ShopOrderView,
} from "./shop-order-rules";

function fail(context: string, error: unknown): never {
  console.error(`[shop-orders.${context}]`, error);
  throw new Error("The shop is unavailable right now. Please try again.");
}

// ---------- checkout options ----------

/** QR codes whose photo is still in the library and marked "show on the website". */
export async function publicQrs(raw: unknown): Promise<PaymentQr[]> {
  const qrs = parsePaymentQrs(raw);
  if (!qrs.length) return [];
  const { data, error } = await supabaseAdmin
    .from("craft_assets")
    .select("id")
    .in("id", qrs.map((q) => q.assetId))
    .eq("status", "active")
    .eq("is_public", true);
  if (error) fail("qrs", error);
  const ok = new Set((data ?? []).map((r) => r.id));
  return qrs.filter((q) => ok.has(q.assetId));
}

async function readCheckoutOptions(): Promise<CheckoutOptions> {
  const [settings, areas] = await Promise.all([
    supabaseAdmin.from("shop_settings").select("pickup_enabled, pickup_label, payment_qrs, free_delivery_enabled, free_delivery_min, free_delivery_title, free_delivery_note").maybeSingle(),
    supabaseAdmin
      .from("shop_delivery_areas")
      .select("id, name, fee, days_text")
      .eq("is_active", true)
      .order("sort_order", { ascending: true })
      .order("name"),
  ]);
  if (settings.error) fail("settings", settings.error);
  if (areas.error) fail("areas", areas.error);
  return {
    pickupEnabled: settings.data?.pickup_enabled === true,
    pickupLabel: settings.data?.pickup_label || "Pick up in Angeles",
    qrs: await publicQrs(settings.data?.payment_qrs),
    areas: (areas.data ?? []).map((a) => ({ id: a.id, name: a.name, fee: Number(a.fee), daysText: a.days_text })),
    freeDelivery: freeDeliveryFrom(settings.data, (areas.data ?? []).length > 0),
  };
}

export async function readShopCheckout(): Promise<ShopCheckoutResult> {
  const access = await shopAccess();
  if (!access.open) return { status: "hidden" };
  const [options, userId] = await Promise.all([readCheckoutOptions(), getOptionalUserId()]);

  let prefill: { name: string; email: string } | null = null;
  if (userId) {
    const { data } = await supabaseAdmin.from("profiles").select("full_name, email").eq("id", userId).maybeSingle();
    prefill = { name: data?.full_name ?? "", email: data?.email ?? "" };
  }
  return { status: "open", staffPreview: access.staffPreview, ready: checkoutReady(options), options, prefill };
}

// ---------- reading an order ----------

const ORDER_COLUMNS =
  "id, reference, user_id, status, customer_name, email, mobile, fulfilment, delivery_area_name, address, subtotal, " +
  "delivery_fee, total, payment_reference, payment_proof_path, payment_submitted_at, courier, tracking_number, created_at";

export type OrderRow = {
  id: string;
  reference: string | null;
  user_id: string | null;
  status: string;
  customer_name: string;
  email: string;
  mobile: string;
  fulfilment: string;
  delivery_area_name: string | null;
  address: unknown;
  subtotal: number | string;
  delivery_fee: number | string;
  total: number | string;
  payment_reference: string | null;
  payment_proof_path: string | null;
  payment_submitted_at: string | null;
  courier: string | null;
  tracking_number: string | null;
  created_at: string;
};

export async function orderById(id: string): Promise<OrderRow | null> {
  const { data, error } = await supabaseAdmin.from("shop_orders").select(ORDER_COLUMNS).eq("id", id).maybeSingle();
  if (error) fail("order", error);
  return (data as OrderRow | null) ?? null;
}

/** The order, only when the caller placed it or knows its email. A wrong
 *  pair and a missing order give the same answer. */
async function authorisedOrder(reference: string, email: string | undefined): Promise<OrderRow | null> {
  const { data, error } = await supabaseAdmin.from("shop_orders").select(ORDER_COLUMNS).eq("reference", reference).maybeSingle();
  if (error) fail("order", error);
  const row = (data as OrderRow | null) ?? null;
  if (!row) return null;
  const userId = await getOptionalUserId();
  return canViewOrder({ userId: row.user_id, email: row.email }, { userId, email }) ? row : null;
}

export async function toOrderView(row: OrderRow): Promise<ShopOrderView> {
  const status = toOrderStatus(row.status);
  const [items, events, settings] = await Promise.all([
    supabaseAdmin
      .from("shop_order_items")
      .select("product_name, variant_label, unit_price, quantity, line_total, created_at")
      .eq("order_id", row.id)
      .order("created_at", { ascending: true }),
    supabaseAdmin.from("shop_order_events").select("status, created_at").eq("order_id", row.id).order("created_at", { ascending: true }),
    supabaseAdmin.from("shop_settings").select("pickup_label, payment_qrs").maybeSingle(),
  ]);
  if (items.error) fail("items", items.error);
  if (events.error) fail("events", events.error);
  if (settings.error) fail("settings", settings.error);

  // One line per status change; repeats (such as payment details sent again) are folded.
  const history: ShopOrderView["history"] = [];
  for (const e of events.data ?? []) {
    const s = toOrderStatus(e.status);
    if (history[history.length - 1]?.status !== s) history.push({ status: s, at: e.created_at });
  }

  return {
    reference: row.reference ?? "",
    status,
    placedAt: row.created_at,
    customerName: row.customer_name,
    email: row.email,
    mobile: row.mobile,
    fulfilment: row.fulfilment === "delivery" ? "delivery" : "pickup",
    pickupLabel: settings.data?.pickup_label || "Pick up in Angeles",
    areaName: row.delivery_area_name,
    address: parseOrderAddress(row.address),
    items: (items.data ?? []).map((i) => ({
      name: i.product_name,
      variant: i.variant_label,
      unitPrice: Number(i.unit_price),
      quantity: i.quantity,
      lineTotal: Number(i.line_total),
    })),
    subtotal: Number(row.subtotal),
    deliveryFee: Number(row.delivery_fee),
    total: Number(row.total),
    paymentSubmittedAt: row.payment_submitted_at,
    paymentReference: row.payment_reference,
    hasProof: !!row.payment_proof_path,
    courier: row.courier,
    trackingNumber: row.tracking_number,
    history,
    qrs: canSubmitPayment(status) ? await publicQrs(settings.data?.payment_qrs) : [],
  };
}

export async function readShopOrder(reference: string, email: string | undefined): Promise<ShopOrderResult> {
  const access = await shopAccess();
  if (!access.open) return { status: "hidden" };
  const row = await authorisedOrder(reference, email);
  if (!row) return { status: "not_found" };
  return { status: "found", staffPreview: access.staffPreview, order: await toOrderView(row) };
}

export async function readMyShopOrders(): Promise<MyShopOrder[]> {
  const userId = await getOptionalUserId();
  if (!userId) return [];
  const access = await shopAccess();
  if (!access.open) return [];
  const { data, error } = await supabaseAdmin
    .from("shop_orders")
    .select("reference, status, total, created_at, fulfilment, shop_order_items(quantity)")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(100);
  if (error) fail("my-orders", error);
  return (data ?? []).flatMap((o) =>
    o.reference
      ? [
          {
            reference: o.reference,
            status: toOrderStatus(o.status),
            placedAt: o.created_at,
            total: Number(o.total),
            itemCount: (o.shop_order_items ?? []).reduce((n, i) => n + i.quantity, 0),
            fulfilment: o.fulfilment === "delivery" ? ("delivery" as const) : ("pickup" as const),
          },
        ]
      : [],
  );
}

// ---------- placing an order ----------

/**
 * Emails for a newly placed order: a confirmation to the customer and an
 * alert to the owner. Each send fails on its own and neither ever throws: a
 * failed email must not lose the order.
 */
export async function sendShopOrderEmails(orderId: string, order: ShopOrderView): Promise<void> {
  const confirmation = async () => {
    try {
      await sendTemplateEmail("shop-order-confirmation", order.email, {
        templateData: shopOrderConfirmationData(order),
        idempotencyKey: `shop-order-confirm-${orderId}`,
        replyTo: SHOP_OWNER_EMAIL,
      });
    } catch (e) {
      console.error("[shop-orders] confirmation email failed", orderId, e);
    }
  };
  const ownerAlert = async () => {
    try {
      await sendTemplateEmail("shop-order-owner-alert", SHOP_OWNER_EMAIL, {
        templateData: shopOrderOwnerAlertData(order, orderId),
        idempotencyKey: `shop-order-owner-${orderId}`,
        replyTo: order.email,
      });
    } catch (e) {
      console.error("[shop-orders] owner alert email failed", orderId, e);
    }
  };
  await Promise.all([confirmation(), ownerAlert()]);
}

export async function placeOrder(data: CheckoutData): Promise<PlaceOrderResult> {
  const access = await shopAccess();
  if (!access.open) return { status: "hidden" };
  if (isHoneypotFilled(data)) return { status: "failed" };
  if (!checkoutReady(await readCheckoutOptions())) return { status: "not_ready" };

  // The signed-in customer comes from their session, never from the form.
  const userId = await getOptionalUserId();
  const delivery = data.fulfilment === "delivery";
  const { data: placed, error } = await supabaseAdmin.rpc("shop_place_order", {
    p_order: {
      user_id: userId ?? "",
      customer_name: data.customer_name,
      email: data.email,
      mobile: data.mobile,
      fulfilment: data.fulfilment,
      ...(delivery ? { delivery_area_id: data.delivery_area_id ?? "", address: data.address ?? null } : {}),
    },
    // Variant and quantity only: prices, the fee, totals and stock come from the database.
    p_items: data.items.map((i) => ({ variant_id: i.variantId, quantity: i.quantity })),
  });
  if (error) {
    const failure = placeOrderFailure(error.message ?? "");
    if (failure.status === "failed") console.error("[shop-orders.place]", error);
    return failure;
  }

  const result = (placed ?? {}) as Record<string, unknown>;
  const id = typeof result["id"] === "string" ? result["id"] : "";
  const reference = typeof result["reference"] === "string" ? result["reference"] : "";
  if (!id || !reference) {
    console.error("[shop-orders.place] unexpected result");
    return { status: "failed" };
  }

  try {
    const row = await orderById(id);
    if (row) await sendShopOrderEmails(id, await toOrderView(row));
  } catch (e) {
    console.error("[shop-orders] emails skipped", id, e);
  }
  return { status: "placed", reference };
}

// ---------- payment details ----------

export async function createProofUpload(input: {
  reference: string;
  email?: string | undefined;
  size: number;
  type: string;
}): Promise<ProofUploadResult> {
  const access = await shopAccess();
  if (!access.open) return { status: "hidden" };
  const check = checkProofUpload(input);
  if (!check.ok) return { status: "invalid", message: check.message };
  const row = await authorisedOrder(input.reference, input.email);
  if (!row) return { status: "not_found" };
  if (!canSubmitPayment(toOrderStatus(row.status))) return { status: "closed" };

  const path = proofPath(row.id, crypto.randomUUID(), check.ext);
  const { data, error } = await supabaseAdmin.storage.from(SHOP_PROOF_BUCKET).createSignedUploadUrl(path);
  if (error || !data) fail("proof-upload", error?.message);
  return { status: "ok", path, token: data.token, contentType: check.contentType };
}

export async function submitPayment(input: {
  reference: string;
  email?: string | undefined;
  paymentReference: string;
  method?: PaymentMethod | undefined;
  proofPath?: string | undefined;
}): Promise<PaymentSubmitResult> {
  const access = await shopAccess();
  if (!access.open) return { status: "hidden" };
  const row = await authorisedOrder(input.reference, input.email);
  if (!row) return { status: "not_found" };
  if (!canSubmitPayment(toOrderStatus(row.status))) return { status: "closed" };

  const bucket = supabaseAdmin.storage.from(SHOP_PROOF_BUCKET);
  if (input.proofPath !== undefined) {
    // Only a file this order's own upload link put there.
    if (!isProofPathForOrder(input.proofPath, row.id)) return { status: "invalid", message: "That screenshot didn't upload. Please choose it again." };
    const name = input.proofPath.slice(row.id.length + 1);
    const { data: files, error } = await bucket.list(row.id, { search: name });
    if (error) fail("proof-check", error.message);
    if (!(files ?? []).some((f) => f.name === name)) {
      return { status: "invalid", message: "That screenshot didn't upload. Please choose it again." };
    }
  }

  const { data: updated, error } = await supabaseAdmin
    .from("shop_orders")
    .update({
      payment_reference: input.paymentReference,
      payment_submitted_at: new Date().toISOString(),
      ...(input.method ? { payment_method: input.method } : {}),
      ...(input.proofPath !== undefined ? { payment_proof_path: input.proofPath } : {}),
    })
    .eq("id", row.id)
    .eq("status", "to_pay")
    .select("id");
  if (error) fail("payment", error);
  if (!updated?.length) return { status: "closed" };

  if (input.proofPath !== undefined && row.payment_proof_path && row.payment_proof_path !== input.proofPath) {
    const { error: removeError } = await bucket.remove([row.payment_proof_path]);
    if (removeError) console.error("[shop-orders.payment] old screenshot not removed", row.id);
  }
  const { error: eventError } = await supabaseAdmin
    .from("shop_order_events")
    .insert({ order_id: row.id, status: "to_pay", note: "Payment details sent by the customer" });
  if (eventError) console.error("[shop-orders.payment] history not written", row.id);
  return { status: "saved" };
}
