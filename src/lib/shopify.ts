import { isHiddenProduct, withoutHidden } from "@/lib/perks";
import { GALLERY_VIDEO_HANDLES } from "@/lib/galleryVideo";
import { creatorRef, creatorRefAttributes, creatorRefNeeded, markCreatorRefApplied } from "@/lib/creatorRef";
import { hasMarketingConsent } from "@/lib/consent";
import { isSiteDeliveryCode } from "@/lib/freeDelivery";
import { safeStorage } from "@/lib/safeStorage";
import { toast } from "sonner";

export const SHOPIFY_API_VERSION = "2025-07";
export const SHOPIFY_STORE_PERMANENT_DOMAIN = "bys-store-2961694-648466.myshopify.com";
/*
 * Storefront API token — the "Headless" sales channel (Sept 2026).
 *
 * Previously this was Lovable's channel token, which is why the store broke
 * silently when collections weren't published to Lovable. Moved to our own
 * Headless channel so the storefront no longer depends on a third party's
 * app being installed. This token also carries
 * unauthenticated_read_product_inventory, which the Lovable one did not, so
 * quantityAvailable (the bag's low-stock line) now resolves.
 *
 * Public by design — it only grants unauthenticated read access to published
 * products and cart operations. It is not a secret.
 */
export const SHOPIFY_STOREFRONT_TOKEN = "73c1265bea52698126322f319090937c";
export const SHOPIFY_STOREFRONT_URL = `https://${SHOPIFY_STORE_PERMANENT_DOMAIN}/api/${SHOPIFY_API_VERSION}/graphql.json`;

/** One item of a product's Shopify gallery. Only videos carry the other
    fields; photos come back as just their content type (lib/galleryVideo). */
export interface ShopifyMediaNode {
  mediaContentType: string;
  alt?: string | null;
  previewImage?: { url: string; width?: number | null; height?: number | null } | null;
  sources?: Array<{ url: string; mimeType: string; format: string; width?: number | null; height?: number | null }>;
}

export interface ShopifyProduct {
  node: {
    id: string;
    title: string;
    description: string;
    descriptionHtml?: string;
    handle: string;
    /** Shopify's product type, e.g. "Bra" — drives the bra-only hover flip. */
    productType?: string;
    priceRange: { minVariantPrice: { amount: string; currencyCode: string } };
    /** width/height are only fetched by the product-page query (they decide
        whether its gallery frames are square). */
    images: { edges: Array<{ node: { url: string; altText: string | null; width?: number | null; height?: number | null } }> };
    variants: {
      edges: Array<{
        node: {
          id: string;
          title: string;
          price: { amount: string; currencyCode: string };
          compareAtPrice?: { amount: string; currencyCode: string } | null;
          availableForSale: boolean;
          selectedOptions: Array<{ name: string; value: string }>;
          image?: { url: string; altText: string | null } | null;
        };
      }>;
    };
    options: Array<{ name: string; values: string[] }>;
    /** Product-page query only, and only for GALLERY_VIDEO_HANDLES (v200). */
    media?: { edges: Array<{ node: ShopifyMediaNode }> };
    /** Product-page query only (v256): the "Search engine listing" set in
        Shopify admin, null where it isn't. */
    seo?: ShopifySeo | null;
  };
}

/** v256 (SEO brief 5.9): a product's or collection's own title and
    description for search engines, from Shopify admin. */
export interface ShopifySeo {
  title: string | null;
  description: string | null;
}

/** Upscale/resize a Shopify CDN image via URL params. */
export function shopifyImg(url: string, width = 1600): string {
  if (!url) return url;
  try {
    const u = new URL(url);
    u.searchParams.set("width", String(width));
    return u.toString();
  } catch {
    return url;
  }
}

/*
 * Responsive srcset off the Shopify CDN.
 *
 * The CDN renders each width from the untouched master and caches it — the
 * uploaded file is never modified, replaced or re-encoded, and gallery order is
 * unaffected. This exists because several masters are 2.5–4 MB PNGs, and
 * shipping those whole to a 300px card wastes megabytes per tile. A browser
 * downscaling an oversized bitmap is also softer than the CDN's resample, so
 * serving the right width looks equal or better — never worse.
 *
 * Candidates run to 2x the painted size, so retina screens lose nothing.
 */
const SRCSET_WIDTHS = [240, 360, 480, 640, 800, 1000, 1200, 1600, 2000];

export function shopifySrcSet(url: string, maxWidth = 1600): string {
  if (!url) return "";
  return SRCSET_WIDTHS.filter((w) => w <= maxWidth)
    .map((w) => `${shopifyImg(url, w)} ${w}w`)
    .join(", ");
}

/*
 * Market context. Shopify prices each market itself (its own FX rate, its own
 * rounding, any per-market adjustment); a US shopper is charged those prices
 * at checkout whatever the site showed. Until 27 Sept 2026 the site fetched
 * GBP and converted locally, so page and checkout disagreed abroad. Now every
 * query carries @inContext(country) for the shopper's stored country and
 * Shopify returns that market's prices in its currency. On the server (no
 * preference) the default GB market is used; the client refetches for
 * anyone else (see the root route). v265: safeStorage, so that Ship to counts
 * here also in a browser that saves nothing.
 */
const COUNTRY_CODE = /^[A-Z]{2}$/;
export function storefrontCountry(): string {
  try {
    if (typeof window === "undefined") return "GB";
    const raw = safeStorage.getItem("auvella-preferences");
    const code = raw ? JSON.parse(raw)?.state?.shippingCountry?.code : undefined;
    return typeof code === "string" && COUNTRY_CODE.test(code) ? code : "GB";
  } catch {
    return "GB";
  }
}

function withMarketContext(query: string, extra = ""): string {
  const country = storefrontCountry();
  // Named query with optional variables: `query Name($a: T) {` -> add the directive.
  return query.replace(/^(\s*query\s+\w+(?:\s*\([^)]*\))?)(\s*\{)/, `$1 @inContext(country: ${country}${extra})$2`);
}

/*
 * v220: the cookie choice, for the checkout link (Storefront API
 * visitorConsent). Shopify writes it into the cart's checkoutUrl (_cs) and
 * checkout applies it - even over a choice it kept from an earlier visit in
 * its own cookies on www, which lib/shopifyConsent's cookie can't change.
 * Accept is marketing only, what the banner asks about; Decline is all three
 * false. v272 (owner, 26 Dec 2026): no answer yet counts as not accepted, so it
 * goes as a Decline. It used to add nothing: checkout then went by an Accept from
 * an earlier visit, or by the rules of the visitor's country. The site asks for
 * API 2025-07, which Shopify now answers as 2026-01 (X-Shopify-API-Version),
 * where visitorConsent exists.
 */
