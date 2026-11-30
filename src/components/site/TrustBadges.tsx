import { Link } from "@tanstack/react-router";
import { BadgeCheck, PackageCheck, ShieldCheck, Truck, type LucideIcon } from "lucide-react";
import { HYGIENE_DETAIL, HYGIENE_TITLE, isFinalSale, isHygieneItem } from "@/lib/returnsPolicy";

/*
 * "Auvella Guarantee" badges under the Add to Bag button (v158, copy v159).
 *
 * - Try-On Guarantee = the 30-day returns/exchanges (unworn, tags on); final-
 *   sale items (underwear, eye mask) show their final-sale line instead.
 *   v238 (owner, 24 Nov 2026): hygiene items (the stick-on bra, tape, nipple
 *   covers; lib/returnsPolicy) show "Hygiene item" - unused only.
 * - v235 (owner, 13 Nov 2026): the "4–9 Day Delivery" badge is gone - the
 *   delivery dates sit under Add to Bag and in the bag - so the row has two.
 * - No-Roll Waistband Promise on items with a waistband (see hasWaistband),
 *   backed by the supplier's (Teemdrop) testing and customer base, per the
 *   owner, 10 Oct 2026. Everything else keeps Tracked delivery in that slot.
 */
interface Badge {
  icon: LucideIcon;
  title: string;
  detail: string;
  slug?: "shipping" | "returns";
}

/*
 * Shorts, trousers and pants, briefs and thongs, and lounge, pyjama and
 * trouser sets. Not swimwear (bikini bottoms), bras, bodysuits, dresses, the
 * robe, the jumpsuit or the waist shapers. Matches 12 of the 51 live products
 * (10 Oct 2026).
 */
const WAISTBAND =
  /\b(shorts|trousers?|pants|leggings|briefs?|thongs?|lounge set|pyjama set|pajama set)\b/i;

function hasWaistband(title: string, productType = ""): boolean {
  return !/swim/i.test(productType) && WAISTBAND.test(title);
}

const TRACKED: Badge = {
  icon: Truck,
  title: "Tracked delivery",
  detail: "Lost or damaged parcels replaced or refunded",
  slug: "shipping",
};
const NO_ROLL: Badge = {
  icon: BadgeCheck,
  title: "No-Roll Waistband Promise",
  detail: "Stays in place as you move",
};

/*
 * v243 (ads chat, 30 Nov 2026): the Try-On Guarantee badge is gone - the
 * guarantee box under Add to Bag (components/site/GuaranteeBox) says it now -
 * and Tracked delivery stays. Final-sale and hygiene items keep their badges.
 */
export function TrustBadges({
  handle,
  title,
  productType,
}: {
  handle: string;
  title: string;
  productType?: string;
}) {
  const returns: Badge | null = isFinalSale(handle)
    ? {
        icon: ShieldCheck,
        title: "Final sale for hygiene",
        detail: "Faulty or wrong items replaced or refunded at no cost",
        slug: "returns",
      }
    : isHygieneItem(handle, title)
      ? {
          icon: PackageCheck,
          title: HYGIENE_TITLE,
          detail: HYGIENE_DETAIL,
          slug: "returns",
        }
      : null;
  const waistband = hasWaistband(title, productType);
  const badges: Badge[] = returns
    ? [returns, waistband ? NO_ROLL : TRACKED]
    : waistband
      ? [NO_ROLL, TRACKED]
      : [TRACKED];

  return (
    <ul
      aria-label="Our promises"
      className={`mt-4 grid ${badges.length > 1 ? "grid-cols-2" : "grid-cols-1"} gap-3 border-y border-[#EBEBEB] py-4`}
    >
      {badges.map(({ icon: Icon, title, detail, slug }, i) => {
        const body = (
          <>
            <Icon aria-hidden="true" className="h-5 w-5 text-[#0a0a0a]" strokeWidth={1.5} />
            <span
              className={`text-[11px] font-medium leading-tight text-[#0a0a0a] ${
                slug ? "underline-offset-2 group-hover:underline" : ""
              }`}
            >
              {title}
            </span>
            <span className="text-[10px] leading-snug text-[#666666]">{detail}</span>
          </>
        );
        return (
          <li key={`${i}-${title}`}>
            {slug ? (
              <Link
                to="/pages/$slug"
                params={{ slug }}
                className="group flex flex-col items-center gap-1.5 text-center"
              >
                {body}
              </Link>
            ) : (
              <div className="flex flex-col items-center gap-1.5 text-center">{body}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
