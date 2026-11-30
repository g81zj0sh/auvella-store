/*
 * Creator referral links (v241, the ads chat's brief of 29 Nov 2026), so
 * creators can be paid 15% on the sales they bring.
 *
 * A creator's link carries ?ref=<name> (e.g. /product/...?ref=diwali). The
 * name is kept IN MEMORY for this visit only - no cookie, no localStorage:
 * it isn't essential, and storing it would need consent. When the visitor
 * next creates or updates their Shopify cart - and before checkout - the cart
 * gets the attribute creator_ref = <name>, which then shows on the order in
 * Shopify admin. A later ?ref= in the same visit replaces the earlier one.
 * Nothing visible changes.
 *
 * Accepted names: lowercase letters, numbers, - and _, up to 30 characters
 * (a capitalised link, ?ref=Diwali, is read as "diwali"); anything else is
 * ignored.
 */

export const CREATOR_REF_KEY = "creator_ref";
const VALID = /^[a-z0-9_-]{1,30}$/;

let pending: string | null = null;
/** The cart this visit's name was last put on, and which name. */
let applied: { cartId: string; ref: string } | null = null;
const listeners = new Set<() => void>();

/** Reads ?ref= from a URL's query string; a valid name becomes this visit's. */
export function captureCreatorRef(search: string): void {
  let raw: string | null = null;
  try {
    raw = new URLSearchParams(search).get("ref");
  } catch {
    return;
  }
  if (raw == null) return;
  const name = raw.trim().toLowerCase();
  if (!VALID.test(name) || name === pending) return;
  pending = name;
  for (const l of listeners) l();
}

export function creatorRef(): string | null {
  return pending;
}

/** Called when a new name arrives in this visit. */
export function onCreatorRef(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** For cartCreate: the attribute, when this visit has a name. */
export function creatorRefAttributes(): Array<{ key: string; value: string }> | undefined {
  return pending ? [{ key: CREATOR_REF_KEY, value: pending }] : undefined;
}

/** A cart made with the name already on it. */
export function markCreatorRefApplied(cartId: string, ref: string | null = pending): void {
  if (ref) applied = { cartId, ref };
}

/** True when this cart still lacks this visit's name. */
export function creatorRefNeeded(cartId: string | null | undefined): boolean {
  return !!pending && !!cartId && !(applied && applied.cartId === cartId && applied.ref === pending);
}

/** For tests only. */
export function resetCreatorRefForTests(): void {
  pending = null;
  applied = null;
}
