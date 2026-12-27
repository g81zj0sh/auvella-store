import "./lib/error-capture";
import { installCatalogTables } from "./lib/catalogTables";
import { FULL_CATALOG_TABLES } from "./lib/catalogTablesFull";

import { consumeLastCapturedError } from "./lib/error-capture";
import { renderErrorPage } from "./lib/error-page";
import { legacyRedirect } from "./lib/legacyRedirects";
import { FOCUS_COLLECTION_PATH, focusCollectionRedirect } from "./lib/focusStore";
import { adLandingTarget, canSwapAddress, withAddressSwap } from "./lib/adLanding";
import { withTopSlider } from "./lib/topSliderServer";
import { productViews } from "./lib/productViewsApi";
import { countryApi } from "./lib/countryApi";
import { deliveryApi, primeHomeDelivery } from "./lib/deliveryPriceServer";
import { primeReviews, productPageHandle, reviewsApi } from "./lib/reviewsServer";
import { countSteps } from "./lib/stepCounterApi";
import { stepReport } from "./lib/stepReport";
import { workerBindings, workerWaitUntil } from "./lib/workerEnv";
import { serveMedia } from "./lib/videoRange";
import {
  BUILD_ID,
  edgeCacheKey,
  forBrowser,
  forEdge,
  isCacheableRequest,
  isCacheableResponse,
  isWhole,
  unmarked,
} from "./lib/edgeCache";
import { salePhaseAt } from "./lib/blackFriday";
import { ukDayOf } from "./lib/ukDay";

// v205: every server render sees the full catalogue tables (lib/catalogTables).
installCatalogTables(FULL_CATALOG_TABLES);

/** Cloudflare's per-colo edge cache; absent outside Workers (Node, tests). */
function edgeCache(): Cache | null {
  try {
    const c = (globalThis as unknown as { caches?: { default?: Cache } }).caches?.default;
    return c ?? null;
  } catch {
    return null;
  }
}

type ServerEntry = {
  fetch: (request: Request, env: unknown, ctx: unknown) => Promise<Response> | Response;
};

let serverEntry: ServerEntry | undefined;

/** The app's page handler. Each visit loads it itself until one has finished
 *  (a repeat import is cheap). Only the finished handler is kept, never a
 *  promise another visit started (v259, see ensureTable in lib/reviewsServer). */
async function getServerEntry(): Promise<ServerEntry> {
  if (serverEntry) return serverEntry;
  const m = await import("@tanstack/react-start/server-entry");
  serverEntry = (m.default ?? m) as ServerEntry;
  return serverEntry;
}

// h3 swallows in-handler throws into a normal 500 Response with body
// {"unhandled":true,"message":"HTTPError"} — try/catch alone never fires for those.
async function normalizeCatastrophicSsrResponse(response: Response): Promise<Response> {
  if (response.status < 500) return response;
  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.includes("application/json")) return response;

  const body = await response.clone().text();
  if (!body.includes('"unhandled":true') || !body.includes('"message":"HTTPError"')) {
    return response;
  }

  console.error(consumeLastCapturedError() ?? new Error(`h3 swallowed SSR error: ${body}`));
  return new Response(renderErrorPage(), {
    status: 500,
    headers: { "content-type": "text/html; charset=utf-8" },
  });
}

/** A page is out some hundredths of a second after its first word. */
const KEEP_AFTER_MS = 250;

/**
 * Stores a page in the edge cache once it has gone to its visitor. v263: handed
 * to waitUntil, or Cloudflare ends the visit, and this with it, as soon as the
 * page is sent. nitro hangs waitUntil on the request and not on `ctx`, where this
 * used to look (lib/workerEnv). So the homepage, the collection, the info pages
 * and the blog were never kept, and a product page only when its reviews' own
 * work held the visit open for long enough.
 */
function keepPage(cache: Cache, key: string, page: Response, source: Request, ctx: unknown) {
  // Not at once: reading the copy pulls the whole page out of the render in one
  // go, and then its visitor gets it in one piece too (see forBrowser).
  const job = new Promise((gone) => setTimeout(gone, KEEP_AFTER_MS))
    .then(() => forEdge(page))
    .then((whole) => {
      if (whole) return cache.put(key, whole);
      console.warn("page not stored: not all of it came", key);
    })
    .catch((error) => {
      // A visitor who leaves half-way ends the render: nothing to keep.
      if (!source.signal?.aborted) console.error("edge cache write failed", error);
    });
  workerWaitUntil(source, ctx)?.(job);
}

/** A page: a recent render from the edge cache, or a fresh one. `source` is
 *  the request as it arrived (bindings ride on it) when `request` is a rewrite. */
