import * as DialogPrimitive from "@radix-ui/react-dialog";
import { Link } from "@tanstack/react-router";
import { ChevronLeft, ChevronRight, Pause, Play, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { shopifyImg } from "@/lib/shopify";
import { pickSource, type CreatorVideo } from "@/lib/creatorVideos";

/*
 * "Styled by UK creators" (v241, the ads chat's brief of 29 Nov 2026): real
 * creator videos from Shopify (lib/creatorVideos) - the first one leads the
 * product page's gallery, every one gets a card in a row under Add to Bag (and
 * on the homepage), and a card opens a full-screen 9:16 viewer.
 *
 * Video rules (brief): the files are silent - no sound, no unmute button.
 * <video muted playsinline loop preload="none" poster>: the poster shows
 * first (sized with the CDN's ?width=); the clip is only fetched once it is on
 * screen, plays muted and looping while it is, and only ONE video plays at a
 * time (the one most recently brought on screen, or the one the shopper
 * started). With prefers-reduced-motion nothing plays by itself: the poster
 * shows with a play button. Fixed 9:16 boxes, so nothing jumps.
 * Just the @handle - no stars, "verified", review counts, "gifted" or logos.
 */

/* ------------------------------------------------------------------ */
/* One video at a time                                                 */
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
  /** In the full-screen viewer: wins over the page's videos behind it (opening
      the viewer can shift the page, which re-counts a card as just shown). */
  front: boolean;
  notify: () => void;
};
const slots = new Map<HTMLVideoElement, Slot>();

function reducedMotion(): boolean {
  return typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
}

function pick(): HTMLVideoElement | null {
  let best: HTMLVideoElement | null = null;
  let at = -Infinity;
  const autoplay = !reducedMotion();
  for (const [el, s] of slots) {
    if (s.visibleSince === null || s.userPaused) continue;
    if (!s.userPlay && (!autoplay || s.blocked)) continue;
    const rank = (s.userPlay ? 2e15 : 0) + (s.front ? 1e15 : 0) + s.visibleSince;
    if (rank > at) {
      at = rank;
      best = el;
    }
  }
  return best;
}

