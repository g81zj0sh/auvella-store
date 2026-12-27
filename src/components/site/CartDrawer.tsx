import { useEffect, useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { ShoppingBag, Minus, Plus, Trash2, Loader2, ChevronDown, X } from "lucide-react";
import { bagAnswered, deliveryCodeRefused, useCartStore, type CartItem } from "@/stores/cartStore";
import { useFavorites } from "@/stores/favoritesStore";
import { useRecentlyViewed } from "@/stores/recentlyViewedStore";
import { useQuickAdd } from "@/stores/quickAddStore";
import { useDisplayPrice, usePreferences, useT } from "@/lib/preferences";
import { bagFreeShipping, maybeSentFree, useShippingCountry } from "@/lib/shipping";
import { cartLineImage } from "@/lib/cartImage";
import { useCatalogTables } from "@/lib/catalogTables";
import {
  BUNDLE_DEAL,
  BUNDLE5_SHOPIFY_TITLE,
  BUNDLE_SHOPIFY_TITLE,
  bundleLabel,
  inBundleDeal,
} from "@/lib/bundleDeal";
import { DUO_DEAL, DUO_SHOPIFY_TITLES, duoLabel } from "@/lib/duoDeal";
import { bagTotals } from "@/lib/bagTotals";
import { trackCheckoutTap } from "@/lib/metaCheckout";
import { bagProducts, reached } from "@/lib/stepCounter";
import { checkoutInSameTab, openCheckoutHere } from "@/lib/checkoutTab";
import { deliveryLines } from "@/lib/deliveryEstimate";
import { deliveryOfBag, useDelivery } from "@/lib/deliveryPrice";
import { useUkDay } from "@/lib/ukDay";
import {
  fetchProductRecommendations,
  fetchProductsByHandles,
  fetchVariantStock,
  shopifyImg,
  CODE_NOT_VALID,
  cartLineKey,
  type ShopifyProduct,
} from "@/lib/shopify";
import { BF_CODE_NOTE, bfBagLine, bfLabel, isBlackFridayTitle, useBlackFriday } from "@/lib/blackFriday";
import { DEC_LABEL, decBagLine, isBodysuit, isDecemberTitle, useDecemberOffer } from "@/lib/decemberOffer";
import { AddOnRow, isAddOn } from "@/components/site/AddOns";
import { FOCUS_COLLECTION } from "@/lib/focusStore";
import { focusBodysuitsQuery } from "@/lib/focusProducts";
import { LIVE_PRICE_LABEL, TODAY_PRICE_LABEL, useOneItemPrice } from "@/lib/livePrice";
import { CartEditSheet } from "@/components/site/CartEditSheet";
import { checkoutLink } from "@/components/site/PerkSync";
import {
  FREE_DELIVERY_CODE,
  offerTerms,
  OFFER_TIMER_LABEL,
  deliveryCount,
  inFreeDeliveryCountry,
  isOfferCode,
  offerClock,
  offerEndsAt,
  offerRunning,
} from "@/lib/freeDelivery";
import {
  WASH_BAG,
  countedItems,
  isHiddenProduct,
  perkKindOf,
  perkPlan,
  type PerkKind,
} from "@/lib/perks";
/*
 * Bag drawer.
 *
 * Every persuasive line in here is derived from live data and renders nothing
 * when the data is missing. The one timer is the free-delivery offer's own
 * countdown, which runs to the moment its code comes off and never restarts;
 * there is no invented stock figure, and no "X people are looking at this".
 * Under the UK DMCC Act fake scarcity is a direct-fine offence; more to the
 * point, this brand's whole position is that it doesn't overstate.
 *
 *   Delivery line       — v224 (lib/freeDelivery): the real 10-minute offer
 *                         (v225: counting down, OfferTimer; v226: the bag's
 *                         own code, which Shopify ends at 00:00) while Shopify
 *                         has its code on the bag, "free" only
 *                         when Shopify applies it, else the 2+ nudge; the £60
 *                         bar (bagFreeShipping) for underwear-only bags,
 *                         countries outside the free-delivery list and bags
 *                         with a shopper's code that won't combine with it
 *   "Only N left"       — Storefront quantityAvailable, < 40 only; the query
 *                         is rejected outright until the inventory scope is
 *                         enabled on the headless app, in which case nothing
 *                         renders
 *   Delivery window     — v235: "Tracked UK delivery: arrives …", the same
 *                         line as under Add to Bag (lib/deliveryEstimate:
 *                         working days, England bank holidays skipped,
 *                         Europe/London); no countdown while no cutoff is
 *                         confirmed (DISPATCH_CUTOFF_LONDON is null)
 *   Bundle nudge        — mirrors the live 3-for-£30 automatic discount
 *   Multi-buy perks     — the free wash bag line (lib/perks, PerkSync): it
 *                         only ever shows while the bag earns it
 *   Lost or damaged     — v254 (owner, 6 Dec 2026): one plain line where the
 *                         paid parcel cover switch used to be - every order is
 *                         covered for free (the shipping page says how)
 */

const LOW_STOCK_BELOW = 40;
/** What the delivery price waits for (below) is there within a second or two, or not at all. */
const DELIVERY_WAIT_MS = 6000;

export function CartDrawer() {
  /* v205: lines from other products than this page's need the full catalogue
     tables; this also starts loading them once the page is idle. */
  useCatalogTables();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<CartItem | null>(null);
  const {
    items, isLoading, isSyncing, updateQuantity, removeItem, syncCart,
    discountCodes, applyDiscountCode, removeDiscountCode,
    setPerkPrefs,
    offerStartedAt, deliveryCode, deliveryCodeApplies,
  } = useCartStore();
  const favourites = useFavorites();
  const recentHandles = useRecentlyViewed((s) => s.handles);
  const openQuickAdd = useQuickAdd((s) => s.openFor);

  const display = useDisplayPrice();
  const t = useT();
  // Perks aren't products the shopper chose: left out of the counts.
  const totalItems = countedItems(items);
  const plan = perkPlan(items);

  /** The shopper took a perk out (X): it stays out. */
  const dropPerk = async (kind: PerkKind) => {
    setPerkPrefs({
      perksDismissed: [...new Set([...useCartStore.getState().perksDismissed, kind])],
    });
    try {
      for (const i of useCartStore.getState().items) {
        if (perkKindOf(i.variantId) === kind) await removeItem(i.variantId);
      }
    } catch {
      // PerkSync takes it out on its next pass.
    }
  };
  /* The bag's arithmetic (full price, the mirrored Buy 2 and 3-for-£30 savings,
     Shopify's own totals once they're in) lives in lib/bagTotals.ts, so the
     product page's free-shipping box uses exactly the same figures. An empty
     bag quotes in the shopper's currency, like the header. */
  const displayCurrency = usePreferences((s) => s.currency);
  const totals = useCartStore((s) => s.totals);
  // v231: Black Friday on the bodysuits while it runs (lib/blackFriday).
  const blackFriday = useBlackFriday();
  // v238: December's second bodysuit half price (lib/decemberOffer).
  const december = useDecemberOffer();
  const {
    baseCurrency, duoSaving, duoOneShort, duoPercents, bundleSaving, bfUnits, bfPercent, bfSaving,
    decUnits, decSaving, shopifyTotals, payable, pending,
  } = bagTotals(items, totals, displayCurrency, discountCodes, blackFriday, december);
  /* v248 (ads chat, 1 Dec 2026, URGENT): the subtotal, the checkout button's
     amount and the "applied at checkout" lines come from Shopify's cart only -
     its totals for exactly the lines in the bag - never the bag's own
     arithmetic. While they're on their way the amounts wait. */
  const shopPayable = shopifyTotals ? shopifyTotals.total : null;
  /* Bundle: how many eligible underwear lines are in the bag (its nudge only). */
  const bundleQty = items.filter((i) => inBundleDeal(i.product.node.handle)).reduce((s, i) => s + i.quantity, 0);
  const savingLines: Array<{ label: string; amount: number }> = shopifyTotals
    ? shopifyTotals.discounts.map((d) =>
        d.label.toLowerCase() === BUNDLE_SHOPIFY_TITLE.toLowerCase()
          ? { ...d, label: bundleLabel(baseCurrency) }
          : d.label.toLowerCase() === BUNDLE5_SHOPIFY_TITLE.toLowerCase()
            ? { ...d, label: bundleLabel(baseCurrency, 5) }
            : /* The Simple Discounts rule keeps one title for both breaks, so
                 name the rate actually in play (v204). */
              DUO_SHOPIFY_TITLES.includes(d.label.toLowerCase()) && duoPercents.length > 0
              ? { ...d, label: duoLabel(duoPercents) }
              : d,
      )
    : [];
  /* v231: Black Friday's tier progress (brief: "Add 1 more bodysuit for 30%
     off both", ...), from the bodysuits in the bag. Quiet while a shopper's
     code is on (Black Friday doesn't combine with codes) or once Shopify has
     priced this exact bag without a Black Friday line. */
  const bfConfirmed = !shopifyTotals || shopifyTotals.discounts.some((d) => isBlackFridayTitle(d.label));
  const bfLine = blackFriday && discountCodes.length === 0 && bfConfirmed ? bfBagLine(bfUnits) : null;
  /* v238: December (brief): one bodysuit - "Add another bodysuit and it's
     half price."; two or more - "Second bodysuit half price applied.", only
     while Shopify applies it (before its totals arrive: while the mirror
     does). Quiet while a shopper's code is on, as Black Friday was. */
  // v248: "applied" only on Shopify's word.
  const decApplied = !!shopifyTotals && shopifyTotals.discounts.some((d) => isDecemberTitle(d.label));
  const decLine =
    december && discountCodes.length === 0 && (decUnits === 1 || (decUnits >= 2 && decApplied))
      ? decBagLine(decUnits)
      : null;

  const { country } = useShippingCountry();
  /* Judged on what checkout charges (after discounts), with the same rule as
     the product page's progress box (lib/shipping.ts). While a code is still
     being priced (pending) the bar is left out rather than guess. */
  const { threshold, remaining, qualified, progress } = bagFreeShipping(payable, baseCurrency);

  /* v224 (lib/freeDelivery): the delivery line. The offer shows only while
     Shopify has its code on the bag and the minutes run; "free" only when
     Shopify applies it (the site's code, or the free rate from £60). */
  const { counted, freeByRule } = deliveryCount(items);
  const inFreeDelivery = inFreeDeliveryCountry(country?.code);
  const [, setEndTick] = useState(0);
  const offerLive = isOfferCode(deliveryCode) && deliveryCodeApplies && offerRunning(offerStartedAt);
  useEffect(() => {
    if (!open || !offerLive) return;
    // Re-render as the minutes end, so the countdown goes on time.
    const id = setTimeout(() => setEndTick((n) => n + 1), offerEndsAt(offerStartedAt) - Date.now() + 50);
    return () => clearTimeout(id);
  });
  // v226: the offer's code is never "free" past its minutes - Shopify ends it
  // then, even in a checkout opened in time. v227: nor the 2+ code once the
  // bag no longer earns it - not even while Shopify's answer is on its way.
  const freeByOurs =
    (inFreeDelivery && deliveryCodeApplies && deliveryCode === FREE_DELIVERY_CODE && freeByRule) ||
    (!pending && qualified);
  /* v273: so near the free limit that only Shopify can say (maybeSentFree): it's
     asked what it charges to send exactly this bag. */
  const delivery = useDelivery();
  const unsure = !freeByOurs && !pending && !!delivery.price && maybeSentFree(payable, baseCurrency);
  const { data: ownPrice } = useQuery({
    queryKey: ["bag-delivery", country?.code, cartLineKey(items), discountCodes],
    queryFn: () => deliveryOfBag(country?.code ?? "", items, discountCodes),
    enabled: open && unsure,
    staleTime: 60_000,
  });
  const deliveryFree = freeByOurs || (unsure && !!ownPrice?.currency && ownPrice.amount === 0);
  // A shopper's code that won't combine with free delivery (WELCOME10 and
  // AUVELLA10 combine with nothing): no "add 1 more" promise, and the £60
  // line once Shopify has refused the free-delivery code.
  const codeBlocksDelivery = discountCodes.length > 0 && !deliveryCodeApplies;

  /* v273 (owner, 27 Dec 2026): above Checkout, what delivery costs on this bag
     and the total with it - Shopify's price for the country (lib/deliveryPrice),
     "Free" by the line above. `cost` is undefined while it's on its way: the
     price itself, the bag's move to the country's currency, or Shopify's answer
     to the 2+ code. After DELIVERY_WAIT_MS that code isn't coming (delivery is
     charged), nor is that currency. null: there's no price to name, and the foot
     of the bag is as it was before v273. */
  const said = !unsure ? delivery.price : ownPrice && !ownPrice.currency ? null : ownPrice;
  const sentFree = deliveryFree || (offerLive && counted >= 1) || said?.amount === 0;
  const inOneCurrency = said?.currency === baseCurrency;
  const codeOnItsWay = inFreeDelivery && freeByRule && !deliveryCodeRefused(useCartStore.getState());
  const waits = !sentFree && said !== null && (!inOneCurrency || codeOnItsWay);
  const [waitedLong, setWaitedLong] = useState(false);
  useEffect(() => {
    setWaitedLong(false);
    if (!open || !waits) return;
    const id = setTimeout(() => setWaitedLong(true), DELIVERY_WAIT_MS);
    return () => clearTimeout(id);
  }, [open, waits]);
  const cost = sentFree
    ? 0
    : waits && !waitedLong
      ? undefined
      : !said || !inOneCurrency
        ? null
        : delivery.inShown(said.amount, baseCurrency);
  /** What Checkout will ask for, as shown; null while it can't be said. */
  const toPay =
    shopPayable === null || cost === undefined ? null : delivery.inShown(shopPayable, baseCurrency) + (cost ?? 0);

  /* v238 (brief): the two add-ons as quick adds while the bag holds a
     bodysuit and no add-on (components/site/AddOns). With one bodysuit and
     nothing else, the add is what makes delivery free (add-ons count towards
     the 2+), and the heading says so - only where that's true. */
  const showAddOns =
    items.some((i) => isBodysuit(i.product.node.handle)) && !items.some((i) => isAddOn(i.product.node.handle));
  const addOneFreesDelivery =
    totalItems === 1 && counted === 1 && inFreeDelivery && !deliveryFree && !codeBlocksDelivery;
  const addOnHeading = addOneFreesDelivery ? "Add one and your delivery's free" : "Complete the look";

  useEffect(() => {
    if (open) syncCart();
  }, [open, syncCart]);
  useEffect(() => {
    if (open) reached("bag", bagProducts(useCartStore.getState().items));
  }, [open]);

  /* Delivery window (v235: the same "arrives" line as under Add to Bag,
     lib/deliveryEstimate). Today's UK date moves on at midnight by itself
     (lib/ukDay), so a drawer left open over midnight moves with it. */
  const ukDay = useUkDay();
  const arrival = deliveryLines(country, ukDay);

  /* Live stock — resolves to {} (and shows nothing) until the scope exists. */
  const variantIds = items.map((i) => i.variantId);
  const { data: stock } = useQuery({
    queryKey: ["bag-stock", variantIds],
    queryFn: () => fetchVariantStock(variantIds),
    enabled: open && variantIds.length > 0,
    staleTime: 60_000,
  });

  /* Frequently bought together — anchored on the first line, minus what's in
     the bag. v246 (ads chat, 1 Dec 2026, "focus the store"): filled from the
     Bodysuits collection (lib/focusProducts) - Shopify's picks among the
     bodysuits first, then the rest of them. */
  const inBag = new Set(items.map((i) => i.product.node.handle));
  const anchorId = items.find((i) => !isHiddenProduct(i.product.node))?.product.node.id;
  const { data: recos } = useQuery({
    queryKey: ["bag-recos", anchorId],
    queryFn: () => fetchProductRecommendations(anchorId!),
    enabled: open && !!anchorId,
    staleTime: 5 * 60_000,
  });
  const { data: bodysuits = [] } = useQuery({ ...focusBodysuitsQuery, enabled: open && !!anchorId });
  const bodysuitHandles = new Set(bodysuits.map((p) => p.node.handle));
  const together = [...(recos ?? []).filter((p) => bodysuitHandles.has(p.node.handle)), ...bodysuits]
    .filter((p, i, all) => !inBag.has(p.node.handle) && all.findIndex((q) => q.node.handle === p.node.handle) === i)
    .slice(0, 4);

  /* Recently viewed — by handle, aliased lookups (search ignores handle: filters). */
  const recentWanted = recentHandles.filter((h) => !inBag.has(h)).slice(0, 4);
  const { data: recent } = useQuery({
    queryKey: ["bag-recent", recentWanted],
    queryFn: () => fetchProductsByHandles(recentWanted),
    enabled: open && recentWanted.length > 0,
    staleTime: 5 * 60_000,
  });


  const [isCheckingOut, setIsCheckingOut] = useState(false);
  const handleCheckout = async () => {
    if (isCheckingOut) return;
    setIsCheckingOut(true);
    reached("checkout", bagProducts(items));
    // v218: phones and the in-app browsers stay in this tab (lib/checkoutTab).
    const sameTab = checkoutInSameTab();
    // Synchronous window.open inside the gesture: mobile Safari blocks it after an await.
    const win = sameTab ? null : window.open("", "_blank");
    try {
      // v266: tapped while the bag was being read from Shopify (it was just
      // opened, or the tab shown again), or before a change to it had gone
      // through: that first, then on to checkout. No answer, or the change
      // didn't go through: nothing opens, she is back at her bag.
      if (!(await bagAnswered())) {
        win?.close();
        return;
      }
      // v214: Meta's checkout event (v220: CheckoutTap), before checkout opens.
      // v266: after that wait, so it counts the bag as Shopify has it.
      trackCheckoutTap();
      // Perks in step with the bag before Shopify sees it.
      const url = await checkoutLink();
      if (!url) { win?.close(); return; }
      if (sameTab) {
        await openCheckoutHere(url);
        return;
      }
      if (win) win.location.href = url; else window.location.href = url;
      setOpen(false);
    } catch {
      win?.close();
    } finally {
      setIsCheckingOut(false);
    }
  };

  const moveToFavourites = async (item: CartItem) => {
    const h = item.product.node.handle;
    if (!favourites.has(h)) favourites.toggle(h);
    await removeItem(item.variantId);
  };

  return (
    <>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetTrigger asChild>
          <Button variant="ghost" size="icon" className="relative" aria-label={t("Open bag")}>
            <ShoppingBag className="h-5 w-5" />
            {totalItems > 0 && (
              <span className="absolute -top-1 -right-1 bg-ink text-cream text-[10px] rounded-full h-4 w-4 flex items-center justify-center">
                {totalItems}
              </span>
            )}
          </Button>
        </SheetTrigger>

        <SheetContent className="w-full sm:max-w-[440px] bg-cream p-0 flex flex-col low:overflow-y-auto">
          {/* Compact header (v157): less space above and under the title so
              the bag's contents sit higher. */}
          <SheetHeader className="px-6 pt-5 pb-0 text-left">
            <SheetTitle className="font-serif text-[22px] font-light leading-tight text-ink">
              {t("Your Bag")} {totalItems > 0 && <span className="text-cocoa">({totalItems})</span>}
            </SheetTitle>
            <SheetDescription className="sr-only">Items in your bag</SheetDescription>
          </SheetHeader>
          {totalItems === 0 ? (
            /*
             * Empty bag. An empty drawer is still a shopper who opened the bag,
             * so it gives them a place to go and, if they've been browsing,
             * the pieces they already looked at with quick-add. Everything on
             * it is true: the free-shipping threshold is the live one for their
             * country, returns are the real policy, no urgency, no timers.
             */
            <div className="flex-1 overflow-y-auto">
              <div className="px-6 pt-10 pb-8 text-center">
                <p className="font-serif text-[22px] font-light leading-tight text-ink">Nothing in here yet.</p>
                <p className="mx-auto mt-3 max-w-[280px] text-[13px] leading-relaxed text-cocoa">
                  {inFreeDelivery ? (
                    <>
                      {delivery.amount ? (
                        <>
                          <span data-clarity-unmask="true">{delivery.amount}</span> delivery, free
                        </>
                      ) : (
                        "Free delivery"
                      )}{" "}
                      on 2+ items (excludes underwear), and easy 30-day returns either way.
                    </>
                  ) : delivery.amount ? (
                    <>
                      <span data-clarity-unmask="true">{delivery.amount}</span> delivery
                      {country?.name ? ` to ${country.the ? "the " : ""}${country.name}` : ""}, free from{" "}
                      <span data-clarity-unmask="true">{display(threshold, baseCurrency)}</span>, and easy 30-day returns either way.
                    </>
                  ) : (
                    <>
                      Free delivery from{" "}
                      <span data-clarity-unmask="true">{display(threshold, baseCurrency)}</span>
                      {country?.name ? ` to ${country.the ? "the " : ""}${country.name}` : ""}, and easy 30-day returns either way.
                    </>
                  )}
                </p>
                {/* v246 (ads chat, 1 Dec 2026): one way in - the Bodysuits
                    page. "Shop Best Sellers" (no sales yet, so not true) and
                    "New In" led to the categories that went. */}
                <div className="mx-auto mt-6 flex max-w-[300px] flex-col gap-2">
                  <Button asChild className="h-11 w-full rounded-control bg-ink text-[11px] font-medium uppercase tracking-[0.18em] text-white hover:bg-ink/85">
                    <Link to="/collections/$handle" params={{ handle: FOCUS_COLLECTION }} onClick={() => setOpen(false)}>
                      {t("Shop Bodysuits")}
                    </Link>
                  </Button>
                </div>
              </div>
              {recent && recent.length > 0 && (
                <div className="border-t border-border px-6 pb-8">
                  <ProductGrid title="Pick up where you left off" products={recent} onPick={openQuickAdd} display={display} />
                </div>
              )}
            </div>
          ) : (
            <>
              {/* ── Delivery — top of the drawer (v224, lib/freeDelivery) ──
                  v225 (owner): the offer counts down to the second in the
                  old bag timer's green box, never announced, and goes when
                  the minutes end. */}
              {offerLive && counted >= 1 ? (
                <OfferTimer startedAt={offerStartedAt} blackFriday={blackFriday} />
              ) : deliveryFree ? (
                <div className="px-6 pt-3 pb-3.5 border-b border-border">
                  <p className="text-[13px] leading-snug font-semibold text-ink">Delivery is free on this order</p>
                </div>
              ) : inFreeDelivery && counted === 1 && !discountCodes.length ? (
                <div className="px-6 pt-3 pb-3.5 border-b border-border">
                  <p className="text-[13px] leading-snug text-cocoa">
                    Add 1 more item and delivery is free (underwear doesn't count)
                  </p>
                </div>
              ) : inFreeDelivery && counted >= 2 && !codeBlocksDelivery ? null : (
              /* The £60 bar, for underwear-only bags and countries outside
                 the free-delivery list. v157: a 6px rounded bar with a 🚚
                 badge riding at the progress point. Once free shipping is
                 unlocked the badge sits at the end and takes a light green.
                 The bar is inset by half the badge so the badge never clips. */
              !pending && (
              <div className="px-6 pt-3 pb-3.5 border-b border-border">
                <p className="text-[13px] leading-snug text-cocoa">
                  {qualified ? (
                    <>
                      <span className="font-semibold text-ink">Free shipping unlocked</span>
                      {country?.name ? ` to ${country.the ? "the " : ""}${country.name}` : ""}
                    </>
                  ) : (
                    <>
                      You're <span data-clarity-unmask="true" className="font-semibold text-ink">{display(remaining, baseCurrency)}</span> away from free shipping
                      {country?.name ? ` to ${country.the ? "the " : ""}${country.name}` : ""}
                    </>
                  )}
                </p>
                <div className="relative mx-3.5 mt-1.5 h-7">
                  <div
                    className="absolute inset-x-0 top-1/2 h-1.5 -translate-y-1/2 overflow-hidden rounded-pill bg-sand"
                    role="progressbar"
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={Math.round(progress)}
                    aria-label="Progress towards free shipping"
                  >
                    <div
                      className="h-full rounded-pill bg-ink transition-[width] duration-500 ease-out"
                      style={{ width: `${progress}%` }}
                    />
                  </div>
                  <span
                    aria-hidden="true"
                    className={`absolute top-1/2 grid h-7 w-7 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border text-[14px] leading-none shadow-[0_2px_6px_rgba(0,0,0,0.12)] transition-[left,background-color,border-color] duration-500 ease-out ${
                      qualified ? "border-[#94E374] bg-[#DCFFD3]" : "border-ink bg-white"
                    }`}
                    style={{ left: `${progress}%` }}
                  >
                    🚚
                  </span>
                </div>
              </div>
              )
              )}

              <div className="flex-1 overflow-y-auto min-h-0">
                {/* ── Lines ───────────────────────────────────────────── */}
                <ul className="px-6 divide-y divide-border">
                  {items.map((item) => {
                    const perk = perkKindOf(item.variantId);
                    // v254: a retired line never shows - PerkSync takes it out.
                    if (perk === "retired") return null;
                    if (perk)
                      return (
                        <PerkLine
                          key={item.variantId}
                          item={item}
                          free={parseFloat(item.price.amount) === 0}
                          display={display}
                          disabled={isLoading}
                          onRemove={() => void dropPerk(perk)}
                        />
                      );
                    const node = item.product.node;
                    // v239 (ads chat): the line shows today's price only - no
                    // compare-at "was" price; the discount lines below carry
                    // any saving (Black Friday, December, multi-buys).
                    const size = item.selectedOptions.find((o) => /size/i.test(o.name))?.value;
                    const colour = item.selectedOptions.find((o) => /colou?r/i.test(o.name))?.value;
                    // Any other option the shopper picked (Body Adhesive "Type").
                    const otherOptions = item.selectedOptions.filter(
                      (o) => !/size|colou?r|title/i.test(o.name) && o.value !== "Default Title",
                    );
                    const thumb = cartLineImage(item.product, item.variantId, item.selectedOptions, 300);
                    const qty = stock?.[item.variantId];
                    const lowStock = typeof qty === "number" && qty > 0 && qty < LOW_STOCK_BELOW;
                    const bundleShort = inBundleDeal(node.handle) && bundleQty < BUNDLE_DEAL.minQuantity
                      ? BUNDLE_DEAL.minQuantity - bundleQty
                      : 0;

                    return (
                      <li key={item.variantId} className="flex gap-4 py-5">
                        <Link
                          to="/product/$handle"
                          params={{ handle: node.handle }}
                          onClick={() => setOpen(false)}
                          className="h-28 w-[88px] flex-shrink-0 overflow-hidden bg-beige"
                        >
                          {thumb && <img src={thumb.url} alt={thumb.alt} className="h-full w-full object-cover" />}
                        </Link>

                        <div className="flex-1 min-w-0">
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              {node.productType && (
                                <p className="text-[10px] uppercase tracking-[0.18em] text-cocoa">{node.productType}</p>
                              )}
                              <Link
                                to="/product/$handle"
                                params={{ handle: node.handle }}
                                onClick={() => setOpen(false)}
                                className="mt-0.5 block font-serif text-[16px] leading-snug text-ink"
                              >
                                {node.title}
                              </Link>
                            </div>
                            <button
                              type="button"
                              onClick={() => setEditing(item)}
                              className="flex-shrink-0 text-[12px] text-ink underline underline-offset-4 hover:opacity-60"
                            >
                              Edit
                            </button>
                          </div>

                          <p data-clarity-unmask="true" className="mt-1.5 text-[14px] text-ink">
                            {display(item.price.amount, item.price.currencyCode)}
                          </p>

                          {bundleShort > 0 && (
                            <p className="mt-1.5 text-[12px] text-ink">
                              Add {bundleShort} more to get {bundleLabel(baseCurrency)}
                            </p>
                          )}

                          <div className="mt-2 space-y-0.5 text-[12px] text-cocoa">
                            {size && <p>Size <span className="text-ink">{size}</span></p>}
                            {colour && <p>Colour <span className="text-ink">{colour}</span></p>}
                            {otherOptions.map((o) => (
                              <p key={o.name}>{o.name} <span data-clarity-unmask="true" className="text-ink">{o.value}</span></p>
                            ))}
                          </div>

                          {lowStock && (
                            <p className="mt-1.5 text-[12px] text-ink">Only {qty} left</p>
                          )}

                          <div className="mt-3 flex items-center justify-between gap-3">
                            {/* SKIMS-style quantity box: bin replaces minus at qty 1.
                                Off while Shopify updates the bag, so a quick second
                                tap isn't counted from the old quantity and lost. */}
                            <div className="inline-flex h-9 items-center overflow-hidden rounded-control border border-border">
                              <button
                                type="button"
                                aria-label={item.quantity === 1 ? "Remove" : "Decrease quantity"}
                                onClick={() =>
                                  item.quantity === 1 ? removeItem(item.variantId) : updateQuantity(item.variantId, item.quantity - 1)
                                }
                                disabled={isLoading}
                                className="flex h-full w-9 items-center justify-center text-ink hover:bg-beige focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ink disabled:opacity-40"
                              >
                                {item.quantity === 1 ? <Trash2 className="h-3.5 w-3.5" /> : <Minus className="h-3.5 w-3.5" />}
                              </button>
                              <span className="w-8 text-center text-[13px] text-ink">{item.quantity}</span>
                              <button
                                type="button"
                                aria-label="Increase quantity"
                                onClick={() => updateQuantity(item.variantId, item.quantity + 1)}
                                disabled={isLoading}
                                className="flex h-full w-9 items-center justify-center text-ink hover:bg-beige focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ink disabled:opacity-40"
                              >
                                <Plus className="h-3.5 w-3.5" />
                              </button>
                            </div>
                            <button
                              type="button"
                              onClick={() => moveToFavourites(item)}
                              className="text-[12px] text-cocoa underline underline-offset-4 hover:text-ink"
                            >
                              Move to Favourites
                            </button>
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ul>

                {showAddOns && (
                  <div className="border-t border-border px-6 py-5">
                    <AddOnRow heading={addOnHeading} place="bag" onNavigate={() => setOpen(false)} />
                  </div>
                )}

                {/* v254 (owner): one plain line where the paid parcel cover
                    switch was, in that box's small text style. */}
                {plan.hasProducts && (
                  <p data-lost-line className="mx-6 mb-5 text-[11px] leading-relaxed text-cocoa">
                    Lost or damaged on the way? We replace or refund it, free.
                  </p>
                )}

                <PromoCode
                  codes={discountCodes}
                  onApply={applyDiscountCode}
                  onRemove={removeDiscountCode}
                  blackFridayNote={blackFriday && bfUnits > 0 && bfConfirmed}
                />

                {together.length > 0 && (
                  <ProductGrid title="Frequently bought together" products={together} onPick={openQuickAdd} display={display} />
                )}
                {(recent ?? []).length > 0 && (
                  <ProductGrid title="Recently viewed" products={recent!} onPick={openQuickAdd} display={display} />
                )}

                {/* ── Policies ────────────────────────────────────────── */}
                <div className="px-6 pt-8 pb-6">
                  <p className="text-[11px] uppercase tracking-[0.18em] text-cocoa">Our policies</p>
                  <ul className="mt-3 divide-y divide-border border-t border-b border-border">
                    {[["Shipping & Processing", "shipping"], ["Returns", "returns"], ["Terms & Conditions", "terms"]].map(([label, slug]) => (
                      <li key={slug}>
                        <Link to="/pages/$slug" params={{ slug }} onClick={() => setOpen(false)} className="flex items-center justify-between py-3 text-[13px] text-ink hover:opacity-60">
                          {label}<ChevronDown className="h-3.5 w-3.5 -rotate-90 text-cocoa" />
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* ── Sticky footer ───────────────────────────────────── */}
              <div className="flex-shrink-0 border-t border-border bg-cream px-6 pt-4 pb-5 space-y-3 low:space-y-1.5 low:pt-2.5 low:pb-3">
                {arrival && (
                  <div className="text-[length:clamp(11px,3.08vw,12px)] leading-relaxed text-cocoa">
                    <p>{arrival.arrives}</p>
                    {arrival.christmas && <p>{arrival.christmas}</p>}
                  </div>
                )}
                {savingLines.map((l) => (
                  <div key={l.label} className="mb-2 flex items-center justify-between gap-3 text-[12px]">
                    <span
                data-clarity-mask={discountCodes.some((c) => c.toLowerCase() === l.label.toLowerCase()) ? "true" : undefined}
                className="text-cocoa"
              >
                {l.label} — applied at checkout
              </span>
                    {/* v231: the amount stays in one piece beside a long label. */}
                    <span data-clarity-unmask="true" className="shrink-0 whitespace-nowrap text-ink">−{display(l.amount, baseCurrency)}</span>
                  </div>
                ))}
                {bfLine && <p className="mb-2 text-[12px] font-medium text-ink">{bfLine}</p>}
                {decLine && <p className="mb-2 text-[12px] font-medium text-ink">{decLine}</p>}
                {duoSaving === 0 && duoOneShort > 0 ? (
                  <p className="mb-2 text-[12px] text-cocoa">Add a second of the same product to save {DUO_DEAL.percent}% on both.</p>
                ) : null}
                {/* v248: Shopify's figures, or a wait - never the bag's own. v273
                    (owner): then delivery and the total with it, which is what
                    the button says and checkout asks for. On a phone held
                    sideways (low:) they stand side by side and closer together,
                    so that they don't push Checkout off the screen. */}
                {cost === null ? (
                  <BagSum label={t("Subtotal")} name="subtotal" big>
                    {shopPayable !== null ? display(shopPayable, baseCurrency) : null}
                  </BagSum>
                ) : (
                  <div className="space-y-1.5 low:flex low:flex-wrap low:items-center low:justify-between low:gap-x-3 low:space-y-0">
                    <BagSum label={t("Subtotal")} name="subtotal">
                      {shopPayable !== null ? display(shopPayable, baseCurrency) : null}
                    </BagSum>
                    <BagSum label="Delivery" name="delivery">
                      {cost === undefined ? null : cost === 0 ? "Free" : delivery.say(cost)}
                    </BagSum>
                    <BagSum label="Total with delivery" name="total" big>
                      {toPay !== null ? delivery.say(toPay) : null}
                    </BagSum>
                  </div>
                )}
                {/* v266: while the bag is read from Shopify it looks as before
                    (faded, turning), but a tap counts (handleCheckout) - so
                    screen readers hear its name then too. */}
                <Button
                  data-clarity-unmask="true"
                  onClick={handleCheckout}
                  aria-label={isSyncing ? t("Checkout securely") : undefined}
                  className={`w-full bg-cta text-cream hover:bg-cta-hover uppercase tracking-[0.2em] text-[11px] py-6 rounded-control ${isSyncing ? "opacity-50" : ""}`}
                  disabled={totalItems === 0 || isLoading || isCheckingOut}
                >
                  {isLoading || isSyncing || isCheckingOut ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : toPay !== null ? (
                    <>{t("Checkout securely")} — {delivery.say(toPay)}</>
                  ) : (
                    t("Checkout securely")
                  )}
                </Button>
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>

      <CartEditSheet item={editing} open={!!editing} onOpenChange={(o) => { if (!o) setEditing(null); }} />
    </>
  );
}

/* ── One sum at the foot of the bag (v273) ─────────────────────────────── */

/** Its label, and its amount or (null) a wait. `big`: the one she pays. */
function BagSum({
  label,
  name,
  big = false,
  children,
}: {
  label: string;
  name: "subtotal" | "delivery" | "total";
  big?: boolean;
  children: string | null;
}) {
  return (
    <div className={`flex items-center justify-between gap-3 low:min-h-0 low:gap-1.5 ${big ? "min-h-[30px]" : "min-h-[20px]"}`}>
      <span className="text-[11px] uppercase tracking-[0.2em] text-cocoa low:text-[10px] low:tracking-normal">{label}</span>
      <span
        {...{ [`data-bag-${name}`]: "" }}
        data-clarity-unmask="true"
        className={`shrink-0 whitespace-nowrap text-ink ${big ? "font-serif text-[20px] low:text-[17px]" : "text-[13px]"}`}
      >
        {children ?? <Loader2 className="h-4 w-4 animate-spin text-cocoa" aria-label="Updating" />}
      </span>
    </div>
  );
}

/* ── Free-delivery countdown (v225) ────────────────────────────────────── */

/** The offer's time left, to the second, in the old bag timer's green box -
 *  but counting to the real end of the offer, never looping or restarting.
 *  role="timer" is never announced. */
function OfferTimer({ startedAt, blackFriday = false }: { startedAt: number | null; blackFriday?: boolean }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, []);
  return (
    <div className="px-6 pt-3 pb-3.5 border-b border-border">
      <p
        role="timer"
        className="rounded-control border border-[#94E374] bg-[#DCFFD3] px-4 py-[9px] text-center text-[12px] font-semibold uppercase tracking-[0.08em] text-[#166534]"
      >
        {OFFER_TIMER_LABEL}{" "}
        <span className="inline-block w-[5ch] text-left tabular-nums">{offerClock(startedAt, now)}</span>
      </p>
      {/* v232: the offer runs to the end of Black Friday and is part of it then. */}
      <p className="mt-2 text-center text-[11px] leading-snug text-cocoa">{offerTerms(blackFriday)}</p>
    </div>
  );
}

/* ── Multi-buy perk line ───────────────────────────────────────────────── */

/** A perk in the bag (the wash bag gift): no product page, no Edit,
 *  quantity fixed at 1, an X to take it out. "FREE" only while Shopify's
 *  line price really is £0 - v239: no value struck beside it. */
function PerkLine({
  item,
  free,
  display,
  disabled,
  onRemove,
}: {
  item: CartItem;
  free: boolean;
  display: (amount: string | number, currency: string) => string;
  disabled: boolean;
  onRemove: () => void;
}) {
  const info = WASH_BAG;
  const thumb = cartLineImage(item.product, item.variantId, item.selectedOptions, 300);
  const note = "Included free with your multi-buy · Large 50x60cm";
  return (
    <li className="flex gap-4 py-5">
      <div className="grid h-28 w-[88px] flex-shrink-0 place-items-center overflow-hidden bg-beige">
        <img
          src={thumb?.url ?? shopifyImg(info.image, 300)}
          alt=""
          className="h-full w-full object-cover"
        />
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[10px] uppercase tracking-[0.18em] text-cocoa">
              {free ? "Free gift" : "Added by you"}
            </p>
            <p className="mt-0.5 font-serif text-[16px] leading-snug text-ink">{info.title}</p>
          </div>
          <button
            type="button"
            onClick={onRemove}
            disabled={disabled}
            aria-label={`Remove ${info.title}`}
            className="-mr-1 -mt-1 grid h-8 w-8 flex-shrink-0 place-items-center rounded-full text-ink transition-colors hover:bg-beige disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-ink"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        {free ? (
          <p className="mt-1.5 flex items-baseline gap-2 text-[14px]">
            <span className="font-semibold text-[#166534]">FREE</span>
          </p>
        ) : (
          <p data-clarity-unmask="true" className="mt-1.5 text-[14px] font-semibold text-ink">
            {display(item.price.amount, item.price.currencyCode)}
          </p>
        )}
        <p className="mt-2 text-[12px] text-cocoa">{note}</p>
      </div>
    </li>
  );
}

/* ── Promo code accordion ──────────────────────────────────────────────── */

function PromoCode({
  codes, onApply, onRemove, blackFridayNote = false,
}: {
  codes: string[];
  onApply: (c: string) => Promise<void>;
  onRemove: (c: string) => Promise<void>;
  /** v231: Black Friday runs and the bag holds bodysuits. A code Shopify won't
      apply then gives less than the Black Friday price (a bigger one would
      apply), so the bag says that rather than "isn't valid" (brief). */
  blackFridayNote?: boolean;
}) {
  const [openAcc, setOpenAcc] = useState(codes.length > 0);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const apply = async () => {
    if (!code.trim() || busy) return;
    setBusy(true); setError("");
    try { await onApply(code); setCode(""); }
    catch (e) {
      const message = e instanceof Error ? e.message : "That code couldn't be applied.";
      setError(blackFridayNote && message === CODE_NOT_VALID ? BF_CODE_NOTE : message);
    }
    finally { setBusy(false); }
  };

  return (
    <div className="px-6 border-t border-border">
      <button type="button" onClick={() => setOpenAcc((v) => !v)} className="flex w-full items-center justify-between py-4 text-[13px] text-ink">
        Promo code
        <ChevronDown className={`h-4 w-4 text-cocoa transition-transform ${openAcc ? "rotate-180" : ""}`} />
      </button>
      {openAcc && (
        <div className="pb-4">
          <div className="flex gap-2">
            <input
              data-clarity-typed="hidden"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter") void apply(); }}
              placeholder="Enter code"
              autoCapitalize="characters"
              className="h-10 flex-1 rounded-control border border-border bg-cream px-3 text-[13px] text-ink outline-none placeholder:text-cocoa/70 focus:border-ink"
            />
            <button type="button" onClick={apply} disabled={busy || !code.trim()} className="h-10 rounded-control border border-ink px-4 text-[11px] uppercase tracking-[0.16em] text-ink hover:bg-ink hover:text-cream disabled:opacity-40">
              {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : "Apply"}
            </button>
          </div>
          {error && <p className="mt-2 text-[12px] text-[#B3261E]">{error}</p>}
          {codes.length > 0 && (
            <ul className="mt-3 flex flex-wrap gap-2">
              {codes.map((c) => (
                <li key={c} data-clarity-mask="true" className="inline-flex items-center gap-1.5 rounded-pill border border-border px-2.5 py-1 text-[12px] text-ink">
                  {c}
                  <button type="button" aria-label={`Remove ${c}`} onClick={() => onRemove(c)} className="text-cocoa hover:text-ink"><X className="h-3 w-3" /></button>
                </li>
              ))}
            </ul>
          )}
          <p className="mt-2 text-[11px] text-cocoa">Applied at checkout.</p>
        </div>
      )}
    </div>
  );
}

/* ── Compact product grid (recommendations / recently viewed) ─────────── */

function ProductGrid({
  title, products, onPick, display,
}: {
  title: string;
  products: ShopifyProduct[];
  onPick: (p: ShopifyProduct) => void;
  display: (amount: string | number, currency: string) => string;
}) {
  // v239: a live one-item discount (Black Friday) shows here too (lib/livePrice).
  const livePrice = useOneItemPrice();
  return (
    <div className="pt-8">
      <p className="px-6 text-[11px] uppercase tracking-[0.18em] text-cocoa">{title}</p>
      {/* Hairline grid; bg-border only shows through the gaps, and only once
          there is a second column to make a gap — a lone card gets no grey cell. */}
      <div className={`mt-4 grid grid-cols-2 gap-px ${products.length > 1 ? "bg-border" : ""}`}>
        {products.map((p) => {
          const n = p.node;
          const img = n.images.edges[0]?.node;
          const v = n.variants.edges.find((x) => x.node.availableForSale)?.node ?? n.variants.edges[0]?.node;
          const price = v?.price ?? n.priceRange.minVariantPrice;
          const salePrice = livePrice(n.handle, parseFloat(price.amount));
          return (
            /* Column flex + mt-auto pins every button to the card's foot, so a
               two-line title doesn't push one lower than its neighbour (v160). */
            <div key={n.id} className="flex flex-col bg-cream p-4">
              <button type="button" onClick={() => onPick(p)} className="block w-full aspect-[3/4] overflow-hidden bg-beige">
                {img && <img src={shopifyImg(img.url, 500)} alt={img.altText ?? n.title} loading="lazy" className="h-full w-full object-cover transition-transform duration-500 hover:scale-[1.03]" />}
              </button>
              {n.productType && <p className="mt-3 text-[10px] uppercase tracking-[0.18em] text-cocoa">{n.productType}</p>}
              <p className="mt-0.5 font-serif text-[14px] leading-snug text-ink line-clamp-2">{n.title}</p>
              <p data-clarity-unmask="true" className="relative mt-1 text-[13px] text-ink">
                {salePrice !== null ? (
                  <>
                    <span className="sr-only">{LIVE_PRICE_LABEL}</span>
                    {display(salePrice, price.currencyCode)}
                    <span className="ml-1.5 text-cocoa line-through">
                      <span className="sr-only">{TODAY_PRICE_LABEL}</span>
                      {display(price.amount, price.currencyCode)}
                    </span>
                  </>
                ) : (
                  display(price.amount, price.currencyCode)
                )}
              </p>
              <div className="mt-auto pt-3">
                <button type="button" onClick={() => onPick(p)} className="h-10 w-full rounded-control border border-ink text-[11px] uppercase tracking-[0.16em] text-ink transition-colors hover:bg-ink hover:text-cream">
                  Add to bag
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
