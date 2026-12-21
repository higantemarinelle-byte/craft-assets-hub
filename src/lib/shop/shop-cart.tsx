// The Craft Shop cart. Separate from the project cart (src/lib/cart.tsx):
// its own storage key, fixed-price items only. What is saved here is a
// shopping list; prices and stock are always re-read from the shop.

import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { MAX_CART_LINES, MAX_LINE_QTY, cartTotals, type ShopCartItem } from "./shop-rules";

const STORAGE_KEY = "cc_shop_cart_v1";

type ShopCartValue = {
  /** False until the saved cart has been read in the browser. */
  ready: boolean;
  items: ShopCartItem[];
  count: number;
  add: (item: ShopCartItem) => void;
  setQty: (variantId: string, quantity: number) => void;
  remove: (variantId: string) => void;
  clear: () => void;
};

const ShopCartContext = createContext<ShopCartValue | null>(null);

function isItem(v: unknown): v is ShopCartItem {
  if (!v || typeof v !== "object") return false;
  const r = v as Record<string, unknown>;
  return (
    typeof r["variantId"] === "string" &&
    typeof r["productId"] === "string" &&
    typeof r["slug"] === "string" &&
    typeof r["name"] === "string" &&
    typeof r["variantLabel"] === "string" &&
    typeof r["unitPrice"] === "number" &&
    typeof r["quantity"] === "number" &&
    r["quantity"] >= 1
  );
}

const capQty = (q: number) => Math.max(1, Math.min(MAX_LINE_QTY, Math.floor(q)));

export function ShopCartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ShopCartItem[]>([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      const parsed: unknown = raw ? JSON.parse(raw) : [];
      if (Array.isArray(parsed)) {
        setItems(
          parsed
            .filter(isItem)
            .slice(0, MAX_CART_LINES)
            .map((i) => ({ ...i, image: typeof i.image === "string" ? i.image : null, quantity: capQty(i.quantity) })),
        );
      }
    } catch {}
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {}
  }, [items, ready]);

  const value = useMemo<ShopCartValue>(
    () => ({
      ready,
      items,
      count: cartTotals(items).count,
      add: (item) =>
        setItems((prev) => {
          const existing = prev.find((p) => p.variantId === item.variantId);
          if (existing) {
            return prev.map((p) =>
              p.variantId === item.variantId ? { ...item, quantity: capQty(p.quantity + item.quantity) } : p,
            );
          }
          if (prev.length >= MAX_CART_LINES) return prev;
          return [...prev, { ...item, quantity: capQty(item.quantity) }];
        }),
      setQty: (variantId, quantity) =>
        setItems((prev) => prev.map((p) => (p.variantId === variantId ? { ...p, quantity: capQty(quantity) } : p))),
      remove: (variantId) => setItems((prev) => prev.filter((p) => p.variantId !== variantId)),
      clear: () => setItems([]),
    }),
    [items, ready],
  );

  return <ShopCartContext.Provider value={value}>{children}</ShopCartContext.Provider>;
}

export function useShopCart() {
  const ctx = useContext(ShopCartContext);
  if (!ctx) throw new Error("useShopCart must be used within ShopCartProvider");
  return ctx;
}
