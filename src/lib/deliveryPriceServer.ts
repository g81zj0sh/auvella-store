/*
 * What Shopify charges to send one bodysuit to a country (v273, owner, 27 Dec
 * 2026: every delivery number comes from the shop's own rules in Shopify, none
 * is typed in here). lib/deliveryPrice shows it.
 *
 * Shopify only works a delivery price out for a cart with an address. So this
 * makes a cart with one bodysuit for that country and reads its cheapest way to
 * send it. Nobody ever sees that cart, and nothing is ordered.
 *
 *   GET /api/delivery?country=US   { amount: 7, currency: "USD", at: <when> }
 *   GET /api/delivery?country=US&bag=<variant>:2,<variant>:1&code=WELCOME10
 *                                  the same for exactly that bag, asked each time
 *
 * The UK's price is in every page as it leaves the server (server.ts), the
 * others are asked for by the browser. A price is asked for again after
 * FRESH_MS, behind a page that goes out with the one at hand. The browser asks
 * for itself when that one is over an hour old. So a new price in Shopify is on
 * the site within minutes, and nobody waits for it.
 */

import type { DeliveryPrice } from "@/lib/deliveryPrice";
import { FOCUS_COLLECTION } from "@/lib/focusStore";
import { COUNTRIES } from "@/lib/shipping";
import { SHOPIFY_STOREFRONT_TOKEN, SHOPIFY_STOREFRONT_URL } from "@/lib/shopify";
import { within, workerWaitUntil, type WaitUntil } from "@/lib/workerEnv";

const HOME = "GB";
const MINUTE = 60 * 1000;
const FRESH_MS = 10 * MINUTE;
/** The oldest price a page goes out with, and the oldest one /api/delivery gives. */
const PAGE_OLDEST_MS = 24 * 60 * MINUTE;
const API_OLDEST_MS = 60 * MINUTE;
/** How long a page waits when there is no price at all, and how long the browser does. */
const PAGE_WAIT_MS = 1500;
const API_WAIT_MS = 6000;
const SHOPIFY_MS = 5000;
/** After no answer, nobody waits for one again for this long. */
const REST_MS = 30 * 1000;

/** Shopify names no price for these without a state, county or province. It is
 *  the same in all of them: each country is one zone with one price. */
const REGION: Record<string, string> = {
  US: "NY", CA: "ON", AU: "NSW", NZ: "AUK", IE: "D", IT: "RM", ES: "M", AE: "DU",
};

const PIECES = `query DeliverySample($handle: String!, $country: CountryCode!) @inContext(country: $country) {
  collection(handle: $handle) {
    products(first: 10) { nodes { variants(first: 50) { nodes { id availableForSale price { amount } } } } }
  }
}`;
const PRICE = `mutation DeliveryPrice($cart: CartInput!, $country: CountryCode!) @inContext(country: $country) {
  cartCreate(input: $cart) {
    cart {
      deliveryGroups(first: 1) { nodes { deliveryOptions { estimatedCost { amount currencyCode } } } }
      discountAllocations { targetType discountedAmount { amount } }
    }
  }
}`;

type Money = { amount: string; currencyCode: string };
type Pieces = {
  collection: {
    products: { nodes: { variants: { nodes: { id: string; availableForSale: boolean; price: Money }[] } }[] };
  } | null;
};
type Priced = {
  cartCreate: {
    cart: {
      deliveryGroups: { nodes: { deliveryOptions: { estimatedCost: Money }[] }[] };
      discountAllocations: { targetType: string; discountedAmount: { amount: string } }[];
    } | null;
  } | null;
};
type Line = { merchandiseId: string; quantity: number };

/** Each question for a whole bag is a cart at Shopify: only from the shop's own pages,
 *  and so many a minute per server. Then the bag names no delivery price. */
const MAX_BAGS_A_MINUTE = 60;
let minute = 0;
let bags = 0;
function roomForBag(request: Request): boolean {
  const from = request.headers.get("sec-fetch-site");
  if (from && from !== "same-origin") return false;
  const now = Math.floor(Date.now() / MINUTE);
  if (now !== minute) {
    minute = now;
    bags = 0;
  }
  return ++bags <= MAX_BAGS_A_MINUTE;
}

