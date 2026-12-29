// Craft Shop order rules shared by the server and the pages: checkout form,
// totals, status steps, who may open an order, payment proof uploads. Pure:
// no database, no browser APIs.

import { z } from "zod";
import { MAX_CART_LINES, MAX_LINE_QTY, peso, type FreeDelivery } from "./shop-rules";

// ---------- reference ----------

/** SHOP-2026-0001 */
export const SHOP_REFERENCE_PATTERN = /^SHOP-\d{4}-\d{4,8}$/;

export function normalizeReference(raw: string): string {
  return raw.trim().toUpperCase();
}

// ---------- status ----------

export const SHOP_ORDER_STATUSES = ["to_pay", "paid", "ready_for_pickup", "shipped", "completed", "cancelled"] as const;
export type ShopOrderStatus = (typeof SHOP_ORDER_STATUSES)[number];
export type Fulfilment = "pickup" | "delivery";

const STATUS_LABELS: Record<ShopOrderStatus, string> = {
  to_pay: "To pay",
  paid: "Paid",
  ready_for_pickup: "Ready for pickup",
  shipped: "Shipped",
  completed: "Completed",
  cancelled: "Cancelled",
};

export function toOrderStatus(raw: string): ShopOrderStatus {
  return (SHOP_ORDER_STATUSES as readonly string[]).includes(raw) ? (raw as ShopOrderStatus) : "to_pay";
}

export function statusLabel(status: ShopOrderStatus): string {
  return STATUS_LABELS[status];
}

export type OrderStep = { key: string; label: string; state: "done" | "current" | "upcoming" };

/** The four steps an order moves through. A cancelled order has no steps. */
export function orderSteps(status: ShopOrderStatus, fulfilment: Fulfilment): OrderStep[] | null {
  if (status === "cancelled") return null;
  const handover: ShopOrderStatus =
    status === "ready_for_pickup" || status === "shipped" ? status : fulfilment === "pickup" ? "ready_for_pickup" : "shipped";
  const order: ShopOrderStatus[] = ["to_pay", "paid", handover, "completed"];
  const reached = order.indexOf(status);
  return order.map((key, i) => ({
    key,
    label: STATUS_LABELS[key],
    state: status === "completed" || i < reached ? "done" : i === reached ? "current" : "upcoming",
  }));
}

/** Payment details are taken only while the order waits for payment. */
export function canSubmitPayment(status: ShopOrderStatus): boolean {
  return status === "to_pay";
}

// ---------- who may open an order ----------

/** The signed-in customer who placed it, or anyone who knows its email. */
export function canViewOrder(
  order: { userId: string | null; email: string },
  viewer: { userId: string | null; email?: string | undefined },
): boolean {
  if (viewer.userId && order.userId && viewer.userId === order.userId) return true;
  const given = (viewer.email ?? "").trim().toLowerCase();
  return given !== "" && given === order.email.trim().toLowerCase();
}

export const orderAccessSchema = z.object({
  reference: z.string().max(40).transform(normalizeReference).pipe(z.string().regex(SHOP_REFERENCE_PATTERN)),
  email: z.string().trim().toLowerCase().email().max(255).optional(),
});

// ---------- payment QR codes (saved in shop settings) ----------

export const PAYMENT_METHODS = ["gcash", "maya", "qrph", "bank"] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];
export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = { gcash: "GCash", maya: "Maya", qrph: "QR Ph", bank: "Bank" };

