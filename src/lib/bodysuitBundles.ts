import { BF_TIERS, bfTotal } from "@/lib/blackFriday";
import { decSaving } from "@/lib/decemberOffer";
import { MULTI_BUY_TIERS, tierTotal, type MultiBuyTier } from "@/lib/duoDeal";

/*
 * v244 (ads chat, 30 Nov 2026): the bodysuit pages' three bundle cards -
 * "Just One", "The Daily Rotation (Buy 2)", "The Full Refresh (Buy 3+)" -
 * above Add to Bag, priced from whichever discount is live, never typed in:
 * - "bf": Black Friday (lib/blackFriday) - 20% off one, 30% two, 40% three+.
 * - "december": second bodysuit half price (lib/decemberOffer) - Shopify's
 *   "Buy 1 item, get 1 item at 50% off", unlimited uses per order.
 * - "duo": from Fri 1 Jan, the normal Multi-buy (lib/duoDeal) on the six
 *   bodysuits in it; the other two have no cards then.
 */

/** The third card's quantity (owner may switch it to 4). */
export const FULL_REFRESH_QTY: number = 3;

export type BundleOffer = "bf" | "december" | "duo";

export function bundleTiers(offer: BundleOffer): MultiBuyTier[] {
  const third = (t: MultiBuyTier) => (t.orMore ? { ...t, quantity: FULL_REFRESH_QTY } : t);
  if (offer === "bf") return BF_TIERS.map(third);
  if (offer === "december")
    return [
      { quantity: 1, percent: 0 },
      { quantity: 2, percent: 0 },
      { quantity: FULL_REFRESH_QTY, percent: 0, orMore: true },
    ];
  return MULTI_BUY_TIERS.map(third);
}

/** What checkout charges for these unit prices under the live offer. */
export function bundleTotal(offer: BundleOffer, units: number[], percent: number): number {
  if (offer === "bf") return bfTotal(units, percent);
  if (offer === "december") {
    const full = units.reduce((s, u) => s + u, 0);
    return Math.round((full - decSaving(units)) * 100) / 100;
  }
  return tierTotal(units, percent);
}

/** The cards' names and quantities. */
export function bundleName(quantity: number): { name: string; qty: string | null } {
  if (quantity <= 1) return { name: "Just One", qty: null };
  if (quantity === 2) return { name: "The Daily Rotation", qty: "(Buy 2)" };
  return { name: "The Full Refresh", qty: `(Buy ${quantity}+)` };
}

/** The accent pill above the cards (none for the normal Multi-buy). */
export const BUNDLE_PILL: Record<BundleOffer, string | null> = {
  bf: "Black Friday",
  december: "December · Second bodysuit half price",
  duo: null,
};

/** The grey note under the cards. */
export function bundleNote(offer: BundleOffer): string {
  return offer === "duo"
    ? "Any sizes or colours of this product — the saving applies automatically at checkout."
    : "Mix any bodysuits: 2 or more count together. The saving applies automatically at checkout.";
}
