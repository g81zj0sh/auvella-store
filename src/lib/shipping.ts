import { useEffect } from "react";
import {
  convertPrice,
  usePreferences,
  usePreferencesHydrated,
  type ShippingCountry,
} from "@/lib/preferences";

/*
 * Shared shipping-destination logic: one detection, one country list,
 * one threshold calculation — consumed by the announcement bar, the
 * shipping popup, and anything else that needs the shopper's market.
 */

export type Country = ShippingCountry;

/*
 * Delivery window per country.
 *
 * `transit` is the supply partner's courier figure in business days. `days`,
 * the "receive your order in …" total shown across the site, is DERIVED from
 * PROCESSING_DAYS + transit so the two can never disagree. Countries without a
 * transit figure keep an explicit `days` and should be given one.
 */
export const PROCESSING_DAYS: [number, number] = [1, 3];

type CountrySeed = Omit<Country, "days"> & { days?: string };

const COUNTRY_SEED = [] = [
  // v273 (owner, 27 Dec 2026): 4 to 6 to the UK (was 3 to 6), so 5 to 9 from ordering.
  { code: "GB", name: "United Kingdom", the: true, transit: [4, 6], currency: "GBP" },
  // US and CH confirmed by Joshua, 27 Sept 2026.
  { code: "US", name: "United States", the: true, transit: [5, 8], currency: "USD" },
  { code: "DE", name: "Germany", transit: [6, 9], currency: "EUR" },
  { code: "CA", name: "Canada", transit: [6, 10], currency: "CAD" },
  { code: "NZ", name: "New Zealand", transit: [5, 10], currency: "NZD" },
  { code: "AU", name: "Australia", transit: [6, 10], currency: "AUD" },
  { code: "IE", name: "Ireland", transit: [6, 10], currency: "EUR" },
  { code: "SE", name: "Sweden", transit: [3, 5], currency: "SEK" },
  { code: "NL", name: "Netherlands", the: true, transit: [3, 5], currency: "EUR" },
  { code: "SG", name: "Singapore", transit: [3, 5], currency: "SGD" },
  { code: "IT", name: "Italy", transit: [6, 10], currency: "EUR" },
  { code: "DK", name: "Denmark", transit: [6, 10], currency: "DKK" },
  { code: "BE", name: "Belgium", transit: [5, 8], currency: "EUR" },
  { code: "AT", name: "Austria", transit: [3, 5], currency: "EUR" },
  { code: "PL", name: "Poland", transit: [3, 5], currency: "PLN" },
  { code: "ES", name: "Spain", transit: [6, 10], currency: "EUR" },
  { code: "NO", name: "Norway", transit: [4, 9], currency: "GBP" },
  { code: "AE", name: "United Arab Emirates", the: true, transit: [6, 9], currency: "AED" },
  { code: "CH", name: "Switzerland", transit: [6, 9], currency: "CHF" },
] as const satisfies readonly CountrySeed[];

function totalDays(c: CountrySeed): string {
  if (c.transit) {
    const [pMin, pMax] = PROCESSING_DAYS;
    return `${pMin + c.transit[0]} – ${pMax + c.transit[1]}`;
  }
  return c.days ?? "5 – 12";
}

export const COUNTRIES: Country[] = COUNTRY_SEED.map((c) => ({ ...c, days: totalDays(c) }));

export const DEFAULT_DAYS = COUNTRIES.find((c) => c.code === "GB")!.days;

export function transitLabel(c: Country): string {
  return c.transit ? `${c.transit[0]} – ${c.transit[1]}` : c.days;
}

/** Processing as "1 – 3", for copy that quotes dispatch time. */
export const PROCESSING_LABEL = `${PROCESSING_DAYS[0]} – ${PROCESSING_DAYS[1]}`;

/*
 * Free shipping: orders of £60 or more, everywhere we ship (Joshua, 10 Oct
 * 2026 - was £75). In Shopify it is the General profile's free rate in each
 * zone (Australia, Domestic, International), condition TOTAL_PRICE >= 60 GBP.
 * Change both together.
 *
 * Shopify converts the £60 into each market's currency at its own exchange
 * rate, which drifts and is not RATES_TO_GBP: on 10 Oct 2026 test carts went
 * free at $80, €70.90 and C$114, while converting with the static table gave
 * $75, €70 and C$105 - figures checkout would not honour. So every live
 * checkout currency has an explicit figure, set from test carts that day
 * ("free at" below) and rounded UP to a clean step after ~4% headroom for
 * exchange-rate drift. The site may only ever quote a figure at or above what
 * checkout needs. Re-run the test carts whenever the GBP figure changes.
 */