function visitorConsentContext(): string {
  return `, visitorConsent: {marketing: ${hasMarketingConsent()}, analytics: false, preferences: false}`;
}

/** v220: a checkout link without the choice it carried (_cs), for keeping. */
export function withoutVisitorConsent(checkoutUrl: string): string {
  try {
    const url = new URL(checkoutUrl);
    url.searchParams.delete("_cs");
    return url.toString();
  } catch {
    return checkoutUrl;
  }
}

/*
 * v272: the choice on a link that carries none: the bag's own copy, which opens when
 * Shopify doesn't answer in time. Written as Shopify writes Accept and Decline, the same
 * for every cart and country; its checkout goes by ours as by its own (26 Dec 2026, told
 * by its _shopify_marketing cookie). Without a yes, its numbers for the visit (_s, _y)
 * come off too, as on its own link after a Decline.
 */
export function withVisitorConsent(checkoutUrl: string): string {
  try {
    const url = new URL(checkoutUrl);
    if (url.searchParams.has("_cs")) return checkoutUrl;
    const accepted = hasMarketingConsent();
    url.searchParams.set("_cs", accepted ? "3aMp.S" : "3amp.S");
    if (!accepted) for (const name of ["_s", "_y"]) url.searchParams.delete(name);
    return url.toString();
  } catch {
    return checkoutUrl;
  }
}

/*
 * v267 (owner, 23 Dec 2026): changes to a cart go to Shopify one at a time. Of two
 * within some hundredths of a second it can say yes to both and lose one: with
 * three bodysuits and Buy now, the free-delivery code and the free wash bag went
 * out together, and about 1 in 10 of those carts lost the free delivery, 1 in 30
 * the wash bag (measured 24 Dec 2026). A change without an answer holds the next
 * one up for 2.5 seconds at most.
 */
const TURN_MS = 2500;
let lastCartChange: Promise<unknown> = Promise.resolve();
function inTurn<T>(ask: () => Promise<T>): Promise<T> {
  const run = lastCartChange.then(ask);
  const over = () => undefined;
  lastCartChange = lastCartChange.then(() =>
    Promise.race([run.then(over, over), new Promise((late) => setTimeout(late, TURN_MS))]),
  );
  return run;
}

/** v267: how long Shopify's last answer took to get here. */
let lastAnswerMs = 0;
export const shopifyAnswerMs = () => lastAnswerMs;

export async function storefrontApiRequest(
  query: string,
  variables: any = {},
  /** now: a change to a cart that doesn't wait for its turn (v267). */
  options: { visitorConsent?: boolean; now?: boolean } = {},
) {
  const ask = () => askShopify(query, variables, options);
  // Only in the browser: on the server the visits would wait for each other.
  const change = !!variables.cartId && /^\s*mutation\b/.test(query);
  return change && !options.now && typeof window !== "undefined" ? inTurn(ask) : ask();
}

async function askShopify(query: string, variables: unknown, options: { visitorConsent?: boolean }) {
  const asked = Date.now();
  const response = await fetch(SHOPIFY_STOREFRONT_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Shopify-Storefront-Access-Token": SHOPIFY_STOREFRONT_TOKEN,
    },
    body: JSON.stringify({
      query: withMarketContext(query, options.visitorConsent ? visitorConsentContext() : ""),
      variables,
    }),
  });

  if (response.status === 402) {
    toast.error("Shopify: Payment required", {
      description: "Your Shopify store needs an active billing plan. Visit admin.shopify.com to upgrade.",
    });
    return;
  }

  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const data = await response.json();
  lastAnswerMs = Date.now() - asked;
  if (data.errors) throw new Error(data.errors.map((e: any) => e.message).join(", "));
  return data;
}

const PRODUCTS_QUERY = `
  query GetProducts($first: Int!, $query: String) {
    products(first: $first, query: $query) {
      edges {
        node {
          id title description handle productType
          priceRange { minVariantPrice { amount currencyCode } }
          images(first: 40) { edges { node { url altText } } }
          variants(first: 100) {
            edges {
              node {
                id title
                price { amount currencyCode }
                compareAtPrice { amount currencyCode }
                availableForSale
                selectedOptions { name value }
                image { url altText }
              }
            }
          }
          options { name values }

        }
      }
    }
  }
`;

export async function fetchProducts(first = 12, query?: string): Promise<ShopifyProduct[]> {
  const data = await storefrontApiRequest(PRODUCTS_QUERY, { first, query });
  return withoutHidden(data?.data?.products?.edges ?? []);
}

/* $withVideo (v200): the gallery's video, for the products in
   GALLERY_VIDEO_HANDLES only. Photos answer with just their content type, so
   the extra list stays a few KB. */
const PRODUCT_BY_HANDLE_QUERY = `
  query GetProduct($handle: String!, $withVideo: Boolean = false) {
    product(handle: $handle) {
      id title description descriptionHtml handle productType
      seo { title description }
      priceRange { minVariantPrice { amount currencyCode } }
      images(first: 120) { edges { node { url altText width height } } }
      media(first: 250) @include(if: $withVideo) {
        edges {
          node {
            mediaContentType
            ... on Video {
              alt
              previewImage { url width height }
              sources { url mimeType format width height }
            }
          }
        }
      }
      variants(first: 250) {
        edges {
          node {
            id title
            price { amount currencyCode }
            compareAtPrice { amount currencyCode }
            availableForSale
            selectedOptions { name value }
            image { url altText }
          }
        }
      }
      options { name values }
    }
  }
`;

/** null for an unknown handle - and for the hidden perk products (lib/perks),
 *  which only ever reach a bag through PerkSync. */
export async function fetchProductByHandle(handle: string): Promise<ShopifyProduct | null> {
  const data = await storefrontApiRequest(PRODUCT_BY_HANDLE_QUERY, {
    handle,
    withVideo: GALLERY_VIDEO_HANDLES.has(handle),
  });
  const node = data?.data?.product;
  return node && !isHiddenProduct(node) ? { node } : null;
}

// ---------- Collections ----------
export interface ShopifyCollection {
  id: string;
  title: string;
  description: string;
  handle: string;
  image: { url: string; altText: string | null } | null;
  products: ShopifyProduct[];
  /** v256: the collection's "Search engine listing" from Shopify admin. */
  seo?: ShopifySeo | null;
}

