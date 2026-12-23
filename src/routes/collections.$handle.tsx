import { createFileRoute, Link, notFound, redirect } from "@tanstack/react-router";
import { canonicalCollectionHandle, previousShopifyHandle } from "@/lib/collectionHandles";
import { FOCUS_COLLECTION, FOCUS_COLLECTION_PATH } from "@/lib/focusStore";
import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import tileBodysuits from "@/assets/tiles/tile-bodysuits.jpg";
import tileShapewear from "@/assets/tiles/tile-shapewear.jpg";
import tileBras from "@/assets/tiles/tile-bras.jpg";
import tileUnderwear from "@/assets/tiles/tile-underwear.jpg";
import tileLoungewear from "@/assets/tiles/tile-loungewear.jpg";
import tileSets from "@/assets/tiles/tile-sets.jpg";
import tileRobes from "@/assets/tiles/tile-robes.jpg";
import tileSleepAcc from "@/assets/tiles/tile-sleep-accessories.jpg";
import tileSwim from "@/assets/tiles/tile-swim.jpg";
import tileBikinis from "@/assets/tiles/tile-bikinis.jpg";
import tileDresses from "@/assets/tiles/tile-dresses.jpg";
import tileMiniDress from "@/assets/tiles/tile-mini-dresses.jpg";
import tileMidiDress from "@/assets/tiles/tile-midi-dresses.jpg";
import tileMaxiDress from "@/assets/tiles/tile-maxi-dresses.jpg";
import tileActivewear from "@/assets/tiles/tile-activewear.jpg";
import { Header } from "@/components/site/Header";
import { Footer } from "@/components/site/Footer";
import { ProductCard } from "@/components/site/ProductCard";
import {
  fetchCollectionByHandle,
  fetchProducts,
  storefrontApiRequest,
  type ShopifyCollection,
  type ShopifyProduct,
} from "@/lib/shopify";
import {
  COLLECTION_FACETS,
  FACET_LABELS,
  facetValuesOf,
} from "@/lib/productFacets";
import { allPriced, storeWhen } from "@/lib/edgeCache";
import { convertPrice } from "@/lib/preferences";
import { stillToAsk } from "@/lib/stillToAsk";

import { EditorialImage } from "@/components/site/EditorialImage";
import { Check } from "lucide-react";

/* Soul 2.0, 12 Oct 2026 — morning in the kitchen, black long-sleeve bodysuit
   and jeans. Generated 16:9, outpainted to 21:9 and mirrored so the title
   sits over the darker wall, not the window. Replaces the old portrait shot
   that the wide banner was cropping to a sliver. */
import heroEverydaySupportImg from "@/assets/heroes/everyday-support-edit.webp";
const heroEverydaySupport = { url: heroEverydaySupportImg };
import collectionActivewearAssetImg from "@/assets/collection-activewear-v3.png";
const collectionActivewearAsset = { url: collectionActivewearAssetImg };
import collectionPajamasAssetImg from "@/assets/collection-pajamas-v2.png";
const collectionPajamasAsset = { url: collectionPajamasAssetImg };
import collectionBrasAssetImg from "@/assets/collection-bras-v2.png";
const collectionBrasAsset = { url: collectionBrasAssetImg };
import shapewearPosterAssetImg from "@/assets/media/shapewear-poster.jpg";
const shapewearPosterAsset = { url: shapewearPosterAssetImg };
import sleepwearPosterAssetImg from "@/assets/media/sleepwear-poster.jpg";
const sleepwearPosterAsset = { url: sleepwearPosterAssetImg };
import leggingsPosterAssetImg from "@/assets/media/leggings-poster.jpg";
const leggingsPosterAsset = { url: leggingsPosterAssetImg };
import softEssentialsPosterAssetImg from "@/assets/media/soft-essentials-poster.jpg";
const softEssentialsPosterAsset = { url: softEssentialsPosterAssetImg };
import tileDressesAssetImg from "@/assets/tile-dresses.jpg";
const tileDressesAsset = { url: tileDressesAssetImg };
import tileRobesAssetImg from "@/assets/tile-robes.png";
const tileRobesAsset = { url: tileRobesAssetImg };
import featured from "@/assets/featured-bodysuit.jpg";
import bundle from "@/assets/bundle.jpg";
import heroLoungewearImg from "@/assets/heroes/loungewear.png";
const heroLoungewear = { url: heroLoungewearImg };
import heroUnderwearImg from "@/assets/heroes/underwear.png";
const heroUnderwear = { url: heroUnderwearImg };
import heroRobesImg from "@/assets/heroes/robes.png";
const heroRobes = { url: heroRobesImg };
import heroSetsImg from "@/assets/heroes/sets.png";
const heroSets = { url: heroSetsImg };
import heroActivewearImg from "@/assets/heroes/activewear.png";
const heroActivewear = { url: heroActivewearImg };
import heroSwimImg from "@/assets/heroes/swim.png";
const heroSwim = { url: heroSwimImg };
import heroBodysuitsImg from "@/assets/heroes/bodysuits.png";
const heroBodysuits = { url: heroBodysuitsImg };
import heroDressesImg from "@/assets/heroes/dresses.png";
const heroDresses = { url: heroDressesImg };
import heroBrasImg from "@/assets/heroes/bras.png";
const heroBras = { url: heroBrasImg };
import heroNewInImg from "@/assets/heroes/newin.png";
const heroNewIn = { url: heroNewInImg };
import shapewearHeroVideoImg from "@/assets/media/shapewear-hero.mp4";
const shapewearHeroVideo = { url: shapewearHeroVideoImg };
import loungewearHeroVideoImg from "@/assets/media/loungewear-hero.mp4";
const loungewearHeroVideo = { url: loungewearHeroVideoImg };
import loungewearHeroPosterImg from "@/assets/media/loungewear-hero-poster.jpg";
const loungewearHeroPoster = { url: loungewearHeroPosterImg };
import activewearHeroVideoImg from "@/assets/media/activewear-hero.mp4";
const activewearHeroVideo = { url: activewearHeroVideoImg };
import activewearHeroPosterImg from "@/assets/media/activewear-hero-poster.jpg";
const activewearHeroPoster = { url: activewearHeroPosterImg };
import bodysuitsHeroVideoImg from "@/assets/media/bodysuits-hero.mp4";
const bodysuitsHeroVideo = { url: bodysuitsHeroVideoImg };
import bodysuitsHeroPosterImg from "@/assets/media/bodysuits-hero-poster.jpg";
const bodysuitsHeroPoster = { url: bodysuitsHeroPosterImg };
import underwearHeroVideoImg from "@/assets/media/underwear-hero.mp4";
const underwearHeroVideo = { url: underwearHeroVideoImg };
import underwearHeroPosterImg from "@/assets/media/underwear-hero-poster.jpg";
const underwearHeroPoster = { url: underwearHeroPosterImg };
import dressesHeroVideoImg from "@/assets/media/dresses-hero.mp4";
const dressesHeroVideo = { url: dressesHeroVideoImg };
import dressesHeroPosterImg from "@/assets/media/dresses-hero-poster.jpg";
const dressesHeroPoster = { url: dressesHeroPosterImg };
/* Swim + New In (v198): cut twice from the same footage — a wide 4.44:1
   version framed for the 45vh desktop banner and a 4:3 version for
   phones — so faces and the product stay in frame at both sizes. */