function reconcile() {
  const best = pick();
  for (const [el, s] of slots) {
    if (el === best) {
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

/* ------------------------------------------------------------------ */
/* The player                                                          */
/* ------------------------------------------------------------------ */

function CreatorVideoPlayer({
  video,
  height,
  posterWidth,
  fit,
  interactive = false,
  front = false,
  className = "",
}: {
  video: CreatorVideo;
  /** The rendition to play: 1080 for the gallery and the viewer, 720 for cards. */
  height: number;
  posterWidth: number;
  fit: "cover" | "contain";
  /** Its own play/pause button (gallery, viewer); a card opens the viewer instead. */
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
  }, []);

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
    // Callers place it (absolute inset-0 in a fixed 9:16 or gallery box).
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
        className={`pointer-events-none h-full w-full select-none ${fit === "cover" ? "object-cover" : "object-contain"}`}
      />
      {interactive ? (
        <>
          {showBigPlay && (
            <button
              type="button"
              aria-label="Play video"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={toggle}
              className="absolute inset-0 grid place-items-center"
            >
              <span className="grid h-14 w-14 place-items-center rounded-full bg-black/45 text-white backdrop-blur-sm">
                <Play className="ml-0.5 h-6 w-6" strokeWidth={1.6} />
              </span>
            </button>
          )}
          {!showBigPlay && (
            <button
              type="button"
              aria-label={playing ? "Pause video" : "Play video"}
              onPointerDown={(e) => e.stopPropagation()}
              onClick={toggle}
              className="absolute bottom-3 left-3 grid h-9 w-9 place-items-center rounded-full bg-black/35 text-white backdrop-blur-sm"
            >
              {playing ? <Pause className="h-4 w-4" strokeWidth={1.6} /> : <Play className="ml-0.5 h-4 w-4" strokeWidth={1.6} />}
            </button>
          )}
        </>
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

/* ------------------------------------------------------------------ */
/* Gallery slide (product page): the first item of every colour        */
/* ------------------------------------------------------------------ */

/** The gallery's lead slide: the 1080p clip over a soft fill of its own
    poster, so a 9:16 clip sits in the gallery's frame without bars. */
export function CreatorGallerySlide({ video, className }: { video: CreatorVideo; className: string }) {
  return (
    <div className={`relative overflow-hidden bg-[#1a1a1a] ${className}`} data-creator-gallery="">
      <img
        src={shopifyImg(video.poster.url, 720)}
        alt=""
        aria-hidden="true"
        fetchPriority="high"
        decoding="async"
        className="pointer-events-none absolute inset-0 h-full w-full scale-110 select-none object-cover opacity-70 blur-2xl"
      />
      <CreatorVideoPlayer
        video={video}
        height={1080}
        posterWidth={720}
        fit="contain"
        interactive
        className="absolute inset-0"
      />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* The full-screen viewer                                              */
/* ------------------------------------------------------------------ */

function CreatorViewer({
  videos,
  index,
  onClose,
  colourOptions,
  onShopColour,
}: {
  videos: CreatorVideo[];
  index: number | null;
  onClose: () => void;
  /** Product page: the colours this product comes in (a "Shop" button only for those). */
  colourOptions?: string[];
  /** Product page: selects the colour on the page. Homepage: absent - "Shop the bodysuit". */
  onShopColour?: (colour: string) => void;
}) {
  const scroller = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState(index ?? 0);
  const open = index !== null;

  useEffect(() => {
    if (index === null) return;
    setAt(index);
    // After the dialog has laid out: straight to the card that was tapped.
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
          <DialogPrimitive.Title className="sr-only">Styled by UK creators</DialogPrimitive.Title>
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
              const colours = colourOptions ? v.colours.filter((c) => colourOptions.includes(c)) : [];
              return (
                <section
                  key={v.id}
                  aria-label={`${v.creatorHandle}${v.caption ? `: ${v.caption}` : ""}`}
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
                    <p className="pointer-events-none absolute left-3.5 top-3 text-[13px] font-medium text-white">{v.creatorHandle}</p>
                  </div>
                  {v.caption && <p className="mt-3 text-center text-[13px] text-white/90">{v.caption}</p>}
                  <div className="mt-3 flex flex-wrap justify-center gap-2">
                    {onShopColour ? (
                      colours.map((c) => (
                        <button
                          key={c}
                          type="button"
                          onClick={() => onShopColour(c)}
                          className="h-11 rounded-control bg-white px-5 text-[11px] font-medium uppercase tracking-[0.16em] text-[#0a0a0a] transition-opacity hover:opacity-85"
                        >
                          Shop {c}
                        </button>
                      ))
                    ) : (
                      <Link
                        to="/product/$handle"
                        params={{ handle: v.product.handle }}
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
/* The row                                                             */
/* ------------------------------------------------------------------ */

export const CREATOR_ROW_HEADING = "Styled by UK creators";

/**
 * One card per video: 9:16, rounded, scrolling sideways with snap (3 to a row
 * on the product page's column, 4 on the homepage); the @handle bottom-left on
 * a soft gradient; the caption and "Wearing: Black, Brown" under it. A card
 * opens the viewer. Nothing when the list is empty.
 */
export function CreatorRow({
  videos,
  place,
  colourOptions,
  onShopColour,
}: {
  videos: CreatorVideo[];
  place: "page" | "home";
  colourOptions?: string[];
  onShopColour?: (colour: string) => void;
}) {
  const [openAt, setOpenAt] = useState<number | null>(null);
  if (!videos.length) return null;
  const home = place === "home";

  const cards = (
    <ul
      className={`no-scrollbar relative flex snap-x snap-mandatory gap-3 overflow-x-auto overscroll-x-contain ${
        home ? "-mx-5 scroll-px-5 px-5 pb-1 md:mx-0 md:justify-center md:gap-4 md:px-0" : "mt-3"
      }`}
    >
      {videos.map((v, i) => (
        <li
          key={v.id}
          className={`shrink-0 snap-start ${
            home ? "w-[164px] md:w-[calc((100%-48px)/4)] md:max-w-[240px]" : "w-[156px] md:w-[calc((100%-24px)/3)]"
          }`}
        >
          <button
            type="button"
            onClick={() => setOpenAt(i)}
            aria-label={`Watch ${v.creatorHandle}${v.caption ? `: ${v.caption}` : ""}`}
            className="block w-full text-left"
          >
            <div className="relative aspect-[9/16] w-full overflow-hidden rounded-[14px] bg-[#f2efea]">
              <CreatorVideoPlayer video={v} height={720} posterWidth={480} fit="cover" className="absolute inset-0" />
              <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-black/55 to-transparent" />
              <p className="pointer-events-none absolute bottom-2.5 left-3 right-3 truncate text-[12px] font-medium text-white">
                {v.creatorHandle}
              </p>
            </div>
            {v.caption && <p className="mt-2 text-[12px] leading-snug text-[#0a0a0a]">{v.caption}</p>}
            {v.colours.length > 0 && (
              <p className="mt-0.5 text-[11px] leading-snug text-[#555555]">Wearing: {v.colours.join(", ")}</p>
            )}
          </button>
        </li>
      ))}
    </ul>
  );

  return (
    <>
      {home ? (
        <section aria-labelledby="creators-heading" className="bg-white">
          <div className="container-px pb-12 pt-2 md:pb-16">
            <h2 id="creators-heading" className="text-center font-serif text-[28px] font-light text-[#0a0a0a]">
              {CREATOR_ROW_HEADING}
            </h2>
            <div className="mt-6">{cards}</div>
          </div>
        </section>
      ) : (
        <section aria-label={CREATOR_ROW_HEADING}>
          <p className="text-[12px] font-semibold uppercase tracking-[0.12em] text-[#0a0a0a]">{CREATOR_ROW_HEADING}</p>
          {cards}
        </section>
      )}
      <CreatorViewer
        videos={videos}
        index={openAt}
        onClose={() => setOpenAt(null)}
        colourOptions={colourOptions}
        onShopColour={
          onShopColour
            ? (c) => {
                onShopColour(c);
                setOpenAt(null);
              }
            : undefined
        }
      />
    </>
  );
}