const COLLECTION_BY_HANDLE_QUERY = `
  query GetCollection($handle: String!, $first: Int!) {
    collection(handle: $handle) {
      id title description handle
      seo { title description }
      image { url altText }
      products(first: $first) {
        edges {
          node {
            id title description handle productType
            priceRange { minVariantPrice { amount currencyCode } }
            images(first: 40) { edges { node { url altText } } }
            variants(first: 100) {
              edges {
                node {
                  id title
                  price { amount currencyCode }
                  compareAtPrice { amount currencyCode }
                  availableForSale
                  selectedOptions { name value }
                  image { url altText }
                }
              }
            }
            options { name values }
          }
        }
      }
    }
  }
`;

/**
 * Fetch a Shopify collection by handle. Returns null if the store has no
 * collection with that handle — callers can then fall back to fetchProducts().
 */
export async function fetchCollectionByHandle(
  handle: string,
  first = 48,
): Promise<ShopifyCollection | null> {
  const data = await storefrontApiRequest(COLLECTION_BY_HANDLE_QUERY, { handle, first });
  const c = data?.data?.collection;
  if (!c) return null;
  return {
    id: c.id,
    title: c.title,
    description: c.description ?? "",
    handle: c.handle,
    image: c.image ?? null,
    products: withoutHidden(c.products?.edges ?? []),
    seo: c.seo ?? null,
  };
}

// ---------- Product recommendations (Complete the Look) ----------
const PRODUCT_RECOMMENDATIONS_QUERY = `
  query GetRecommendations($productId: ID!) {
    productRecommendations(productId: $productId) {
      id title description handle productType
      priceRange { minVariantPrice { amount currencyCode } }
      images(first: 40) { edges { node { url altText } } }
      variants(first: 100) {
        edges {
          node {
            id title
            price { amount currencyCode }
            compareAtPrice { amount currencyCode }
            availableForSale
            selectedOptions { name value }
            image { url altText }
          }
        }
      }
      options { name values }
    }
  }
`;

/** Shopify's native "customers also bought" recommendations for a product id. */
export async function fetchProductRecommendations(productId: string): Promise<ShopifyProduct[]> {
  try {
    const data = await storefrontApiRequest(PRODUCT_RECOMMENDATIONS_QUERY, { productId });
    const recs = data?.data?.productRecommendations ?? [];
    return withoutHidden(recs.map((node: any) => ({ node })) as ShopifyProduct[]);
  } catch {
    return [];
  }
}

// ---------- Cart mutations ----------
export const CART_QUERY = `query cart($id: ID!) { cart(id: $id) { id totalQuantity checkoutUrl } }`;

/*
 * Shopify's own arithmetic for the bag: market prices per line, every
 * automatic or code discount it will apply, and the total it will charge
 * for the goods (delivery is priced at checkout only).
 * The drawer shows these instead of mirroring the rules by hand, so the bag
 * and checkout agree to the penny in every market.
 */
export type CartTotals = {
  currency: string;
  total: number;
  discounts: Array<{ label: string; amount: number }>;
  linePrices: Record<string, { amount: string; currencyCode: string }>;
  /** Each line's "was" price in the cart's market (null: none there). The
   *  bag's product snapshot is priced in the market it was added in. */
  lineCompareAt?: Record<string, { amount: string; currencyCode: string } | null>;
  checkoutUrl: string | null;
  /** The bag these totals were priced for (cartLineKey) and the codes on
   *  it, upper-cased and sorted: totals for any other bag are stale. */
  lineKey: string;
  codes: string[];
};

/** Units per variant as one stable string: what a bag holds, whatever its
 *  line order or how Shopify splits a variant across lines. */
export function cartLineKey(lines: Array<{ variantId: string; quantity: number }>): string {
  const units = new Map<string, number>();
  for (const l of lines) units.set(l.variantId, (units.get(l.variantId) ?? 0) + l.quantity);
  return [...units.entries()]
    .filter(([, n]) => n > 0)
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([id, n]) => `${id}:${n}`)
    .join("|");
}

const CART_TOTALS_QUERY = `
  query cartTotals($id: ID!) {
    cart(id: $id) {
      checkoutUrl
      cost { totalAmount { amount currencyCode } }
      discountCodes { code applicable }
      discountAllocations {
        targetType
        discountedAmount { amount }
        ... on CartAutomaticDiscountAllocation { title }
        ... on CartCodeDiscountAllocation { code }
      }
      lines(first: 100) {
        edges { node {
          quantity
          cost { totalAmount { amount } }
          merchandise { ... on ProductVariant { id price { amount currencyCode } compareAtPrice { amount currencyCode } } }
          discountAllocations {
            targetType
            discountedAmount { amount }
            ... on CartAutomaticDiscountAllocation { title }
            ... on CartCodeDiscountAllocation { code }
          }
        } }
      }
    }
  }
`;

export async function fetchCartTotals(cartId: string): Promise<CartTotals | null> {
  const data = await storefrontApiRequest(CART_TOTALS_QUERY, { id: cartId });
  return totalsOfCart(data?.data?.cart);
}

/** Shopify's totals for a cart object that has CART_TOTALS_QUERY's fields
 *  (v248: CART_SNAPSHOT_FIELDS has them too). */
