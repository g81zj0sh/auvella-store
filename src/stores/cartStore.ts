import { create, type StateCreator, type StoreMutatorIdentifier } from "zustand";
import { persist, createJSONStorage, type StateStorage } from "zustand/middleware";
import {
  CART_QUERY,
  CODE_NOT_VALID,
  ShopifyProduct,
  storefrontApiRequest,
  formatCheckoutUrl,
  withoutVisitorConsent,
  storefrontCountry,
  cartLineKey,
  setShopifyDiscountCodes,
  updateShopifyCartCountry,
  fetchCartTotals,
  applyCreatorRefToCart,
  addCartLines,
  createCartWithSnapshot,
  fetchCartSnapshot,
  fetchProductsByHandles,
  removeCartLines,
  updateCartLines,
  type CartSnapshot,
  type CartSnapshotLine,
  type CartTotals,
  type CartLineAttributes,
} from "@/lib/shopify";
import { hasMarketingConsent } from "@/lib/consent";
import { metaContentId, trackMetaEvent } from "@/lib/metaPixel";
import { clarityEvent } from "@/lib/clarity";
import { trackAddedToCart } from "@/lib/klaviyoOnsite";
import { announceBagAdd } from "@/lib/glueOffer";
import { perkKindOf, type PerkKind } from "@/lib/perks";
import { reached } from "@/lib/stepCounter";
import { bagTotals } from "@/lib/bagTotals";
import { freeShippingThreshold } from "@/lib/shipping";
import {
  FREE_DELIVERY_CODE,
  OFFER_ENDS,
  OFFER_MINUTES,
  deliveryCount,
  inFreeDeliveryCountry,
  isSiteDeliveryCode,
  offerEndsAt,
  wantedDelivery,
} from "@/lib/freeDelivery";
import { startDeliveryOffer } from "@/lib/deliveryOffer.functions";
import { browserStorage, held, safeStorage } from "@/lib/safeStorage";

export interface CartItem {
  /** The variant's first Shopify cart line. */
  lineId: string | null;
  /** v248: every Shopify cart line holding this variant - Shopify splits a
   *  variant across lines (full price / discounted) for the December offer.
   *  The bag shows them as one row; quantity is their sum. */
  lineIds?: string[];
  product: ShopifyProduct;
  variantId: string;
  variantTitle: string;
  price: { amount: string; currencyCode: string };
  quantity: number;
  selectedOptions: Array<{ name: string; value: string }>;
  /** Cart line attributes, e.g. the multi-buy tier picked on the product page. */
  attributes?: CartLineAttributes;
}

interface CartStore {
  items: CartItem[];
  cartId: string | null;
  checkoutUrl: string | null;
  isLoading: boolean;
  isSyncing: boolean;
  /** Resolves true once Shopify has accepted the line. `quiet` skips the
   *  add announcement (Buy now: the shopper is already off to checkout, so no
   *  add-on popup should open behind them). */
  addItem: (item: Omit<CartItem, "lineId">, opts?: { quiet?: boolean }) => Promise<boolean>;
  updateQuantity: (variantId: string, quantity: number) => Promise<void>;
  removeItem: (variantId: string) => Promise<void>;
  clearCart: () => void;
  syncCountry: (countryCode: string) => Promise<void>;
  /** Shopify's own totals and discount lines for the current cart. */
  totals: CartTotals | null;
  refreshTotals: () => Promise<void>;
  syncCart: () => Promise<void>;
  /** v248: makes the bag exactly what Shopify's cart holds - its lines (one
   *  row per variant), Shopify's totals and checkout link. `products`: product
   *  snapshots for lines the bag doesn't hold yet; `adopt`: the snapshot is a
   *  new cart (else answers for a cart the bag has left are ignored). */
  applySnapshot: (snap: CartSnapshot, opts?: { products?: ShopifyProduct[]; adopt?: boolean }) => Promise<void>;
  /** v248: reads Shopify's cart and rebuilds the bag from it (applySnapshot).
   *  false when Shopify couldn't be reached. */
  reloadFromShopify: () => Promise<boolean>;
  getCheckoutUrl: () => string | null;
  /** Resolve a checkout URL that is valid right now, rebuilding the cart if needed. */
  resolveCheckoutUrl: () => Promise<string | null>;
  /** Change a line's variant in place (size/colour edit), keeping its quantity. */
  swapVariant: (
    variantId: string,
    next: { variantId: string; variantTitle: string; price: { amount: string; currencyCode: string }; selectedOptions: Array<{ name: string; value: string }> },
  ) => Promise<void>;
  /** Discount codes currently applied on the Shopify cart. */
  discountCodes: string[];
  applyDiscountCode: (code: string) => Promise<void>;
  removeDiscountCode: (code: string) => Promise<void>;
  /** Multi-buy perks (lib/perks, PerkSync): the perks the shopper took out
   *  (X), so they aren't put back. Resets with the bag. */
  perksDismissed: PerkKind[];
  setPerkPrefs: (p: { perksDismissed?: PerkKind[] }) => void;
  /** PerkSync only: make the bag's perk lines exactly these - the ones
   *  Shopify holds - leaving every other line alone. Writes nothing when they
   *  already match, so it can't loop. No Meta AddToCart, no add-on popup. */
  mirrorPerkLines: (perks: CartItem[]) => void;
  /** v224 (lib/freeDelivery): when this bag's 10-minute offer started - its
   *  first add of an item that counts. Never reset, not even by emptying the
   *  bag, so the minutes never restart. */
  offerStartedAt: number | null;
  /** v226: the bag's own offer code (lib/deliveryOffer.functions), which
   *  Shopify ends with the minutes. Kept, like offerStartedAt. */
  offerCode: string | null;
  /** v224: the site's free-delivery code on the Shopify cart, and whether
   *  Shopify applies it - the bag only says "free" when it does. */
  deliveryCode: string | null;
  deliveryCodeApplies: boolean;
  /** v224: puts the free-delivery code this bag should have on the cart (or
   *  takes it off). A Shopify call only when that changes. */
  syncDeliveryCode: () => Promise<void>;
}

