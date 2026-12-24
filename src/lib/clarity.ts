import { hasMarketingConsent, readConsent } from "@/lib/consent";

/*
 * v270 (owner's brief, 24 Dec 2026): Microsoft Clarity - recordings of visits
 * and heatmaps, to see how people use the shop.
 *
 * - The root loads it after an Accept, only on the live shop: nothing of it
 *   before the choice and nothing after a Decline. Elsewhere (previews, a
 *   developer's PC) the console says what would have happened.
 * - A visit is one recording over several pages, so Clarity keeps its two
 *   cookies, _clck and _clsk. `ad_Storage` stays "denied": it doesn't fetch
 *   Microsoft's advertising ID then.
 * - What a recording shows is marked in the pages. Clarity itself hides
 *   numbers, email addresses and whatever is typed; `data-clarity-unmask` is on
 *   prices and sizes, `data-clarity-mask` on anything that shows a person's
 *   name, address, email or order. The address of a tapped link is noted
 *   whatever the marks say: links with an order in them are buttons
 *   (routes/tracking).
 * - For what is typed Clarity sends dots, but beside them a short code worked out
 *   from it: enough to find a short order number again. It leaves that out for a
 *   field it takes for a secret one, by words such as "hidden" in its attributes:
 *   `data-clarity-typed="hidden"` is on every text field.
 */

const PROJECT_ID = "zxxcbqcoc3";
const LIVE_HOST = "auvellawear.com";

/** Until Clarity's script is there, a stand-in that keeps the calls in `q`. */
type Clarity = ((...args: unknown[]) => void) & { q?: unknown[]; t?: boolean; v?: string };

declare global {
  interface Window {
    clarity?: Clarity;
  }
}

/** Landed from a Meta ad. Kept in this page's memory only. */
const fromMetaAd = typeof window !== "undefined" && /[?&]fbclid=/.test(window.location.search);

let started = false;

const isLiveSite = () => window.location.hostname === LIVE_HOST;

/** Safe to call repeatedly. Only ever called once a visitor has accepted. */
export function loadClarity(): void {
  if (typeof window === "undefined" || started || !hasMarketingConsent()) return;
  // Back from Shopify's sign-in, its one-time code is in the address: from the next page on.
  if (window.location.pathname.startsWith("/account/callback")) return;
  started = true;
  if (!isLiveSite()) {
    console.debug(`[clarity] not the live site, so not loaded. Would load: ${PROJECT_ID}`);
    return;
  }
  for (const tap of ["click", "contextmenu"]) window.addEventListener(tap, keepWordsBack, true);
  // Microsoft's own snippet, transcribed.
  const stub: Clarity = (...args) => void (stub.q ??= []).push(args);
  window.clarity ??= stub;
  const script = document.createElement("script");
  script.async = true;
  script.src = `https://www.clarity.ms/tag/${PROJECT_ID}`;
  document.head.appendChild(script);
  window.clarity("consentv2", { ad_Storage: "denied", analytics_Storage: "granted" });
  if (fromMetaAd) window.clarity("set", "landing_source", "meta_ad");
  // A yes taken back in another tab ends the recording in this one too.
  window.addEventListener("storage", stopIfDeclined);
  // Also if this page slept meanwhile (Back from checkout): Clarity wakes up with it.
  window.addEventListener("pageshow", (event) => {
    if (event.persisted) setTimeout(stopIfDeclined, 0);
  });
}

/*
 * With each tap Clarity also notes the first words inside whatever was tapped,
 * and hides them only if that itself is marked. A tap beside something hidden,
 * on the box around it, would give it away: for Clarity such a box has no words.
 * (It listens on the document: this comes before it, and ends right after it.)
 */
function keepWordsBack(event: Event): void {
  const tapped = event.target;
  if (!(tapped instanceof Element) || !tapped.querySelector('[data-clarity-mask="true"]')) return;
  const end = () => void Reflect.deleteProperty(tapped, "textContent");
  Object.defineProperty(tapped, "textContent", {
    configurable: true,
    get: () => "",
    set: (text: string) => {
      end();
      tapped.textContent = text;
    },
  });
  document.addEventListener(event.type, end, { capture: true, once: true });
}

function stopIfDeclined(): void {
  if (readConsent() !== "declined") return;
  clearClarity();
  // A quarter of a second after a change of page Clarity starts afresh: not then either.
  setTimeout(clearClarity, 300);
}

/** A step to find recordings by: add_to_cart, checkout_click, size_selected, size_guide_open. */
export function clarityEvent(name: string): void {
  if (!started || readConsent() === "declined") return;
  if (!isLiveSite()) {
    console.debug(`[clarity] not the live site. Would note: ${name}`);
    return;
  }
  try {
    window.clarity?.("event", name);
  } catch {
    /* a recording must never break the shop */
  }
}

/**
 * After a Decline: the recording ends and what Clarity keeps in the browser
 * goes. (Its own "consent: false" would start again without cookies a moment
 * later; the owner's brief says nothing after a Decline.)
 */
export function clearClarity(): void {
  try {
    const clarity = window.clarity;
    if (clarity?.v) {
      // Its goodbye message would go out after the Decline: that one is dropped.
      const { sendBeacon } = navigator;
      navigator.sendBeacon = () => true;
      try {
        clarity("stop");
      } finally {
        navigator.sendBeacon = sendBeacon;
      }
    } else if (clarity) {
      // Its script is still on the way: it finds nothing to start.
      clarity.q = [];
      clarity.t = true;
    }
  } catch {
    /* the root reloads the page anyway */
  }
  const gone = "expires=Thu, 01 Jan 1970 00:00:00 GMT; max-age=0; path=/";
  for (const name of ["_clck", "_clsk"]) {
    document.cookie = `${name}=; ${gone}`;
    if (isLiveSite()) document.cookie = `${name}=; ${gone}; domain=.${LIVE_HOST}`;
  }
  try {
    window.sessionStorage.removeItem("_cltk");
  } catch {
    /* storage can be blocked */
  }
}