function totalsOfCart(cart: any): CartTotals | null {
  if (!cart?.cost?.totalAmount) return null;
  /* v224: the goods only. A cart that has been to checkout carries the
     delivery picked there - in cost.totalAmount, and as a shipping allocation
     of a free-delivery code - so the total is the lines after their discounts,
     less the cart-wide discounts on goods (an order code shows only there). */
  const onGoods = (a: any) => a.targetType !== "SHIPPING_LINE";
  const amount = (a: any) => parseFloat(a.discountedAmount?.amount ?? "0");
  const byLabel = new Map<string, number>();
  const add = (a: any) => {
    const label = a.title ?? a.code ?? "Discount";
    byLabel.set(label, (byLabel.get(label) ?? 0) + amount(a));
  };
  const cartOff = (cart.discountAllocations ?? []).filter(onGoods);
  cartOff.forEach(add);
  let goods = -cartOff.reduce((s: number, a: any) => s + amount(a), 0);
  const linePrices: CartTotals["linePrices"] = {};
  const lineCompareAt: NonNullable<CartTotals["lineCompareAt"]> = {};
  const lineUnits: Array<{ variantId: string; quantity: number }> = [];
  for (const e of cart.lines?.edges ?? []) {
    const n = e.node;
    if (n.merchandise?.id && n.merchandise.price) linePrices[n.merchandise.id] = n.merchandise.price;
    if (n.merchandise?.id) lineCompareAt[n.merchandise.id] = n.merchandise.compareAtPrice ?? null;
    if (n.merchandise?.id) lineUnits.push({ variantId: n.merchandise.id, quantity: n.quantity ?? 0 });
    goods += parseFloat(n.cost?.totalAmount?.amount ?? "0");
    (n.discountAllocations ?? []).filter(onGoods).forEach(add);
  }
  return {
    currency: cart.cost.totalAmount.currencyCode,
    total: Math.round(goods * 100) / 100,
    discounts: [...byLabel.entries()].filter(([, v]) => v > 0).map(([label, amount]) => ({ label, amount: Math.round(amount * 100) / 100 })),
    linePrices,
    lineCompareAt,
    checkoutUrl: cart.checkoutUrl ? formatCheckoutUrl(cart.checkoutUrl) : null,
    lineKey: cartLineKey(lineUnits),
    // Every code on the cart, applicable or not: the total already reflects
    // which ones apply, so totals stay usable for a code that stopped applying.
    // v224: but not the site's free-delivery codes - delivery isn't in a
    // cart's total, and they aren't the shopper's codes the bag compares with.
    codes: (cart.discountCodes ?? [])
      .map((c: { code: string }) => c.code.toUpperCase())
      .filter((c: string) => !isSiteDeliveryCode(c))
      .sort(),
  };
}

const CART_CREATE_MUTATION = `
  mutation cartCreate($input: CartInput!) {
    cartCreate(input: $input) {
      cart {
        id checkoutUrl
        lines(first: 100) { edges { node { id merchandise { ... on ProductVariant { id } } } } }
      }
      userErrors { field message }
    }
  }
`;

/*
 * The shopper's country goes on the cart as buyerIdentity. Without it Shopify
 * files every cart in the store's default market, so a UK shopper whose bag
 * says pounds lands in a US-market checkout priced in dollars (QA, 27 Sept
 * 2026). The country comes from the same preference the bag uses.
 */
function buyerIdentity() {
  // Always send a country. With none, Shopify files the cart under the store's
  // primary market, which is flagged as the US in the Markets data (and not
  // switchable in the current admin) - so a shopper who adds to bag before
  // their country is detected would land in a USD checkout. Default to GB,
  // exactly as storefrontCountry() does for product prices.
  return { countryCode: storefrontCountry() };
}

const CART_BUYER_IDENTITY_UPDATE_MUTATION = `
  mutation cartBuyerIdentityUpdate($cartId: ID!, $buyerIdentity: CartBuyerIdentityInput!) {
    cartBuyerIdentityUpdate(cartId: $cartId, buyerIdentity: $buyerIdentity) {
      cart { id checkoutUrl }
      userErrors { field message }
    }
  }
`;

/** Re-file an existing cart under a new country (the shopper changed it). */
export async function updateShopifyCartCountry(cartId: string, countryCode: string) {
  const data = await storefrontApiRequest(CART_BUYER_IDENTITY_UPDATE_MUTATION, {
    cartId,
    buyerIdentity: { countryCode },
  });
  const errs = data?.data?.cartBuyerIdentityUpdate?.userErrors ?? [];
  if (errs.length) {
    console.error("Cart country update failed:", errs);
    return null;
  }
  const cart = data?.data?.cartBuyerIdentityUpdate?.cart;
  return cart?.checkoutUrl ? formatCheckoutUrl(cart.checkoutUrl) : null;
}

const CART_LINES_ADD_MUTATION = `
  mutation cartLinesAdd($cartId: ID!, $lines: [CartLineInput!]!) {
    cartLinesAdd(cartId: $cartId, lines: $lines) {
      cart { id lines(first: 100) { edges { node { id merchandise { ... on ProductVariant { id } } } } } }
      userErrors { field message }
    }
  }
`;

const CART_LINES_UPDATE_MUTATION = `
  mutation cartLinesUpdate($cartId: ID!, $lines: [CartLineUpdateInput!]!) {
    cartLinesUpdate(cartId: $cartId, lines: $lines) {
      cart { id }
      userErrors { field message }
    }
  }
`;

const CART_LINES_REMOVE_MUTATION = `
  mutation cartLinesRemove($cartId: ID!, $lineIds: [ID!]!) {
    cartLinesRemove(cartId: $cartId, lineIds: $lineIds) {
      cart { id }
      userErrors { field message }
    }
  }
`;

export function formatCheckoutUrl(checkoutUrl: string): string {
  try {
    const url = new URL(checkoutUrl);
    url.searchParams.set("channel", "online_store");
    return url.toString();
  } catch {
    return checkoutUrl;
  }
}

/*
 * A dead or expired cart - but not one missing line. Shopify answers a stale
 * line id with "The merchandise line with id ... does not exist", and reading
 * that as a dead cart emptied the whole bag (v184 review: a second tab, or
 * PerkSync, removing a line the other had already removed). v267: nor one missing
 * piece, "The merchandise with id ... does not exist" (taken off sale since).
 */
function isCartNotFoundError(userErrors: Array<{ field: string[] | null; message: string }>): boolean {
  return userErrors.some((e) => {
    const m = e.message.toLowerCase();
    if (/\b(line|merchandise)\b/.test(m)) return false;
    return m.includes("cart not found") || m.includes("does not exist");
  });
}

/** The line is already gone from the cart (removed elsewhere). */
function isLineGoneError(userErrors: Array<{ field: string[] | null; message: string }>): boolean {
  return userErrors.some((e) => /\bline\b/i.test(e.message) && /does not exist/i.test(e.message));
}

/** Optional cart line attributes (e.g. the multi-buy tier); omitted when there are none. */
export type CartLineAttributes = Array<{ key: string; value: string }>;

function lineInput(item: { variantId: string; quantity: number; attributes?: CartLineAttributes }) {
  return {
    quantity: item.quantity,
    merchandiseId: item.variantId,
    ...(item.attributes?.length ? { attributes: item.attributes } : {}),
  };
}

/* v241: a new cart carries this visit's creator referral (lib/creatorRef) as
   the cart attribute creator_ref. The site sets no other cart attributes. */
function cartInput(lines: ReturnType<typeof lineInput>[]) {
  const attributes = creatorRefAttributes();
  return { lines, buyerIdentity: buyerIdentity(), ...(attributes ? { attributes } : {}) };
}

