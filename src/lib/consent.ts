/*
 * Cookie consent.
 *
 * The storefront loads the Meta Pixel, which is a non-essential tracking
 * technology. Under UK PECR (and the GDPR standard of consent it borrows),
 * that may only load AFTER the visitor has agreed — so initMetaPixel() is
 * gated on hasMarketingConsent() and nothing fires until a choice is made.
 *
 * Two things this deliberately does NOT do:
 *
 *  - It does not treat "no answer yet" as consent. Silence is not consent and
 *    a closed banner is not acceptance.
 *  - It does not make declining harder than accepting. The ICO has been
 *    explicit that refusing must be as easy as agreeing, so both buttons sit
 *    together with equal weight. Several large retailers show a prominent
 *    "Accept all" against a faint "Settings" link; that is not a pattern to
 *    copy.
 *
 * Essential storage (the bag, shipping country, currency) is exempt — it is
 * strictly necessary to provide a service the visitor asked for — so it keeps
 * working regardless of the answer here.
 */

import { held, refused, safeStorage } from "@/lib/safeStorage";

const KEY = "auvella_cookie_consent_v1";

export type ConsentChoice = "accepted" | "declined";
export type ConsentState = ConsentChoice | null;

type Listener = (state: ConsentState) => void;
const listeners = new Set<Listener>();

export function readConsent(): ConsentState {
  if (typeof window === "undefined") return null;
  const v = safeStorage.getItem(KEY); // First: it notes what another tab has saved.
  const now = held(KEY);
  const no = refused.get(KEY);
  // v265: a Decline the browser shows always counts, also over an Accept that couldn't be saved.
  if ([v, now, no?.said].includes("declined")) return "declined";
  /* An Accept counts while the browser shows it, or in the tab where it was
     given if the browser never kept it and has said the same ever since. One that
     it kept and no longer shows may have been taken back in another tab: no
     answer, as before v265. */
  const onlyHere = !!no && no.said === now;
  return now === "accepted" || (v === "accepted" && onlyHere) ? "accepted" : null;
}

export function setConsent(choice: ConsentChoice): void {
  /* Where the browser won't keep it (private mode, site data blocked), the
     answer lasts while the page is open, which is acceptable. v265: until then
     it was forgotten at once, and a Decline was not on the checkout link. (An
     Accept taken back reloads the page: there the banner asks again, and nothing
     goes out before it is answered.) */
  safeStorage.setItem(KEY, choice);
  /* A Decline the browser wouldn't keep: whatever it shows next is taken as from
     before, so that no older Accept counts over it. */
  const no = refused.get(KEY);
  if (choice === "declined" && no) no.seen = undefined;
  /* A Decline it didn't keep, with an older Accept still saved: that one has to
     go, or it would count again after the reload. */
  if (choice === "declined" && held(KEY) === "accepted") {
    safeStorage.removeItem(KEY);
    safeStorage.setItem(KEY, choice);
  }
  for (const l of listeners) l(choice);
}

/** Clears the stored answer so the banner is shown again. */
export function resetConsent(): void {
  safeStorage.removeItem(KEY);
  for (const l of listeners) l(null);
}

export function onConsentChange(fn: Listener): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/*
 * v188: "Cookie settings" in the footer brings the banner back so a choice
 * can be changed later - withdrawing has to be as easy as agreeing. Just a
 * signal; the banner is the only listener and what a choice does is unchanged.
 */
const openers = new Set<() => void>();

export function openCookieSettings(): void {
  for (const fn of openers) fn();
}

export function onCookieSettingsOpen(fn: () => void): () => void {
  openers.add(fn);
  return () => openers.delete(fn);
}

/** True only on an explicit yes. Unanswered means no. */
export function hasMarketingConsent(): boolean {
  return readConsent() === "accepted";
}
