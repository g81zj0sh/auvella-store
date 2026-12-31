/*
 * The owner's private page with the step counter's totals (v269, 24 Dec 2026):
 * one row per day and product, with how many visits reached each step, and
 * below it where people left. The totals come from lib/stepCounterApi. v273: and
 * first, for each ad's own link, how many opened it and how many went on. v280: and
 * how long those visits stayed, with their answer to the cookie question.
 *
 * GET /visits/<key>. The key is long and random, and only the owner has it:
 * this code, which anyone can read, holds its SHA-256, which can't be turned
 * back into it. Any other address is the shop's normal 404, so nothing shows
 * that the page exists. No page links to it, and it asks search engines to
 * leave it out. To change the key: make a new one and put its SHA-256 here.
 */

import {
  AD_STEPS,
  ANSWERS,
  DEPTHS,
  LEFT,
  OPENED,
  STAYED,
  STEPS,
  TIMED,
  WENT_ON,
} from "@/lib/stepCounterApi";
import { ukDayOf } from "@/lib/ukDay";
import { within, workerBindings, type D1Database } from "@/lib/workerEnv";

const KEY_SHA256 = "4ab0085cca22c28b02cef7a74512c8c88e61e19bec21b9c0daf8ae55cbb974db";
const PATH = /^\/visits\/([A-Za-z0-9_-]{20,100})$/;
const READ_MS = 8 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
const PERIODS = [7, 30, 90] as const;

const STEP_LABELS: Record<(typeof STEPS)[number], [long: string, short: string]> = {
  page: ["Page opened", "Page"],
  product: ["Product opened", "Product"],
  size: ["Size picked", "Size"],
  added: ["Added to bag", "Added"],
  bag: ["Bag opened", "Bag"],
  checkout: ["Checkout tapped", "Checkout"],
};
const DEPTH_LABELS: Record<(typeof DEPTHS)[number], [long: string, short: string]> = {
  0: ["Less than a quarter", "Less"],
  25: ["A quarter", "¼"],
  50: ["Half", "½"],
  75: ["Three quarters", "¾"],
  100: ["The bottom", "Bottom"],
};
const SOURCE_LABELS: Record<string, string> = {
  instagram: "Instagram",
  tiktok: "TikTok",
  google: "Google",
  facebook: "Facebook",
  meta: "Instagram or Facebook ad",
  chatgpt: "ChatGPT",
  direct: "Direct",
  shop: "The shop itself",
  other: "Another website",
};
const PRODUCT_NAMES: Record<string, string> = {
  "seamless-shaping-long-sleeve-bodysuit": "Seamless Long Sleeve Shaping Bodysuit",
  "seamless-sculpting-bodysuit": "Open-Back Sculpting Bodysuit",
  "strapless-tummy-control-body-shaper": "Strapless Tummy Control Bodysuit",
  "one-piece-shapewear-bodysuit-with-tummy-control": "Tummy Control Sculpting Bodysuit",
};
const PAGE_NAMES: Record<string, string> = {
  "/": "Homepage",
  "/collections/bodysuits": "Bodysuits page",
  "/blog": "Style notes",
  "/favourites": "Favourites",
  "/account": "Account",
  "/tracking": "Track your order",
  checkout: "Went on to checkout",
  "?": "Another address",
};

type Total = { day: string; step: string; place: string; depth: number; visits: number };
type Choice = { country: string; source: string };
type AdVisits = { day: string; source: string; step: string; visits: number };
type Filters = { days: number; device: string; country: string; source: string };

const text = (value: unknown) => String(value).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

const words = (slug: string) => {
  const said = slug.replace(/[-_]+/g, " ").trim();
  return said.charAt(0).toUpperCase() + said.slice(1);
};
const productName = (handle: string) => PRODUCT_NAMES[handle] ?? words(handle);
function pageName(place: string): string {
  if (PAGE_NAMES[place]) return PAGE_NAMES[place];
  const [, kind, slug] = place.split("/");
  if (!slug) return words(kind ?? place);
  if (kind === "product") return productName(slug);
  return kind === "blog" ? `Article: ${words(slug)}` : words(slug);
}
function sourceName(source: string): string {
  return source.startsWith("ref:")
    ? `${source.startsWith("ref:ad-") ? "Ad" : "Creator"} link: ${source.slice(4)}`
    : (SOURCE_LABELS[source] ?? source);
}
function countryName(code: string): string {
  if (!code) return "Not known";
  try {
    return new Intl.DisplayNames(["en-GB"], { type: "region" }).of(code) ?? code;
  } catch {
    return code;
  }
}
const dayName = (day: string) =>
  new Date(`${day}T12:00:00Z`).toLocaleDateString("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });

async function isKey(key: string): Promise<boolean> {
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(key));
  return (
    [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, "0")).join("") === KEY_SHA256
  );
}

