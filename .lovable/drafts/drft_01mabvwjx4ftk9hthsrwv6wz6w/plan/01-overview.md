# Craft Shop v1: phased plan

Nothing is built, migrated or published by this plan. Each migration below needs its own approval and is run from the main project.

## What I checked first (live, read-only)

- `orders` and `order_items` hold 0 rows: the old project cart has never received a submission.
- `products` holds 11 rows (9 published), all sample items with `base_price` 0.00 (tees, hoodies, totes, two QA rows).
- `products.is_published` column default is `true`; the admin schema (`src/lib/admin.schemas.ts`) and `ProductForm.tsx` also default it to true.
- Products read policy today: `is_published OR private.is_staff(auth.uid())`. Variants read policy: `true` (anyone can read variants of unpublished products).
- `orders` lets any signed-in user insert rows directly (policy "Users insert own orders").
- The published theme currency is already PHP. The product form label "Base price ($)" is hard-coded.
- The email helper supports `replyTo` and attachments, not `essential` or `sendAt`.
- The only way into the old project cart is the "add" button on the current `/shop/$slug` page.

## Recommendations you asked for

**Shop orders: new tables, not a type on `orders`.**
- `orders` is shaped for projects: project status enum, project reference trigger, status-history trigger, project details stored in `shipping_address`.
- Its insert policy lets a signed-in browser write an order with any total. Shop orders must be created only by the server.
- New tables with RLS on and no policies (same pattern as `event_quote_requests`) leave My Projects, `/projects/$id` and the admin Projects/Orders pages untouched: no code or rows of theirs change.

**Routes: Craft Shop takes `/shop` and `/shop/$slug`; everything else of the old flow stays put.**

```text
Craft Shop (new)                      Old project flow (kept)
/shop            listing              /project-catalog          old listing (moved, unchanged)
/shop/$slug      product              /project-catalog/$slug    old product page (moved, unchanged)
/shop/cart       cart                 /cart                     project cart (untouched)
/shop/checkout   checkout + QR        /checkout                 submit project (untouched)
/shop/order/$reference  order page    /project-submitted        (untouched)
/shop/track      guest lookup         /account, /projects/$id   (My Projects untouched)
/shop/policies   policies
```

- The two old pages are moved by renaming their route files; a visit to `/shop/<old slug>` redirects to `/project-catalog/<old slug>`.
- A new `products.channel` column (`project` by default, `shop` for Craft Shop) keeps the 11 sample items out of the shop and shop items out of the old pages, with no edit to existing rows.
- Craft Shop has its own cart (separate browser storage key), so `src/lib/cart.tsx`, `placeOrder` and `orders.schemas.ts` are not edited.
- Cheaper alternative if the owner prefers: retire the old listing and product pages instead of moving them (the old cart would then have no way in). Say so and Phase 1 shrinks slightly.

**`is_published` column default: leave it.** The only code that inserts products is `adminSaveProduct`, which always sends the value. Changing the form and schema default is enough and avoids touching an existing column.

**Stock:** held when the order is placed (inside one database transaction), returned when staff cancel. An unpaid order holds stock until staff cancel it; there is no timer.

## Not in v1 although the mockup shows it

Name personalisation and its fee, tote bags and stickers, "ordered" counts, bulk-order link, a separate stock screen (stock is edited per variant in the product form).

## Decisions needed from the owner

1. Move the old listing/product pages to `/project-catalog` (recommended) or retire them.
2. Hold stock at order placement (recommended) or only at "Mark paid".
3. Delivery fee per area. I will not invent them: areas are seeded switched off with fee 0 and cannot be chosen until a fee is entered.
4. Shop settings (QR codes, fees, visibility, policies) editable by owner only (recommended, since a changed QR redirects payments) or by all staff.
5. Launch product: stock count for 2XL and the shirt colour.
6. Optional tightening of the variants read policy (migration S2b).
