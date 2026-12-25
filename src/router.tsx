import { QueryClient } from "@tanstack/react-query";
import { createRouter, type AnyRouter } from "@tanstack/react-router";
import { scrollUnlessMoved } from "./lib/firstScroll";
import { withstandTranslation } from "./lib/translatedPage";
import { routeTree } from "./routeTree.gen";

export const getRouter = () => {
  // v267: in the browser, before the page wakes up.
  withstandTranslation();
  const queryClient = new QueryClient();

  const router = createRouter({
    routeTree,
    context: { queryClient },
    // v263: not the page they land on, if they have scrolled it already.
    scrollRestoration: scrollUnlessMoved((): AnyRouter => router),
    defaultPreloadStaleTime: 0,
    // v263: how long a page they left is kept for Back, 5 minutes more than the
    // router's own 5. It counts from when the page was made, and one from the
    // edge store (lib/edgeCache) can be 5 minutes old already: Back would wait
    // for Shopify again.
    defaultGcTime: 10 * 60_000,
  });

  return router;
};