/** Before the first visit is counted there is no table yet: nothing, then, rather than an error. */
async function read<T>(db: D1Database, sql: string, values: unknown[]): Promise<T[]> {
  try {
    return (
      (
        await db
          .prepare(sql)
          .bind(...values)
          .all<T>()
      ).results ?? []
    );
  } catch (error) {
    if (/no such table/i.test(String(error))) return [];
    throw error;
  }
}

function load(db: D1Database, since: string, f: Filters): Promise<[Total[], Choice[], AdVisits[]]> {
  const only = [
    ["device", f.device],
    ["country", f.country],
    ["source", f.source],
  ].filter(([, value]) => value !== "all");
  const chosen = only.map(([column]) => ` AND ${column} = ?`).join("");
  const values = [since, ...only.map(([, value]) => value)];
  return Promise.all([
    read<Total>(
      db,
      `SELECT day, step, place, depth, SUM(visits) AS visits FROM visit_totals
       WHERE day >= ?${chosen}
       GROUP BY day, step, place, depth HAVING SUM(visits) <> 0`,
      values,
    ),
    read<Choice>(
      db,
      `SELECT DISTINCT country, source FROM visit_totals WHERE day >= ? AND step IN ('page', '${OPENED}')`,
      [since],
    ),
    read<AdVisits>(
      db,
      `SELECT day, source, step, SUM(visits) AS visits FROM visit_totals
       WHERE day >= ?${chosen} AND source LIKE 'ref:ad-%' AND step IN ('${AD_STEPS.join("', '")}')
       GROUP BY day, source, step`,
      values,
    ),
  ]);
}

/** None where it says nothing: the bra and the tape are often added without their page being opened. */
const share = (part: number, whole: number) =>
  whole > 0 && part <= whole ? `<small>${Math.round((part / whole) * 100)}%</small>` : "";
const heads = (labels: [string, string][]) =>
  labels
    .map(
      ([long, short]) =>
        `<th scope="col"><span class="l">${long}</span><span class="s">${short}</span></th>`,
    )
    .join("");

/** All visits, then each product: how many reached each step. */
function stepRows(totals: Total[]): string {
  const rows = new Map<string, Map<string, number>>([["", new Map()]]);
  for (const t of totals) {
    if (t.step === LEFT || AD_STEPS.includes(t.step)) continue;
    const row = rows.get(t.place) ?? new Map<string, number>();
    rows.set(t.place, row.set(t.step, (row.get(t.step) ?? 0) + t.visits));
  }
  const opened = (row: Map<string, number>) => row.get("product") ?? 0;
  return [...rows]
    .sort(([a, x], [b, y]) =>
      a === "" ? -1 : b === "" ? 1 : opened(y) - opened(x) || a.localeCompare(b),
    )
    .map(([product, row]) => {
      // Shares of the first step each row has: a page opened, or this product opened.
      const whole = product ? opened(row) : (row.get("page") ?? 0);
      const cells = STEPS.map((step) => {
        if (product && step === "page") return "<td>–</td>";
        const n = row.get(step) ?? 0;
        return `<td>${n}${step === (product ? "product" : "page") ? "" : share(n, whole)}</td>`;
      }).join("");
      return `<tr${product ? "" : ' class="all"'}><th scope="row">${text(product ? productName(product) : "All visits")}</th>${cells}</tr>`;
    })
    .join("");
}

/** v273: each ad's own link: how many opened it, how many of those went on (they
    scrolled, tapped or typed), and how many didn't. */
function adRows(visits: AdVisits[]): string {
  const links = new Map<string, { opened: number; on: number }>();
  for (const v of visits) {
    const link = links.get(v.source) ?? { opened: 0, on: 0 };
    links.set(v.source, link);
    if (v.step === OPENED) link.opened += v.visits;
    else if (v.step === WENT_ON) link.on += v.visits;
  }
  const rows = [...links].filter(([, { opened }]) => opened > 0).sort(([, a], [, b]) => b.opened - a.opened);
  const line = (name: string, opened: number, on: number, all = false) => {
    const left = Math.max(0, opened - on);
    return `<tr${all ? ' class="all"' : ""}><th scope="row">${text(name)}</th><td>${opened}</td><td>${on}${share(on, opened)}</td><td>${left}${share(left, opened)}</td></tr>`;
  };
  const sum = (of: "opened" | "on") => rows.reduce((n, [, link]) => n + link[of], 0);
  return (
    (rows.length > 1 ? line("All ad links", sum("opened"), sum("on"), true) : "") +
    rows.map(([source, { opened, on }]) => line(source.slice("ref:".length), opened, on)).join("")
  );
}

