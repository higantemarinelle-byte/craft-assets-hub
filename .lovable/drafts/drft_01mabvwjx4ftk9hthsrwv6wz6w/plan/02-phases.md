## Phases

Launch needs Phases 0 to 3. The "Shop visible" switch stays off until then, so each phase can be accepted into main without the public seeing a half-built shop.

### Phase 0: database and storage (small, run from main, live database)

- Migration S1 (additive tables, columns, functions), then S2 (one policy change), then the private bucket. Exact SQL in the Migrations section.
- Regenerated `src/integrations/supabase/types.ts` on main; this draft is refreshed afterwards to pick it up.

### Phase 1: shop pages and cart (medium)

- Rename `src/routes/shop.index.tsx` and `shop.$slug.tsx` to `project-catalog.index.tsx` and `project-catalog.$slug.tsx`; update the `/shop` links in `cart.tsx`, `checkout.tsx`, `project-submitted.tsx`, `quote-submitted.tsx`, `_authenticated/account.tsx`, `components/site/ProductCard.tsx`.
- `src/lib/products.functions.ts`: old queries add `channel = 'project'`.
- New `src/lib/shop/`: `shop-rules.ts` (is-live rule, totals, peso format, status labels), `shop.schemas.ts`, `shop.server.ts`, `shop.functions.ts` (shop config, listing, product; all enforce visible-or-staff, published, go-live date), `shop-cart.tsx`, tests.
- New routes `shop.index.tsx`, `shop.$slug.tsx`, `shop.cart.tsx`; page bodies in `src/components/site/pages/ShopListing.tsx`, `ShopProduct.tsx`, `ShopCart.tsx`; parts in `src/components/shop/` (card, gallery, variant picker, size chart dialog, customization box).
- `src/routes/__root.tsx` (shop cart provider), `components/site/Header.tsx` ("Craft Shop" link and cart count only when visible), `sitemap[.]xml.ts` (shop pages only when visible, live shop products only; old items under their new path).
- Look: theme tokens and Lato, flat light-grey photo stage, 4-up desktop, 2-up phones.

### Phase 2: checkout, QR payment, order tracking, emails (large)

- Routes `shop.checkout.tsx`, `shop.order.$reference.tsx`, `shop.track.tsx`; bodies `ShopCheckout.tsx`, `ShopOrder.tsx`, `ShopTrack.tsx`; `OrderStepper`, `QrPayPanel`.
- `src/lib/shop/shop-orders.server.ts` and `shop-orders.functions.ts`: `placeShopOrder` (zod, honeypot, consent, optional signed-in user, calls `shop_place_order`), `lookupShopOrder` (reference + email), `createPaymentProofUpload`, `submitShopPayment`, `listMyShopOrders`.
- Emails: `shop-order-confirmation.tsx`, `shop-order-owner-alert.tsx`, `registry.ts`, data builders in `src/lib/shop/shop.email.ts` with tests.
- `_authenticated/account.tsx`: a "My shop orders" list under My Projects.

### Phase 3: admin orders, shop settings, policies (large)

- `portal-admin/shop-orders.index.tsx`, `shop-orders.$id.tsx`, `shop-orders.$id.packing-slip.tsx`, `shop-settings.tsx`; `src/lib/shop/shop-admin.functions.ts`; `src/lib/admin/shop-orders-display.ts`.
- Email `shop-order-status.tsx` (Paid, Ready for pickup, Shipped with courier and tracking number), sent only when the email-customer toggle is on.
- Public `shop.policies.tsx` and `ShopPolicies.tsx`; a fixed "Delivery, exchanges and refunds" link in `components/site/Footer.tsx` shown when the shop is visible (the Studio footer data is not written).
- `portal-admin/route.tsx`: two menu lines (Shop orders, Shop settings). This is the only overlap with the costing draft before Phase 4.

### Phase 4: product admin (medium, after the costing draft is accepted)

- `admin.schemas.ts`: `is_published` default false; `channel`, `publish_at`, `size_chart`; variant `size`, `color`, `color_hex`; reserved slugs (`cart`, `checkout`, `order`, `track`, `policies`).
- `admin.functions.ts`: save the new fields.
- `components/admin/ProductForm.tsx`: new products start unpublished, "Go live on" date, shop/project choice, size and colour per variant, label "Base price (₱)".
- `portal-admin/products.index.tsx`: "Draft" and "Scheduled: 1 Jan" badges, shop/project filter.
- New `portal-admin/products.$id.preview.tsx`: staff-only preview of the shop product page with a "Preview, not live" banner, loaded through a staff-checked server function.

### After the build is approved (data only, from main)

- Insert the launch product "T-shirt with A3 front print": channel shop, unpublished, one variant 2XL at ₱700, no photos. Needs the stock count and colour.
- Owner enters fees, QR codes, policies and business details, tests an order, then switches "Shop visible" on and publishes.

## Working around the other draft ("T-shirt page + admin costing")

- Phases 0 to 2 touch none of its four files.
- Phase 3 adds two lines to `portal-admin/route.tsx`; `employees.tsx` and `styles.css` are never touched (shop styling uses existing theme classes).
- Phase 4 is the real overlap (`ProductForm.tsx`). Build it only after that draft is accepted and this draft refreshed. Until then shop products are added as data, which is how the launch product is created anyway.
