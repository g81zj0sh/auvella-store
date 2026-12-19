/*
 * Edge HTML cache (v196).
 *
 * The live audit (16 Oct 2026) caught Cloudflare "error code: 1102" (Worker
 * exceeded resource limits) on up to 1 in 5 page loads while traffic was
 * heavy. Every page is server-rendered, and a render costs real CPU and
 * memory (a collection page pulls ~100 products of data). The rendered HTML
 * doesn't depend on the visitor - the server reads no cookies or headers and
 * always renders the default GB market; the browser personalises market,
 * currency and bag after it loads - so one render can serve everyone for a
 * few minutes. Pages come from Cloudflare's edge cache instead of being
 * rendered for every visitor.
 *
 * Safety:
 *  - The key carries the build id, so a new deploy never serves HTML that
 *    points at the previous build's hashed /assets (they 404 once it ships).
 *  - Only 200 text/html without Set-Cookie is stored: never errors, 404s,
 *    redirects, server functions or anything personal. v263: and only a page
 *    that says it has all its products and prices (storeWhen, below).
 *  - Browsers are told not to keep their own copy, so they always come back.
 *  - Ad and email tracking params don't split the cache (they don't change
 *    the HTML); every other param does.
 */

import type { ShopifyProduct } from "@/lib/shopify";

declare const __AUVELLA_BUILD_ID__: string | undefined;

/** How long a rendered page is reused at the edge. Prices, stock and copy
 *  changes reach shoppers within this window. */
export const EDGE_TTL_SECONDS = 300;

/** Per-build id baked in by vite.config.ts; null when missing (then: no cache). */
export const BUILD_ID: string | null =
  typeof __AUVELLA_BUILD_ID__ === "string" && __AUVELLA_BUILD_ID__ ? __AUVELLA_BUILD_ID__ : null;

const TRACKING_PARAM =
  /^(?:utm_[a-z0-9_]+|fbclid|gclid|gbraid|wbraid|dclid|msclkid|ttclid|twclid|li_fat_id|_kx|mc_cid|mc_eid|igshid|srsltid|_gl)$/i;

/** GET page requests only: no server functions, API calls or files. */
export function isCacheableRequest(request: Request, url: URL): boolean {
  if (request.method !== "GET") return false;
  const path = url.pathname;
  if (path.startsWith("/_serverFn") || path.startsWith("/api/")) return false;
  // Anything that looks like a file (sitemap.xml, robots.txt, assets) renders
  // as is; only extension-less page routes are cached.
  const last = path.slice(path.lastIndexOf("/") + 1);
  if (last.includes(".")) return false;
  const accept = request.headers.get("accept");
  if (accept && !accept.includes("text/html") && !accept.includes("*/*")) return false;
  return true;
}

/** The cache key: same origin, a path no route uses, the build id, the page
 *  path and its non-tracking params in a fixed order. v231: `phase` (the
 *  Black Friday switch, lib/blackFriday) keeps one copy per phase, so no page
 *  rendered before a switch is served after it. */
export function edgeCacheKey(url: URL, buildId: string | null = BUILD_ID, phase?: string): string | null {
  if (!buildId) return null;
  const params = [...url.searchParams]
    .filter(([name]) => !TRACKING_PARAM.test(name))
    .sort(([a, av], [b, bv]) => (a < b ? -1 : a > b ? 1 : av < bv ? -1 : av > bv ? 1 : 0));
  const query = new URLSearchParams(params).toString();
  const segment = phase ? `/${encodeURIComponent(phase)}` : "";
  return `${url.origin}/__edge/${encodeURIComponent(buildId)}${segment}${url.pathname}${query ? `?${query}` : ""}`;
}

/** Only complete, impersonal HTML pages are stored. */
export function isCacheableResponse(response: Response): boolean {
  if (response.status !== 200) return false;
  if (response.headers.has("set-cookie")) return false;
  return (response.headers.get("content-type") ?? "").includes("text/html");
}

/*
 * v263: a page says itself whether it may be stored. When Shopify is slow or
 * down for a moment, the loaders go on without its answer and the browser asks
 * again: right for that one visitor, but not a page to give everyone for the next
 * five minutes. So every route that may be stored tells, in its `headers` option
 * (which only runs on the server), whether its products, their prices and the
 * rest of its data all came. The answer is a response header that never leaves
 * the Worker. A route that says nothing (account, favourites, tracking) is
 * never stored.
 */
const WHOLE_HEADER = "x-auvella-whole";

/** For a route's `headers`: has this page got everything it should show? */
export function storeWhen(whole: boolean): Record<string, string> {
  return { [WHOLE_HEADER]: whole ? "1" : "0" };
}

/** What the page's route said: whole, not whole, or (null) nothing. */
export function isWhole(response: Response): boolean | null {
  const said = response.headers.get(WHOLE_HEADER);
  return said === null ? null : said === "1";
}

/** Every one of these products has a price to show, in every size and colour. */
export function allPriced(products: readonly ShopifyProduct[]): boolean {
  const priced = (money: { amount: string } | null | undefined) =>
    Number.parseFloat(money?.amount ?? "") > 0;
  return products.every(
    ({ node }) =>
      priced(node.priceRange?.minVariantPrice) &&
      node.variants.edges.length > 0 &&
      node.variants.edges.every((v) => priced(v.node.price)),
  );
}

/**
 * The copy stored at the edge, kept for EDGE_TTL_SECONDS. v263: read to its end
 * first. Null when it isn't all there: cut off on the way, or with a part that
 * failed on the server (React leaves "<!--$!-->" in its place and the browser
 * draws it).
 */
export async function forEdge(response: Response): Promise<Response | null> {
  const html = await response.text();
  if (!html.trimEnd().endsWith("</html>") || html.includes("<!--$!-->")) return null;
  const stored = new Response(html, response);
  stored.headers.delete(WHOLE_HEADER);
  stored.headers.set("Cache-Control", `public, max-age=${EDGE_TTL_SECONDS}`);
  // A stored page is sent in one piece, and Chrome can't read any of it (zstd)
  // until most of it has come: on a slow line it asked for the styles a third of
  // a second later than on a page that is still being built. So a header names
  // them, and the browser asks for them before it has read a word.
  const styles = html.match(/<link rel="stylesheet" href="(\/[^"]+)"/)?.[1];
  if (styles) stored.headers.set("Link", `<${styles}>; rel=preload; as=style`);
  return stored;
}

/** What the shopper's browser gets: never reused without asking again. */
export function forBrowser(response: Response, state: "HIT" | "MISS" | "BYPASS"): Response {
  const out = new Response(response.body, response);
  out.headers.set("Cache-Control", "no-cache");
  out.headers.delete("Age");
  out.headers.delete(WHOLE_HEADER);
  out.headers.set("x-auvella-cache", state);
  return out;
}

/** An answer that was never for the store (an error, a 404, a HEAD), without the route's word on it. */
export function unmarked(response: Response): Response {
  if (!response.headers.has(WHOLE_HEADER)) return response;
  const out = new Response(response.body, response);
  out.headers.delete(WHOLE_HEADER);
  return out;
}
