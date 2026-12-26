import { CheckBadge } from "@/components/site/CheckBadge";
import { PaymentLogos } from "@/components/site/PaymentLogos";
import { isFinalSale, isHygieneItem } from "@/lib/returnsPolicy";

/*
 * v243 (ads chat, 30 Nov 2026): the guarantee box, 12px under the arrives-by
 * line on every product page. Its wording must match the Returns & Refund
 * Policy (unworn with tags; the customer pays return postage), so never "no
 * questions asked", "free returns" or "money-back guarantee".
 * - Most products: "30-day returns" - unworn with the tags on.
 * - Hygiene items (the Stick-On Push-Up Bra, the Lift Tape; lib/returnsPolicy):
 *   unused, in its original packaging.
 * - Final sale (underwear, the silk sleep mask): "Hygiene final sale".
 * Under a thin divider: the delivery line (the page's own free-delivery rule)
 * and the grey payment logos. Accent: blush #FAF6F7, dusty rose #B99099.
 */
export const GUARANTEE_HEADING = "30-day returns";
export const FINAL_SALE_HEADING = "Hygiene final sale";
export const FINAL_SALE_TEXT =
  "For hygiene reasons this can't be returned, but anything faulty or wrong is always replaced or refunded.";
export function guaranteeText(hygiene: boolean): string {
  return `Try it at home. If the fit isn't right, send it back ${
    hygiene ? "unused, in its original packaging," : "unworn with the tags on"
  } within 30 days of delivery for a refund or exchange.`;
}

/** v244 (ads chat): on bodysuit pages the Tracked delivery promise is the box's last line.
 *  v254 (owner, 6 Dec 2026): reworded, the same line the bag shows. */
export const TRACKED_LINE = "Lost or damaged on the way? We replace or refund it, free.";

/** v254 (owner, 6 Dec 2026): on bodysuit pages the returns text ends with this. */
export const REFUND_PROMISE =
  "Refunds go back to how you paid within 5 working days of your return reaching us, never store credit.";

/** v271: an item of the delivery line stays in one piece, but not on a page Chrome has
 *  translated (it marks <html> with this class): there an item can be longer than a
 *  phone is wide. It made the whole page wider, and Checkout in the bag was off the
 *  screen. The box's overflow-x-clip is for translators that mark nothing. */
const ONE_ITEM =
  "whitespace-nowrap [.translated-ltr_&]:whitespace-normal [.translated-rtl_&]:whitespace-normal";

export function GuaranteeBox({
  handle,
  title,
  delivery,
  tracked = false,
  refunds = false,
  className = "",
}: {
  handle: string;
  title: string;
  /** The page's free-delivery line, e.g. "Free delivery on 2+ items (excl. underwear)". */
  delivery: string;
  /** v244: end with the Tracked delivery line (bodysuit pages, in place of its badge). */
  tracked?: boolean;
  /** v254: end the returns text with the refund promise (bodysuit pages). */
  refunds?: boolean;
  className?: string;
}) {
  const finalSale = isFinalSale(handle);
  const hygiene = !finalSale && isHygieneItem(handle, title);
  const text = finalSale
    ? FINAL_SALE_TEXT
    : refunds
      ? `${guaranteeText(hygiene)} ${REFUND_PROMISE}`
      : guaranteeText(hygiene);
  return (
    <section
      aria-label="Our guarantee"
      data-guarantee-box=""
      className={`overflow-x-clip rounded-[10px] border border-[#B99099] bg-[#FAF6F7] px-[14px] py-3 ${className}`}
    >
      <div className="flex items-start gap-3">
        <CheckBadge color="#B99099" className="h-6 w-6 shrink-0" />
        <div className="min-w-0">
          <p className="text-[14px] font-bold leading-[20px] text-[#1A1A1A]">{finalSale ? FINAL_SALE_HEADING : GUARANTEE_HEADING}</p>
          <p className="mt-0.5 text-[13px] leading-[19px] text-[#444444]">{text}</p>
        </div>
      </div>
      <div className="mt-3 border-t border-[#E7D9DC] pt-2.5">
        {/* One line where it fits; where it doesn't, it breaks between the
            three items, never inside one, into two even lines. */}
        <p className="text-[12px] leading-[17px] text-[#444444] [text-wrap:balance]">
          <span className={ONE_ITEM}>{delivery} ·</span> <span className={ONE_ITEM}>Tracked delivery ·</span>{" "}
          <span className={ONE_ITEM}>Secure checkout</span>
        </p>
        <PaymentLogos className="mt-2" />
        {tracked && (
          <p data-tracked-line="" className="mt-2 text-[12px] leading-[17px] text-[#444444]">
            {TRACKED_LINE}
          </p>
        )}
      </div>
    </section>
  );
}
