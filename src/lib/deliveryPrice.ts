import { createIsomorphicFn } from "@tanstack/react-start";
import { useEffect, useSyncExternalStore } from "react";
import { homeDelivery } from "@/lib/deliveryPriceServer";
import { inFreeDeliveryCountry } from "@/lib/freeDelivery";
import { convertPrice, formatPrice, usePreferences } from "@/lib/preferences";
import { COUNTRIES, freeShippingThresholdFmt, useShippingCountry } from "@/lib/shipping";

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
  amount: number;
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
    return price ? `${price.amount} ${price.currency} ${price.at}` : "";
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
    read.set(words, { amount: Number(amount), currency, at: Number(at) });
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

async function ask(country: string): Promise<void> {
  if (!COUNTRIES.some((c) => c.code === country)) return;
  const known = priceNow(country);
  if (known && Date.now() - known.at < OLD_MS) return;
  if (Date.now() - (askedAt.get(country) ?? 0) < AGAIN_MS) return;
  askedAt.set(country, Date.now());
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), WAIT_MS);
  let answer: DeliveryPrice | null = null;
  try {
    const response = await fetch(`/api/delivery?country=${country}`, { signal: stop.signal });
    if (response.ok) {
      const said = (await response.json()) as DeliveryPrice;
      if (said.amount > 0 && said.currency && said.at) answer = said;
    }
  } catch {
    /* no answer: the page goes on without the number */
  } finally {
    clearTimeout(timer);
  }
  // An older price is better than none.
  if (!answer && known) return;
  heard.set(country, answer);
  for (const listener of listeners) listener();
}

/** What delivery costs to the shopper's country; undefined while it's on its way, null if there is no price. */
export function useDeliveryPrice(): DeliveryPrice | null | undefined {
  const { code } = useShippingCountry().country;
  const price = useSyncExternalStore(subscribe, () => priceNow(code), drawnPrice);
  useEffect(() => void ask(code), [code]);
  return price;
}

/** The delivery price and its words, in the shopper's own currency. */
export function useDelivery() {
  const { country } = useShippingCountry();
  const shown = usePreferences((s) => s.currency);
  const price = useDeliveryPrice();
  const threshold = freeShippingThresholdFmt(shown);
  /** An amount as the page shows it, so that what stands on the page adds up. */
  const inShown = (amount: number, currency: string) =>
    Number(convertPrice(amount, currency, shown).toFixed(shown === "JPY" ? 0 : 2));
  const say = (amount: number) => formatPrice(amount, shown);
  const twoRule = inFreeDeliveryCountry(country.code);
  return {
    price,
    inShown,
    say,
    /** "£4.98", or null while there is none to name. */
    amount: price ? say(inShown(price.amount, price.currency)) : null,
    /** The free rule after a price: `two` for pages where 2 items are sent free. */
    freeFrom: (two = twoRule) => (two ? "Free delivery on 2 or more." : `Free delivery from ${threshold}.`),
    /** Where delivery is named by itself: "£4.98 delivery, free on 2+ items (excl. underwear)". */
    note: (two = twoRule) => {
      if (!price) return two ? "Free delivery on 2+ items (excl. underwear)" : `Free shipping on orders over ${threshold}`;
      const rule = two ? "free on 2+ items (excl. underwear)" : `free on orders over ${threshold}`;
      return `${say(inShown(price.amount, price.currency))} delivery, ${rule}`;
    },
  };
}
