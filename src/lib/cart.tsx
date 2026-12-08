import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

export type CartAttachment = {
  name: string;
  size: number;
  type: string;
  dataUrl?: string; // omitted if file too large for local persistence
  /** Object path in storage once the file has reached us. */
  storage_path?: string;
  uploadStatus?: "uploading" | "done" | "failed";
  /** Identifies one upload attempt so late results of replaced files are ignored. */
  uploadId?: string;
};

export type CartItem = {
  productId: string;
  variantId: string;
  slug: string;
  name: string;
  variantLabel: string;
  price: number;
  image?: string;
  quantity: number;
  artwork?: CartAttachment;
  reference?: CartAttachment;
  notes?: string;
};

type CartContextValue = {
  items: CartItem[];
  add: (item: CartItem) => void;
  updateItem: (variantId: string, patch: Partial<CartItem>) => void;
  setQty: (variantId: string, qty: number) => void;
  remove: (variantId: string) => void;
  clear: () => void;
  subtotal: number;
  count: number;
};

const CartContext = createContext<CartContextValue | null>(null);
const STORAGE_KEY = "cc_cart_v1";

// An upload cannot survive a page reload, so anything still marked
// "uploading" in a restored cart did not finish.
function reviveAttachment(a?: CartAttachment): CartAttachment | undefined {
  if (!a) return a;
  return a.uploadStatus === "uploading" && !a.storage_path ? { ...a, uploadStatus: "failed" } : a;
}
function reviveItem(i: CartItem): CartItem {
  return { ...i, artwork: reviveAttachment(i.artwork), reference: reviveAttachment(i.reference) };
}

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) setItems((JSON.parse(raw) as CartItem[]).map(reviveItem));
    } catch {}
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {}
  }, [items]);

  const value = useMemo<CartContextValue>(() => {
    const subtotal = items.reduce((s, i) => s + i.price * i.quantity, 0);
    const count = items.reduce((s, i) => s + i.quantity, 0);
    return {
      items,
      subtotal,
      count,
      add: (item) =>
        setItems((prev) => {
          const idx = prev.findIndex((p) => p.variantId === item.variantId);
          if (idx >= 0) {
            const next = [...prev];
            next[idx] = { ...next[idx], quantity: next[idx].quantity + item.quantity };
            return next;
          }
          return [...prev, item];
        }),
      updateItem: (variantId, patch) =>
        setItems((prev) => prev.map((p) => (p.variantId === variantId ? { ...p, ...patch } : p))),
      setQty: (variantId, qty) =>
        setItems((prev) =>
          prev
            .map((p) => (p.variantId === variantId ? { ...p, quantity: qty } : p))
            .filter((p) => p.quantity > 0),
        ),
      remove: (variantId) => setItems((prev) => prev.filter((p) => p.variantId !== variantId)),
      clear: () => setItems([]),
    };
  }, [items]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used within CartProvider");
  return ctx;
}