/* v224: free-delivery code syncs run one at a time, in order. v227: one that
   fails (Shopify busy, say) is tried again a few times, so the bag's code
   isn't left stale until the next change. */
let deliveryQueue: Promise<void> = Promise.resolve();
let deliveryRetries = 0;
/* v267: a code she types or takes off waits in the same line. Each sends all of the
   cart's codes, so one worked out before another's answer took that one off again. */
function codesInOrder<T>(fn: () => Promise<T>): Promise<T> {
  const run = deliveryQueue.then(fn);
  // One without an answer (the phone changed network, say) holds the next up for 8 s.
  deliveryQueue = deliveryQueue.then(() => upTo(8000, run));
  return run;
}
/** Until that is done or has failed, but no longer than that. */
const upTo = (ms: number, job: Promise<unknown>): Promise<void> => {
  const over = () => undefined;
  return Promise.race([job.then(over, over), new Promise<void>((done) => setTimeout(done, ms))]);
};
const noAnswer = (ms: number) =>
  new Promise<never>((_, no) => setTimeout(() => no(new Error("No answer from Shopify")), ms));
/** v267: the last try to put the free-delivery code on ended in an error. */
let deliveryFailed = false;
export const deliveryCodeFailed = () => deliveryFailed;
/* The exact bag Shopify last refused the code for, so it isn't asked again
   until something changes. */
let refusedKey: string | null = null;
const codeKey = (bag: CartStore, want: string | null) =>
  [bag.cartId, want, cartLineKey(bag.items), storefrontCountry(), bag.discountCodes.join(",")].join("|");
/** v273: Shopify has said that the 2+ code won't go on this very bag. Until it has,
 *  nobody can say what this bag's delivery costs. */
export const deliveryCodeRefused = (bag: CartStore) =>
  refusedKey !== null && refusedKey === codeKey(bag, FREE_DELIVERY_CODE);

/* v226: the bag's own offer code, asked for once per offer (by its start
   time, so a code always ends with the timer it was made for) - an add that
   starts the offer asks alongside its own Shopify call. syncDeliveryCode
   keeps it with the bag. A failed ask isn't repeated for a minute. */
type OfferAsk = { startedAt: number; code: Promise<string | null> };
let offerAsk: OfferAsk | null = null;
let offerAskFailedAt = 0;
function askOfferCode(startedAt: number): Promise<string | null> {
  if (offerAsk?.startedAt === startedAt) return offerAsk.code;
  const leftMs = Math.round(offerEndsAt(startedAt) - Date.now());
  if (leftMs < 1000 || Date.now() - offerAskFailedAt < 60_000) return Promise.resolve(null);
  const ask: OfferAsk = { startedAt, code: Promise.resolve(null) };
  ask.code = startDeliveryOffer({ data: { leftMs: Math.min(leftMs, OFFER_MINUTES * 60_000) } })
    .then((r) => r?.code ?? null, () => null)
    .then((code) => {
      if (!code) {
        offerAskFailedAt = Date.now();
        if (offerAsk === ask) offerAsk = null;
      }
      return code;
    });
  offerAsk = ask;
  return ask.code;
}

/*
 * v225: one bag across tabs. Each tab keeps its own copy of the bag in memory
 * and saves the whole of it (auvella-cart) on every change, so a tab working
 * from an old copy - opened before another tab's first add, or in the
 * background while another tab changed the bag - started a second Shopify
 * cart or put back lines that had gone, and its save replaced the bag. Now
 * every read and save the bag's actions make starts from the latest save
 * (latestFirst), and a tab on screen takes another tab's save at once.
 */
const BAG_KEY = "auvella-cart";
/** The save this tab last wrote or read. */
let seenBag: string | null = null;

/* v266 (ads chat, 23 Dec 2026): Shopify gives the cart another checkout link at
   every read. Each one was saved, the other tab took that for a change to the
   bag, read the cart again and saved the link it got, and so on for as long as
   both were open - with the Checkout button off at every read. So a bag the
   browser already holds, but for its link, isn't saved again. Nothing needs the
   newest link there: a tap on Checkout asks for its own (resolveCheckoutUrl). */
const butForLink = (save: string) => save.replace(/"checkoutUrl":"[^"]*"/, "");

/** The browser's storage, noting what this tab saved or loaded. */
function trackSaves(ls: typeof safeStorage): StateStorage {
  return {
    getItem: (name) => (seenBag = ls.getItem(name)),
    setItem: (name, value) => {
      if (seenBag !== null && held(name) === seenBag && butForLink(value) === butForLink(seenBag))
        return;
      ls.setItem(name, value);
      seenBag = value;
    },
    removeItem: (name) => {
      ls.removeItem(name);
      seenBag = null;
    },
  };
}

/** Take another tab's save, if there has been one since this tab's last. */
function catchUp() {
  // v265: where the browser keeps nothing, this tab's bag is the only one.
  if (safeStorage.getItem(BAG_KEY) === seenBag) return;
  void useCartStore.persist?.rehydrate();
}

