## Security

- All five new tables: RLS on, no policies, no rights for `anon` or `authenticated`. Only server functions using the admin client read or write them.
- Orders are created only by `placeShopOrder`, which calls `shop_place_order`. The browser sends variant IDs, quantities, contact details and the area; unit prices, delivery fee, totals and stock come from the database inside one transaction with row locks, so two buyers cannot take the last shirt.
- Shop hidden: listing, product, checkout and order placement all refuse on the server unless the caller is staff. Not only the menu link.
- Guest order lookup needs reference and email together; a wrong pair gives the same "not found" answer. Signed-in customers see only orders with their own user ID.
- Payment screenshot: the server checks reference + email, then issues a one-time upload link to a path it chooses (`<order id>/<random>`); accepted only while the order is "To pay". Staff view it through a signed download link from a staff-checked function.
- Staff functions use `requireStaffAccess`; shop settings use `requireOwnerAccess` (decision 4).
- QR images come from the Media Library (asset IDs, marked "show on the website").
- Emails follow the event-quote rule: the customer email carries reference, item names from the database, totals, pickup or area name and a link to the order page, never free text typed into the form. Every email keeps Lovable's unsubscribe footer.
- Checkout has a honeypot and the Data Privacy Act consent line; the consent time is stored.

## Risks and what could break

- `/shop` changes meaning. Old links to `/shop/<old slug>` are redirected; the sitemap is updated. The default theme data still contains `/shop` links (old homepage sections); these will point at Craft Shop.
- Product slugs `cart`, `checkout`, `order`, `track`, `policies` would be hidden by the fixed pages; they are reserved in Phase 4, and none exist today.
- Unpaid orders hold stock until staff cancel them. A bot could place fake orders; the honeypot, a 99-per-line cap and admin cancel are the only guards (no rate limiting on this platform).
- Reference numbers can skip a number when an order fails halfway.
- Order references are guessable, so the email is the only secret for guest lookup.
- S2 edits a live policy. A mistake there would hide or expose products, so it is verified read-only straight after it runs.
- Emails: if the admin inbox ever unsubscribes, owner alerts stop.
- Accepting phases into main before launch is safe only while "Shop visible" is off.
- Migrations and this draft: code that reads the new columns fails until S1 has run, so Phase 0 comes first.

## What I cannot test

- Anything behind staff sign-in (admin orders, settings, product preview, Mark paid): the owner checks these.
- Real orders, real screenshot uploads and real emails: by the standing rule I do not submit or upload against the live database; the owner runs the end-to-end test.
- Paying by QR and matching the payment reference.

What I can check: type check, unit tests (is-live rule, totals, status steps, form validation, email data, upload rules), signed-out pages in the browser with the shop hidden and, on staff-free pages, layout at phone and desktop widths.

## Rough size

| Phase | Size |
|---|---|
| 0 Database and bucket | Small |
| 1 Shop pages and cart | Medium |
| 2 Checkout, QR, tracking, emails | Large |
| 3 Admin orders, settings, policies | Large |
| 4 Product admin (drafts, go-live date, preview, ₱) | Medium |
| Launch product data | Small |
