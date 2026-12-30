import { createFileRoute, Link, notFound, redirect, ScriptOnce } from "@tanstack/react-router";
import { isHiddenHandle } from "@/lib/perks";
import { LEGACY_PRODUCT_HANDLES } from "@/lib/productHandles";
import { sizeButtonLabel } from "@/lib/sizeLabels";
import { galleryUrls, indexedGhost, GALLERY_INDEX } from "@/lib/galleryIndex";
import { GALLERY_VIDEO_HANDLES, galleryVideoFrom, type GalleryVideo } from "@/lib/galleryVideo";
import { safeDescriptionHtml, hasStructure } from "@/lib/safeDescription";
import {
  inDuoDeal,
  MULTI_BUY_TIERS,
  MULTI_BUY_ATTRIBUTE,
  tierTotal,
  type MultiBuyTier,
} from "@/lib/duoDeal";
import { MultiBuySelector } from "@/components/site/MultiBuySelector";
import {
  BundleMixer,
  BundleModeToggle,
  BundleTiles,
  type BundleMode,
} from "@/components/site/BundleBuilder";
import { bundleVariant, type BundlePick } from "@/lib/bundlePicks";
import { colourSwatchStyle } from "@/lib/swatch";
import { TrustBadges } from "@/components/site/TrustBadges";
import { GuaranteeBox } from "@/components/site/GuaranteeBox";
import { RoundArrow } from "@/components/site/RoundArrow";
import { RatingBadge } from "@/components/site/RatingBadge";
import { HYGIENE_DETAIL, HYGIENE_TITLE, isFinalSale, isHygieneItem } from "@/lib/returnsPolicy";
import { LIVE_PRICE_LABEL, TODAY_PRICE_LABEL, useOneItemPrice } from "@/lib/livePrice";
import { getCreatorVideos, useCreatorVideos } from "@/lib/creatorVideos";
import { CreatorBand } from "@/components/site/CreatorVideos";
import { ProductStory } from "@/components/site/ProductStory";
import { descriptionParts, fitNote, fabricLine } from "@/lib/productStory";
import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent, useCallback } from "react";
import { useQuery } from "@tanstack/react-query";
import { Header } from "@/components/site/Header";
import { Footer } from "@/components/site/Footer";
import { Reviews } from "@/components/site/Reviews";
import { fetchJudgemeData, useJudgemeReviews } from "@/lib/judgeme";
import { ssrReviews } from "@/lib/ssrReviews";
import { SizeGuide } from "@/components/site/SizeGuide";
import { resolveGuide, fitLabel, SIZE_GUIDES } from "@/lib/sizeGuides";
import { chartForHandle, isGuideHidden } from "@/lib/productSizeCharts";
import {
  fetchProductByHandle,
  fetchProductRecommendations,
  fetchProductsByHandles,
  shopifyImg,
  shopifySrcSet,
  storefrontApiRequest,
  type ShopifyProduct,
} from "@/lib/shopify";
import { useCartStore } from "@/stores/cartStore";
import { checkoutLink } from "@/components/site/PerkSync";
import { PerkUnlocks } from "@/components/site/PerkUnlocks";
import { PERK_UNLOCK, perkKindOf, perkPlan } from "@/lib/perks";
import {
  BUNDLE_PILL,
  FULL_REFRESH_QTY,
  bundleName,
  bundleNote,
  bundleTiers,
  bundleTotal as bodysuitBundleTotal,
  type BundleOffer,
} from "@/lib/bodysuitBundles";
import { BundleCards, FreeGifts, type GiftState } from "@/components/site/BodysuitBundles";
import { BarPrice, PriceWithDelivery } from "@/components/site/WithDelivery";
import { metaContentId, trackMetaEvent } from "@/lib/metaPixel";
import { trackCheckoutTap } from "@/lib/metaCheckout";
import { bagProducts, reached } from "@/lib/stepCounter";
import { checkoutInSameTab, openCheckoutHere } from "@/lib/checkoutTab";
import { trackViewedProduct } from "@/lib/klaviyoOnsite";
import { clarityEvent } from "@/lib/clarity";
import { useFavorites } from "@/stores/favoritesStore";
import { useRecentlyViewed } from "@/stores/recentlyViewedStore";
import { sampleBackdrop, cachedBackdrop, tableBackdrop, backdropCss, videoBackdrop, DEFAULT_BACKDROP_PAIR, type Backdrop } from "@/lib/imageBackdrop";
import { catalogSeedFor, loadCatalogTables, seedCatalog, useCatalogTables } from "@/lib/catalogTables";
import { useProductViews, ViewedBadge } from "@/components/site/ViewedBadge";
import { Loader2, Heart, ChevronLeft, ChevronRight, ScanSearch, Share2, Pause, Play, Ruler } from "lucide-react";
import { shareLink } from "@/lib/share";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { toast } from "sonner";
import { useDisplayPrice, usePreferences, useSizeSystem, useT } from "@/lib/preferences";
import {
  BUNDLE_DEAL,
  BUNDLE_ATTRIBUTE,
  BUNDLE_DEFAULT_PAIRS,
  BUNDLE_TIERS,
  bundleHeadline,
  bundleUnitOffGBP,
  inBundleDeal,
} from "@/lib/bundleDeal";
import {
  freeShippingThreshold,
  useShippingCountry,
} from "@/lib/shipping";
import { addedToBagText, deliveryCount, inFreeDeliveryCountry, isUnderwear } from "@/lib/freeDelivery";
import { deliveryLines } from "@/lib/deliveryEstimate";
import { useDelivery } from "@/lib/deliveryPrice";
import { useUkDay } from "@/lib/ukDay";
import { BF_ENDS, BF_TIERS, bfTotal, inBlackFriday, useBlackFriday } from "@/lib/blackFriday";
import { isBodysuit, useDecemberOffer } from "@/lib/decemberOffer";
import { AddOnRow, addOnsQuery, isAddOn } from "@/components/site/AddOns";
import { ADD_ON_HANDLES } from "@/lib/addOns";
import { FINAL_SALE_POLICY_LD, RETURN_POLICY_LD } from "@/lib/returnPolicyLd";
import { FOCUS_COLLECTION, FOCUS_COLLECTION_PATH } from "@/lib/focusStore";
import { focusBodysuitsQuery } from "@/lib/focusProducts";
import { canonicalColour } from "@/lib/colourAliases";
import { allPriced, storeWhen } from "@/lib/edgeCache";
import { openingPhoto, openRowScript } from "@/lib/firstPhoto";

/*
 * v223: lines from a product's current Meta ad, just above its Add to bag
 * button, so the page picks up where the ad left off. The only place the
 * words live. Seasonal - the Long Sleeve's Christmas 2026 ad: delete the
 * entry once it's over. v257 (owner, 17 Dec 2026): "Christmas do, sorted."
 * became "Jeans and a nice top, sorted." - new orders can arrive after
 * Christmas.
 */
const AD_LINES = new Map<string, readonly string[]>([
  ["seamless-shaping-long-sleeve-bodysuit", ["Jeans and a nice top, sorted.", "It's a bodysuit: no hem to untuck."]],
]);

/*
 * v243 (ads chat, 30 Nov 2026, "trust look polish"): the top of the buy box.
 * The title in DM Sans 28px 600, normal case, #151515 (was 18-22px spaced
 * capitals); offer pills and tags in the one accent - blush #FAF6F7 with a
 * dusty rose #B99099 edge - instead of black. Buttons stay black.
 */
const TITLE_CLASS = "mt-2 font-sans text-[28px] font-semibold leading-[1.2] tracking-normal text-[#151515]";
const OFFER_PILL =
  "inline-block rounded-pill border border-[#B99099] bg-[#FAF6F7] text-[11px] uppercase tracking-[0.08em] text-[#151515]";

export const Route = createFileRoute("/product/$handle")({
  component: ProductPage,
  /* ?colour=Mint opens the page on that colour: a tile showing a colour
     links here with it (v175), so the shopper lands on what they tapped.
     v278: ?photo=7 opens it on that photo (lib/firstPhoto). */
  validateSearch: (search: Record<string, unknown>): { colour?: string; photo?: number } => ({
    ...(typeof search.colour === "string" && search.colour ? { colour: search.colour } : {}),
    ...(typeof search.photo === "number" ? { photo: search.photo } : {}),
  }),
  /* Renamed products: old links get a permanent redirect to the new handle. */
  beforeLoad: ({ params }) => {
    // The multi-buy perks (lib/perks) have no page: a real 404, no tracking.
    if (isHiddenHandle(params.handle)) throw notFound();
    // Own keys only (v188): /product/constructor 301'd to Object's built-in.
    const to = Object.prototype.hasOwnProperty.call(LEGACY_PRODUCT_HANDLES, params.handle)
      ? LEGACY_PRODUCT_HANDLES[params.handle]
      : undefined;
    if (to) throw redirect({ to: "/product/$handle", params: { handle: to }, statusCode: 301 });
  },
  loader: async ({ params, context, location }) => {
    /* v205: on a visit from another page the full catalogue tables come with
       the product (usually they're in already); on the server they always are. */
    const tables = loadCatalogTables();
    tables.catch(() => undefined); // awaited below only when there is a product
    /* v241: the creator videos (Shopify metaobjects, lib/creatorVideos) - a
       10-minute copy, never holding the page up more than 1.5 s. */
    const creators = getCreatorVideos();
    /* v256 (SEO brief 5.3): a bodysuit page's "Complete the look" cards come
       with the page, so its server HTML links to the bra's and the tape's
       pages (search engines find pages through links) - never holding the
       page up more than 1.5 s, like the creator videos. On the server straight
       from Shopify, NOT through the query cache: nothing is dehydrated, so a
       server-only cache entry would change the server render but not the
       browser's first one (React #418). In the browser the cache saves a
       refetch. v263: on a bodysuit null is "not loaded" (the page isn't stored
       then, see headers below); on the server a shorter list is Shopify's
       answer, one is a draft. */
    const addOns = isBodysuit(params.handle)
      ? Promise.race([
          (typeof window === "undefined"
            ? fetchProductsByHandles([...ADD_ON_HANDLES], { orThrow: true })
            : context.queryClient.ensureQueryData(addOnsQuery)
          ).catch(() => null),
          new Promise<null>((resolve) => setTimeout(() => resolve(null), 1500)),
        ])
      : Promise.resolve(null);
    /* v210: a visit from another page starts on the reviews straight away
       (the server render already has them - ssrReviews). */
    if (typeof window !== "undefined") {
      void context.queryClient.prefetchQuery({
        queryKey: ["judgeme-reviews", params.handle],
        queryFn: () => fetchJudgemeData(params.handle),
        staleTime: 5 * 60 * 1000,
      });
    }
    const productQuery = {
      queryKey: ["product", params.handle],
      queryFn: () => fetchProductByHandle(params.handle),
    };
    let product = await context.queryClient.ensureQueryData(productQuery);
    // A cached miss (an earlier visit, quick add, a bundle prefetch) may be
    // out of date - e.g. the product was published since - so ask again
    // before calling it a 404.
    if (!product) product = await context.queryClient.fetchQuery({ ...productQuery, staleTime: 0 });
    if (product) {
      // Without them (a failed download) the page still renders from its seed.
      await tables.catch(() => undefined);
      // This product's table rows travel in the page (lib/catalogTables).
      return {
        product,
        catalogSeed: catalogSeedFor(params.handle, product.node),
        // v210: the page arrives with its stars and reviews (lib/reviewsServer).
        reviews: ssrReviews(params.handle),
        creatorVideos: await creators,
        addOns: await addOns,
      };
    }
    /* v188: an unknown or draft handle is a real 404 now, not a 200 "Product
       not found" page for Google to index. Only when Shopify actually
       answered, though: a 402 (store billing paused) also comes back as no
       product, and 404ing every product during that would get them dropped.
       Any other Shopify failure already throws, so the page answers 500 -
       which search engines retry - instead. */
    const ping = await storefrontApiRequest(`query StoreAnswering { shop { name } }`);
    if (!ping?.data?.shop) {
      // Don't keep the miss: "Try again" has to ask Shopify afresh.
      context.queryClient.removeQueries({ queryKey: ["product", params.handle], exact: true });
      throw new Error("Shopify didn't answer for this product");
    }
    /* v246 (ads chat, 1 Dec 2026, "focus the store"): never a 404 for a
       product page. Unlisted products still open by direct link (Shopify
       returns them by handle); one Shopify doesn't return at all - deleted, a
       draft, a typo - is a temporary redirect to the Bodysuits page, query
       kept, so an old ad, post or bookmark always lands somewhere
       (lib/focusStore). */
    throw redirect({ href: `${FOCUS_COLLECTION_PATH}${location.searchStr}`, statusCode: 302 });
  },
  /* v263: kept for everyone (lib/edgeCache) only with its prices and, on a
     bodysuit, the "Complete the look" cards. The reviews and the creator videos
     don't count: a page without them asks for them itself, and Judge.me being
     down for hours mustn't make every visitor wait for it. */
  headers: ({ loaderData }) =>
    storeWhen(
      !!loaderData &&
        allPriced([loaderData.product]) &&
        (!isBodysuit(loaderData.product.node.handle) ||
          (loaderData.addOns !== null && allPriced(loaderData.addOns))),
    ),
  head: ({ params, loaderData }) => {
    const node = loaderData?.product.node;
    if (!node) {
      return { meta: [{ title: `${params.handle} — Auvella` }] };
    }
    /* v256 (SEO brief 5.9, owner's yes 13 Dec 2026): the product's own
       "Search engine listing" in Shopify admin wins where it's set - its title
       whole (no " — Auvella" added: "Lift Tape | Auvella"), its description as
       written - so they can be changed without a deploy. */
    const seoTitle = node.seo?.title?.trim();
    const seoDescription = node.seo?.description?.trim();
    const title = seoTitle || `${node.title} — Auvella`;
    const rawDesc = metaText(node.descriptionHtml, node.description);
    const description =
      seoDescription ||
      (rawDesc.length > 0
        ? clipAtWord(rawDesc, 155)
        : `${node.title} — built to hold where it helps and stay put all day. From Auvella.`);
    const image = node.images.edges[0]?.node.url;
    const price = node.priceRange.minVariantPrice;
    const url = `https://auvellawear.com/product/${params.handle}`;

    /* v256 (SEO brief 5.2): real data only. No sku: it was the variant's
       Shopify ID, and the real codes are the supplier's (owner, 13 Dec 2026:
       not published). In stock while any size is (it read only the first).
       New, with the return policy (lib/returnPolicyLd: none for final-sale
       items). No ratings or reviews (none real yet) and no delivery details
       (owner: not for now). The price stays as rendered: GBP, one offer. */
    const productLd = {
      "@context": "https://schema.org/",
      "@type": "Product",
      name: node.title,
      description: rawDesc || node.title,
      image: node.images.edges.map((e) => e.node.url),
      brand: { "@type": "Brand", name: "Auvella" },
      offers: {
        "@type": "Offer",
        url,
        priceCurrency: price.currencyCode,
        price: price.amount,
        availability: node.variants.edges.some((e) => e.node.availableForSale)
          ? "https://schema.org/InStock"
          : "https://schema.org/OutOfStock",
        itemCondition: "https://schema.org/NewCondition",
        hasMerchantReturnPolicy: isFinalSale(node.handle) ? FINAL_SALE_POLICY_LD : RETURN_POLICY_LD,
      },
    };
    // The page's visible breadcrumb (Crumbs), for Google's results.
    const crumbs = [
      { name: "Home", item: "https://auvellawear.com/" },
      ...(showsBodysuitCrumb(node)
        ? [{ name: "Bodysuits", item: `https://auvellawear.com${FOCUS_COLLECTION_PATH}` }]
        : []),
      { name: node.title, item: url },
    ];
    const breadcrumbLd = {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: crumbs.map((c, i) => ({ "@type": "ListItem", position: i + 1, name: c.name, item: c.item })),
    };

    return {
      meta: [
        { title },
        { name: "description", content: description },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:type", content: "product" },
        { property: "og:url", content: url },
        ...(image ? [{ property: "og:image", content: image }] : []),
        ...(image ? [{ name: "twitter:image", content: image }] : []),
        { name: "twitter:card", content: "summary_large_image" },
        // v256: as the blog's pages (the router escapes them for the page).
        { "script:ld+json": productLd },
        { "script:ld+json": breadcrumbLd },
      ],
      links: [{ rel: "canonical", href: url }],
    };
  },
});

/* v196: Shopify's plain `description` glues blocks together ("still doesn't
   show.A mid-rise brief", "Fit noteTrue to size"), so the meta text comes
   from descriptionHtml with a space at every block edge. Only &amp; occurs
   in the copy today; the other common entities are decoded for safety. */
function metaText(html: string | null | undefined, plain: string | null | undefined): string {
  const fromHtml = (html || "")
    .replace(/<br\s*\/?>|<\/(?:p|h[1-6]|li|ul|ol|div)>/gi, " ")
    .replace(/<[^>]*>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();
  if (fromHtml) return fromHtml;
  // No HTML: at least part sentences that ran together ("show.A").
  return (plain || "").replace(/([.!?])(?=[A-Z])/g, "$1 ").replace(/\s+/g, " ").trim();
}

/** v196: cut on a word boundary (it cut mid-word), ellipsis included in `max`. */
function clipAtWord(text: string, max: number): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  const space = cut.lastIndexOf(" ");
  return `${(space > max / 2 ? cut.slice(0, space) : cut.slice(0, max - 1)).replace(/[\s.,;:—–-]+$/, "")}…`;
}

/* v196: rules run most specific first. Dresses before "sculpt"/"short"
   (Off-Shoulder Sculpt Midi Dress, Ribbed Short Sleeve Mini Dress), pyjamas
   and lounge sets before "cami"/"bra" (Satin Cami Pyjama Set, Built-In Bra
   Lounge Set), a shaping cami is a bodysuit, briefs and thongs are
   underwear, and the jumpsuit, top, eye mask and adhesive have homes now
   instead of the "Shop" fallback. Checked against every product's Shopify
   collections on 16 Oct 2026. */