type LatestFirst = <
  T,
  Mps extends [StoreMutatorIdentifier, unknown][] = [],
  Mcs extends [StoreMutatorIdentifier, unknown][] = [],
>(
  f: StateCreator<T, Mps, Mcs>,
) => StateCreator<T, Mps, Mcs>;
/** The store's own get and set, each after catchUp. */
const latestFirst = ((f: StateCreator<unknown, [], []>): StateCreator<unknown, [], []> =>
  (set, get, api) => {
    const freshSet = ((...a: Parameters<typeof set>) => {
      catchUp();
      set(...a);
    }) as typeof set;
    const freshGet: typeof get = () => {
      catchUp();
      return get();
    };
    return f(freshSet, freshGet, api);
  }) as unknown as LatestFirst;

/*
 * v248 (ads chat, 1 Dec 2026, URGENT): Shopify's cart is the bag.
 *
 * The December "second bodysuit half price" makes Shopify split one variant
 * into separate lines (full price and discounted, each with its own id). The
 * bag kept one line id per variant and set it to its own count, so a Buy 2
 * plus one more left 3 in the bag and 4 at checkout. Now:
 * - every change asks Shopify for the whole cart back and the bag is rebuilt
 *   from it (applySnapshot): one row per variant, its lines summed, all their
 *   ids kept (CartItem.lineIds) - never a count of the bag's own;
 * - adds go through cartLinesAdd (Shopify decides the lines);
 * - a quantity change or Remove works on ALL of a variant's lines, read fresh
 *   from Shopify first (setVariantUnits);
 * - changes run one at a time (inOrder), so an older answer never lands
 *   after a newer one;
 * - a visit, the bag opening and PerkSync rebuild the bag from Shopify, which
 *   also mends a bag that had already drifted.
 */
let cartQueue: Promise<unknown> = Promise.resolve();
function inOrder<T>(fn: () => Promise<T>): Promise<T> {
  const run = cartQueue.then(fn, fn);
  cartQueue = run.catch(() => undefined);
  return run;
}

/* v266: a change the shopper makes (an add, the quantity, the bin, Edit), and when
   the last one is done: its turn in the queue, then Shopify's answer. isLoading
   only goes on once its turn has come. One that didn't go through (false, or an
   error) is counted; so is one for a piece that was gone by its turn. */
let lastChange: Promise<unknown> = Promise.resolve();
let failedChanges = 0;
let answeredChanges = 0; // went through or not
function change<T>(fn: () => Promise<T>): Promise<T> {
  const run = inOrder(fn);
  lastChange = cartQueue;
  run.then(
    (done) => {
      answeredChanges++;
      if (done === false) failedChanges++;
    },
    () => {
      answeredChanges++;
      failedChanges++;
    },
  );
  return run;
}

/** v266: for a tap on Checkout: waits for what the bag is asking Shopify now. A
 *  read of the cart gets 4 seconds, as in checkoutLink, and a change 30 more, so
 *  that checkout doesn't open on the bag as it was before it. false: still no
 *  answer, or a change didn't go through meanwhile. */
export async function bagAnswered(): Promise<boolean> {
  tapped = null;
  const done = await answersIn();
  if (done) tapped = bagNow();
  return done;
}

/** v267: the bag as it was at her tap on Checkout, for the case that its cart turns
 *  out to be gone while she is on her way (resolveCheckoutUrl). */
type BagAtTap = Pick<
  CartStore,
  "cartId" | "items" | "isSyncing" | "discountCodes" | "perksDismissed"
> & { answered: number };
let tapped: BagAtTap | null = null;
function bagNow(): BagAtTap {
  catchUp();
  const { cartId, items, isSyncing, discountCodes, perksDismissed } = useCartStore.getState();
  return { cartId, items, isSyncing, discountCodes, perksDismissed, answered: answeredChanges };
}

async function answersIn(): Promise<boolean> {
  const failedBefore = failedChanges;
  const within = (ms: number, job: Promise<unknown>) =>
    Promise.race([
      job.then(() => true),
      new Promise<boolean>((done) => setTimeout(() => done(false), ms)),
    ]);
  await within(4000, cartQueue);
  let last: Promise<unknown>;
  do {
    last = lastChange;
    if (!(await within(30_000, last))) return false;
  } while (last !== lastChange); // she changed it again meanwhile
  return failedChanges === failedBefore;
}

/** A plain product for a line whose product can't be fetched: enough to show it. */
function bareProduct(l: CartSnapshotLine): ShopifyProduct {
  return {
    node: {
      id: l.product.id,
      title: l.product.title,
      description: "",
      handle: l.product.handle,
      productType: l.product.productType,
      priceRange: { minVariantPrice: l.price },
      images: { edges: l.image ? [{ node: l.image }] : [] },
      variants: {
        edges: [
          {
            node: {
              id: l.variantId,
              title: l.variantTitle,
              price: l.price,
              compareAtPrice: null,
              availableForSale: true,
              selectedOptions: l.selectedOptions,
              image: l.image,
            },
          },
        ],
      },
      options: l.selectedOptions.map((o) => ({ name: o.name, values: [o.value] })),
    },
  };
}

/** The bag Shopify's lines make: one row per variant (its lines summed), in
 *  the bag's own order with new variants after. Product snapshots come from
 *  the bag, the caller (`extra`), or Shopify for lines the bag never saw. */
