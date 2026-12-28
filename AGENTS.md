<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

## Project rules
- A list page with a detail page is `name.index.tsx` + `name.$id.tsx`, never `name.tsx` + `name.$id.tsx`. Why: a parent without `<Outlet />` hides the detail page (hit on shop and admin projects).
- Customer file uploads go through `createProjectUploadUrl` (`src/lib/project-uploads.functions.ts`); limits, allowlist and path rules live only in `src/lib/project-uploads.ts`. Why: the server picks the object path and the cart, server and submit schema must share one rule set.
- `placeOrder` is public: it resolves the user with `getOptionalUserId()` (`src/lib/optional-auth.server.ts`) and saves guests with `user_id` null; its schema is `src/lib/orders.schemas.ts`. Why: guests may submit projects, so nothing may assume a user or profile exists on a project.
- Private storage files are shown to staff only through signed URLs created in a staff-checked server function, with the `download` option. Why: the bucket is private and SVGs must not render in the browser.
- Events site copy, packages, FAQs, quote-form options and gallery live in the theme's `events` slice (`src/lib/storefront/events-content.ts`: type, defaults, merge, zod limits); pages read it with `useEventsContent()` and never hard-code that copy. Why: the owner edits it in Craft Studio → Events site, and the code defaults keep the site whole when nothing is saved.
- Header links, the quote button label and contact links are code constants in `src/content/site.ts`. Why: the owner chose to keep navigation in code for now; Studio navigation links are not rendered.
- Event quote requests are written and read only through `src/lib/event-quotes/` server functions with the service-role client (staff check via `requireStaffAccess`); item, print, service and package values are validated by shape and length only, never against the Studio lists. Why: the table has RLS on with no policies, and a list edited mid-visit must not reject a customer.
- Event quote emails get their data only from `ownerAlertEmailData` / `confirmationEmailData` (`src/lib/event-quotes/event-quotes.email.ts`); the customer confirmation never receives notes, theme, venue or item detail. Why: the public form must not be usable to mail arbitrary text to a stranger's address.
- Event photos are CDN pointers in `src/assets/events/` listed in `src/lib/storefront/event-photos.ts`; render them with `EventPhoto` (asset-library ID first, bundled srcset otherwise). Why: one place decides Studio override vs bundled photo.
- No server code writes `theme_settings` / `theme_versions` except the owner's Studio save, publish and revert. Why: Studio data is owner-controlled.
- The admin look (fonts, colours, status chips) is defined only under `.craft-admin` in `src/styles.css`, with element rules inside `@layer base`; the class sits on the admin layout root and, while the admin is mounted, on `<body>`. Why: public pages and the `.storefront-theme` Studio tokens must stay untouched, utilities must still win, and dialogs render outside the layout.
- Event quote dates, status labels, filtering and dashboard figures come from `src/lib/admin/event-quotes-display.ts`, and the chip from `EventQuoteStatusChip`. Why: the dashboard and the list must show the same Manila dates and status colours.
- Admin pages format money with `useMoney()` unless the row carries its own currency. Why: the store currency is chosen in Craft Studio.
- Every fixed photo spot in the `events` slice is `{ assetId: null | uuid, alt }` merged with `mergeFixed` / `mergeSlot`, never `mergeDeep`, and listed in `extractAssetRefs`. Why: `mergeDeep` drops a saved ID whose default is null, and usage tracking must know where a photo is used.
- A library photo reaches visitors only when `craft_assets.is_public` is true; it is set through `adminReserveAssetUpload` / `adminUpdateAsset` (`isPublic`), and `resolvePublicAssets` keeps its filter. Why: the library also holds photos the owner has not approved for the site.
- Public page bodies live in `src/components/site/pages/`, the site frame in `StorefrontShell`; routes add only `head()`/search. Why: the Studio live preview renders the same components.
- Studio preview = `StudioLivePreview` + owner-only `/studio-preview`, messages only via `src/lib/studio-preview/messages.ts`; the frame never saves. Public code that submits or signs out checks `useStudioPreview().active`. Why: previewing must never write or send.
- Photo booth shares: upload rules live only in `src/lib/booth/booth-shares.ts`; `booth_shares`, `booth_keys` and the booth bucket are touched only in `booth-shares.server.ts` (admin client); the booth key and its hash are never logged. Why: both tables have RLS on with no policies and the key is the only guard on a public upload URL.
- Craft Shop: rules (is-live, peso, totals, cart re-check) live only in `src/lib/shop/shop-rules.ts`; shop tables are read only in `src/lib/shop/*.server.ts` (admin client), and every read applies visible-or-staff, published and go-live itself; the shop cart (`shop-cart.tsx`) is separate from the project cart. Why: the shop tables have RLS on with no policies, and prices and stock must never come from the browser.
- Costing: all maths is the pure `src/lib/costing/costing.ts`; costing tables are read and written only in `costing.server.ts`, and every costing server function calls `requireCostingAccess` first. Product, order and public functions never select costing tables. Why: some staff must not see costs, and the server and editor must agree on one margin formula.
