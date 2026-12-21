import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Printer } from "lucide-react";
import { adminGetShopOrder } from "@/lib/shop/shop-admin.functions";
import { formatOrderTime } from "@/lib/shop/shop-order-rules";

export const Route = createFileRoute("/_authenticated/portal-admin/shop-orders/$id_/packing-slip")({
  head: () => ({ meta: [{ title: "Packing slip — Craft & Cling admin" }, { name: "robots", content: "noindex" }] }),
  component: ShopPackingSlip,
});

function ShopPackingSlip() {
  const { id } = Route.useParams();
  const getFn = useServerFn(adminGetShopOrder);
  const { data, isLoading } = useQuery({ queryKey: ["shop-admin", "order", id], queryFn: () => getFn({ data: { id } }), retry: false });
  if (isLoading) return <div className="text-sm text-muted-foreground">Loading…</div>;
  if (!data) return <div role="alert" className="text-sm">This order could not be loaded.</div>;
  const o = data.order;
  const units = o.items.reduce((n, i) => n + i.quantity, 0);

  return (
    <div>
      <div className="mb-4 flex items-center justify-between print:hidden">
        <Link to="/portal-admin/shop-orders/$id" params={{ id }} className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:underline">
          <ArrowLeft className="h-4 w-4" /> Back to the order
        </Link>
        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-bold text-primary-foreground"
        >
          <Printer className="h-4 w-4" /> Print
        </button>
      </div>

      <div className="mx-auto max-w-2xl rounded-lg border border-border bg-white p-8 text-black print:border-0 print:p-0">
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="text-2xl font-black">Craft &amp; Cling</div>
            <div className="text-xs">Packing slip · Craft Shop</div>
          </div>
          <div className="text-right text-sm">
            <div className="text-lg font-black">{o.reference}</div>
            <div>{formatOrderTime(o.placedAt)}</div>
          </div>
        </div>

        <div className="mt-6 text-sm">
          <div className="text-xs font-bold uppercase tracking-widest">{o.fulfilment === "pickup" ? "For pickup" : "Deliver to"}</div>
          <div className="mt-1 text-base font-bold">{o.customerName}</div>
          <div>{o.mobile}</div>
          {o.fulfilment === "pickup" ? (
            <div>{o.pickupLabel}</div>
          ) : (
            o.address && (
              <div className="whitespace-pre-line">
                {`${o.address.street}\n${o.address.barangay}, ${o.address.city}\n${o.address.province} ${o.address.zip}`}
              </div>
            )
          )}
          {o.courier && <div className="mt-2">Courier: {o.courier}{o.trackingNumber ? ` · ${o.trackingNumber}` : ""}</div>}
        </div>

        <table className="mt-6 w-full text-sm">
          <thead>
            <tr className="border-b-2 border-black text-left">
              <th className="py-2">Item</th>
              <th className="py-2">Size / option</th>
              <th className="py-2 text-right">Qty</th>
              <th className="w-16 py-2 text-right">Packed</th>
            </tr>
          </thead>
          <tbody>
            {o.items.map((i, n) => (
              <tr key={n} className="border-b border-black/20">
                <td className="py-2 font-bold">{i.name}</td>
                <td className="py-2">{i.variant ?? "—"}</td>
                <td className="py-2 text-right">{i.quantity}</td>
                <td className="py-2 text-right">☐</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="mt-4 text-sm font-bold">{units} item{units === 1 ? "" : "s"} in this order</p>
        <p className="mt-8 text-center text-xs">Crafted with care. Made to cling.</p>
      </div>
    </div>
  );
}