/** v280: the visits whose seconds are counted: how many still had the page in front of
    them after 3, 10 and 30 seconds, and what they answered to the cookie question. */
function stayRows(visits: AdVisits[]): string {
  const links = new Map<string, Map<string, number>>();
  const all = new Map<string, number>();
  for (const v of visits) {
    const link = links.get(v.source) ?? new Map<string, number>();
    links.set(v.source, link);
    for (const row of [link, all]) row.set(v.step, (row.get(v.step) ?? 0) + v.visits);
  }
  const opened = (row: Map<string, number>) => row.get(TIMED) ?? 0;
  const line = (name: string, row: Map<string, number>, top = false) => {
    const whole = opened(row);
    const count = (step: string) => row.get(step) ?? 0;
    const answers = ANSWERS.map(count);
    const silent = Math.max(0, whole - answers.reduce((a, b) => a + b, 0));
    const cells = [...STAYED.map(count), ...answers, silent]
      .map((n) => `<td>${n}${share(n, whole)}</td>`)
      .join("");
    return `<tr${top ? ' class="all"' : ""}><th scope="row">${text(name)}</th><td>${whole}</td>${cells}</tr>`;
  };
  const rows = [...links]
    .filter(([, row]) => opened(row) > 0)
    .sort(([, a], [, b]) => opened(b) - opened(a));
  return (
    (rows.length > 1 ? line("All ad links", all, true) : "") +
    rows.map(([source, row]) => line(source.slice("ref:".length), row)).join("")
  );
}

/** A message that got lost can leave a total below zero (see readMessage): it counts in the sums, and isn't shown. */
function leftRows(totals: Total[]): string {
  const pages = new Map<string, Map<number, number>>();
  let everyone = 0;
  for (const t of totals) {
    if (t.step !== LEFT) continue;
    const row = pages.get(t.place) ?? new Map<number, number>();
    pages.set(t.place, row.set(t.depth, (row.get(t.depth) ?? 0) + t.visits));
    everyone += t.visits;
  }
  const sum = (row: Map<number, number>) => [...row.values()].reduce((a, b) => a + b, 0);
  return [...pages]
    .filter(([, row]) => sum(row) > 0)
    .sort(([a, x], [b, y]) => sum(y) - sum(x) || a.localeCompare(b))
    .map(([place, row]) => {
      const n = sum(row);
      const cells = DEPTHS.map((d) => {
        const here = Math.max(0, row.get(d) ?? 0);
        return place === "checkout" ? "<td>–</td>" : `<td>${here}${share(here, n)}</td>`;
      }).join("");
      return `<tr><th scope="row">${text(pageName(place))}</th><td>${n}${share(n, everyone)}</td>${cells}</tr>`;
    })
    .join("");
}

function select(
  name: string,
  label: string,
  chosen: string,
  options: [value: string, label: string][],
): string {
  const shown = options.some(([value]) => value === chosen)
    ? options
    : [...options, [chosen, chosen] as [string, string]];
  return `<label>${label}<select name="${name}" onchange="this.form.submit()">${shown
    .map(
      ([v, l]) =>
        `<option value="${text(v)}"${v === chosen ? " selected" : ""}>${text(l)}</option>`,
    )
    .join("")}</select></label>`;
}

