// Craft Shop cart: unit prices, line totals and subtotal. Prices and stock
// shown here are read from the shop, not from what the browser saved.

import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Minus, Plus, Trash2, Truck } from "lucide-react";
import { Band, Wrap, btnPrimary, h1Class, leadClass } from "@/components/site/events/ui";
import { ShopComingSoon, ShopImage, StaffPreviewNote } from "@/components/shop/ShopParts";
import { useShopCart } from "@/lib/shop/shop-cart";
import { shopCartQuery, shopConfigQuery, useShopViewer } from "@/lib/shop/shop.queries";
import {
  amountToFreeDelivery,
  freeDeliveryApplies,
  lineTotal,
  peso,
  reconcileCart,
  reconciledTotals,
  type FreeDelivery,
  type ShopCartLine,
} from "@/lib/shop/shop-rules";

const focus = "focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-cyan";

export function ShopCartView({
  lines,
  staffPreview,
  freeDelivery = null,
  onQty,
  onRemove,
}: {
  lines: ShopCartLine[];
  staffPreview: boolean;
  /** Null unless free delivery over a minimum order is offered right now. */
  freeDelivery?: FreeDelivery | null;
  onQty: (variantId: string, quantity: number) => void;
  onRemove: (variantId: string) => void;
}) {
  const totals = reconciledTotals(lines);
  return (
    <Band>
      <Wrap>
        {staffPreview && <StaffPreviewNote />}
        <h1 className={h1Class}>Your cart</h1>

        {lines.length === 0 ? (
          <div className="mt-6">
            <p className={leadClass}>Your cart is empty.</p>
            <Link to="/shop" className={`${btnPrimary} mt-6`}>Browse Craft Shop</Link>
          </div>
        ) : (
          <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start">
            <ul className="flex flex-col divide-y divide-ink/10 border-y border-ink/10">
              {lines.map((line) => {
                const gone = line.state === "unavailable";
                return (
                  <li key={line.variantId} className="grid grid-cols-[84px_minmax(0,1fr)] gap-4 py-5 sm:grid-cols-[104px_minmax(0,1fr)_auto]">
                    <div className={`aspect-square overflow-hidden rounded-xl bg-ink/[0.06] ${gone ? "opacity-50" : ""}`}>
                      <ShopImage src={line.image} alt="" />
                    </div>
                    <div className="min-w-0">
                      <Link to="/shop/$slug" params={{ slug: line.slug }} className={`block truncate text-[17px] font-black text-ink hover:text-magenta ${focus}`}>
                        {line.name}
                      </Link>
                      <p className="text-[15px] text-ink/70">{line.variantLabel}</p>
                      {gone ? (
                        <p className="mt-1.5 text-[15px] font-bold text-destructive">No longer available</p>
                      ) : (
                        <>
                          <p className="mt-1 text-[15px] font-bold text-ink/70">{peso(line.unitPrice)} each</p>
                          {line.state === "reduced" && (
                            <p className="mt-1 text-[14px] font-bold text-destructive">Only {line.maxQty} left, so we lowered the quantity.</p>
                          )}
                          {line.priceChanged && <p className="mt-1 text-[14px] font-bold text-ink/70">The price changed since you added this.</p>}
                        </>
                      )}
                      <div className="mt-3 flex items-center gap-3">
                        {!gone && (
                          <div className="inline-flex items-center rounded-full border-2 border-ink/15" role="group" aria-label={`Quantity of ${line.name}`}>
                            <button
                              type="button"
                              aria-label="One less"
                              disabled={line.quantity <= 1}
                              onClick={() => onQty(line.variantId, line.quantity - 1)}
                              className={`grid size-10 place-items-center rounded-full disabled:opacity-30 ${focus}`}
                            >
                              <Minus className="size-4" aria-hidden="true" />
                            </button>
                            <span className="min-w-8 text-center font-black">{line.quantity}</span>
                            <button
                              type="button"
                              aria-label="One more"
                              disabled={line.quantity >= line.maxQty}
                              onClick={() => onQty(line.variantId, line.quantity + 1)}
                              className={`grid size-10 place-items-center rounded-full disabled:opacity-30 ${focus}`}
                            >
                              <Plus className="size-4" aria-hidden="true" />
                            </button>
                          </div>
                        )}
                        <button
                          type="button"
                          onClick={() => onRemove(line.variantId)}
                          className={`inline-flex min-h-10 items-center gap-1.5 rounded-full px-2 text-[15px] font-bold text-ink/70 hover:text-magenta ${focus}`}
                        >
                          <Trash2 className="size-4" aria-hidden="true" /> Remove
                        </button>
                      </div>
                    </div>
                    {!gone && (
                      <p className="col-span-2 text-right text-[18px] font-black text-ink sm:col-span-1">
                        {peso(lineTotal(line.unitPrice, line.quantity))}
                      </p>
                    )}
                  </li>
                );
              })}
            </ul>

            <aside className="rounded-[20px] border border-ink/10 bg-cream p-6" aria-label="Order summary">
              <dl className="flex items-baseline justify-between gap-4">
                <dt className="text-[17px] font-bold text-ink">
                  Subtotal ({totals.count} {totals.count === 1 ? "item" : "items"})
                </dt>
                <dd className="text-[24px] font-black text-ink">{peso(totals.subtotal)}</dd>
              </dl>
              {freeDelivery && totals.count > 0 &&
                (freeDeliveryApplies(totals.subtotal, freeDelivery) ? (
                  <p className="mt-3 flex items-center gap-2 text-[15px] font-bold text-ink">
                    <Truck className="size-5 shrink-0 text-cyan" aria-hidden="true" /> Your order gets free delivery.
                  </p>
                ) : (
                  <div className="mt-3">
                    <p className="text-[15px] font-bold text-ink">
                      Add {peso(amountToFreeDelivery(totals.subtotal, freeDelivery))} more to get free delivery
                    </p>
                    <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-ink/10" aria-hidden="true">
                      <div
                        className="h-full rounded-full bg-cyan"
                        style={{ width: `${Math.min(100, Math.max(0, (totals.subtotal / freeDelivery.minimum) * 100))}%` }}
                      />
                    </div>
                  </div>
                ))}
              <p className="mt-2 text-[15px] text-ink/70">Pickup or delivery is chosen at checkout, where you see the full total before paying.</p>
              {totals.count > 0 ? (
                <Link to="/shop/checkout" className={`${btnPrimary} mt-5 w-full`}>
                  Checkout
                </Link>
              ) : (
                <p className="mt-5 text-center text-[15px] font-bold text-ink/70">Nothing here can be bought right now.</p>
              )}
              <Link to="/shop" className={`mt-4 block text-center font-black text-magenta hover:underline ${focus}`}>
                Keep browsing
              </Link>
              <Link to="/shop/track" className={`mt-3 block text-center text-[15px] font-bold text-ink/70 hover:text-magenta ${focus}`}>
                Already ordered? Track your order
              </Link>
            </aside>
          </div>
        )}
      </Wrap>
    </Band>
  );
}

export function ShopCartPage() {
  const viewer = useShopViewer();
  const cart = useShopCart();
  const config = useQuery(shopConfigQuery(viewer));
  const ids = cart.items.map((i) => i.variantId);
  const lines = useQuery({ ...shopCartQuery(ids, viewer), enabled: cart.ready && ids.length > 0 && config.data?.open === true });

  if (!config.data || !config.data.open || lines.data?.status === "hidden") return <ShopComingSoon />;
  const waiting = !cart.ready || (ids.length > 0 && !lines.data);
  if (waiting) {
    return (
      <Band>
        <Wrap>
          <h1 className={h1Class}>Your cart</h1>
          <p className={`${leadClass} mt-6`} role="status">
            {lines.isError ? "We couldn't check your cart just now. Please reload the page." : "Checking prices and stock…"}
          </p>
        </Wrap>
      </Band>
    );
  }
  const server = lines.data?.status === "open" ? lines.data.lines : [];
  return (
    <ShopCartView
      lines={reconcileCart(cart.items, server)}
      staffPreview={config.data.staffPreview}
      freeDelivery={lines.data?.status === "open" ? lines.data.freeDelivery : null}
      onQty={cart.setQty}
      onRemove={cart.remove}
    />
  );
}
