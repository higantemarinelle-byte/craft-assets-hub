// The published theme, asked for once per page load and shared by the server
// and the browser. The server needs it before it draws: without it, the first
// HTML carries the code defaults (the old printing shop) and search engines
// and link previews read those.

import { queryOptions, type QueryClient } from "@tanstack/react-query";
import { getPublishedTheme } from "./theme.functions";
import { themeQueryKeys } from "./theme-query-keys";

export const publishedThemeQuery = queryOptions({
  queryKey: themeQueryKeys.published,
  // The server reports a failure as an answer. Thrown here, it leaves the last
  // good theme in place; stored, it would put the code defaults on the page.
  queryFn: async () => {
    const answer = await getPublishedTheme();
    if (answer.status === "error") throw new Error("The published theme did not load");
    return answer;
  },
});

/** How long a page may wait for the theme before it is drawn with the defaults. */
export const THEME_WAIT_MS = 2000;

/** Puts the published theme in the cache. Never throws and never holds a page
 *  for longer than `waitMs`: without an answer the page uses the defaults and
 *  the browser asks again. */
export async function preloadPublishedTheme(
  queryClient: QueryClient,
  waitMs = THEME_WAIT_MS,
): Promise<void> {
  if (queryClient.getQueryData(publishedThemeQuery.queryKey)) return;
  let timer: ReturnType<typeof setTimeout> | undefined;
  await Promise.race([
    queryClient.ensureQueryData(publishedThemeQuery).then(
      () => undefined,
      () => undefined,
    ),
    new Promise<void>((done) => {
      timer = setTimeout(done, waitMs);
    }),
  ]);
  clearTimeout(timer);
}
