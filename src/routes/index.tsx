import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, useRef, useEffect } from "react";
import { Header } from "@/components/site/Header";
import { Footer } from "@/components/site/Footer";
import { freeShippingThresholdFmt, useShippingCountry } from "@/lib/shipping";
import { inFreeDeliveryCountry } from "@/lib/freeDelivery";
import { DUO_DEAL } from "@/lib/duoDeal";
import { BF_ENDS, BF_TIERS, useBlackFriday } from "@/lib/blackFriday";
import { DEC_FAQ_HOW, DEC_FAQ_MIX, DEC_HERO_LINES, DEC_HERO_NOTE, useDecemberOffer } from "@/lib/decemberOffer";
import { usePreferences } from "@/lib/preferences";
import { useQuery } from "@tanstack/react-query";
import { fetchProductsByHandles, shopifyImg, type ShopifyProduct } from "@/lib/shopify";
import { ProductCard } from "@/components/site/ProductCard";
import { getCreatorVideos, useCreatorVideos, type CreatorVideo } from "@/lib/creatorVideos";
import { CreatorBand } from "@/components/site/CreatorVideos";
import { TopSlider } from "@/components/site/TopSlider";
import { DoorOpen, LockKeyhole, PackageCheck, RotateCcw, Shirt, Truck, Waves } from "lucide-react";
import { FOCUS_COLLECTION } from "@/lib/focusStore";
import { deliveryLines, estimateDelivery } from "@/lib/deliveryEstimate";
import { useUkDay } from "@/lib/ukDay";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { SOCIAL_LINKS } from "@/lib/socialLinks";
import { RETURN_POLICY_LD } from "@/lib/returnPolicyLd";
import { allPriced, storeWhen } from "@/lib/edgeCache";

import { mediaUrl } from "@/lib/videoRange";
/* Videos load from /media/ so they're answered in byte ranges (v198). */
import heroVideoAssetImg from "@/assets/media/hero.mp4";
const heroVideoAsset = { url: mediaUrl(heroVideoAssetImg) };
/* v228 (owner): the second hero clip, a 16:9 cut and a 4:5 phone cut. */
import heroStaircaseVideoImg from "@/assets/media/hero-staircase.mp4";
import heroStaircaseMobileVideoImg from "@/assets/media/hero-staircase-mobile.mp4";
const heroStaircaseVideo = { url: mediaUrl(heroStaircaseVideoImg), mobileUrl: mediaUrl(heroStaircaseMobileVideoImg) };
/** How long the next hero turn takes to slide in (v229, owner: a slide, not
    v228's fade). The outgoing one slides out to the left meanwhile. */
const HERO_SLIDE_MS = 900;
/* v229 (owner): a still between the two clips - the Long Sleeve worn in Black
   with the Bright Red on a hanger, for the multi-buy. A 16:9 cut and a 9:16
   phone cut, each at two widths. */
import heroStillImg from "@/assets/home/hero-rotation-desktop-1600.webp";
import heroStillLargeImg from "@/assets/home/hero-rotation-desktop-2560.webp";
import heroStillPhoneImg from "@/assets/home/hero-rotation-phone-960.webp";
import heroStillPhoneLargeImg from "@/assets/home/hero-rotation-phone-1440.webp";
/** How long the still stays up (its slide in included) before the next clip. */
const HERO_STILL_MS = 6000;
/** The product the still shows. */
const HERO_STILL_HANDLE = "seamless-shaping-long-sleeve-bodysuit";
/** The hero's turns: the bedroom film, the still, the staircase walk. */
type HeroTurn = 0 | 1 | 2;
/** The order they play in: the film first, or - while the December offer
    runs (v249, ads chat's homepage brief) - the Daily Rotation still first,
    the film second, then the staircase walk. */
const HERO_ORDER: readonly HeroTurn[] = [0, 1, 2];
const HERO_ORDER_STILL_FIRST: readonly HeroTurn[] = [1, 0, 2];
/** Where a turn's layer is: showing, slid out to the left, or waiting on the right. */
type HeroSpot = "in" | "left" | "right";
/* Sliding in or out takes HERO_SLIDE_MS (set inline); going back to wait on
   the right is instant, out of sight. With reduced motion the turns just cut. */
const HERO_SPOT_CLASS: Record<HeroSpot, string> = {
  in: "translate-x-0 transition-transform motion-reduce:transition-none",
  left: "-translate-x-full transition-transform motion-reduce:transition-none",
  right: "translate-x-full transition-none",
};
import heroPosterAssetImg from "@/assets/media/hero-poster.jpg";
const heroPosterAsset = { url: heroPosterAssetImg };

const heroVideo = heroVideoAsset.url;
const heroPoster = heroPosterAsset.url;

/* v246 (ads chat, 1 Dec 2026, "focus the store"): the hero's line under the
   headline, and the page's description - bodysuits only now. */
const HERO_LINE = "Bodysuits built to hold where it helps and stay put all day.";

/* v256 (SEO brief 5.1, 13 Dec 2026): who runs the site, for Google. The
   store (OnlineStore is the Organization type Google recommends for an online
   shop) with its social profiles and the store-wide return policy
   (lib/returnPolicyLd), and the site itself - with og:site_name (root), the
   name Google shows for it. No SearchAction (Google retired the sitelinks
   search box in Nov 2024, and the site's search has no results URL) and no
   logo until a square PNG exists. The title and description stay as they are
   (owner, 13 Dec 2026: the homepage will lead with a new product in January). */
const ORGANIZATION_LD = {
  "@context": "https://schema.org",
  "@type": "OnlineStore",
  "@id": "https://auvellawear.com/#organization",
  name: "Auvella",
  url: "https://auvellawear.com/",
  sameAs: Object.values(SOCIAL_LINKS),
  hasMerchantReturnPolicy: RETURN_POLICY_LD,
};
const WEBSITE_LD = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  "@id": "https://auvellawear.com/#website",
  name: "Auvella",
  url: "https://auvellawear.com/",
  publisher: { "@id": "https://auvellawear.com/#organization" },
};

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Auvella — Built for the day, not the photo." },
      { name: "description", content: HERO_LINE },
      { property: "og:title", content: "Auvella — Built for the day, not the photo." },
      { property: "og:description", content: HERO_LINE },
      // v256: one address for the homepage, whatever is added to it (?fbclid=, ?utm_...).
      { property: "og:url", content: "https://auvellawear.com/" },
      { "script:ld+json": ORGANIZATION_LD },
      { "script:ld+json": WEBSITE_LD },
    ],
    links: [{ rel: "canonical", href: "https://auvellawear.com/" }],
  }),
  // Server-rendered so the row is in the first paint and nothing below it
  // shifts - but never at the hero's expense: if Shopify fails or is slow the
  // page renders without it and the client fetches it instead.
  // v241: the creator videos too (lib/creatorVideos: a 10-minute copy, 1.5 s at most).
  loader: async ({ context }): Promise<{ essentials: ShopifyProduct[]; creators: CreatorVideo[] }> => {
    const [essentials, creators] = await Promise.all([
      Promise.race([
        context.queryClient.ensureQueryData(essentialsQuery).catch(() => []),
        new Promise<ShopifyProduct[]>((resolve) => setTimeout(() => resolve([]), 2500)),
      ]),
      getCreatorVideos(),
    ]);
    return { essentials, creators };
  },
  // v263: kept for everyone (lib/edgeCache) only with the bodysuits and their
  // prices. None at all means they didn't load; three of the four is Shopify's
  // answer, one is a draft. The videos don't count: a page without them asks for
  // them itself, and their list failing mustn't make every visitor wait for it.
  headers: ({ loaderData }) =>
    storeWhen(!!loaderData && loaderData.essentials.length > 0 && allPriced(loaderData.essentials)),
  component: Index,
});

