# Craft & Cling

The live site and shop of Craft & Cling, an events and craft business in Angeles City, Philippines: **[craftandcling.shop](https://craftandcling.shop/)**. I'm Marinelle Higante, and I directed it. The checkout is built and hasn't opened yet.

AI agents write the code. I set the task, check what comes back and decide what ships. Lovable's bot saved nearly all the changes, so the history shows its name, with mine as co-author on most of them. On 26 December 2026, before this README, there were [347 saved changes](https://github.com/higantemarinelle-byte/craft-assets-hub/tree/48a0aea4f5bc3b2714d7fa213943a2518f013d9e), coded with Lovable and Claude. 185 of them came in the first 24 hours, starting on 16 July.

React 19, TypeScript, TanStack Start, Tailwind CSS and Supabase.

## What went wrong, and what fixed it

**26 October 2026. The editor said "Published live" without checking.**
Two panels were saving to a place the live site didn't read. [The repair](https://github.com/higantemarinelle-byte/craft-assets-hub/commit/fd77e182b852d13ba78e1196fc087948d236d2b6) makes Publish read the live version back and compare the two time stamps. If they don't match, [it says so](https://github.com/higantemarinelle-byte/craft-assets-hub/blob/38171067f8d413494311bc2f1ffb44e39529a008/src/components/admin/craft-studio/theme/ThemeBuilder.tsx#L188-L199). That proves the right version is out. It doesn't prove that every field shows on the page. [A map from that day](docs/craft-studio-field-map.md) lists which part of the site read each field. The site was rebuilt on 8 December, so parts of the map are out of date.

The same repair removed the footer fields, and the link it put there opened the wrong page. [A second one](https://github.com/higantemarinelle-byte/craft-assets-hub/commit/add861c735ba315cdedf0a60224e985aadf590fb), eight minutes later, put in fields that the live footer reads. Both plans are here: [publish](.lovable/plan/critical-craft-studio-repair-publish-must-reach-the-live-sto-2026-10-26.md) and [footer](.lovable/plan/fix-footer-and-navigation-editing-in-craft-studio-2026-10-26.md).

**24 August 2026. The dashboard said "Never updated", whatever had been saved.**
The status was fixed text that read nothing. [Now it reads the database](https://github.com/higantemarinelle-byte/craft-assets-hub/commit/5ec29b17cef0b5f1d018f0610bb73590f52d6609), in [`craft-studio.functions.ts`](src/lib/craft-studio.functions.ts).

**23 August 2026. Products couldn't be opened, edited or created, while the type check and the build both passed.**
[The repair](https://github.com/higantemarinelle-byte/craft-assets-hub/commit/133cfaab68d944c43b32a5a63b3ebf6680536767) moved shared code into its own files and stopped the product list from hiding the pages under it. The same page fault turned up again on 26 October, behind that footer link. On 8 December it became [the first project rule in `AGENTS.md`](AGENTS.md).

## Three rules to look at first

1. **The page never decides the price.** It sends the size and the quantity, and the database works out the rest. See [what the server passes on](https://github.com/higantemarinelle-byte/craft-assets-hub/blob/38171067f8d413494311bc2f1ffb44e39529a008/src/lib/shop/shop-orders.server.ts#L277-L278) and [where the database adds it up](https://github.com/higantemarinelle-byte/craft-assets-hub/blob/38171067f8d413494311bc2f1ffb44e39529a008/supabase/migrations/20261221090546_4ffca79b-7ea8-4024-831d-6c2596ab1f37.sql#L140-L213).
2. **Guests can follow an order without an account.** They need the order number and the email, and a wrong pair gets the same answer as a missing order. See [the lookup](https://github.com/higantemarinelle-byte/craft-assets-hub/blob/38171067f8d413494311bc2f1ffb44e39529a008/src/lib/shop/shop-orders.server.ts#L126-L135) and [its tests](https://github.com/higantemarinelle-byte/craft-assets-hub/blob/38171067f8d413494311bc2f1ffb44e39529a008/src/lib/shop/shop-order-rules.test.ts#L141-L153).
3. **New products start hidden.** Each one can go live by itself, on a date and time you set. Until then the database keeps it from the browser, sizes and prices included. See [the database rule](https://github.com/higantemarinelle-byte/craft-assets-hub/blob/38171067f8d413494311bc2f1ffb44e39529a008/supabase/migrations/20261221090546_4ffca79b-7ea8-4024-831d-6c2596ab1f37.sql#L250-L257) and [the same rule on the server](https://github.com/higantemarinelle-byte/craft-assets-hub/blob/38171067f8d413494311bc2f1ffb44e39529a008/src/lib/shop/shop-rules.ts#L17-L25).

## On the screen

Seven live pages were measured on 26 December 2026, at 390 and 1440 pixels wide. Nothing scrolls sideways on the narrow one, and every form field has a label. The home page's own photos come in three sizes, so a phone can take a small one. See [`EventPhoto.tsx`](src/components/site/events/EventPhoto.tsx).

## Counted in the code on 26 December 2026

- 34 database tables, every one locked: row-level security is on for all of them. 30 are in [`supabase/migrations`](supabase/migrations) and 4 in `docs/migrations`.
- 161 automated tests in 15 files. The ones for prices, stock messages and orders are in [`src/lib/shop`](src/lib/shop).
- 19 project rules, each with its reason, in [`AGENTS.md`](AGENTS.md).

## What isn't done

- The repairs of 26 December 2026 are in this code. The live shop gets them at the next Publish.
- The checkout is closed. It opens when the shop has a payment QR code and a pickup or delivery option.
- The page for delivery, exchanges and refunds has no rules on it yet.
- There's no test command yet, and nothing runs the tests by itself. On 26 December 2026 they were run on a copy: all 175 checks passed. Some tests check several cases, so a run shows more checks than tests.
- No test covers two people buying the last item at the same moment. The database [holds the item and checks the stock](https://github.com/higantemarinelle-byte/craft-assets-hub/blob/38171067f8d413494311bc2f1ffb44e39529a008/supabase/migrations/20261221090546_4ffca79b-7ea8-4024-831d-6c2596ab1f37.sql#L189-L203) before it takes the order, but that moment hasn't been tested.
- Header links have been set in code since 8 December, in [`src/content/site.ts`](src/content/site.ts). The Theme Builder still shows a menu list, and the live header doesn't read it.
- GitHub shows a failed check on the newest changes. It's called Supabase Preview, and it fails because the live database has changes that aren't in [`supabase/migrations`](supabase/migrations).
- The shop's pink is too light behind small text. Cream on it measures about 3.5 to 1 and white about 3.8. Small text needs 4.5.
- The `.env` file is in the public code. It holds public keys only.

Questions about any of it: [marinellehigante.cv](https://marinellehigante.cv/)
