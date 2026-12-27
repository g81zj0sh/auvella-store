import { createIsomorphicFn } from "@tanstack/react-start";
import { useEffect, useSyncExternalStore } from "react";
import { homeDelivery } from "@/lib/deliveryPriceServer";
import { inFreeDeliveryCountry } from "@/lib/freeDelivery";
import { convertPrice, formatPrice, usePreferences } from "@/lib/preferences";
import { COUNTRIES, freeShippingThresholdFmt } from "@/lib/shipping";

/*
 * The delivery price, beside the price (v273, owner, 27 Dec 2026; until then it
 * was only named at checkout). Shopify's own number for the shopper's country
 * and currency (lib/deliveryPriceServer), with the country's own free rule: from
 * 2 items (lib/freeDelivery), in Australia from A$120 (lib/shipping).
 *
 * A page is drawn for the UK and carries the UK's price on <html>, so the first
 * words in the browser are the server's (as lib/ukDay). Any other country's is
 * asked for as soon as the country is known. Until it's here the line keeps its
 * place without a word, and the sentences leave the number out: never one
 * country's price with another's delivery.
 */

export type DeliveryPrice = {
  /** 0: Shopify sends everything there free. */
  amount: number;
  /** "": Shopify names no price (lib/deliveryPriceServer). */
  currency: string;
  /** When Shopify said so. */
  at: number;
};

const HOME = "GB";
const OLD_MS = 60 * 60 * 1000;
const WAIT_MS = 8000;
const AGAIN_MS = 30 * 1000;

export const DELIVERY_ATTRIBUTE = "data-delivery";

/** What the page was drawn with, for <html>. Read once in the browser: see lib/ukDay. */
let drawn: string | undefined;
export const drawnDelivery = createIsomorphicFn()
  .server((): string => {
    const price = homeDelivery();
    return price ? `${price.amount} ${price.currency || "-"} ${price.at}` : "";
  })
  .client((): string => (drawn ??= document.documentElement.getAttribute(DELIVERY_ATTRIBUTE) ?? ""));

const read = new Map<string, DeliveryPrice>();
/** The same object for the same words, or React would draw for ever. */
function drawnPrice(): DeliveryPrice | null {
  const words = drawnDelivery();
  const [amount, currency, at] = words.split(" ");
  if (!at) return null;
  if (!read.has(words)) {
    read.clear();
    read.set(words, { amount: Number(amount), currency: currency === "-" ? "" : currency, at: Number(at) });
  }
  return read.get(words)!;
}

/** The browser's own answers. null: Shopify named no price. */
const heard = new Map<string, DeliveryPrice | null>();
const askedAt = new Map<string, number>();
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

/** undefined: on its way. null: there is none (we don't send there, or Shopify can't say). */
function priceNow(country: string): DeliveryPrice | null | undefined {
  const answer = heard.get(country);
  if (answer !== undefined) return answer;
  if (country === HOME) return drawnPrice();
  return COUNTRIES.some((c) => c.code === country) ? undefined : null;
}

/** null: no answer. */
async function question(query: string): Promise<DeliveryPrice | null> {
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), WAIT_MS);
  try {
    const response = await fetch(`/api/delivery?${query}`, { signal: stop.signal });
    if (!response.ok) return null;
    const said = (await response.json()) as DeliveryPrice;
    return said.amount >= 0 && said.at ? said : null;
  } catch {
    return null; // the page goes on without the number
  } finally {
    clearTimeout(timer);
  }
}

/** What Shopify charges to send exactly this bag, for one the rule can't settle
 *  (maybeSentFree in lib/shipping). */
export function deliveryOfBag(
  country: string,
  items: readonly { variantId: string; quantity: number }[],
  codes: readonly string[],
): Promise<DeliveryPrice | null> {
  const bag = items.map((i) => `${i.variantId.split("/").pop()}:${i.quantity}`).join(",");
  const query = new URLSearchParams({ country, bag });
  for (const code of codes) query.append("code", code);
  return question(query.toString());
}

async function ask(country: string): Promise<void> {
  if (!COUNTRIES.some((c) => c.code === country)) return;
  const known = priceNow(country);
  if (known && Date.now() - known.at < OLD_MS) return;
  if (Date.now() - (askedAt.get(country) ?? 0) < AGAIN_MS) return;
  askedAt.set(country, Date.now());
  const answer = await question(`country=${country}`);
  // An older price is better than none.
  if (!answer && known) return;
  heard.set(country, answer);
  for (const listener of listeners) listener();
}

/** The delivery price and its words, in the shopper's own currency. */
export function useDelivery() {
  // Not useShippingCountry: every use of that moves the bag to the country once more.
  const code = usePreferences((s) => s.shippingCountry?.code) ?? HOME;
  const shown = usePreferences((s) => s.currency);
  const said = useSyncExternalStore(subscribe, () => priceNow(code), drawnPrice);
  useEffect(() => void ask(code), [code]);
  /** undefined: on its way. null: there is no price. An amount of 0: free for everybody. */
  const price = said && !said.currency ? null : said;
  const named = price && price.amount > 0 ? price : null;
  /* Australia's free rate is its own, in its own money, whatever currency she reads in,
     and it says "from" everywhere, as under a product's name (v275, owner). */
  const own = code === "AU";
  const threshold = freeShippingThresholdFmt(own ? "AUD" : shown);
  const limit = `${own ? "from" : "over"} ${threshold}`;
  /** An amount as the page shows it, so that what stands on the page adds up. */
  const inShown = (amount: number, currency: string) =>
    Number(convertPrice(amount, currency, shown).toFixed(shown === "JPY" ? 0 : 2));
  const say = (amount: number) => formatPrice(amount, shown);
  const twoRule = inFreeDeliveryCountry(code);
  return {
    price,
    inShown,
    say,
    /** "£60": sent free from there, by the country's own rate. */
    threshold,
    /** After "on orders": "over £60", in Australia "from A$120". */
    limit,
    /** "£4.98", or null while there is none to name. */
    amount: named && say(inShown(named.amount, named.currency)),
    /** The free rule after a price: `two` for pages where 2 items are sent free. */
    freeFrom: (two = twoRule) => (two ? "Free delivery on 2 or more." : `Free delivery from ${threshold}.`),
    /** Where delivery is named by itself: "£4.98 delivery, free on 2+ items (excl. underwear)". */
    note: (two = twoRule) => {
      if (!named) return two ? "Free delivery on 2+ items (excl. underwear)" : `Free shipping on orders ${limit}`;
      const rule = two ? "free on 2+ items (excl. underwear)" : `free on orders ${limit}`;
      return `${say(inShown(named.amount, named.currency))} delivery, ${rule}`;
    },
  };
}
