import * as DialogPrimitive from "@radix-ui/react-dialog";
import { Link } from "@tanstack/react-router";
import { Check, ChevronLeft, ChevronRight, Pause, Play, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { shopifyImg } from "@/lib/shopify";
import { pickSource, type CreatorVideo } from "@/lib/creatorVideos";

/*
 * Creator videos (lib/creatorVideos).
 *
 * v242 (ads chat, 30 Nov 2026): "Real try-ons" - one reusable band copied from
 * Smooche's review carousel (their "Women Who Finally Found Something That
 * Works"), in our fonts and colours. It replaces v241's "Styled by UK
 * creators" rows, and the product gallery is photos only again. Homepage:
 * under the three bodysuits (show_on_homepage entries). Bodysuit pages: a
 * full-width band straight after the product block - this product's videos
 * first, then the other bodysuits'. Nowhere else; nothing with no entries.
 *
 * A slide is a video and a text card: side by side from 768px (190x338 9:16
 * video, 380px card, both 338px tall, 8px apart, slides 12px apart), stacked
 * on phones (slides 86% of the screen wide, the video 4:5 framed at 50% 30%).
 * The card: the caption as a bold title, her quote, "Alisya B. ✓ UK creator",
 * and a product box with SHOP NOW. Never "Verified buyer" (the creators were
 * sent the bodysuit for free); no stars, review counts, @handle or logos.
 *
 * Videos: silent, muted, playsinline, loop, preload="none", the poster first,
 * the 720p file; one plays while 60%+ of it is on screen and pauses otherwise
 * - on phones only one at a time; with prefers-reduced-motion the poster shows
 * with a play button. Tapping one opens the full-screen 9:16 viewer.
 */

/* ------------------------------------------------------------------ */
/* Which videos play                                                   */
/* ------------------------------------------------------------------ */

type Slot = {
  /** When it came (60%+) on screen; null while off it. */
  visibleSince: number | null;
  /** The shopper pressed play (wins while it stays on screen). */
  userPlay: boolean;
  /** The shopper pressed pause. */
  userPaused: boolean;
  /** The browser refused to start it without a tap (iOS Low Power Mode). */
  blocked: boolean;
  /** In the full-screen viewer: while one is on screen, only it plays. */
  front: boolean;
  notify: () => void;
};
const slots = new Map<HTMLVideoElement, Slot>();

function reducedMotion(): boolean {
  return typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
}
function phoneScreen(): boolean {
  return typeof window !== "undefined" && !!window.matchMedia?.("(max-width: 767px)").matches;
}

/** Desktop: every eligible video on screen. Phones, and the viewer: one -
    the shopper's pick, else the one most recently brought on screen. */
function choose(): Set<HTMLVideoElement> {
  const autoplay = !reducedMotion();
  const eligible = [...slots].filter(
    ([, s]) => s.visibleSince !== null && !s.userPaused && (s.userPlay || (autoplay && !s.blocked)),
  );
  const front = eligible.filter(([, s]) => s.front);
  const pool = front.length ? front : eligible;
  if (!front.length && !phoneScreen()) return new Set(pool.map(([el]) => el));
  let best: HTMLVideoElement | null = null;
  let at = -Infinity;
  for (const [el, s] of pool) {
    const rank = (s.userPlay ? 1e15 : 0) + (s.visibleSince ?? 0);
    if (rank > at) {
      at = rank;
      best = el;
    }
  }
  return new Set(best ? [best] : []);
}

function reconcile() {
  const playing = choose();
  for (const [el, s] of slots) {
    if (playing.has(el)) {
      if (el.paused) {
        // Fetched only now (it is on screen): the src waits in data-src.
        const src = el.dataset.src;
        if (src && el.getAttribute("src") !== src) el.setAttribute("src", src);
        el.muted = true;
        void el.play().catch((err: unknown) => {
          if ((err as { name?: string } | null)?.name === "NotAllowedError" && !s.userPlay) {
            s.blocked = true;
            s.notify();
          }
        });
      }
    } else if (!el.paused) {
      el.pause();
    }
  }
}

// Crossing the phone/desktop line changes how many may play.
let watchingWidth = false;
function watchWidth() {
  if (watchingWidth || typeof window === "undefined" || !window.matchMedia) return;
  watchingWidth = true;
  window.matchMedia("(max-width: 767px)").addEventListener?.("change", reconcile);
}

/* ------------------------------------------------------------------ */
/* The player                                                          */
/* ------------------------------------------------------------------ */

function CreatorVideoPlayer({
  video,
  height,
  posterWidth,
  fit,
  position,
  interactive = false,
  front = false,
  className = "",
}: {
  video: CreatorVideo;
  /** The rendition to play: 720 for the band, 1080 for the viewer. */
  height: number;
  posterWidth: number;
  fit: "cover" | "contain";
  /** object-position (the band frames her face and the bodysuit: 50% 30%). */
  position?: string;
  /** Its own play/pause button (the viewer); a band video opens the viewer instead. */
  interactive?: boolean;
  /** In the viewer (see Slot.front). */
  front?: boolean;
  className?: string;
}) {
  const ref = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  const [needsTap, setNeedsTap] = useState(false);
  const [userPaused, setUserPaused] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    watchWidth();
    const slot: Slot = {
      visibleSince: null,
      userPlay: false,
      userPaused: false,
      blocked: false,
      front,
      notify: () => setNeedsTap(slot.blocked || reducedMotion()),
    };
    slots.set(el, slot);
    slot.notify();
    let obs: IntersectionObserver | undefined;
    if (typeof IntersectionObserver !== "undefined") {
      obs = new IntersectionObserver(
        ([entry]) => {
          const on = entry.intersectionRatio >= 0.6;
          if (on && slot.visibleSince === null) slot.visibleSince = performance.now();
          if (!on && slot.visibleSince !== null) {
            slot.visibleSince = null;
            slot.userPlay = false;
          }
          reconcile();
        },
        { threshold: [0, 0.6, 1] },
      );
      obs.observe(el);
    }
    return () => {
      obs?.disconnect();
      slots.delete(el);
      el.pause();
      reconcile();
    };
  }, [front]);

  const toggle = useCallback(() => {
    const el = ref.current;
    const slot = el ? slots.get(el) : undefined;
    if (!el || !slot) return;
    if (!el.paused) {
      slot.userPaused = true;
      slot.userPlay = false;
      setUserPaused(true);
      el.pause();
      reconcile();
      return;
    }
    // The tap itself starts it (iOS only plays from a gesture in Low Power Mode).
    for (const s of slots.values()) s.userPlay = false;
    slot.userPlay = true;
    slot.userPaused = false;
    setUserPaused(false);
    if (slot.visibleSince === null) slot.visibleSince = performance.now();
    reconcile();
  }, []);

  const src = pickSource(video.sources, height);
  const poster = shopifyImg(video.poster.url, posterWidth);
  const showBigPlay = !playing && (needsTap || userPaused);

  return (
    // Callers place it (absolute inset-0 in a fixed box).
    <div className={className || "relative h-full w-full"}>
      <video
        ref={ref}
        data-creator-video=""
        data-src={src}
        poster={poster}
        muted
        loop
        playsInline
        preload="none"
        disablePictureInPicture
        aria-label={video.alt}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        style={position ? { objectPosition: position } : undefined}
        className={`pointer-events-none h-full w-full select-none ${fit === "cover" ? "object-cover" : "object-contain"}`}
      />
      {interactive ? (
        showBigPlay ? (
          <button
            type="button"
            aria-label="Play video"
            onClick={toggle}
            className="absolute inset-0 grid place-items-center"
          >
            <span className="grid h-14 w-14 place-items-center rounded-full bg-black/45 text-white backdrop-blur-sm">
              <Play className="ml-0.5 h-6 w-6" strokeWidth={1.6} />
            </span>
          </button>
        ) : (
          <button
            type="button"
            aria-label={playing ? "Pause video" : "Play video"}
            onClick={toggle}
            className="absolute bottom-3 left-3 grid h-9 w-9 place-items-center rounded-full bg-black/35 text-white backdrop-blur-sm"
          >
            {playing ? <Pause className="h-4 w-4" strokeWidth={1.6} /> : <Play className="ml-0.5 h-4 w-4" strokeWidth={1.6} />}
          </button>
        )
      ) : (
        !playing &&
        needsTap && (
          <span aria-hidden="true" className="pointer-events-none absolute inset-0 grid place-items-center">
            <span className="grid h-11 w-11 place-items-center rounded-full bg-black/40 text-white">
              <Play className="ml-0.5 h-5 w-5" strokeWidth={1.6} />
            </span>
          </span>
        )
      )}
    </div>
  );
}