async function itemsOf(snap: CartSnapshot, current: CartItem[], extra: ShopifyProduct[] = []): Promise<CartItem[]> {
  const groups = new Map<string, CartSnapshotLine[]>();
  for (const l of snap.lines) {
    if (l.quantity <= 0) continue;
    const g = groups.get(l.variantId);
    if (g) g.push(l);
    else groups.set(l.variantId, [l]);
  }
  const products = new Map<string, ShopifyProduct>();
  for (const p of extra) products.set(p.node.handle, p);
  for (const i of current) if (!products.has(i.product.node.handle)) products.set(i.product.node.handle, i.product);
  const missing = [...new Set([...groups.values()].map((g) => g[0].product.handle))].filter((h) => !products.has(h));
  if (missing.length) {
    const fetched = await fetchProductsByHandles(missing, { includeHidden: true }).catch(() => []);
    for (const p of fetched) products.set(p.node.handle, p);
  }
  const order = [
    ...current.map((i) => i.variantId).filter((v) => groups.has(v)),
    ...[...groups.keys()].filter((v) => !current.some((i) => i.variantId === v)),
  ];
  return order.map((variantId) => {
    const lines = groups.get(variantId)!;
    const first = lines[0];
    return {
      lineId: first.id,
      lineIds: lines.map((l) => l.id),
      product: products.get(first.product.handle) ?? bareProduct(first),
      variantId,
      variantTitle: first.variantTitle,
      price: first.price,
      quantity: lines.reduce((s, l) => s + l.quantity, 0),
      selectedOptions: first.selectedOptions,
      ...(first.attributes.length ? { attributes: first.attributes } : {}),
    };
  });
}

/** What the bag shows, as one string - a rebuild that changes nothing writes nothing. */
const itemsKey = (items: CartItem[]) =>
  JSON.stringify(
    items.map((i) => [i.variantId, i.quantity, i.lineIds ?? [i.lineId], i.price.amount, i.price.currencyCode, i.attributes ?? []]),
  );

/** The cart a reading here found gone at Shopify, and emptied the bag for. */
let readGone: string | null = null;

/** Reads Shopify's cart and rebuilds the bag from it. false: unreachable. */
async function reloadNow(): Promise<boolean> {
  const cartId = useCartStore.getState().cartId;
  if (!cartId) return true;
  const res = await fetchCartSnapshot(cartId);
  if (!res) return false;
  if (useCartStore.getState().cartId !== cartId) return true; // another tab moved the bag
  if (res.gone) {
    readGone = cartId;
    useCartStore.getState().clearCart();
    return true;
  }
  await useCartStore.getState().applySnapshot(res.snap);
  return true;
}

/**
 * Sets a variant's units across ALL of its Shopify lines - the first line
 * takes them, the others go (quantity 0), in one cartLinesUpdate, so it
 * changes as a whole or not at all; 0 removes every line of it. The line ids
 * are read fresh first: Shopify re-splits lines as the discounts move. A line
 * that went in between: read again and try once more. The bag is rebuilt
 * from Shopify's answer.
 */
async function setVariantUnits(variantId: string, quantity: number): Promise<{ ok: boolean; message?: string }> {
  const cartId = useCartStore.getState().cartId;
  if (!cartId) return { ok: false };
  for (let attempt = 0; attempt < 2; attempt++) {
    const live = await fetchCartSnapshot(cartId);
    if (!live) return { ok: false };
    if (live.gone) {
      useCartStore.getState().clearCart();
      return { ok: false };
    }
    const lines = live.snap.lines.filter((l) => l.variantId === variantId);
    if (!lines.length) {
      await useCartStore.getState().applySnapshot(live.snap);
      return { ok: quantity === 0 };
    }
    const res =
      quantity > 0
        ? await updateCartLines(cartId, lines.map((l, i) => ({ id: l.id, quantity: i === 0 ? quantity : 0 })))
        : await removeCartLines(cartId, lines.map((l) => l.id));
    if (res.ok) {
      await useCartStore.getState().applySnapshot(res.snap);
      return { ok: true };
    }
    if (res.cartNotFound) {
      useCartStore.getState().clearCart();
      return { ok: false };
    }
    if (!res.lineGone) {
      console.error("Bag change failed:", res.message);
      await useCartStore.getState().applySnapshot(live.snap);
      return { ok: false, message: res.message };
    }
  }
  await reloadNow();
  return { ok: false };
}