export async function createShopifyCart(item: {
  variantId: string;
  quantity: number;
  attributes?: CartLineAttributes;
}) {
  const ref = creatorRef();
  const data = await storefrontApiRequest(CART_CREATE_MUTATION, {
    input: cartInput([lineInput(item)]),
  });
  const errs = data?.data?.cartCreate?.userErrors ?? [];
  if (errs.length) {
    console.error("Cart creation failed:", errs);
    return null;
  }
  const cart = data?.data?.cartCreate?.cart;
  if (!cart?.checkoutUrl) return null;
  const lineId = cart.lines.edges[0]?.node?.id;
  if (!lineId) return null;
  markCreatorRefApplied(cart.id, ref);
  return { cartId: cart.id, checkoutUrl: formatCheckoutUrl(cart.checkoutUrl), lineId };
}

const CART_ATTRIBUTES_UPDATE_MUTATION = `
  mutation cartAttributesUpdate($cartId: ID!, $attributes: [AttributeInput!]!) {
    cartAttributesUpdate(cartId: $cartId, attributes: $attributes) {
      cart { id attributes { key value } }
      userErrors { field message }
    }
  }
`;

/**
 * v241: puts this visit's creator referral on an existing cart, once per name
 * per cart (lib/creatorRef). Shopify replaces a cart's attributes as a set;
 * the site sets no others, so creator_ref is the whole set. Never throws.
 */
export async function applyCreatorRefToCart(cartId: string | null | undefined): Promise<void> {
  if (!cartId || !creatorRefNeeded(cartId)) return;
  const ref = creatorRef();
  const attributes = creatorRefAttributes();
  if (!ref || !attributes) return;
  try {
    const data = await storefrontApiRequest(CART_ATTRIBUTES_UPDATE_MUTATION, { cartId, attributes });
    const errs = data?.data?.cartAttributesUpdate?.userErrors ?? [];
    if (errs.length || !data?.data?.cartAttributesUpdate?.cart) {
      console.error("Creator referral not saved on the cart:", errs);
      return;
    }
    markCreatorRefApplied(cartId, ref);
  } catch (e) {
    console.error("Creator referral not saved on the cart:", e);
  }
}

/**
 * v267: puts a mark for the shop on a cart, or takes it off (lib/perks WASH_BAG_MARK).
 * It shows on the order in Shopify admin. `held`: what the cart has now, as Shopify
 * replaces a cart's attributes as a set; a creator's name stays, from an earlier
 * visit too. Not in turn: a change that gets no answer is why there is a mark.
 */
export async function markCart(
  cartId: string,
  held: CartLineAttributes,
  mark: { key: string; value: string },
  on: boolean,
): Promise<boolean> {
  const ref = creatorRef();
  const own = [...(creatorRefAttributes() ?? []), ...(on ? [mark] : [])];
  const rest = held.filter((a) => a.key !== mark.key && !own.some((o) => o.key === a.key));
  try {
    const data = await storefrontApiRequest(
      CART_ATTRIBUTES_UPDATE_MUTATION,
      { cartId, attributes: [...rest, ...own] },
      { now: true },
    );
    const cart = data?.data?.cartAttributesUpdate?.cart;
    if (!cart || data.data.cartAttributesUpdate.userErrors?.length) return false;
    markCreatorRefApplied(cartId, ref);
    return !!cart.attributes?.some((a: { key: string }) => a.key === mark.key) === on;
  } catch (e) {
    console.error("Cart mark not saved:", e);
    return false;
  }
}

/*
 * Rebuild a whole cart in one mutation. Used when the stored cart has expired or
 * been completed: its checkout URL then 404s, and the shopper has to be given a
 * live cart built from the lines still in their bag.
 */
export async function recreateShopifyCart(
  lines: Array<{ variantId: string; quantity: number; attributes?: CartLineAttributes }>,
) {
  if (!lines.length) return null;
  const ref = creatorRef();
  const data = await storefrontApiRequest(CART_CREATE_MUTATION, {
    input: cartInput(lines.map(lineInput)),
  });
  const errs = data?.data?.cartCreate?.userErrors ?? [];
  if (errs.length) {
    console.error("Cart rebuild failed:", errs);
    return null;
  }
  const cart = data?.data?.cartCreate?.cart;
  if (!cart?.checkoutUrl) return null;
  markCreatorRefApplied(cart.id, ref);
  // Key line IDs by variant, not by position: Shopify merges lines that share a
  // merchandise ID, so the returned order need not match the order sent.
  const lineIdByVariant: Record<string, string> = {};
  for (const e of cart.lines?.edges ?? []) {
    const vid = e?.node?.merchandise?.id;
    if (vid && !lineIdByVariant[vid]) lineIdByVariant[vid] = e.node.id;
  }
  return { cartId: cart.id, checkoutUrl: formatCheckoutUrl(cart.checkoutUrl), lineIdByVariant };
}

export async function addLineToShopifyCart(
  cartId: string,
  item: { variantId: string; quantity: number; attributes?: CartLineAttributes },
) {
  const data = await storefrontApiRequest(CART_LINES_ADD_MUTATION, {
    cartId,
    lines: [lineInput(item)],
  });
  const errs = data?.data?.cartLinesAdd?.userErrors ?? [];
  if (isCartNotFoundError(errs)) return { success: false, cartNotFound: true } as const;
  if (errs.length) {
    console.error("Add line failed:", errs);
    return { success: false } as const;
  }
  const lines = data?.data?.cartLinesAdd?.cart?.lines?.edges ?? [];
  const newLine = lines.find((l: any) => l.node.merchandise.id === item.variantId);
  // No line for the variant means Shopify didn't add it (e.g. it sold out and
  // came back as a cart warning, not a userError) - don't report success.
  if (!newLine) return { success: false } as const;
  return { success: true, lineId: newLine.node.id as string } as const;
}

export async function updateShopifyCartLine(
  cartId: string,
  lineId: string,
  quantity: number,
  attributes?: CartLineAttributes,
) {
  const data = await storefrontApiRequest(CART_LINES_UPDATE_MUTATION, {
    cartId,
    lines: [{ id: lineId, quantity, ...(attributes?.length ? { attributes } : {}) }],
  });
  const errs = data?.data?.cartLinesUpdate?.userErrors ?? [];
  if (isCartNotFoundError(errs)) return { success: false, cartNotFound: true } as const;
  if (errs.length) return { success: false } as const;
  return { success: true } as const;
}

