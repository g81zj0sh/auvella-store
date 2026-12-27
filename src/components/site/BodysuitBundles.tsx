import { Lock, MapPin, Truck } from "lucide-react";
import { useState, type CSSProperties, type ReactNode } from "react";
import { WithDelivery } from "@/components/site/WithDelivery";
import { shopifyImg } from "@/lib/shopify";
import { PERK_UNLOCK, WASH_BAG } from "@/lib/perks";

/*
 * v244 (ads chat, 30 Nov 2026, after Smooche): the bodysuit buy box's bundle
 * cards and free-gift tiles, above Add to Bag (lib/bodysuitBundles).
 *
 * Cards: an accent offer pill, then three stacked single-row cards - a radio,
 * the name (15px 600) and quantity (grey 13px), a "Save £x" pill only when
 * there's a real saving; on the right the price (16px 600) over the full price
 * struck (grey 12px), again only with a real saving. Selected: 1.5px #151515
 * edge on blush #FAF6F7; unselected: 1px #E3E3E3 on white. 10px corners.
 * v265 (ads chat, 22 Dec 2026): after "Save £x", in the same style, "Free
 * delivery" and "Free wash bag" where that card's quantity earns them by
 * itself (the product page asks the gift tiles' own rules, with an empty bag).
 * Never a value: the wash bag has never been sold by itself.
 * v273 (owner, 27 Dec 2026): a card that isn't sent free by itself ("Just One",
 * in Australia Buy 2 as well) names its price with delivery under the name, in
 * the price's own size: "£39.97 with delivery" (WithDelivery).
 *
 * Gift tiles: free delivery (2+ items) and the mesh wash bag (3+ bodysuits) -
 * unlocked from exactly what the bag will hold once this selection is added
 * (lib/perks perkPlan and the free-delivery rule), so the tiles, the bag and
 * checkout always agree. No "worth £x". v245: how they unlock (and that a
 * locked one can be tapped) is described above FreeGifts. v254 (owner, 6 Dec
 * 2026): the middle tile (the paid parcel cover's free Buy 2 version) is gone,
 * so two tiles, side by side. v262 (ads chat, 18 Dec 2026): "Tracked shipping"
 * comes first, on at every quantity. It's no gift and never says free: one
 * bodysuit still pays for delivery.
 */

export type BundleCardOption = {
  quantity: number;
  name: string;
  qty: string | null;
  /** The price for the selection, formatted. */
  total: string;
  /** The same items at full price, only when there's a real saving. */
  full: string | null;
  saving: string | null;
  /** v265: what this quantity earns by itself, whatever is in the bag. */
  free: { delivery: boolean; washbag: boolean };
  /** v273: for a quantity that isn't sent free by itself. */
  paysDelivery: { price: number; currency: string } | null;
};

/** A card's small pills: the saving, then what comes free. */
const CARD_PILL =
  "whitespace-nowrap rounded-pill border border-[#B99099] bg-[#FAF6F7] px-2 py-px text-[11px] font-semibold text-[#151515]";

