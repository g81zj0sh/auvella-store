/*
 * Step counter, server side (v269, owner, 24 Dec 2026). lib/stepCounter tells
 * how far a visit got; this adds it to the daily totals in Cloudflare D1
 * (binding VIEWS_DB, table visit_totals). lib/stepReport shows them.
 *
 *   POST /api/steps   always answers 204, at once; the totals are written after
 *
 * Totals are all there is: per UK day, step, product (or page), phone or
 * computer, country and where people came from. No IP address, no browser
 * string, no ID, nothing about one visit. The country is Cloudflare's, as in
 * lib/countryApi.
 *
 * A database that fails or hangs costs a count, never a page: nobody waits for
 * it, and the work gives up after WRITE_MS (see lib/workerEnv).
 */

import { visitorCountry } from "@/lib/countryApi";
import { ukDayOf } from "@/lib/ukDay";
import { within, workerBindings, workerWaitUntil, type D1Database } from "@/lib/workerEnv";

export const STEPS = ["page", "product", "size", "added", "bag", "checkout"] as const;
/** The last page of a visit, with how far down it they got. Its place is the
    page's path, or "checkout" for a visit that went on to Shopify's checkout. */
export const LEFT = "left";
export const DEPTHS = [0, 25, 50, 75, 100] as const;
/** v273 (owner, 27 Dec 2026): two steps of visits through an ad's own link
    (?ref=ad-...), and of no other: counted as soon as the page is there, and at the
    first scroll, tap or key press. */
export const OPENED = "opened";
export const WENT_ON = "on";
/** v280 (31 Dec 2026): and these, each sent as it happens. "timed" is an opening
    whose seconds are counted too: the report needs it to know what the others are a
    share of, because openings from before v280 have no seconds. */
export const TIMED = "timed";
export const STAYED = ["stay3", "stay10", "stay30"] as const;
export const ANSWERS = ["accept", "decline"] as const;
export const AD_STEPS: readonly string[] = [OPENED, WENT_ON, TIMED, ...STAYED, ...ANSWERS];
const AD = /^ref:ad-/;

const LIVE_HOST = "auvellawear.com";
const WRITE_MS = 10 * 1000;
const MAX_MESSAGE = 4000;
const MAX_STEPS = 40;
/** What one server writes in a minute at most: far more than visitors need, and
 *  someone sending made-up visits can't flood the database (reviews use it too). */
const MAX_ROWS_A_MINUTE = 2000;
/** The day of a visit that began longer ago than this is a guess: not counted. */
const MAX_AGE_S = 48 * 60 * 60;
const BOT =
  /bot|crawl|spider|slurp|facebookexternalhit|preview|headless|lighthouse|pagespeed|gtmetrix|python|curl|wget|httpclient/i;
const HANDLE = /^([a-z0-9][a-z0-9-]{0,100})?$/;
const PLACE = /^(checkout|\/|(\/[a-z0-9][a-z0-9_-]{0,100}){1,2})$/;
const SOURCE =
  /^(instagram|tiktok|google|facebook|meta|chatgpt|shop|other|direct|ref:[a-z0-9_-]{1,30})$/;

/** What to add to one total: 1, or -1 for the last page an earlier message named. */
type Row = [step: string, place: string, depth: number, visits: 1 | -1];
type Message = { day: string; device: "phone" | "computer"; from: string; rows: Row[] };

let tableReady = false;

/** Made once per server. Every visit waits only for its OWN statement, never
 *  for one started by another visit (see ensureTable in lib/reviewsServer). */
async function ensureTable(db: D1Database): Promise<void> {
  if (tableReady) return;
  await db
    .prepare(
      `CREATE TABLE IF NOT EXISTS visit_totals (
         day TEXT NOT NULL,
         step TEXT NOT NULL,
         place TEXT NOT NULL,
         depth INTEGER NOT NULL,
         device TEXT NOT NULL,
         country TEXT NOT NULL,
         source TEXT NOT NULL,
         visits INTEGER NOT NULL,
         PRIMARY KEY (day, step, place, depth, device, country, source)
       ) WITHOUT ROWID`,
    )
    .run();
  tableReady = true;
}

let minute = 0;
let written = 0;
function roomFor(rows: number): boolean {
  const now = Math.floor(Date.now() / 60_000);
  if (now !== minute) {
    minute = now;
    written = 0;
  }
  written += rows;
  return written <= MAX_ROWS_A_MINUTE;
}