export const useCartStore = create<CartStore>()(
  persist(
    latestFirst((set, get) => ({
      items: [],
      cartId: null,
      checkoutUrl: null,
      totals: null,
      isLoading: false,
      isSyncing: false,
      discountCodes: [],
      perksDismissed: [],
      offerStartedAt: null,
      offerCode: null,
      deliveryCode: null,
      deliveryCodeApplies: false,

      setPerkPrefs: (p) => set(p),

      syncDeliveryCode: () => {
        if (typeof window === "undefined") return Promise.resolve();
        const run = async () => {
          let s = get();
          if (!s.cartId) {
            deliveryFailed = false;
            if (s.deliveryCode || s.deliveryCodeApplies) set({ deliveryCode: null, deliveryCodeApplies: false });
            return;
          }
          const country = storefrontCountry();
          const kindOf = (bag: CartStore) => {
            const { payable, baseCurrency } = bagTotals(bag.items, bag.totals, "GBP", bag.discountCodes);
            return wantedDelivery({
              items: bag.items,
              country,
              payable,
              threshold: freeShippingThreshold(baseCurrency),
              startedAt: bag.offerStartedAt,
            });
          };
          // v226: the offer's code is this bag's own (askOfferCode) - unless
          // another tab already got one for it.
          if (kindOf(s) === "offer" && !s.offerCode && s.offerStartedAt != null) {
            const code = await askOfferCode(s.offerStartedAt);
            s = get();
            if (code && !s.offerCode) {
              set({ offerCode: code });
              s = get();
            }
          }
          const cartId = s.cartId;
          if (!cartId) return;
          const kind = kindOf(s);
          const want = kind === "2plus" ? FREE_DELIVERY_CODE : kind === "offer" ? s.offerCode : null;
          if (want === s.deliveryCode && (want === null || s.deliveryCodeApplies)) {
            deliveryFailed = false;
            return;
          }
          const key = codeKey(s, want);
          if (want && key === refusedKey) return;
          try {
            const res = await setShopifyDiscountCodes(cartId, s.discountCodes, want ? [want] : [], true);
            const applies = !!want && res.kept.some((k) => k.code.toUpperCase() === want && k.applicable);
            refusedKey = want && !applies ? key : null;
            const sameCodes = res.applied.join("|") === s.discountCodes.join("|");
            deliveryRetries = 0;
            deliveryFailed = false;
            set({
              deliveryCode: applies ? want : null,
              deliveryCodeApplies: applies,
              ...(sameCodes ? {} : { discountCodes: res.applied }),
            });
          } catch (e) {
            console.warn("Free delivery code not updated:", e);
            deliveryFailed = true;
            if (deliveryRetries++ < 3) setTimeout(() => void get().syncDeliveryCode(), 3000);
          }
        };
        return codesInOrder(run);
      },

      mirrorPerkLines: (perks) => {
        const items = get().items;
        const current = items.filter((i) => perkKindOf(i.variantId));
        const same =
          current.length === perks.length &&
          current.every((c) =>
            perks.some(
              (p) =>
                p.variantId === c.variantId &&
                p.lineId === c.lineId &&
                p.quantity === c.quantity &&
                p.price.amount === c.price.amount,
            ),
          );
        if (same) return;
        set({ items: [...items.filter((i) => !perkKindOf(i.variantId)), ...perks] });
      },

      addItem: (item, opts) => change(async () => {
        // v225: the latest save (latestFirst) - a cart another tab made since
        // this one loaded is this tab's too, and so is the offer's start time.
        const { cartId, offerStartedAt } = get();
        // v226: an add that starts the offer starts it as it's tapped, and
        // asks for the offer's code alongside its own Shopify call.
        const offerStart = Date.now();
        if (
          offerStartedAt == null &&
          offerStart < OFFER_ENDS &&
          deliveryCount([item]).counted === 1 &&
          inFreeDeliveryCountry(storefrontCountry())
        ) {
          void askOfferCode(offerStart);
        }
        const before = get().items.find((i) => i.variantId === item.variantId)?.quantity ?? 0;
        set({ isLoading: true });
        // Only report AddToCart to Meta once Shopify has actually accepted the
        // line — a failed or recovered-from-error add is not a cart addition.
        let added = false;
        try {
          /* v248: always cartLinesAdd - never "the bag's count + n" on a line
             id - and the bag is rebuilt from the cart Shopify answers with. */
          const line = { variantId: item.variantId, quantity: item.quantity, attributes: item.attributes };
          let fresh = !cartId;
          let res = cartId ? await addCartLines(cartId, [line]) : await createCartWithSnapshot([line]);
          if (!res.ok && res.cartNotFound) {
            // The bag's cart has gone (expired, or ordered): a new one with this line.
            get().clearCart();
            fresh = true;
            res = await createCartWithSnapshot([line]);
          }
          if (res.ok) {
            await get().applySnapshot(res.snap, { products: [item.product], adopt: fresh });
            // Shopify took the units (a sold-out variant comes back unchanged).
            const after = res.snap.lines.filter((l) => l.variantId === item.variantId).reduce((s, l) => s + l.quantity, 0);
            added = after >= (fresh ? 0 : before) + item.quantity;
          }
        } catch (e) {
          console.error("Failed to add item:", e);
        } finally {
          set({ isLoading: false });
        }

        // v241: this visit's creator referral on the cart (lib/creatorRef);
        // a no-op once it's there, or without one.
        if (added) void applyCreatorRefToCart(get().cartId);

        if (added) {
          reached("added", [item.product?.node?.handle ?? ""]);
          const unitPrice = Number(item.price.amount) || 0;
          const contentId = metaContentId(item.variantId);
          trackMetaEvent("AddToCart", {
            value: unitPrice * item.quantity,
            currency: item.price.currencyCode,
            content_type: "product",
            content_name: item.product?.node?.title,
            content_ids: [contentId],
            contents: [
              { id: contentId, quantity: item.quantity, item_price: unitPrice },
            ],
          });
          clarityEvent("add_to_cart"); // v270
          // Klaviyo Added to Cart (v186) - shopper adds only: perk lines,
          // quantity steps, swaps and checkout rebuilds don't come through here.
          trackAddedToCart(item, get().items, get().checkoutUrl);
          // Lets the Body Adhesive popup react to strapless/backless adds.
          if (!opts?.quiet) announceBagAdd(item.product.node.handle);
          // v224: the offer's minutes start with the bag's first item that
          // counts (lib/freeDelivery) - once, ever, for this bag.
          if (get().offerStartedAt == null && offerStart < OFFER_ENDS && deliveryCount([item]).counted > 0) {
            set({ offerStartedAt: offerStart });
          }
          // v224: the right free-delivery code on the cart before the caller
          // toasts. Buy now (quiet) doesn't wait here: checkout's link waits
          // for it alongside its own call (resolveCheckoutUrl).
          if (opts?.quiet) void get().syncDeliveryCode();
          else await upTo(4000, get().syncDeliveryCode());
        }
        return added;
      }),

      /* v248: a quantity change works on ALL of the variant's Shopify lines
         (setVariantUnits) and the bag is rebuilt from Shopify's answer. */
      updateQuantity: async (variantId, quantity) => {
        if (quantity <= 0) {
          await get().removeItem(variantId);
          return;
        }
        await change(async () => {
          const cartId = get().cartId;
          if (!cartId || !get().items.some((i) => i.variantId === variantId)) return false;
          set({ isLoading: true });
          try {
            const { ok } = await setVariantUnits(variantId, quantity);
            if (ok) void applyCreatorRefToCart(cartId); // v241
            return ok;
          } finally {
            set({ isLoading: false });
          }
        });
      },

      /* v248: Remove takes out every Shopify line of the variant. */
      removeItem: async (variantId) => {
        await change(async () => {
          const cartId = get().cartId;
          if (!cartId || !get().items.some((i) => i.variantId === variantId)) return;
          set({ isLoading: true });
          try {
            const { ok } = await setVariantUnits(variantId, 0);
            if (ok && get().cartId) void applyCreatorRefToCart(cartId); // v241
            return ok;
          } finally {
            set({ isLoading: false });
          }
        });
      },

      swapVariant: async (variantId, next) => {
        await change(async () => {
          const { items, cartId } = get();
          const item = items.find((i) => i.variantId === variantId);
          if (next.variantId === variantId) return;
          if (!item) return false;
          // Local-only cart (no Shopify id yet): just rewrite the line.
          if (!cartId || !item.lineId) {
            set({
              items: items.map((i) => (i.variantId === variantId ? { ...i, ...next } : i)),
            });
            return;
          }
          set({ isLoading: true });
          try {
            /* v248: the new variant goes in first (Shopify merges it with a
               line of it already there), and only once Shopify has taken it
               do the old variant's lines - all of them - come out. If it's
               refused (sold out, say), the old one stays. */
            const before = items.find((i) => i.variantId === next.variantId)?.quantity ?? 0;
            const add = await addCartLines(cartId, [
              { variantId: next.variantId, quantity: item.quantity, attributes: item.attributes },
            ]);
            if (!add.ok) {
              if (add.cartNotFound) {
                get().clearCart();
                return;
              }
              throw new Error(add.message ?? "Couldn't update that item.");
            }
            await get().applySnapshot(add.snap, { products: [item.product] });
            const after = add.snap.lines.filter((l) => l.variantId === next.variantId).reduce((s, l) => s + l.quantity, 0);
            if (after < before + item.quantity) throw new Error("Couldn't update that item.");
            return (await setVariantUnits(variantId, 0)).ok;
          } finally {
            set({ isLoading: false });
          }
        });
      },

      applyDiscountCode: (code) => codesInOrder(async () => {
        const { cartId, discountCodes, deliveryCode } = get();
        const clean = code.trim().toUpperCase();
        if (!cartId || !clean) throw new Error("Add something to your bag first.");
        // v273: the site puts its own on by itself, when the bag earns it.
        if (isSiteDeliveryCode(clean)) throw new Error(CODE_NOT_VALID);
        const next = [...new Set([...discountCodes, clean])];
        // v224: the site's free-delivery code rides along (lib/shopify).
        // v273: the new code can push an older one off. The bag takes over what
        // Shopify has now, and only then says so if it isn't the one just typed.
        const res = await setShopifyDiscountCodes(cartId, next, deliveryCode ? [deliveryCode] : [], true);
        set({ discountCodes: res.applied, ...deliveryAfter(res, deliveryCode) });
        if (!res.applied.some((c) => c.toUpperCase() === clean)) throw new Error(CODE_NOT_VALID);
      }),

      removeDiscountCode: (code) => codesInOrder(async () => {
        const { cartId, discountCodes, deliveryCode } = get();
        if (!cartId) return;
        const res = await setShopifyDiscountCodes(
          cartId,
          discountCodes.filter((c) => c !== code),
          deliveryCode ? [deliveryCode] : [],
          true,
        );
        set({ discountCodes: res.applied, ...deliveryAfter(res, deliveryCode) });
      }),

      // v224: offerStartedAt stays - emptying the bag never restarts the offer
      // (v226: nor gets it a new code).
      clearCart: () =>
        set({
          items: [],
          cartId: null,
          checkoutUrl: null,
          discountCodes: [],
          perksDismissed: [],
          deliveryCode: null,
          deliveryCodeApplies: false,
        }),
      /* The shopper changed country: move the existing Shopify cart to that
         market so checkout opens in the right currency. */
      syncCountry: async (countryCode: string) => {
        const { cartId } = get();
        if (!cartId) return;
        const url = await updateShopifyCartCountry(cartId, countryCode);
        if (url && get().cartId === cartId) set({ checkoutUrl: url }); // v266: not on a bag emptied since
        await get().refreshTotals();
      },
      refreshTotals: async () => {
        const { cartId } = get();
        if (!cartId) {
          if (get().totals) set({ totals: null });
          return;
        }
        try {
          const t = await fetchCartTotals(cartId);
          // v266: nor for a cart the bag has left (its link would come back too).
          if (!t || get().cartId !== cartId) return;
          // v248: Shopify's cart holds a different bag (a split line, another
          // tab, Shopify's own /cart page): rebuild the bag from it.
          if (t.lineKey !== cartLineKey(get().items)) {
            void get().reloadFromShopify();
            return;
          }
          // Line prices come back in the market's currency: keep the bag's
          // lines on the same numbers checkout will use. Only write when
          // something changed, so this can't loop.
          // Merge into the lines as they are NOW: a line added during the
          // fetch (a perk) must not be dropped by an older copy (v184).
          let changed = false;
          const next = get().items.map((i) => {
            const p = t.linePrices[i.variantId];
            if (p && (p.amount !== i.price.amount || p.currencyCode !== i.price.currencyCode)) {
              changed = true;
              return { ...i, price: p };
            }
            return i;
          });
          set(changed ? { totals: t, items: next, ...(t.checkoutUrl ? { checkoutUrl: t.checkoutUrl } : {}) } : { totals: t, ...(t.checkoutUrl ? { checkoutUrl: t.checkoutUrl } : {}) });
        } catch (e) {
          console.warn("Cart totals unavailable:", e);
        }
      },
      getCheckoutUrl: () => get().checkoutUrl,

      /*
       * The persisted checkoutUrl is written once, when the cart is created, and
       * then survives in localStorage indefinitely. Shopify carts expire (and are
       * consumed once an order completes), after which that URL answers 404 —
       * which is what a shopper sees if they come back to an old bag and press
       * checkout. So resolve the URL at click time instead of trusting the stored
       * one: ask Shopify for the cart's current URL, and if the cart is gone,
       * rebuild it from the lines still in the bag.
       */
      resolveCheckoutUrl: async () => {
        const { checkoutUrl, cartId: cartNow } = get();
        const atTap = tapped && (!cartNow || cartNow === tapped.cartId) ? tapped : bagNow();
        tapped = null;
        const { cartId, discountCodes, perksDismissed } = atTap;
        // v224: the bag's free-delivery code is put right (a Shopify call only
        // if it changes) alongside the link's own call, so the tap waits no
        // longer.
        const delivery = upTo(1500, get().syncDeliveryCode());

        // v220: this tap's link carries the cookie choice (lib/shopify,
        // visitorConsent). The stored copy doesn't: it can outlive a change
        // of mind, and Klaviyo's bag emails use it.
        // v272: answered while Shopify was being asked (on phones the question is
        // right under Buy now): asked once more, so that a yes is on the link.
        const linkFor = async (id: string): Promise<string | null> => {
          const accepted = hasMarketingConsent();
          const data = await storefrontApiRequest(CART_QUERY, { id }, { visitorConsent: true });
          const cart = data?.data?.cart;
          if (!cart?.checkoutUrl || !(cart.totalQuantity > 0)) return null;
          const fresh = formatCheckoutUrl(cart.checkoutUrl);
          set({ checkoutUrl: withoutVisitorConsent(fresh) });
          return hasMarketingConsent() === accepted ? fresh : linkFor(id);
        };

        if (cartId) {
          try {
            // v241: this visit's creator referral on the cart before checkout opens.
            // v267: 10 seconds without an answer, and the link the bag has must do.
            const [fresh] = await Promise.race([
              Promise.all([linkFor(cartId), delivery, applyCreatorRefToCart(cartId)]),
              noAnswer(10_000),
            ]);
            if (fresh) return fresh;
          } catch (e) {
            // Network failure is not proof the cart is dead — fall back to the
            // stored URL rather than rebuilding and orphaning a good cart.
            console.error("Checkout URL refresh failed:", e);
            return checkoutUrl;
          }
        }

        // v266: a change of hers may just have emptied that cart: its answer first,
        // then the bag as it is now, so what she took out doesn't come back (unless
        // Shopify's answer to that got lost).
        const answered = await answersIn();
        const now = get();
        // v267: the cart is gone and only a reading that began meanwhile emptied the bag:
        // her pieces as they were. Not after a change of hers, nor where a reading was
        // already under way (she may just have ordered in another tab).
        const lost =
          !!cartId && readGone === cartId && !atTap.isSyncing && answered && !now.cartId &&
          answeredChanges === atTap.answered;
        if (now.cartId !== cartId && !lost) return now.cartId ? now.resolveCheckoutUrl() : null;
        const items = lost ? atTap.items : now.items;
        if (!items.length) return null;

        // v248: the new cart's lines, as Shopify made them, become the bag.
        const rebuilt = await createCartWithSnapshot(
          items.map((i) => ({ variantId: i.variantId, quantity: i.quantity, attributes: i.attributes })),
        );
        if (!rebuilt.ok) return checkoutUrl;
        set({
          deliveryCode: null,
          deliveryCodeApplies: false,
          ...(lost ? { discountCodes, perksDismissed } : {}),
        });
        await get().applySnapshot(rebuilt.snap, { adopt: true });
        // v224: a new cart has no codes - its free-delivery code first.
        await delivery;
        await upTo(4000, get().syncDeliveryCode());
        // v220: the rebuilt cart's link with the choice too.
        return (await linkFor(rebuilt.snap.cartId).catch(() => null)) ?? rebuilt.snap.checkoutUrl;
      },

      /* v248: a visit, the bag opening, a tab shown again: the bag is rebuilt
         from Shopify's cart (reloadNow), which also mends a bag that drifted
         before v248. v225: only while it is still the bag's cart - another
         tab may have moved the bag to a new one meanwhile. */
      syncCart: async () => {
        if (!get().cartId) return;
        set({ isSyncing: true });
        try {
          await inOrder(reloadNow);
        } catch (e) {
          console.error("Sync failed:", e);
        } finally {
          set({ isSyncing: false });
        }
      },

      reloadFromShopify: () => inOrder(reloadNow).catch(() => false),

      applySnapshot: async (snap, opts) => {
        // An answer for a cart the bag has since left is ignored, unless it's
        // the bag's new cart.
        if (!opts?.adopt && get().cartId && get().cartId !== snap.cartId) return;
        if (snap.totalQuantity <= 0 || snap.lines.every((l) => l.quantity <= 0)) {
          get().clearCart();
          return;
        }
        const items = await itemsOf(snap, get().items, opts?.products);
        const now = get();
        if (!opts?.adopt && now.cartId && now.cartId !== snap.cartId) return;
        const patch: Partial<CartStore> = {};
        if (now.cartId !== snap.cartId) patch.cartId = snap.cartId;
        const url = snap.checkoutUrl ? withoutVisitorConsent(snap.checkoutUrl) : null;
        if (url && url !== now.checkoutUrl) patch.checkoutUrl = url;
        if (itemsKey(items) !== itemsKey(now.items)) patch.items = items;
        // Shopify's totals for exactly these lines, in the same write.
        if (snap.totals && JSON.stringify(snap.totals) !== JSON.stringify(now.totals)) patch.totals = snap.totals;
        if (Object.keys(patch).length) set(patch);
      },
    })),
    {
      name: BAG_KEY,
      storage: createJSONStorage(() => trackSaves(browserStorage())),
      // Keep SSR and the first client render identical; persisted cart contents
      // are restored manually after mount from the root component.
      skipHydration: true,
      partialize: (state) => ({
        discountCodes: state.discountCodes,
        items: state.items,
        cartId: state.cartId,
        checkoutUrl: state.checkoutUrl,
        perksDismissed: state.perksDismissed,
        offerStartedAt: state.offerStartedAt,
        offerCode: state.offerCode,
        deliveryCode: state.deliveryCode,
        deliveryCodeApplies: state.deliveryCodeApplies,
      }),
    },
  ),
);