export type PaymentQr = { method: PaymentMethod; assetId: string; accountName: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Saved as a list of { method, assetId, accountName }; anything else is ignored. */
export function parsePaymentQrs(raw: unknown): PaymentQr[] {
  if (!Array.isArray(raw)) return [];
  const out: PaymentQr[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const r = item as Record<string, unknown>;
    const method = r["method"];
    const assetId = r["assetId"];
    if (typeof method !== "string" || !(PAYMENT_METHODS as readonly string[]).includes(method)) continue;
    if (typeof assetId !== "string" || !UUID.test(assetId)) continue;
    if (out.some((q) => q.method === method)) continue;
    const accountName = typeof r["accountName"] === "string" ? r["accountName"].trim().slice(0, 120) : "";
    out.push({ method: method as PaymentMethod, assetId, accountName });
  }
  return out;
}

// ---------- checkout ----------

export type DeliveryArea = { id: string; name: string; fee: number; daysText: string | null };

export type CheckoutOptions = {
  pickupEnabled: boolean;
  pickupLabel: string;
  areas: DeliveryArea[];
  qrs: PaymentQr[];
  /** Null unless free delivery is offered right now. */
  freeDelivery: FreeDelivery | null;
};

/** Orders can be placed only when there is a QR to pay with and a way to receive the order. */
export function checkoutReady(options: CheckoutOptions): boolean {
  return options.qrs.length > 0 && (options.pickupEnabled || options.areas.length > 0);
}

const centavos = (n: number) => Math.round(n * 100);

export function orderTotals(subtotal: number, deliveryFee: number): { subtotal: number; deliveryFee: number; total: number } {
  const fee = Math.max(0, centavos(deliveryFee));
  return { subtotal: centavos(subtotal) / 100, deliveryFee: fee / 100, total: (centavos(subtotal) + fee) / 100 };
}

/** "₱120", or "Free" when there is nothing to pay for it. */
export function feeLabel(fee: number): string {
  return centavos(fee) > 0 ? peso(fee) : "Free";
}

/** 09171234567 from "0917 123 4567", "+63 917 123 4567" or "639171234567"; null when it is not a PH mobile. */
export function normalizeMobile(raw: string): string | null {
  const digits = raw.replace(/[\s().-]/g, "");
  const match = /^(?:\+?63|0)(9\d{9})$/.exec(digits);
  return match ? `0${match[1]}` : null;
}

const line = (min: number, max: number, message: string) => z.string().trim().min(min, message).max(max, `Keep this under ${max} characters.`);

export const addressSchema = z.object({
  street: line(3, 160, "Enter your house number and street."),
  barangay: line(2, 80, "Enter your barangay."),
  city: line(2, 80, "Enter your city or municipality."),
  province: line(2, 80, "Enter your province."),
  zip: z.string().trim().regex(/^\d{4}$/, "Enter a 4-digit ZIP code."),
});
export type OrderAddress = z.infer<typeof addressSchema>;

export const checkoutSchema = z
  .object({
    customer_name: line(2, 100, "Enter your name."),
    mobile: z
      .string()
      .max(30, "Enter a mobile number like 0917 123 4567.")
      .transform((v, ctx) => {
        const mobile = normalizeMobile(v);
        if (!mobile) {
          ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Enter a mobile number like 0917 123 4567." });
          return z.NEVER;
        }
        return mobile;
      }),
    email: z.string().trim().toLowerCase().max(255, "Enter a valid email address.").email("Enter a valid email address."),
    fulfilment: z.enum(["pickup", "delivery"]),
    delivery_area_id: z.string().uuid().optional(),
    address: addressSchema.optional(),
    consent: z.boolean().refine((v) => v === true, "Please tick the box so we can use your details for this order."),
    /** Honeypot: people never fill this in. */
    website: z.string().max(200).optional().default(""),
    items: z
      .array(z.object({ variantId: z.string().uuid(), quantity: z.number().int().min(1).max(MAX_LINE_QTY) }))
      .min(1, "Your cart is empty.")
      .max(MAX_CART_LINES),
  })
  .superRefine((v, ctx) => {
    if (v.fulfilment !== "delivery") return;
    if (!v.delivery_area_id) ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["delivery_area_id"], message: "Choose a delivery area." });
    if (!v.address) ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["address"], message: "Enter your delivery address." });
  });

export type CheckoutInput = z.input<typeof checkoutSchema>;
export type CheckoutData = z.output<typeof checkoutSchema>;

/** First message per field, keyed like "email" or "address.zip". */
export function checkoutFieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".");
    if (!(key in out)) out[key] = issue.message;
  }
  return out;
}

export function isHoneypotFilled(data: { website?: string | undefined }): boolean {
  return !!data.website && data.website.trim().length > 0;
}

export type PlaceOrderResult =
  | { status: "placed"; reference: string }
  | { status: "hidden" }
  | { status: "not_ready" }
  | { status: "sold_out"; variantId: string | null }
  | { status: "item_unavailable"; variantId: string | null }
  | { status: "area_unavailable" }
  | { status: "pickup_unavailable" }
  | { status: "failed" };

/** Turn what the database said when it refused an order into a reason. */
export function placeOrderFailure(dbMessage: string): Exclude<PlaceOrderResult, { status: "placed" }> {
  const id = (prefix: string) => {
    const match = new RegExp(`${prefix}:([0-9a-f-]{36})`, "i").exec(dbMessage);
    return match?.[1] ?? null;
  };
  if (dbMessage.includes("insufficient_stock")) return { status: "sold_out", variantId: id("insufficient_stock") };
  if (dbMessage.includes("item_unavailable")) return { status: "item_unavailable", variantId: id("item_unavailable") };
  if (dbMessage.includes("delivery_area_unavailable")) return { status: "area_unavailable" };
  if (dbMessage.includes("pickup_unavailable")) return { status: "pickup_unavailable" };
  return { status: "failed" };
}

/** What the buyer is told. Their cart and details are always kept. */
export function placeOrderMessage(result: Exclude<PlaceOrderResult, { status: "placed" }>, itemName?: string): string {
  const item = itemName ? `"${itemName}"` : "One of your items";
  switch (result.status) {
    case "sold_out":
      return `${item} just sold out or has fewer left than you asked for. Your cart is still here, so please check it and try again.`;
    case "item_unavailable":
      return `${item} is no longer available. Your cart is still here, so please remove it and try again.`;
    case "area_unavailable":
      return "We can't deliver to that area right now. Please choose another area or pickup.";
    case "pickup_unavailable":
      return "Pickup isn't available right now. Please choose delivery.";
    case "not_ready":
    case "hidden":
      return "Checkout is being set up. Your cart is still here, so please try again later.";
    case "failed":
      return "We couldn't place your order just now. Your cart is still here, so please try again.";
  }
}