/** A bag in the address: up to 30 lines. */
const BAG = /^\d{6,20}:\d{1,3}(,\d{6,20}:\d{1,3}){0,29}$/;

const held = new Map<string, DeliveryPrice>();
const askedAt = new Map<string, number>();
const failedAt = new Map<string, number>();

async function askShopify<T>(query: string, variables: Record<string, unknown>): Promise<T> {
  const response = await fetch(SHOPIFY_STOREFRONT_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Shopify-Storefront-Access-Token": SHOPIFY_STOREFRONT_TOKEN,
    },
    body: JSON.stringify({ query, variables }),
    signal: AbortSignal.timeout(SHOPIFY_MS),
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const { data, errors } = (await response.json()) as { data?: T; errors?: { message: string }[] };
  if (errors?.length || !data) throw new Error(errors?.map((e) => e.message).join(", ") || "no data");
  return data;
}

async function priceFromShopify(country: string): Promise<DeliveryPrice> {
  const { collection } = await askShopify<Pieces>(PIECES, { handle: FOCUS_COLLECTION, country });
  // The cheapest one: a dear one could be sent free all by itself.
  const piece = (collection?.products.nodes ?? [])
    .flatMap((p) => p.variants.nodes)
    .filter((v) => v.availableForSale)
    .sort((a, b) => Number(a.price.amount) - Number(b.price.amount))[0];
  return piece ? sending(country, [{ merchandiseId: piece.id, quantity: 1 }]) : noPrice();
}

/** What Shopify charges to send these there, with these discount codes on the cart. */
async function sending(country: string, lines: Line[], codes: string[] = []): Promise<DeliveryPrice> {
  const { cartCreate } = await askShopify<Priced>(PRICE, {
    country,
    cart: {
      lines,
      discountCodes: codes,
      buyerIdentity: { countryCode: country },
      delivery: {
        addresses: [
          {
            selected: true,
            oneTimeUse: true,
            address: { deliveryAddress: { countryCode: country, provinceCode: REGION[country] } },
          },
        ],
      },
    },
  });
  const cheapest = (cartCreate?.cart?.deliveryGroups.nodes ?? [])
    .flatMap((group) => group.deliveryOptions.map((option) => option.estimatedCost))
    .sort((a, b) => Number(a.amount) - Number(b.amount))[0];
  if (!cheapest) return noPrice();
  const off = (cartCreate?.cart?.discountAllocations ?? [])
    .filter((d) => d.targetType === "SHIPPING_LINE")
    .reduce((sum, d) => sum + Number(d.discountedAmount.amount), 0);
  const amount = Math.max(0, Math.round((Number(cheapest.amount) - off) * 100) / 100);
  return { amount, currency: cheapest.currencyCode, at: Date.now() };
}

/** Shopify's answer, too: it names no price (all bodysuits sold out, say). The pages
    then say what they said before v273, and may be kept like any other. */
const noPrice = (): DeliveryPrice => ({ amount: 0, currency: "", at: Date.now() });

/** Cloudflare's store in this place, shared by its servers; none outside Workers. */
function store(): Cache | null {
  try {
    return (globalThis as unknown as { caches?: { default?: Cache } }).caches?.default ?? null;
  } catch {
    return null;
  }
}
const keyOf = (origin: string, country: string) => `${origin}/__delivery/1/${country}`;

/** Another server here may have a newer one. */
async function readStore(origin: string, country: string): Promise<void> {
  try {
    const kept = (await (await store()?.match(keyOf(origin, country)))?.json()) as DeliveryPrice | undefined;
    if (kept && kept.at > (held.get(country)?.at ?? 0)) held.set(country, kept);
  } catch (error) {
    console.error("delivery price not read", country, error);
  }
}