/** "Alisya B. ✓ UK creator" - the display name, a tick and the badge. */
function NameLine({ video, light = false }: { video: CreatorVideo; light?: boolean }) {
  if (!video.displayName && !video.badge) return null;
  return (
    <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
      {video.displayName && (
        <span className={`text-[13px] font-medium ${light ? "text-white" : "text-[#0a0a0a]"}`}>{video.displayName}</span>
      )}
      {video.badge && (
        <span className={`inline-flex items-center gap-1 text-[12px] ${light ? "text-white/80" : "text-[#888888]"}`}>
          <Check aria-hidden="true" className="h-3 w-3" strokeWidth={2.4} />
          {video.badge}
        </span>
      )}
    </p>
  );
}

/* ------------------------------------------------------------------ */
/* The full-screen viewer                                              */
/* ------------------------------------------------------------------ */

function CreatorViewer({
  videos,
  index,
  onClose,
  currentHandle,
  colourOptions,
  onShopColour,
}: {
  videos: CreatorVideo[];
  index: number | null;
  onClose: () => void;
  /** The product page this opens on (its own videos get "Shop <colour>"). */
  currentHandle?: string;
  colourOptions?: string[];
  onShopColour?: (colour: string) => void;
}) {
  const scroller = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState(index ?? 0);
  const open = index !== null;

  useEffect(() => {
    if (index === null) return;
    setAt(index);
    // After the dialog has laid out: straight to the video that was tapped.
    const id = requestAnimationFrame(() => {
      const el = scroller.current;
      if (el) el.scrollTo({ left: index * el.clientWidth, behavior: "instant" as ScrollBehavior });
    });
    return () => cancelAnimationFrame(id);
  }, [index]);

  const go = (i: number) => {
    const el = scroller.current;
    if (!el) return;
    const next = Math.max(0, Math.min(videos.length - 1, i));
    el.scrollTo({ left: next * el.clientWidth, behavior: "smooth" });
  };

  return (
    <DialogPrimitive.Root open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-[90] bg-black/90" />
        <DialogPrimitive.Content
          aria-describedby={undefined}
          className="fixed inset-0 z-[91] outline-none"
          onOpenAutoFocus={(e) => e.preventDefault()}
        >
          <DialogPrimitive.Title className="sr-only">Real try-ons</DialogPrimitive.Title>
          <div
            ref={scroller}
            className="no-scrollbar flex h-full w-full snap-x snap-mandatory overflow-x-auto overscroll-x-contain"
            onScroll={(e) => {
              const el = e.currentTarget;
              const i = Math.round(el.scrollLeft / Math.max(el.clientWidth, 1));
              if (i !== at) setAt(i);
            }}
          >
            {videos.map((v) => {
              const here = !!onShopColour && v.product.handle === currentHandle;
              const colours = here && colourOptions ? v.colours.filter((c) => colourOptions.includes(c)) : [];
              return (
                <section
                  key={v.id}
                  aria-label={[v.displayName, v.caption].filter(Boolean).join(": ") || "Try-on video"}
                  className="flex h-full w-full shrink-0 snap-center flex-col items-center justify-center px-4 pb-6 pt-16"
                >
                  <div className="relative aspect-[9/16] h-[min(76dvh,calc((100vw-32px)*16/9))] max-h-full overflow-hidden rounded-[16px] bg-[#1a1a1a]">
                    <CreatorVideoPlayer
                      video={v}
                      height={1080}
                      posterWidth={720}
                      fit="cover"
                      interactive
                      front
                      className="absolute inset-0"
                    />
                    <div className="pointer-events-none absolute inset-x-0 top-0 h-20 bg-gradient-to-b from-black/45 to-transparent" />
                    <div className="pointer-events-none absolute left-3.5 right-3.5 top-3">
                      <NameLine video={v} light />
                    </div>
                  </div>
                  {v.caption && <p className="mt-3 text-center text-[13px] text-white/90">{v.caption}</p>}
                  <div className="mt-3 flex flex-wrap justify-center gap-2">
                    {here && colours.length ? (
                      colours.map((c) => (
                        <button
                          key={c}
                          type="button"
                          onClick={() => onShopColour?.(c)}
                          className="h-11 rounded-control bg-white px-5 text-[11px] font-medium uppercase tracking-[0.16em] text-[#0a0a0a] transition-opacity hover:opacity-85"
                        >
                          Shop {c}
                        </button>
                      ))
                    ) : (
                      <Link
                        to="/product/$handle"
                        params={{ handle: v.product.handle }}
                        search={v.colours[0] ? { colour: v.colours[0] } : {}}
                        onClick={onClose}
                        className="inline-flex h-11 items-center rounded-control bg-white px-5 text-[11px] font-medium uppercase tracking-[0.16em] text-[#0a0a0a] transition-opacity hover:opacity-85"
                      >
                        Shop the bodysuit
                      </Link>
                    )}
                  </div>
                </section>
              );
            })}
          </div>
          <DialogPrimitive.Close
            aria-label="Close"
            className="absolute right-4 top-4 z-10 grid h-11 w-11 place-items-center rounded-full bg-white/15 text-white transition-colors hover:bg-white/25"
          >
            <X className="h-5 w-5" strokeWidth={1.6} />
          </DialogPrimitive.Close>
          {videos.length > 1 && (
            <>
              <button
                type="button"
                aria-label="Previous video"
                onClick={() => go(at - 1)}
                disabled={at === 0}
                className="absolute left-4 top-1/2 z-10 hidden h-11 w-11 -translate-y-1/2 place-items-center rounded-full bg-white/15 text-white disabled:opacity-30 md:grid"
              >
                <ChevronLeft className="h-5 w-5" strokeWidth={1.6} />
              </button>
              <button
                type="button"
                aria-label="Next video"
                onClick={() => go(at + 1)}
                disabled={at === videos.length - 1}
                className="absolute right-4 top-1/2 z-10 hidden h-11 w-11 -translate-y-1/2 place-items-center rounded-full bg-white/15 text-white disabled:opacity-30 md:grid"
              >
                <ChevronRight className="h-5 w-5" strokeWidth={1.6} />
              </button>
            </>
          )}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

/* ------------------------------------------------------------------ */
/* The band                                                            */
/* ------------------------------------------------------------------ */

export const CREATOR_BAND_PILL = "Real try-ons";
export const CREATOR_BAND_HEADLINE = "Women who finally found a bodysuit that works.";

export function CreatorBand({
  videos,
  place,
  currentHandle,
  colourOptions,
  onShopColour,
}: {
  videos: CreatorVideo[];
  place: "page" | "home";
  /** Product page: whose page this is - its videos' SHOP NOW picks the colour here. */
  currentHandle?: string;
  colourOptions?: string[];
  /** Product page: select this colour and scroll up to the colour picker. */
  onShopColour?: (colour: string) => void;
}) {
  const [openAt, setOpenAt] = useState<number | null>(null);
  const scroller = useRef<HTMLUListElement>(null);
  const [nav, setNav] = useState({ overflow: false, start: true, end: true });

  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const update = () =>
      setNav({
        overflow: el.scrollWidth > el.clientWidth + 2,
        start: el.scrollLeft <= 2,
        end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 2,
      });
    update();
    el.addEventListener("scroll", update, { passive: true });
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(update) : undefined;
    ro?.observe(el);
    return () => {
      el.removeEventListener("scroll", update);
      ro?.disconnect();
    };
  }, [videos.length]);

  if (!videos.length) return null;

  const step = (dir: 1 | -1) => {
    const el = scroller.current;
    const slide = el?.querySelector("li");
    if (!el) return;
    const width = slide ? slide.getBoundingClientRect().width + 12 : el.clientWidth * 0.8;
    el.scrollBy({ left: dir * width, behavior: "smooth" });
  };
  const container = place === "page" ? "mx-auto max-w-[1320px] px-5 md:px-10" : "container-px";
  const headingId = `try-ons-${place}`;
  const shopLink =
    "shrink-0 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#0a0a0a] underline underline-offset-4 transition-opacity hover:opacity-60";

  return (
    <section aria-labelledby={headingId} className="bg-zone py-6 md:py-8">
      <div className={container}>
        <span className="inline-flex items-center rounded-full bg-white px-3 py-1 text-[11px] font-medium uppercase tracking-[0.16em] text-[#0a0a0a]">
          {CREATOR_BAND_PILL}
        </span>
        <h2
          id={headingId}
          className="mt-3 line-clamp-2 max-w-[880px] font-serif text-[27px] font-normal leading-[1.15] text-[#0a0a0a] md:text-[35px]"
        >
          {CREATOR_BAND_HEADLINE}
        </h2>

        <ul
          ref={scroller}
          className="no-scrollbar relative -mx-5 mt-6 flex snap-x snap-mandatory scroll-px-5 gap-3 overflow-x-auto overscroll-x-contain px-5 md:mx-0 md:scroll-px-0 md:px-0"
        >
          {videos.map((v, i) => {
            const here = !!onShopColour && v.product.handle === currentHandle;
            return (
              <li key={v.id} className="flex w-[86vw] shrink-0 snap-start flex-col gap-2 md:w-auto md:flex-row">
                <button
                  type="button"
                  onClick={() => setOpenAt(i)}
                  aria-label={`Watch ${v.displayName || "her"} try it on${v.caption ? `: ${v.caption}` : ""}`}
                  className="relative block aspect-[4/5] w-full shrink-0 overflow-hidden rounded-[12px] bg-[#e9e6e1] md:aspect-auto md:h-[338px] md:w-[190px]"
                >
                  <CreatorVideoPlayer
                    video={v}
                    height={720}
                    posterWidth={480}
                    fit="cover"
                    position="50% 30%"
                    className="absolute inset-0"
                  />
                </button>
                <div className="flex flex-col rounded-[12px] bg-white px-5 py-6 md:h-[338px] md:w-[380px]">
                  {v.caption && (
                    <p className="line-clamp-2 text-[17px] font-semibold leading-snug text-[#0a0a0a]">{v.caption}</p>
                  )}
                  {v.quote && <p className="mt-2 line-clamp-4 text-[15px] leading-relaxed text-[#555555]">{v.quote}</p>}
                  <div className="mt-3">
                    <NameLine video={v} />
                  </div>
                  <div className="mt-4 flex items-center gap-3 rounded-[8px] bg-[#f5f4f2] p-2.5 md:mt-auto">
                    {v.product.image && (
                      <img
                        src={shopifyImg(v.product.image.url, 120)}
                        alt=""
                        loading="lazy"
                        decoding="async"
                        className="h-10 w-10 shrink-0 rounded-[6px] bg-white object-cover"
                      />
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[12px] text-[#0a0a0a]">{v.product.title}</p>
                      {v.colours.length > 0 && (
                        <p className="truncate text-[11px] text-[#555555]">Wearing: {v.colours.join(", ")}</p>
                      )}
                    </div>
                    {here ? (
                      <button type="button" onClick={() => onShopColour?.(v.colours[0] ?? "")} className={shopLink}>
                        Shop now
                      </button>
                    ) : (
                      <Link
                        to="/product/$handle"
                        params={{ handle: v.product.handle }}
                        search={v.colours[0] ? { colour: v.colours[0] } : {}}
                        className={shopLink}
                      >
                        Shop now
                      </Link>
                    )}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>

        {/* Desktop only, and only when the slides don't all fit. */}
        {nav.overflow && (
          <div className="mt-4 hidden gap-2 md:flex">
            <button
              type="button"
              aria-label="Previous try-on"
              onClick={() => step(-1)}
              disabled={nav.start}
              className="grid h-8 w-8 place-items-center rounded-full border border-[#0a0a0a] bg-white text-[#0a0a0a] transition-opacity disabled:cursor-default disabled:border-[#c4c4c4] disabled:text-[#c4c4c4]"
            >
              <ChevronLeft className="h-4 w-4" strokeWidth={1.6} />
            </button>
            <button
              type="button"
              aria-label="Next try-on"
              onClick={() => step(1)}
              disabled={nav.end}
              className="grid h-8 w-8 place-items-center rounded-full border border-[#0a0a0a] bg-white text-[#0a0a0a] transition-opacity disabled:cursor-default disabled:border-[#c4c4c4] disabled:text-[#c4c4c4]"
            >
              <ChevronRight className="h-4 w-4" strokeWidth={1.6} />
            </button>
          </div>
        )}
      </div>
      <CreatorViewer
        videos={videos}
        index={openAt}
        onClose={() => setOpenAt(null)}
        currentHandle={currentHandle}
        colourOptions={colourOptions}
        onShopColour={
          onShopColour
            ? (c) => {
                setOpenAt(null);
                onShopColour(c);
              }
            : undefined
        }
      />
    </section>
  );
}