// ---------- payment details and screenshot ----------

export const SHOP_PROOF_BUCKET = "shop-payment-proofs";
export const MAX_PROOF_BYTES = 8 * 1024 * 1024;
const PROOF_EXT: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
export const PROOF_ACCEPT = Object.keys(PROOF_EXT).join(",");

export type ProofCheck = { ok: true; ext: string; contentType: string } | { ok: false; message: string };

export function checkProofUpload(file: { size: number; type: string }): ProofCheck {
  const type = (file.type ?? "").trim().toLowerCase();
  const ext = PROOF_EXT[type];
  if (!ext) return { ok: false, message: "Use a JPG, PNG or WEBP screenshot." };
  if (!Number.isFinite(file.size) || file.size <= 0) return { ok: false, message: "That file is empty." };
  if (file.size > MAX_PROOF_BYTES) return { ok: false, message: "That screenshot is larger than 8 MB." };
  return { ok: true, ext, contentType: type };
}

/** The server picks where a screenshot lands: <order id>/<random id>.<ext>. */
export function proofPath(orderId: string, fileId: string, ext: string): string {
  return `${orderId}/${fileId}.${ext}`;
}

export function isProofPathForOrder(path: string, orderId: string): boolean {
  if (!UUID.test(orderId) || !path.startsWith(`${orderId}/`)) return false;
  const name = path.slice(orderId.length + 1);
  const dot = name.lastIndexOf(".");
  return dot > 0 && UUID.test(name.slice(0, dot)) && Object.values(PROOF_EXT).includes(name.slice(dot + 1));
}

export const proofUploadSchema = orderAccessSchema.and(
  z.object({ size: z.number().int().positive().max(MAX_PROOF_BYTES), type: z.string().max(100) }),
);

const paymentReference = z
  .string()
  .trim()
  .min(4, "Enter the reference number from your payment app.")
  .max(60, "That reference number is too long.")
  .regex(/^[A-Za-z0-9][A-Za-z0-9 -]*$/, "Use only letters, numbers, spaces and dashes.");

export const paymentDetailsSchema = z.object({
  paymentReference,
  method: z.enum(PAYMENT_METHODS).optional(),
  proofPath: z.string().max(200).optional(),
});

export const submitPaymentSchema = orderAccessSchema.and(paymentDetailsSchema);

export type PaymentSubmitResult =
  | { status: "saved" }
  | { status: "hidden" }
  | { status: "not_found" }
  | { status: "closed" }
  | { status: "invalid"; message: string };

export type ProofUploadResult =
  | { status: "ok"; path: string; token: string; contentType: string }
  | { status: "hidden" }
  | { status: "not_found" }
  | { status: "closed" }
  | { status: "invalid"; message: string };

// ---------- what the pages receive ----------

export type ShopOrderItemView = { name: string; variant: string | null; unitPrice: number; quantity: number; lineTotal: number };

export type ShopOrderView = {
  reference: string;
  status: ShopOrderStatus;
  placedAt: string;
  customerName: string;
  email: string;
  mobile: string;
  fulfilment: Fulfilment;
  pickupLabel: string;
  areaName: string | null;
  address: OrderAddress | null;
  items: ShopOrderItemView[];
  subtotal: number;
  deliveryFee: number;
  total: number;
  paymentSubmittedAt: string | null;
  paymentReference: string | null;
  hasProof: boolean;
  courier: string | null;
  trackingNumber: string | null;
  history: Array<{ status: ShopOrderStatus; at: string }>;
  /** Only while the order waits for payment. */
  qrs: PaymentQr[];
};

export type ShopOrderResult =
  | { status: "hidden" }
  | { status: "not_found" }
  | { status: "found"; staffPreview: boolean; order: ShopOrderView };

export type ShopCheckoutResult =
  | { status: "hidden" }
  | {
      status: "open";
      staffPreview: boolean;
      ready: boolean;
      options: CheckoutOptions;
      prefill: { name: string; email: string } | null;
    };

export type MyShopOrder = {
  reference: string;
  status: ShopOrderStatus;
  placedAt: string;
  total: number;
  itemCount: number;
  fulfilment: Fulfilment;
};

/** Address saved with an order; anything unexpected is dropped. */
export function parseOrderAddress(raw: unknown): OrderAddress | null {
  const parsed = addressSchema.safeParse(raw);
  return parsed.success ? parsed.data : null;
}

/** "21 Dec 2026, 5:17 pm" in Manila time. */
export function formatOrderTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", hour12: true, timeZone: "Asia/Manila" }).format(date);
}