/** v224: the delivery-code state after a shopper's code change (lib/shopify). */
function deliveryAfter(res: { kept: Array<{ code: string; applicable: boolean }> }, code: string | null) {
  if (!code) return {};
  const applies = res.kept.some((k) => k.code.toUpperCase() === code.toUpperCase() && k.applicable);
  return { deliveryCode: applies ? code : null, deliveryCodeApplies: applies };
}

/* After any change to the bag's lines or codes, ask Shopify for its totals.
   Debounced so a run of quantity taps costs one request. */
let totalsTimer: ReturnType<typeof setTimeout> | undefined;
useCartStore.subscribe((state, prev) => {
  if (state.items === prev.items && state.cartId === prev.cartId && state.discountCodes === prev.discountCodes) return;
  if (typeof window === "undefined") return;
  clearTimeout(totalsTimer);
  totalsTimer = setTimeout(() => void useCartStore.getState().refreshTotals(), 300);
});

/* v224: keep the free-delivery code right as the bag changes (lines, codes,
   Shopify's totals, the shipping country - which re-prices the totals), and
   take the offer's code off the moment its minutes end. A tab that slept
   through the end catches up when it is shown again. */
let deliveryTimer: ReturnType<typeof setTimeout> | undefined;
let offerEndTimer: ReturnType<typeof setTimeout> | undefined;
/** v273: not in the middle of a change of hers. While Edit swaps a piece, old and new are
 *  both in the cart, and a code that fits only one piece would come off. After 10 s
 *  without an end to it, it goes ahead all the same. */