function inferCollection(title: string): { handle: string; label: string; query: string } {
  const t = title.toLowerCase();
  if (/dress/.test(t)) return { handle: "dresses", label: "Dresses", query: "dress" };
  if (/bikini|swim/.test(t)) return { handle: "swim", label: "Swim", query: "bikini OR swim" };
  if (/pyjama|pajama/.test(t))
    return { handle: "loungewear-sleepwear", label: "Loungewear", query: "pajama OR satin OR lounge" };
  if (/robe/.test(t)) return { handle: "robes", label: "Robes", query: "robe OR satin" };
  if (/lounge|sleep|fleece|jumpsuit|\bset\b|\btop\b/.test(t))
    return { handle: "loungewear-sleepwear", label: "Loungewear", query: "lounge OR fleece OR sleep OR set" };
  if (/bodysuit|cami/.test(t)) return { handle: "bodysuits", label: "Bodysuits", query: "bodysuit OR cami" };
  if (/bra|bralette/.test(t)) return { handle: "bras", label: "Bras", query: "bra OR bralette" };
  if (/brief|thong/.test(t)) return { handle: "underwear", label: "Underwear", query: "brief OR thong" };
  if (/legging/.test(t)) return { handle: "shapewear", label: "Shapewear", query: "legging OR shaping" };
  if (/short|shape|sculpt|waist/.test(t))
    return { handle: "shapewear", label: "Shapewear", query: "shape OR sculpt OR short OR control" };
  if (/mask/.test(t))
    return { handle: "sleep-accessories", label: "Sleep Accessories", query: "satin OR silk OR pyjama OR robe" };
  if (/adhesive|glue/.test(t)) return { handle: "accessories", label: "Accessories", query: "" };
  if (/active|sports/.test(t)) return { handle: "bras", label: "Bras", query: "sports OR bra" };
  return { handle: "new-in", label: "Shop", query: "" };
}

/** "Home / Bodysuits" or just "Home" above the title (Crumbs below), and
    the same in the page's BreadcrumbList for Google (v256). */
function showsBodysuitCrumb(node: { handle: string; title: string }): boolean {
  return isBodysuit(node.handle) || inferCollection(node.title).handle === FOCUS_COLLECTION;
}

/* v246 (ads chat, 1 Dec 2026, "focus the store"): "Home / Bodysuits" above a
   bodysuit's title; just "Home" on the two fixes' pages and on unlisted
   products' pages, whose categories (inferCollection) have gone. */
function Crumbs({ bodysuit, linkClass }: { bodysuit: boolean; linkClass: string }) {
  return (
    <nav
      aria-label="Breadcrumb"
      data-crumbs=""
      className="flex items-center gap-1.5 text-[10px] uppercase tracking-[0.2em] text-[#888888]"
    >
      <Link to="/" className={linkClass}>
        Home
      </Link>
      {bodysuit && (
        <>
          <span aria-hidden="true">/</span>
          <Link to="/collections/$handle" params={{ handle: FOCUS_COLLECTION }} className={linkClass}>
            Bodysuits
          </Link>
        </>
      )}
    </nav>
  );
}


