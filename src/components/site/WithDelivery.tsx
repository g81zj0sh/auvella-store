import { useDelivery } from "@/lib/deliveryPrice";

/*
 * v273 (owner, 27 Dec 2026): the price with delivery, right by the price:
 * "£39.97 with delivery (£34.99 + £4.98). Free delivery on 2 or more."
 * In the price's own size, weight and colour (each place passes its own), so
 * that what she pays is as easy to read as the price itself. Every number is
 * Shopify's (lib/deliveryPrice). Spans, because it stands inside labels too.
 */
export function WithDelivery({
  price,
  currency,
  two,
  free = false,
  className = "",
}: {
  /** What the pieces cost together, in `currency`; null where the page can't say. */
  price: number | null;
  currency: string;
  /** Two of these are sent free (lib/freeDelivery). */
  two: boolean;
  /** These pieces are sent free by themselves. */
  free?: boolean;
  className?: string;
}) {
  const delivery = useDelivery();
  const sending = delivery.price;
  if (price === null || sending === null || sending?.amount === 0) return null;
  /* The country's delivery price is on its way, or the page still has the
     prices of the country before: the line keeps its place, unseen. */
  const waits = !free && sending?.currency !== currency;
  const pieces = delivery.inShown(price, currency);
  const cost = sending ? delivery.inShown(sending.amount, sending.currency) : 0;
  const parts = free
    ? ["Free delivery."]
    : [
        `${delivery.say(pieces + cost)} with delivery`,
        `(${delivery.say(pieces)} + ${delivery.say(cost)}).`,
        delivery.freeFrom(two),
      ];
  return (
    <span
      data-with-delivery={waits ? "waits" : ""}
      data-clarity-unmask="true"
      className={`block ${waits ? "invisible " : ""}${className}`}
    >
      {/* A line breaks between these, not inside one. */}
      {parts.map((part, i) => (
        <span key={i}>
          {i > 0 && " "}
          <span className="inline-block max-w-full">{part}</span>
        </span>
      ))}
    </span>
  );
}