export async function removeLineFromShopifyCart(cartId: string, lineId: string) {
  const data = await storefrontApiRequest(CART_LINES_REMOVE_MUTATION, { cartId, lineIds: [lineId] });
  const errs = data?.data?.cartLinesRemove?.userErrors ?? [];
  if (isCartNotFoundError(errs)) return { success: false, cartNotFound: true } as const;
  // Already removed (another tab, or Shopify's own cart page): job done.
  if (isLineGoneError(errs)) return { success: true } as const;
  if (errs.length) return { success: false } as const;
  return { success: true } as const;
}

/* ---------- v248: Shopify's cart is the bag ----------
 *
 * Ads chat, 1 Dec 2026 (URGENT): the December "second bodysuit half price"
 * makes Shopify split one variant into separate cart lines (full price and
 * discounted, different line ids). The bag kept one line id per variant and
 * set it to its own count, so the other line kept its units: a Buy 2 plus one
 * more showed 3 in the bag and 4 at checkout. Now every cart change asks for
 * the whole cart back (CART_SNAPSHOT_FIELDS) and the bag is rebuilt from it
 * (stores/cartStore applySnapshot), one row per variant with all its lines.
 */
const ALLOCATION_FIELDS = `
  targetType
  discountedAmount { amount }
  ... on CartAutomaticDiscountAllocation { title }
  ... on CartCodeDiscountAllocation { code }
`;
const CART_SNAPSHOT_FIELDS = `
  id checkoutUrl totalQuantity
  cost { totalAmount { amount currencyCode } }
  discountCodes { code applicable }
  discountAllocations { ${ALLOCATION_FIELDS} }
  lines(first: 100) {
    edges { node {
      id quantity
      attributes { key value }
      cost { totalAmount { amount } }
      discountAllocations { ${ALLOCATION_FIELDS} }
      merchandise { ... on ProductVariant {
        id title
        price { amount currencyCode }
        compareAtPrice { amount currencyCode }
        selectedOptions { name value }
        image { url altText }
        product { id handle title productType }
      } }
    } }
  }
`;

/** One Shopify cart line, as the bag rebuilds from it. */
export type CartSnapshotLine = {
  id: string;
  quantity: number;
  attributes: CartLineAttributes;
  variantId: string;
  variantTitle: string;
  price: { amount: string; currencyCode: string };
  selectedOptions: Array<{ name: string; value: string }>;
  image: { url: string; altText: string | null } | null;
  product: { id: string; handle: string; title: string; productType: string };
};

/** The whole cart as Shopify holds it: its lines and its own totals. */
export type CartSnapshot = {
  cartId: string;
  checkoutUrl: string | null;
  totalQuantity: number;
  lines: CartSnapshotLine[];
  totals: CartTotals | null;
};

function snapshotOf(cart: any): CartSnapshot | null {
  if (!cart?.id) return null;
  const lines: CartSnapshotLine[] = [];
  for (const e of cart.lines?.edges ?? []) {
    const n = e?.node;
    const m = n?.merchandise;
    if (!n?.id || !m?.id || !m.product) continue;
    lines.push({
      id: n.id,
      quantity: n.quantity ?? 0,
      attributes: (n.attributes ?? []).filter((a: any) => a?.key).map((a: any) => ({ key: a.key, value: a.value ?? "" })),
      variantId: m.id,
      variantTitle: m.title ?? "",
      price: m.price,
      selectedOptions: m.selectedOptions ?? [],
      image: m.image ?? null,
      product: { id: m.product.id, handle: m.product.handle, title: m.product.title, productType: m.product.productType ?? "" },
    });
  }
  return {
    cartId: cart.id,
    checkoutUrl: cart.checkoutUrl ? formatCheckoutUrl(cart.checkoutUrl) : null,
    totalQuantity: cart.totalQuantity ?? lines.reduce((s, l) => s + l.quantity, 0),
    lines,
    totals: totalsOfCart(cart),
  };
}

const CART_SNAPSHOT_QUERY = `query cartSnapshot($id: ID!) { cart(id: $id) { ${CART_SNAPSHOT_FIELDS} } }`;

/** The cart as Shopify holds it now. null: Shopify couldn't be reached. */
export async function fetchCartSnapshot(
  cartId: string,
): Promise<{ gone: true } | { gone: false; snap: CartSnapshot } | null> {
  try {
    const data = await storefrontApiRequest(CART_SNAPSHOT_QUERY, { id: cartId });
    if (!data?.data) return null;
    const snap = snapshotOf(data.data.cart);
    return snap ? { gone: false, snap } : { gone: true };
  } catch {
    return null;
  }
}

/** What a cart change answered: the cart after it, or why not. */
export type CartChange =
  | { ok: true; snap: CartSnapshot }
  | { ok: false; cartNotFound?: boolean; lineGone?: boolean; message?: string };

function changeOf(payload: any): CartChange {
  const errs = payload?.userErrors ?? [];
  if (isCartNotFoundError(errs)) return { ok: false, cartNotFound: true };
  if (errs.length) return { ok: false, lineGone: isLineGoneError(errs), message: errs[0]?.message };
  const snap = snapshotOf(payload?.cart);
  return snap ? { ok: true, snap } : { ok: false };
}

const CART_CREATE_SNAPSHOT = `
  mutation cartCreateSnapshot($input: CartInput!) {
    cartCreate(input: $input) { cart { ${CART_SNAPSHOT_FIELDS} } userErrors { field message } }
  }
`;
const CART_ADD_SNAPSHOT = `
  mutation cartAddSnapshot($cartId: ID!, $lines: [CartLineInput!]!) {
    cartLinesAdd(cartId: $cartId, lines: $lines) { cart { ${CART_SNAPSHOT_FIELDS} } userErrors { field message } }
  }
`;
const CART_UPDATE_SNAPSHOT = `
  mutation cartUpdateSnapshot($cartId: ID!, $lines: [CartLineUpdateInput!]!) {
    cartLinesUpdate(cartId: $cartId, lines: $lines) { cart { ${CART_SNAPSHOT_FIELDS} } userErrors { field message } }
  }
`;
const CART_REMOVE_SNAPSHOT = `
  mutation cartRemoveSnapshot($cartId: ID!, $lineIds: [ID!]!) {
    cartLinesRemove(cartId: $cartId, lineIds: $lineIds) { cart { ${CART_SNAPSHOT_FIELDS} } userErrors { field message } }
  }
`;

