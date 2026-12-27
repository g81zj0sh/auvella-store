import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  ScriptOnce,
  Scripts,
} from "@tanstack/react-router";
import { lazy, Suspense, useEffect, useState, type ReactNode } from "react";

import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { clearMetaPixelCookies, dropHeldMetaEvents, initMetaPixel, trackMetaPageView } from "../lib/metaPixel";
import { clearKlaviyoIdentity, loadKlaviyo } from "@/lib/klaviyoOnsite";
import { clearClarity, loadClarity } from "@/lib/clarity";
import { usePreferences } from "../lib/preferences";
import { CookieConsent } from "@/components/site/CookieConsent";
import { hasMarketingConsent, onConsentChange, readConsent } from "@/lib/consent";
import { passChoiceToShopify } from "@/lib/shopifyConsent";
import { Toaster } from "sonner";
import { Header } from "@/components/site/Header";
import { Footer } from "@/components/site/Footer";
import { GlueOfferPopup } from "@/components/site/GlueOfferPopup";
import { PerkSync } from "@/components/site/PerkSync";
import { useQuickAdd } from "@/stores/quickAddStore";
import { useCartSync } from "@/hooks/useCartSync";
import { useDomTranslation } from "@/lib/preferences";
import { useCartStore } from "@/stores/cartStore";
import { installImageProtection } from "@/lib/imageProtection";
import { SALE_PHASE_ATTRIBUTE, useSalePhase } from "@/lib/blackFriday";
import { UK_DAY_ATTRIBUTE, useUkDay } from "@/lib/ukDay";
import { DELIVERY_ATTRIBUTE, drawnDelivery } from "@/lib/deliveryPrice";
import { captureCreatorRef, onCreatorRef } from "@/lib/creatorRef";
import { applyCreatorRefToCart } from "@/lib/shopify";
import { SHOP_LINKS } from "@/lib/focusStore";
import { BEFORE_WAKING_SCRIPT } from "@/lib/firstScroll";
import { OPENED_SCRIPT, startStepCounter } from "@/lib/stepCounter";
// Side-effect import: captures the session's entry path before any route renders.
import "@/lib/landing";

/* v196: the 404 was a bare screen with no way on but "Go home". It keeps the
   404 status; this just gives it the site's header, footer and somewhere to
   shop. The title comes from the root head (match._notFound), not a <title>
   here - HeadContent already prints one and React would add a second. */
/* v246 (ads chat, 1 Dec 2026, "focus the store"): the menu's links
   (lib/focusStore; v247: just Bodysuits) - Shop all, Shapewear and Bras went
   with the categories. */
const NOT_FOUND_LINKS = SHOP_LINKS;

function NotFoundComponent() {
  return (
    <div className="min-h-screen bg-white">
      <Header />
      <main className="container-px mx-auto max-w-2xl pb-24 pt-32 text-center md:pt-40">
        <p className="text-[11px] uppercase tracking-[0.18em] text-[#888888]">404</p>
        <h1 className="mt-3 font-serif text-3xl font-light text-[#0a0a0a] md:text-4xl">
          Page not found
        </h1>
        <p className="mx-auto mt-3 max-w-sm text-[13px] leading-relaxed text-[#888888]">
          This page has moved or no longer exists. Everything else is still here.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-2">
          {NOT_FOUND_LINKS.map((l) =>
            l.to === "/collections/$handle" ? (
              <Link
                key={l.handle}
                to="/collections/$handle"
                params={{ handle: l.handle }}
                className="inline-flex h-11 items-center rounded-control bg-[#0a0a0a] px-6 text-[11px] uppercase tracking-[0.18em] text-white transition-opacity hover:opacity-90"
              >
                {l.label}
              </Link>
            ) : (
              <Link
                key={l.handle}
                to="/product/$handle"
                params={{ handle: l.handle }}
                className="inline-flex h-11 items-center rounded-control bg-[#0a0a0a] px-6 text-[11px] uppercase tracking-[0.18em] text-white transition-opacity hover:opacity-90"
              >
                {l.label}
              </Link>
            ),
          )}
        </div>
        <Link
          to="/"
          className="mt-6 inline-block text-[11px] uppercase tracking-[0.18em] text-[#0a0a0a] underline underline-offset-4 hover:opacity-60"
        >
          Back to home
        </Link>
      </main>
      <Footer />
    </div>
  );
}

