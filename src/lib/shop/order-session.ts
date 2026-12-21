// The email a guest used for an order, kept only for this browser session so
// the order page can open straight after checkout or a lookup.

const key = (reference: string) => `cc_shop_order_email:${reference}`;

export function rememberOrderEmail(reference: string, email: string): void {
  try {
    sessionStorage.setItem(key(reference), email.trim().toLowerCase());
  } catch {}
}

export function recallOrderEmail(reference: string): string | null {
  try {
    return sessionStorage.getItem(key(reference)) || null;
  } catch {
    return null;
  }
}
