import { COUNTRIES, PROCESSING_DAYS, type Country } from "@/lib/shipping";

/*
 * Delivery window: when an order placed today arrives.
 *
 * Derived, not invented: order date → processing (PROCESSING_DAYS, working
 * days) → courier transit (COUNTRIES[].transit, working days) → a date range.
 * For the UK that is 5 to 9 working days from ordering - the same promise the
 * shipping page states, shown as dates.
 *
 * v235 (owner's brief, 13 Nov 2026: "arrives" dates instead of "4–9 working
 * days"): working days are Monday to Friday except England and Wales bank
 * holidays (UK_BANK_HOLIDAYS, the one list); an order placed on a weekend or
 * a bank holiday counts from the next working day. The product page (under
 * Add to Bag) and the bag show the same dates from deliveryLines(), counted
 * from today's UK date (lib/ukDay).
 *
 * All wall-clock arithmetic is done in Europe/London so a shopper in Sydney
 * sees the same window the warehouse side would compute — the day boundary
 * that matters is ours, not theirs.
 *
 * There is deliberately NO "order within Xh Ym" countdown. That needs a real
 * daily dispatch cutoff at the supply partner, which hasn't been confirmed.
 * DISPATCH_CUTOFF_LONDON stays null until it is; while null, no countdown
 * renders anywhere, so nothing on the page implies a deadline that doesn't
 * exist.
 */

/** "HH:MM" in Europe/London, or null while unconfirmed. */
export const DISPATCH_CUTOFF_LONDON: string | null = null;

/** England and Wales bank holidays (gov.uk/bank-holidays.json, read 13 Nov
 *  2026). No working day falls on these. Add the next year's when gov.uk
 *  publishes them. */
export const UK_BANK_HOLIDAYS: readonly string[] = [
  "2026-12-25", // Christmas Day
  "2026-12-28", // Boxing Day (substitute day)
  "2027-01-01", // New Year's Day
  "2027-03-26", // Good Friday
  "2027-03-29", // Easter Monday
  "2027-05-03", // Early May bank holiday
  "2027-05-31", // Spring bank holiday
  "2027-08-30", // Summer bank holiday
  "2027-12-27", // Christmas Day (substitute day)
  "2027-12-28", // Boxing Day (substitute day)
  "2028-01-03", // New Year's Day (substitute day)
];

/** The Christmas line (UK dates, both days included): from CHRISTMAS_LINE_FROM
 *  to a country's own cut-off, "Order by Thu 10 Dec for delivery before
 *  Christmas". v250 (ads chat brief, 2 Dec 2026): every country with a transit
 *  figure gets one, not just the UK - christmasCutoff(). */
export const CHRISTMAS_LINE_FROM = "2026-12-01";
/** The latest arrival that still counts as "before Christmas". */
export const CHRISTMAS_DELIVER_BY = "2026-12-23";

const LONDON = "Europe/London";

type Ymd = { y: number; m: number; d: number };

/** The calendar date it currently is in London, as plain numbers. */
function londonToday(now: Date): Ymd {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: LONDON,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  return { y: get("year"), m: get("month"), d: get("day") };
}

/** Minutes past midnight in London. */
function londonMinutes(now: Date): number {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: LONDON,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(now);
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  return get("hour") * 60 + get("minute");
}

/* Date arithmetic on a UTC-midnight "calendar day" so DST can't shift it. */
function toUtcDay(x: Ymd): Date {
  return new Date(Date.UTC(x.y, x.m - 1, x.d));
}
function fromIso(day: string): Date {
  const [y, m, d] = day.split("-").map(Number);
  return toUtcDay({ y, m, d });
}
function iso(d: Date): string {
  return d.toISOString().slice(0, 10);
}
function isWorkingDay(d: Date): boolean {
  const w = d.getUTCDay();
  return w !== 0 && w !== 6 && !UK_BANK_HOLIDAYS.includes(iso(d));
}
function addWorkingDays(from: Date, n: number): Date {
  const d = new Date(from);
  let left = n;
  while (left > 0) {
    d.setUTCDate(d.getUTCDate() + 1);
    if (isWorkingDay(d)) left -= 1;
  }
  return d;
}
function nextWorkingDay(d: Date): Date {
  const x = new Date(d);
  while (!isWorkingDay(x)) x.setUTCDate(x.getUTCDate() + 1);
  return x;
}

