import { useEffect } from "react";
import { deliveryCodeFailed, useCartStore } from "@/stores/cartStore";
import {
  addLineToShopifyCart,
  cartLineKey,
  fetchCartLines,
  markCart,
  removeLineFromShopifyCart,
  shopifyAnswerMs,
  updateShopifyCartLine,
  withVisitorConsent,
  type LiveCart,
} from "@/lib/shopify";
import { PERK_ATTRIBUTE, WASH_BAG, WASH_BAG_MARK, perkKindOf, perkPlan } from "@/lib/perks";

/*
 * Keeps the multi-buy perks in the bag in step with what the bag qualifies
 * for (lib/perks.ts). Mounted once in the root; renders nothing.
 *
 * - Buy 3+: the £0 Large wash bag gift goes in, unless taken out.
 * - v254: a line of the retired parcel cover product (lib/perks RETIRED_*)
 *   is never wanted, so a bag saved before v254 loses it on the next pass.
 * - The moment the bag stops qualifying a free perk comes out, never left in
 *   to be charged; with no products left every perk comes out and the bag
 *   empties.
 *
 * Every pass works from the lines Shopify actually holds (fetchCartLines),
 * not the bag's saved copy, so another tab, a lost response or Shopify's own
 * /cart page can't double a perk or leave one that no longer applies; then
 * (v248) the bag is rebuilt from Shopify's cart. The perk rules count the
 * bodysuits in Shopify's lines, however Shopify splits a variant across them
 * (lib/perks perkPlan sums by product). One pass at a time, debounced
 * so a two-line Buy 2 add settles first, never while the bag is mid-update,
 * and only on a cart that already exists. A pass that can't reach Shopify
 * tries again with a growing delay instead of hammering it. Checkout paths
 * ask for their link here (checkoutLink), so the cart is right before Shopify
 * takes payment.
 */

/** Adds Shopify definitely refused for a bag (sold out, rejected) - so a pass
 *  can't loop on them. Network failures aren't recorded: they're retried. */
const refused = new Set<string>();
/** v267: the gift isn't free any more (its price in Shopify was changed): never
 *  in the bag then, rather than charged. */
let giftCosts = false;
/** v267: she is on her way to checkout: what the bag shows can wait. */
let leaving = false;
/** v267: the cart as the last pass found it, and whether the gift is in it. */
let found: { live: LiveCart; gift: boolean } | null = null;

type Pass = "done" | "retry";

/** What her bag earns, as long as she hasn't taken it out. */
const giftEarned = (lines: Parameters<typeof perkPlan>[0]) =>
  perkPlan(lines).washBagFree && !useCartStore.getState().perksDismissed.includes("washbag");
const giftLine = (live: LiveCart) =>
  live.lines.find((l) => l.variantId === WASH_BAG.giftVariantId && l.quantity > 0);

async function reconcile(): Promise<Pass> {
  const st = useCartStore.getState();
  if (!st.cartId || st.isLoading) return "done"; // the subscriber runs it again
  const cartId = st.cartId;

  const live = await fetchCartLines(cartId);
  if (!live) return "retry";
  if (live.gone) return "done"; // a dead cart is rebuilt at checkout (resolveCheckoutUrl)

  const gift = giftLine(live);
  const pass = (found = { live, gift: gift?.cost === 0 });
  giftCosts ||= (gift?.cost ?? 0) > 0;
  const want = new Map<string, string>(); // variant -> _perk value
  if (giftEarned(live.lines) && !giftCosts) want.set(WASH_BAG.giftVariantId, "washbag-gift");

  let changed = false;
  for (const line of live.lines) {
    if (!perkKindOf(line.variantId)) continue;
    if (!want.has(line.variantId)) {
      const r = await removeLineFromShopifyCart(cartId, line.id);
      if (!r.success) return r.cartNotFound ? "done" : "retry";
      changed = true;
    } else if (line.quantity !== 1) {
      const r = await updateShopifyCartLine(cartId, line.id, 1);
      if (!r.success) return r.cartNotFound ? "done" : "retry";
      changed = true;
    }
  }

  const bagKey = live.lines
    .filter((l) => !perkKindOf(l.variantId))
    .map((l) => `${l.variantId}:${l.quantity}`)
    .sort()
    .join(",");
  for (const [variantId, value] of want) {
    if (live.lines.some((l) => l.variantId === variantId)) continue;
    const key = `${cartId}|${bagKey}|${variantId}`;
    if (refused.has(key)) continue;
    const r = await addLineToShopifyCart(cartId, {
      variantId,
      quantity: 1,
      attributes: [{ key: PERK_ATTRIBUTE, value }],
    });
    if (r.success) {
      changed = true;
      pass.gift = true;
    } else if (r.cartNotFound) return "done";
    else refused.add(key);
  }

  /* v248: the bag is Shopify's cart (stores/cartStore) - every line, not just
     the perks. Rebuilt whenever a perk changed or Shopify's lines and the
     bag's differ (a variant split across lines, another tab). */
  if (useCartStore.getState().cartId !== cartId) return "done";
  if (changed || cartLineKey(live.lines) !== cartLineKey(useCartStore.getState().items)) {
    const shown = useCartStore.getState().reloadFromShopify();
    if (leaving) return "done";
    return (await shown) ? "done" : "retry";
  }
  return "done";
}