import swimHeroVideoImg from "@/assets/media/swim-hero.mp4";
import swimHeroMobileVideoImg from "@/assets/media/swim-hero-mobile.mp4";
import swimHeroPosterImg from "@/assets/media/swim-hero-poster.jpg";
import swimHeroMobilePosterImg from "@/assets/media/swim-hero-mobile-poster.jpg";
import newInHeroVideoImg from "@/assets/media/newin-hero.mp4";
import newInHeroMobileVideoImg from "@/assets/media/newin-hero-mobile.mp4";
import newInHeroPosterImg from "@/assets/media/newin-hero-poster.jpg";
import newInHeroMobilePosterImg from "@/assets/media/newin-hero-mobile-poster.jpg";
import { useIsMobile } from "@/hooks/use-mobile";
import { mediaUrl } from "@/lib/videoRange";

/* Sub-collections that show no hero banner — title strip only. Only these. */
/* Parent of each hero-less sub-collection: breadcrumb and the "More from" rail. */
const PARENT: Record<string, { handle: string; label: string }> = {
  "shorts-and-waist": { handle: "shapewear", label: "Shapewear" },
  "one-piece": { handle: "swim", label: "Swim" },
  "maxi-dresses": { handle: "dresses", label: "Dresses" },
  "midi-dresses": { handle: "dresses", label: "Dresses" },
  "mini-dresses": { handle: "dresses", label: "Dresses" },
  "sleep-accessories": { handle: "loungewear-sleepwear", label: "Lounge & Sleep" },
  "robes-and-sleep": { handle: "loungewear-sleepwear", label: "Lounge & Sleep" },
};

const NO_HERO = new Set(["shorts-and-waist", "one-piece", "maxi-dresses", "midi-dresses", "mini-dresses", "sleep-accessories", "robes-and-sleep"]);

/* Where the banner crop sits, per hero (default "center"). The banner is
   full-width x 45vh, so desktop only ever crops top/bottom (y matters) and
   phones only crop the sides (x matters). */
const HERO_POS: Record<string, string> = {
  "everyday-support-edit": "38% 36%",
};

type HeroVideoDef = {
  src: string;
  /* Still shown ONLY if the browser refuses to autoplay (v203). */
  poster?: string;
  /* Optional phone cut (< 768px). When set, `src` is the desktop cut. */
  mobileSrc?: string;
  mobilePoster?: string;
  /* Average colour of the video's first frame: the banner's colour for the
     moment before that frame arrives, so it goes straight into the video
     with no flash (most of these open on black). */
  tone: string;
};

const HERO_VIDEO: Record<string, HeroVideoDef> = {
  shapewear: { src: shapewearHeroVideo.url, poster: shapewearPosterAsset.url, tone: "#040304" },
  "loungewear-sleepwear": { src: loungewearHeroVideo.url, poster: loungewearHeroPoster.url, tone: "#000000" },
  activewear: { src: activewearHeroVideo.url, poster: activewearHeroPoster.url, tone: "#000000" },
  bodysuits: { src: bodysuitsHeroVideo.url, poster: bodysuitsHeroPoster.url, tone: "#7a6551" },
  underwear: { src: underwearHeroVideo.url, poster: underwearHeroPoster.url, tone: "#000000" },
  dresses: { src: dressesHeroVideo.url, poster: dressesHeroPoster.url, tone: "#000000" },
  swim: {
    src: swimHeroVideoImg,
    poster: swimHeroPosterImg,
    mobileSrc: swimHeroMobileVideoImg,
    mobilePoster: swimHeroMobilePosterImg,
    tone: "#000000",
  },
  "new-in": {
    src: newInHeroVideoImg,
    poster: newInHeroPosterImg,
    mobileSrc: newInHeroMobileVideoImg,
    mobilePoster: newInHeroMobilePosterImg,
    tone: "#a08c76",
  },
};

/* Own keys only, same reason as collectionHandles.ts (v188). */
function heroVideoFor(handle: string): HeroVideoDef | undefined {
  return Object.prototype.hasOwnProperty.call(HERO_VIDEO, handle) ? HERO_VIDEO[handle] : undefined;
}

/* The browser picks the <source> whose media query matches when the video
   loads, so a phone never downloads the desktop cut.
   v203 (owner): the banner goes straight into the video - no still poster
   first. The video has no poster attribute and starts loading at once; until
   its first frame arrives the banner is the video's own opening colour
   (`tone`). The still appears only if the browser refuses to autoplay
   (iPhone Low Power Mode, data saver), so the banner is never an empty box,
   and the first tap anywhere starts the video. */