async function refresh(origin: string, country: string, waitUntil?: WaitUntil): Promise<void> {
  askedAt.set(country, Date.now());
  try {
    const price = await priceFromShopify(country);
    held.set(country, price);
    failedAt.delete(country);
    const kept = new Response(JSON.stringify(price), {
      headers: {
        "content-type": "application/json",
        "cache-control": `public, max-age=${PAGE_OLDEST_MS / 1000}`,
      },
    });
    const keeping = store()
      ?.put(keyOf(origin, country), kept)
      .catch((error: unknown) => console.error("delivery price not stored", country, error));
    if (keeping) waitUntil?.(keeping);
  } catch (error) {
    failedAt.set(country, Date.now());
    console.error("delivery price not known", country, error);
  }
}

/**
 * Makes sure this server holds the country's price, no older than `oldestMs`, or
 * has waited `waitMs` for it. Each visit asks for itself and waits for nobody
 * else's question: Cloudflare drops the work of a visit that leaves (see
 * ensureTable in lib/reviewsServer).
 */
async function prime(
  origin: string,
  country: string,
  waitUntil: WaitUntil | undefined,
  oldestMs: number,
  waitMs: number,
): Promise<DeliveryPrice | null> {
  const age = () => Date.now() - (held.get(country)?.at ?? 0);
  if (age() >= FRESH_MS) await readStore(origin, country);
  if (age() >= FRESH_MS) {
    const enough = age() < oldestMs;
    const lately = (when: Map<string, number>, ms: number) => Date.now() - (when.get(country) ?? 0) < ms;
    // Somebody else has just asked, or Shopify has just failed.
    if (!lately(failedAt, REST_MS) && !(enough && lately(askedAt, REST_MS))) {
      const asking = refresh(origin, country, waitUntil);
      waitUntil?.(asking);
      if (!enough) await within(waitMs, asking).catch(() => undefined);
    }
  }
  return age() < oldestMs ? (held.get(country) ?? null) : null;
}

/** For server.ts, before a page is drawn: the UK's price, or null when there is none. */
export function primeHomeDelivery(url: URL, waitUntil?: WaitUntil): Promise<DeliveryPrice | null> {
  return prime(url.origin, HOME, waitUntil, PAGE_OLDEST_MS, PAGE_WAIT_MS);
}

/** What a page is drawn with. */
export function homeDelivery(): DeliveryPrice | null {
  const price = held.get(HOME);
  return price && Date.now() - price.at < PAGE_OLDEST_MS ? price : null;
}

/** The answer for /api/delivery, or null for any other path. */
export async function deliveryApi(request: Request, url: URL, ctx?: unknown): Promise<Response | null> {
  if (url.pathname !== "/api/delivery") return null;
  const answer = (body: unknown, status: number, cache = "no-store", more: Record<string, string> = {}) =>
    new Response(request.method === "HEAD" ? null : JSON.stringify(body), {
      status,
      headers: { "content-type": "application/json; charset=utf-8", "cache-control": cache, ...more },
    });
  if (request.method !== "GET" && request.method !== "HEAD")
    return answer({ error: "method" }, 405, "no-store", { allow: "GET, HEAD" });
  const country = url.searchParams.get("country") ?? "";
  if (!COUNTRIES.some((c) => c.code === country)) return answer({ error: "country" }, 404);
  const bag = url.searchParams.get("bag");
  if (bag !== null) {
    const codes = url.searchParams.getAll("code");
    if (!BAG.test(bag) || codes.length > 5 || codes.some((c) => c.length > 64))
      return answer({ error: "bag" }, 400);
    if (!roomForBag(request)) return answer({ error: "busy" }, 503);
    const lines = bag.split(",").map((line): Line => {
      const [variant, quantity] = line.split(":");
      return { merchandiseId: `gid://shopify/ProductVariant/${variant}`, quantity: Number(quantity) };
    });
    try {
      return answer(await sending(country, lines, codes), 200);
    } catch (error) {
      console.error("delivery price of a bag not known", country, error);
      return answer({ error: "unavailable" }, 503);
    }
  }
  const price = await prime(url.origin, country, workerWaitUntil(request, ctx), API_OLDEST_MS, API_WAIT_MS);
  return price ? answer(price, 200, "public, max-age=300") : answer({ error: "unavailable" }, 503);
}
