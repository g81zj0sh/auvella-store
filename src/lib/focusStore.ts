/*
 * v246 (ads chat, 1 Dec 2026, "focus the store"): for now the store sells
 * bodysuits plus two fixes, the Stick-On Push-Up Bra and Lift Tape. Every
 * other product is unlisted in Shopify (not deleted) and nothing on the site
 * links to it: the menu, footer and homepage only lead to the Bodysuits page,
 * a bodysuit, the bra, the tape or a help/policy page, and every
 * recommendation row is filled from the Bodysuits collection
 * (lib/focusProducts).
 *
 * Every other /collections/<handle> is a TEMPORARY redirect (302, the
 * categories may come back) to the Bodysuits page, query string kept
 * (?ref=, ?colour=, utm_*): server.ts for a visit, the collections route for
 * a click inside the site.
 *
 * Save point: git tag full-store-2026-12-01 (v245, baa29443). What was taken
 * off and how to bring each piece back: docs/full-store-2026-12-01.md.
 *
 * No imports: server.ts reads this before every request.
 */

/** The one collection the site shows. Its page lists whatever Shopify has
    listed in it - no product list here. (A plain string, so a check against
    it doesn't narrow a route's handle to "bodysuits".) */
export const FOCUS_COLLECTION: string = "bodysuits";
export const FOCUS_COLLECTION_PATH = `/collections/${FOCUS_COLLECTION}`;

/** The two fixes, by Shopify handle (lib/addOns has the same two). */
export const FIXES = [
  { handle: "stick-on-push-up-bra", label: "Stick-On Push-Up Bra" },
  { handle: "lift-tape", label: "Lift Tape" },
] as const;
export const FIX_HANDLES: readonly string[] = FIXES.map((f) => f.handle);

/** The menu (desktop and phone), the footer's "More" column and the 404 page. */
export type ShopLink = { label: string; to: "/collections/$handle" | "/product/$handle"; handle: string };
export const SHOP_LINKS: readonly ShopLink[] = [
  { label: "Bodysuits", to: "/collections/$handle", handle: FOCUS_COLLECTION },
  ...FIXES.map((f): ShopLink => ({ label: f.label, to: "/product/$handle", handle: f.handle })),
];

/**
 * Where a request for a collection page other than Bodysuits goes: the
 * Bodysuits page with the same query string. null for the Bodysuits page
 * itself and for anything that isn't /collections/<one segment> (the old
 * theme's /collections/x/products/y goes to the product, lib/legacyRedirects).
 */
export function focusCollectionRedirect(url: URL): string | null {
  if (!/^\/collections\/[^/]+\/?$/i.test(url.pathname)) return null;
  if (url.pathname === FOCUS_COLLECTION_PATH) return null;
  return `${FOCUS_COLLECTION_PATH}${url.search}`;
}
