import type { AnyRouter } from "@tanstack/react-router";
import { onConsentChange } from "@/lib/consent";
import { creatorRef } from "@/lib/creatorRef";
import { perkKindOf } from "@/lib/perks";

/*
 * Step counter (v269, owner, 24 Dec 2026): how far visits get, and where people
 * leave. The server keeps daily totals only (lib/stepCounterApi); the owner
 * reads them on a private page (lib/stepReport).
 *
 * A visit lives in this page's memory: no cookie, no storage, no visitor ID. It
 * starts when the page opens and ends when it's closed or reloaded; back on an
 * open page after half an hour is a new one. Every step counts once per visit,
 * and once per visit for its product.
 *
 * Nothing is sent before a real scroll, tap or key press, which keeps robots
 * out. Nor from previews and this PC (they log what they would send), nor for a
 * visit opened with ?test=1.
 *
 * The shop never waits for it: messages go out by sendBeacon, and anything that
 * goes wrong in here stays in here. A message that gets lost isn't sent again:
 * better one visit too few than one counted twice.
 *
 * v273 (owner, 27 Dec 2026): a visit through an ad's own link (?ref=ad-...) also
 * counts "opened", without waiting for a touch (OPENED_SCRIPT), and "on" at the
 * first touch. The two together say how many of them never touched it.
 *
 * v280 (31 Dec 2026): it also counts whether the page was still in front of them
 * after 3, 10 and 30 seconds, and their answer to the cookie question. Each goes out
 * the moment it happens: an app's own browser may close without telling the page.
 */

declare global {
  interface Window {
    /** Counts this visit through an ad's link as opened; there for no other visit. */
    __countOpened?: () => void;
    /** v280: counts one more step of such a visit, at once and only once. */
    __countAdStep?: (step: "accept" | "decline") => void;
  }
}

/** At the end of every page's HTML (routes/__root), so that it counts whoever is
    gone again before the main script is there. Only once the page can be seen: not
    while a browser prepares it, or in a tab nobody has looked at yet. v280: from then
    on a clock runs, but only while the page is in front of them. */
export const OPENED_SCRIPT = `(function(w,d){try{
var q=new URLSearchParams(location.search),ref=(q.get("ref")||"").trim().toLowerCase();
if(!/^ad-[a-z0-9_-]{1,27}$/.test(ref)||q.get("test")==="1"||navigator.webdriver)return;
var began=0,counted,todo,seen,since=0,away,timer;
function count(){try{
var steps=[].slice.call(arguments).filter(function(s){return !counted[s]&&(counted[s]=1)}).map(function(s){return [s,""]});
if(!steps.length)return;
var m=JSON.stringify({age:Math.max(0,Math.round((Date.now()-began)/1000)),device:matchMedia("(pointer: coarse)").matches?"phone":"computer",from:"ref:"+ref,steps:steps});
if(location.hostname!=="auvellawear.com")console.debug("[step counter] not the live site. Would send: "+m);
else if(!(navigator.sendBeacon&&navigator.sendBeacon("/api/steps",m)))fetch("/api/steps",{method:"POST",body:m,keepalive:true}).catch(function(){})
}catch(e){}}
function wait(){clearTimeout(timer);if(todo.length)timer=setTimeout(function(){
if(d.visibilityState==="visible"){count("stay"+todo.shift());wait()}
},todo[0]*1000-seen-(Date.now()-since))}
w.__countOpened=function(){began=since=Date.now();counted={};todo=[3,10,30];seen=0;count("opened","timed");wait()};
w.__countAdStep=count;
function look(e){
var now=Date.now(),front=d.visibilityState==="visible"&&!(e&&e.type==="pagehide");
if(front&&!since){if(!began)return w.__countOpened();if(now-away>18e5)todo=[];since=now;wait()}
else if(!front&&since){clearTimeout(timer);seen+=now-since;since=0;away=now}
}
d.addEventListener("visibilitychange",look);
w.addEventListener("pagehide",look);w.addEventListener("pageshow",look);look()
}catch(e){}})(window,document)`;

export type Step = "page" | "product" | "size" | "added" | "bag" | "checkout" | "on";
/** The page they were on, and how much of it they saw: 0, 25, 50, 75 or 100. */
type Left = [page: string, depth: number];

const LIVE_HOST = "auvellawear.com";
const ADDRESS = "/api/steps";
const AWAY_MS = 30 * 60 * 1000;
/** What happens within a few seconds goes out together. */
const FIRST_MS = 1000;
const NEXT_MS = 5000;
/** Checkout takes a moment to open. A tap in the meantime isn't "still shopping". */
const CHECKOUT_MS = 30 * 1000;

