import type { CSSProperties, ReactNode } from "react";
import { useDelivery } from "@/lib/deliveryPrice";

/*
 * v273 (owner, 27 Dec 2026): the price with delivery, right by the price, in
 * the owner's second, shorter words of that day:
 * - PriceWithDelivery, under a product's name: "£34.99 · £39.97 with delivery",
 *   both prices in one size and weight, and in a smaller line "Free delivery on
 *   2 or more." (in Australia "Free delivery from A$120.").
 * - WithDelivery, in a card: "£39.97 with delivery".
 * - BarPrice, in the small bars, in place of the price: "£39.97 with delivery",
 *   and "£52.49 · free delivery" where the selection is sent free.
 * Every number is Shopify's (lib/deliveryPrice). Where there's no delivery
 * price to name, each says what it said before: the price alone.
 */

type Pieces = {
  /** What the pieces cost together, in `currency`; null where the page can't say. */
  price: number | null;
  currency: string;
};

/** The words, or null where there is no delivery price. `free`: these pieces are sent free by themselves. */
function useWords({ price, currency }: Pieces, free = false) {
  const delivery = useDelivery();
  const sending = delivery.price;
  if (price === null || sending === null || sending?.amount === 0) return null;
  const pieces = delivery.inShown(price, currency);
  const cost = sending ? delivery.inShown(sending.amount, sending.currency) : 0;
  return {
    /* The country's delivery price is on its way, or the page still has the
       prices of the country before: never one with the other. */
    waits: !free && sending?.currency !== currency,
    pieces: delivery.say(pieces),
    paid: free ? "free delivery" : `${delivery.say(pieces + cost)} with delivery`,
    freeFrom: delivery.freeFrom,
  };
}

/** One line in every currency: `most` px, and less (never under `least`) where
 *  the column (cqi: its @container) is too narrow for the words. Their width in
 *  DM Sans 600 is reckoned sign by sign, a little on the safe side. */
function oneLine(words: string, most: number, least: number): CSSProperties {
  const em = [...words].reduce((sum, sign) => {
    if (/[ .,·il]/.test(sign)) return sum + 0.26;
    if (/[1frt]/.test(sign)) return sum + 0.42;
    return sum + (/[0A-DHNOQw€]/.test(sign) ? 0.75 : 0.62);
  }, 0);
  return { fontSize: `clamp(${least}px, ${(100 / em).toFixed(2)}cqi, ${most}px)` };
}

export function PriceWithDelivery({
  price,
  currency,
  two,
  free = false,
  className = "",
  children,
}: Pieces & {
  /** Two of these are sent free (lib/freeDelivery). */
  two: boolean;
  free?: boolean;
  className?: string;
  /** The price as the page shows it. */
  children: ReactNode;
}) {
  const words = useWords({ price, currency }, free);
  const unseen = words?.waits ? "invisible" : undefined;
  return (
    <div className={`@container text-[#0a0a0a] ${className}`}>
      <p
        data-clarity-unmask="true"
        className="text-[22px] font-semibold leading-[27.5px]"
        style={words ? oneLine(`${words.pieces} · ${words.paid}`, 22, 15) : undefined}
      >
        {children}
        {words && (
          <span data-with-delivery={words.waits ? "waits" : ""} className={unseen}>
            {" · "}
            <span className="inline-block">{words.paid}</span>
          </span>
        )}
      </p>
      {words && !free && (
        <p
          data-free-from=""
          data-clarity-unmask="true"
          className={`mt-1 text-[15px] leading-snug ${unseen ?? ""}`}
        >
          {words.freeFrom(two)}
        </p>
      )}
    </div>
  );
}

/** For a card that isn't sent free by itself. A span: it stands inside a label. */
export function WithDelivery({ className = "", ...pieces }: Pieces & { className?: string }) {
  const words = useWords(pieces);
  if (!words) return null;
  return (
    <span
      data-with-delivery={words.waits ? "waits" : ""}
      data-clarity-unmask="true"
      className={`block ${words.waits ? "invisible " : ""}${className}`}
    >
      {words.paid}
    </span>
  );
}

export function BarPrice({
  free,
  children,
  ...pieces
}: Pieces & {
  free: boolean;
  /** The price as it stood here before: while there is no delivery price to add. */
  children: ReactNode;
}) {
  const words = useWords(pieces, free);
  const line = words && !words.waits ? (free ? `${words.pieces} · ${words.paid}` : words.paid) : null;
  return (
    <p
      data-bar-price=""
      data-clarity-unmask="true"
      className="text-[15px] font-semibold leading-tight text-[#0a0a0a]"
      style={line ? oneLine(line, 15, 12.5) : undefined}
    >
      {line ?? children}
    </p>
  );
}