/* ------------------------------------------------------------------ */
/* Start with the essentials — the three launch bodysuits under the    */
/* hero (v186, owner's brief 14 Oct 2026). Labels and lines are the    */
/* owner's; each line is backed by the product's own description.      */
/* v249 (ads chat, homepage brief): the Strapless fourth, with the     */
/* brief's own line (owner's pick, 2 Dec 2026).                        */
/* ------------------------------------------------------------------ */
const ESSENTIALS = [
  {
    handle: "one-piece-shapewear-bodysuit-with-tummy-control",
    label: "Best for everyday",
    line: "Open gusset. No waist seam. All-day hold.",
  },
  {
    handle: "seamless-shaping-long-sleeve-bodysuit",
    label: "Best for easy dressing",
    // v273 (owner, 27 Dec 2026): the real one has no front buttons.
    line: "One piece. No hem to untuck.",
  },
  {
    handle: "seamless-sculpting-bodysuit",
    label: "Best for low-back outfits",
    line: "Low U-back. Shape without showing.",
  },
  {
    handle: "strapless-tummy-control-body-shaper",
    label: "Best for strapless outfits",
    line: "Strapless. Wear it under off-shoulder and bandeau tops.",
  },
];

const essentialsQuery = {
  queryKey: ["home-essentials"],
  // fetchProductsByHandles swallows errors as []; throw instead, so a failed
  // refetch (e.g. after a Ship-to switch) keeps the cards already on screen.
  // v263: half an answer is no answer either (orThrow).
  queryFn: async () => {
    const products = await fetchProductsByHandles(
      ESSENTIALS.map((e) => e.handle),
      { orThrow: true },
    );
    if (!products.length) throw new Error("essentials unavailable");
    return products;
  },
  staleTime: 5 * 60_000,
};

/** The essentials' products. Seeded from the loader; a live query so a
    Ship-to switch refetches them in the shopper's currency like every other
    price on the site (root route). An empty loader result (Shopify down/slow)
    seeds nothing, so it retries. */
function useEssentials(): ShopifyProduct[] {
  const initial = Route.useLoaderData().essentials;
  const { data = [] } = useQuery({
    ...essentialsQuery,
    initialData: initial.length ? initial : undefined,
    // v263: dated "long ago", so the browser still fetches live prices once it
    // has drawn these (as components/site/AddOns does): the page may be an edge
    // copy up to 5 minutes old.
    initialDataUpdatedAt: initial.length ? 0 : undefined,
  });
  return data;
}