/** A new cart with these lines (this visit's creator referral on it). */
export async function createCartWithSnapshot(
  lines: Array<{ variantId: string; quantity: number; attributes?: CartLineAttributes }>,
): Promise<CartChange> {
  const ref = creatorRef();
  const data = await storefrontApiRequest(CART_CREATE_SNAPSHOT, { input: cartInput(lines.map(lineInput)) });
  const res = changeOf(data?.data?.cartCreate);
  if (res.ok) markCreatorRefApplied(res.snap.cartId, ref);
  else console.error("Cart creation failed:", res.message);
  return res;
}

/** Adds units; Shopify puts them on a line of its choosing (it merges a
 *  variant with the same attributes and may split it for a discount). */
export async function addCartLines(
  cartId: string,
  lines: Array<{ variantId: string; quantity: number; attributes?: CartLineAttributes }>,
): Promise<CartChange> {
  const data = await storefrontApiRequest(CART_ADD_SNAPSHOT, { cartId, lines: lines.map(lineInput) });
  return changeOf(data?.data?.cartLinesAdd);
}

/** Sets lines' quantities in one go - 0 removes a line - so a variant split
 *  across lines changes as a whole, or not at all. */
export async function updateCartLines(
  cartId: string,
  lines: Array<{ id: string; quantity: number }>,
): Promise<CartChange> {
  const data = await storefrontApiRequest(CART_UPDATE_SNAPSHOT, { cartId, lines });
  return changeOf(data?.data?.cartLinesUpdate);
}

/** Removes lines (every line of a variant, for the bag's Remove). */
export async function removeCartLines(cartId: string, lineIds: string[]): Promise<CartChange> {
  const data = await storefrontApiRequest(CART_REMOVE_SNAPSHOT, { cartId, lineIds });
  return changeOf(data?.data?.cartLinesRemove);
}

const CART_LINES_QUERY = `
  query cartLines($id: ID!) {
    cart(id: $id) {
      id
      attributes { key value }
      discountCodes { code applicable }
      lines(first: 100) {
        nodes {
          id
          quantity
          cost { totalAmount { amount } }
          merchandise { ... on ProductVariant { id product { id handle productType } } }
        }
      }
    }
  }
`;

export type LiveCartLine = {
  id: string;
  quantity: number;
  variantId: string;
  product: { node: { id: string; handle: string; productType: string } };
  /** v267: what Shopify charges for the line. */
  cost: number;
};

/** v267: with the cart's attributes and the codes that apply (in capitals). */
export type LiveCart = {
  gone: false;
  lines: LiveCartLine[];
  attributes: CartLineAttributes;
  codes: string[];
};

/*
 * The lines Shopify actually holds for a cart - what checkout will charge.
 * PerkSync works from these rather than the bag's saved copy, which another
 * tab, a lost response or Shopify's own /cart page can leave out of date.
 * null when Shopify couldn't be reached (try again later); gone when the cart
 * no longer exists.
 */
export async function fetchCartLines(cartId: string): Promise<{ gone: true } | LiveCart | null> {
  try {
    const data = await storefrontApiRequest(CART_LINES_QUERY, { id: cartId });
    if (!data?.data) return null;
    const cart = data.data.cart;
    if (!cart) return { gone: true };
    return {
      gone: false,
      attributes: cart.attributes ?? [],
      codes: (cart.discountCodes ?? [])
        .filter((c: { applicable: boolean }) => c.applicable)
        .map((c: { code: string }) => c.code.toUpperCase()),
      lines: (cart.lines?.nodes ?? [])
        .filter((l: { merchandise?: { id?: string } }) => !!l.merchandise?.id)
        .map(
          (l: {
            id: string;
            quantity: number;
            cost?: { totalAmount?: { amount?: string } };
            merchandise: { id: string; product: { id: string; handle: string; productType: string } };
          }) => ({
            id: l.id,
            quantity: l.quantity,
            variantId: l.merchandise.id,
            product: { node: l.merchandise.product },
            cost: parseFloat(l.cost?.totalAmount?.amount ?? "0"),
          }),
        ),
    };
  } catch {
    return null;
  }
}

// ---------- Bag drawer helpers ----------

/*
 * Compact product selection for grids inside the bag (recommendations,
 * recently viewed). Same shape as ShopifyProduct so the cards and the quick
 * add flow work unchanged; fewer images because the drawer only shows one.
 */
const BAG_PRODUCT_FIELDS = `
  id title description handle productType
  priceRange { minVariantPrice { amount currencyCode } }
  images(first: 6) { edges { node { url altText } } }
  variants(first: 100) {
    edges { node {
      id title
      price { amount currencyCode }
      compareAtPrice { amount currencyCode }
      availableForSale
      selectedOptions { name value }
      image { url altText }
    } }
  }
  options { name values }
`;

/*
 * Fetch several products by handle in one round trip.
 *
 * Storefront product search silently ignores a `handle:` filter and returns
 * the whole catalogue, so the only reliable way to resolve a list of handles
 * is one aliased product(handle:) lookup per handle. Order of the result
 * matches the order of the input; missing handles are dropped.
 */
export async function fetchProductsByHandles(
  handles: string[],
  /** includeHidden: PerkSync only, the perk products are hidden everywhere else.
      orThrow (v263): an error when Shopify didn't answer, not an empty list. */
  opts?: { includeHidden?: boolean; orThrow?: boolean },
): Promise<ShopifyProduct[]> {
  const clean = [...new Set(handles.filter(Boolean))].slice(0, 12);
  if (!clean.length) return [];
  const query = `query BagProducts { ${clean
    .map((h, i) => `p${i}: product(handle: ${JSON.stringify(h)}) { ${BAG_PRODUCT_FIELDS} }`)
    .join("\n")} }`;
  try {
    const data = await storefrontApiRequest(query);
    if (opts?.orThrow && clean.some((_, i) => data?.data?.[`p${i}`] === undefined))
      throw new Error("Shopify didn't answer for these products");
    const found = clean
      .map((_, i) => data?.data?.[`p${i}`])
      .filter(Boolean)
      .map((node: any) => ({ node })) as ShopifyProduct[];
    return opts?.includeHidden ? found : withoutHidden(found);
  } catch (error) {
    if (opts?.orThrow) throw error;
    return [];
  }
}

/*
 * Live stock for a set of variants.
 *
 * quantityAvailable needs the unauthenticated_read_product_inventory scope on
 * the Storefront token. Without it Shopify rejects the whole query, so this
 * resolves to an empty map rather than throwing, and the drawer shows no
 * stock line at all — which is the correct behaviour for a claim we can't
 * back with data.
 */