export function BundleCards({
  name,
  pill,
  options,
  value,
  onChange,
}: {
  name: string;
  pill: string | null;
  options: BundleCardOption[];
  value: number;
  onChange: (quantity: number) => void;
}) {
  return (
    <fieldset data-bundle-cards="">
      <legend className="sr-only">Choose a bundle</legend>
      {pill && (
        <span
          data-offer-pill=""
          className="inline-block rounded-pill border border-[#B99099] bg-[#FAF6F7] px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#151515]"
        >
          {pill}
        </span>
      )}
      <div className={`${pill ? "mt-3" : ""} flex flex-col gap-2`}>
        {options.map((o) => {
          const active = o.quantity === value;
          const id = `${name}-${o.quantity}`;
          return (
            <label
              key={o.quantity}
              htmlFor={id}
              data-bundle-card=""
              data-active={active ? "" : undefined}
              className={`flex min-h-[64px] cursor-pointer flex-col justify-center rounded-[10px] px-4 py-3.5 transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[#151515] ${
                // A 1.5px edge: Chrome draws a 1.5px border at 1px, so 1px + a 0.5px inset shadow.
                active
                  ? "border border-[#151515] bg-[#FAF6F7] [box-shadow:inset_0_0_0_0.5px_#151515]"
                  : "border border-[#E3E3E3] bg-white hover:border-[#9a9a9a]"
              }`}
            >
              <input
                id={id}
                type="radio"
                name={name}
                value={o.quantity}
                checked={active}
                onChange={() => onChange(o.quantity)}
                className="sr-only"
              />
              <span className="flex items-center justify-between gap-3">
              <span className="flex min-w-0 items-center gap-3">
                <span
                  aria-hidden="true"
                  className={`grid h-[18px] w-[18px] shrink-0 place-items-center rounded-full border-[1.5px] ${
                    active ? "border-[#151515]" : "border-[#9a9a9a]"
                  }`}
                >
                  {active && <span className="h-2 w-2 rounded-full bg-[#151515]" />}
                </span>
                {/* Name, quantity and pills wrap as whole pieces on a phone. v265: at most 310px,
                    so that a free pill never fits on the first line, after "Save": in some fonts
                    it would and in others not, and the card would jump as the shop's own font
                    arrives. ("Save" stays on the line it was on, on phones mostly the second.) */}
                <span className="flex min-w-0 max-w-[310px] flex-wrap items-center gap-x-1.5 gap-y-1 leading-snug">
                  <span data-bundle-name="" className="text-[15px] font-semibold text-[#151515]">
                    {o.name}
                  </span>
                  {o.qty && (
                    <span data-bundle-qty="" className="text-[13px] text-[#6b6b6b]">
                      {o.qty}
                    </span>
                  )}
                  {o.saving && (
                    <span data-save-pill="" data-clarity-unmask="true" className={CARD_PILL}>
                      Save {o.saving}
                    </span>
                  )}
                  {o.free.delivery && (
                    <span data-free-pill="delivery" className={CARD_PILL}>
                      Free delivery
                    </span>
                  )}
                  {o.free.washbag && (
                    <span data-free-pill="washbag" className={CARD_PILL}>
                      Free wash bag
                    </span>
                  )}
                </span>
              </span>
              <span data-clarity-unmask="true" className="shrink-0 text-right leading-tight">
                <span data-bundle-price="" className="block text-[16px] font-semibold text-[#151515]">
                  {o.total}
                </span>
                {o.full && (
                  <s data-bundle-full="" className="block text-[12px] text-[#8a8a8a]">
                    <span className="sr-only">Full price </span>
                    {o.full}
                  </s>
                )}
              </span>
              </span>
              {o.paysDelivery && (
                <WithDelivery
                  {...o.paysDelivery}
                  className="mt-1 pl-[30px] text-[16px] font-semibold leading-snug text-[#151515]"
                />
              )}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

export type GiftKey = "delivery" | "washbag";
const GIFT_KEYS: GiftKey[] = ["delivery", "washbag"];

export type GiftState = {
  delivery: boolean;
  washbag: boolean;
  /** "Unlocks at 2", or the country's free-shipping threshold where 2+ doesn't apply. */
  deliveryNeeds: string;
  /** v245: the smallest bundle that unlocks each gift still locked (its card's
      quantity and name), if one does. */
  unlockBy: Partial<Record<GiftKey, { quantity: number; label: string }>>;
};

/*
 * v245 (ads chat, 30 Nov 2026), after Kaching Bundles' progressive gifts on
 * smooche.com:
 * - Unlocking: the padlock fades out (150ms), then the gift slides up and fades
 *   in (giftUnlock, 600ms ease-out); tiles unlocking together go 80ms apart.
 * - The tile's background, border and text colours change over 250ms (ease).
 * - Locking again: the gift fades out (200ms), the padlock fades back in, no slide.
 * - The count of gifts still locked crossfades (200ms).
 * - Nothing changes size: the gift slides inside its own 48px box, the name
 *   keeps two lines' room, "FREE" and "Unlocks at" share one slot, and the
 *   hover's 2px edge is a 1px border plus a 1px inset shadow.
 * - Reduced motion: opacity only, 150ms, no slide.
 * - A locked tile is a button that picks the smallest bundle unlocking it.
 */
const UNLOCK_AFTER_LOCK_MS = 150;
const UNLOCK_STAGGER_MS = 80;

/** Text that crossfades (200ms) when it changes. */
function FadeSwap({ text, className = "", ...data }: { text: string; className?: string } & Record<`data-${string}`, string>) {
  const [items, setItems] = useState<Array<{ id: number; text: string; out?: boolean }>>([{ id: 0, text }]);
  const [last, setLast] = useState(text);
  if (text !== last) {
    setLast(text);
    setItems((xs) => {
      const cur = xs[xs.length - 1];
      return [{ ...cur, out: true }, { id: cur.id + 1, text }];
    });
  }
  return (
    <span className={`grid ${className}`} {...data}>
      {items.map((it) => (
        <span
          key={it.id}
          aria-hidden={it.out ? true : undefined}
          data-current={it.out ? undefined : ""}
          onAnimationEnd={it.out ? () => setItems((xs) => xs.filter((x) => x.id !== it.id)) : undefined}
          className={`col-start-1 row-start-1 ${
            it.out
              ? "animate-[giftFadeOut_200ms_ease_forwards]"
              : items.length > 1
                ? "animate-[giftFadeIn_200ms_ease_backwards]"
                : ""
          }`}
        >
          {/* Never empty: an empty line has no baseline and the row would move. */}
          {it.text || " "}
        </span>
      ))}
    </span>
  );
}

export function FreeGifts({
  gifts,
  onUnlock,
  className = "",
}: {
  gifts: GiftState;
  /** Choose the bundle of this many (a locked tile was tapped). */
  onUnlock?: (quantity: number) => void;
  className?: string;
}) {
  const tiles: Array<{ key: GiftKey; name: string; unlocked: boolean; needs: string; art: ReactNode }> = [
    {
      key: "delivery",
      name: "Free delivery",
      unlocked: gifts.delivery,
      needs: gifts.deliveryNeeds,
      art: <Truck aria-hidden="true" className="h-12 w-12 text-[#151515]" strokeWidth={1.2} />,
    },
    {
      key: "washbag",
      name: "Free mesh wash bag",
      unlocked: gifts.washbag,
      needs: `Unlocks at ${PERK_UNLOCK.washbag.duo}`,
      art: (
        <img
          src={shopifyImg(WASH_BAG.image, 160)}
          alt=""
          loading="lazy"
          decoding="async"
          draggable={false}
          className="h-12 w-12 rounded-[6px] object-cover"
        />
      ),
    },
  ];

  /* Which tiles just unlocked, in order (for the 80ms stagger), and a fresh
     element for each so its slide runs once. Worked out while rendering
     (React's "state from the previous render"), so the first painted frame is
     already the start of the animation. Tiles unlocked when the page opens
     don't animate. */
  const flags = tiles.map((t) => (t.unlocked ? "1" : "0")).join("");
  const [anim, setAnim] = useState(() => ({
    flags,
    gen: { delivery: 0, washbag: 0 } as Record<GiftKey, number>,
    delay: { delivery: 0, washbag: 0 } as Record<GiftKey, number>,
  }));
  if (flags !== anim.flags) {
    const newly = GIFT_KEYS.filter((_, i) => flags[i] === "1" && anim.flags[i] !== "1");
    const gen = { ...anim.gen };
    const delay = { ...anim.delay };
    newly.forEach((k, i) => {
      gen[k] += 1;
      delay[k] = UNLOCK_AFTER_LOCK_MS + i * UNLOCK_STAGGER_MS;
    });
    setAnim({ flags, gen, delay });
  }

  const locked = tiles.filter((t) => !t.unlocked).length;
  const fade = "transition-opacity duration-200 motion-reduce:duration-150";
  return (
    <section aria-label="With your order" data-free-gifts="" className={className}>
      <div className="flex items-center justify-between gap-3">
        <p data-gifts-heading="" className="text-[12px] font-semibold uppercase tracking-[0.12em] text-[#151515]">
          With your order
        </p>
        <FadeSwap
          data-gifts-count=""
          text={locked === 0 ? "All unlocked" : locked === 1 ? "1 more to unlock" : `${locked} free extras to unlock`}
          className="text-right text-[12px] text-[#6b6b6b]"
        />
      </div>
      <ul className="mt-3 grid grid-cols-3 gap-2">
        {/* v262: every order is tracked, so this one is always on: nothing to
            unlock or tap. In the gift tiles' rows: icon, name, then the pill. */}
        <li
          data-tracked-tile=""
          className="flex flex-col items-center rounded-[10px] border border-[#B99099] bg-white px-1.5 pb-3 pt-3 text-center"
        >
          <MapPin aria-hidden="true" className="h-12 w-12 text-[#151515]" strokeWidth={1.2} />
          <span className="mt-1.5 flex h-[30px] items-center text-[12px] font-semibold leading-[15px] text-[#151515]">
            Tracked shipping
          </span>
          <span
            data-tracked-pill=""
            className="mt-1 whitespace-nowrap rounded-pill bg-[#B99099] px-1.5 py-px text-[10px] font-bold uppercase tracking-[0.04em] text-white"
          >
            Every order
          </span>
          <span className="mt-1 text-[11px] leading-tight text-[#6b6b6b]">Follow it to your door</span>
        </li>
        {tiles.map((t) => {
          const by = t.unlocked ? undefined : gifts.unlockBy[t.key];
          const tappable = !!by && !!onUnlock;
          const animate = t.unlocked && anim.gen[t.key] > 0;
          return (
            <li key={t.key} className="flex">
              <button
                type="button"
                data-gift-tile={t.key}
                data-unlocked={t.unlocked ? "" : undefined}
                aria-disabled={tappable ? undefined : true}
                aria-label={
                  t.unlocked
                    ? `${t.name}: unlocked`
                    : by
                      ? `Unlock ${t.name.toLowerCase()}: choose ${by.label}`
                      : `${t.name}: ${t.needs.toLowerCase()}`
                }
                onClick={() => {
                  if (tappable && by) onUnlock?.(by.quantity);
                }}
                className={`flex w-full flex-col items-center rounded-[10px] border px-1.5 pb-3 pt-3 text-center transition-[background-color,border-color,box-shadow] duration-[250ms] ease-[ease] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#151515] motion-reduce:duration-150 ${
                  t.unlocked ? "cursor-default border-[#B99099] bg-white" : "border-[#EBDCE0] bg-[#FAF6F7]"
                } ${tappable ? "cursor-pointer hover:border-[#B99099] hover:[box-shadow:inset_0_0_0_1px_#B99099]" : t.unlocked ? "" : "cursor-default"}`}
              >
                <span className="relative grid h-12 w-12 place-items-center overflow-hidden">
                  <Lock
                    aria-hidden="true"
                    data-gift-lock=""
                    className={`absolute h-5 w-5 text-[#B99099] transition-opacity motion-reduce:duration-150 ${
                      t.unlocked ? "opacity-0 duration-150" : "opacity-100 duration-200"
                    }`}
                    strokeWidth={1.75}
                  />
                  <span
                    key={`${t.key}-${anim.gen[t.key]}`}
                    data-gift-art=""
                    style={animate ? ({ "--gift-delay": `${anim.delay[t.key]}ms` } as CSSProperties) : undefined}
                    className={`absolute inset-0 grid place-items-center ${
                      t.unlocked
                        ? `opacity-100 ${
                            animate
                              ? "animate-[giftUnlock_600ms_ease-out_backwards] [animation-delay:var(--gift-delay)] motion-reduce:animate-[giftFadeIn_150ms_linear_backwards] motion-reduce:[animation-delay:0ms]"
                              : ""
                          }`
                        : `opacity-0 ${fade}`
                    }`}
                  >
                    {t.art}
                  </span>
                </span>
                {/* Two lines' room, so a bolder name can't change the height. */}
                <span
                  data-gift-name=""
                  className={`mt-1.5 flex h-[30px] items-center text-[12px] leading-[15px] transition-colors duration-[250ms] ease-[ease] motion-reduce:duration-150 ${
                    t.unlocked ? "font-semibold text-[#151515]" : "text-[#6b6b6b]"
                  }`}
                >
                  {t.name}
                </span>
                {/* "FREE" and "Unlocks at" share one slot. */}
                <span className="mt-1 grid place-items-center">
                  <span
                    data-gift-free=""
                    aria-hidden={t.unlocked ? undefined : true}
                    className={`col-start-1 row-start-1 rounded-pill bg-[#B99099] px-1.5 py-px text-[10px] font-bold uppercase tracking-[0.08em] text-white transition-[opacity,visibility] duration-[250ms] motion-reduce:duration-150 ${
                      t.unlocked ? "opacity-100" : "invisible opacity-0"
                    }`}
                  >
                    Free
                  </span>
                  <span
                    data-gift-needs=""
                    aria-hidden={t.unlocked ? true : undefined}
                    className={`col-start-1 row-start-1 text-[11px] leading-tight text-[#6b6b6b] transition-[opacity,visibility] duration-[250ms] motion-reduce:duration-150 ${
                      t.unlocked ? "invisible opacity-0" : "opacity-100"
                    }`}
                  >
                    {t.needs}
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