function syncDeliverySoon(waited = 0): void {
  clearTimeout(deliveryTimer);
  deliveryTimer = setTimeout(() => {
    const bag = useCartStore.getState();
    if (bag.isLoading && waited < 10_000) syncDeliverySoon(waited + 400);
    else void bag.syncDeliveryCode();
  }, 400);
}
useCartStore.subscribe((state, prev) => {
  if (typeof window === "undefined") return;
  if (state.offerStartedAt !== prev.offerStartedAt) {
    clearTimeout(offerEndTimer);
    const ms = offerEndsAt(state.offerStartedAt) - Date.now();
    if (ms > 0 && ms < 2 ** 31) {
      offerEndTimer = setTimeout(() => void useCartStore.getState().syncDeliveryCode(), ms + 250);
    }
  }
  if (
    state.items === prev.items &&
    state.cartId === prev.cartId &&
    state.totals === prev.totals &&
    state.discountCodes === prev.discountCodes &&
    state.offerStartedAt === prev.offerStartedAt
  )
    return;
  syncDeliverySoon();
});
/* v225: a tab on screen takes another tab's save at once, one in the
   background when it is shown again (its own reads and saves catch up
   anyway). Not before the root component's first restore, so the first render
   still matches the server's. */
const catchUpOnScreen = () => {
  if (document.visibilityState === "visible" && useCartStore.persist?.hasHydrated()) catchUp();
};
if (typeof document !== "undefined") {
  window.addEventListener("storage", (e) => {
    if (e.key === BAG_KEY || e.key === null) catchUpOnScreen();
  });
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState !== "visible") return;
    catchUpOnScreen();
    void useCartStore.getState().syncDeliveryCode();
  });
}