/** How this visit began; null for one that isn't counted (and on the server). */
const landing = (() => {
  if (typeof window === "undefined") return null;
  try {
    const query = new URLSearchParams(window.location.search);
    if (query.get("test") === "1" || navigator.webdriver) return null;
    return {
      from: cameFrom(query, document.referrer, navigator.userAgent),
      // Tablets count as phones: they're held and tapped too.
      device: window.matchMedia("(pointer: coarse)").matches ? "phone" : "computer",
    };
  } catch {
    return null;
  }
})();

/** They scrolled, tapped or typed. Until then nothing leaves this page. */
let person = false;
let began = 0;
/** Back on a page left open for half an hour: a new visit, once they touch it. */
let returned = false;
const reachedSoFar = new Set<string>();
let unsent: [Step, string][] = [];
/** Where the server has them leaving so far. Going on after that moves it. */
let sentLeft: Left | undefined;
let from: string | undefined;
let page = "";
/** The lowest point of this page they've seen, in pixels: it can still grow. */
let lowest = 0;
let checkoutAt = 0;
let hiddenAt = 0;
let sending: ReturnType<typeof setTimeout> | undefined;
let looking: ReturnType<typeof setTimeout> | undefined;

/** Instagram, TikTok, Google, Facebook, ChatGPT, direct or "other". */
export function cameFrom(query: URLSearchParams, referrer: string, userAgent: string): string {
  // Inside an app's own browser, that app is where they came from.
  if (/Instagram/i.test(userAgent)) return "instagram";
  if (/musical_ly|BytedanceWebview|TikTok/i.test(userAgent)) return "tiktok";
  if (/FBAN|FBAV|FB_IAB/.test(userAgent)) return "facebook";
  let host = "";
  try {
    host = new URL(referrer).hostname;
  } catch {
    /* no referrer */
  }
  const at = (domain: string) => host === domain || host.endsWith(`.${domain}`);
  if (at("instagram.com")) return "instagram";
  if (at("tiktok.com")) return "tiktok";
  if (at("facebook.com") || at("fb.com") || at("messenger.com")) return "facebook";
  if (at("chatgpt.com") || at("chat.openai.com")) return "chatgpt";
  if (/(^|\.)google\.[a-z.]{2,6}$/.test(host) || host === "com.google.android.googlequicksearchbox")
    return "google";
  // The link says so.
  const tag = (query.get("utm_source") ?? "").toLowerCase();
  if (/^(ig|instagram)\b/.test(tag)) return "instagram";
  if (/^tiktok/.test(tag) || query.has("ttclid")) return "tiktok";
  if (/^(fb|facebook)\b/.test(tag)) return "facebook";
  if (/^chatgpt/.test(tag)) return "chatgpt";
  if (/^google/.test(tag) || query.has("gclid") || query.has("gbraid") || query.has("wbraid"))
    return "google";
  // One of our ads, opened outside both apps: Instagram's or Facebook's, it doesn't say.
  if (tag === "meta" || query.has("fbclid")) return "meta";
  // A page of the shop in a new tab, or back from checkout.
  if (at(LIVE_HOST)) return "shop";
  return host || tag ? "other" : "direct";
}

/** What's in the bag, by product. The free gifts aren't something anyone picked. */
export function bagProducts(
  items: readonly { variantId: string; product: { node: { handle: string } } }[],
): string[] {
  try {
    return items.filter((i) => !perkKindOf(i.variantId)).map((i) => i.product.node.handle);
  } catch {
    return [];
  }
}

/** This visit got to `step`, with these products. Safe to call at any time. */
export function reached(step: Step, products: readonly string[] = []): void {
  if (!landing) return;
  try {
    // "" is the visit itself, whatever the product.
    for (const product of ["", ...products]) {
      const key = `${step} ${product}`;
      if (reachedSoFar.has(key)) continue;
      reachedSoFar.add(key);
      unsent.push([step, product]);
    }
    if (step === "checkout") checkoutAt = Date.now();
    soon();
  } catch {
    /* the shop goes on without the count */
  }
}

function look(): void {
  lowest = Math.max(lowest, window.scrollY + window.innerHeight);
}

function depth(): number {
  const seen = lowest / (document.documentElement.scrollHeight || 1);
  return seen > 0.98 ? 100 : Math.floor(seen * 4) * 25;
}

function soon(): void {
  if (!person) return;
  // Checkout opened in another tab: this one may be put to sleep.
  if (document.visibilityState === "hidden") send();
  else sending ??= setTimeout(quietly(send), sentLeft ? NEXT_MS : FIRST_MS);
}