function HeroVideo({ video }: { video: HeroVideoDef }) {
  const isMobile = useIsMobile();
  const ref = useRef<HTMLVideoElement>(null);
  const [blocked, setBlocked] = useState(false);
  const poster = isMobile && video.mobilePoster ? video.mobilePoster : video.poster;
  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    setBlocked(false);
    const tryPlay = () => {
      const p = v.play();
      if (p && typeof p.catch === "function") {
        p.catch((e: unknown) => {
          if ((e as { name?: string } | null)?.name === "NotAllowedError") setBlocked(true);
        });
      }
    };
    const onPlaying = () => setBlocked(false);
    tryPlay();
    v.addEventListener("loadeddata", tryPlay);
    v.addEventListener("playing", onPlaying);
    window.addEventListener("touchstart", tryPlay, { once: true, passive: true });
    window.addEventListener("click", tryPlay, { once: true });
    return () => {
      v.removeEventListener("loadeddata", tryPlay);
      v.removeEventListener("playing", onPlaying);
      window.removeEventListener("touchstart", tryPlay);
      window.removeEventListener("click", tryPlay);
    };
  }, [video.src]);
  return (
    <div className="absolute inset-0" style={{ backgroundColor: video.tone }}>
      <video
        ref={ref}
        key={video.src}
        src={video.mobileSrc ? undefined : mediaUrl(video.src)}
        autoPlay
        muted
        loop
        playsInline
        preload="auto"
        className="absolute inset-0 block h-full w-full object-cover"
      >
        {video.mobileSrc && <source src={mediaUrl(video.src)} media="(min-width: 768px)" type="video/mp4" />}
        {video.mobileSrc && <source src={mediaUrl(video.mobileSrc)} type="video/mp4" />}
      </video>
      {blocked && poster && (
        <img
          src={poster}
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover"
        />
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Handle metadata + hero imagery                                      */
/* ------------------------------------------------------------------ */

const HANDLE_META: Record<string, { title: string; description: string; query?: string }> = {
  "everyday-support-edit": {
    title: "The Everyday Support Edit",
    description: "Held where it helps, free where it doesn't. The pieces we'd put in your bag first.",
  },
  "loungewear-sleepwear": {
    title: "Loungewear",
    description: "Soft sets made for slow mornings and easy nights.",
  },
  underwear: {
    title: "Underwear",
    description: "Everyday seamless essentials in warm neutral tones.",
    query: "brief OR thong OR underwear",
  },
  "new-in": {
    title: "New In",
    description: "The latest drops — fresh silhouettes, new tones, restocked favourites.",
  },
  sets: {
    title: "Sets",
    description: "Matching lounge and sleep sets — one decision, complete comfort.",
    query: "set OR pajama OR lounge",
  },
  bodysuits: {
    title: "Bodysuits",
    description: "One-piece layers that smooth and support without a waistband to dig in.",
    query: "bodysuit OR sculpt",
  },
  shapewear: {
    title: "Shapewear",
    description: "Built to be worn for the whole day, not the length of a photo.",
    query: "shapewear OR sculpt OR control OR shaper OR shaping",
  },
  activewear: {
    title: "Activewear",
    description: "Support that moves with you — studio to street.",
    query: "activewear OR legging OR active",
  },
  leggings: {
    title: "Leggings",
    description: "High-rise sculpting leggings with a waistband that stays put.",
    query: "legging",
  },
  pajamas: {
    title: "Pyjamas",
    description: "Satin sets and soft separates made for slow mornings.",
    query: "pajama OR pyjama OR sleep",
  },
  "bras-and-tops": {
    title: "Bras & Tops",
    description: "Wireless support and smoothing tops in skin-inclusive tones.",
    query: "bra OR top OR bralette",
  },
  dresses: {
    title: "Dresses",
    description: "Sculpted silhouettes with built-in smoothing.",
    query: "dress",
  },
  bikinis: {
    title: "Bikinis",
    description: "Warm-tone bikinis — sets, tops and bottoms.",
    query: "bikini",
  },
  robes: {
    title: "Robes",
    description: "The finishing layer, for the hour before you leave and the one after you get back.",
    query: "robe",
  },
  "shorts-and-waist": {
    title: "Shorts & Waist",
    description: "Waistbands wide enough to stay put. Firm through the tummy, easier through the thigh.",
    query: "short OR waist OR shaper",
  },
  "robes-and-sleep": {
    title: "Robes & Sleep",
    description: "The finishing layer, for the hour before you leave and the one after you get back.",
    query: "robe OR pajama OR pyjama OR sleep OR eye mask",
  },
  "one-piece": {
    title: "One-Piece",
    description: "Cut to hold its line in and out of the water.",
    query: "one-piece OR swimsuit OR swimwear",
  },
  bras: {
    title: "Bras",
    description: "Wide straps, wide bands, nothing that digs.",
    query: "bra OR bralette",
  },
  sleepwear: {
    title: "Loungewear",
    description: "Soft sets made for slow mornings and easy nights.",
    query: "sleep OR lounge OR robe OR pajama",
  },
};

const HERO_IMG: Record<string, string> = {
  swim: heroSwim.url,
  bikinis: heroSwim.url,
  bodysuits: heroBodysuits.url,
  shapewear: shapewearPosterAsset.url,
  "loungewear-sleepwear": heroLoungewear.url,
  bras: heroBras.url,
  underwear: heroUnderwear.url,
  "everyday-support-edit": heroEverydaySupport.url,
  activewear: heroActivewear.url,
  pajamas: heroLoungewear.url,
  "bras-and-tops": heroBras.url,
  sleepwear: heroLoungewear.url,
  leggings: leggingsPosterAsset.url,
  dresses: heroDresses.url,
  robes: heroRobes.url,
  sets: heroSets.url,
  "new-in": heroNewIn.url,
};

/* ------------------------------------------------------------------ */
/* Category tiles — SKIMS-style sub-category row under the hero.      */
/* Curated per collection so every tile lands on genuinely matching   */
/* products; tiles pull their image live from the target collection's */
/* first product so the thumbnail always reflects real contents.      */
/* ------------------------------------------------------------------ */

const TILE_LABELS: Record<string, string> = {
  bodysuits: "Bodysuits",
  shapewear: "Shapewear",
  bras: "Bras",
  underwear: "Underwear",
  "loungewear-sleepwear": "Loungewear",
  sets: "Sets",
  robes: "Robes",
  "sleep-accessories": "Sleep Accessories",
  swim: "Swim",
  bikinis: "Bikinis",
  dresses: "Dresses",
  "mini-dresses": "Mini Dresses",
  "midi-dresses": "Midi Dresses",
  "maxi-dresses": "Maxi Dresses",
  activewear: "Activewear",
};

const TILE_SUBTEXT: Record<string, string> = {
  bodysuits: "No waistband to dig in",
  shapewear: "Stays put all day",
  bras: "Nothing that digs",
  underwear: "Seamless basics",
  "loungewear-sleepwear": "Slow-morning soft",
  sets: "Matching pieces",
  robes: "The finishing layer",
  "sleep-accessories": "Silk essentials",
  swim: "Pool to shore",
  bikinis: "Sets & separates",
  dresses: "Holds its own line",
  "mini-dresses": "Above the knee",
  "midi-dresses": "Full length",
  "maxi-dresses": "Floor-skimming",
  activewear: "Studio to street",
};

const TILE_IMG: Record<string, string> = {
  bodysuits: tileBodysuits,
  shapewear: tileShapewear,
  bras: tileBras,
  underwear: tileUnderwear,
  "loungewear-sleepwear": tileLoungewear,
  sets: tileSets,
  robes: tileRobes,
  "sleep-accessories": tileSleepAcc,
  swim: tileSwim,
  bikinis: tileBikinis,
  dresses: tileDresses,
  "mini-dresses": tileMiniDress,
  "midi-dresses": tileMidiDress,
  "maxi-dresses": tileMaxiDress,
  activewear: tileActivewear,
  // No bundled tile for the Edit; use its collection image from Shopify.
  "everyday-support-edit": "https://cdn.shopify.com/s/files/1/0988/0738/2311/collections/hf_20260703_015314_d1d265c5-5ef9-47f1-898d-3f92b2facce2.png?width=800",
};

const OVERVIEW_TILES = [
  "shapewear",
  "bodysuits",
  "bras",
  "underwear",
  "loungewear-sleepwear",
  "dresses",
  "swim",
];

const LOUNGE_TILES = ["loungewear-sleepwear", "sets", "robes", "sleep-accessories"];
const DRESS_TILES = ["dresses", "mini-dresses", "midi-dresses", "maxi-dresses", "bodysuits"];

const TILE_FAMILIES: Record<string, string[]> = {
  "new-in": OVERVIEW_TILES,
  "everyday-support-edit": OVERVIEW_TILES,
  // Support family
  shapewear: ["bodysuits", "bras", "underwear", "dresses"],
  bodysuits: ["shapewear", "bras", "underwear", "dresses"],
  // Intimates family
  bras: ["underwear", "shapewear", "bodysuits", "loungewear-sleepwear"],
  underwear: ["bras", "shapewear", "bodysuits", "loungewear-sleepwear"],
  // Lounge family
  "loungewear-sleepwear": ["sets", "robes", "sleep-accessories", "bras"],
  sets: LOUNGE_TILES,
  robes: LOUNGE_TILES,
  "sleep-accessories": LOUNGE_TILES,
  pajamas: LOUNGE_TILES,
  sleepwear: LOUNGE_TILES,
  // Sub-collections with no family were opening on a bare page (26 Sept 2026)
  "shorts-and-waist": ["shapewear", "bodysuits", "everyday-support-edit", "underwear"],
  "one-piece": ["swim", "bikinis", "shapewear", "bodysuits"],
  // Swim family
  swim: ["bikinis", "shapewear", "bodysuits"],
  bikinis: ["swim", "shapewear", "bodysuits"],
  // Dresses family
  dresses: ["mini-dresses", "midi-dresses", "maxi-dresses", "bodysuits"],
  "mini-dresses": DRESS_TILES,
  "midi-dresses": DRESS_TILES,
  "maxi-dresses": DRESS_TILES,
};

function CategoryTile({ handle }: { handle: string }) {
  const img = TILE_IMG[handle];
  const label = TILE_LABELS[handle] ?? titleize(handle);
  const sub = TILE_SUBTEXT[handle];
  return (
    <Link
      to="/collections/$handle"
      params={{ handle }}
      className="group w-[150px] shrink-0 snap-start transition-transform duration-300 ease-out hover:scale-[1.05] md:w-[196px]"
    >
      <div className="aspect-[4/5] w-full overflow-hidden bg-[#f5f5f5]">
        {img && (
          <img
            src={img}
            alt={label}
            loading="lazy"
            className="h-full w-full object-cover object-top"
          />
        )}
      </div>
      <p className="mt-2.5 text-[12px] font-medium uppercase tracking-[0.1em] text-[#0a0a0a]">{label}</p>
      {sub && <p className="mt-0.5 text-[12px] leading-snug text-[#8a8a8a]">{sub}</p>}
    </Link>
  );
}

/* A second row so a small sub-collection doesn't end after three cards:
   the parent collection's other products, excluding what's already shown. */
function MoreFrom({ parent, exclude }: { parent: { handle: string; label: string }; exclude: string[] }) {
  const { data } = useQuery({
    queryKey: ["more-from", parent.handle],
    queryFn: () => fetchCollectionByHandle(parent.handle, 24),
    staleTime: 5 * 60_000,
  });
  const items = (data?.products ?? []).filter((p) => !exclude.includes(p.node.handle)).slice(0, 8);
  if (!items.length) return null;
  return (
    <section className="container-px border-t border-[#EBEBEB] py-10 md:py-14">
      <div className="mb-6 flex items-baseline justify-between">
        <h2 className="font-serif text-[20px] font-light text-[#0a0a0a]">More from {parent.label}</h2>
        <Link to="/collections/$handle" params={{ handle: parent.handle }} className="text-[11px] uppercase tracking-[0.14em] text-[#0a0a0a] underline-offset-4 hover:underline">
          View all
        </Link>
      </div>
      <div className="-mx-5 grid grid-cols-2 gap-x-px gap-y-8 md:mx-0 md:grid-cols-4 md:gap-x-3">
        {items.map((p) => (
          <ProductCard key={p.node.id} product={p} bleed />
        ))}
      </div>
    </section>
  );
}

function CategoryTiles({ handle }: { handle: string }) {
  const tiles = (TILE_FAMILIES[handle] ?? []).filter((h, i, arr) => h !== handle && arr.indexOf(h) === i);
  if (!tiles.length) return null;
  return (
    <section className="container-px border-b border-[#EBEBEB] py-7 md:py-9">
      <div className="no-scrollbar flex snap-x gap-4 overflow-x-auto md:gap-6">
        {tiles.map((h) => (
          <CategoryTile key={h} handle={h} />
        ))}
      </div>
    </section>
  );
}

function titleize(handle: string) {
  return handle
    .replace(/-/g, " ")
    .replace(/\band\b/gi, "&")
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

/* v188: handles that still get a page when Shopify has no collection behind
   them: /collections/all (the old theme's /collections and /search land
   there), the Pyjamas and Sleepwear search pages, and every handle the nav,
   footer, tiles and breadcrumbs link to - so one Shopify unpublishes still
   opens on a search grid, as before. Any other handle Shopify doesn't know is
   a 404: /collections/<typo> used to render the whole catalogue under a
   made-up title. */
const SITE_HANDLES = new Set(["all", ...Object.keys(HANDLE_META), ...Object.keys(TILE_LABELS)]);

/** The start of a stand-in's id: a search grid, not Shopify's own collection. */
const FALLBACK_ID = "fallback:";

/** null: Shopify has no such collection and the site doesn't serve one. */
async function loadCollection(handle: string): Promise<ShopifyCollection | null> {
  let real = await fetchCollectionByHandle(handle, 96);
  // If Shopify hasn't been renamed yet (or a rename is rolled back), the
  // previous handle still answers — try it before falling back to a search.
  if (!real?.products.length) {
    const prev = previousShopifyHandle(handle);
    if (prev) real = await fetchCollectionByHandle(prev, 96);
  }
  if (real && real.products.length) return real;
  // v196: an empty Shopify collection the site doesn't serve (cool-shapewear)
  // is a 404 too - the search fallback below showed the whole catalogue.
  if (!SITE_HANDLES.has(handle)) return null;
  const meta = HANDLE_META[handle];
  const products = await fetchProducts(96, meta?.query);
  return {
    id: `${FALLBACK_ID}${handle}`,
    title: meta?.title ?? titleize(handle),
    description: meta?.description ?? "",
    handle,
    image: real?.image ?? null,
    products,
  };
}

function collectionQueryOptions(handle: string) {
  return {
    queryKey: ["collection", handle],
    queryFn: () => loadCollection(handle),
  };
}

/** The list's products. v266 (ads chat, 23 Dec 2026): seeded from the loader, then
    live, as the homepage's essentials (routes/index) - the browser asks again once
    it has drawn the page's own, and when Ship to changes (root route). Before, a
    shopper abroad who landed here saw the page's pounds converted ($44.44) where
    the product page has Shopify's own price for their country ($46.00). */
function useLiveProducts(handle: string, loaded: ShopifyCollection | undefined): ShopifyProduct[] {
  const { data } = useQuery({
    ...collectionQueryOptions(handle),
    // No answer, or only the search that stands in for the collection: an error,
    // so the cards already on screen stay.
    queryFn: async () => {
      const live = await loadCollection(handle);
      const standsIn = live?.id.startsWith(FALLBACK_ID) && !loaded?.id.startsWith(FALLBACK_ID);
      if (!live?.products.length || standsIn) throw new Error("collection unavailable");
      return live;
    },
    initialData: loaded,
    initialDataUpdatedAt: loaded ? 0 : undefined,
    staleTime: 5 * 60_000,
    refetchOnWindowFocus: stillToAsk,
    refetchOnReconnect: stillToAsk,
  });
  return data?.products ?? [];
}

export const Route = createFileRoute("/collections/$handle")({
  component: CollectionPage,
  validateSearch: (search: Record<string, unknown>): { colour?: string } =>
    typeof search.colour === "string" ? { colour: search.colour } : {},
  loader: async ({ params, context, location }) => {
    /* v246 (ads chat, 1 Dec 2026): only Bodysuits for now. Every other
       collection is a temporary redirect there, query kept (lib/focusStore;
       server.ts answers a visit before the router runs, this is for a click
       inside the site). The code below still serves any handle once this
       line goes. */
    if (params.handle !== FOCUS_COLLECTION) {
      throw redirect({ href: `${FOCUS_COLLECTION_PATH}${location.searchStr}`, statusCode: 302 });
    }
    // The wash bag's own Shopify collection: the bag is a Buy 3 perk only.
    if (params.handle === "laundry-bag") throw notFound();
    // v188: the discount app's "Buy 2, save 15% (eligible)" list. Internal
    // (it only scopes the duo deal, lib/duoDeal) - nothing links to it.
    if (params.handle === "duo-eligible") throw notFound();
    const canonical = canonicalCollectionHandle(params.handle);
    if (canonical !== params.handle) {
      throw redirect({ to: "/collections/$handle", params: { handle: canonical }, statusCode: 301 });
    }
    let collection = await context.queryClient.ensureQueryData(collectionQueryOptions(canonical));
    // A cached miss may be out of date, so ask again before calling it a 404.
    if (!collection) {
      collection = await context.queryClient.fetchQuery({
        ...collectionQueryOptions(canonical),
        staleTime: 0,
      });
    }
    if (collection) return collection;
    /* v188: 404 only when Shopify actually answered. A 402 (store billing
       paused) also reads as "no collection", and 404ing real collections
       through that would get them dropped from Google; other failures
       already throw, so the page answers 500 instead. */
    const ping = await storefrontApiRequest(`query StoreAnswering { shop { name } }`);
    if (!ping?.data?.shop) {
      // Don't keep the miss: "Try again" has to ask Shopify afresh.
      context.queryClient.removeQueries({ queryKey: ["collection", canonical], exact: true });
      throw new Error("Shopify didn't answer for this collection");
    }
    throw notFound();
  },
  // v263: kept for everyone (lib/edgeCache) only with Shopify's own collection
  // (not its old one or the search that stand in for it), its products and
  // their prices.
  headers: ({ params, loaderData }) =>
    storeWhen(
      !!loaderData &&
        loaderData.handle === params.handle &&
        !loaderData.id.startsWith(FALLBACK_ID) &&
        loaderData.products.length > 0 &&
        allPriced(loaderData.products),
    ),
  head: ({ params, loaderData }) => {
    /* v256 (SEO brief 5.9, owner's yes 13 Dec 2026): the collection's own
       "Search engine listing" in Shopify admin wins where it's set - its
       title whole (no " — Auvella" added), its description as written - so
       they can be changed without a deploy. */
    const seoTitle = loaderData?.seo?.title?.trim();
    const seoDescription = loaderData?.seo?.description?.trim();
    const title = seoTitle || `${loaderData?.title ?? titleize(params.handle)} — Auvella`;
    const description =
      seoDescription ||
      loaderData?.description ||
      `Shop ${loaderData?.title ?? titleize(params.handle)} at Auvella.`;
    const url = `https://auvellawear.com/collections/${params.handle}`;
    const image =
      loaderData?.image?.url ??
      HERO_IMG[params.handle] ??
      loaderData?.products?.[0]?.node.images.edges[0]?.node.url;
    return {
      meta: [
        { title },
        { name: "description", content: description },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:type", content: "website" },
        { property: "og:url", content: url },
        ...(image ? [{ property: "og:image", content: image }] : []),
      ],
      links: [{ rel: "canonical", href: url }],
    };
  },
});

/* ------------------------------------------------------------------ */
/* Filtering / sorting                                                 */
/* ------------------------------------------------------------------ */

type SortKey = "featured" | "price-asc" | "price-desc" | "title";

const SORTS: { key: SortKey; label: string }[] = [
  { key: "featured", label: "Featured" },
  { key: "price-asc", label: "Price: Low to High" },
  { key: "price-desc", label: "Price: High to Low" },
  { key: "title", label: "A – Z" },
];

const PRICE_RANGES = [
  { label: "Under £25", min: 0, max: 25 },
  { label: "£25 – £50", min: 25, max: 50 },
  { label: "£50 – £75", min: 50, max: 75 },
  { label: "Over £75", min: 75, max: Infinity },
];

const PAGE_SIZE = 16;

/* ------------------------------------------------------------------ */
/* Primary colour palette — supplier colour names ("Peacock Blue",    */
/* "Black polka dots triangular style", "Liquid foundation skin")     */
/* bucket into one clean primary each, so the Colour filter stays     */
/* a short curated palette. Keyword groups are checked in order and   */
/* the first hit wins: "Black Floral" → Black, "Gray Blue" → Blue.    */
/* ------------------------------------------------------------------ */

const PRIMARY_COLOUR_GROUPS: { name: string; hex: string; words: string[] }[] = [
  { name: "Black", hex: "#0a0a0a", words: ["black"] },
  { name: "White", hex: "#f7f5f0", words: ["white", "ivory", "cream", "milky", "powder"] },
  {
    name: "Nude",
    hex: "#d9b48f",
    words: ["nude", "skin", "apricot", "beige", "khaki", "clay", "champagne", "flesh", "sand", "foundation", "oatmeal"],
  },
  { name: "Brown", hex: "#6f4e37", words: ["brown", "coffee", "chocolate", "mocha", "taupe", "coco"] },
  { name: "Pink", hex: "#e7a4b8", words: ["pink", "rose", "barbie", "blush", "rouge", "fuchsia", "magenta"] },
  {
    name: "Red",
    hex: "#a52a2a",
    words: ["red", "burgundy", "wine", "berry", "scarlet", "cherry", "maroon", "crimson", "watermelon"],
  },
  { name: "Purple", hex: "#7b5aa6", words: ["purple", "lavender", "plum", "lilac", "violet"] },
  {
    name: "Green",
    hex: "#55705a",
    words: ["green", "olive", "army", "emerald", "mint", "grass", "sage", "teal"],
  },
  {
    name: "Blue",
    hex: "#33517e",
    words: ["blue", "navy", "sky", "royal", "denim", "haze", "lake", "peacock", "aqua", "turquoise"],
  },
  { name: "Grey", hex: "#9c9c9c", words: ["grey", "gray", "silver"] },
  { name: "Orange", hex: "#cf7f45", words: ["orange", "rust", "terracotta", "coral"] },
  { name: "Yellow", hex: "#d4af5a", words: ["yellow", "gold", "lemon", "mustard"] },
  { name: "Print", hex: "#b8a88f", words: ["print", "floral", "polka", "leopard", "glitter", "pattern", "dot"] },
];

function primaryColourOf(value: string): string | null {
  const v = value.toLowerCase();
  for (const g of PRIMARY_COLOUR_GROUPS) {
    if (g.words.some((w) => v.includes(w))) return g.name;
  }
  return null;
}

function productColourValues(p: ShopifyProduct): string[] {
  const opt = p.node.options.find((o) => /colou?r/i.test(o.name));
  return opt?.values ?? [];
}

function firstPrice(p: ShopifyProduct): { amount: string; currencyCode: string } {
  return p.node.variants.edges[0]?.node.price ?? p.node.priceRange.minVariantPrice;
}

function minPrice(p: ShopifyProduct): number {
  return parseFloat(firstPrice(p).amount || "0");
}

/** The price for the Price filter, whose ranges are in pounds. v266: abroad the
    cards have their own market's price, so there it's the UK price the page came
    with (`loaded`), or else the card's put into pounds. */
function priceInPounds(p: ShopifyProduct, loaded: ShopifyProduct[]): number {
  const same = loaded.filter((l) => l.node.handle === p.node.handle);
  const uk = [p, ...same].find((x) => firstPrice(x).currencyCode === "GBP");
  return uk ? minPrice(uk) : convertPrice(minPrice(p), firstPrice(p).currencyCode, "GBP");
}

function optionValues(products: ShopifyProduct[], matcher: RegExp): string[] {
  const set = new Set<string>();
  for (const p of products) {
    const opt = p.node.options.find((o) => matcher.test(o.name));
    opt?.values.forEach((v) => set.add(v));
  }
  return Array.from(set);
}

function productHasOption(p: ShopifyProduct, matcher: RegExp, values: Set<string>): boolean {
  const opt = p.node.options.find((o) => matcher.test(o.name));
  if (!opt) return false;
  return opt.values.some((v) => values.has(v));
}

/* Filter bar trigger — text button, underlined when active */
function FilterButton({
  label,
  active,
  open,
  onToggle,
  children,
}: {
  label: string;
  active: boolean;
  open: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="relative h-14 shrink-0">
      <button
        onClick={onToggle}
        className={`flex h-14 cursor-pointer items-center whitespace-nowrap text-[12px] font-medium uppercase tracking-[0.06em] text-[#0a0a0a] transition-opacity hover:opacity-60 ${
          active ? "underline underline-offset-[6px]" : ""
        }`}
      >
        {label}
      </button>
      {/* Desktop floating panel; on mobile the parent renders the panel
          as a strip below the bar instead (this one stays hidden) */}
      <div
        className={`absolute left-0 top-full z-50 hidden w-64 rounded-card border border-[#EBEBEB] bg-white p-5 shadow-[0_16px_40px_-20px_rgba(0,0,0,0.18)] ${
          open ? "md:block" : ""
        }`}
      >
        {children}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */

function CollectionPage() {
  const { handle } = Route.useParams();
  const { colour: paletteParam } = Route.useSearch();
  const data = Route.useLoaderData();

  const products = useLiveProducts(handle, data);
  const meta = HANDLE_META[handle];
  const title = data?.title ?? meta?.title ?? titleize(handle);
  const description = data?.description ?? meta?.description ?? "";
  const heroImage =
    HERO_IMG[handle] ?? data?.image?.url ?? products[0]?.node.images.edges[0]?.node.url;

  const colorOpts = useMemo(() => {
    const present = new Set<string>();
    for (const p of products) {
      for (const v of productColourValues(p)) {
        const primary = primaryColourOf(v);
        if (primary) present.add(primary);
      }
    }
    return PRIMARY_COLOUR_GROUPS.filter((g) => present.has(g.name));
  }, [products]);
  const sizeOpts = useMemo(() => optionValues(products, /size/i), [products]);

  /* Attribute facets (Style, Wiring, Support Level, …) for this page.
     A facet only renders when the products actually on the page carry
     at least two distinct values for it — no useless dropdowns. */
  const facetKeys = COLLECTION_FACETS[handle] ?? ["category", "material"];
  const facetOptions = useMemo(() => {
    const out: { key: string; values: string[] }[] = [];
    for (const key of facetKeys) {
      const set = new Set<string>();
      for (const p of products) {
        facetValuesOf(p.node.handle, key).forEach((v) => set.add(v));
      }
      if (set.size >= 2) out.push({ key, values: Array.from(set).sort() });
    }
    return out;
  }, [products, facetKeys]);

  const [sort, setSort] = useState<SortKey>("featured");
  const [palette, setPalette] = useState<string | undefined>(paletteParam);
  useEffect(() => setPalette(paletteParam), [paletteParam]);
  const [selSizes, setSelSizes] = useState<Set<string>>(new Set());
  const [selColors, setSelColors] = useState<Set<string>>(new Set());
  const [selPrices, setSelPrices] = useState<Set<number>>(new Set()); // indices into PRICE_RANGES
  const [selFacets, setSelFacets] = useState<Record<string, Set<string>>>({});
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  const toggleFacet = (key: string, val: string) => {
    setSelFacets((prev) => {
      const next = { ...prev };
      const set = new Set(next[key] ?? []);
      set.has(val) ? set.delete(val) : set.add(val);
      if (set.size) next[key] = set;
      else delete next[key];
      return next;
    });
    setVisibleCount(PAGE_SIZE);
  };
  const facetActiveCount = Object.values(selFacets).reduce((n, s) => n + s.size, 0);

  const toggleStr = (set: Set<string>, val: string, setter: (s: Set<string>) => void) => {
    const next = new Set(set);
    next.has(val) ? next.delete(val) : next.add(val);
    setter(next);
    setVisibleCount(PAGE_SIZE);
  };
  const togglePrice = (i: number) => {
    const next = new Set(selPrices);
    next.has(i) ? next.delete(i) : next.add(i);
    setSelPrices(next);
    setVisibleCount(PAGE_SIZE);
  };

  const activeCount =
    selSizes.size + selColors.size + selPrices.size + facetActiveCount + (palette ? 1 : 0);

  /* One definition per filter — rendered as dropdown triggers in the bar
     (desktop: floating panel; mobile: full-width strip under the bar so
     the sticky bar itself stays one fixed 56px line). */
  const [openFilter, setOpenFilter] = useState<string | null>(null);
  const filterDefs: { key: string; label: string; active: boolean; panel: React.ReactNode }[] = [
    {
      key: "sort",
      label: "Sort By",
      active: sort !== "featured",
      panel: (
        <div className="space-y-1">
          {SORTS.map((s) => (
            <button
              key={s.key}
              onClick={() => setSort(s.key)}
              className={`flex w-full items-center justify-between py-1.5 text-[12px] transition-opacity hover:opacity-60 ${
                s.key === sort ? "text-[#0a0a0a]" : "text-[#888888]"
              }`}
            >
              {s.label}
              {s.key === sort && <Check className="h-3.5 w-3.5" />}
            </button>
          ))}
        </div>
      ),
    },
    ...(sizeOpts.length > 0
      ? [
          {
            key: "size",
            label: "Size",
            active: selSizes.size > 0,
            panel: (
              <div className="grid grid-cols-4 gap-1.5">
                {sizeOpts.map((s) => {
                  const active = selSizes.has(s);
                  return (
                    <button
                      key={s}
                      onClick={() => toggleStr(selSizes, s, setSelSizes)}
                      className={`h-9 rounded-control border text-[11px] uppercase tracking-[0.06em] transition ${
                        active
                          ? "border-[#0a0a0a] bg-[#0a0a0a] text-white"
                          : "border-[#EBEBEB] text-[#0a0a0a] hover:border-[#0a0a0a]"
                      }`}
                    >
                      {s}
                    </button>
                  );
                })}
              </div>
            ),
          },
        ]
      : []),
    ...facetOptions.map(({ key, values }) => {
      const sel = selFacets[key] ?? new Set<string>();
      return {
        key,
        label: FACET_LABELS[key] ?? key,
        active: sel.size > 0,
        panel: (
          <div className="space-y-0.5">
            {values.map((v) => {
              const active = sel.has(v);
              return (
                <button
                  key={v}
                  onClick={() => toggleFacet(key, v)}
                  className={`flex w-full items-center justify-between py-1.5 text-[12px] transition-opacity hover:opacity-60 ${
                    active ? "text-[#0a0a0a]" : "text-[#888888]"
                  }`}
                >
                  {v}
                  {active && <Check className="h-3.5 w-3.5" />}
                </button>
              );
            })}
          </div>
        ),
      };
    }),
    ...(colorOpts.length > 0
      ? [
          {
            key: "colour",
            label: "Colour",
            active: selColors.size > 0,
            panel: (
              <div className="space-y-0.5">
                {colorOpts.map((g) => {
                  const active = selColors.has(g.name);
                  return (
                    <button
                      key={g.name}
                      onClick={() => toggleStr(selColors, g.name, setSelColors)}
                      className={`flex w-full items-center justify-between py-1.5 text-[12px] transition-opacity hover:opacity-60 ${
                        active ? "text-[#0a0a0a]" : "text-[#888888]"
                      }`}
                    >
                      <span className="flex items-center gap-2.5">
                        <span
                          className="h-3.5 w-3.5 rounded-full border border-[#0a0a0a]/15"
                          style={{ background: g.hex }}
                        />
                        {g.name}
                      </span>
                      {active && <Check className="h-3.5 w-3.5" />}
                    </button>
                  );
                })}
              </div>
            ),
          },
        ]
      : []),
    {
      key: "price",
      label: "Price",
      active: selPrices.size > 0,
      panel: (
        <div className="space-y-0.5">
          {PRICE_RANGES.map((r, i) => {
            const active = selPrices.has(i);
            return (
              <button
                key={r.label}
                onClick={() => togglePrice(i)}
                className={`flex w-full items-center justify-between py-1.5 text-[12px] transition-opacity hover:opacity-60 ${
                  active ? "text-[#0a0a0a]" : "text-[#888888]"
                }`}
              >
                {r.label}
                {active && <Check className="h-3.5 w-3.5" />}
              </button>
            );
          })}
        </div>
      ),
    },
  ];
  const openDef = filterDefs.find((f) => f.key === openFilter) ?? null;

  const filtered = useMemo(() => {
    let list = products.slice();
    // Palette filter (from homepage Shop by Colour): fuzzy match so
    // "Black" catches "Classic black", "black triangle", etc.
    if (palette) {
      const q = palette.toLowerCase();
      list = list.filter((p) => {
        const opt = p.node.options.find((o) => /colou?r/i.test(o.name));
        return opt?.values.some((v) => v.toLowerCase().includes(q));
      });
    }
    if (selSizes.size) list = list.filter((p) => productHasOption(p, /size/i, selSizes));
    if (selColors.size) {
      list = list.filter((p) =>
        productColourValues(p).some((v) => {
          const primary = primaryColourOf(v);
          return primary !== null && selColors.has(primary);
        }),
      );
    }
    for (const [key, sel] of Object.entries(selFacets)) {
      if (!sel.size) continue;
      list = list.filter((p) =>
        facetValuesOf(p.node.handle, key).some((v) => sel.has(v)),
      );
    }
    if (selPrices.size) {
      list = list.filter((p) => {
        const price = priceInPounds(p, data?.products ?? []);
        return Array.from(selPrices).some((i) => {
          const r = PRICE_RANGES[i];
          return price >= r.min && price < r.max;
        });
      });
    }
    switch (sort) {
      case "price-asc": list.sort((a, b) => minPrice(a) - minPrice(b)); break;
      case "price-desc": list.sort((a, b) => minPrice(b) - minPrice(a)); break;
      case "title": list.sort((a, b) => a.node.title.localeCompare(b.node.title)); break;
    }
    return list;
  }, [products, data, palette, selSizes, selColors, selPrices, selFacets, sort]);

  const visible = filtered.slice(0, visibleCount);
  const hasMore = filtered.length > visibleCount;

  return (
    <div className="min-h-screen bg-white">
      <Header />

      {/* Collection hero — full-width, 45vh, name bottom-left.
          Sub-collections listed in NO_HERO skip the banner and get a plain
          title strip instead (Joshua, 26 Sept 2026): the parent already
          carries the visual. */}
      {NO_HERO.has(handle) ? (
        <section className="container-px border-b border-[#EBEBEB] pb-6 pt-5 md:pb-8 md:pt-7">
          {PARENT[handle] && (
            <nav aria-label="Breadcrumb" className="mb-3 flex items-center gap-1.5 text-[11px] text-[#888888]">
              <Link to="/" className="hover:text-[#0a0a0a]">Home</Link>
              <span>/</span>
              <Link to="/collections/$handle" params={{ handle: PARENT[handle].handle }} className="hover:text-[#0a0a0a]">{PARENT[handle].label}</Link>
              <span>/</span>
              <span className="text-[#0a0a0a]">{title}</span>
            </nav>
          )}
          <h1 className="font-serif text-[28px] font-light leading-none text-[#0a0a0a] md:text-[34px]">{title}</h1>
          {description && <p className="mt-2.5 max-w-[600px] text-[13px] leading-relaxed text-[#555555]">{description}</p>}
        </section>
      ) : (
      <section className="relative h-[45vh] w-full overflow-hidden bg-[#f5f5f5]">
        {heroVideoFor(handle) ? (
          <HeroVideo video={heroVideoFor(handle)!} />
        ) : heroImage ? (
          <EditorialImage src={heroImage} alt={title} position={HERO_POS[handle] ?? "center"} hover={false} eager />
        ) : null}
        <div className="absolute inset-0 bg-gradient-to-t from-black/45 via-black/5 to-transparent" />
        <div className="absolute bottom-7 left-7 z-10 max-w-lg">
          <h1 className="text-[11px] uppercase tracking-widest text-white">{title}</h1>
          {description && (
            <p className="mt-1.5 text-[12px] leading-snug text-white/85">{description}</p>
          )}
        </div>
      </section>
      )}

      {/* v246: no category tile row - it only led to the other collections
          (CategoryTiles below is unused until they come back). */}

      {/* Sticky filter bar — 56px, white, hairline border */}
      <div className="sticky top-[88px] z-30 border-b border-[#EBEBEB] bg-white">
        <div className="container-px flex h-14 items-center justify-between gap-4">
          <div className="no-scrollbar -mx-5 flex min-w-0 flex-1 items-center gap-6 overflow-x-auto px-5 md:mx-0 md:gap-8 md:overflow-visible md:px-0">
            {filterDefs.map((f) => (
              <FilterButton
                key={f.key}
                label={f.label}
                active={f.active}
                open={openFilter === f.key}
                onToggle={() => setOpenFilter((k) => (k === f.key ? null : f.key))}
              >
                {f.panel}
              </FilterButton>
            ))}

            {palette && (
              <button
                onClick={() => setPalette(undefined)}
                className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-pill border border-[#0a0a0a] px-3 py-1 text-[11px] uppercase tracking-[0.1em] text-[#0a0a0a] transition-opacity hover:opacity-60"
              >
                Colour: {palette} ✕
              </button>
            )}
            {activeCount > 0 && (
              <button
                onClick={() => {
                  setSelSizes(new Set());
                  setSelColors(new Set());
                  setSelPrices(new Set());
                  setSelFacets({});
                  setPalette(undefined);
                  setVisibleCount(PAGE_SIZE);
                }}
                className="shrink-0 whitespace-nowrap text-[11px] uppercase tracking-[0.14em] text-[#888888] transition-colors hover:text-[#0a0a0a]"
              >
                Clear
              </button>
            )}
          </div>

          <span className="hidden shrink-0 text-[11px] uppercase tracking-[0.14em] text-[#888888] md:inline">
            {filtered.length} {filtered.length === 1 ? "Item" : "Items"}
          </span>
        </div>

        {/* Mobile: open filter renders as a full-width strip below the bar,
            keeping the bar itself a fixed single line */}
        {openDef && (
          <div className="border-t border-[#EBEBEB] bg-white px-5 pb-5 pt-4 md:hidden">
            {openDef.panel}
          </div>
        )}
      </div>

      {/* Product grid — 4 col / 2 col, 12px / 8px gaps, no chrome.
          Mobile: grid starts right under the filter bar (SKIMS layout). */}
      <section className="container-px pb-10 pt-4 md:py-14">
        {visible.length === 0 ? (
          <div className="py-24 text-center">
            <h2 className="font-serif text-2xl font-light text-[#0a0a0a]">
              Nothing matches those filters
            </h2>
            <p className="mt-2 text-[13px] text-[#888888]">
              Try removing a filter to see more of the collection.
            </p>
          </div>
        ) : (
          <>
            {/* Phones: edge to edge with a 1 px gutter, as on skims.com (v175);
                -mx-5 cancels container-px. */}
            <div className="-mx-5 grid grid-cols-2 gap-x-px gap-y-8 md:mx-0 md:grid-cols-4 md:gap-x-3 md:gap-y-12">
              {visible.map((p) => (
                <ProductCard key={p.node.id} product={p} bleed />
              ))}
            </div>

            {/* End-of-collection count (SKIMS pattern) */}
            <p className="mt-14 text-center text-[11px] uppercase tracking-[0.14em] text-[#888888]">
              You've viewed {visible.length} of {filtered.length}{" "}
              {filtered.length === 1 ? "item" : "items"}
            </p>

            {hasMore && (
              <div className="mt-6 flex justify-center">
                <button
                  onClick={() => setVisibleCount((c) => c + PAGE_SIZE)}
                  className="inline-flex h-12 w-[200px] items-center justify-center rounded-control border border-[#0a0a0a] bg-transparent text-[11px] uppercase tracking-[0.16em] text-[#0a0a0a] transition-colors duration-[250ms] hover:bg-[#0a0a0a] hover:text-white"
                >
                  Load More
                </button>
              </div>
            )}
          </>
        )}
      </section>

      {PARENT[handle] && <MoreFrom parent={PARENT[handle]} exclude={products.map((p) => p.node.handle)} />}

      <Footer />
    </div>
  );
}