async function renderPage(request: Request, env: unknown, ctx: unknown, source: Request = request): Promise<Response> {
  // v196: reuse a recent render from the edge (lib/edgeCache) - most
  // visitors then cost no render at all, which is what kept tipping the
  // Worker over its resource limits (Cloudflare 1102) under load.
  const url = new URL(request.url);
  const isPage = isCacheableRequest(request, url);
  const cache = isPage ? edgeCache() : null;
  // v231: one copy per Black Friday phase (lib/blackFriday). v235: and per
  // UK day, so no page shows yesterday's delivery dates (lib/ukDay).
  const now = Date.now();
  const key = cache ? edgeCacheKey(url, BUILD_ID, `${salePhaseAt(now)}~${ukDayOf(now)}`) : null;
  if (cache && key) {
    try {
      const hit = await cache.match(key);
      if (hit) return forBrowser(hit, "HIT");
    } catch (error) {
      console.error("edge cache read failed", error);
    }
  }

  // v210: a product page renders with its reviews (lib/reviewsServer). v273: and
  // every page with the UK's delivery price (lib/deliveryPriceServer).
  const reviewHandle = productPageHandle(url);
  const waitUntil = workerWaitUntil(source, ctx);
  const [delivery] = await Promise.all([
    isPage ? primeHomeDelivery(url, waitUntil) : null,
    reviewHandle ? primeReviews(reviewHandle, workerBindings(source, env), waitUntil) : null,
  ]);

  const handler = await getServerEntry();
  const response = await normalizeCatastrophicSsrResponse(
    await handler.fetch(request, env, ctx),
  );

  if (!cache || !key || !isCacheableResponse(response)) return unmarked(response);
  // v263: only a page with all its products and prices is kept for everyone.
  const whole = isWhole(response) && delivery !== null;
  if (!whole) {
    if (whole === false)
      console.warn("page not stored: some of its data didn't load", url.pathname);
    return forBrowser(response, "BYPASS");
  }
  try {
    keepPage(cache, key, response.clone(), source, ctx);
  } catch (error) {
    console.error("edge cache write failed", error);
  }
  return forBrowser(response, "MISS");
}

export default {
  async fetch(request: Request, env: unknown, ctx: unknown) {
    try {
      // v237: the visitor's country from Cloudflare (lib/countryApi), in
      // place of the browser asking ipapi.co.
      const country = countryApi(request, new URL(request.url));
      if (country) return country;
      // v273: what Shopify charges to send one bodysuit to a country.
      const delivery = await deliveryApi(request, new URL(request.url), ctx);
      if (delivery) return delivery;
      // v208: "people viewed this in the last 24 hours" counts (D1).
      const views = await productViews(request, new URL(request.url), env);
      if (views) return views;
      // v210: a product's reviews, parsed and cached (lib/reviewsServer).
      const reviews = await reviewsApi(request, new URL(request.url), env, ctx);
      if (reviews) return reviews;
      // v269: the step counter, and the owner's private page with its totals.
      const steps =
        (await countSteps(request, new URL(request.url), env)) ??
        (await stepReport(request, new URL(request.url), env));
      if (steps) return steps;

      // Old Shopify-theme URLs the www host forwards here (v186) go on before
      // the router, which would 404 them. Static files are served before the
      // Worker runs, and /_serverFn/* (POST, too) matches no rule.
      if (request.method === "GET" || request.method === "HEAD") {
        const url = new URL(request.url);
        // Videos, answered in byte ranges so iPhone Safari plays them (v198).
        const media = await serveMedia(request, url, env);
        if (media) return media;

        const legacy = legacyRedirect(url);
        if (legacy) {
          // v207: an ad click on /products/<handle> skips the redirect's round
          // trip; the page swaps its own address bar (lib/adLanding).
          const inPlace = adLandingTarget(url, legacy.location);
          if (inPlace) {
            const target = new Request(new URL(legacy.location, url.origin), request);
            const page = await renderPage(target, env, ctx, request);
            if (canSwapAddress(page)) return withAddressSwap(withTopSlider(page, inPlace, request), inPlace);
            // A 404, error or redirect: answer exactly as before, with the 301.
            void page.body?.cancel().catch(() => {});
          }
          return new Response(null, {
            status: legacy.status,
            headers: { Location: legacy.location },
          });
        }

        // v246 (ads chat, 1 Dec 2026): bodysuits plus two fixes for now. Any
        // other collection is a TEMPORARY redirect to Bodysuits, query kept -
        // the categories may come back (lib/focusStore).
        const focus = focusCollectionRedirect(url);
        if (focus) {
          // v256 (SEO brief 5.7): the Bodysuits page under another spelling
          // (/collections/bodysuits/, /Collections/Bodysuits) is the same
          // page: permanent. Other collections stay TEMPORARY (302) while the
          // bodysuits-only focus lasts.
          const same = url.pathname.replace(/\/+$/, "").toLowerCase() === FOCUS_COLLECTION_PATH;
          return new Response(null, { status: same ? 301 : 302, headers: { Location: focus } });
        }
        // v256 (SEO brief 5.7): any other trailing slash is one permanent
        // redirect to the same path without it, query kept (the router
        // answered 307). After the old-theme redirects above, so /blogs/news/
        // still goes straight to /blog and the cart and checkout links to www
        // stay as they are.
        if (
          url.pathname.length > 1 &&
          url.pathname.endsWith("/") &&
          !url.pathname.startsWith("/_serverFn") &&
          !url.pathname.startsWith("/api/")
        ) {
          // One leading slash only: a Location of "//other.site" would send
          // people to another site.
          const bare = url.pathname.replace(/\/+$/, "").replace(/^\/+/, "/") || "/";
          return new Response(null, { status: 301, headers: { Location: `${bare}${url.search}` } });
        }
      }
      // v262: the "Normal top / Bodysuit" slider, open for its countries.
      return withTopSlider(await renderPage(request, env, ctx), new URL(request.url).pathname, request);
    } catch (error) {
      console.error(error);
      return new Response(renderErrorPage(), {
        status: 500,
        headers: { "content-type": "text/html; charset=utf-8" },
      });
    }
  },
};
