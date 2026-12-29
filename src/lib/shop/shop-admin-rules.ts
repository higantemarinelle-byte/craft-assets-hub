// Craft Shop admin rules: which status an order may move to, what the owner
// may save in shop settings, and the policies page content. Pure: no
// database, no browser APIs.

import { z } from "zod";
import { PAYMENT_METHODS, PAYMENT_METHOD_LABELS, type Fulfilment, type PaymentMethod, type ShopOrderStatus } from "./shop-order-rules";

// ---------- status moves ----------

/** The only moves staff may make. Nothing follows Completed or Cancelled. */
export function allowedNextStatuses(status: ShopOrderStatus, fulfilment: Fulfilment): ShopOrderStatus[] {
  switch (status) {
    case "to_pay":
      return ["paid", "cancelled"];
    case "paid":
      return [fulfilment === "pickup" ? "ready_for_pickup" : "shipped", "cancelled"];
    case "ready_for_pickup":
      return ["completed", "cancelled"];
    case "shipped":
      return ["completed"];
    default:
      return [];
  }
}

export function canMoveOrder(from: ShopOrderStatus, to: ShopOrderStatus, fulfilment: Fulfilment): boolean {
  return allowedNextStatuses(from, fulfilment).includes(to);
}

/** Statuses the customer can be emailed about; the toggle starts on for these. */
export const STATUS_EMAIL_STATUSES = ["paid", "ready_for_pickup", "shipped"] as const;
export type StatusEmailStatus = (typeof STATUS_EMAIL_STATUSES)[number];

export function isStatusEmailStatus(status: string): status is StatusEmailStatus {
  return (STATUS_EMAIL_STATUSES as readonly string[]).includes(status);
}

export const ACTION_LABELS: Record<ShopOrderStatus, string> = {
  to_pay: "To pay",
  paid: "Mark paid",
  ready_for_pickup: "Ready for pickup",
  shipped: "Mark shipped",
  completed: "Mark completed",
  cancelled: "Cancel order",
};

const shortText = (max: number) => z.string().trim().max(max, `Keep this under ${max} characters.`);

export const statusChangeSchema = z
  .object({
    id: z.string().uuid(),
    to: z.enum(["paid", "ready_for_pickup", "shipped", "completed", "cancelled"]),
    note: shortText(500).optional().default(""),
    emailCustomer: z.boolean().optional().default(false),
    courier: shortText(80).optional().default(""),
    trackingNumber: shortText(80).optional().default(""),
  })
  .superRefine((v, ctx) => {
    if (v.to !== "shipped") return;
    if (!v.courier) ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["courier"], message: "Enter the courier." });
    if (!v.trackingNumber) ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["trackingNumber"], message: "Enter the tracking number." });
  });
export type StatusChange = z.output<typeof statusChangeSchema>;

export const internalNotesSchema = z.object({ id: z.string().uuid(), notes: shortText(4000) });

// ---------- policies and business details ----------

export const POLICY_SECTIONS = [
  { key: "delivery", title: "Delivery and pickup" },
  { key: "exchanges", title: "Exchanges" },
  { key: "refunds", title: "Refunds" },
] as const;
export type ShopPolicies = Record<(typeof POLICY_SECTIONS)[number]["key"], string>;

export const BUSINESS_FIELDS = [
  { key: "name", label: "Registered business name" },
  { key: "address", label: "Business address" },
  { key: "mobile", label: "Mobile" },
  { key: "dti", label: "DTI number" },
  { key: "tin", label: "BIR TIN" },
] as const;
export type ShopBusiness = Record<(typeof BUSINESS_FIELDS)[number]["key"], string>;

const pickText = <K extends string>(raw: unknown, keys: readonly K[], max: number): Record<K, string> => {
  const r = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const out = {} as Record<K, string>;
  for (const k of keys) out[k] = typeof r[k] === "string" ? (r[k] as string).trim().slice(0, max) : "";
  return out;
};

export const parsePolicies = (raw: unknown): ShopPolicies => pickText(raw, POLICY_SECTIONS.map((s) => s.key), 4000);
export const parseBusiness = (raw: unknown): ShopBusiness => pickText(raw, BUSINESS_FIELDS.map((f) => f.key), 200);

/** True once the owner has written at least one policy. */
export const hasPolicies = (policies: ShopPolicies): boolean => POLICY_SECTIONS.some((s) => policies[s.key].trim() !== "");

/** Business details for the policies page: the public sees filled fields
 *  only; staff also see which ones are still to add. */
export function businessRows(business: ShopBusiness, isStaff: boolean): Array<{ label: string; value: string; toAdd: boolean }> {
  const rows: Array<{ label: string; value: string; toAdd: boolean }> = [];
  for (const f of BUSINESS_FIELDS) {
    const value = business[f.key];
    if (value) rows.push({ label: f.label, value, toAdd: false });
    else if (isStaff) rows.push({ label: f.label, value: "", toAdd: true });
  }
  return rows;
}

