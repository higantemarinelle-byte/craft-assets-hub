import { QueryClient, dehydrate, hydrate } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { routeTree } from "./routeTree.gen";

export const getRouter = () => {
  const queryClient = new QueryClient();

  const router = createRouter({
    routeTree,
    context: { queryClient },
    // What the server loaded travels with the page, so the browser's first
    // draw matches the server's. Without it React throws the page away and
    // draws it again (error 418 on every shop page).
    dehydrate: () => ({ queries: JSON.stringify(dehydrate(queryClient)) }),
    hydrate: ({ queries }: { queries: string }) => hydrate(queryClient, JSON.parse(queries)),
    scrollRestoration: true,
    defaultPreloadStaleTime: 0,
  });

  return router;
};