let running: Promise<void> | null = null;
let again = false;
let timer: ReturnType<typeof setTimeout> | undefined;
let backoff = 0;

function runNow(): Promise<void> {
  if (running) {
    again = true;
    return running;
  }
  running = (async () => {
    let result: Pass = "done";
    do {
      again = false;
      try {
        result = await reconcile();
      } catch (e) {
        console.error("Perk sync failed:", e);
        result = "retry";
      }
    } while (again && result === "done");
    if (result === "retry") {
      // Couldn't reach Shopify: try again, waiting longer each time (max 30s).
      backoff = Math.min(30_000, backoff ? backoff * 2 : 1_000);
      schedule(backoff);
    } else backoff = 0;
  })().finally(() => {
    running = null;
  });
  return running;
}

function schedule(delay = 350) {
  clearTimeout(timer);
  timer = setTimeout(() => void runNow(), delay);
}

/* v267 (owner, 23 Dec 2026): with three or more, checkout opens once the free wash
   bag is in Shopify's cart, at no cost, and so is the free delivery. What Shopify
   itself says counts: it has lost either of them after a yes, and what goes in after
   checkout has opened never shows there. If the wash bag can't be put in within a
   few seconds, checkout opens all the same with a mark for the shop on the order. */
const WAIT_MS = 4000;
const MARK_MS = 2000;

const wait = (ms: number) => new Promise<undefined>((done) => setTimeout(done, ms));
/** Its answer, or nothing after that long. */
const within = <T,>(ms: number, job: Promise<T>): Promise<T | undefined> =>
  Promise.race([job.catch(() => undefined), wait(Math.max(0, ms))]);
const isMarked = (live: LiveCart) => live.attributes.some((a) => a.key === WASH_BAG_MARK.key);

/** The last thing before checkout opens, by the cart as it is now: never a wash bag with
 *  a price, and the mark for the shop on without a free one, off with it. look: what
 *  Shopify has just said of the cart, or null to ask. Tried again for that long. */
async function setMark(look: LiveCart | null, ms: number): Promise<void> {
  const end = Date.now() + ms;
  for (let pause = 200; Date.now() < end; pause *= 2, look = null) {
    const { cartId } = useCartStore.getState();
    if (!cartId) return;
    const cart = look ?? (await fetchCartLines(cartId));
    if (cart && !cart.gone) {
      const line = giftLine(cart);
      if (line && line.cost > 0) await removeLineFromShopifyCart(cartId, line.id);
      const on = giftEarned(cart.lines) && line?.cost !== 0;
      if (on === isMarked(cart)) return;
      if (await markCart(cartId, cart.attributes, WASH_BAG_MARK, on)) return;
    }
    await wait(pause);
  }
}

/** For every way to checkout, as the last step before it opens: the link to open.
 *  null: there is nothing to open. Gives the wash bag a fresh attempt, even if it
 *  was refused earlier. */