// ---------- shop settings ----------

const money = z
  .number({ invalid_type_error: "Enter a fee." })
  .min(0, "A fee can't be below 0.")
  .max(100000, "That fee is too high.")
  .refine((n) => Math.abs(n * 100 - Math.round(n * 100)) < 1e-6, "Use at most 2 decimal places.");

export const deliveryAreaSchema = z
  .object({
    id: z.string().uuid().optional(),
    name: z.string().trim().min(1, "Enter the area name.").max(80),
    fee: money,
    daysText: shortText(80).optional().default(""),
    isActive: z.boolean(),
  })
  .superRefine((a, ctx) => {
    // An area is offered to buyers only once its fee is set.
    if (a.isActive && !(a.fee > 0)) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["isActive"], message: "Enter a fee above 0 before switching this area on." });
    }
  });

const paymentQrSchema = z.object({
  method: z.enum(PAYMENT_METHODS),
  assetId: z.string().uuid("Choose a picture for this QR code."),
  accountName: z.string().trim().min(1, "Enter the account name.").max(120),
});

const minimumOrder = z
  .number({ invalid_type_error: "Enter the minimum order as a number." })
  .positive("The minimum order must be above 0.")
  .max(1000000, "That minimum is too high.")
  .refine((n) => Math.abs(n * 100 - Math.round(n * 100)) < 1e-6, "Use at most 2 decimal places.");

export const FREE_DELIVERY_TITLE_MAX = 80;
export const FREE_DELIVERY_NOTE_MAX = 120;

export const shopSettingsSchema = z.object({
  shopVisible: z.boolean(),
  pickupEnabled: z.boolean(),
  pickupLabel: z.string().trim().min(1, "Enter the pickup label.").max(80),
  readyInText: shortText(200),
  paymentQrs: z
    .array(paymentQrSchema)
    .max(PAYMENT_METHODS.length)
    .superRefine((qrs, ctx) => {
      const seen = new Set<PaymentMethod>();
      qrs.forEach((q, i) => {
        if (seen.has(q.method)) {
          ctx.addIssue({ code: z.ZodIssueCode.custom, path: [i, "method"], message: `There is already a ${PAYMENT_METHOD_LABELS[q.method]} QR code.` });
        }
        seen.add(q.method);
      });
    }),
  areas: z.array(deliveryAreaSchema).max(30),
  freeDeliveryEnabled: z.boolean(),
  freeDeliveryMin: minimumOrder.nullable(),
  freeDeliveryTitle: shortText(FREE_DELIVERY_TITLE_MAX),
  freeDeliveryNote: shortText(FREE_DELIVERY_NOTE_MAX),
  policies: z.object({ delivery: shortText(4000), exchanges: shortText(4000), refunds: shortText(4000) }),
  business: z.object({ name: shortText(200), address: shortText(200), mobile: shortText(200), dti: shortText(200), tin: shortText(200) }),
}).superRefine((s, ctx) => {
  // Free delivery can be offered only once its minimum order is set.
  if (s.freeDeliveryEnabled && s.freeDeliveryMin === null) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["freeDeliveryMin"], message: "Enter a minimum order above 0 to offer free delivery." });
  }
});
export type ShopSettingsInput = z.input<typeof shopSettingsSchema>;
export type ShopSettingsData = z.output<typeof shopSettingsSchema>;

/** First message per field, keyed like "areas.0.isActive". */
export function settingsFieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".");
    if (!(key in out)) out[key] = issue.message;
  }
  return out;
}

/** What would stop a buyer if the shop were visible right now. */
export function visibilityWarnings(s: { qrCount: number; pickupEnabled: boolean; activeAreas: number; liveProducts: number }): string[] {
  const out: string[] = [];
  if (s.qrCount < 1) out.push("There is no payment QR code, so checkout will say it is being set up.");
  if (!s.pickupEnabled && s.activeAreas < 1) out.push("Pickup is off and no delivery area is on, so nobody can receive an order.");
  if (s.liveProducts < 1) out.push("There is no live product, so the shop will be empty.");
  return out;
}

// ---------- what the admin pages receive ----------

export type AdminShopOrderRow = {
  id: string;
  reference: string;
  status: ShopOrderStatus;
  customerName: string;
  total: number;
  paymentSent: boolean;
  fulfilment: Fulfilment;
  placedAt: string;
};

export type AdminShopSettings = ShopSettingsData & { liveProducts: number; hiddenQrMethods: PaymentMethod[] };

export function filterOrdersByStatus(rows: ReadonlyArray<AdminShopOrderRow>, status: ShopOrderStatus): AdminShopOrderRow[] {
  return rows.filter((r) => r.status === status);
}