export type DeliveryWindow = {
  /** Earliest and latest estimated arrival, as calendar days. */
  from: Date;
  to: Date;
  /** "Thu 19 – Thu 26 Nov", or "Fri 27 Nov – Fri 4 Dec" across months. */
  label: string;
  /** Minutes until today's cutoff, or null when there is no confirmed cutoff. */
  minutesToCutoff: number | null;
  /** Reads after "to": "the United Kingdom", "Germany". */
  countryName: string;
};

const part = (d: Date, o: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", ...o }).format(d);

/** "Thu 19 Nov". */
function fmt(d: Date): string {
  return `${part(d, { weekday: "short" })} ${d.getUTCDate()} ${part(d, { month: "short" })}`;
}

/** "Thu 19 – Thu 26 Nov" in one month, "Fri 27 Nov – Fri 4 Dec" across two. */
function rangeLabel(from: Date, to: Date): string {
  const sameMonth = from.getUTCFullYear() === to.getUTCFullYear() && from.getUTCMonth() === to.getUTCMonth();
  return sameMonth
    ? `${part(from, { weekday: "short" })} ${from.getUTCDate()} – ${fmt(to)}`
    : `${fmt(from)} – ${fmt(to)}`;
}

/** Never split over two lines: no-break spaces, and a word joiner (it can't be
 *  seen) after the dash, where a browser would still break. */
const unbroken = (label: string) => label.replace(/ /g, "\u00a0").replace("–", "–\u2060");

/** `now` is a moment, or a UK calendar date "YYYY-MM-DD" (lib/ukDay). */
export function estimateDelivery(
  country: Country | null | undefined,
  now: Date | string = new Date(),
): DeliveryWindow | null {
  // Resolve by code: the persisted preference object may predate `transit`.
  // No country yet means the home market. A country that isn't in COUNTRIES
  // (we don't ship there) gets no dates at all - v236: it used to borrow the
  // UK's and read "Tracked delivery to the United Kingdom: arrives …".
  const code = country?.code ?? "GB";
  const c = COUNTRIES.find((x) => x.code === code);
  if (!c?.transit) return null; // no supply-partner figure for this country — say nothing

  // The order is treated as placed today - on a weekend or bank holiday, the
  // next working day - unless a confirmed cutoff has passed, in which case it
  // counts from the next working day.
  let start = typeof now === "string" ? fromIso(now) : toUtcDay(londonToday(now));
  let minutesToCutoff: number | null = null;
  if (DISPATCH_CUTOFF_LONDON && typeof now !== "string") {
    const [h, m] = DISPATCH_CUTOFF_LONDON.split(":").map(Number);
    const cutoff = h * 60 + m;
    const nowMin = londonMinutes(now);
    if (nowMin >= cutoff || !isWorkingDay(start)) {
      start.setUTCDate(start.getUTCDate() + 1);
      minutesToCutoff = null;
    } else {
      minutesToCutoff = cutoff - nowMin;
    }
  }
  start = nextWorkingDay(start);

  const [pMin, pMax] = PROCESSING_DAYS;
  const [tMin, tMax] = c.transit;
  const from = addWorkingDays(start, pMin + tMin);
  const to = addWorkingDays(start, pMax + tMax);

  return {
    from,
    to,
    label: rangeLabel(from, to),
    minutesToCutoff,
    countryName: `${c.the ? "the " : ""}${c.name}`,
  };
}

const cutoffs = new Map<string, string | null>();

/**
 * v250: a country's Christmas cut-off (UK date "YYYY-MM-DD"): the last order
 * day whose latest estimated arrival - the same sum as the dates under Add to
 * Bag, PROCESSING_DAYS max + the country's transit max in working days - is on
 * or before CHRISTMAS_DELIVER_BY. UK 3 + 6 = 9 → Thu 10 Dec; US 3 + 8 = 11 →
 * Tue 8 Dec; Germany 12 → Mon 7 Dec; Canada and Australia 13 → Fri 4 Dec.
 * Null for a country with no transit figure, or none that makes it in
 * December.
 */
export function christmasCutoff(country: Country | null | undefined): string | null {
  const code = country?.code ?? "GB";
  if (cutoffs.has(code)) return cutoffs.get(code)!;
  let found: string | null = null;
  // Arrival only moves later as the order day does, so walking back from the
  // deliver-by day, the first day that makes it is the last one.
  for (const d = fromIso(CHRISTMAS_DELIVER_BY); iso(d) >= CHRISTMAS_LINE_FROM; d.setUTCDate(d.getUTCDate() - 1)) {
    const w = estimateDelivery(country, iso(d));
    if (!w) break;
    if (iso(w.to) <= CHRISTMAS_DELIVER_BY) {
      found = iso(d);
      break;
    }
  }
  cutoffs.set(code, found);
  return found;
}

/**
 * The delivery lines (v235), for an order placed on `today` (UK date), in the
 * same words for every country (v273, owner). v278 (ads chat, 30 Dec 2026): the
 * same dates, but each place has its own words:
 *   arrives - under Add to Bag: "Tracked delivery: arrives Fri 20 – Thu 26 Nov".
 *             Where it's sent from is in the box right under it (GuaranteeBox);
 *   inBag   - in the bag: "Arrives Fri 20 – Thu 26 Nov, tracked from China";
 *   inText  - in the paragraph about delivery further down the product page:
 *             "Sent from China, tracked: arrives Fri 20 – Thu 26 Nov".
 * And from CHRISTMAS_LINE_FROM to the country's own christmasCutoff (v250; the
 * UK's alone before), "Order by Thu 10 Dec for delivery before Christmas". No
 * price in these lines. They fit one line on a phone; where one doesn't (two
 * months, a narrow one) the dates stay together.
 */
export function deliveryLines(
  country: Country | null | undefined,
  today: string,
): { arrives: string; inBag: string; inText: string; christmas: string | null } | null {
  const w = estimateDelivery(country, today);
  if (!w) return null;
  const cutoff = christmasCutoff(country);
  const dates = unbroken(w.label);
  return {
    arrives: `Tracked delivery: arrives ${dates}`,
    inBag: `Arrives ${dates}, tracked from China`,
    inText: `Sent from China, tracked: arrives ${dates}`,
    christmas:
      cutoff && today >= CHRISTMAS_LINE_FROM && today <= cutoff
        ? `Order by ${fmt(fromIso(cutoff))} for delivery before Christmas`
        : null,
  };
}

/**
 * v236: the same window for an order already placed (the tracking page),
 * counted from the UK date it was placed (`placedAt`, ISO). `lastDay` is
 * "Thu 26 Nov"; `late` once `today` (UK date) is past it. Null where the
 * country has no figure.
 */
export function orderDelivery(
  countryCode: string | null | undefined,
  placedAt: string,
  today: string,
): { label: string; lastDay: string; late: boolean } | null {
  const country = COUNTRIES.find((x) => x.code === (countryCode || "GB"));
  const placed = new Date(placedAt);
  if (!country || Number.isNaN(placed.getTime())) return null;
  const w = estimateDelivery(country, iso(toUtcDay(londonToday(placed))));
  if (!w) return null;
  return { label: w.label, lastDay: fmt(w.to), late: today > iso(w.to) };
}