function send(): void {
  clearTimeout(sending);
  sending = undefined;
  if (!landing || !person) return;
  look();
  const left: Left = checkoutAt ? ["checkout", 0] : [page, depth()];
  const before = sentLeft;
  const same = before && before[0] === left[0] && before[1] === left[1];
  if (same && !unsent.length) return;
  // The same all visit long: what's sent later has to match what was sent before.
  if (!from) {
    const creator = creatorRef();
    from = creator ? `ref:${creator}` : landing.from;
  }
  const message = JSON.stringify({
    // Everything counts on the day the visit began, also after midnight.
    age: Math.max(0, Math.round((Date.now() - began) / 1000)),
    device: landing.device,
    from,
    steps: unsent,
    ...(same ? {} : { left, before }),
  });
  unsent = [];
  sentLeft = left;
  if (window.location.hostname !== LIVE_HOST) {
    console.debug(`[step counter] not the live site. Would send: ${message}`);
    return;
  }
  if (navigator.sendBeacon?.(ADDRESS, message)) return;
  void fetch(ADDRESS, { method: "POST", body: message, keepalive: true }).catch(() => undefined);
}

function arrive(): void {
  reached("page");
}

/** The first touch. Through an ad's link, that's someone who went on; and one who is
    back on a page left open has opened it now, not when they only looked at it. */
function met(): void {
  person = true;
  began = Date.now();
  if (window.__countOpened) {
    if (returned) window.__countOpened();
    reached("on");
  }
  returned = false;
  soon();
}

function startAgain(): void {
  clearTimeout(sending);
  sending = undefined;
  person = false;
  reachedSoFar.clear();
  unsent = [];
  sentLeft = undefined;
  checkoutAt = 0;
  lowest = 0;
  returned = true;
  arrive();
  const product = /^\/product\/([^/]+)$/.exec(page)?.[1];
  if (product) reached("product", [product]);
}

const quietly =
  <A extends unknown[]>(work: (...args: A) => void) =>
  (...args: A): void => {
    try {
      work(...args);
    } catch {
      /* the shop goes on without the count */
    }
  };

const here = () => window.location.pathname.replace(/\/+$/, "") || "/";

/** Once, from routes/__root, as the page wakes up. */
export const startStepCounter = quietly((router: AnyRouter): void => {
  if (!landing || page) return;
  page = here();
  arrive();

  const touched = quietly((event: Event) => {
    if (!event.isTrusted) return;
    if (!person) met();
    else if (checkoutAt && Date.now() - checkoutAt > CHECKOUT_MS) {
      // Back in the shop, or checkout never opened.
      checkoutAt = 0;
      soon();
    }
  });
  // Not "scroll": the browser scrolls by itself too. These come before every scroll of theirs.
  for (const kind of ["pointerdown", "touchstart", "mousedown", "wheel", "keydown", "click"]) {
    window.addEventListener(kind, touched, { capture: true, passive: true });
  }
  // They scrolled before the main script was there (lib/firstScroll).
  if (window.__beforeWaking?.moved) met();

  const scrolled = () => {
    looking ??= setTimeout(
      quietly(() => {
        looking = undefined;
        look();
        if (sentLeft && sentLeft[0] === page && sentLeft[1] !== depth()) soon();
      }),
      500,
    );
  };
  window.addEventListener("scroll", scrolled, { passive: true });

  // v280: what a visit through an ad's link answers to the cookie question.
  onConsentChange((choice) => {
    if (choice) window.__countAdStep?.(choice === "accepted" ? "accept" : "decline");
  });

  router.subscribe(
    "onRendered",
    quietly(() => {
      const next = here();
      if (next === page) return;
      page = next;
      lowest = 0;
      checkoutAt = 0;
      soon();
    }),
  );

  // Hidden is the last thing a phone tells a page before it's gone.
  const hidden = quietly(() => {
    hiddenAt = Date.now();
    send();
  });
  const shown = quietly(() => {
    if (hiddenAt && Date.now() - hiddenAt > AWAY_MS) startAgain();
    hiddenAt = 0;
    // Back from checkout: what they do next is shopping again.
    if (checkoutAt) checkoutAt = 1;
  });
  document.addEventListener("visibilitychange", () =>
    document.visibilityState === "hidden" ? hidden() : shown(),
  );
  window.addEventListener("pagehide", hidden);
  window.addEventListener("pageshow", (event) => {
    if (event.persisted) shown();
  });
});
