import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { adminListShopOrders } from "@/lib/shop/shop-admin.functions";
import { filterOrdersByStatus } from "@/lib/shop/shop-admin-rules";
import { SHOP_ORDER_STATUSES, formatOrderTime, statusLabel, type ShopOrderStatus } from "@/lib/shop/shop-order-rules";
import { peso } from "@/lib/shop/shop-rules";

export const Route = createFileRoute("/_authenticated/portal-admin/shop-orders/")({
  validateSearch: (search: Record<string, unknown>): { status?: ShopOrderStatus } => {
    const raw = search["status"];
    return typeof raw === "string" && (SHOP_ORDER_STATUSES as readonly string[]).includes(raw) ? { status: raw as ShopOrderStatus } : {};
  },
  head: () => ({ meta: [{ title: "Shop Orders — Craft & Cling admin" }, { name: "robots", content: "noindex" }] }),
  component: ShopOrdersList,
});

function ShopOrdersList() {
  const status = Route.useSearch().status ?? "to_pay";
  const list = useServerFn(adminListShopOrders);
  const { data = [], isLoading, error } = useQuery({ queryKey: ["shop-admin", "orders"], queryFn: () => list(), retry: false });
  const rows = filterOrdersByStatus(data, status);
  const pill = "rounded-full border px-3 py-1 text-sm font-bold transition-colors";

  return (
    <div>
      <h1 className="text-2xl font-black">Shop Orders</h1>
      <p className="mt-1 text-sm text-muted-foreground">Craft Shop orders, newest first. Prices are in pesos.</p>

      <nav aria-label="Filter by status" className="mt-4 flex flex-wrap gap-2">
        {SHOP_ORDER_STATUSES.map((s) => (
          <Link
            key={s}
            to="/portal-admin/shop-orders"
            search={{ status: s }}
            className={`${pill} ${status === s ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card hover:bg-muted"}`}
          >
            {statusLabel(s)} ({filterOrdersByStatus(data, s).length})
          </Link>
        ))}
      </nav>

      {error && (
        <div role="alert" className="mt-4 rounded-md border border-border bg-card p-3 text-sm">
          Shop orders could not be loaded. Please reload the page.
        </div>
      )}

      <div className="mt-4 overflow-x-auto rounded-lg border border-border bg-card">
        <table className="w-full text-sm">
          <thead className="bg-muted text-left">
            <tr>
              <th className="p-3">Reference</th>
              <th className="p-3">Placed</th>
              <th className="p-3">Customer</th>
              <th className="p-3">Receive by</th>
              <th className="p-3 text-right">Total</th>
              <th className="p-3">Payment sent</th>
              <th className="p-3"></th>
            </tr>
          </thead>
          <tbody>
            {isLoading && (
              <tr><td colSpan={7} className="p-6 text-center text-muted-foreground">Loading…</td></tr>
            )}
            {!isLoading && !error && rows.length === 0 && (
              <tr><td colSpan={7} className="p-6 text-center text-muted-foreground">No orders are {statusLabel(status).toLowerCase()}.</td></tr>
            )}
            {rows.map((o) => (
              <tr key={o.id} className="border-t border-border">
                <td className="p-3 font-bold">{o.reference}</td>
                <td className="p-3 whitespace-nowrap">{formatOrderTime(o.placedAt)}</td>
                <td className="p-3">{o.customerName}</td>
                <td className="p-3">{o.fulfilment === "pickup" ? "Pickup" : "Delivery"}</td>
                <td className="p-3 text-right font-bold">{peso(o.total)}</td>
                <td className="p-3">{o.paymentSent ? "Yes" : "No"}</td>
                <td className="p-3 text-right">
                  <Link to="/portal-admin/shop-orders/$id" params={{ id: o.id }} className="font-bold text-primary underline">
                    Open
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