export async function checkoutLink(): Promise<string | null> {
  const bag = useCartStore.getState;
  // A bag mid-update can't be reconciled yet: wait for it to settle.
  for (let i = 0; i < 40 && bag().isLoading; i++) await wait(100);
  const began = Date.now();
  let slow = 0;
  /** Four seconds, and more where every answer of Shopify's takes long. */
  const left = () => {
    slow = Math.max(slow, Math.min(shopifyAnswerMs(), 3000));
    return began + WAIT_MS + 2 * slow - Date.now();
  };
  /** The gift by what the bag shows: Shopify's last answer to a change. */
  const giftInBag = () =>
    bag().items.some((i) => i.variantId === WASH_BAG.giftVariantId && !Number(i.price.amount));
  leaving = true;
  try {
    /** The last that Shopify said of this cart, and of the gift in it. */
    let live: LiveCart | null = null;
    let gift = giftInBag();
    for (let tries = 1; ; tries++) {
      clearTimeout(timer);
      refused.clear();
      found = null;
      await within(left(), running ? running.then(runNow) : runNow());
      await within(left(), bag().syncDeliveryCode());
      const pass = found as { live: LiveCart; gift: boolean } | null;
      if (pass) ({ live, gift } = pass);

      const { cartId } = bag();
      // With nothing to look after, the link is all there is to ask for.
      const look: boolean =
        !live ||
        giftEarned(live.lines) ||
        isMarked(live) ||
        bag().deliveryCodeApplies ||
        deliveryCodeFailed();
      let failed: unknown = null;
      const [url, now]: [string | null, LiveCart | { gone: true } | null | undefined] =
        await Promise.all([
          bag()
            .resolveCheckoutUrl()
            .catch((e: unknown) => ((failed = e), null)),
          look && cartId ? within(Math.max(left(), 1000), fetchCartLines(cartId)) : null,
        ]);
      if (failed) {
        // Shopify no longer had that cart, and a new one failed: once more, while there is time.
        if (left() <= 0) throw failed;
        await wait(Math.min(100 * 2 ** (tries - 1), 1000));
        continue;
      }
      // v272: the bag's own copy carries no cookie choice: it is put on here.
      const kept = url ?? bag().getCheckoutUrl();
      const link = kept && withVisitorConsent(kept);
      if (!link || !look) return link;
      const same = bag().cartId === cartId;
      if (!same) {
        // Shopify no longer had that cart: the same again with the new one.
        live = null;
        gift = giftInBag();
        if (left() > 0) continue;
      }

      const fresh: LiveCart | null = same && now && !now.gone ? now : null;
      if (fresh) {
        live = fresh;
        gift = giftLine(fresh)?.cost === 0;
        giftCosts ||= (giftLine(fresh)?.cost ?? 0) > 0;
      }
      const earned = giftEarned(live?.lines ?? bag().items);
      const noGift = earned && !gift;
      const { deliveryCode, deliveryCodeApplies } = bag();
      const noDelivery =
        deliveryCodeFailed() ||
        (!!fresh &&
          deliveryCodeApplies &&
          !fresh.codes.includes((deliveryCode ?? "").toUpperCase()));
      // Refused twice (once where that took long), or no longer free: no use in trying again.
      const priced = !!live && (giftLine(live)?.cost ?? 0) > 0;
      const hopeless =
        (refused.size > 0 && (tries > 1 || Date.now() - began > WAIT_MS / 2)) ||
        (giftCosts && !priced);
      if ((noDelivery || (noGift && !hopeless)) && left() > 0) {
        // The bag thinks it's there: it only asks again if it doesn't.
        if (noDelivery) useCartStore.setState({ deliveryCode: null, deliveryCodeApplies: false });
        await wait(Math.min(100 * 2 ** (tries - 1), 1000));
        continue;
      }
      // Not heard from Shopify just now: looked at once more, unless it answers nothing at all.
      const unsure = !fresh && earned && !!live;
      if (unsure || priced || noGift !== !!(live && isMarked(live))) {
        const ms = MARK_MS + 3 * slow;
        await within(ms, setMark(fresh, ms));
      }
      return link;
    }
  } finally {
    leaving = false;
  }
}
export function PerkSync() {
  useEffect(() => {
    const unsub = useCartStore.subscribe((s, prev) => {
      if (
        s.items !== prev.items ||
        s.cartId !== prev.cartId ||
        s.perksDismissed !== prev.perksDismissed ||
        (prev.isLoading && !s.isLoading)
      )
        schedule();
    });
    // The persisted bag is restored after mount (root component).
    const unsubHydrate = useCartStore.persist.onFinishHydration(() => schedule());
    if (useCartStore.persist.hasHydrated()) schedule();
    // Back from another tab or Shopify's cart page: check against Shopify.
    const onFocus = () => schedule();
    window.addEventListener("focus", onFocus);
    return () => {
      unsub();
      unsubHydrate();
      window.removeEventListener("focus", onFocus);
      clearTimeout(timer);
    };
  }, []);
  return null;
}