const STYLE = `
*{box-sizing:border-box}
body{margin:0;background:#faf9f7;color:#0a0a0a;font:15px/1.45 -apple-system,BlinkMacSystemFont,"Segoe UI",system-ui,sans-serif}
main{max-width:1080px;margin:0 auto;padding:28px 16px 72px}
h1{margin:0;font-size:24px;font-weight:600}h2{margin:40px 0 0;font-size:18px;font-weight:600}
p{margin:6px 0 0;max-width:68ch;color:#555}
form{display:flex;flex-wrap:wrap;gap:12px;margin:20px 0 0}
label{display:grid;gap:4px;font-size:12px;color:#555}
select{height:40px;min-width:130px;max-width:100%;padding:0 10px;border:1px solid #d0d0d0;border-radius:6px;background:#fff;color:inherit;font:15px/1 inherit}
table{width:100%;margin-top:14px;border-collapse:collapse;background:#fff;font-variant-numeric:tabular-nums}
thead th{position:sticky;top:0;background:#0a0a0a;color:#fff;font-size:12px;font-weight:500;text-align:right;vertical-align:bottom;padding:8px 12px}
thead th:first-child{text-align:left}
.day th{padding:22px 12px 6px;background:#faf9f7;font-size:15px;font-weight:600;text-align:left}
tbody th{font-weight:400;text-align:left}
tbody th,td{padding:8px 12px;border-bottom:1px solid #eee;vertical-align:top}
td{text-align:right;white-space:nowrap}
.all th,.all td{font-weight:600}
small{display:block;color:#666;font-size:12px;font-weight:400}
.s{display:none}
details{margin-top:14px}summary{cursor:pointer;color:#555}
@media(max-width:720px){
thead tr,tbody tr:not(.day){display:grid;grid-template-columns:repeat(6,minmax(0,1fr))}
thead tr{position:sticky;top:0;background:#0a0a0a}thead th{position:static;padding:8px 6px;font-size:11px}
thead th:first-child{display:none}
.ads thead tr,.ads tbody tr:not(.day){grid-template-columns:repeat(3,minmax(0,1fr))}
.stay thead tr,.stay tbody tr:not(.day){grid-template-columns:repeat(4,minmax(0,1fr))}
tbody tr:not(.day)>th{grid-column:1/-1;border:0;padding:8px 6px 0}
td{padding:2px 6px 8px}.day{display:block}.day th{display:block;padding:20px 6px 4px}
.l{display:none}.s{display:inline}
}`;

function page(body: string): string {
  return `<!doctype html><html lang="en-GB"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><meta name="referrer" content="no-referrer"><title>Visits | Auvella</title><style>${STYLE}</style></head><body><main><h1>Visits</h1>${body}</main></body></html>`;
}