function ProductPage() {
  const { handle } = Route.useParams();
  /* Seeded from the loader. The browser starts with an empty query cache
     (nothing is dehydrated), so without this the first client render took
     the loading branch while the server had rendered the product: React
     #418, the server HTML thrown away and a spinner flash on every direct
     visit. Still a live query, so a Ship-to switch refetches it. */
  const loaded = Route.useLoaderData();
  /* v205: this product's catalogue rows, in place before anything renders, so
     the browser's first render matches the server's (lib/catalogTables). */
  seedCatalog(loaded.catalogSeed);
  // v206: re-derive what reads the tables if the full set lands after this renders.
  const tablesReady = useCatalogTables();
  // v208: real 24-hour viewer count; the badge shows from 1,000 up.
  const viewers = useProductViews(handle);
  const { data: product, isLoading } = useQuery({
    queryKey: ["product", handle],
    queryFn: () => fetchProductByHandle(handle),
    initialData: loaded.product,
  });

  const { data: recommendations = [] } = useQuery({
    queryKey: ["recommendations", handle],
    queryFn: () =>
      product?.node?.id ? fetchProductRecommendations(product.node.id) : Promise.resolve([]),
    enabled: !!product?.node?.id,
  });

  const node = product?.node;

  // All three underwear styles, for mixing a bundle on any one of their pages.
  const { data: bundleProducts = [] } = useQuery({
    queryKey: ["bundle-products"],
    queryFn: () => fetchProductsByHandles(BUNDLE_DEAL.handles),
    enabled: inBundleDeal(handle),
    staleTime: 5 * 60 * 1000,
  });

  const { data: judgeme, isLoading: reviewsLoading } = useJudgemeReviews(handle, loaded.reviews);
  const reviewAvg = judgeme?.average ?? 0;
  const reviewCount = judgeme?.count ?? 0;

  /* v242 (ads chat, 30 Nov 2026): the "Real try-ons" band on bodysuit pages
     (components/site/CreatorVideos) - this product's creator videos first,
     then the other bodysuits', each lowest sort_order first. None on any
     other product page. */
  const allCreators = useCreatorVideos(loaded.creatorVideos);
  const bandVideos = useMemo(() => {
    if (!isBodysuit(handle)) return [];
    const bodysuits = allCreators.filter((v) => isBodysuit(v.product.handle));
    return [
      ...bodysuits.filter((v) => v.product.handle === handle),
      ...bodysuits.filter((v) => v.product.handle !== handle),
    ];
  }, [allCreators, handle]);

  const [sizeGuideOpen, setSizeGuideOpen] = useState(false);
  /* Multi-buy tier: 1, 2 or 3 units (MULTI_BUY_TIERS) on Buy 2 products, or
     1, 3 or 5 pairs (BUNDLE_TIERS, 3 preselected) on the underwear bundle.
     Only offered where a Shopify rule applies; everywhere else it stays 1. */
  const packFor = (h: string) => (inBundleDeal(h) ? BUNDLE_DEFAULT_PAIRS : 1);
  const [pack, setPack] = useState<number>(() => packFor(handle));
  /* Underwear bundle (v177, after Step One): one colour for every pair, or
     mixed styles and colours picked pair by pair (BundleBuilder). */
  const [bundleMode, setBundleMode] = useState<BundleMode>("one");
  const [picks, setPicks] = useState<BundlePick[]>([]);
  const builderRef = useRef<HTMLDivElement>(null);
  const [selected, setSelected] = useState<Record<string, string>>({});
  const [barVisible, setBarVisible] = useState(false);
  const favHandles = useFavorites((s) => s.handles);
  const toggleFav = useFavorites((s) => s.toggle);
  const liked = favHandles.includes(handle);
  const [visualOpen, setVisualOpen] = useState(false);
  const [tab, setTab] = useState<"details" | "fit" | "shipping">("details");
  const [readMore, setReadMore] = useState(false);
  useEffect(() => setReadMore(false), [handle]);
  const [sizePulse, setSizePulse] = useState(false);
  // v250: the shopper's size system - her Size Guide pick, else Ship to's.
  const sizeSystem = useSizeSystem();
  const atcRef = useRef<HTMLButtonElement>(null);
  const sizesRef = useRef<HTMLDivElement>(null);
  const addItem = useCartStore((s) => s.addItem);
  // v231: Black Friday on the bodysuits while it runs (lib/blackFriday).
  const blackFridayLive = useBlackFriday();
  // v238: December's second-bodysuit-half-price offer, by the same clock.
  const decemberLive = useDecemberOffer();
  // v235: today's UK date, for the delivery dates under Add to Bag.
  const ukDay = useUkDay();
  const adding = useCartStore((s) => s.isLoading);
  const [buyingNow, setBuyingNow] = useState(false);
  const bagItems = useCartStore((s) => s.items);
  /* What the main button last put in the bag (tier + variants), so the sticky
     bar can go straight to checkout instead of adding the same items again. */
  const [addedKey, setAddedKey] = useState<string | null>(null);
  const mobileBarRef = useRef<HTMLDivElement>(null);
  const desktopBarRef = useRef<HTMLDivElement>(null);

  // Record this visit for the Recently Viewed rail (account page etc.).
  const recordViewed = useRecentlyViewed((s) => s.record);
  useEffect(() => {
    if (handle) recordViewed(handle);
  }, [handle, recordViewed]);

    // Meta ViewContent — one event per product, once its data has resolved.
  // Keyed on the product id rather than the handle so a re-render or a
  // colour change doesn't re-report the same view.
  const metaViewedRef = useRef<string | null>(null);
  useEffect(() => {
    if (!node || metaViewedRef.current === node.id) return;
    metaViewedRef.current = node.id;
    reached("product", [node.handle]);
    const price = node.priceRange.minVariantPrice;
    const amount = Number(price.amount) || 0;
    const contentId = metaContentId(node.variants.edges[0]?.node.id);
    trackMetaEvent("ViewContent", {
      value: amount,
      currency: price.currencyCode,
      content_type: "product",
      content_name: node.title,
      content_ids: [contentId],
      contents: [{ id: contentId, quantity: 1, item_price: amount }],
    });
    // Klaviyo Viewed Product (v186): consent-gated, perk products skipped.
    trackViewedProduct({ node });
  }, [node]);

  // Initialize non-size options from the first variant (of the ?colour= one
  // when the link names a colour); size stays an explicit choice.
  const { colour: colourParam, photo: photoParam } = Route.useSearch();
  const initialSelected = useMemo(() => {
    if (!node) return {};
    const colourOpt = node.options.find((o) => /colou?r/i.test(o.name));
    // v197: renamed colours match by either name (lib/colourAliases), so a
    // link made before a rename still opens that colour.
    const same = (a: string, b: string) =>
      canonicalColour(node.handle, a).toLowerCase() === canonicalColour(node.handle, b).toLowerCase();
    const wanted = colourParam
      ? (colourOpt?.values.find((v) => v.toLowerCase() === colourParam.toLowerCase()) ??
        colourOpt?.values.find((v) => same(v, colourParam)))
      : undefined;
    const first =
      (wanted &&
        node.variants.edges.find((v) =>
          v.node.selectedOptions.some((o) => o.name === colourOpt?.name && o.value === wanted),
        )?.node) ||
      node.variants.edges[0]?.node;
    const init: Record<string, string> = {};
    first?.selectedOptions.forEach((o) => {
      if (!/size/i.test(o.name)) init[o.name] = o.value;
    });
    return init;
  }, [node, colourParam]);

  const currentSelected = Object.keys(selected).length ? selected : initialSelected;

  const variant = useMemo(() => {
    if (!node) return undefined;
    return (
      node.variants.edges.find((v) =>
        v.node.selectedOptions.every((o) => currentSelected[o.name] === o.value),
      )?.node ?? undefined
    );
  }, [node, currentSelected]);

  const priceVariant = variant ?? node?.variants.edges[0]?.node;

  /* Multi-buy items #2 and #3: each has its own colour/size, editable in the
     panel under the tiers. Item #1 is the main selection. Only the options the
     shopper changes on a row are stored; the rest follow #1, so "2 of the
     same" needs no extra clicks and a size picked later on #1 carries over. */
  const [extraSel, setExtraSel] = useState<Record<string, string>[]>([]);
  /* Colour the gallery previews after the shopper changes item #2 or #3, so
     picking Nude for #2 shows Nude instead of #1's colour (Joshua, 10 Oct
     2026). Any change to #1 - the main selection - or to the tier hands the
     gallery back to #1. */
  const [previewColour, setPreviewColour] = useState<string | undefined>(undefined);
  // The route stays mounted between products: each one starts on its default
  // tier with no picks left over from the last.
  useEffect(() => {
    setSelected({});
    setPack(packFor(handle));
    setExtraSel([]);
    setBundleMode("one");
    setPicks([]);
    setPreviewColour(undefined);
    setAddedKey(null);
  }, [handle]);
  // Items #2.. of a multi-buy (v244: up to the bodysuits' third card, 3 or 4).
  const extraSels = useMemo(
    () =>
      Array.from({ length: Math.max(3, FULL_REFRESH_QTY) - 1 }, (_, i) => ({
        ...currentSelected,
        ...(extraSel[i] ?? {}),
      })),
    [extraSel, currentSelected],
  );
  const extraVariants = useMemo(
    () =>
      extraSels.map(
        (sel) =>
          node?.variants.edges.find((v) =>
            v.node.selectedOptions.every((o) => sel[o.name] === o.value),
          )?.node,
      ),
    [node, extraSels],
  );

  // Dedupe images by URL (ignore CDN size params) and upscale via Shopify CDN.
  const images = useMemo(() => {
    if (!node) return [] as Array<{ node: { url: string; altText: string | null } }>;
    const seen = new Set<string>();
    const out: Array<{ node: { url: string; altText: string | null } }> = [];
    for (const img of node.images.edges) {
      try {
        const u = new URL(img.node.url);
        const key = u.origin + u.pathname;
        if (seen.has(key)) continue;
        seen.add(key);
      } catch {
        if (seen.has(img.node.url)) continue;
        seen.add(img.node.url);
      }
      out.push({ node: { url: shopifyImg(img.node.url, 1600), altText: img.node.altText } });
    }
    return out;
  }, [node]);

  // ---------- Variant-aware gallery ----------
  const colorOptName = useMemo(
    () => node?.options.find((o) => /colou?r/i.test(o.name))?.name,
    [node],
  );
  const activeColour = colorOptName ? currentSelected[colorOptName] : undefined;
  /* v193: share this piece (phone share sheet, else copy link), opening on
     the colour being viewed via the existing ?colour= parameter. */
  const onShare = () => {
    if (!node) return;
    const qs = activeColour ? `?colour=${encodeURIComponent(activeColour)}` : "";
    void shareLink({ title: `${node.title} — Auvella`, url: `${window.location.origin}/product/${handle}${qs}` });
  };
  /** What the gallery shows: the multi-buy row last touched, else #1. */
  const galleryColour = previewColour ?? activeColour;

  /**
   * Images grouped per colour: the variant's featured image(s) first, then any
   * product image whose alt-text or filename names the colour. Colours with no
   * identifiable images fall back to the full gallery (graceful, never empty).
   */
  const colorImageMap = useMemo(() => {
    const map = new Map<string, typeof images>();
    if (!node || !colorOptName) return map;
    const values = node.options.find((o) => o.name === colorOptName)?.values ?? [];

    const pathOf = (url: string) => {
      try {
        return new URL(url).pathname;
      } catch {
        return url;
      }
    };

    // Each colour's featured image index in the ordered gallery — Shopify
    // galleries run [colourA front, colourA back, colourB front, ...], so a
    // colour's set is the slice from its lead image to the next colour's lead.
    const leadIdx = new Map<string, number>();
    for (const value of values) {
      const v = node.variants.edges.find(
        (vv) =>
          vv.node.selectedOptions.some(
            (o) => o.name === colorOptName && o.value === value,
          ) && vv.node.image?.url,
      );
      if (!v?.node.image?.url) continue;
      const p = pathOf(v.node.image.url);
      const idx = images.findIndex((im) => pathOf(im.node.url) === p);
      if (idx >= 0) leadIdx.set(value, idx);
    }
    // Positional slicing is only trustworthy when every colour leads at a
    // distinct gallery position.
    const idxList = [...leadIdx.values()];
    const positional = idxList.length === values.filter((v) => leadIdx.has(v)).length
      && new Set(idxList).size === idxList.length
      && idxList.length > 0;
    const sortedLeads = [...leadIdx.entries()].sort((a, b) => a[1] - b[1]);

    for (const value of values) {
      const phrase = value.toLowerCase().trim();
      const tokens = phrase.split(/[\s/_-]+/).filter((t) => t.length > 2);
      const set: typeof images = [];
      const seen = new Set<string>();
      const push = (url: string, altText: string | null) => {
        const key = pathOf(url);
        if (seen.has(key)) return;
        seen.add(key);
        set.push({ node: { url, altText } });
      };

      // 0) Hand-verified index: exact shots for this colour, no guessing.
      const indexed = galleryUrls(node.handle, value, images.map((im) => im.node));
      if (indexed && indexed.length > 0) {
        for (const n of indexed) push(n.url, n.altText);
        map.set(value, set);
        continue;
      }

      // 1) Positional slice: this colour's gallery run
      if (positional && leadIdx.has(value)) {
        const start = leadIdx.get(value)!;
        const pos = sortedLeads.findIndex(([v]) => v === value);
        const end = pos + 1 < sortedLeads.length ? sortedLeads[pos + 1][1] : images.length;
        for (const im of images.slice(start, end)) push(im.node.url, im.node.altText);
      } else {
        // Fallback lead: the variant's featured image
        const v = node.variants.edges.find(
          (vv) =>
            vv.node.selectedOptions.some(
              (o) => o.name === colorOptName && o.value === value,
            ) && vv.node.image?.url,
        );
        if (v?.node.image?.url) push(shopifyImg(v.node.image.url, 1600), value);
      }

      // 2) Plus any image naming the colour in alt text or filename
      for (const im of images) {
        const hay = `${im.node.altText ?? ""} ${im.node.url}`.toLowerCase();
        if (hay.includes(phrase) || (tokens.length && tokens.every((t) => hay.includes(t)))) {
          push(im.node.url, im.node.altText);
        }
      }
      map.set(value, set);
    }
    return map;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [node, colorOptName, images, tablesReady]);

  const activeImages = useMemo(() => {
    if (!galleryColour) return images;
    const set = colorImageMap.get(galleryColour);
    return set && set.length > 0 ? set : images;
  }, [images, colorImageMap, galleryColour]);
  /* v278: the photo this page was opened on (?photo=7, lib/firstPhoto), else the
     first: 0. Only where photos belong to a colour, and only for the product and
     colour it was opened with: the next one loads its own first photo first. */
  const photosFor = `${handle} ${galleryColour}`;
  const [opened, setOpened] = useState(() => ({
    for: photosFor,
    on: openingPhoto(photoParam, galleryColour ? activeImages.length : 0),
  }));
  if (opened.on && opened.for !== photosFor) setOpened({ for: photosFor, on: 0 });
  const openedOn = opened.for === photosFor ? opened.on : 0;
  const [imageIdx, setImageIdx] = useState(openedOn);

  /* v200: the product's Shopify video, played as the last slide of every
     colour's gallery, after the back flat lay (lib/galleryVideo). One
     pause state for both galleries; it starts paused under reduced motion. */
  const galleryVideo = useMemo(
    () =>
      node && GALLERY_VIDEO_HANDLES.has(node.handle)
        ? galleryVideoFrom(node.media?.edges.map((e) => e.node), node.title)
        : null,
    [node],
  );
  const [videoPaused, setVideoPaused] = useState(false);
  useEffect(() => {
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) setVideoPaused(true);
  }, []);
  /** Autoplay refused (iOS Low Power Mode): show the clip paused, so the
      button offers Play. Stable, as the slides' play effect depends on it. */
  const blockVideo = useCallback(() => setVideoPaused(true), []);

  /* Square re-shoots (v166, Skims-style 2000x2000 on flat #EEEEEE): when
     every photo in the set on show is square, the mobile slides go square
     too, so there's no padding above and below. Mixed or portrait sets keep
     the 3:4 frame. */
  const squarePaths = useMemo(() => {
    const s = new Set<string>();
    for (const e of node?.images.edges ?? []) {
      const { url, width, height } = e.node;
      if (width && height && width === height) s.add(urlPath(url));
    }
    return s;
  }, [node]);
  const squareGallery =
    activeImages.length > 0 && activeImages.every((im) => squarePaths.has(urlPath(im.node.url)));

  const mobileGalRef = useRef<HTMLDivElement>(null);
  /* v263: photos swiped while the page was still loading stay where they are:
     when the page wakes up, the dots follow the phone gallery and not the other
     way round (lib/firstScroll does the same for the page itself). v264: told to the
     router as a scroll, so that Back finds that photo again. */
  const galleryAwake = useRef(false);
  /** v265: the photo she's on, also before React has drawn it: another colour
      can be tapped as the tablet turns (turned, below). */
  const photoNow = useRef(0);
  useEffect(() => {
    photoNow.current = imageIdx;
  }, [imageIdx]);
  const showPhoto = useCallback((idx: number) => {
    const el = mobileGalRef.current;
    const swipedTo =
      !galleryAwake.current && el?.clientWidth ? Math.round(el.scrollLeft / el.clientWidth) : 0;
    photoNow.current = swipedTo || idx;
    setImageIdx(photoNow.current);
    if (swipedTo) el?.dispatchEvent(new Event("scroll"));
    else if (galleryAwake.current || idx) el?.scrollTo({ left: idx * el.clientWidth });
  }, []);

  // Another colour: its first image, everywhere. v264: another product too (the
  // route stays mounted between them), also when it starts on the same colour.
  // v278: but at first the photo the page was opened on. A phone's row is there
  // already, or where she has swiped it since: showPhoto reads that off the row.
  const opening = useRef(openedOn);
  useEffect(() => {
    showPhoto(mobileGalRef.current?.clientWidth ? 0 : opening.current);
    opening.current = 0;
  }, [handle, galleryColour, showPhoto]);

  /* Non-colour options (the Body Adhesive's Type, say) never changed the
     photo, so every variant looked like the first one. When the chosen
     variant has its own linked photo in the visible gallery, jump to it.
     v196: only for products that have such an option. The eye mask has no
     size, so its variant resolved on load and the page opened on the flat
     lay (photo 2 of 3) instead of the model shot.
     v264: also when the page wakes up on another Type's photo, so that it never
     shows one Type while Add to Bag adds the other. A photo that belongs to no
     Type stays. */
  const variantImageUrl = variant?.image?.url;
  const hasOtherOption = !!node?.options.some(
    (o) => !/colou?r|size|title/i.test(o.name) && o.values.length > 1,
  );
  useEffect(() => {
    if (!variantImageUrl || !hasOtherOption) return;
    const key = (u: string) => u.split("?")[0];
    const photos = activeImages.map((i) => key(i.node.url));
    const idx = photos.indexOf(key(variantImageUrl));
    if (idx < 0) return;
    const el = mobileGalRef.current;
    const at = el?.clientWidth ? Math.round(el.scrollLeft / el.clientWidth) : idx;
    const ofAType = node?.variants.edges.some(
      (v) => v.node.image && key(v.node.image.url) === photos[at],
    );
    if (at !== idx && ofAType) galleryAwake.current = true;
    showPhoto(idx);
  }, [variantImageUrl, activeImages, hasOtherOption, node, showPhoto]);
  useEffect(() => {
    galleryAwake.current = true;
    window.__openedOn = undefined; // v278: that was for this opening
  }, []);

  // Desktop drag state
  const [dragX, setDragX] = useState(0);
  const dragRef = useRef({ active: false, startX: 0, moved: false });

  // Sticky bar appears once the main Add to Bag button has scrolled up past
  // the top of the screen - not while it is still below the fold on arrival.
  // The root is stretched far below the viewport, so "intersecting" means "not
  // yet above the top edge": the state flips exactly when the button crosses
  // that edge, even on a jump (an anchor link) that skips the viewport.
  useEffect(() => {
    const el = atcRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const obs = new IntersectionObserver(([entry]) => setBarVisible(!entry.isIntersecting), {
      rootMargin: "0px 0px 100000px 0px",
      threshold: 0,
    });
    obs.observe(el);
    return () => obs.disconnect();
  }, [node?.id]);

  /* While a sticky bar is up, publish its height so fixed corner controls
     (the footer's back-to-top) can sit above it instead of over its button,
     and pad scrolling so keyboard focus never lands underneath it (WCAG 2.4.11).
     Only the bar for this screen size is displayed, so only it has a height;
     re-measured when the window is resized across the breakpoint. */
  useEffect(() => {
    const root = document.documentElement;
    const apply = () => {
      const h = barVisible
        ? mobileBarRef.current?.offsetHeight || desktopBarRef.current?.offsetHeight || 0
        : 0;
      root.style.setProperty("--buy-bar-h", `${h}px`);
      root.style.scrollPaddingBottom = `${h}px`;
    };
    apply();
    window.addEventListener("resize", apply);
    return () => {
      window.removeEventListener("resize", apply);
      root.style.removeProperty("--buy-bar-h");
      root.style.removeProperty("scroll-padding-bottom");
    };
  }, [barVisible]);

  const display = useDisplayPrice();
  const delivery = useDelivery();
  const t = useT();
  void t;
  const { country: shipCountry } = useShippingCountry();
  const activeCurrency = usePreferences((s) => s.currency);
  const shipThreshold = delivery.threshold;
  const shipDest = `${shipCountry.the ? "the " : ""}${shipCountry.name}`;

  /*
   * These sit ABOVE the early returns on purpose.
   *
   * On a cold load the product query has not resolved yet, so the first
   * render takes the `isLoading` branch below and stops. When the data
   * arrived the component rendered again, reached this point and called three
   * more hooks than it had the first time — the one thing React refuses to
   * continue past. That took every product page down on any direct visit:
   * ad clicks, search results, shared links, refreshes. Clicking through from
   * a collection hid it, because the data was already cached and the first
   * render went straight through.
   *
   * Every hook must run on every render, before any branch that can return
   * early. `activeImages` and `imageIdx` both resolve above, so these are safe
   * here and simply compute over an empty gallery while the product loads.
   */
  /* v200: a gallery video is one more slide, after the colour's photos. */
  const videoIdx = galleryVideo ? activeImages.length : -1;
  const galleryLen = activeImages.length + (galleryVideo ? 1 : 0);
  const safeIdx = Math.min(imageIdx, Math.max(galleryLen - 1, 0));
  const prevImg = () => setImageIdx((i) => (Math.min(i, galleryLen - 1) - 1 + galleryLen) % galleryLen);
  const nextImg = () => setImageIdx((i) => (Math.min(i, galleryLen - 1) + 1) % galleryLen);
  /* v243: the phone gallery's arrows scroll it a photo (its scroll sets the index). */
  const mobileGo = (dir: 1 | -1) => {
    const el = mobileGalRef.current;
    if (!el || galleryLen < 2) return;
    const next = (safeIdx + dir + galleryLen) % galleryLen;
    el.scrollTo({ left: next * el.clientWidth, behavior: "smooth" });
  };
  const thumbRowRef = useRef<HTMLDivElement>(null);
  /** v265: the phone gallery is hidden, or not yet back on her photo (below). */
  const phoneGalAway = useRef<boolean | undefined>(undefined);
  useEffect(() => {
    /* v243: keep the chosen thumbnail in view when the row scrolls (desktop). */
    const thumbInView = (behavior?: ScrollBehavior) => {
      const row = thumbRowRef.current;
      const thumb = row?.children[safeIdx] as HTMLElement | undefined;
      if (!row || !thumb || row.scrollWidth <= row.clientWidth) return;
      const left = thumb.offsetLeft - row.clientWidth / 2 + thumb.offsetWidth / 2;
      row.scrollTo({ left, behavior });
    };
    thumbInView("smooth");
    /* v265: a tablet turned upright, or a window made narrower, swaps the big
       photo and its thumbnails for the phone gallery. What was hidden comes back
       where it was last left: take it to the photo she's on, the one the dots
       mark. Until then the phone gallery's own scroll doesn't count. 64rem is
       Tailwind's lg, which moves with the browser's own font size. */
    const wide = window.matchMedia?.("(min-width: 64rem)");
    if (!wide?.addEventListener) return;
    const turned = () => {
      phoneGalAway.current = wide.matches;
      if (wide.matches) return thumbInView();
      const el = mobileGalRef.current;
      el?.scrollTo({ left: photoNow.current * el.clientWidth });
    };
    if (phoneGalAway.current === undefined) phoneGalAway.current = wide.matches;
    // Turned as the photo changed: this new listener would never hear of it.
    else if (phoneGalAway.current !== wide.matches) turned();
    wide.addEventListener("change", turned);
    return () => wide.removeEventListener("change", turned);
  }, [safeIdx]);
  const onVideo = safeIdx === videoIdx;
  /** The photo on show; on the video slide, the colour's first photo (the
      visual-search sheet's thumbnail uses it). */
  const mainImg = (onVideo ? activeImages[0] : activeImages[safeIdx])?.node;
  /** What the frame's backdrop is keyed on: the photo, or the video. */
  const frameUrl = onVideo ? galleryVideo?.src : mainImg?.url;

  /* Paint the gallery frame with the active shot's own backdrop, so the photo
     reads edge-to-edge instead of floating on the site's cream. Model shots and
     ghost shots resolve to different greys, hence per-image rather than fixed. */
  /* Indexed images resolve synchronously from the build-time table, so the
     frame is painted the right colour in the same render that swaps the image —
     no fetch, no fade. The async sampler only runs for images the table lacks. */
  const [sampled, setSampled] = useState<Backdrop | undefined>(undefined);
  /* Render reads the build-time table only. The runtime cache is warm on the
     server (the Worker isolate is reused between visitors) but empty in a
     fresh browser, so consulting it here made the server paint a colour the
     client's first render could not reproduce. */
  /* v262: the Long Sleeve's first three photos aren't in the table; their colour
     is read from the photo. Until it's in, or if it can't be read, the frame has
     the colour of the colourway's other photos rather than the site's cream. */
  const nearby = activeImages.map((im) => tableBackdrop(im.node.url)).find(Boolean);
  const backdrop = backdropCss(tableBackdrop(frameUrl) ?? sampled ?? nearby);
  useEffect(() => {
    const url = frameUrl;
    if (!url) return;
    /* After mount the runtime cache is safe: this runs only in the browser. */
    const hit = cachedBackdrop(url);
    if (hit) {
      setSampled(hit);
      return;
    }
    /* A video's backdrop is read off its own frames (GalleryVideoSlide, which
       paints its slide itself); the image sampler would download the clip. */
    if (onVideo) return;
    let live = true;
    sampleBackdrop(url).then((c) => {
      if (live) setSampled(c === DEFAULT_BACKDROP_PAIR ? undefined : c);
    });
    return () => {
      live = false;
    };
  }, [frameUrl, onVideo]);

  // Warm the next/previous shots so swiping doesn't flash the old colour.
  useEffect(() => {
    if (galleryLen < 2) return;
    [safeIdx + 1, safeIdx - 1].forEach((i) => {
      const j = (i + galleryLen) % galleryLen;
      const url = j === videoIdx ? undefined : activeImages[j]?.node.url;
      if (url && !cachedBackdrop(url)) void sampleBackdrop(url);
    });
  }, [safeIdx, galleryLen, activeImages, videoIdx]);

  /* The tap itself starts the clip: iOS in Low Power Mode only plays video
     from a user gesture, and the effect that follows the state change runs
     too late for that. Only the gallery on show (the other is display:none). */
  const toggleVideo = () => {
    const next = !videoPaused;
    setVideoPaused(next);
    document.querySelectorAll<HTMLVideoElement>("video[data-gallery-video]").forEach((v) => {
      if (!v.getClientRects().length) return;
      if (next) v.pause();
      else {
        v.muted = true;
        void v.play().catch(() => {});
      }
    });
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-white">
        <Header />
        <div className="container-px flex justify-center py-32">
          <Loader2 className="h-6 w-6 animate-spin text-[#888888]" />
        </div>
        <Footer />
      </div>
    );
  }

  /* v188: the loader 404s unknown handles, so this only shows if a refetch
     (a Ship-to switch to a market without the product) comes back empty. */
  if (!node) {
    return (
      <div className="min-h-screen bg-white">
        <Header />
        <div className="container-px py-32 text-center">
          <h1 className="font-serif text-3xl font-light text-[#0a0a0a]">Product not found</h1>
          <Link to="/" className="mt-6 inline-block text-[#555555] underline underline-offset-4">
            Back to shop
          </Link>
        </div>
        <Footer />
      </div>
    );
  }

  const colorOption = node.options.find((o) => /colou?r/i.test(o.name));
  const sizeOption = node.options.find((o) => /size/i.test(o.name));
  const hasSize = !sizeOption || !!currentSelected[sizeOption.name];
  /* Any option that is neither colour nor size — a scent, a version, a pack
     size. Accessories need this; without it such variants were unselectable. */
  const otherOptions = node.options.filter(
    (o) => o !== colorOption && o !== sizeOption && o.values.length > 1,
  );
  /* v264: the phone gallery's name for the router, which puts a row back where it
     was left, right after our own effects, and on the next page as well if that has
     the same row. With this it's the same row only for the same product, colour and
     Type: any other starts at its own first photo. */
  const photosOf = encodeURIComponent(
    [handle, galleryColour, ...otherOptions.map((o) => currentSelected[o.name])].join(" "),
  );

  const unitPrice = parseFloat(priceVariant?.price.amount ?? "0");
  const currency = priceVariant?.price.currencyCode ?? "GBP";
  const cur = (n: number) => display(n, currency);
  /* v239 (ads chat, 26 Nov 2026): never the compare-at price - today's price,
     or while Black Friday runs a bodysuit's price for one with today's struck
     (bfOne below; lib/livePrice uses the same sum everywhere else). */
  const bundleDeal = inBundleDeal(node.handle);
  /* Rating badge: only when the reviews themselves loaded (the section it
     links to needs them too). */
  const badgeCount = judgeme?.reviews.length ? reviewCount : 0;
  // v246: "Home / Bodysuits" on a bodysuit's page (Crumbs). v256: the same
  // test as the page's BreadcrumbList (head).
  const crumbBodysuit = showsBodysuitCrumb(node);
  const sizeGuide = resolveGuide(node.title);
  /* The shopper's size beside each letter ("S (8–10)", "S (US 4–6)") — see sizeLabels.ts. */
  const sizeLabelled =
    !!sizeOption && sizeOption.values.some((v) => sizeButtonLabel(node.handle, v, sizeSystem, sizeGuide.guideType));
  const sizeFitLabel = fitLabel(sizeGuide.guideType, sizeGuide.fitOverride);
  // Real supplier chart (by handle) beats the category guide; the hide list
  // beats everything.
  const productChart = chartForHandle(handle);
  const guideHidden = isGuideHidden(handle);
  /* v238 (brief): the add-ons' cup sizes and tape widths don't use the
     clothing guide - no Size Guide link, no fit line ("Choose by band size",
     "True to size") on their pages. */
  const addOnPage = isAddOn(handle);
  const showSizeGuide =
    !addOnPage && !guideHidden && (productChart != null || sizeGuide.guideType !== "none");

  /** True if this size can be bought in the chosen colour (any colour while a
      mixed bundle picks colours per pair). Since 14 Oct 2026 nothing sells
      past zero stock, so one colour's size can be sold out while the others
      aren't - the button has to say so before the shopper taps Add. */
  const sizeAvailable = (size: string) => {
    const colour = colorOption && !mixing ? currentSelected[colorOption.name] : undefined;
    return node.variants.edges.some(
      (v) =>
        v.node.availableForSale &&
        v.node.selectedOptions.some((o) => /size/i.test(o.name) && o.value === size) &&
        (!colour || v.node.selectedOptions.some((o) => o.name === colorOption!.name && o.value === colour)),
    );
  };

  const setOpt = (name: string, value: string) => {
    if (name === sizeOption?.name) reached("size", [node.handle]);
    setSelected({ ...currentSelected, [name]: value });
    setPreviewColour(undefined);
    if (name === sizeOption?.name) clarityEvent("size_selected"); // v270
  };

  const scrollToSizes = () => {
    sizesRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    setSizePulse(true);
    setTimeout(() => setSizePulse(false), 1200);
  };

  /* Multi-buy: which tier is chosen, and the units it puts in the bag (#1 is
     the main selection, #2/#3 their own colour/size).
     v231: while Black Friday runs, a bodysuit's cards are its three tiers
     (20 / 30 / 40%, lib/blackFriday) - also on the two bodysuits outside the
     Buy 2 deal. The free gifts stay with the Buy 2 products (lib/perks). */
  const blackFriday = blackFridayLive && inBlackFriday(node.handle);
  const duoPerks = inDuoDeal(node.handle);
  /* v244 (ads chat): every bodysuit page has the three bundle cards above Add
     to Bag, priced from the live offer (lib/bodysuitBundles): Black Friday,
     then December's second bodysuit half price (v238 had taken a bodysuit's
     cards down for December), then from 1 Jan the normal Multi-buy on the six
     bodysuits in it. Other Buy 2 products keep their Multi-buy box. */
  const bodysuitPage = isBodysuit(node.handle);
  const bundleOffer: BundleOffer | null = bodysuitPage
    ? blackFriday
      ? "bf"
      : decemberLive
        ? "december"
        : duoPerks
          ? "duo"
          : null
    : null;
  const multiBuy = bundleOffer !== null || (duoPerks && !bodysuitPage);
  const tiers = bundleOffer ? bundleTiers(bundleOffer) : MULTI_BUY_TIERS;
  const tier = tiers.find((t) => t.quantity === (multiBuy ? pack : 1)) ?? tiers[0];
  /** What checkout charges for these units at a tier: the live bodysuit offer's
      own maths, or the Buy 2 app's (per unit, rounded down). */
  const totalAt = (prices: number[], percent: number) =>
    bundleOffer ? bodysuitBundleTotal(bundleOffer, prices, percent) : tierTotal(prices, percent);
  /* v231: the Black Friday price for one, struck against today's price -
     never the compare-at (CMA) - with its rate beside it. */
  const bfOne = blackFriday ? bfTotal([unitPrice], BF_TIERS[0].percent) : null;
  /* Underwear bundle: 1, 3 or 5 pairs, all in this colour or mixed across
     the three styles (picks). Its £ amounts are UK prices, shown only when
     the shopper sees GBP, as bundleLabel does; elsewhere the tiles name the
     deal and the bag shows Shopify's own figure. */
  const bundle = inBundleDeal(node.handle);
  const mixing = bundle && pack > 1 && bundleMode === "mix";
  const bundlePriced = currency === "GBP" && activeCurrency === "GBP";
  // The pill under the price: both breaks, priced under the same rule as the tiles.
  const bundleLabel = bundleHeadline(bundlePriced ? "GBP" : "");
  /** Units the main button adds. */
  const count = bundle ? pack : tier.quantity;
  const short = (n: number) => cur(n).replace(/\.00$/, "");
  // Non-null past the "not found" return above.
  const self = product as ShopifyProduct;
  const globalSize = sizeOption ? currentSelected[sizeOption.name] : undefined;
  /** The bundle's styles in BUNDLE_DEAL order; this page's own data for this one. */
  const bundleStyles = bundle
    ? BUNDLE_DEAL.handles
        .map((h) => (h === node.handle ? self : bundleProducts.find((p) => p.node.handle === h)))
        .filter((p): p is ShopifyProduct => !!p)
    : [];
  type Unit = { p: ShopifyProduct; v: NonNullable<typeof variant> | undefined };
  const units: Unit[] = mixing
    ? picks.slice(0, pack).map((pk) => {
        const p = bundleStyles.find((s) => s.node.handle === pk.handle);
        const sz = pk.size ?? globalSize;
        return { p: p ?? self, v: p && sz ? bundleVariant(p, pk.colour, sz) : undefined };
      })
    : bundle
      ? Array.from({ length: pack }, () => ({ p: self, v: variant }))
      : [variant, ...extraVariants].slice(0, tier.quantity).map((v) => ({ p: self, v }));
  /** Unit prices for a tier: each chosen item's own price, the shown price until it resolves. */
  const tierUnitPrices = (t: MultiBuyTier) =>
    [variant, ...extraVariants]
      .slice(0, t.quantity)
      .map((u) => (u ? parseFloat(u.price.amount) : unitPrice));
  /** A bundle at these unit prices: £2.99 / £3.99 off each pair at 3 / 5 (bundleUnitOffGBP). */
  const bundleTotal = (prices: number[]) => {
    const full = prices.reduce((s, x) => s + x, 0);
    const off = bundlePriced ? prices.length * bundleUnitOffGBP(prices.length) : 0;
    return Math.round((full - off) * 100) / 100;
  };
  const payTotal = bundle
    ? bundleTotal(
        Array.from({ length: pack }, (_, i) =>
          units[i]?.v ? parseFloat(units[i].v.price.amount) : unitPrice,
        ),
      )
    : totalAt(tierUnitPrices(tier), tier.percent);
  /* The price the buttons and sticky bars quote. A bundle outside GBP has
     none: its discount is Shopify's market figure, shown in the bag. */
  const payLabel: string | null =
    bundle && count > 1 ? (bundlePriced ? short(payTotal) : null) : cur(payTotal);
  /* What the button still needs before it can add: the rest of a mixed
     bundle, then a size for every pair. */
  const pairsLeft = mixing ? Math.max(0, pack - picks.length) : 0;
  const sized = mixing ? picks.slice(0, pack).every((pk) => !!(pk.size ?? globalSize)) : hasSize;
  // A chosen colour and size that has sold out (after a colour switch) says
  // so on the button rather than in an error after the tap.
  const ctaNeed = pairsLeft
    ? `Pick ${pairsLeft} more`
    : !sized
      ? "Select a Size"
      : !mixing && variant && !variant.availableForSale
        ? "Sold Out — Choose Another Size"
        : null;
  /* v224 (lib/freeDelivery): pages that say "Free delivery on 2+ items" -
     everything but underwear, in the free-delivery countries. Underwear keeps
     the £60 line. */
  const freeFromTwo = inFreeDeliveryCountry(shipCountry.code) && !isUnderwear(node?.productType);
  /* v235: the delivery dates under Add to Bag (lib/deliveryEstimate). */
  const arrival = deliveryLines(shipCountry, ukDay);

  /* v244: the bag as it will be once this selection is in - the gift tiles
     and the add (addUnits) read it by PerkSync's own rule (lib/perks), and
     free delivery by the bag's (lib/freeDelivery), so they always agree. */
  const pendingLine = {
    variantId: "__selection",
    quantity: count,
    product: { node: { handle: node.handle, productType: node.productType ?? "" } },
  };
  const realBag = bagItems.filter((i) => !perkKindOf(i.variantId));
  const giftPlanAfter = (items: typeof bagItems) =>
    perkPlan([...items.filter((i) => !perkKindOf(i.variantId)), pendingLine]);
  /** The gifts the bag will have with `q` of this product added. v265: a bundle
      card asks with an empty bag - what its quantity earns by itself. */
  const giftsAt = (q: number, bag: typeof bagItems = realBag, now?: number) => {
    const pending = { ...pendingLine, quantity: q };
    const plan = perkPlan([...bag, pending], now);
    const t = tiers.find((x) => x.quantity === q) ?? { quantity: q, percent: 0 };
    const total = q === count ? payTotal : totalAt(tierUnitPrices(t), t.percent);
    const bagSubtotal = bag.reduce((s, i) => s + parseFloat(i.price.amount) * i.quantity, 0);
    return {
      delivery: freeFromTwo
        ? deliveryCount([...bag, pending]).freeByRule
        : total + bagSubtotal >= freeShippingThreshold(currency),
      washbag: plan.washBagFree,
    };
  };
  const giftsNow = giftsAt(count);
  /** v273: `q` of this product by themselves are sent free: 2 that count, 5
      pairs of underwear, or a total from the country's own free rate up. */
  const sentFree = (q: number, total: number) =>
    (inFreeDeliveryCountry(shipCountry.code) && deliveryCount([{ ...pendingLine, quantity: q }]).freeByRule) ||
    total >= freeShippingThreshold(currency);
  /** v273 (owner): one of them, under the name: "£34.99 · £39.97 with delivery". */
  const onePrice = bfOne ?? unitPrice;
  const one = { price: onePrice, currency, two: freeFromTwo, free: sentFree(1, onePrice) };
  /* v245: a locked tile picks the smallest bundle that unlocks it. */
  const unlockBy: GiftState["unlockBy"] = {};
  if (bundleOffer) {
    for (const k of ["delivery", "washbag"] as const) {
      if (giftsNow[k]) continue;
      const t = tiers.find((x) => giftsAt(x.quantity)[k]);
      if (t) {
        const n = bundleName(t.quantity);
        unlockBy[k] = { quantity: t.quantity, label: n.qty ? `${n.name} ${n.qty}` : n.name };
      }
    }
  }
  const gifts: GiftState = {
    ...giftsNow,
    deliveryNeeds: freeFromTwo ? "Unlocks at 2" : `Unlocks at ${shipThreshold}`,
    unlockBy,
  };

  /* v262 (ads chat): the phone buy bar shows the chosen colour's first photo as
     soon as a colour is picked. It used to stay on the first colour until a size
     was picked too. Bodysuit pages; the others keep that. */
  const barPhoto =
    (bodysuitPage && activeColour && colorImageMap.get(activeColour)?.[0]?.node.url) ||
    variantImageUrl ||
    node.images.edges[0]?.node.url;

  /* This exact selection (tier + variants) is what the main button last added
     and it is still in the bag: the sticky bar then just goes to checkout. */
  const unitsKey = `${count}:${units.map((u) => u.v?.id ?? "").join("|")}`;
  const inBag =
    addedKey === unitsKey &&
    units.length === count &&
    units.every(({ v }) => !!v && bagItems.some((i) => i.variantId === v.id));

  /** v273: the chosen selection with delivery, in both sticky bars. Their button leads
      to the bag or straight to checkout, so what the bag holds counts for the 2 as well. */
  const chosen = {
    price: payLabel === null ? null : payTotal,
    currency,
    free:
      sentFree(count, payTotal) ||
      (inFreeDeliveryCountry(shipCountry.code) &&
        deliveryCount(inBag ? realBag : [...realBag, pendingLine]).freeByRule),
  };
  /** Next to these signs ("AED 192.00 with delivery") narrow phones have no room for its photo. */
  const longSign = /^(CAD|NZD|CHF|SEK|NOK|DKK|AED|SAR)$/.test(activeCurrency);

  const choosePack = (q: number) => {
    setPack(q);
    // Items beyond the new tier are dropped, so a later tier starts as a copy of #1 again.
    setExtraSel((prev) => prev.slice(0, q - 1));
    setPicks((prev) => prev.slice(0, q));
    setPreviewColour(undefined);
  };

  /** Mixing starts from what's on screen: this style in this colour is pair 1. */
  const chooseMode = (m: BundleMode) => {
    setBundleMode(m);
    if (m === "mix" && picks.length === 0 && activeColour)
      setPicks([{ handle: node.handle, colour: activeColour }]);
    setPreviewColour(undefined);
  };

  const scrollToBuilder = () =>
    builderRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });

  /** Whether some purchasable variant has this option value, given a row's other picks. */
  const optAvailable = (sel: Record<string, string>, name: string, value: string) =>
    node.variants.edges.some(
      ({ node: v }) =>
        v.availableForSale &&
        v.selectedOptions.every((o) =>
          o.name === name ? o.value === value : !sel[o.name] || sel[o.name] === o.value,
        ),
    );

  /** What stops a row of the multi-buy panel being added, if anything. */
  const rowProblem = (i: number): string | null => {
    const u = units[i]?.v;
    const sel = i === 0 ? currentSelected : extraSels[i - 1];
    if (sizeOption && !sel[sizeOption.name]) return `Choose a size for item #${i + 1}`;
    if (!u) return `Item #${i + 1}: that colour and size don't go together — pick another`;
    if (!u.availableForSale) return `Item #${i + 1} is sold out in that colour and size`;
    return null;
  };

  /** Size chosen and every item resolves to a purchasable variant; tells the shopper if not. */
  const readyToAdd = (): boolean => {
    if (mixing) {
      if (pairsLeft) {
        scrollToBuilder();
        return false;
      }
      const unsized = picks.slice(0, pack).findIndex((pk) => !(pk.size ?? globalSize));
      if (unsized >= 0) {
        if (!globalSize) scrollToSizes();
        else toast.error(`Choose a size for pair ${unsized + 1}`, { position: "top-center" });
        return false;
      }
      const bad = units.findIndex(({ v }) => !v || !v.availableForSale);
      if (bad >= 0) {
        toast.error(
          units[bad].v
            ? `Pair ${bad + 1} is sold out in that size — choose another`
            : `Pair ${bad + 1}: that colour and size don't go together — choose another`,
          { position: "top-center" },
        );
        return false;
      }
      return true;
    }
    if (!hasSize) {
      scrollToSizes();
      return false;
    }
    if (!variant || !variant.availableForSale) {
      toast.error(
        variant
          ? "That colour and size is sold out — choose another."
          : "That colour and size don't go together — choose another.",
        { position: "top-center" },
      );
      return false;
    }
    // Buy 2 rows; a single-colour bundle is N of the variant checked above.
    const problem = multiBuy ? units.map((_, i) => rowProblem(i)).find(Boolean) : null;
    if (problem) {
      toast.error(problem, { position: "top-center" });
      return false;
    }
    return true;
  };

  /**
   * Adds every unit of the chosen tier and reports how far it got. Stops at the
   * first line Shopify refuses, so a retry never doubles what already went in.
   */
  /** `quiet`: Buy now - no add-on popup, the shopper is heading to checkout. */
  const addUnits = async (opts?: { quiet?: boolean }): Promise<"all" | "some" | "none"> => {
    // The bag keeps one line per variant: the same size/colour twice is one
    // line of 2. Different sizes/colours are separate lines - the Shopify
    // rule counts units per product, so every one still earns the rate.
    // A mixed bundle's pairs can come from all three underwear styles.
    const lines = new Map<string, { p: ShopifyProduct; v: NonNullable<typeof variant>; qty: number }>();
    for (const { p, v } of units) {
      if (!v) return "none";
      lines.set(v.id, { p, v, qty: (lines.get(v.id)?.qty ?? 0) + 1 });
    }
    if (!lines.size) return "none";
    /* The Buy 3 cards and the underwear's gift tiles promise the wash bag
       (lib/perks): adding that many brings it back if the shopper took it
       out of the bag earlier. */
    // v244: whatever the bag will qualify for once these are in, by the same
    // rule PerkSync and the gift tiles use (lib/perks).
    const after = giftPlanAfter(useCartStore.getState().items);
    if (after.washBagFree) {
      const cart = useCartStore.getState();
      cart.setPerkPrefs({
        perksDismissed: cart.perksDismissed.filter((k) => k !== "washbag"),
      });
    }
    const attributes =
      multiBuy
        ? [{ key: MULTI_BUY_ATTRIBUTE, value: String(count) }]
        : bundle && count > 1
          ? [{ key: BUNDLE_ATTRIBUTE, value: String(count) }]
          : undefined;
    let done = 0;
    for (const { p, v, qty } of lines.values()) {
      const added = await addItem({
        product: p,
        variantId: v.id,
        variantTitle: v.title,
        price: v.price,
        quantity: qty,
        selectedOptions: v.selectedOptions || [],
        attributes,
      }, opts);
      if (!added) return done ? "some" : "none";
      done++;
    }
    return "all";
  };

  const addFailed = (result: "some" | "none") =>
    toast.error(
      result === "some"
        ? "Only some of those went into your bag — please check it before checking out."
        : "We couldn't add that to your bag. Please try again.",
      { position: "top-center" },
    );

  const handleAdd = async () => {
    if (!readyToAdd()) return;
    const result = await addUnits();
    if (result !== "all") {
      setAddedKey(null);
      addFailed(result);
      return;
    }
    setAddedKey(unitsKey);
    toast.success(
      count === 1
        ? addedToBagText(useCartStore.getState()) // v224: with the offer while it's on
        : bundle
          ? `${count} pairs added — the bundle price shows in your bag`
          : bundleOffer === "december"
            ? `${tier.quantity} added to bag — the half-price saving applies at checkout`
            : tier.percent
              ? `${tier.quantity} added to bag — ${tier.percent}% off each applies at checkout`
              : `${tier.quantity} added to bag`,
      { position: "top-center" },
    );
  };

  /*
   * Sticky bar on phones. "Buy now" adds the chosen tier and goes straight to
   * checkout; once that selection is already in the bag it reads "Checkout"
   * and goes there without adding it again. Same new-tab pattern as the bag's
   * checkout (CartDrawer.handleCheckout): the tab opens synchronously inside
   * the tap, because mobile Safari blocks window.open after an await, and it
   * says what it's doing while the bag updates. Checkout shows the whole bag.
   */
  const handleBuyNow = async () => {
    if (buyingNow || !readyToAdd()) return;
    setBuyingNow(true);
    reached("checkout", [
      ...bagProducts(useCartStore.getState().items),
      ...units.map(({ p }) => p.node.handle),
    ]);
    // v218: phones and the in-app browsers stay in this tab (lib/checkoutTab).
    const sameTab = checkoutInSameTab();
    const win = sameTab ? null : window.open("", "_blank");
    if (win) {
      try {
        win.document.title = "Checkout";
        win.document.body.style.cssText =
          "font:15px -apple-system,system-ui,sans-serif;padding:32px;color:#0a0a0a";
        win.document.body.textContent = "Opening checkout…";
      } catch {
        // Not our document to write to - the blank tab still works.
      }
    }
    try {
      if (!inBag) {
        const result = await addUnits({ quiet: true });
        if (result !== "all") {
          win?.close();
          setAddedKey(null);
          addFailed(result);
          return;
        }
        setAddedKey(unitsKey);
      }
      // v214: Meta's checkout event (v220: CheckoutTap), with this add already in the bag.
      trackCheckoutTap();
      // The Buy 3 wash bag and the free delivery in the bag before checkout opens.
      const url = await checkoutLink();
      if (!url) {
        win?.close();
        toast.error(
          "We couldn't open checkout. Your items are in your bag — open it to check out.",
          { position: "top-center" },
        );
        return;
      }
      if (sameTab) {
        await openCheckoutHere(url);
        return;
      }
      if (win) win.location.href = url;
      else window.location.href = url;
    } catch {
      win?.close();
    } finally {
      setBuyingNow(false);
    }
  };


  // Desktop drag handlers — premium feel: track follows the pointer, then settles.
  const onPointerDown = (e: ReactPointerEvent) => {
    dragRef.current = { active: true, startX: e.clientX, moved: false };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e: ReactPointerEvent) => {
    if (!dragRef.current.active) return;
    const dx = e.clientX - dragRef.current.startX;
    if (Math.abs(dx) > 4) dragRef.current.moved = true;
    setDragX(dx);
  };
  const onPointerUp = () => {
    if (!dragRef.current.active) return;
    const dx = dragX;
    const moved = dragRef.current.moved;
    dragRef.current.active = false;
    setDragX(0);
    void moved;
    if (dx < -60 && galleryLen > 1) nextImg();
    else if (dx > 60 && galleryLen > 1) prevImg();
  };

  /* The multi-buy's items #2, #3 (#4): their own colour and size. Shared by
     the bodysuit bundle cards (v244) and the other products' Multi-buy box. */
  const itemRows =
    tier.quantity > 1 ? (
                  <div className="mt-3 space-y-2 rounded-card border border-[#e6e4e0] bg-[#faf9f7] p-3">
                    {Array.from({ length: tier.quantity }, (_, i) => {
                      const sel = i === 0 ? currentSelected : extraSels[i - 1];
                      const set = (name: string, value: string) => {
                        if (i === 0) {
                          setOpt(name, value);
                          return;
                        }
                        if (name === sizeOption?.name) reached("size", [node.handle]);
                        setExtraSel((prev) => {
                          const next = [...prev];
                          next[i - 1] = { ...(prev[i - 1] ?? {}), [name]: value };
                          return next;
                        });
                        // Show this item's colour in the gallery (#1's when they match).
                        const rowColour = colorOptName
                          ? { ...sel, [name]: value }[colorOptName]
                          : undefined;
                        setPreviewColour(rowColour && rowColour !== activeColour ? rowColour : undefined);
                      };
                      /* Small picture of this item in its colour, so the choice
                         shows right beside the picker on phones too (where the
                         gallery is scrolled out of view). Garment shot first:
                         it reads more clearly than a model at this size. */
                      const rowColour = colorOption && colorOption.values.length > 1
                        ? sel[colorOption.name]
                        : undefined;
                      const rowThumb = rowColour
                        ? indexedGhost(node.handle, rowColour, images.map((im) => im.node)) ??
                          colorImageMap.get(rowColour)?.[0]?.node.url
                        : undefined;
                      return (
                        <div key={i} className="flex flex-wrap items-center gap-2">
                          <span className="w-6 text-[11px] text-[#666666]">#{i + 1}</span>
                          {rowThumb && (
                            <img
                              src={shopifyImg(rowThumb, 120)}
                              alt=""
                              aria-hidden="true"
                              width={36}
                              height={36}
                              loading="lazy"
                              decoding="async"
                              className="h-9 w-9 shrink-0 object-contain"
                              style={{ background: backdropCss(tableBackdrop(rowThumb)) }}
                            />
                          )}
                          {node.options
                            .filter((o) => o.values.length > 1)
                            .map((o) => (
                              <select
                                key={o.name}
                                value={sel[o.name] ?? ""}
                                onChange={(e) => set(o.name, e.target.value)}
                                aria-label={`${o.name} for item ${i + 1}`}
                                className="h-9 rounded-control border border-[#8a8a8a] bg-white px-2 text-[12px] text-[#0a0a0a] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#0a0a0a]"
                              >
                                {!sel[o.name] && (
                                  <option value="" disabled>
                                    {o.name}
                                  </option>
                                )}
                                {o.values.map((v) => {
                                  const ok = optAvailable(sel, o.name, v);
                                  return (
                                    <option key={v} value={v} disabled={!ok}>
                                      {ok ? v : `${v} — sold out`}
                                    </option>
                                  );
                                })}
                              </select>
                            ))}
                        </div>
                      );
                    })}
                    {hasSize &&
                      (() => {
                        const problem = units.map((_, i) => rowProblem(i)).find(Boolean);
                        return problem ? (
                          <p role="alert" className="text-[11px] text-[#b00020]">
                            {problem}
                          </p>
                        ) : null;
                      })()}
                  </div>
    ) : null;

  return (
    <div className="min-h-screen bg-white">
      <Header />

      <main className="lg:grid lg:grid-cols-[1.3fr_1fr]">
        {/* Mobile: title block above the gallery — selectors then sit
            directly under the image, SKIMS-style */}
        <div className="px-5 pb-4 pt-6 lg:hidden">
          {/* Breadcrumb and rating share one fixed-height line directly
              above the title, so the badge arriving after the reviews load
              doesn't push the page down. v273 (owner): where the two don't
              fit side by side, the rating goes under the breadcrumb. Held in
              one line, it made the page wider than a phone, and Checkout in
              the bag slipped off the screen. */}
          <div className="flex min-h-[34px] flex-wrap items-center justify-between gap-x-3 gap-y-1">
            <Crumbs bodysuit={crumbBodysuit} linkClass="" />
            <RatingBadge average={reviewAvg} count={badgeCount} large />
          </div>
          {/* v243 (ads chat): DM Sans 28px 600 in normal case, price 22px 600. */}
          <h1 className={TITLE_CLASS}>{node.title}</h1>
          {bfOne !== null ? (
            <>
              <PriceWithDelivery {...one} className="mt-1.5">
                <span className="sr-only">Black Friday price </span>
                {cur(bfOne)}
                <span className="ml-2 text-[14px] font-normal text-[#6b6b6b] line-through">
                  <span className="sr-only">Today's price </span>
                  {cur(unitPrice)}
                </span>
              </PriceWithDelivery>
              <div className="mt-2.5">
                <span data-offer-pill="" className={`${OFFER_PILL} px-2.5 py-[3px] font-semibold`}>
                  Black Friday · {BF_TIERS[0].percent}% off
                </span>
              </div>
            </>
          ) : (
          <PriceWithDelivery {...one} className="mt-1.5">
            {cur(unitPrice)}
          </PriceWithDelivery>
          )}
          {bundleDeal && (
            <div className="mt-2.5">
              <span data-offer-pill="" className={`${OFFER_PILL} px-2.5 py-[3px] font-medium`}>
                {bundleLabel}
              </span>
            </div>
          )}
        </div>

        {/* ============ GALLERY — dominant, editorial ============ */}
        {/* v265: min-w-0, so that a long row of thumbnails scrolls inside its
            column instead of pushing Add to Bag off a small laptop's screen. */}
        <section
          className="relative min-w-0"
          style={{ background: backdrop }}
        >
          {/* Desktop: single immersive frame with subtle controls. v243 (ads
              chat): round 40px arrows, and a row of thumbnails under the photo
              inside the pinned area in place of the "1 / 6" counter. */}
          <div className="relative hidden lg:sticky lg:top-[88px] lg:flex lg:h-[calc(100vh-88px)] lg:flex-col">
          <div data-main-photo="" className="relative min-h-0 flex-1 overflow-hidden">
            <div
              className="absolute inset-0 flex touch-none"
              style={{
                cursor: dragRef.current.active ? "grabbing" : "grab",
                transform: `translateX(calc(${-safeIdx * 100}% + ${dragX}px))`,
                transition: dragRef.current.active
                  ? "none"
                  : "transform 450ms cubic-bezier(0.22, 1, 0.36, 1)",
              }}
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerCancel={onPointerUp}
            >
              {activeImages.map((im, i) => (
                <img
                  key={im.node.url + i}
                  src={shopifyImg(im.node.url, 1200)}
                  srcSet={shopifySrcSet(im.node.url, 2000)}
                  sizes="(min-width: 1024px) 55vw, 100vw"
                  alt={im.node.altText ?? node.title}
                  draggable={false}
                  className="h-full w-full shrink-0 select-none object-contain object-center"
                  loading={i === openedOn ? "eager" : "lazy"}
                  fetchPriority={i === openedOn ? "high" : undefined}
                  decoding="async"
                />
              ))}
              {galleryVideo && (
                <GalleryVideoSlide
                  video={galleryVideo}
                  warm={safeIdx >= videoIdx - 1}
                  paused={videoPaused}
                  onBlocked={blockVideo}
                  className="h-full w-full shrink-0"
                />
              )}
            </div>
            <ViewedBadge count={viewers} className="absolute left-4 top-4 z-10" />
            <div className="absolute right-5 top-5 flex flex-col items-center gap-3">
              <button
                aria-label={liked ? "Remove from favourites" : "Add to favourites"}
                onClick={() => toggleFav(handle)}
                className="text-[#0a0a0a] transition-opacity hover:opacity-60"
              >
                <Heart className={`h-[18px] w-[18px] ${liked ? "fill-[#0a0a0a]" : ""}`} strokeWidth={1.2} />
              </button>
              <button
                aria-label="Visual search — find similar pieces"
                title="Visual search"
                onClick={() => setVisualOpen(true)}
                className="text-[#0a0a0a] transition-opacity hover:opacity-60"
              >
                <ScanSearch className="h-[18px] w-[18px]" strokeWidth={1.2} />
              </button>
              <button
                aria-label="Share this piece"
                title="Share"
                onClick={onShare}
                className="text-[#0a0a0a] transition-opacity hover:opacity-60"
              >
                <Share2 className="h-[18px] w-[18px]" strokeWidth={1.2} />
              </button>
            </div>
            {galleryLen > 1 && (
              <>
                <RoundArrow
                  dir="prev"
                  aria-label="Previous image"
                  onClick={prevImg}
                  className="absolute left-4 top-1/2 z-10 -translate-y-1/2"
                />
                <RoundArrow
                  dir="next"
                  aria-label="Next image"
                  onClick={nextImg}
                  className="absolute right-4 top-1/2 z-10 -translate-y-1/2"
                />
              </>
            )}
            {/* Outside the drag strip: the strip captures the pointer, which
                would swallow this button's click. */}
            {onVideo && (
              <VideoToggle
                paused={videoPaused}
                onToggle={toggleVideo}
                className="absolute bottom-5 left-5"
              />
            )}
          </div>
          {galleryLen > 1 && (
            <div className="flex shrink-0 justify-center px-5 py-3">
              <div
                ref={thumbRowRef}
                role="group"
                aria-label="Product photos"
                className="no-scrollbar relative flex max-w-full gap-2 overflow-x-auto"
              >
                {activeImages.map((im, i) => (
                  <button
                    key={im.node.url + i}
                    type="button"
                    data-thumb=""
                    onClick={() => setImageIdx(i)}
                    aria-label={`Photo ${i + 1} of ${galleryLen}`}
                    aria-current={i === safeIdx ? "true" : undefined}
                    className={`h-[90px] w-[72px] shrink-0 overflow-hidden rounded-[4px] border transition-colors ${
                      i === safeIdx ? "border-[#0a0a0a]" : "border-transparent hover:border-[#0a0a0a]/30"
                    }`}
                  >
                    <img
                      src={shopifyImg(im.node.url, 160)}
                      alt=""
                      draggable={false}
                      loading="lazy"
                      decoding="async"
                      className="h-full w-full select-none object-cover"
                    />
                  </button>
                ))}
                {galleryVideo && (
                  <button
                    type="button"
                    data-thumb=""
                    onClick={() => setImageIdx(videoIdx)}
                    aria-label={`Video, ${galleryLen} of ${galleryLen}`}
                    aria-current={safeIdx === videoIdx ? "true" : undefined}
                    className={`relative h-[90px] w-[72px] shrink-0 overflow-hidden rounded-[4px] border transition-colors ${
                      safeIdx === videoIdx ? "border-[#0a0a0a]" : "border-transparent hover:border-[#0a0a0a]/30"
                    }`}
                  >
                    {(galleryVideo.poster ?? activeImages[0]?.node.url) && (
                      <img
                        src={shopifyImg((galleryVideo.poster ?? activeImages[0]?.node.url) as string, 160)}
                        alt=""
                        draggable={false}
                        loading="lazy"
                        decoding="async"
                        className="h-full w-full select-none object-cover"
                      />
                    )}
                    <span className="absolute inset-0 grid place-items-center">
                      <span className="grid h-7 w-7 place-items-center rounded-full bg-white/90 text-[#151515]">
                        <Play aria-hidden="true" className="ml-0.5 h-3.5 w-3.5" strokeWidth={1.75} />
                      </span>
                    </span>
                  </button>
                )}
              </div>
            </div>
          )}
          </div>

          {/* Mobile: swipeable snap gallery */}
          <ViewedBadge count={viewers} className="absolute left-3 top-3 z-10 lg:hidden" />
          <div className="pointer-events-none absolute right-4 top-4 z-10 flex flex-col items-center gap-3 lg:hidden">
            <button
              aria-label={liked ? "Remove from favourites" : "Add to favourites"}
              onClick={() => toggleFav(handle)}
              className="pointer-events-auto text-[#0a0a0a] transition-opacity hover:opacity-60"
            >
              <Heart className={`h-[18px] w-[18px] ${liked ? "fill-[#0a0a0a]" : ""}`} strokeWidth={1.2} />
            </button>
            <button
              aria-label="Visual search — find similar pieces"
              onClick={() => setVisualOpen(true)}
              className="pointer-events-auto text-[#0a0a0a] transition-opacity hover:opacity-60"
            >
              <ScanSearch className="h-[18px] w-[18px]" strokeWidth={1.2} />
            </button>
            <button
              aria-label="Share this piece"
              onClick={onShare}
              className="pointer-events-auto text-[#0a0a0a] transition-opacity hover:opacity-60"
            >
              <Share2 className="h-[18px] w-[18px]" strokeWidth={1.2} />
            </button>
          </div>
          {/* v243 (ads chat): 36px round arrows on phones too; swiping stays. */}
          <div className="relative lg:hidden">
          {galleryLen > 1 && (
            <>
              <RoundArrow
                dir="prev"
                size={36}
                aria-label="Previous image"
                onClick={() => mobileGo(-1)}
                className="absolute left-4 top-1/2 z-10 -translate-y-1/2"
              />
              <RoundArrow
                dir="next"
                size={36}
                aria-label="Next image"
                onClick={() => mobileGo(1)}
                className="absolute right-4 top-1/2 z-10 -translate-y-1/2"
              />
            </>
          )}
          <div
            ref={mobileGalRef}
            data-scroll-restoration-id={`photos-${photosOf}`}
            className="flex snap-x snap-mandatory overflow-x-auto"
            onScroll={(e) => {
              const el = e.currentTarget;
              if (phoneGalAway.current || !el.clientWidth) return;
              const idx = Math.round(el.scrollLeft / el.clientWidth);
              if (idx !== imageIdx) setImageIdx(idx);
            }}
          >
            {activeImages.map((im, i) => (
              <MobileSlide
                key={im.node.url + i}
                url={im.node.url}
                alt={im.node.altText ?? node.title}
                eager={i === openedOn}
                square={squareGallery}
                nearby={nearby}
              />
            ))}
            {galleryVideo && (
              <GalleryVideoSlide
                video={galleryVideo}
                warm={safeIdx >= videoIdx - 1}
                paused={videoPaused}
                onBlocked={blockVideo}
                className={`relative ${squareGallery ? "aspect-square" : "aspect-[3/4]"} w-full shrink-0 snap-center`}
              >
                <VideoToggle
                  paused={videoPaused}
                  onToggle={toggleVideo}
                  className="absolute bottom-3 left-3"
                />
              </GalleryVideoSlide>
            )}
          </div>
          {/* v278: right behind the row, which it puts on that photo. */}
          {openedOn > 0 && <ScriptOnce>{openRowScript(openedOn)}</ScriptOnce>}
          </div>
          {/* Dots sit on the page colour, not the photo's backdrop: the grey
              canvas must end exactly where the photo ends, or a close crop
              (legs cut at the frame edge) looks like she is floating above a
              grey band, and full-length shots read as further away. */}
          {galleryLen > 1 && (
            <div className="flex justify-center gap-1.5 bg-background py-3 lg:hidden">
              {Array.from({ length: galleryLen }, (_, i) => (
                <span
                  key={i}
                  className={`h-[5px] w-[5px] rounded-full ${i === safeIdx ? "bg-[#0a0a0a]" : "bg-[#0a0a0a]/20"}`}
                />
              ))}
            </div>
          )}
        </section>

        {/* ============ INFO — disciplined hierarchy ============ */}
        <section className="px-5 pb-14 pt-4 lg:px-14 lg:pb-20 lg:pt-12 xl:px-20">
          {/* v224: on phones a column whose order puts the button group (ad
              lines, Add to bag, promises) straight under the size picker and
              Multi-buy below it, so Add to bag is a scroll from landing. */}
          <div className="mx-auto flex w-full max-w-[480px] flex-col lg:mx-0 lg:block">
            <div className="hidden lg:block">
            {/* Breadcrumb and rating on one fixed-height line directly above
                the title (no jump when the reviews load); under each other
                where the column is too narrow (v273). */}
            <div className="flex min-h-[34px] flex-wrap items-center justify-between gap-x-4 gap-y-1">
              <Crumbs
                bodysuit={crumbBodysuit}
                linkClass="underline-offset-4 transition-colors hover:text-[#0a0a0a] hover:underline"
              />
              <RatingBadge average={reviewAvg} count={badgeCount} large />
            </div>

            {/* v256 (SEO brief 5.5): one <h1> in the page - the phone block's
                (Google reads pages as a phone). This one looks the same and is
                still the page's heading for screen readers on computers. */}
            <div role="heading" aria-level={1} className={TITLE_CLASS}>
              {node.title}
            </div>

            {bfOne !== null ? (
              <>
                <PriceWithDelivery {...one} className="mt-2">
                  <span className="sr-only">Black Friday price </span>
                  {cur(bfOne)}
                  <span className="ml-2.5 text-[15px] font-normal text-[#6b6b6b] line-through">
                    <span className="sr-only">Today's price </span>
                    {cur(unitPrice)}
                  </span>
                </PriceWithDelivery>
                <div className="mt-3">
                  <span data-offer-pill="" className={`${OFFER_PILL} px-3 py-1 font-semibold`}>
                    Black Friday · {BF_TIERS[0].percent}% off
                  </span>
                </div>
              </>
            ) : (
            <PriceWithDelivery {...one} className="mt-2">
              {cur(unitPrice)}
            </PriceWithDelivery>
            )}

            {bundleDeal && (
              <div className="mt-3">
                <span data-offer-pill="" className={`${OFFER_PILL} px-3 py-1 font-medium`}>
                  {bundleLabel}
                </span>
              </div>
            )}
            </div>

            {/* v243: the free-delivery and returns lines that sat here moved
                into the guarantee box under Add to Bag. */}

            {/* Underwear "Bundle & save" (v177, after Step One): how many
                pairs first, then one colour for all of them or a mix. */}
            {bundle && (
              <>
                <BundleTiles
                  name={`bundle-${node.handle}`}
                  value={pack}
                  onChange={choosePack}
                  price={(pairs) => {
                    // Outside GBP the deal is named, not priced (bundleLabel).
                    if (pairs > 1 && !bundlePriced) return { perPair: null, total: null, full: null };
                    const each = Math.round((unitPrice - bundleUnitOffGBP(pairs)) * 100) / 100;
                    const total = Math.round(each * pairs * 100) / 100;
                    // Struck against the single price only, never the compare-at.
                    const full = Math.round(unitPrice * pairs * 100) / 100;
                    return {
                      perPair: short(each),
                      total: pairs > 1 ? short(total) : null,
                      full: pairs > 1 && total < full ? cur(full) : null,
                    };
                  }}
                />
                {/* Free gifts the chosen bundle unlocks (lib/perks, v185). */}
                <PerkUnlocks
                  pairs={pack}
                  inBag={perkPlan(bagItems).bundlePairs}
                  tiers={BUNDLE_TIERS.map((t) => t.pairs)}
                  onChoose={choosePack}
                />
                {pack > 1 && (
                  <BundleModeToggle
                    name={`bundle-mode-${node.handle}`}
                    value={bundleMode}
                    onChange={chooseMode}
                  />
                )}
              </>
            )}

            {/* Colour (a mixed bundle picks colours pair by pair instead) */}
            {colorOption && !mixing && (
              // v242: the try-ons band's SHOP NOW scrolls back up to here.
              <div id="colour-picker" className="mt-8 scroll-mt-28">
                <p className="text-[12px] font-semibold uppercase tracking-[0.12em] text-[#0a0a0a]">
                  Colour
                  <span className="ml-2 normal-case tracking-normal text-[#888888]">
                    {currentSelected[colorOption.name]}
                  </span>
                </p>
                {/* v243: 36px swatches 10px apart; the chosen one gets a 2px
                    black ring outside a 2px white gap. */}
                <div className="mt-3 flex flex-wrap gap-2.5">
                  {colorOption.values.map((v) => {
                    const active = currentSelected[colorOption.name] === v;
                    return (
                      <button
                        key={v}
                        aria-label={v}
                        aria-pressed={active}
                        title={v}
                        onClick={() => setOpt(colorOption.name, v)}
                        className={`h-9 w-9 rounded-full border border-[#0a0a0a]/15 bg-cover transition-all ${
                          active
                            ? "ring-2 ring-[#0a0a0a] ring-offset-2 ring-offset-white"
                            : "hover:border-[#0a0a0a]/50"
                        }`}
                        // Shared with quick add (lib/swatch.ts): prints get a fabric
                        // crop, everything else its measured hex, then the name map.
                        style={colourSwatchStyle(
                          node,
                          colorOption.name,
                          v,
                          images.map((i) => i.node),
                        )}
                      />
                    );
                  })}
                </div>
              </div>
            )}

            {/* Size */}
            {sizeOption && (
              <div
                ref={sizesRef}
                className={`mt-7 rounded-card transition-shadow duration-500 ${sizePulse ? "ring-1 ring-[#0a0a0a] ring-offset-4" : ""}`}
              >
                <div className="flex items-center justify-between">
                  <p className="text-[12px] font-semibold uppercase tracking-[0.12em] text-[#0a0a0a]">
                    Size
                    {bundle && pack > 1 && (
                      <span className="ml-2 font-normal normal-case tracking-normal text-[#888888]">
                        {mixing ? "change any pair below" : `for all ${pack} pairs`}
                      </span>
                    )}
                  </p>
                  {showSizeGuide && (
                    <button
                      onClick={() => {
                        setSizeGuideOpen(true);
                        clarityEvent("size_guide_open"); // v270
                      }}
                      className="-my-2 inline-flex min-h-[44px] items-center gap-2 text-[14px] font-semibold text-[#0a0a0a] transition-opacity hover:opacity-60"
                    >
                      {/* v210: bigger, with a full-size tap target (owner's ask). */}
                      <Ruler aria-hidden="true" className="h-5 w-5 shrink-0" strokeWidth={1.75} />
                      <span className="underline underline-offset-4">Size Guide</span>
                    </button>
                  )}
                </div>
                {/* v250: a named size ("XXL (AUS-NZ 22–24)") is wider than a
                    third of a phone, so named sizes go two across (three on
                    wider screens), and on the smallest phones the bracket
                    moves under the letter rather than past the edge.
                    "S (8–10)" keeps three across (four), exactly as before. */}
                <div
                  data-size-grid=""
                  data-clarity-unmask="true"
                  className={`mt-3 grid gap-1.5 ${sizeLabelled ? (sizeSystem.named ? "grid-cols-2 sm:grid-cols-3" : "grid-cols-3 sm:grid-cols-4") : "grid-cols-5"}`}
                >
                  {sizeOption.values.map((v) => {
                    const active = currentSelected[sizeOption.name] === v;
                    const available = sizeAvailable(v);
                    const regional = sizeButtonLabel(node.handle, v, sizeSystem, sizeGuide.guideType);
                    return (
                      <button
                        key={v}
                        disabled={!available}
                        aria-label={available ? undefined : `${v}, sold out`}
                        onClick={() => setOpt(sizeOption.name, v)}
                        // v243: 14px 500 on a #D0D0D0 edge; chosen = black, white text.
                        className={`flex ${sizeSystem.named ? "min-h-10 flex-wrap gap-x-1 py-1" : "h-10"} items-center justify-center whitespace-nowrap rounded-control border px-1 text-[14px] font-medium transition-colors ${
                          active && available
                            ? "border-[#0a0a0a] bg-[#0a0a0a] text-white"
                            : active
                              ? "cursor-not-allowed border-[#0a0a0a] text-[#C4C4C4] line-through"
                              : available
                              ? "border-[#D0D0D0] text-[#0a0a0a] hover:border-[#0a0a0a]"
                              : "cursor-not-allowed border-[#EEEEEE] text-[#C4C4C4] line-through"
                        }`}
                      >
                        {v}
                        {regional && <span className={sizeSystem.named ? undefined : "ml-1"}>({regional})</span>}
                      </button>
                    );
                  })}
                </div>
                {sizeFitLabel && !addOnPage && (
                  <p className="mt-2.5 text-[10px] uppercase tracking-[0.12em] text-[#888888]">
                    {sizeFitLabel}
                  </p>
                )}
              </div>
            )}
            {otherOptions.map((opt) => (
              <div key={opt.name} className="mt-7">
                <p className="text-[12px] font-semibold uppercase tracking-[0.12em] text-[#0a0a0a]">{opt.name}</p>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {opt.values.map((v) => {
                    const active = currentSelected[opt.name] === v;
                    return (
                      <button
                        key={v}
                        onClick={() => setOpt(opt.name, v)}
                        className={`flex h-10 items-center justify-center rounded-control border px-4 text-[12px] transition-colors ${
                          active ? "border-[#0a0a0a] bg-[#0a0a0a] text-white" : "border-[#DDDDDD] text-[#0a0a0a] hover:border-[#0a0a0a]"
                        }`}
                      >
                        {v}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}

            {mixing && (
              <div ref={builderRef}>
                <BundleMixer
                  key={node.handle}
                  styles={bundleStyles}
                  current={node.handle}
                  pairs={pack}
                  picks={picks}
                  size={globalSize}
                  priced={bundlePriced}
                  doneNote={
                    bundlePriced
                      ? `Bundle complete: ${pack} pairs for ${payLabel}`
                      : "Bundle complete: the bundle price shows in your bag"
                  }
                  onPick={(h, colour) => {
                    setPicks((prev) => [...prev, { handle: h, colour }]);
                    // The gallery shows this style's colour when it's this page's style.
                    if (h === node.handle)
                      setPreviewColour(colour !== activeColour ? colour : undefined);
                  }}
                  onRemove={(i) => {
                    setPicks((prev) => prev.filter((_, j) => j !== i));
                    setPreviewColour(undefined);
                  }}
                  onSize={(i, s) =>
                    setPicks((prev) => prev.map((pk, j) => (j === i ? { ...pk, size: s } : pk)))
                  }
                  onUpdate={(i, next) => {
                    setPicks((prev) => prev.map((pk, j) => (j === i ? next : pk)));
                    if (next.handle === node.handle)
                      setPreviewColour(next.colour !== activeColour ? next.colour : undefined);
                  }}
                />
              </div>
            )}
            {bundle && (
              /* v246 (ads chat, 1 Dec 2026): no link - the Underwear
                 collection has gone for now (lib/focusStore). */
              <p className="mt-3 text-[12px] text-[#555555]">
                Mix and match across our briefs and thongs. The price updates in your bag.
              </p>
            )}

            {/* v244 (ads chat, after Smooche): the bundles, then the free gifts
                they unlock, between Size and Add to Bag on every bodysuit page
                (components/site/BodysuitBundles, lib/bodysuitBundles). */}
            {bundleOffer && (
              <div data-bundles="" className="mt-8 max-lg:order-1">
                <BundleCards
                  name={`bundles-${node.handle}`}
                  pill={BUNDLE_PILL[bundleOffer]}
                  options={tiers.map((t) => {
                    const prices = tierUnitPrices(t);
                    const full = Math.round(prices.reduce((s, p) => s + p, 0) * 100) / 100;
                    const total = totalAt(prices, t.percent);
                    const saving = Math.round((full - total) * 100) / 100;
                    return {
                      quantity: t.quantity,
                      ...bundleName(t.quantity),
                      total: cur(total),
                      full: saving > 0 ? cur(full) : null,
                      saving: saving > 0 ? cur(saving) : null,
                      // By the page's own day, so the server's cards and the first ones here match.
                      free: giftsAt(t.quantity, [], Date.parse(ukDay)),
                      paysDelivery: sentFree(t.quantity, total) ? null : { price: total, currency },
                    };
                  })}
                  value={tier.quantity}
                  onChange={choosePack}
                />
                {itemRows}
                <p className="mt-2 text-[11px] text-[#666666]">{bundleNote(bundleOffer)}</p>
                <FreeGifts gifts={gifts} onUnlock={choosePack} className="mt-6" />
              </div>
            )}

            {/* Add to bag / Select a size - the boldest thing on the page:
                full-width, solid --cta fill. Grey while a mixed bundle still
                has pairs to pick (Step One does the same); a tap scrolls to
                the builder. v243 (ads chat): the arrives-by line (then the ad
                lines) and the guarantee box follow it, on phones too. v244:
                on bodysuit pages the bundles and gifts come first, and
                December's own line above the button is gone - the bundle
                cards' pill and prices say it. */}
            <div className="mt-7 max-lg:order-1">
            <button
              ref={atcRef}
              data-atc=""
              data-clarity-unmask="true"
              onClick={handleAdd}
              disabled={adding}
              className={`flex h-14 w-full items-center justify-center rounded-control text-[13px] font-semibold uppercase tracking-[0.16em] text-white shadow-[0_10px_24px_-12px_rgba(0,0,0,0.55)] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0a0a0a] disabled:opacity-60 ${
                pairsLeft ? "bg-[#6b6b6b] hover:bg-[#555555]" : "bg-cta hover:bg-cta-hover"
              }`}
            >
              {adding ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : pairsLeft ? (
                `Pick ${pairsLeft} more pair${pairsLeft === 1 ? "" : "s"}`
              ) : ctaNeed ? (
                ctaNeed
              ) : count > 1 ? (
                bundle ? (
                  <>
                    Add {count} pairs{payLabel && <> — {payLabel}</>}
                  </>
                ) : (
                  <>
                    Add {count} to Bag — {payLabel}
                  </>
                )
              ) : (
                <>Add to Bag — {blackFriday ? payLabel : cur(unitPrice)}</>
              )}
            </button>
            {/* v235 (owner's brief): when it arrives, as dates - the same
                line as the bag's (lib/deliveryEstimate), from today's UK date.
                v273: a little smaller under 390px, so it's one line whatever the dates. */}
            {arrival && (
              <div className="mt-3 space-y-0.5 text-center text-[length:clamp(11px,3.08vw,12px)] leading-relaxed text-[#555555]">
                <p>{arrival.arrives}</p>
                {arrival.christmas && <p>{arrival.christmas}</p>}
              </div>
            )}
            {/* v223: this product's ad lines (AD_LINES). v243: under the
                arrives-by line ("Jeans and a nice top, sorted." on the Long Sleeve). */}
            {AD_LINES.has(node.handle) && (
              <div data-ad-lines="" className="mt-2 space-y-0.5 text-center text-[12px] leading-relaxed text-[#555555]">
                {AD_LINES.get(node.handle)?.map((line, i) => (
                  <p key={line} className={i === 0 ? "font-medium text-[#0a0a0a]" : undefined}>
                    {line}
                  </p>
                ))}
              </div>
            )}
            </div>

            {/* v243 (ads chat): the guarantee box, 12px under the arrives-by
                line - returns in our policy's own words, the delivery line
                this page already used, and the ways to pay. */}
            <div className="max-lg:order-1">
              <GuaranteeBox
                handle={node.handle}
                title={node.title}
                delivery={delivery.note(freeFromTwo)}
                tracked={bodysuitPage}
                refunds={bodysuitPage}
                className="mt-3"
              />
            </div>

            {/* v238: "Complete the look" - the two add-ons, on every bodysuit
                page, under Add to Bag (components/site/AddOns). */}
            {isBodysuit(node.handle) && (
              <div className="mt-6 max-lg:order-1">
                <AddOnRow
                  heading="Complete the look"
                  place="page"
                  initial={loaded.addOns ?? undefined}
                />
              </div>
            )}

            {/* v244: on bodysuit pages the Tracked delivery promise (their only
                badge) is the guarantee box's last line instead. */}
            {!bodysuitPage && (
              <div className="max-lg:order-1">
                <TrustBadges handle={node.handle} title={node.title} productType={node.productType ?? ""} />
              </div>
            )}

            {/* v243 (ads chat): Multi-buy sits under the guarantee box on every
                screen (phones already had it below the button group). */}
            {/*
              Multi-buy power cards (v158). True and plain: each tier's price
              is what checkout charges under the Shopify automatic rule
              (MULTI_BUY_TIERS), the struck figure is the same items at full
              price, the "Save £X" is the difference, and there is no timer,
              no "deal ends" and no popularity badge we can't back with order
              data.
            */}
            {multiBuy && !bundleOffer && (
              <div className="max-lg:order-2">
                <MultiBuySelector
                  name={`multibuy-${node.handle}`}
                  tiers={tiers}
                  value={tier.quantity}
                  onChange={choosePack}
                  price={(t) => {
                    const prices = tierUnitPrices(t);
                    const full = prices.reduce((s, p) => s + p, 0);
                    const total = totalAt(prices, t.percent);
                    return {
                      total: cur(total),
                      full: t.percent ? cur(full) : null,
                      saving: t.percent ? cur(Math.round((full - total) * 100) / 100) : null,
                    };
                  }}
                  freeShipping={(t) =>
                    totalAt(tierUnitPrices(t), t.percent) >= freeShippingThreshold(currency)
                  }
                  freeDeliveryFromTwo={freeFromTwo}
                  deliveryAmount={delivery.amount}
                  paysDelivery={(t) => {
                    const total = totalAt(tierUnitPrices(t), t.percent);
                    return sentFree(t.quantity, total) ? null : { price: total, currency };
                  }}
                  perks={duoPerks}
                  blackFridayEnds={blackFriday ? BF_ENDS : undefined}
                />
                {itemRows}
                <p className="mt-2 text-[11px] text-[#666666]">
                  {blackFriday
                    ? "Mix any bodysuits: 2 or more count together. The saving applies automatically at checkout."
                    : "Any sizes or colours of this product — the saving applies automatically at checkout."}
                </p>
              </div>
            )}

            {/* Tabs */}
            <div className="mt-10 max-lg:order-3">
              <div className="flex gap-8 border-b border-[#EBEBEB] md:gap-10">
                {(
                  [
                    { id: "details", label: "Details" },
                    { id: "fit", label: "Fit & Fabric" },
                    { id: "shipping", label: "Shipping & Returns" },
                  ] as const
                ).map((tb) => (
                  <button
                    key={tb.id}
                    onClick={() => setTab(tb.id)}
                    className={`-mb-px border-b-2 pb-3.5 text-[14px] font-semibold uppercase tracking-[0.08em] transition-colors md:text-[15px] ${
                      tab === tb.id
                        ? "border-[#0a0a0a] text-[#0a0a0a]"
                        : "border-transparent text-[#8a8a8a] hover:text-[#0a0a0a]"
                    }`}
                  >
                    {tb.label}
                  </button>
                ))}
              </div>
              {/* v244 (ads chat): all three panels share one grid cell - the
                  ones not chosen hidden (visibility, aria-hidden) - so the box
                  is always as tall as the tallest and switching tabs moves
                  nothing below it. */}
              <div data-tab-panels="" className="grid pt-5 text-[13px] leading-[1.85] text-[#555555]">
                <div
                  data-tab-panel="details"
                  aria-hidden={tab !== "details"}
                  className={`col-start-1 row-start-1 min-w-0 ${tab === "details" ? "" : "invisible"}`}
                >
                {(() => {
                    /* Structured HTML when the description has it (every page
                       rewritten since September does); plain text otherwise. */
                    const html = safeDescriptionHtml(node.descriptionHtml);
                    if (!(html && hasStructure(html))) return (
                      <p className="whitespace-pre-line">
                        {node.description?.trim() ||
                          "Smooths and supports without digging in — and disappears under whatever you put on top."}
                      </p>
                    );
                    /* Mobile: long stories (more than hook + one paragraph)
                       collapse behind "Read more"; the Details bullets always
                       show. The fit note lives in the Fit & Fabric tab. */
                    const { intro, introParagraphs, sections } = descriptionParts(html);
                    const collapsible = introParagraphs > 2;
                    return (
                      <div className="[&_h3]:mt-6 [&_h3]:mb-2 [&_h3]:text-[11px] [&_h3]:font-semibold [&_h3]:uppercase [&_h3]:tracking-[0.14em] [&_h3]:text-[#0a0a0a] [&_p]:mt-3 [&_p:first-child]:mt-0 [&_p:first-child]:text-[#0a0a0a] [&_ul]:mt-2 [&_ul]:list-disc [&_ul]:space-y-1 [&_ul]:pl-4 [&_li]:marker:text-[#bbbbbb] [&_strong]:font-medium [&_strong]:text-[#0a0a0a]">
                        <div
                          className={collapsible && !readMore ? "[&>p:nth-of-type(n+3)]:hidden md:[&>p:nth-of-type(n+3)]:block" : ""}
                          dangerouslySetInnerHTML={{ __html: intro }}
                        />
                        {collapsible && (
                          <button
                            type="button"
                            onClick={() => setReadMore((v) => !v)}
                            aria-expanded={readMore}
                            className="mt-3 text-[11px] font-medium uppercase tracking-[0.14em] text-[#0a0a0a] underline underline-offset-4 md:hidden"
                          >
                            {readMore ? "Read less" : "Read more"}
                          </button>
                        )}
                        {/* Details bullets as a ticked checklist on a shaded
                            panel (.ticklist in styles.css). role="list" is
                            added to the already-sanitised markup so Safari
                            still announces a list once the bullets are gone. */}
                        {sections && (
                          <div
                            className="ticklist mt-6 rounded-card bg-zone px-5 py-4 [&_h3:first-child]:mt-0 [&_ul]:space-y-1.5"
                            dangerouslySetInnerHTML={{
                              __html: sections.replace(/<ul>/g, '<ul role="list">'),
                            }}
                          />
                        )}
                      </div>
                    );
                  })()}
                </div>
                <div
                  data-tab-panel="fit"
                  aria-hidden={tab !== "fit"}
                  className={`col-start-1 row-start-1 min-w-0 space-y-3 ${tab === "fit" ? "" : "invisible"}`}
                >
                    {/* The product's own fabric and fit note (was one generic
                        "seamless knit with four-way stretch" line for every
                        product, which was untrue for satin, cotton, lace, silk). */}
                    {(() => {
                      const fabric = fabricLine(node.descriptionHtml);
                      const note = fitNote(node.descriptionHtml);
                      return (
                        <>
                          {fabric && (
                            <p>
                              <span className="font-medium text-[#0a0a0a]">Fabric: </span>
                              {fabric.charAt(0).toUpperCase() + fabric.slice(1)}.
                            </p>
                          )}
                          <p>
                            {note && note.heading !== "How to use" ? (
                              <>
                                <span className="font-medium text-[#0a0a0a]">Fit: </span>
                                {note.text}
                              </>
                            ) : sizeGuide.guideType !== "none" ? (
                              SIZE_GUIDES[sizeGuide.guideType].fitNote
                            ) : (
                              "One size — designed to fit all."
                            )}
                          </p>
                        </>
                      );
                    })()}
                </div>
                <div
                  data-tab-panel="shipping"
                  aria-hidden={tab !== "shipping"}
                  className={`col-start-1 row-start-1 min-w-0 space-y-3 ${tab === "shipping" ? "" : "invisible"}`}
                >
                    <p>
                      {delivery.amount
                        ? `Delivery to ${shipDest} is ${delivery.amount}, free on ${freeFromTwo ? "2+ items (excludes underwear), or on " : ""}orders ${delivery.limit}.`
                        : freeFromTwo
                          ? `Free delivery to ${shipDest} on 2+ items (excludes underwear), or on orders ${delivery.limit}.`
                          : `Free shipping to ${shipDest} on orders ${delivery.limit}.`}
                      {/* v236: the same dates as under Add to Bag, not the
                          "1 – 3 + 3 – 6 business days" sum - the rule in words
                          stays on the shipping page and in the FAQ (v235). */}
                      {arrival && ` ${arrival.arrives}.`}
                      {arrival?.christmas && ` ${arrival.christmas}.`}
                    </p>
                    <p>
                      {isFinalSale(node.handle)
                        ? "For hygiene reasons this is final sale: it can't be returned or exchanged unless it's faulty or not what you ordered."
                        : isHygieneItem(node.handle, node.title)
                          ? `${HYGIENE_TITLE}: ${HYGIENE_DETAIL.charAt(0).toLowerCase()}${HYGIENE_DETAIL.slice(1)}`
                          : "30-day returns — items must be unworn with tags attached."}
                    </p>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* ============ REAL TRY-ONS (v242) ============
          Creator videos in a full-width band straight after the product
          block, bodysuit pages only (components/site/CreatorVideos). This
          product's SHOP NOW picks her first colour and scrolls up to the
          colour picker; another bodysuit's goes to its page. */}
      {bandVideos.length > 0 && (
        <CreatorBand
          videos={bandVideos}
          place="page"
          currentHandle={node.handle}
          colourOptions={colorOption?.values}
          onShopColour={(c) => {
            if (colorOption?.values.includes(c)) setOpt(colorOption.name, c);
            // A beat later, so a closing viewer has given the page its scroll back.
            setTimeout(
              () => document.getElementById("colour-picker")?.scrollIntoView({ behavior: "smooth", block: "center" }),
              60,
            );
          }}
        />
      )}

      {/* ============ PRODUCT STORY (Smooche-style long form) ============ */}
      <ProductStory
        handle={node.handle}
        title={node.title}
        descriptionHtml={node.descriptionHtml}
        colour={activeColour}
        imageUrls={images.map((i) => i.node.url)}
        country={shipCountry}
        sized={!addOnPage && !/accessor|mask|adhesive/i.test(`${node.productType ?? ""} ${node.title}`)}
        sizeGuide={!addOnPage}
        reviews={judgeme?.reviews ?? []}
        productType={node.productType ?? ""}
      />

      {/* ============ RAIL ============
          One row only (Joshua, 28 Sept 2026): "Similar Styles" removed.
          v246 (ads chat, 1 Dec 2026, "focus the store"): on every product
          page it's the Bodysuits collection (lib/focusProducts) - Shopify's
          recommendations and the 30-piece search across the categories
          brought in what was unlisted. */}
      <Rail
        title="We Think You'd Like"
        queryKey={[...focusBodysuitsQuery.queryKey]}
        queryFn={focusBodysuitsQuery.queryFn}
        excludeHandle={handle}
        blackFriday={blackFridayLive}
      />

      {/* ============ REVIEWS ============
          v240 (ads chat, 28 Nov 2026): only once the product has a published
          review - no heading, "No reviews yet" or "Write a review" before
          then (buyers get Judge.me's review email after delivery). From the
          first review it shows exactly as before. */}
      {reviewCount > 0 && (judgeme?.reviews.length ?? 0) > 0 && (
        <Reviews
          reviews={judgeme?.reviews ?? []}
          average={reviewAvg}
          count={reviewCount}
          loading={reviewsLoading}
          productGid={node.id}
        />
      )}

      <Footer />
      {/* Room for the sticky bar, so it never covers the end of the footer. */}
      <div aria-hidden="true" style={{ height: "var(--buy-bar-h, 0px)" }} />

      {/* Sticky buy bar, phones: thumbnail, the price of the chosen tier and
          straight to checkout. Offscreen it is inert, so it can't take focus. */}
      <div
        ref={mobileBarRef}
        inert={!barVisible}
        // v218: just above the cookie banner while it's up (CookieConsent sets
        // these), so the banner never covers Add to bag / Buy now.
        style={{
          bottom: "var(--cookie-banner-h, 0px)",
          paddingBottom: "var(--cookie-banner-safe, env(safe-area-inset-bottom))",
        }}
        className={`fixed inset-x-0 bottom-0 z-40 border-t border-[#EBEBEB] bg-white transition-transform duration-300 md:hidden ${
          barVisible ? "translate-y-0" : "translate-y-full"
        }`}
      >
        {/* v273 (owner): "£39.97 with delivery" in place of the price, on one line. So
            narrow phones get a little more room for it: smaller gaps, a narrower
            button, and under 360px (390px with a long currency sign) no photo. */}
        <div className="flex min-h-[72px] items-center gap-3 px-4 py-2.5 max-[409px]:gap-2">
          {barPhoto && (
            <img
              data-bar-photo=""
              src={shopifyImg(barPhoto, 160)}
              alt=""
              width={40}
              height={52}
              loading="lazy"
              decoding="async"
              className={`h-[52px] w-10 shrink-0 rounded-md object-cover object-[center_top] ${
                longSign ? "max-[389px]:hidden" : "max-[359px]:hidden"
              }`}
            />
          )}
          <div className="@container min-w-0 flex-1">
            <p className="truncate text-[12px] font-medium uppercase tracking-[0.06em] text-[#0a0a0a]">
              {node.title}
            </p>
            <BarPrice {...chosen}>
              {payLabel ?? `${count} pairs`}
              {payLabel && count > 1 && (
                <span className="text-[12px] font-normal text-[#555555]">
                  {" "}
                  · {count} {bundle ? "pairs" : "items"}
                </span>
              )}
            </BarPrice>
          </div>
          <button
            onClick={handleBuyNow}
            disabled={adding || buyingNow}
            aria-label={
              ctaNeed
                ? undefined
                : inBag
                  ? "Go to checkout"
                  : `Buy now: add ${count === 1 ? "this item" : `${count} ${bundle ? "pairs" : "items"}`} to your bag and go to checkout`
            }
            className={`flex h-12 min-w-[120px] shrink-0 items-center justify-center rounded-control px-5 max-[409px]:px-3.5 text-[12px] font-semibold uppercase tracking-[0.14em] text-white transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0a0a0a] disabled:opacity-60 ${
              pairsLeft ? "bg-[#6b6b6b] hover:bg-[#555555]" : "bg-cta hover:bg-cta-hover"
            }`}
          >
            {buyingNow ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : ctaNeed ? (
              ctaNeed
            ) : inBag ? (
              "Checkout"
            ) : (
              "Buy now"
            )}
          </button>
        </div>
      </div>

      {/* Sticky purchase bar, tablet and desktop */}
      <div
        ref={desktopBarRef}
        inert={!barVisible}
        className={`fixed inset-x-0 bottom-0 z-40 hidden border-t border-[#EBEBEB] bg-white transition-transform duration-300 md:block ${
          barVisible ? "translate-y-0" : "translate-y-full"
        }`}
      >
        <div className="container-px flex items-center justify-between gap-4 py-3">
          <div className="min-w-0">
            <p className="truncate text-[12px] font-medium uppercase tracking-[0.06em] text-[#0a0a0a]">
              {node.title}
            </p>
            <BarPrice {...chosen}>
              {payLabel ?? `${count} pairs`}
              {payLabel && count > 1 && (
                <span className="text-[12px] font-normal text-[#555555]">
                  {" "}
                  · {count} {bundle ? "pairs" : "items"}
                </span>
              )}
            </BarPrice>
          </div>
          <button
            onClick={handleAdd}
            disabled={adding}
            className={`flex h-12 shrink-0 items-center justify-center rounded-control px-8 text-[12px] font-semibold uppercase tracking-[0.14em] text-white transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0a0a0a] disabled:opacity-60 ${
              pairsLeft ? "bg-[#6b6b6b] hover:bg-[#555555]" : "bg-cta hover:bg-cta-hover"
            }`}
          >
            {ctaNeed ?? "Add to Bag"}
          </button>
        </div>
      </div>

      {/* Visual search — pieces similar to this one */}
      <Sheet open={visualOpen} onOpenChange={setVisualOpen}>
        <SheetContent
          side="right"
          className="flex w-full flex-col gap-0 border-l border-[#EBEBEB] bg-white p-0 sm:max-w-md"
        >
          <SheetTitle className="sr-only">Visual search</SheetTitle>
          <div className="flex items-center gap-4 border-b border-[#EBEBEB] px-5 py-4">
            {mainImg && (
              <img
                src={shopifyImg(mainImg.url, 160)}
                alt=""
                loading="lazy"
                decoding="async"
                className="h-14 w-11 shrink-0 object-cover object-[center_top]"
              />
            )}
            <div>
              <p className="text-[10px] uppercase tracking-[0.2em] text-[#888888]">
                Visual Search
              </p>
              <p className="mt-1 text-[12px] font-medium uppercase tracking-[0.06em] text-[#0a0a0a]">
                Similar to this piece
              </p>
            </div>
          </div>
          <div className="flex-1 overflow-y-auto px-5 pb-10 pt-5">
            <VisualSearchResults
              recommendations={recommendations}
              excludeHandle={handle}
              onNavigate={() => setVisualOpen(false)}
            />
          </div>
        </SheetContent>
      </Sheet>

      {showSizeGuide && (
        <SizeGuide
          open={sizeGuideOpen}
          onOpenChange={setSizeGuideOpen}
          guideType={sizeGuide.guideType}
          fitOverride={sizeGuide.fitOverride}
          productChart={productChart}
          handle={node.handle}
        />
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Recommendation rail — SKIMS-style: centred title, pagination,       */
/* hairline-divided row of quiet product cards.                        */
/* ------------------------------------------------------------------ */

function RailCard({ p, blackFriday = false }: { p: ShopifyProduct; blackFriday?: boolean }) {
  const display = useDisplayPrice();
  const favHandles = useFavorites((s) => s.handles);
  const toggleFav = useFavorites((s) => s.toggle);
  const liked = favHandles.includes(p.node.handle);
  const img = p.node.images.edges[0]?.node;
  const price = p.node.priceRange.minVariantPrice;
  /* v234: while Black Friday runs a bodysuit's card shows its price for one,
     struck against today's price - never the compare-at - as on its page. */
  const bfPrice =
    blackFriday && inBlackFriday(p.node.handle)
      ? display(bfTotal([parseFloat(price.amount)], BF_TIERS[0].percent), price.currencyCode)
      : null;
  const label = inferCollection(p.node.title).label;
  /* Garment first, model on hover (Joshua, 29 Sept 2026). The gallery index
     knows which shots are garment ("g") and which are on-model ("m") per
     colour: take the colour whose model shot is this card's hero image, so
     the two images are always the same colour. No garment shot -> model only. */
  const fileOf = (u: string) => u.split("/").pop()!.split("?")[0];
  const heroFile = img ? fileOf(img.url) : "";
  const index = GALLERY_INDEX[p.node.handle] ?? {};
  // 1) the colour whose shots include this card's hero image;
  // 2) else the colour of the first variant (what the card shows by default);
  // 3) else no garment - never pair a garment with a model in another colour.
  const firstColour = p.node.variants?.edges?.[0]?.node.selectedOptions?.find((o) => /colou?r/i.test(o.name))?.value;
  const match =
    Object.values(index).find((e) => e.m.includes(heroFile) || e.g.includes(heroFile)) ??
    (firstColour ? index[firstColour] : undefined);
  const garmentFile = match?.g[0];
  const garmentUrl = garmentFile ? `https://cdn.shopify.com/s/files/1/0988/0738/2311/files/${garmentFile}` : undefined;
  const garmentBg = tableBackdrop(garmentUrl);
  return (
    <div className="flex min-w-[70vw] snap-start flex-col sm:min-w-[42vw] lg:w-[calc((100%-80px)/6)] lg:min-w-0 lg:flex-none">
      <Link
        to="/product/$handle"
        params={{ handle: p.node.handle }}
        className="group relative flex h-52 items-center justify-center overflow-hidden rounded-[18px] bg-[#F6F3EF] md:h-60"
        style={garmentUrl && garmentBg ? { background: backdropCss(garmentBg) } : undefined}
      >
        {img && (
          <img
            src={shopifyImg(img.url, 700)}
            alt={img.altText ?? p.node.title}
            loading="lazy"
            className={`h-full w-full object-cover object-[center_top] transition-[opacity,transform] duration-500 ease-out ${
              garmentUrl ? "absolute inset-0 opacity-0 group-hover:scale-[1.03] group-hover:opacity-100" : "group-hover:scale-[1.03]"
            }`}
          />
        )}
        {garmentUrl && (
          <img
            src={shopifyImg(garmentUrl, 700)}
            alt={`${p.node.title} flat`}
            loading="lazy"
            className="relative h-full w-full object-contain p-3 transition-opacity duration-500 ease-out group-hover:opacity-0"
          />
        )}
      </Link>
      <div className="flex items-start justify-between gap-3 px-1 pb-7 pt-3">
        <Link to="/product/$handle" params={{ handle: p.node.handle }} className="block">
          <p className="text-[10px] uppercase tracking-[0.14em] text-[#888888]">{label}</p>
          <p className="mt-1 text-[12px] font-medium uppercase tracking-[0.06em] text-[#0a0a0a]">
            {p.node.title}
          </p>
          {/* relative: keeps the screen-reader labels inside the scrolling
              strip (unpositioned, they widen the whole phone page). */}
          <p data-clarity-unmask="true" className="relative mt-1 text-[11px] text-[#555555]">
            {bfPrice ? (
              <>
                <span className="sr-only">Black Friday price </span>
                <span className="font-medium text-[#0a0a0a]">{bfPrice}</span>
                <span className="ml-1.5 text-[#888888] line-through">
                  <span className="sr-only">Today's price </span>
                  {display(price.amount, price.currencyCode)}
                </span>
              </>
            ) : (
              display(price.amount, price.currencyCode)
            )}
          </p>
        </Link>
        <button
          aria-label={liked ? "Remove from favourites" : "Add to favourites"}
          onClick={() => toggleFav(p.node.handle)}
          className="mt-0.5 shrink-0 text-[#0a0a0a] transition-opacity hover:opacity-60"
        >
          <Heart className={`h-4 w-4 ${liked ? "fill-[#0a0a0a]" : ""}`} strokeWidth={1.5} />
        </button>
      </div>
    </div>
  );
}

function Rail({
  title,
  products,
  queryKey,
  queryFn,
  excludeHandle,
  lead,
  blackFriday = false,
}: {
  title: string;
  products?: ShopifyProduct[];
  queryKey: unknown[];
  queryFn: () => Promise<ShopifyProduct[]>;
  excludeHandle?: string;
  /** v234: these products first (Shopify's order where it recommends them,
      then the rest), fetched if Shopify didn't recommend them. */
  lead?: readonly string[];
  /** v234: Black Friday runs now (lib/blackFriday): bodysuit cards show its price. */
  blackFriday?: boolean;
}) {
  const PER_PAGE = 6;
  // Always fetch the pool as well: it tops up Shopify's recommendations
  // (usually ~10) so every page is a full row of six.
  const { data: fetched = [] } = useQuery({
    queryKey,
    queryFn,
    staleTime: 5 * 60 * 1000,
  });
  const leadHandles = (lead ?? []).filter((h) => h !== excludeHandle);
  const { data: leadProducts = [], isPending: leadPending } = useQuery({
    queryKey: ["rail-lead", leadHandles],
    queryFn: () => fetchProductsByHandles(leadHandles),
    enabled: leadHandles.length > 0,
    staleTime: 5 * 60 * 1000,
  });
  const leadKey = leadHandles.join(",");
  // v205: other products' cards read the full catalogue tables.
  const tablesReady = useCatalogTables();
  const items = useMemo(() => {
    if (!tablesReady) return [];
    // v234: wait for the lead products rather than reorder the strip later.
    if (leadKey && leadPending) return [];
    const leadSet = new Set(leadKey ? leadKey.split(",") : []);
    const pool = [...(products ?? []), ...fetched];
    const src = leadSet.size
      ? [
          ...pool.filter((p) => leadSet.has(p.node.handle)),
          ...leadProducts,
          ...pool.filter((p) => !leadSet.has(p.node.handle)),
        ]
      : pool;
    const seen = new Set<string>();
    const clothing = src.filter((p) => {
      if (p.node.handle === excludeHandle) return false;
      if (seen.has(p.node.id)) return false;
      // Clothing only: no accessories (body adhesive, sleep mask).
      if (/accessor/i.test(p.node.productType ?? "") || /adhesive|glue|eye mask|sleep mask/i.test(p.node.title)) return false;
      seen.add(p.node.id);
      return true;
    });
    // Whole rows only: 6 or 12. Under six, show what there is.
    const whole = Math.min(12, Math.floor(clothing.length / PER_PAGE) * PER_PAGE);
    return whole > 0 ? clothing.slice(0, whole) : clothing;
  }, [products, fetched, excludeHandle, tablesReady, leadKey, leadPending, leadProducts]);

  /* One continuous strip: swipe on mobile, trackpad-scroll on desktop, and
     the arrows scroll a full view at a time. The counter follows the
     scroll position. (Joshua, 29 Sept 2026: swipe instead of only arrows.) */
  const stripRef = useRef<HTMLDivElement>(null);
  const [view, setView] = useState({ page: 0, pages: 1 });
  // A "page" is however many cards fit in view: six on desktop, one on a
  // phone. The counter and arrows both work in those steps.
  const step = () => {
    const el = stripRef.current;
    const first = el?.firstElementChild as HTMLElement | null;
    if (!el || !first) return { el, stride: 1, perView: 1 };
    const gap = parseFloat(getComputedStyle(el).columnGap || "0") || 0;
    const stride = first.offsetWidth + gap;
    const perView = Math.max(1, Math.round((el.clientWidth + gap) / stride));
    return { el, stride, perView };
  };
  const measure = useCallback(() => {
    const { el, stride, perView } = step();
    if (!el) return;
    const n = el.children.length;
    const pages = Math.max(1, Math.ceil(n / perView));
    const atEnd = el.scrollLeft + el.clientWidth >= el.scrollWidth - 4;
    const page = atEnd ? pages - 1 : Math.min(pages - 1, Math.round(el.scrollLeft / (stride * perView)));
    setView((v) => (v.page === page && v.pages === pages ? v : { page, pages }));
  }, []);
  useEffect(() => {
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [measure, items.length]);
  const scrollByView = (dir: 1 | -1) => {
    const { el, stride, perView } = step();
    if (!el) return;
    const atEnd = el.scrollLeft + el.clientWidth >= el.scrollWidth - 4;
    const atStart = el.scrollLeft <= 4;
    // Wrap around at either end, like the old pager.
    if (dir === 1 && atEnd) el.scrollTo({ left: 0, behavior: "smooth" });
    else if (dir === -1 && atStart) el.scrollTo({ left: el.scrollWidth, behavior: "smooth" });
    else el.scrollBy({ left: dir * stride * perView, behavior: "smooth" });
  };
  /* Click-and-hold drag for mouse users (touch and trackpads scroll
     natively). Snap is paused while dragging, then the strip settles on the
     nearest card; a drag never counts as a click on the card underneath. */
  const drag = useRef<{ x: number; left: number; moved: boolean; id: number } | null>(null);
  const suppressClick = useRef(false);
  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== "mouse" || e.button !== 0 || !stripRef.current) return;
    drag.current = { x: e.clientX, left: stripRef.current.scrollLeft, moved: false, id: e.pointerId };
  };
  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    const el = stripRef.current;
    if (!d || !el) return;
    const dx = e.clientX - d.x;
    if (!d.moved && Math.abs(dx) > 5) {
      d.moved = true;
      el.setPointerCapture(d.id);
      el.style.scrollSnapType = "none";
      el.style.cursor = "grabbing";
    }
    if (d.moved) el.scrollLeft = d.left - dx;
  };
  const endDrag = () => {
    const d = drag.current;
    const el = stripRef.current;
    drag.current = null;
    if (!d || !el || !d.moved) return;
    el.style.cursor = "";
    const { stride } = step();
    const target = Math.round(el.scrollLeft / stride) * stride;
    el.scrollTo({ left: target, behavior: "smooth" });
    // Restore snapping once the glide has settled.
    window.setTimeout(() => {
      if (!drag.current) el.style.scrollSnapType = "";
    }, 450);
    suppressClick.current = true;
    window.setTimeout(() => (suppressClick.current = false), 0);
  };
  if (items.length === 0) return null;

  return (
    <section className="bg-white">
      <div className="relative flex h-16 items-center justify-center">
        <h2 className="text-[13px] font-medium uppercase tracking-[0.2em] text-[#0a0a0a]">
          {title}
        </h2>
        {view.pages > 1 && (
          <div className="absolute right-4 flex items-center gap-3 text-[12px] text-[#0a0a0a] md:right-8">
            <button aria-label="Previous" onClick={() => scrollByView(-1)} className="transition-opacity hover:opacity-60">
              <ChevronLeft className="h-4 w-4" strokeWidth={1.5} />
            </button>
            <span className="tabular-nums text-[#555555]">
              {view.page + 1} / {view.pages}
            </span>
            <button aria-label="Next" onClick={() => scrollByView(1)} className="transition-opacity hover:opacity-60">
              <ChevronRight className="h-4 w-4" strokeWidth={1.5} />
            </button>
          </div>
        )}
      </div>
      <div
        ref={stripRef}
        onScroll={measure}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onDragStart={(e) => e.preventDefault()}
        onClickCapture={(e) => {
          if (suppressClick.current) {
            e.preventDefault();
            e.stopPropagation();
            suppressClick.current = false;
          }
        }}
        className="flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto overscroll-x-contain px-4 pb-4 select-none [scrollbar-width:none] md:cursor-grab md:scroll-px-8 md:gap-4 md:px-8 [&::-webkit-scrollbar]:hidden"
      >
        {items.map((p) => (
          <RailCard key={p.node.id} p={p} blackFriday={blackFriday} />
        ))}
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Visual search results — Shopify's related-products engine first,    */
/* padded with same-category matches.                                  */
/* ------------------------------------------------------------------ */

function VisualSearchResults({
  recommendations,
  excludeHandle,
  onNavigate,
}: {
  recommendations: ShopifyProduct[];
  excludeHandle: string;
  onNavigate: () => void;
}) {
  const display = useDisplayPrice();
  // v239: a live one-item discount (Black Friday) shows here too (lib/livePrice).
  const livePrice = useOneItemPrice();
  /* v246 (ads chat, 1 Dec 2026, "focus the store"): only what the store
     shows - Shopify's picks among the bodysuits, then the Bodysuits
     collection (lib/focusProducts). It used to pad with a search of the
     product's old category. v247 (owner): bodysuits only, no fixes. */
  const { data: bodysuits = [] } = useQuery(focusBodysuitsQuery);

  const items = useMemo(() => {
    const shown = new Set(bodysuits.map((p) => p.node.handle));
    const seen = new Set<string>();
    const out: ShopifyProduct[] = [];
    for (const p of [...recommendations.filter((r) => shown.has(r.node.handle)), ...bodysuits]) {
      if (p.node.handle === excludeHandle) continue;
      if (seen.has(p.node.id)) continue;
      seen.add(p.node.id);
      out.push(p);
      if (out.length >= 8) break;
    }
    return out;
  }, [recommendations, bodysuits, excludeHandle]);

  if (items.length === 0) {
    return (
      <p className="text-[13px] leading-relaxed text-[#555555]">
        No similar pieces found right now — explore{" "}
        <Link
          to="/collections/$handle"
          params={{ handle: FOCUS_COLLECTION }}
          onClick={onNavigate}
          className="text-[#0a0a0a] underline underline-offset-4"
        >
          all bodysuits
        </Link>
        .
      </p>
    );
  }

  return (
    <div className="grid grid-cols-2 gap-x-4 gap-y-7">
      {items.map((p) => {
        const img = p.node.images.edges[0]?.node;
        const price = p.node.priceRange.minVariantPrice;
        const salePrice = livePrice(p.node.handle, parseFloat(price.amount));
        return (
          <Link
            key={p.node.id}
            to="/product/$handle"
            params={{ handle: p.node.handle }}
            onClick={onNavigate}
            className="group block"
          >
            <div className="relative aspect-[3/4] overflow-hidden bg-[#F6F3EF]">
              {img && (
                <img
                  src={shopifyImg(img.url, 600)}
                  alt={img.altText ?? p.node.title}
                  loading="lazy"
                  className="absolute inset-0 h-full w-full object-cover object-[center_top] transition-transform duration-300 ease-out group-hover:scale-[1.03]"
                />
              )}
            </div>
            <p className="mt-2 line-clamp-2 text-[11px] font-medium uppercase tracking-[0.06em] text-[#0a0a0a]">
              {p.node.title}
            </p>
            <p data-clarity-unmask="true" className="relative mt-0.5 text-[11px] text-[#555555]">
              {salePrice !== null ? (
                <>
                  <span className="sr-only">{LIVE_PRICE_LABEL}</span>
                  <span className="font-medium text-[#0a0a0a]">{display(salePrice, price.currencyCode)}</span>
                  <span className="ml-1.5 text-[#888888] line-through">
                    <span className="sr-only">{TODAY_PRICE_LABEL}</span>
                    {display(price.amount, price.currencyCode)}
                  </span>
                </>
              ) : (
                display(price.amount, price.currencyCode)
              )}
            </p>
          </Link>
        );
      })}
    </div>
  );
}

/*
 * Mobile gallery slide.
 *
 * The catalogue mixes 2:3, 3:4 and square shots — sometimes within one product.
 * Cropping them to a fixed 3:4 frame cut ~12% off the bottom of every 2:3 shot
 * (feet on a full-length model) and ~25% off the sides of square ones, so the
 * slide contains the image instead and fills the leftover space with that
 * image's own backdrop. Nothing is cropped and no seam shows.
 */
/** URL path without the CDN query, for matching the same file across sizes. */
function urlPath(url: string): string {
  try {
    return new URL(url).pathname;
  } catch {
    return url.split("?")[0];
  }
}

function MobileSlide({ url, alt, eager, square = false, nearby }: { url: string; alt: string; eager: boolean; square?: boolean; nearby?: Backdrop }) {
  const [sampled, setSampled] = useState<Backdrop | undefined>(undefined);
  const backdrop = backdropCss(cachedBackdrop(url) ?? sampled ?? nearby);
  useEffect(() => {
    if (cachedBackdrop(url)) return;
    let live = true;
    sampleBackdrop(url).then((c) => {
      if (live) setSampled(c === DEFAULT_BACKDROP_PAIR ? undefined : c);
    });
    return () => {
      live = false;
    };
  }, [url]);

  return (
    <div
      className={`${square ? "aspect-square" : "aspect-[3/4]"} w-full shrink-0 snap-center`}
      style={{ background: backdrop }}
    >
      <img
        src={shopifyImg(url, 1200)}
        srcSet={shopifySrcSet(url, 2000)}
        sizes="(min-width: 1024px) 55vw, 100vw"
        alt={alt}
        className="h-full w-full object-contain object-center"
        loading={eager ? "eager" : "lazy"}
        fetchPriority={eager ? "high" : undefined}
        decoding="async"
      />
    </div>
  );
}

/**
 * Gallery video slide (v200): the product's Shopify clip, contained in its
 * slide on the clip's own backdrop, like the photos. Muted, looped, inline.
 *
 * The desktop strip and the phone carousel are both in the page (one is
 * display:none), and the slides off to the side sit in the same row. So the
 * clip only starts loading once its slide is next or on show (`warm`), and
 * only plays while at least 60% of it is really visible - never in the
 * hidden gallery, nor once the shopper has scrolled on down the page.
 *
 * Shopify's still of a clip can come out a different grey from the clip as
 * the browser plays it (the bralette's: #E3E1E2 against #F5F3F4 - the video
 * isn't tagged full-range). A video with a poster shows the poster, not its
 * first frame, until it plays, so the still is only used until the first
 * frame has loaded: it covers the wait, and the Low Power Mode case where
 * iOS loads nothing until a tap. The slide's backdrop is read off a frame.
 */
function GalleryVideoSlide({
  video,
  warm,
  paused,
  onBlocked,
  className,
  children,
}: {
  video: GalleryVideo;
  warm: boolean;
  paused: boolean;
  onBlocked: () => void;
  className: string;
  children?: React.ReactNode;
}) {
  const boxRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [visible, setVisible] = useState(false);
  /* Sticky: once the source is set it stays, or the clip would download again. */
  const [load, setLoad] = useState(false);
  const [hasFrame, setHasFrame] = useState(false);
  const [frameBackdrop, setFrameBackdrop] = useState<Backdrop | undefined>(undefined);
  useEffect(() => {
    // Not in the gallery that is display:none (no boxes) - it would download too.
    if ((warm || visible) && boxRef.current?.getClientRects().length) setLoad(true);
  }, [warm, visible]);

  useEffect(() => {
    const el = boxRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const obs = new IntersectionObserver(([e]) => setVisible(e.intersectionRatio >= 0.6), {
      threshold: [0, 0.6, 1],
    });
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  useEffect(() => {
    const v = videoRef.current;
    if (!v || !load) return;
    if (visible && !paused) {
      v.muted = true; // iOS only plays inline video without a tap when it is muted
      void v.play().catch((err: unknown) => {
        if ((err as { name?: string } | null)?.name === "NotAllowedError") onBlocked();
      });
    } else {
      v.pause();
    }
  }, [visible, paused, load, onBlocked]);

  /* Build-time table first (server and first paint agree), then the frame. */
  const backdrop = backdropCss(tableBackdrop(video.src) ?? frameBackdrop);

  return (
    <div ref={boxRef} className={className} style={{ background: backdrop }}>
      <video
        ref={videoRef}
        data-gallery-video=""
        src={load ? video.src : undefined}
        poster={load && !hasFrame && video.poster ? shopifyImg(video.poster, 1200) : undefined}
        crossOrigin="anonymous"
        muted
        loop
        playsInline
        preload={load ? "auto" : "none"}
        disablePictureInPicture
        aria-label={video.alt}
        onLoadedData={(e) => {
          setHasFrame(true);
          setFrameBackdrop(videoBackdrop(e.currentTarget));
        }}
        className="pointer-events-none h-full w-full select-none object-contain object-center"
      />
      {children}
    </div>
  );
}

/** Pause/play for the gallery video: it loops for as long as it is on show,
    so it needs a way to stop it (WCAG 2.2.2). */
function VideoToggle({ paused, onToggle, className }: { paused: boolean; onToggle: () => void; className: string }) {
  const Icon = paused ? Play : Pause;
  return (
    <button
      type="button"
      aria-label={paused ? "Play video" : "Pause video"}
      onClick={onToggle}
      className={`${className} text-[#0a0a0a] transition-opacity hover:opacity-60`}
    >
      <Icon className="h-4 w-4" strokeWidth={1.2} />
    </button>
  );
}