export async function fetchVariantStock(variantIds: string[]): Promise<Record<string, number>> {
  const ids = [...new Set(variantIds)].slice(0, 50);
  if (!ids.length) return {};
  const query = `query VariantStock($ids: [ID!]!) {
    nodes(ids: $ids) { ... on ProductVariant { id quantityAvailable } }
  }`;
  try {
    const data = await storefrontApiRequest(query, { ids });
    if (data?.errors?.length) return {};
    const out: Record<string, number> = {};
    for (const n of data?.data?.nodes ?? []) {
      if (n?.id && typeof n.quantityAvailable === "number") out[n.id] = n.quantityAvailable;
    }
    return out;
  } catch {
    return {};
  }
}

const CART_LINES_SWAP_MUTATION = `
  mutation cartLinesSwap($cartId: ID!, $lines: [CartLineUpdateInput!]!) {
    cartLinesUpdate(cartId: $cartId, lines: $lines) {
      cart { id lines(first: 100) { edges { node { id quantity merchandise { ... on ProductVariant { id } } } } } }
      userErrors { field message }
    }
  }
`;

/*
 * Change a line's variant in place (the "Edit" flow), keeping its quantity.
 *
 * Shopify merges lines that share a variant, so after the update the line for
 * the new variant may not be the one we updated — look it up by merchandise
 * id in the returned cart rather than assuming position.
 */
export async function swapShopifyCartLine(
  cartId: string,
  lineId: string,
  merchandiseId: string,
  quantity: number,
): Promise<{ lineId: string; quantity: number } | null> {
  const data = await storefrontApiRequest(CART_LINES_SWAP_MUTATION, {
    cartId,
    lines: [{ id: lineId, merchandiseId, quantity }],
  });
  const errs = data?.data?.cartLinesUpdate?.userErrors ?? [];
  if (errs.length) throw new Error(errs[0]?.message ?? "Couldn't update that item.");
  const edges = data?.data?.cartLinesUpdate?.cart?.lines?.edges ?? [];
  const hit = edges.find((e: any) => e?.node?.merchandise?.id === merchandiseId)?.node;
  return hit ? { lineId: hit.id, quantity: hit.quantity } : null;
}

/* v196: $codes must be [String!]! - 2025-07 declares discountCodes non-null,
   and a nullable variable failed every apply and remove with "Nullability
   mismatch" before Shopify looked at the code. Clearing sends [], not null. */
const CART_DISCOUNT_CODES_MUTATION = `
  mutation cartDiscountCodesUpdate($cartId: ID!, $codes: [String!]!) {
    cartDiscountCodesUpdate(cartId: $cartId, discountCodes: $codes) {
      cart {
        id
        discountCodes { code applicable }
        cost { subtotalAmount { amount currencyCode } totalAmount { amount currencyCode } }
      }
      userErrors { field message }
    }
  }
`;

/** The bag's answer when Shopify won't apply a shopper's code. v231: while
 *  Black Friday runs the bag shows its own note instead (lib/blackFriday). */
export const CODE_NOT_VALID = "That code isn't valid for this bag.";

export type DiscountResult = {
  applied: string[];
  /** v224: the site's own codes (`keep`) and whether Shopify applies them. */
  kept: Array<{ code: string; applicable: boolean }>;
  subtotal?: { amount: string; currencyCode: string };
  total?: { amount: string; currencyCode: string };
};

/*
 * Apply (or clear) discount codes on the cart.
 *
 * Shopify keeps an inapplicable code attached to the cart, so a wrong code
 * would otherwise sit there silently. If the code comes back applicable:false
 * we strip it straight back off and report failure, leaving only codes that
 * actually do something.
 *
 * v224: `keep` is the site's own free-delivery code (lib/freeDelivery), sent
 * along so a shopper's code never knocks it off - and never blamed for a
 * shopper's bad code. When the two can't combine, the shopper's code wins.
 *
 * v273: `dropBad` is for the site's own sync of that code, when nobody is typing
 * one. A shopper's code that has stopped applying since (an automatic offer is
 * worth more by now) comes off without an error, and the answer says what the
 * cart really has. With the error the bag went on believing in her code, and
 * named a delivery price Shopify didn't charge.
 */
export async function setShopifyDiscountCodes(
  cartId: string,
  codes: string[],
  keep: string[] = [],
  dropBad = false,
): Promise<DiscountResult> {
  const run = async (list: string[]) => {
    let data;
    try {
      data = await storefrontApiRequest(CART_DISCOUNT_CODES_MUTATION, { cartId, codes: list });
    } catch (error) {
      // v196: API/GraphQL failures stay in the console - the bag showed
      // shoppers the raw "Nullability mismatch..." text.
      console.error("cartDiscountCodesUpdate failed", error);
      throw new Error("That code couldn't be applied. Please try again.");
    }
    const errs = data?.data?.cartDiscountCodesUpdate?.userErrors ?? [];
    if (errs.length) {
      console.error("cartDiscountCodesUpdate userErrors", errs);
      throw new Error("That code couldn't be applied. Please try again.");
    }
    return data?.data?.cartDiscountCodesUpdate?.cart;
  };
  const isKept = (code: string) => keep.some((k) => k.toUpperCase() === code.toUpperCase());
  const split = (c: any) => {
    const rows: Array<{ code: string; applicable: boolean }> = c?.discountCodes ?? [];
    const own = rows.filter((r) => !isKept(r.code));
    return {
      good: own.filter((r) => r.applicable).map((r) => r.code),
      bad: own.filter((r) => !r.applicable).map((r) => r.code),
      kept: rows.filter((r) => isKept(r.code)).map((r) => ({ code: r.code, applicable: r.applicable })),
    };
  };
  const result = (c: any, applied: string[], kept: DiscountResult["kept"]): DiscountResult => ({
    applied,
    kept,
    subtotal: c?.cost?.subtotalAmount,
    total: c?.cost?.totalAmount,
  });
  const cart = await run([...codes, ...keep]);
  const { good, bad, kept } = split(cart);
  if (bad.length && keep.length) {
    // Maybe it's only our code it can't sit with: try the shopper's codes alone.
    const alone = await run(codes);
    const retry = split(alone);
    if (!retry.bad.length) return result(alone, retry.good, keep.map((code) => ({ code, applicable: false })));
  }
  const keptGood = kept.filter((k) => k.applicable).map((k) => k.code);
  if (bad.length || keptGood.length < kept.length) {
    const cleaned = await run([...good, ...keptGood]);
    if (bad.length && codes.length && !dropBad) throw new Error(CODE_NOT_VALID);
    return result(cleaned, good, kept);
  }
  return result(cart, good, kept);
}