function report(today: string, f: Filters, totals: Total[], choices: Choice[], adVisits: AdVisits[]): string {
  const countries = [...new Set(choices.map((c) => c.country))].map((c): [string, string] => [
    c,
    countryName(c),
  ]);
  const sources = [...new Set(choices.map((c) => c.source))].map((v): [string, string] => [
    v,
    sourceName(v),
  ]);
  const byName = (a: [string, string], b: [string, string]) => a[1].localeCompare(b[1]);
  const form = `<form>${select(
    "days",
    "Days",
    String(f.days),
    PERIODS.map((d) => [String(d), `Last ${d} days`]),
  )}${select("device", "Seen on", f.device, [
    ["all", "Phone and computer"],
    ["phone", "Phone"],
    ["computer", "Computer"],
  ])}${select("country", "Country", f.country, [["all", "All countries"], ...countries.sort(byName)])}${select(
    "from",
    "Came from",
    f.source,
    [["all", "Everywhere"], ...sources.sort(byName)],
  )}<noscript><button>Show</button></noscript></form>`;
  const intro =
    "<p>How many visits reached each step. Private: anyone who has this page's address can open it.</p>";
  if (!totals.length) return page(`${intro}${form}<h2>No visits counted here yet</h2>`);

  const days = [...new Set(totals.map((t) => t.day))].sort().reverse();
  const head = `<thead><tr><th scope="col">Day and product</th>${heads(STEPS.map((s) => STEP_LABELS[s]))}</tr></thead>`;
  const group = (title: string, rows: string, columns = 7) =>
    `<tbody><tr class="day"><th scope="colgroup" colspan="${columns}">${text(title)}</th></tr>${rows}</tbody>`;
  const dayTitle = (d: string) => (d === today ? `${dayName(d)}, today so far` : dayName(d));
  // All these days together, and under it day by day.
  const adTable = (
    kind: string,
    labels: [long: string, short: string][],
    rowsOf: (visits: AdVisits[]) => string,
  ) => {
    const table = (body: string) =>
      `<table class="${kind}"><thead><tr><th scope="col">Ad link</th>${heads(labels)}</tr></thead>${body}</table>`;
    const daily = days
      .map((d): [string, string] => [d, rowsOf(adVisits.filter((v) => v.day === d))])
      .filter(([, rows]) => rows)
      .map(([d, rows]) => group(dayTitle(d), rows, labels.length + 1))
      .join("");
    return `${table(`<tbody>${rowsOf(adVisits)}</tbody>`)}<details><summary>Day by day</summary>${table(daily)}</details>`;
  };
  const stays = !stayRows(adVisits)
    ? ""
    : `<h2>How long they stayed, and the cookie question</h2><p>This was added later, so “Opened” can be lower here than above. 3, 10 and 30 seconds: the page was still in front of them; time in the background doesn't count. Not answered: everyone else, also those who left before the question was there and those who answered it on an earlier visit. Someone who changes their answer is in both.</p>${adTable(
        "stay",
        [
          ["Opened", "Opened"],
          ["Still there after 3 seconds", "3 sec"],
          ["After 10 seconds", "10 sec"],
          ["After 30 seconds", "30 sec"],
          ["Pressed Accept", "Accept"],
          ["Pressed Decline", "Decline"],
          ["Not answered", "No answer"],
        ],
        stayRows,
      )}`;
  const ads = !adRows(adVisits)
    ? ""
    : `<h2>Ad links</h2><p>Visits through a link with ?ref=ad-… in it, in these ${f.days} days. Opened: the page was there. Went on: they then scrolled, tapped or typed. Didn't scroll or tap: they didn't, or they were gone before the page was ready.</p>${adTable(
        "ads",
        [
          ["Opened", "Opened"],
          ["Went on", "Went on"],
          ["Didn't scroll or tap", "Didn't scroll or tap"],
        ],
        adRows,
      )}${stays}<h2>Every step</h2>`;
  const steps = `<table>${head}${group(`Last ${f.days} days together`, stepRows(totals))}${days
    .map((d) => group(dayTitle(d), stepRows(totals.filter((t) => t.day === d))))
    .join("")}</table>`;
  const left = `<h2>Where people left</h2><p>The last page of each visit in these ${f.days} days, and how far down it they got.</p><table><thead><tr><th scope="col">Page</th>${heads(
    [["Visits", "Visits"], ...DEPTHS.map((d) => DEPTH_LABELS[d])],
  )}</tr></thead><tbody>${leftRows(totals)}</tbody></table>`;
  const notes = `<h2>How it counts</h2><p>Each step counts once per visit. A visit to two products is in both their rows, so the products together can be more than “All visits”. “Bag opened” and “Checkout tapped” count for every product in the bag at that moment.</p><p>A visit starts when the page opens and ends when it's closed or reloaded; half an hour away makes the next one new. Someone who doesn't scroll, tap or type isn't counted, nor someone who leaves before the page is ready; only “Ad links” counts them. A robot that looks at an ad's page can be among those who didn't scroll or tap; most of them are kept out. An ad link's name can have up to 30 letters, numbers, - and _. Days are UK days, and a visit belongs to the day it began. Phone includes tablets.</p><p>To look at the shop without being counted, add ?test=1 to the address each time you open or reload it.</p>`;
  return page(`${intro}${form}${ads}${steps}${left}${notes}`);
}

/** The private page, or null for any other address (a wrong key, too). */
export async function stepReport(
  request: Request,
  url: URL,
  env: unknown,
): Promise<Response | null> {
  const key = request.method === "GET" ? url.pathname.match(PATH)?.[1] : undefined;
  if (!key || !(await isKey(key))) return null;
  const pick = (name: string, allowed: RegExp) => {
    const value = url.searchParams.get(name);
    return value !== null && allowed.test(value) ? value : "all";
  };
  const days = Number(url.searchParams.get("days"));
  const filters: Filters = {
    days: (PERIODS as readonly number[]).includes(days) ? days : PERIODS[0],
    device: pick("device", /^(phone|computer)$/),
    country: pick("country", /^([A-Z]{2})?$/),
    source: pick("from", /^[a-z0-9_:-]{1,40}$/),
  };
  const now = Date.now();
  const db = workerBindings(request, env).VIEWS_DB;
  let html: string;
  try {
    if (!db) throw new Error("no database");
    const since = ukDayOf(now - (filters.days - 1) * DAY_MS);
    const [totals, choices, adVisits] = await within(READ_MS, load(db, since, filters));
    html = report(ukDayOf(now), filters, totals, choices, adVisits);
  } catch (error) {
    console.error("visits page failed", error);
    html = page(
      "<p>The numbers couldn't be loaded just now. Please try again in a minute. The shop isn't affected.</p>",
    );
  }
  return new Response(html, {
    headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "private, no-store",
      "x-robots-tag": "noindex, nofollow, noarchive",
      "referrer-policy": "no-referrer",
      "x-frame-options": "DENY",
    },
  });
}
