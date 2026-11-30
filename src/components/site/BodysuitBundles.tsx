import { Lock, ShieldCheck, Truck } from "lucide-react";
import type { ReactNode } from "react";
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
 *
 * Gift tiles: free delivery (2+ items), free shipping protection (2+
 * bodysuits) and the mesh wash bag (3+ bodysuits) - unlocked from exactly what
 * the bag will hold once this selection is added (lib/perks perkPlan and the
 * free-delivery rule), so the tiles, the bag and checkout always agree. No
 * "worth £x". Unlocking fades the padlock out and the gift in (200ms); with
 * reduced motion it just switches.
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
};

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
              className={`flex min-h-[64px] cursor-pointer items-center justify-between gap-3 rounded-[10px] px-4 py-3.5 transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[#151515] ${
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
              <span className="flex min-w-0 items-center gap-3">
                <span
                  aria-hidden="true"
                  className={`grid h-[18px] w-[18px] shrink-0 place-items-center rounded-full border-[1.5px] ${
                    active ? "border-[#151515]" : "border-[#9a9a9a]"
                  }`}
                >
                  {active && <span className="h-2 w-2 rounded-full bg-[#151515]" />}
                </span>
                {/* Name, quantity and Save pill wrap as whole pieces on a phone. */}
                <span className="flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-1 leading-snug">
                  <span data-bundle-name="" className="text-[15px] font-semibold text-[#151515]">
                    {o.name}
                  </span>
                  {o.qty && (
                    <span data-bundle-qty="" className="text-[13px] text-[#6b6b6b]">
                      {o.qty}
                    </span>
                  )}
                  {o.saving && (
                    <span
                      data-save-pill=""
                      className="whitespace-nowrap rounded-pill border border-[#B99099] bg-[#FAF6F7] px-2 py-px text-[11px] font-semibold text-[#151515]"
                    >
                      Save {o.saving}
                    </span>
                  )}
                </span>
              </span>
              <span className="shrink-0 text-right leading-tight">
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
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

export type GiftState = {
  delivery: boolean;
  protection: boolean;
  washbag: boolean;
  /** "Unlocks at 2", or the country's free-shipping threshold where 2+ doesn't apply. */
  deliveryNeeds: string;
};

export function FreeGifts({ gifts, className = "" }: { gifts: GiftState; className?: string }) {
  const tiles: Array<{ key: string; name: string; unlocked: boolean; needs: string; art: ReactNode }> = [
    {
      key: "delivery",
      name: "Free delivery",
      unlocked: gifts.delivery,
      needs: gifts.deliveryNeeds,
      art: <Truck aria-hidden="true" className="h-12 w-12 text-[#151515]" strokeWidth={1.2} />,
    },
    {
      key: "protection",
      name: "Free shipping protection",
      unlocked: gifts.protection,
      needs: `Unlocks at ${PERK_UNLOCK.protection.duo}`,
      art: <ShieldCheck aria-hidden="true" className="h-12 w-12 text-[#151515]" strokeWidth={1.2} />,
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
  const unlocked = tiles.filter((t) => t.unlocked).length;
  return (
    <section aria-label="Free gifts" data-free-gifts="" className={className}>
      <div className="flex items-baseline justify-between gap-3">
        <p data-gifts-heading="" className="text-[12px] font-semibold uppercase tracking-[0.12em] text-[#151515]">
          {unlocked ? "Free gifts unlocked" : "Unlock free gifts"}
        </p>
        {unlocked > 0 && (
          <p data-gifts-count="" className="text-[12px] text-[#6b6b6b]">
            {unlocked} of {tiles.length}
          </p>
        )}
      </div>
      {unlocked === 0 && <p className="mt-1 text-[12px] text-[#6b6b6b]">Add a second bodysuit to unlock</p>}
      <ul className="mt-3 grid grid-cols-3 gap-2">
        {tiles.map((t) => (
          <li
            key={t.key}
            data-gift-tile={t.key}
            data-unlocked={t.unlocked ? "" : undefined}
            className={`flex flex-col items-center rounded-[10px] border px-1.5 pb-3 pt-3 text-center transition-colors duration-200 motion-reduce:transition-none ${
              t.unlocked ? "border-[#B99099] bg-white" : "border-[#EBDCE0] bg-[#FAF6F7]"
            }`}
          >
            <span className="relative grid h-12 w-12 place-items-center">
              <Lock
                aria-hidden="true"
                data-gift-lock=""
                className={`absolute h-5 w-5 text-[#B99099] transition-opacity duration-200 motion-reduce:transition-none ${
                  t.unlocked ? "opacity-0" : "opacity-100"
                }`}
                strokeWidth={1.75}
              />
              <span
                data-gift-art=""
                className={`absolute inset-0 grid place-items-center transition-[opacity,transform] duration-200 motion-reduce:transition-none ${
                  t.unlocked ? "scale-100 opacity-100" : "scale-75 opacity-0"
                }`}
              >
                {t.art}
              </span>
            </span>
            <span
              data-gift-name=""
              className={`mt-1.5 text-[12px] leading-tight ${t.unlocked ? "font-semibold text-[#151515]" : "text-[#6b6b6b]"}`}
            >
              {t.name}
            </span>
            {t.unlocked ? (
              <span
                data-gift-free=""
                className="mt-1.5 rounded-pill bg-[#B99099] px-1.5 py-px text-[10px] font-bold uppercase tracking-[0.08em] text-white"
              >
                Free<span className="sr-only">, unlocked</span>
              </span>
            ) : (
              <span data-gift-needs="" className="mt-1 text-[11px] leading-tight text-[#6b6b6b]">
                {t.needs}
              </span>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
