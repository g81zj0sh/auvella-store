import { QueryClient } from "@tanstack/react-query";
import { createRouter, type AnyRouter } from "@tanstack/react-router";
import { scrollUnlessMoved } from "./lib/firstScroll";
import { routeTree } from "./routeTree.gen";

export const getRouter = () => {
  const queryClient = new QueryClient();

  const router = createRouter({
    routeTree,
    context: { queryClient },
    // v263: not the page they land on, if they have scrolled it already.
    scrollRestoration: scrollUnlessMoved((): AnyRouter => router),
    defaultPreloadStaleTime: 0,
  });

  return router;
};
