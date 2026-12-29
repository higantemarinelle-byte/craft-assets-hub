import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { ArrowLeft, Download, Printer, Save } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { adminChangeShopOrderStatus, adminGetShopOrder, adminSaveShopOrderNotes } from "@/lib/shop/shop-admin.functions";
import { ACTION_LABELS, allowedNextStatuses, isStatusEmailStatus, statusChangeSchema } from "@/lib/shop/shop-admin-rules";
import { PAYMENT_METHOD_LABELS, feeLabel, formatOrderTime, statusLabel, type PaymentMethod, type ShopOrderStatus } from "@/lib/shop/shop-order-rules";
import { peso } from "@/lib/shop/shop-rules";

export const Route = createFileRoute("/_authenticated/portal-admin/shop-orders/$id")({
  head: () => ({ meta: [{ title: "Shop Order — Craft & Cling admin" }, { name: "robots", content: "noindex" }] }),
  component: ShopOrderDetail,
});

const card = "rounded-lg border border-border bg-card p-5";

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[130px_minmax(0,1fr)] gap-3 border-t border-border py-2 text-sm first:border-t-0">
      <dt className="font-bold text-muted-foreground">{label}</dt>
      <dd className="m-0 break-words whitespace-pre-wrap">{children}</dd>
    </div>
  );
}