export const FREE_SHIPPING_GBP = 60;
const FREE_SHIPPING_LOCAL: Record<string, number> = {
  GBP: FREE_SHIPPING_GBP,
  USD: 80, // free at $80 (v197: quoted exactly)
  EUR: 75, // free at €70.90
  AUD: 120, // v197: a fixed AUD zone in Shopify (A$15, free from A$120)
  CAD: 120, // free at C$114
  CHF: 70, // free at CHF 66
  SEK: 850, // free at 797 kr
  DKK: 575, // free at 532 kr
  AED: 300, // free at AED 293-295
  NZD: 150, // free at NZ$142
  SGD: 110, // free at S$102
  PLN: 330, // free at 313 zł
};

/*
 * Country → display currency.
 *
 * COUNTRIES above is the shipping-destination picker: a short, curated list.
 * It is NOT the set of places people browse from, so it can't drive currency —
 * doing so left every unlisted country (France, Japan, Brazil…) reading the
 * GBP fallback while the modal cheerfully announced their own country name.
 *
 * This map covers every country whose real currency the store can actually
 * convert into, i.e. the ones present in RATES_TO_GBP. Anything outside it has
 * no exchange rate, so it resolves to USD — the international default — rather
 * than showing a British shopper's prices to someone in São Paulo.
 */
const CURRENCY_BY_COUNTRY: Record<string, string> = {
  GB: "GBP", IM: "GBP", JE: "GBP", GG: "GBP",
  // USD: the United States, its territories, and countries that use the dollar directly
  US: "USD", PR: "USD", VI: "USD", GU: "USD", AS: "USD", MP: "USD",
  EC: "USD", SV: "USD", PA: "USD", TL: "USD",
  CA: "CAD",
  AU: "AUD", CX: "AUD", CC: "AUD", NF: "AUD", KI: "AUD", NR: "AUD", TV: "AUD",
  // Eurozone, plus the microstates and territories that use the euro
  AT: "EUR", BE: "EUR", HR: "EUR", CY: "EUR", EE: "EUR", FI: "EUR", FR: "EUR",
  DE: "EUR", GR: "EUR", IE: "EUR", IT: "EUR", LV: "EUR", LT: "EUR", LU: "EUR",
  MT: "EUR", NL: "EUR", PT: "EUR", SK: "EUR", SI: "EUR", ES: "EUR",
  AD: "EUR", MC: "EUR", SM: "EUR", VA: "EUR", ME: "EUR", XK: "EUR",
  RE: "EUR", YT: "EUR", GP: "EUR", MQ: "EUR", GF: "EUR",
  CH: "CHF", LI: "CHF",
  SE: "SEK",
  NO: "NOK", SJ: "NOK",
  DK: "DKK", FO: "DKK", GL: "DKK",
  AE: "AED",
  SA: "SAR",
  JP: "JPY",
  NZ: "NZD", CK: "NZD", NU: "NZD", TK: "NZD", PN: "NZD",
  SG: "SGD",
  PL: "PLN",
};

/** The store's display currency for a country code, USD where we have no rate. */
/* v197: the European Economic Area (the EU plus Iceland, Liechtenstein and
   Norway). Shopify hides compare-at ("was") prices from shoppers here - EU
   price rules only allow a "was" price actually charged in the last 30 days -
   so nothing on the site may promise them a percentage off either. */
const EEA = new Set([
  "AT", "BE", "BG", "HR", "CY", "CZ", "DK", "EE", "FI", "FR", "DE", "GR", "HU", "IE", "IT",
  "LV", "LT", "LU", "MT", "NL", "PL", "PT", "RO", "SK", "SI", "ES", "SE", "IS", "LI", "NO",
]);

export function inEea(code?: string): boolean {
  return !!code && EEA.has(code.toUpperCase());
}

export function currencyForCountry(code?: string): string {
  return CURRENCY_BY_COUNTRY[(code ?? "").toUpperCase()] ?? "USD";
}

export function countryFromCode(code?: string, fallbackName?: string): Country {
  const upper = (code ?? "").toUpperCase();
  const known = COUNTRIES.find((c) => c.code === upper);
  if (known) return known;
  let name = fallbackName;
  if (!name && code) {
    try {
      name = new Intl.DisplayNames(["en"], { type: "region" }).of(upper) ?? undefined;
    } catch {
      /* noop */
    }
  }
  // No code and no name means detection failed outright — fall back to the
  // home market rather than guessing at a country we were never given.
  if (!name && !upper) return COUNTRIES[0];
  const needsThe = /^(united|netherlands|philippines|czech|bahamas|maldives|gambia)/i.test(name ?? "");
  return {
    code: upper || "??",
    name: name ?? COUNTRIES[0].name,
    the: needsThe,
    days: DEFAULT_DAYS,
    currency: currencyForCountry(upper),
  };
}