/** Only the live shop's own pages count: not previews, not this PC, not another site. */
function fromTheShop(request: Request): boolean {
  if (request.headers.get("host") !== LIVE_HOST) return false;
  const origin = request.headers.get("origin");
  return origin
    ? origin === `https://${LIVE_HOST}`
    : request.headers.get("sec-fetch-site") === "same-origin";
}

function leftRow(value: unknown, visits: 1 | -1): Row | null {
  if (!Array.isArray(value)) return null;
  const [place, depth] = value as unknown[];
  if (typeof place !== "string" || !(DEPTHS as readonly unknown[]).includes(depth)) return null;
  // An address nobody made a page for still says where they were: at an unknown page.
  const path = place.toLowerCase();
  return [LEFT, PLACE.test(path) ? path : "?", depth as number, visits];
}

/** What a page may send, or null. Anyone can send anything: only known words get through. */
export function readMessage(text: string, now: number): Message | null {
  if (text.length > MAX_MESSAGE) return null;
  let raw: Record<string, unknown>;
  try {
    raw = JSON.parse(text) as Record<string, unknown>;
  } catch {
    return null;
  }
  if (!raw || typeof raw !== "object") return null;
  const { age, device, from, steps } = raw;
  if (typeof age !== "number" || !(age >= 0 && age <= MAX_AGE_S)) return null;
  if (device !== "phone" && device !== "computer") return null;
  if (typeof from !== "string" || !SOURCE.test(from)) return null;
  if (!Array.isArray(steps) || steps.length > MAX_STEPS) return null;
  const rows = new Map<string, Row>();
  for (const entry of steps as unknown[]) {
    const [step, product] = Array.isArray(entry) ? (entry as unknown[]) : [];
    if (typeof product !== "string" || !HANDLE.test(product)) return null;
    const ofAds = AD_STEPS.includes(step as string);
    if (ofAds ? product || !AD.test(from) : !(STEPS as readonly unknown[]).includes(step)) return null;
    rows.set(`${step} ${product}`, [step as string, product, 0, 1]);
  }
  const left = leftRow(raw.left, 1);
  const before = leftRow(raw.before, -1);
  /* Only ever moved, so a visit adds up to exactly one last page - also when a
     message gets lost or overtakes another: one total is then below zero. */
  if (left) rows.set(LEFT, left);
  if (left && before) rows.set("before", before);
  if (!rows.size) return null;
  return { day: ukDayOf(now - age * 1000), device, from, rows: [...rows.values()] };
}

async function save(
  db: D1Database,
  { day, device, from, rows }: Message,
  country: string,
): Promise<void> {
  await ensureTable(db);
  await db
    .prepare(
      `INSERT INTO visit_totals (day, step, place, depth, device, country, source, visits)
       SELECT ?1, json_extract(value, '$[0]'), json_extract(value, '$[1]'), json_extract(value, '$[2]'), ?2, ?3, ?4, json_extract(value, '$[3]')
       FROM json_each(?5) WHERE true
       ON CONFLICT (day, step, place, depth, device, country, source) DO UPDATE SET visits = visits + excluded.visits`,
    )
    .bind(day, device, country, from, JSON.stringify(rows))
    .run();
}

/** The answer for /api/steps, or null for any other path. */
export async function countSteps(
  request: Request,
  url: URL,
  env: unknown,
): Promise<Response | null> {
  if (url.pathname !== "/api/steps") return null;
  const headers = { "cache-control": "no-store" };
  if (request.method !== "POST")
    return new Response(null, { status: 405, headers: { ...headers, allow: "POST" } });
  try {
    const tooLong = Number(request.headers.get("content-length")) > MAX_MESSAGE;
    if (!tooLong && fromTheShop(request) && !BOT.test(request.headers.get("user-agent") ?? "")) {
      const message = readMessage(await request.text(), Date.now());
      const db = workerBindings(request, env).VIEWS_DB;
      if (message && db && roomFor(message.rows.length)) {
        const saving = within(WRITE_MS, save(db, message, visitorCountry(request) ?? "")).catch(
          (error) => console.error("step counter failed", error),
        );
        workerWaitUntil(request, undefined)?.(saving);
      }
    }
  } catch (error) {
    console.error("step counter failed", error);
  }
  return new Response(null, { status: 204, headers });
}