function ShopOrderDetail() {
  const { id } = Route.useParams();
  const qc = useQueryClient();
  const getFn = useServerFn(adminGetShopOrder);
  const changeFn = useServerFn(adminChangeShopOrderStatus);
  const notesFn = useServerFn(adminSaveShopOrderNotes);
  const { data, isLoading, error } = useQuery({ queryKey: ["shop-admin", "order", id], queryFn: () => getFn({ data: { id } }), retry: false });

  const [to, setTo] = useState<ShopOrderStatus | null>(null);
  const [note, setNote] = useState("");
  const [emailCustomer, setEmailCustomer] = useState(true);
  const [courier, setCourier] = useState("");
  const [tracking, setTracking] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [notes, setNotes] = useState("");
  useEffect(() => setNotes(data?.internalNotes ?? ""), [data?.internalNotes]);

  const refresh = () =>
    Promise.all([qc.invalidateQueries({ queryKey: ["shop-admin", "order", id] }), qc.invalidateQueries({ queryKey: ["shop-admin", "orders"] })]);

  const change = useMutation({
    mutationFn: (input: { id: string; to: string; note: string; emailCustomer: boolean; courier: string; trackingNumber: string }) =>
      changeFn({ data: input as never }),
    onSuccess: async (res) => {
      await refresh();
      if (!res.ok) return setFormError(res.message);
      setTo(null);
      setNote("");
      toast.success(res.emailed ? "Saved, and the customer was emailed" : "Saved", res.emailNote ? { description: res.emailNote } : undefined);
    },
    onError: (e: unknown) => setFormError(e instanceof Error ? e.message : "The change could not be saved."),
  });
  const saveNotes = useMutation({
    mutationFn: () => notesFn({ data: { id, notes } }),
    onSuccess: async () => {
      await refresh();
      toast.success("Notes saved");
    },
    onError: (e: unknown) => toast.error(e instanceof Error ? e.message : "The notes could not be saved."),
  });

  const back = (
    <Link to="/portal-admin/shop-orders" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:underline">
      <ArrowLeft className="h-4 w-4" /> Shop Orders
    </Link>
  );
  if (isLoading) return <div>{back}<p className="mt-4 text-sm text-muted-foreground">Loading…</p></div>;
  if (error || !data) return <div>{back}<p role="alert" className="mt-4 text-sm">This order could not be loaded.</p></div>;

  const o = data.order;
  const next = allowedNextStatuses(o.status, o.fulfilment);
  const pick = (s: ShopOrderStatus) => {
    setTo(s);
    setFormError(null);
    setEmailCustomer(isStatusEmailStatus(s));
    setCourier(o.courier ?? "");
    setTracking(o.trackingNumber ?? "");
  };
  const submit = () => {
    if (!to) return;
    const input = { id, to, note, emailCustomer: emailCustomer && isStatusEmailStatus(to), courier, trackingNumber: tracking };
    const parsed = statusChangeSchema.safeParse(input);
    if (!parsed.success) return setFormError(parsed.error.issues[0]?.message ?? "Please check the form.");
    setFormError(null);
    change.mutate(input);
  };
  const method = data.paymentMethod && data.paymentMethod in PAYMENT_METHOD_LABELS ? PAYMENT_METHOD_LABELS[data.paymentMethod as PaymentMethod] : data.paymentMethod;

  return (
    <div>
      {back}
      <div className="mt-3 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black">{o.reference}</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Placed {formatOrderTime(o.placedAt)} · <span className="font-bold text-foreground">{statusLabel(o.status)}</span>
          </p>
        </div>
        <Link
          to="/portal-admin/shop-orders/$id/packing-slip"
          params={{ id }}
          className="inline-flex items-center gap-2 rounded-md border border-border bg-card px-3 py-2 text-sm font-bold hover:bg-muted"
        >
          <Printer className="h-4 w-4" /> Packing slip
        </Link>
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start">
        <div className="flex min-w-0 flex-col gap-5">
          <section className={card} aria-labelledby="so-action">
            <h2 id="so-action" className="text-lg font-black">Next step</h2>
            {next.length === 0 ? (
              <p className="mt-2 text-sm text-muted-foreground">This order is {statusLabel(o.status).toLowerCase()}. Nothing more can be changed.</p>
            ) : (
              <div className="mt-3 flex flex-wrap gap-2">
                {next.map((s) => (
                  <Button key={s} type="button" variant={to === s ? "default" : "outline"} onClick={() => pick(s)}>
                    {ACTION_LABELS[s]}
                  </Button>
                ))}
              </div>
            )}
            {to && (
              <div className="mt-4 space-y-4 border-t border-border pt-4">
                {to === "shipped" && (
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <Label htmlFor="so-courier">Courier</Label>
                      <Input id="so-courier" value={courier} maxLength={80} onChange={(e) => setCourier(e.target.value)} />
                    </div>
                    <div>
                      <Label htmlFor="so-tracking">Tracking number</Label>
                      <Input id="so-tracking" value={tracking} maxLength={80} onChange={(e) => setTracking(e.target.value)} />
                    </div>
                  </div>
                )}
                <div>
                  <Label htmlFor="so-note">Note for the history (optional, staff only)</Label>
                  <Textarea id="so-note" rows={2} value={note} maxLength={500} onChange={(e) => setNote(e.target.value)} />
                </div>
                {isStatusEmailStatus(to) ? (
                  <div className="flex items-center gap-3">
                    <Switch id="so-email" checked={emailCustomer} onCheckedChange={setEmailCustomer} />
                    <Label htmlFor="so-email">Email the customer about this</Label>
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground">
                    {to === "cancelled" ? "Cancelling returns the items to stock. The customer is not emailed." : "The customer is not emailed for this step."}
                  </p>
                )}
                {formError && <p role="alert" className="text-sm font-bold text-destructive">{formError}</p>}
                <div className="flex gap-2">
                  <Button type="button" onClick={submit} disabled={change.isPending} variant={to === "cancelled" ? "destructive" : "default"}>
                    {change.isPending ? "Saving…" : `Confirm: ${ACTION_LABELS[to]}`}
                  </Button>
                  <Button type="button" variant="ghost" onClick={() => setTo(null)}>Never mind</Button>
                </div>
              </div>
            )}
          </section>

          <section className={card} aria-labelledby="so-items">
            <h2 id="so-items" className="text-lg font-black">Items</h2>
            <table className="mt-3 w-full text-sm">
              <thead className="text-left text-muted-foreground">
                <tr><th className="py-1">Item</th><th className="py-1 text-right">Qty</th><th className="py-1 text-right">Each</th><th className="py-1 text-right">Total</th></tr>
              </thead>
              <tbody>
                {o.items.map((i, n) => (
                  <tr key={n} className="border-t border-border">
                    <td className="py-2"><span className="font-bold">{i.name}</span>{i.variant ? ` · ${i.variant}` : ""}</td>
                    <td className="py-2 text-right">{i.quantity}</td>
                    <td className="py-2 text-right">{peso(i.unitPrice)}</td>
                    <td className="py-2 text-right font-bold">{peso(i.lineTotal)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t border-border"><td colSpan={3} className="py-2 text-right">Subtotal</td><td className="py-2 text-right">{peso(o.subtotal)}</td></tr>
                <tr><td colSpan={3} className="py-1 text-right">{o.fulfilment === "pickup" ? "Pickup" : `Delivery (${o.areaName ?? "area removed"})`}</td><td className="py-1 text-right">{feeLabel(o.deliveryFee)}</td></tr>
                <tr><td colSpan={3} className="py-2 text-right font-black">Total</td><td className="py-2 text-right text-base font-black">{peso(o.total)}</td></tr>
              </tfoot>
            </table>
          </section>

          <section className={card} aria-labelledby="so-history">
            <h2 id="so-history" className="text-lg font-black">History</h2>
            <ol className="mt-3 space-y-2 text-sm">
              {data.events.map((e, n) => (
                <li key={n} className="border-t border-border pt-2 first:border-t-0 first:pt-0">
                  <div className="flex flex-wrap justify-between gap-2">
                    <span className="font-bold">{statusLabel(e.status)}{e.customerEmailed ? " · customer emailed" : ""}</span>
                    <span className="text-muted-foreground">{formatOrderTime(e.at)}</span>
                  </div>
                  {e.note && <p className="mt-0.5 whitespace-pre-wrap text-muted-foreground">{e.note}</p>}
                </li>
              ))}
            </ol>
          </section>
        </div>

        <div className="flex flex-col gap-5">
          <section className={card} aria-labelledby="so-pay">
            <h2 id="so-pay" className="text-lg font-black">Payment</h2>
            <dl className="mt-2">
              <Row label="Details sent">{o.paymentSubmittedAt ? formatOrderTime(o.paymentSubmittedAt) : "Not yet"}</Row>
              <Row label="Method">{method || "—"}</Row>
              <Row label="Reference">{o.paymentReference || "—"}</Row>
              <Row label="Screenshot">
                {data.proofUrl ? (
                  <a href={data.proofUrl} className="inline-flex items-center gap-1 font-bold text-primary underline">
                    <Download className="h-4 w-4" /> Download (link lasts 5 minutes)
                  </a>
                ) : (
                  "None"
                )}
              </Row>
              <Row label="Marked paid">{data.paidAt ? formatOrderTime(data.paidAt) : "—"}</Row>
            </dl>
          </section>

          <section className={card} aria-labelledby="so-customer">
            <h2 id="so-customer" className="text-lg font-black">{o.fulfilment === "pickup" ? "Pickup" : "Delivery"}</h2>
            <dl className="mt-2">
              <Row label="Name">{o.customerName}</Row>
              <Row label="Mobile"><a href={`tel:${o.mobile}`} className="underline">{o.mobile}</a></Row>
              <Row label="Email"><a href={`mailto:${o.email}`} className="underline">{o.email}</a></Row>
              {o.fulfilment === "pickup" ? (
                <Row label="Where">{o.pickupLabel}</Row>
              ) : (
                <>
                  <Row label="Area">{o.areaName ?? "—"}</Row>
                  <Row label="Address">
                    {o.address ? `${o.address.street}\n${o.address.barangay}, ${o.address.city}\n${o.address.province} ${o.address.zip}` : "—"}
                  </Row>
                  <Row label="Courier">{o.courier || "—"}</Row>
                  <Row label="Tracking">{o.trackingNumber || "—"}</Row>
                </>
              )}
            </dl>
          </section>

          <section className={card} aria-labelledby="so-notes">
            <h2 id="so-notes" className="text-lg font-black">Internal notes</h2>
            <Label htmlFor="so-internal" className="sr-only">Internal notes</Label>
            <Textarea id="so-internal" className="mt-2" rows={4} maxLength={4000} value={notes} onChange={(e) => setNotes(e.target.value)} />
            <Button type="button" className="mt-3" variant="outline" onClick={() => saveNotes.mutate()} disabled={saveNotes.isPending}>
              <Save className="mr-1 h-4 w-4" /> {saveNotes.isPending ? "Saving…" : "Save notes"}
            </Button>
          </section>
        </div>
      </div>
    </div>
  );
}