/*
 * v237: the country comes from our own Worker (GET /api/country, Cloudflare's
 * geolocation - lib/countryApi), not ipapi.co: no third party sees the
 * visitor's IP address and there's no daily cap. If it can't tell, the home
 * market (the UK). The browser-language guess is gone: it gave a UK phone set
 * to US English US prices. Anyone can change it under Ship to.
 */
export async function detectCountry(): Promise<Country> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 3500);
  try {
    const res = await fetch("/api/country", {
      signal: ctrl.signal,
      cache: "no-store",
      headers: { accept: "application/json" },
    });
    if (res.ok) {
      const data = (await res.json()) as { country?: string | null };
      if (typeof data.country === "string" && /^[A-Z]{2}$/.test(data.country)) {
        return countryFromCode(data.country);
      }
    }
  } catch {
    /* fall through */
  } finally {
    clearTimeout(t);
  }
  return COUNTRIES[0];
}

/**
 * The free-shipping figure to quote in a currency: the measured table above,
 * else (a display-only currency checkout doesn't use) the £60 converted with
 * 10% headroom and rounded UP, so it never undercuts checkout.
 */
export function freeShippingThreshold(currency: string): number {
  const known = FREE_SHIPPING_LOCAL[currency.toUpperCase()];
  if (known) return known;
  const raw = convertPrice(FREE_SHIPPING_GBP, "GBP", currency) * 1.1;
  const step = raw >= 500 ? 25 : 5;
  return Math.ceil(raw / step) * step;
}

/** v273: Shopify converts the £60 at the day's rate, and the figures above are rounded
 *  up from it (27 Dec 2026: free from about $77, €72 and C$111). So a bag a little
 *  below one of them may be sent free already, and only Shopify can say. In pounds
 *  and Australian dollars the figures are Shopify's own. */
export function maybeSentFree(payable: number, currency: string): boolean {
  if (["GBP", "AUD"].includes(currency.toUpperCase())) return false;
  const threshold = freeShippingThreshold(currency);
  return payable < threshold && payable >= threshold * 0.85;
}

/*
 * The bag's free-shipping standing: ONE rule for the bag drawer and the
 * product page's progress box, so the two can never disagree. `payable` is
 * the bag's value after discounts (bagTotals().payable in lib/bagTotals.ts) -
 * the figure Shopify checks the free rate against - in `currency`, the bag's.
 * v159: the product page used to add the current selection on top of the
 * bag, so once that item was in the bag it was counted twice and showed
 * "unlocked" while the bag said £27.01 to go; and both used the full price,
 * so a discounted bag could show "unlocked" while checkout charged £4.98.
 */
export function bagFreeShipping(payable: number, currency: string) {
  const threshold = freeShippingThreshold(currency);
  return {
    threshold,
    remaining: Math.max(0, threshold - payable),
    qualified: payable >= threshold,
    progress: threshold > 0 ? Math.min(100, (payable / threshold) * 100) : 0,
  };
}

export function freeShippingThresholdFmt(currency: string): string {
  return new Intl.NumberFormat("en", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(freeShippingThreshold(currency));
}

// Single in-flight detection shared across all consumers
let detectPromise: Promise<Country> | null = null;

/**
 * The shopper's shipping country: detects once (persisted thereafter),
 * keeps the store's display currency in sync, and lets any component
 * (popup picker, etc.) update it.
 */
export function useShippingCountry() {
  const country = usePreferences((s) => s.shippingCountry);
  const setShippingCountry = usePreferences((s) => s.setShippingCountry);
  // v237: saved preferences load after mount (skipHydration), so wait for
  // them - a returning shopper's country is already known and needn't be
  // looked up again on every page.
  const hydrated = usePreferencesHydrated();

  useEffect(() => {
    if (country || !hydrated) return;
    // A part of the page that hydrates late still reads the server's (empty)
    // value at first; the store itself already has the saved country.
    if (usePreferences.getState().shippingCountry) return;
    if (!detectPromise) detectPromise = detectCountry();
    let cancelled = false;
    detectPromise.then((c) => {
      if (!cancelled) {
        setShippingCountry(c);
        void import("@/stores/cartStore").then((m) => m.useCartStore.getState().syncCountry(c.code));
      }
    });
    return () => {
      cancelled = true;
    };
  }, [country, hydrated, setShippingCountry]);

  // Resolve to the canonical entry: the persisted object may predate the
  // transit figures and still carry an old `days` total.
  const canonical = country ? (COUNTRIES.find((c) => c.code === country.code) ?? country) : COUNTRIES[0];
  return {
    country: canonical,
    ready: country !== null,
    setCountry: (c: ShippingCountry) => {
      setShippingCountry(c);
      void import("@/stores/cartStore").then((m) => m.useCartStore.getState().syncCountry(c.code));
    },
  };
}