function EssentialsSection() {
  const data = useEssentials();
  const cards = ESSENTIALS.flatMap((e) => {
    const product = data.find((p) => p.node.handle === e.handle);
    return product ? [{ ...e, product }] : [];
  });
  if (!cards.length) return null;

  return (
    <section aria-labelledby="essentials-heading" className="bg-white">
      <div className="container-px pt-10 pb-12 md:pt-14 md:pb-16">
        <div className="text-center">
          <h2 id="essentials-heading" className="font-serif text-[28px] font-light text-[#0a0a0a]">
            Start with the essentials
          </h2>
          <p className="mt-2 text-[13px] leading-relaxed text-[#555555]">
            Four ways to feel held, smooth and comfortable all day.
          </p>
        </div>
        {/* Phones: a swipe row with the next card peeking (pb-2 keeps the
            selected swatch's ring from being clipped by the scroller).
            Desktop: four columns. v249: "2 for £X" under each price while
            the December offer runs (ProductCard). */}
        <ul className="no-scrollbar -mx-5 mt-7 flex snap-x snap-mandatory scroll-px-5 gap-3 overflow-x-auto overscroll-x-contain px-5 pb-2 md:mx-0 md:grid md:grid-cols-4 md:gap-4 md:overflow-visible md:px-0 md:pb-0">
          {cards.map(({ product, label, line }) => (
            <li key={product.node.id} className="w-[78%] shrink-0 snap-start md:w-auto">
              <ProductCard product={product} badge={label} note={line} twoFor />
            </li>
          ))}
        </ul>
        <div className="mt-8 text-center">
          <Link
            to="/collections/$handle"
            params={{ handle: "bodysuits" }}
            className="inline-flex items-center justify-center rounded-control border border-[#0a0a0a] px-6 py-3.5 text-[12px] uppercase tracking-[0.2em] text-[#0a0a0a] transition-colors hover:bg-[#0a0a0a] hover:text-white"
          >
            Shop all bodysuits
          </Link>
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* v249 (ads chat, 1 Dec 2026, homepage brief) — "What's the outfit?"  */
/* ------------------------------------------------------------------ */

/*
 * Four tiles, each the bodysuit made for that outfit: 2x2 on phones, four
 * across from 768px, about 480px tall on a phone with the heading, so the
 * words sit on the photo. The link opens the bodysuit in the colour shown while
 * that colour is in stock. The product name is Shopify's own title once loaded,
 * the brief's until then.
 * v268 (ads chat, 24 Dec 2026): every tile shows the outfit itself, a picture
 * that comes with the site, so it doesn't change with the photos in Shopify.
 * The dresses and the T-shirt aren't ours: the small photo in the corner is what
 * she buys, one of the product's own in Shopify, named here (the row's product
 * query carries only the first six images of each).
 */
import outfitEverydayImg from "@/assets/home/outfit-tummy-control-everyday-v1.webp";
import outfitLongSleeveImg from "@/assets/home/outfit-long-sleeve-bright-red-jeans-v1.webp";
import outfitLowBackImg from "@/assets/home/outfit-open-back-low-back-dress-v1.webp";
import outfitOffShoulderImg from "@/assets/home/outfit-strapless-off-shoulder-dress-v1.webp";
const STORE_FILES = "https://cdn.shopify.com/s/files/1/0988/0738/2311/files/";
const OUTFITS = [
  {
    label: "Backless or low-back dress",
    handle: "seamless-sculpting-bodysuit",
    name: "Open-Back Sculpting Bodysuit",
    photo: outfitLowBackImg,
    bodysuit: "open-back-sculpting-bodysuit-coffee-7.jpg",
    colour: "Coffee",
  },
  {
    label: "Strapless or off-shoulder",
    handle: "strapless-tummy-control-body-shaper",
    name: "Strapless Tummy Control Bodysuit",
    photo: outfitOffShoulderImg,
    bodysuit: "strapless-tummy-control-bodysuit-black-5.jpg",
    colour: "Black",
  },
  {
    label: "Worn as a top, with jeans or a skirt",
    handle: "seamless-shaping-long-sleeve-bodysuit",
    name: "Seamless Long Sleeve Shaping Bodysuit",
    photo: outfitLongSleeveImg,
    bodysuit: "seamless-long-sleeve-shaping-bodysuit-bright-red-5.jpg",
    colour: "Bright Red",
  },
  {
    label: "Under everyday outfits",
    handle: "one-piece-shapewear-bodysuit-with-tummy-control",
    name: "Tummy Control Sculpting Bodysuit",
    photo: outfitEverydayImg,
    bodysuit: "tummy-control-sculpting-bodysuit-nude-5.jpg",
    colour: "Nude",
  },
] as const;

function inStockIn(product: ShopifyProduct | undefined, colour: string): boolean {
  return !!product?.node.variants.edges.some(
    ({ node: v }) => v.availableForSale && v.selectedOptions.some((o) => /colou?r/i.test(o.name) && o.value === colour),
  );
}

function OutfitSection() {
  const data = useEssentials();
  return (
    <section aria-labelledby="outfit-heading" data-outfits="" className="bg-white">
      <div className="container-px pt-8 pb-8 md:pt-12 md:pb-14">
        <div className="text-center">
          <h2 id="outfit-heading" className="font-serif text-[28px] font-light text-[#0a0a0a]">
            What's the outfit?
          </h2>
          <p className="mt-1 text-[13px] leading-relaxed text-[#555555]">Pick the bodysuit made for it.</p>
        </div>
        <ul className="mt-5 grid grid-cols-2 gap-2.5 md:mt-8 md:grid-cols-4 md:gap-4">
          {OUTFITS.map((o) => {
            const product = data.find((p) => p.node.handle === o.handle);
            return (
              <li key={o.handle}>
                <Link
                  to="/product/$handle"
                  params={{ handle: o.handle }}
                  search={inStockIn(product, o.colour) ? { colour: o.colour } : {}}
                  data-outfit={o.handle}
                  className="group relative block aspect-square overflow-hidden bg-[#eeeeee]"
                >
                  <img
                    src={o.photo}
                    alt=""
                    loading="lazy"
                    decoding="async"
                    className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
                  />
                  <span aria-hidden="true" className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-black/60 via-black/25 to-transparent" />
                  <img
                    src={shopifyImg(`${STORE_FILES}${o.bodysuit}`, 240)}
                    alt=""
                    aria-hidden="true"
                    loading="lazy"
                    decoding="async"
                    className="absolute right-2 top-2 aspect-[4/5] w-[27%] border-2 border-white bg-[#eeeeee] object-cover shadow-[0_1px_6px_rgba(0,0,0,0.18)] md:right-3.5 md:top-3.5 md:w-1/4"
                  />
                  <span className="absolute inset-x-0 bottom-0 p-2.5 md:p-4">
                    {/* A size smaller where the longest label would take a third line and reach the small photo. */}
                    <span className="block text-[13px] font-medium leading-tight text-white max-[339px]:text-[12px] min-[820px]:text-[15px]">
                      {o.label}
                    </span>
                    <span className="mt-0.5 block text-[11px] leading-snug text-white/80 md:text-[12px]">
                      {product?.node.title ?? o.name}
                    </span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

/* v242: the homepage's "Real try-ons" band (show_on_homepage entries), in
   v241's spot under the three bodysuits. v249: after "What's the outfit?". */
function HomeCreators() {
  const all = useCreatorVideos(Route.useLoaderData().creators);
  const videos = all.filter((v) => v.showOnHomepage);
  return <CreatorBand videos={videos} place="home" />;
}

/* ------------------------------------------------------------------ */
/* v249 (ads chat, homepage brief) — "The details"                     */
/* ------------------------------------------------------------------ */

/* Three facts about how two of the bodysuits are made, each naming the one
   it's true of (owner, 2 Dec 2026). About 330px tall on a phone. */
const DETAILS = [
  {
    icon: Waves,
    title: "One continuous knit",
    text: "The Tummy Control Sculpting one-piece is one continuous knit from bust to thigh, so there's no waistband to dig in and no seam to print through a dress.",
  },
  {
    icon: DoorOpen,
    title: "Open gusset",
    text: "The Tummy Control Sculpting one-piece has an open gusset, so you never undress in a cubicle.",
  },
  {
    icon: Shirt,
    title: "No hem to untuck",
    text: "The Seamless Long Sleeve is one piece, so there's no top to tuck back in.",
  },
];

function DetailsSection() {
  return (
    <section aria-labelledby="details-heading" data-details="" className="bg-white">
      <div className="container-px pt-8 pb-4 md:pt-14 md:pb-8">
        <h2 id="details-heading" className="text-center font-serif text-[28px] font-light text-[#0a0a0a]">
          The details
        </h2>
        <ul className="mx-auto mt-4 grid max-w-xl gap-3.5 md:mt-8 md:max-w-5xl md:grid-cols-3 md:gap-10">
          {DETAILS.map(({ icon: Icon, title, text }) => (
            <li key={title} className="flex gap-3">
              <Icon aria-hidden="true" className="mt-px h-5 w-5 shrink-0 text-[#B99099]" strokeWidth={1.5} />
              <div>
                <p className="text-[14px] font-semibold leading-snug text-[#0a0a0a]">{title}</p>
                <p className="mt-0.5 text-[13px] leading-[1.45] text-[#555555]">{text}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* v249 (ads chat, homepage brief) — "Questions"                       */
/* ------------------------------------------------------------------ */

/*
 * Five questions, all shut; one tap opens one (and shuts the last). The two
 * about the offer go with it on Fri 1 Jan. Delivery comes from the product
 * pages' own logic (lib/deliveryEstimate) - no dates written here, and the
 * Christmas line only while it's true. Returns say exactly what the policy
 * does: no "free returns", no money-back promise.
 */
function FaqSection() {
  const december = useDecemberOffer();
  const { country } = useShippingCountry();
  const ukDay = useUkDay();
  const lines = deliveryLines(country, ukDay);
  const where = country.code === "GB" ? "Tracked UK delivery." : `Tracked delivery to ${estimateDelivery(country, ukDay)?.countryName}.`;
  const items: { id: string; q: string; a: string; link?: { label: string; slug: string } }[] = [
    ...(december
      ? [
          { id: "offer", q: "How does the December offer work?", a: DEC_FAQ_HOW },
          { id: "mix", q: "Can I mix styles and colours?", a: DEC_FAQ_MIX },
        ]
      : []),
    lines
      ? {
          id: "delivery",
          q: "When will it arrive?",
          a: `${where} Every bodysuit page shows the dates for an order placed today.${lines.christmas ? ` ${lines.christmas}.` : ""}`,
        }
      : {
          // No courier figure for this country, so no dates on the pages either.
          id: "delivery",
          q: "When will it arrive?",
          a: "Tracked delivery. Delivery times are on our Shipping page.",
          link: { label: "Shipping", slug: "shipping" },
        },
    {
      id: "returns",
      q: "Can I return it?",
      a: "Yes, within 30 days of delivery, unworn and unwashed with the tags on, for a refund or exchange.",
      link: { label: "Returns & Exchanges", slug: "returns" },
    },
    {
      id: "size",
      q: "Which size am I?",
      // v250 (ads chat brief): the same answer everywhere, no "UK" - the
      // guide opens on the shopper's own size system.
      a: "Use the Size Guide on each bodysuit page. It shows UK, US and EU sizes, with measurements in cm and inches.",
      link: { label: "Size Guide", slug: "size-guide" },
    },
  ];
  return (
    <section aria-labelledby="faq-heading" data-faq="" className="bg-white">
      <div className="container-px pt-8 pb-8 md:pt-12 md:pb-14">
        <h2 id="faq-heading" className="text-center font-serif text-[28px] font-light text-[#0a0a0a]">
          Questions
        </h2>
        <Accordion type="single" collapsible className="mx-auto mt-4 max-w-2xl border-t border-[#e5e5e5] md:mt-6">
          {items.map((item) => (
            <AccordionItem key={item.id} value={item.id} data-faq-item={item.id} className="border-[#e5e5e5]">
              <AccordionTrigger className="gap-4 py-3 font-sans text-[14px] font-medium leading-snug text-[#0a0a0a] hover:no-underline">
                {item.q}
              </AccordionTrigger>
              <AccordionContent className="pb-4 pr-8 text-[13px] leading-relaxed text-[#555555]">
                <p>{item.a}</p>
                {item.link && (
                  <Link
                    to="/pages/$slug"
                    params={{ slug: item.link.slug }}
                    className="mt-1.5 inline-block text-[#0a0a0a] underline underline-offset-4 transition-opacity hover:opacity-60"
                  >
                    {item.link.label}
                  </Link>
                )}
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </div>
    </section>
  );
}

/* v247 (owner, 1 Dec 2026): no "The fixes" row (v246's FixesSection, after
   the creator band). The Stick-On Push-Up Bra and Lift Tape are made for the
   bodysuits, so they're sold in "Complete the look" only (lib/focusStore). */

/** Runs a CSS marquee animation only while the row is on screen — giant
    continuously-animating layers are a scroll-jank tax otherwise. */
function useMarqueeInView() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    el.style.animationPlayState = "paused";
    const obs = new IntersectionObserver(
      ([entry]) => {
        el.style.animationPlayState = entry.isIntersecting ? "running" : "paused";
      },
      { threshold: 0 },
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);
  return ref;
}

function Index() {
  /* v249 (ads chat, homepage brief): while the December offer runs the hero
     opens on the Daily Rotation still - the offer - with the bedroom film
     second; from Fri 1 Jan 00:00 UK (the same clock, lib/blackFriday) it
     opens on the film again. Set once per visit: the phase the page was
     rendered with (hydration-safe), so a page left open past midnight keeps
     its order and only the still's words change. */
  const december = useDecemberOffer();
  const [stillFirst] = useState(december);
  const firstTurn: HeroTurn = stillFirst ? 1 : 0;
  const [videoReady, setVideoReady] = useState(false);
  const [autoplayBlocked, setAutoplayBlocked] = useState(false);
  const [introGone, setIntroGone] = useState(true);
  const [minIntroDone, setMinIntroDone] = useState(true);
  const videoRef = useRef<HTMLVideoElement>(null);
  /* v228: the second hero clip. v229: the still between the clips, whose
     turn it is, where each turn's layer is, the bars and the pause button. */
  const video2Ref = useRef<HTMLVideoElement>(null);
  const stillRef = useRef<HTMLImageElement>(null);
  const barRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const turnRef = useRef<HeroTurn>(firstTurn);
  const [turn, setTurn] = useState<HeroTurn>(firstTurn);
  const [spots, setSpots] = useState<HeroSpot[]>(stillFirst ? ["right", "in", "right"] : ["in", "right", "right"]);
  // Opening on the still, it's in the first paint (server-rendered).
  const [loadStill, setLoadStill] = useState(stillFirst);
  const pausedRef = useRef(false);
  const [paused, setPaused] = useState(false);
  const pauseHeroRef = useRef<(paused: boolean) => void>(() => {});
  const { country } = useShippingCountry();
  const freeFromTwo = inFreeDeliveryCountry(country.code);
  const blackFriday = useBlackFriday();

  /* v228/v229 (owner): the hero takes three turns - the bedroom film, the
     Daily Rotation still, then the staircase walk - like a slideshow: the
     next turn slides in from the right over HERO_SLIDE_MS as the last one
     slides out to the left, so the loop never stops on a frame. A film's turn
     ends HERO_SLIDE_MS before its clip does (it plays out as it leaves); the
     still's lasts HERO_STILL_MS. The still and the staircase clip (phone cuts
     below 768px) only load once the first clip is playing, so they never hold
     up the opening frame; one that isn't ready in time is skipped. One bar
     per turn fills as it plays. Off screen, in a hidden tab or paused,
     nothing moves on (the hero video used to decode frames for the entire
     scroll).
     v249: in December the still opens (HERO_ORDER_STILL_FIRST) and is in
     the first paint; the film loads once the still has, and is started out
     of sight to see that it plays - it only takes its turn once it has, so a
     phone that won't autoplay (Low Power Mode, data saver) keeps the still
     rather than sliding to a frozen film. */
  useEffect(() => {
    const a = videoRef.current;
    const b = video2Ref.current;
    if (!a || !b) return;
    const slideS = HERO_SLIDE_MS / 1000;
    const order = stillFirst ? HERO_ORDER_STILL_FIRST : HERO_ORDER;
    const clip = (t: HeroTurn) => (t === 0 ? a : t === 2 ? b : null);
    const stillReady = () => {
      const img = stillRef.current;
      return !!img && img.complete && img.naturalWidth > 0;
    };
    /** The film has played (opening on it, it autoplays from the start). */
    let filmPlays = !stillFirst;
    /** Whether a turn can be handed to now. */
    const ready = (t: HeroTurn) => (t === 1 ? stillReady() : t === 0 ? filmPlays : b.readyState >= 3 && filmPlays);
    let inView = true;
    let sliding = false;
    let slideTimer: number | undefined;
    let raf = 0;
    let last = 0;
    /** How long the still has been up this turn, its slide in included. */
    let stillMs = 0;
    let restAsked = false;

    /* v249: opening on the still - the film starts loading once the still
       has (2.5 s at most), and plays for a moment out of sight. */
    let filmAsked = false;
    let probing = false;
    let filmTimer: number | undefined;
    const onFilmPlaying = () => {
      filmPlays = true;
    };
    const tryFilm = () => {
      if (filmPlays || probing || turnRef.current === 0) return;
      probing = true;
      a.play()
        .then(() => {
          if (turnRef.current === 0) return;
          a.pause();
          a.currentTime = 0;
        })
        .catch(() => {})
        .finally(() => {
          probing = false;
        });
    };
    const loadFilm = () => {
      if (filmAsked) return;
      filmAsked = true;
      window.clearTimeout(filmTimer);
      a.preload = "auto";
      a.load();
      tryFilm();
    };
    // A tap lets a phone play what it wouldn't autoplay.
    const retryFilm = () => {
      if (filmAsked) tryFilm();
    };

    /* On the first clip's first timeupdate, not its "playing" event: the clip
       usually starts before this effect is listening, and the rest then only
       loaded once it had looped (v228 played it twice before the staircase). */
    const loadRest = () => {
      restAsked = true;
      setLoadStill(true);
      if (b.getAttribute("src")) return;
      b.src = window.matchMedia("(min-width: 768px)").matches ? heroStaircaseVideo.url : heroStaircaseVideo.mobileUrl;
      b.load();
    };

    const handTo = (next: HeroTurn) => {
      const from = turnRef.current;
      const out = clip(from);
      const into = clip(next);
      sliding = true;
      if (out) out.loop = false; // ends on its last frame instead of jumping back to the first
      if (into) {
        into.loop = true; // keeps going if the next turn can't happen
        into.currentTime = 0;
        if (inView && !pausedRef.current) into.play().catch(() => {});
      }
      if (next === 1) stillMs = 0;
      turnRef.current = next;
      setTurn(next);
      setSpots((s) => s.map((spot, i) => (i === next ? "in" : i === from ? "left" : spot)));
      slideTimer = window.setTimeout(() => {
        if (out) {
          out.pause();
          out.currentTime = 0;
        }
        // Out of sight, back round to the right for its next turn.
        setSpots((s) => s.map((spot, i) => (i === from && spot === "left" ? "right" : spot)));
        sliding = false;
      }, HERO_SLIDE_MS);
      return true;
    };
    /** The next turn in the order that's ready, skipping any that isn't (the
        still not loaded, the staircase clip not buffered, the film not yet
        playing) - or false to stay on this one (a clip then loops). Opening
        on the film: after it the still, else the staircase; after the still
        the staircase, else the film; after the staircase the film. */
    const advance = () => {
      const at = order.indexOf(turnRef.current);
      for (let i = 1; i < order.length; i++) {
        const next = order[(at + i) % order.length];
        if (ready(next)) return handTo(next);
      }
      return false;
    };
    const onTime = (e: Event) => {
      const v = e.currentTarget as HTMLVideoElement;
      if (!restAsked && v === a && v.currentTime > 0) loadRest();
      if (sliding || v !== clip(turnRef.current) || !v.duration) return;
      if (v.duration - v.currentTime <= slideS) advance();
    };
    const onEnded = (e: Event) => {
      const v = e.currentTarget as HTMLVideoElement;
      if (v !== clip(turnRef.current) || advance()) return;
      v.currentTime = 0;
      v.play().catch(() => {});
    };

    // Once a frame while running: the still's clock and the bars.
    const filled = (v: HTMLVideoElement) => (v.duration > slideS ? Math.min(1, v.currentTime / (v.duration - slideS)) : 0);
    const tick = (now: number) => {
      raf = 0;
      const dt = last ? Math.min(now - last, 100) : 0;
      last = now;
      const t = turnRef.current;
      if (t === 1) stillMs += dt;
      if (t === 1 && !sliding && stillMs >= HERO_STILL_MS) advance();
      // The bars go in the order the turns play: full before this one, empty after.
      const at = order.indexOf(turnRef.current);
      const progress = (u: HeroTurn) => (u === 1 ? Math.min(1, stillMs / HERO_STILL_MS) : filled(u === 0 ? a : b));
      order.forEach((u, i) => {
        const el = barRefs.current[i];
        if (el) el.style.transform = `scaleX(${i < at ? 1 : i > at ? 0 : progress(u)})`;
      });
      run();
    };
    const run = () => {
      if (!raf && inView && !pausedRef.current && !document.hidden) raf = requestAnimationFrame(tick);
    };
    const halt = () => {
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      last = 0;
    };
    /** Play or stop what's showing and the clock together. */
    const sync = () => {
      const v = clip(turnRef.current);
      if (inView && !pausedRef.current) {
        v?.play().catch(() => {});
        run();
      } else {
        v?.pause();
        halt();
      }
    };
    pauseHeroRef.current = (p) => {
      pausedRef.current = p;
      sync();
    };
    const obs =
      typeof IntersectionObserver === "undefined"
        ? null
        : new IntersectionObserver(
            ([entry]) => {
              inView = entry.isIntersecting;
              sync();
            },
            { threshold: 0.05 },
          );
    // The hero box, not a turn's layer: those slide out of sight in turn.
    obs?.observe(a.parentElement ?? a);
    const onVisibility = () => (document.hidden ? halt() : run());

    for (const v of [a, b]) {
      v.addEventListener("timeupdate", onTime);
      v.addEventListener("ended", onEnded);
    }
    a.addEventListener("playing", onFilmPlaying);
    document.addEventListener("visibilitychange", onVisibility);
    // v249: opening on the still, the film follows it in.
    const img = stillRef.current;
    if (stillFirst) {
      if (!img || img.complete) loadFilm();
      else {
        img.addEventListener("load", loadFilm);
        img.addEventListener("error", loadFilm);
        filmTimer = window.setTimeout(loadFilm, 2500);
      }
      window.addEventListener("touchend", retryFilm, { passive: true });
      window.addEventListener("click", retryFilm);
    }
    run();
    return () => {
      window.clearTimeout(slideTimer);
      window.clearTimeout(filmTimer);
      halt();
      obs?.disconnect();
      for (const v of [a, b]) {
        v.removeEventListener("timeupdate", onTime);
        v.removeEventListener("ended", onEnded);
      }
      a.removeEventListener("playing", onFilmPlaying);
      img?.removeEventListener("load", loadFilm);
      img?.removeEventListener("error", loadFilm);
      window.removeEventListener("touchend", retryFilm);
      window.removeEventListener("click", retryFilm);
      document.removeEventListener("visibilitychange", onVisibility);
      pauseHeroRef.current = () => {};
    };
    // stillFirst is fixed for the visit (useState above).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const togglePaused = () => {
    setPaused(!pausedRef.current);
    pauseHeroRef.current(!pausedRef.current);
  };

  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    v.volume = 0.2;
    let cancelled = false;

    const markReady = () => {
      if (cancelled) return;
      setVideoReady(true);
    };

    const tryPlay = () => {
      // v228: not while another turn is on (rewinding this one for its next
      // turn fires canplay again). v229: nor once the hero is paused.
      if (turnRef.current !== 0 || pausedRef.current) return;
      try {
        const p = v.play();
        if (p && typeof p.catch === "function") {
          p.catch((e: unknown) => {
            // Autoplay blocked (common on mobile) — reveal the page so the user
            // can see the poster + tap-to-play overlay instead of being stuck on intro.
            if ((e as { name?: string } | null)?.name === "NotAllowedError" && !cancelled) setAutoplayBlocked(true);
            markReady();
          });
        }
      } catch {
        markReady();
      }
    };

    // Only treat the hero as "ready" when it is actually rendering frames
    // (currentTime advances). This prevents the intro from fading on mobile
    // before the video has truly started playing.
    const onTimeUpdate = () => {
      if (v.currentTime > 0.05 && !v.paused) markReady();
    };
    const onPlaying = () => {
      if (!cancelled) setAutoplayBlocked(false);
      window.setTimeout(() => {
        if (v.currentTime > 0.05 && !v.paused) markReady();
      }, 120);
    };
    const onCanPlay = () => tryPlay();

    tryPlay();
    v.addEventListener("loadeddata", onCanPlay);
    v.addEventListener("canplay", onCanPlay);
    v.addEventListener("canplaythrough", onCanPlay);
    v.addEventListener("playing", onPlaying);
    v.addEventListener("timeupdate", onTimeUpdate);

    // Retry play on the first user interaction in case autoplay was blocked
    const retryOnInteract = () => tryPlay();
    window.addEventListener("touchstart", retryOnInteract, { once: true, passive: true });
    window.addEventListener("click", retryOnInteract, { once: true });

    // Minimum brand moment so the intro never flashes by on fast devices
    const minTimer = window.setTimeout(() => setMinIntroDone(true), 2800);
    // Hard safety net — never trap the user longer than 9s even on very slow networks
    const failsafe = window.setTimeout(markReady, 9000);

    return () => {
      cancelled = true;
      v.removeEventListener("loadeddata", onCanPlay);
      v.removeEventListener("canplay", onCanPlay);
      v.removeEventListener("canplaythrough", onCanPlay);
      v.removeEventListener("playing", onPlaying);
      v.removeEventListener("timeupdate", onTimeUpdate);
      window.removeEventListener("touchstart", retryOnInteract);
      window.removeEventListener("click", retryOnInteract);
      window.clearTimeout(minTimer);
      window.clearTimeout(failsafe);
    };
  }, []);

  // Remove intro from the DOM after the fade-out finishes
  const introReadyToFade = videoReady && minIntroDone;
  useEffect(() => {
    if (!introReadyToFade) return;
    const t = window.setTimeout(() => setIntroGone(true), 1100);
    return () => window.clearTimeout(t);
  }, [introReadyToFade]);

  // Lock page scroll while the intro overlay is on screen so mobile users
  // can't scroll the store behind the splash.
  useEffect(() => {
    if (introGone) return;
    const { body, documentElement: html } = document;
    const prevBodyOverflow = body.style.overflow;
    const prevHtmlOverflow = html.style.overflow;
    const prevTouch = body.style.touchAction;
    body.style.overflow = "hidden";
    html.style.overflow = "hidden";
    body.style.touchAction = "none";
    return () => {
      body.style.overflow = prevBodyOverflow;
      html.style.overflow = prevHtmlOverflow;
      body.style.touchAction = prevTouch;
    };
  }, [introGone]);

  return (
    <div className="min-h-screen bg-white">
      {/* v235 (owner, 13 Nov 2026): no first-visit shipping popup - the
          delivery dates show under Add to Bag and in the bag. */}


      <Header transparent />


      {/* HERO */}
      <section data-hero-turn={turn} className="relative w-full overflow-hidden">
        {/* Full-width landscape video */}
        {/* v203 (owner): straight into the video - no still poster first. Until
            the first frame arrives the box is the video's own opening colour
            (average of frame 0); the still shows only if the browser refuses
            to autoplay (iPhone Low Power Mode, data saver). v229: 4:3 on
            tablets, not 21:9 - the words ran up into the header there. */}
        <div className="relative w-full h-screen overflow-hidden bg-[#7c6952] md:aspect-[4/3] md:h-auto md:max-h-screen lg:aspect-auto lg:h-screen">
          {/* v229: each turn's layer slides in and out (HERO_SPOT_CLASS).
              v249: opening on the still, the film waits its turn - nothing
              loads until the still has (see above). */}
          <video
            ref={videoRef}
            src={heroVideo}
            autoPlay={!stillFirst}
            muted
            loop
            playsInline
            preload={stillFirst ? "none" : "auto"}
            style={{ transitionDuration: `${HERO_SLIDE_MS}ms` }}
            className={`absolute inset-0 h-full w-full object-cover will-change-transform ease-[cubic-bezier(0.77,0,0.175,1)] ${HERO_SPOT_CLASS[spots[0]]}`}
          />
          {/* v229: the still, waiting on the right until its turn. Not loaded
              until the first clip plays (see above). Wide screens keep her
              left of the words. v230 (owner): it holds still, no zoom. */}
          <div
            aria-hidden="true"
            style={{ transitionDuration: `${HERO_SLIDE_MS}ms` }}
            className={`absolute inset-0 overflow-hidden will-change-transform ease-[cubic-bezier(0.77,0,0.175,1)] ${HERO_SPOT_CLASS[spots[1]]}`}
          >
            {loadStill && (
              <picture>
                <source
                  media="(min-width: 768px)"
                  srcSet={`${heroStillImg} 1600w, ${heroStillLargeImg} 2560w`}
                  sizes="100vw"
                />
                <img
                  ref={stillRef}
                  src={heroStillPhoneImg}
                  srcSet={`${heroStillPhoneImg} 960w, ${heroStillPhoneLargeImg} 1440w`}
                  sizes="125vw"
                  alt=""
                  fetchPriority={stillFirst ? "high" : undefined}
                  decoding="async"
                  className="absolute inset-0 h-full w-full object-cover md:object-[80%_50%]"
                />
              </picture>
            )}
            {/* Phones: the words sit over her cream trousers, so a deeper shade there. */}
            <div className="absolute inset-x-0 bottom-0 h-[62%] bg-gradient-to-t from-ink/85 via-ink/55 via-45% to-transparent md:hidden" />
          </div>
          {/* v228: the staircase clip, waiting on the right until its turn. No
              src until the first clip plays (see above). */}
          <video
            ref={video2Ref}
            muted
            playsInline
            preload="auto"
            aria-hidden="true"
            style={{ transitionDuration: `${HERO_SLIDE_MS}ms` }}
            className={`absolute inset-0 h-full w-full object-cover will-change-transform ease-[cubic-bezier(0.77,0,0.175,1)] ${HERO_SPOT_CLASS[spots[2]]}`}
          />
          {/* v249: never over the still - opening on it, a film that won't
              play just doesn't take its turn. */}
          {autoplayBlocked && !stillFirst && (
            <img
              src={heroPoster}
              alt=""
              aria-hidden="true"
              decoding="async"
              className="pointer-events-none absolute inset-0 h-full w-full object-cover"
            />
          )}
          {/* Bottom-right gradient for text readability */}
          <div className="absolute inset-0 bg-gradient-to-l from-ink/70 via-ink/30 to-transparent" />
        </div>

        {/* Bottom-right text overlay. v229: the films' words and the still's
            share the spot and swap with the turn (the hidden set is inert);
            the bottom padding leaves room for the bars. */}
        <div className="absolute bottom-0 right-0 grid max-w-xl px-6 pt-6 pb-14 text-right md:p-12 md:pb-16 lg:p-16 lg:pb-20">
          <div
            inert={turn === 1}
            className={`col-start-1 row-start-1 self-end transition-opacity duration-500 ${turn === 1 ? "opacity-0" : "opacity-100 delay-300"}`}
          >
            <p className="text-[11px] uppercase tracking-[0.28em] text-cream/80 mb-4">The Auvella Edit</p>
            <h1 className="font-serif text-3xl md:text-5xl lg:text-6xl text-cream leading-[1.05]">
              Built for the day, not the photo.
            </h1>
            {/* v246 (ads chat, 1 Dec 2026): bodysuits only, one button. "Shop
                Best Sellers" and "Loved by women..." went (no sales or
                customers yet, so neither was true), and "Explore Sleep &
                Lounge" with the lounge tiles it scrolled to. */}
            <p className="mt-4 text-sm md:text-base text-cream/80 leading-relaxed max-w-md ml-auto">
              {HERO_LINE}
            </p>
            <div className="mt-6 flex flex-wrap justify-end gap-3">
              <Link
                to="/collections/$handle"
                params={{ handle: FOCUS_COLLECTION }}
                className="inline-flex items-center justify-center rounded-control bg-cream text-ink px-6 py-3.5 text-[12px] uppercase tracking-[0.2em] hover:bg-white transition-colors"
              >
                Shop Bodysuits
              </Link>
            </div>
          </div>
          {/* v229: the still's words - the multi-buy (lib/duoDeal, lib/perks:
              the wash bag comes with 3+ of one style), no deadline.
              v231: while Black Friday runs (lib/blackFriday, by the clock)
              they carry its rates and its real end; the wash bag line goes,
              as it needs 3+ of ONE style and Black Friday mixes any.
              v238 (ads chat, 24 Nov 2026): in December, second bodysuit half
              price and its real end (lib/decemberOffer), same clock. */}
          <div
            inert={turn !== 1}
            className={`col-start-1 row-start-1 self-end transition-opacity duration-500 ${turn === 1 ? "opacity-100 delay-300" : "opacity-0"}`}
          >
            <p className="text-[11px] uppercase tracking-[0.28em] text-cream/80 mb-3">
              {blackFriday ? "Black Friday" : "The Daily Rotation"}
            </p>
            <p className="font-serif text-[44px] italic leading-[0.98] text-cream md:text-5xl xl:text-[52px] 2xl:text-[64px]">
              One on.
              <br />
              One in the wash.
            </p>
            <p className="mt-4 text-[15px] leading-snug text-cream md:text-[17px]">
              {blackFriday ? (
                <>
                  {BF_TIERS[1].percent}% off two bodysuits.
                  <br />
                  {BF_TIERS[2].percent}% off three or more.
                </>
              ) : december ? (
                <>
                  {DEC_HERO_LINES[0]}
                  <br />
                  {DEC_HERO_LINES[1]}
                </>
              ) : (
                <>
                  {DUO_DEAL.percent}% off two. {DUO_DEAL.stockUpPercent}% off three or more,
                  <br />
                  plus a free wash bag.
                </>
              )}
            </p>
            <div className="mt-6 flex justify-end">
              <Link
                to="/product/$handle"
                params={{ handle: HERO_STILL_HANDLE }}
                className="inline-flex items-center justify-center rounded-control bg-cream text-ink px-6 py-3.5 text-[12px] uppercase tracking-[0.2em] hover:bg-white transition-colors"
              >
                Shop the Long Sleeve
              </Link>
            </div>
            {/* v249 (ads chat): in December one line, the brief's: the offer
                note, then free delivery where that offer applies. */}
            <p data-hero-note="" className="mt-4 text-xs text-cream/60 leading-relaxed">
              {blackFriday
                ? `${BF_TIERS[0].percent}% off one. Mix any bodysuits. Ends ${BF_ENDS}.`
                : december
                  ? DEC_HERO_NOTE
                  : "Mix sizes and colours of one style. Selected styles."}
              {freeFromTwo &&
                (december ? (
                  " Free delivery on 2+ items (excl. underwear)."
                ) : (
                  <>
                    <br />
                    Free delivery on 2+ items (excl. underwear).
                  </>
                ))}
            </p>
          </div>
        </div>

        {/* v229 (owner): one bar per turn, filling as it plays, and a pause. */}
        <div className="absolute left-6 right-6 bottom-5 flex items-center gap-3 md:left-auto md:right-12 md:bottom-7 md:w-72 lg:right-16 lg:bottom-9 lg:w-80">
          <div className="flex flex-1 gap-1.5" aria-hidden="true">
            {[0, 1, 2].map((i) => (
              <span key={i} className="relative h-[2px] flex-1 overflow-hidden rounded-full bg-cream/30">
                <span
                  ref={(el) => {
                    barRefs.current[i] = el;
                  }}
                  style={{ transform: "scaleX(0)" }}
                  className="absolute inset-0 origin-left bg-cream"
                />
              </span>
            ))}
          </div>
          <button
            type="button"
            onClick={togglePaused}
            aria-label={paused ? "Play slideshow" : "Pause slideshow"}
            className="-m-2 flex h-8 w-8 items-center justify-center text-cream/80 transition-colors hover:text-cream"
          >
            {paused ? (
              <svg width="10" height="12" viewBox="0 0 10 12" fill="currentColor" aria-hidden="true">
                <path d="M0 0.8v10.4a.6.6 0 0 0 .9.5l8.6-5.2a.6.6 0 0 0 0-1L.9.3A.6.6 0 0 0 0 .8z" />
              </svg>
            ) : (
              <svg width="10" height="12" viewBox="0 0 10 12" fill="currentColor" aria-hidden="true">
                <rect x="0" y="0" width="3" height="12" rx="0.5" />
                <rect x="7" y="0" width="3" height="12" rx="0.5" />
              </svg>
            )}
          </button>
        </div>
      </section>

      {/* v243 (ads chat): the trust bar, straight under the hero. */}
      <TrustBar />

      {/* v262 (ads chat): a normal top against the Long Sleeve, UK shoppers for
          now (lib/topSlider). */}
      <TopSlider page="home" />

      <EssentialsSection />

      {/* v249 (ads chat, homepage brief): which bodysuit for which outfit. */}
      <OutfitSection />

      {/* v242: "Real try-ons" - every creator video marked for the homepage
          (v241's "Styled by UK creators" row, restyled after Smooche). */}
      <HomeCreators />

      {/* v249: how they're made, then the questions people ask first. */}
      <DetailsSection />
      <FaqSection />

      {/* SECTION 6 — TRUST MARQUEE STRIP */}
      <MarqueeStrip />

      {/* BRAND QUOTE — statement */}
      <BrandStatement />

      <Footer />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* v243 — trust bar under the hero                                     */
/* ------------------------------------------------------------------ */

/*
 * Ads chat, 30 Nov 2026 ("trust look polish"): full width, 56px tall, blush
 * #FAF6F7, four items with small dusty rose #B99099 icons, 13px #151515; 2x2
 * on phones. The free-delivery item says "(excl. underwear)" like everywhere
 * else (owner, 30 Nov 2026), and where that offer doesn't apply it names the
 * country's own free-shipping threshold, as the marquee does.
 */
function TrustBar() {
  const { country } = useShippingCountry();
  const displayCurrency = usePreferences((s) => s.currency);
  const items = [
    {
      icon: Truck,
      text: inFreeDeliveryCountry(country.code)
        ? "Free delivery on 2+ items (excl. underwear)"
        : `Free shipping on orders over ${freeShippingThresholdFmt(displayCurrency)}`,
    },
    { icon: RotateCcw, text: "30-day returns" },
    { icon: PackageCheck, text: "Tracked delivery" },
    { icon: LockKeyhole, text: "Secure checkout" },
  ];
  return (
    <section aria-label="Shopping with us" data-trust-bar="" className="bg-[#FAF6F7]">
      <ul className="container-px grid grid-cols-2 gap-x-4 gap-y-3 py-3.5 md:flex md:h-14 md:items-center md:justify-center md:gap-x-12 md:py-0">
        {items.map(({ icon: Icon, text }) => (
          <li key={text} className="flex items-center gap-2 text-[13px] leading-[1.3] text-[#151515]">
            <Icon aria-hidden="true" className="h-[18px] w-[18px] shrink-0 text-[#B99099]" strokeWidth={1.75} />
            <span>{text}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Section 6 — black scrolling marquee                                 */
/* ------------------------------------------------------------------ */

function MarqueeStrip() {
  const marqueeRef = useMarqueeInView();
  // Country-aware: threshold and delivery window come from the same shared
  // state as the announcement bar and shipping popup.
  // v224: free delivery on 2+ items where it applies, one delivery time.
  const { country } = useShippingCountry();
  const displayCurrency = usePreferences((s) => s.currency);
  const free = inFreeDeliveryCountry(country.code)
    ? "FREE DELIVERY ON 2+ ITEMS (EXCL. UNDERWEAR)"
    : `FREE SHIPPING ON ORDERS OVER ${freeShippingThresholdFmt(displayCurrency)}`;
  // v231: Black Friday first while it runs (lib/blackFriday, by the clock).
  const blackFriday = useBlackFriday();
  const sale = blackFriday
    ? `BLACK FRIDAY: ${BF_TIERS.map((t) => `${t.percent}% OFF ${t.quantity}${t.orMore ? "+" : ""}`).join(" · ")} BODYSUITS · ENDS ${BF_ENDS.toUpperCase()} · `
    : "";
  // v235 (owner): "Tracked UK delivery" in place of the delivery time.
  const tracked = country.code === "GB" ? "TRACKED UK DELIVERY" : "TRACKED DELIVERY";
  // v246 (ads chat, 1 Dec 2026): no "NEW DROPS WEEKLY" - it isn't true.
  const text = `${sale}${free} · ${tracked} · 30-DAY RETURNS · AUVELLA · `;
  const loop = Array(4).fill(text);
  return (
    <section className="mt-3 overflow-hidden bg-[#0a0a0a] md:mt-4">
      <style>{`@keyframes auvella-marquee { from { transform: translateX(0); } to { transform: translateX(-25%); } }`}</style>
      <div className="flex h-11 items-center">
        <div
          ref={marqueeRef}
          className="flex w-max whitespace-nowrap will-change-transform"
          style={{ animation: "auvella-marquee 36s linear infinite" }}
        >
          {loop.map((t, i) => (
            <span key={i} className="text-[11px] uppercase tracking-widest text-white">
              {t}
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}

function BrandStatement() {
  return (
    <section className="bg-white">
      <div className="mx-auto max-w-3xl px-6 py-20 text-center md:py-28">
        <Reveal>
          <p className="font-serif text-[30px] font-light leading-tight text-[#0a0a0a] md:text-[44px]">
            "You were never the problem.
            <br />
            The fit was."
          </p>
        </Reveal>
        <Reveal delay={200}>
          <p className="mx-auto mt-7 max-w-xl text-[13px] leading-relaxed text-[#555555] md:text-[15px]">
            Auvella is made for the body you already have — sculpting comfort
            that moves with you, smooths where you want it, and lets you walk
            in feeling like yourself. Only surer.
          </p>
        </Reveal>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Scroll reveal — fades content up as it enters the viewport (once).  */
/* ------------------------------------------------------------------ */

function Reveal({
  children,
  delay = 0,
  className = "",
}: {
  children: React.ReactNode;
  delay?: number;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [show, setShow] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (typeof IntersectionObserver === "undefined") {
      setShow(true);
      return;
    }
    const obs = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setShow(true);
          obs.disconnect();
        }
      },
      { threshold: 0.25 },
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      style={{ transitionDelay: `${delay}ms` }}
      className={`transition-all duration-700 ease-out ${
        show ? "translate-y-0 opacity-100" : "translate-y-6 opacity-0"
      } ${className}`}
    >
      {children}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Our Story — brand statement, revealed line by line on scroll.       */
/* ------------------------------------------------------------------ */

function OurStory() {
  return (
    <section className="bg-white">
      <div className="mx-auto max-w-3xl px-6 pt-24 pb-6 text-center md:pt-32 md:pb-8">
        <Reveal>
          <p className="text-[10px] uppercase tracking-[0.25em] text-[#888888]">Our Story</p>
        </Reveal>
        <Reveal delay={150}>
          <h2 className="mt-6 font-serif text-3xl font-light leading-tight text-[#0a0a0a] md:text-[44px]">
            Not just shapewear.
          </h2>
        </Reveal>
        <Reveal delay={300}>
          <p className="mt-3 font-serif text-3xl font-light leading-tight text-[#0a0a0a] md:text-[44px]">
            Auvella is confidence, comfort and calm.
          </p>
        </Reveal>
        <Reveal delay={450}>
          <p className="mx-auto mt-8 max-w-xl font-serif text-lg font-light leading-relaxed text-[#555555] md:text-2xl">
            Designed to move with you — from slow mornings to standout moments —
            so you feel powerful in every layer.
          </p>
        </Reveal>
      </div>
    </section>
  );
}