function ErrorComponent({ error }: { error: Error }) {
  console.error(error);
  useEffect(() => {
    console.error("Auvella root route error", {
      name: error.name,
      message: error.message,
      stack: error.stack,
      route: window.location.pathname,
    });
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          This page didn't load
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Something went wrong on our end. You can try refreshing or head back home.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            // v264: a fresh page. After a release, trying again on this one could
            // ask for the same missing file.
            onClick={() => window.location.reload()}
            className="inline-flex items-center justify-center rounded-control bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Try again
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-control border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Go home
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: ({ match }) => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      // v196: the root match carries _notFound whenever the 404 page renders.
      { title: match._notFound ? "Page not found — Auvella" : "Auvella" },
      // v256 (SEO brief 5.4, owner's yes 13 Dec 2026): bodysuits only, no size
      // claim (was "Shapewear, bras and lounge … S–4XL"). No twitter:title or
      // twitter:description here any more: X falls back to og:title/description.
      { name: "description", content: "Bodysuits built to hold where it helps and stay put all day." },
      { name: "author", content: "Auvella" },
      { property: "og:title", content: "Auvella — Built for the day, not the photo." },
      { property: "og:description", content: "Bodysuits built to hold where it helps and stay put all day." },
      { property: "og:type", content: "website" },
      // With the homepage's WebSite JSON-LD, the site name Google shows.
      { property: "og:site_name", content: "Auvella" },
      { name: "twitter:card", content: "summary_large_image" },
      { property: "og:image", content: "https://auvellawear.com/og-image.png" },
      { name: "twitter:image", content: "https://auvellawear.com/og-image.png" },
    ],
    links: [
      // v217: no preconnect to connect.facebook.net - nothing contacts Meta
      // before a cookie choice; the pixel's script loads only after Accept.
      // v205: the fonts are self-hosted (styles.css), not fonts.googleapis.com.
      { rel: "stylesheet", href: appCss },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  // v231: the Black Friday phase this page was rendered with (lib/blackFriday).
  const salePhase = useSalePhase();
  // v235: the UK date it was rendered on, for the delivery dates (lib/ukDay).
  const ukDay = useUkDay();
  return (
    <html
      lang="en"
      {...{
        [SALE_PHASE_ATTRIBUTE]: salePhase,
        [UK_DAY_ATTRIBUTE]: ukDay,
        // v273: the UK's delivery price this page was drawn with (lib/deliveryPrice).
        [DELIVERY_ATTRIBUTE]: drawnDelivery() || undefined,
      }}
    >
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        {/* v263: notes a scroll before the main script is there. */}
        <ScriptOnce>{BEFORE_WAKING_SCRIPT}</ScriptOnce>
        {/* v273: counts a visit through an ad's own link as opened. */}
        <ScriptOnce>{OPENED_SCRIPT}</ScriptOnce>
        <Scripts />
      </body>
    </html>
  );
}

/** v188: the cookies and storage the Meta pixel and klaviyo.js leave behind (v270: and Clarity). */
function clearMarketingData() {
  clearMetaPixelCookies();
  clearKlaviyoIdentity();
  clearClarity();
  // klaviyo.js's own onsite state, seen in the browser after an Accept
  // (15 Oct 2026). Logout keeps these; a withdrawal drops everything.
  const drop = (store: () => Storage, keys: string[]) => {
    for (const key of keys) {
      try {
        store().removeItem(key);
      } catch {
        /* storage can be blocked */
      }
    }
  };
  drop(() => window.localStorage, ["__kl_key", "klaviyoOnsite", "kl-post-identification-sync"]);
  // fbevents.js's referrer memo.
  drop(() => window.localStorage, ["lastExternalReferrer", "lastExternalReferrerTime"]);
  drop(() => window.sessionStorage, ["klaviyoPagesVisitCountV2", "klaviyoPagesVisitCount"]);
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  const router = useRouter();
  useCartSync();
  useDomTranslation();
  useEffect(() => {
    // Rehydrate persisted preferences after mount so SSR HTML matches the
    // initial client render (avoids hydration mismatches from currency/lang).
    void import("@/lib/preferences").then((m) => m.usePreferences.persist?.rehydrate());
    void useCartStore.persist?.rehydrate();
  }, []);
  // v192: no right-click / long-press "Save image" or dragging on photos and videos.
  useEffect(() => installImageProtection(), []);
  // v269: how far visits get, as daily totals without cookies (lib/stepCounter).
  useEffect(() => startStepCounter(router), [router]);
  /* v241: a creator's referral link (?ref=, lib/creatorRef) - read during the
     first browser render, before anything can tidy the URL, and after every
     page change; kept in memory only. A bag that already has a Shopify cart
     gets the attribute straight away; a new cart gets it when it's made. */
  useState(() => {
    if (typeof window !== "undefined") captureCreatorRef(window.location.search);
    return null;
  });
  useEffect(() => {
    const apply = () => void applyCreatorRefToCart(useCartStore.getState().cartId);
    const offRef = onCreatorRef(apply);
    const offCart = useCartStore.subscribe((state, prev) => {
      if (state.cartId !== prev.cartId) apply();
    });
    const offNav = router.subscribe("onResolved", () => captureCreatorRef(window.location.search));
    apply();
    return () => {
      offRef();
      offCart();
      offNav();
    };
  }, [router]);
  useEffect(() => {
    // The Meta pixel is non-essential tracking, so it may not load until the
    // visitor has agreed — nothing fires on an unanswered or declined banner.
    // Accepting starts it immediately without a reload.
    let unsubscribeRouter: (() => void) | undefined;

    const start = () => {
      if (unsubscribeRouter) return;
      initMetaPixel();
      // Klaviyo bag tracking (v186) sits behind the same consent.
      loadKlaviyo();
      // v270: recordings and heatmaps, under the same consent.
      loadClarity();
      unsubscribeRouter = router.subscribe("onResolved", () => {
        trackMetaPageView();
        loadClarity();
      });
    };

    if (hasMarketingConsent()) start();
    // v188: after a decline none of the tags' cookies should be here. Also
    // catches one a tag re-wrote while the withdrawal reload was under way.
    else if (readConsent() === "declined") clearMarketingData();

    // Market: the server rendered GB prices. If this shopper's country is
    // anything else - or changes - refetch everything in their market.
    let lastCountry = "GB";
    const syncMarket = () => {
      const code = usePreferences.getState().shippingCountry?.code ?? "GB";
      if (code === lastCountry) return;
      lastCountry = code;
      // Zustand notifies subscribers before persist writes to localStorage,
      // and the request layer reads the country from there - so refetch on
      // the next tick, or it asks Shopify for the OLD market (QA 28 Sept).
      setTimeout(() => {
        /* v266: a question already on its way was asked for the old market, and
           invalidateQueries doesn't repeat it: a shopper abroad who had just
           landed on a bodysuit kept converted UK prices in "You may also like"
           ($44.44 for $46.00). So its answer counts as old the moment it's in.
           Not cancelled: the page that waits for it would get an error instead. */
        for (const query of queryClient.getQueryCache().findAll({ fetchStatus: "fetching" })) {
          if (query.state.data !== undefined && query.isActive()) continue; // repeated below
          const again = () =>
            void queryClient.invalidateQueries({ queryKey: query.queryKey, exact: true });
          query.promise?.then(again, again);
        }
        void queryClient.invalidateQueries();
      }, 0);
    };
    syncMarket();
    const unsubscribePrefs = usePreferences.subscribe(syncMarket);
    const unsubscribeConsent = onConsentChange((state) => {
      // v220: Shopify's checkout gets the choice too (lib/shopifyConsent).
      const passed = state ? passChoiceToShopify(state) : Promise.resolve();
      if (state === "accepted") start();
      if (state !== "declined") return;
      // v213: nothing held from before the answer ever goes out.
      dropHeldMetaEvents();
      // v188: a yes taken back via Cookie settings. fbevents.js and klaviyo.js
      // can't be unloaded, so clear what they stored and reload once - the
      // fresh page never injects them. If nothing started on this page (a
      // first decline, or declining again) there is nothing to unload.
      clearMarketingData();
      // klaviyo.js can also arrive without start() (a bag add or signup after
      // an Accept in another tab), so go by what's actually on the page.
      // v220: once Shopify has the decline, so checkout hears it too.
      if (unsubscribeRouter || window.fbq || window.klaviyo) void passed.then(() => window.location.reload());
    });

    return () => {
      unsubscribePrefs();
      unsubscribeConsent();
      unsubscribeRouter?.();
    };
  }, [router]);
  return (
    <QueryClientProvider client={queryClient}>
      <Outlet />
      <GlobalQuickAdd />
      <GlueOfferPopup />
      <PerkSync />
      <CookieConsent />
      <Toaster position="top-center" />
    </QueryClientProvider>
  );
}


/* v205: quick add is its own chunk, warmed once the page is idle and mounted
   from the first time it opens - not part of the main bundle. Closed, it
   rendered nothing, so the page is the same. */
const loadQuickAdd = () => import("@/components/site/QuickAddSheet");
const QuickAddSheet = lazy(() =>
  loadQuickAdd().then(
    (m) => ({ default: m.QuickAddSheet }),
    // A failed download (bad signal, or a page left open across a deploy)
    // must not take the page down: quick add just doesn't open.
    () => ({ default: () => null }),
  ),
);

function GlobalQuickAdd() {
  const product = useQuickAdd((s) => s.product);
  const color = useQuickAdd((s) => s.color);
  const open = useQuickAdd((s) => s.open);
  const setOpen = useQuickAdd((s) => s.setOpen);
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    if (open) setMounted(true);
  }, [open]);
  useEffect(() => {
    const warm = () => void loadQuickAdd().catch(() => {});
    if (typeof window.requestIdleCallback === "function") {
      const id = window.requestIdleCallback(warm, { timeout: 3000 });
      return () => window.cancelIdleCallback(id);
    }
    const t = setTimeout(warm, 1500);
    return () => clearTimeout(t);
  }, []);
  if (!mounted && !open) return null;
  return (
    <Suspense fallback={null}>
      <QuickAddSheet product={product} color={color} open={open} onOpenChange={setOpen} />
    </Suspense>
  );
}
