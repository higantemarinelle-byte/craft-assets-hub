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
