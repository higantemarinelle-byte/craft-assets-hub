// TEMPORARY local harness with in-memory SAMPLE data. Deleted before saving.
import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { ShopCheckoutForm } from "@/components/site/pages/ShopCheckout";
import { OrderEmailForm, PaymentForm, ShopOrderView } from "@/components/site/pages/ShopOrder";
import { ShopTrackForm } from "@/components/site/pages/ShopTrack";
import type { CheckoutOptions, ShopOrderView as Order } from "@/lib/shop/shop-order-rules";
import type { ShopCartLine } from "@/lib/shop/shop-rules";

export const Route = createFileRoute("/shop-harness")({
  validateSearch: (s: Record<string, unknown>): { view?: string } => (typeof s["view"] === "string" ? { view: s["view"] } : {}),
  component: Harness,
});

const A1 = "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeee1";
const A2 = "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeee2";
const Q = "0f0f0f0f-1111-4222-8333-444444444444";
const options: CheckoutOptions = {
  pickupEnabled: true,
  pickupLabel: "Pick up in Angeles",
  areas: [
    { id: A1, name: "SAMPLE Pampanga", fee: 120, daysText: "SAMPLE 2 to 3 days" },
    { id: A2, name: "SAMPLE Metro Manila and rest of Luzon", fee: 0, daysText: null },
  ],
  qrs: [{ method: "gcash", assetId: Q, accountName: "SAMPLE NAME" }, { method: "maya", assetId: Q, accountName: "SAMPLE NAME" }],
};
const line = (id: string, over: Partial<ShopCartLine> = {}): ShopCartLine => ({
  variantId: id, productId: id, slug: "sample", name: "SAMPLE T-shirt with A3 front print", variantLabel: "2XL", unitPrice: 700,
  image: null, quantity: 2, state: "ok", maxQty: 5, priceChanged: false, ...over,
});
const U = (n: number) => `1111111${n}-2222-4333-8444-555555555555`;
const lines = [line(U(1)), line(U(2), { name: "SAMPLE Tote", variantLabel: "One size", unitPrice: 249.5, quantity: 1, state: "reduced", maxQty: 1 }), line(U(3), { name: "SAMPLE Gone", state: "unavailable" })];
const order: Order = {
  reference: "SHOP-2026-0001", status: "to_pay", placedAt: "2026-12-21T09:17:00Z", customerName: "SAMPLE Ana Reyes", email: "sample@example.com",
  mobile: "09171234567", fulfilment: "delivery", pickupLabel: "Pick up in Angeles", areaName: "SAMPLE Pampanga",
  address: { street: "12 Sample St", barangay: "Balibago", city: "Angeles", province: "Pampanga", zip: "2009" },
  items: [{ name: "SAMPLE T-shirt with A3 front print", variant: "2XL", unitPrice: 700, quantity: 2, lineTotal: 1400 }],
  subtotal: 1400, deliveryFee: 120, total: 1520, paymentSubmittedAt: null, paymentReference: null, hasProof: false, courier: null, trackingNumber: null,
  history: [{ status: "to_pay", at: "2026-12-21T09:17:00Z" }], qrs: options.qrs,
};

function Harness() {
  const { view } = Route.useSearch();
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState<string>("");
  if (view === "track") return <ShopTrackForm staffPreview={false} busy={false} error={error} onLookup={() => setError("We couldn't find an order with that reference and email. Please check both and try again.")} />;
  if (view === "email") return <OrderEmailForm reference="SHOP-2026-0001" tried onEmail={() => {}} />;
  if (view === "shipped") return <ShopOrderView staffPreview={false} order={{ ...order, status: "shipped", qrs: [], courier: "SAMPLE Courier", trackingNumber: "SAMPLE123", history: [...order.history, { status: "paid", at: "2026-12-22T01:00:00Z" }, { status: "shipped", at: "2026-12-23T01:00:00Z" }] }} />;
  if (view === "cancelled") return <ShopOrderView staffPreview={false} order={{ ...order, status: "cancelled", qrs: [], fulfilment: "pickup", areaName: null, address: null, deliveryFee: 0, total: 1400 }} />;
  if (view === "order" || view === "paid-sent") {
    const o = view === "paid-sent" ? { ...order, qrs: [options.qrs[0]!], paymentSubmittedAt: "2026-12-21T10:00:00Z", paymentReference: "1234567890", hasProof: true } : order;
    return (
      <>
        <p data-testid="sent">{sent}</p>
        <ShopOrderView staffPreview order={o} payment={<PaymentForm order={o} onSend={async (v) => { setSent(`${v.paymentReference}|${v.method ?? ""}|${v.file?.name ?? ""}`); return null; }} />} />
      </>
    );
  }
  return (
    <>
      <p data-testid="sent">{sent}</p>
      <ShopCheckoutForm options={options} prefill={{ name: "", email: "" }} lines={lines} staffPreview={false} busy={false} error={view === "error" ? "\"SAMPLE Tote\" just sold out or has fewer left than you asked for. Your cart is still here, so please check it and try again." : null} onSubmit={(d) => setSent(JSON.stringify(d))} />
    </>
  );
}
