import * as DialogPrimitive from "@radix-ui/react-dialog";
import { Link } from "@tanstack/react-router";
import { Check, ChevronLeft, ChevronRight, Pause, Play, X } from "lucide-react";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { shopifyImg } from "@/lib/shopify";
import { pickSource, type CreatorVideo } from "@/lib/creatorVideos";
import { CheckBadge } from "@/components/site/CheckBadge";
import { RoundArrow } from "@/components/site/RoundArrow";

/*
 * Creator videos (lib/creatorVideos).
 *
 * v242 (ads chat, 30 Nov 2026): "Real try-ons" - one reusable band copied from
 * Smooche's review carousel (their "Women Who Finally Found Something That
 * Works"). It replaced v241's "Styled by UK creators" rows, and the product
 * gallery is photos only again. Homepage: under the three bodysuits
 * (show_on_homepage entries). Bodysuit pages: a full-width band straight after
 * the product block - this product's videos first, then the other bodysuits'.
 * Nowhere else; nothing with no entries. A slide is a video and a text card:
 * side by side from 768px (190x338 9:16 video, 380px card, both 338px tall, 8px
 * apart, slides 12px apart), stacked on phones (slides 86% of the screen wide,
 * the video 4:5 framed at 50% 30%). Tapping a video opens the full-screen
 * viewer. No stars, review counts, @handle or logos.
 *
 * v243 (ads chat, 30 Nov 2026): how the band's videos play, and Smooche's card
 * look (measured on smooche.com at 1440px), in our DM Sans.
 * - Computers (a mouse: (hover: hover) and (pointer: fine)): no autoplay - each
 *   slide shows its poster and a play button. Hovering a video (or Tabbing onto
 *   it) starts it from the beginning; it plays to the end even when the mouse
 *   leaves, then stops with the poster and play button back - no loop. One at a
 *   time: starting another stops the first. One that scrolls off screen stops.
 *   When the band comes near the screen the first 3 videos load
 *   (preload="auto") so a hover starts at once; the rest load as they come near.
 * - Phones and tablets (touch): a video plays by itself once 60% of it is on
 *   screen, one at a time, once to the end, then stops with the poster and play
 *   button back. It plays again only after it has left the screen and come back.
 * - Reduced motion: the poster and play button; it plays only when tapped or
 *   clicked (in the viewer), and stops at the end.
 * - The viewer is as before (it still loops, except with reduced motion).
 * - The card: the caption as a Title Case title, her quote, the display name,
 *   a blue verified seal and the badge text from the data ("Verified creator" or
 *   "Verified buyer" - never written here), and a grey product box with SHOP NOW.
 *
 * v253 (ads chat, 6 Dec 2026): computers have the side-by-side slides again,
 * exactly as before v252 (the 190x338 video on the left, the 380x338 card on the
 * right, fixed sizes - a wider screen shows more slides, never bigger ones - and
 * the 40px arrows bottom left, one slide per press). Kept from v252: while the
 * slides don't all fit, a mouse can drag the row (more than 6px is not a click,
 * and it settles on a slide), trackpads and Shift + wheel scroll it, Left/Right
 * move it when it has focus, hover-play waits while a mouse button is held and
 * just after a drag, and the viewer shows her full quote under the title on
 * computers. Phones are exactly as before.
 */

/* ------------------------------------------------------------------ */
/* Which video plays                                                   */
/* ------------------------------------------------------------------ */

const HOVER_QUERY = "(hover: hover) and (pointer: fine)";
const REDUCE_QUERY = "(prefers-reduced-motion: reduce)";
/** v253 (from v252): computers' layout (Tailwind md) - the slides side by side; under it, phones' stacked slides. */
const WIDE_QUERY = "(min-width: 768px)";
/** v253 (from v252): a mouse press that moves further than this is a drag, not a click. */
const DRAG_SLOP = 6;
/** v253 (from v252): after a drag the pointer is over a video when the button comes up - hover-play waits this long. */
const AFTER_DRAG_MS = 400;
/** v253 (from v252): no hover-play before this (performance.now()). */
let hoverQuietUntil = 0;
/** On screen: 60% of it showing (touch autoplay, and the viewer). */
const ON = 0.6;
/** Left the screen: under 10% of it showing. */
const OFF = 0.1;
/** Touch: videos that came on screen within this many ms of each other play in page order. */
const TOGETHER_MS = 300;

type Slot = {
  kind: "band" | "viewer";
  /** How much of it is on screen (0-1). */
  ratio: number;
  /** When it came (60%+) on screen; null while it isn't. */
  visibleSince: number | null;
  /** Viewer: the shopper pressed play (wins while it stays on screen). */
  userPlay: boolean;
  /** Viewer: the shopper pressed pause. */
  userPaused: boolean;
  /** Band, computers: when a hover or Tab asked for it (0: not asked). */
  wantedAt: number;
  /** Band, touch: it has played (or been watched in the viewer) this time on screen. */
  done: boolean;
  /** The browser refused to start it without a tap (iOS Low Power Mode). */
  blocked: boolean;
  notify: () => void;
};
const slots = new Map<HTMLVideoElement, Slot>();

function matches(query: string): boolean {
  return typeof window !== "undefined" && !!window.matchMedia?.(query).matches;
}
function reducedMotion(): boolean {
  return matches(REDUCE_QUERY);
}
/** A computer with a mouse: band videos play on hover. Otherwise (touch) they play on screen. */
function hoverDevice(): boolean {
  return matches(HOVER_QUERY);
}

function choose(viewerOpen: boolean): HTMLVideoElement | null {
  const reduced = reducedMotion();
  const all = [...slots];
  if (viewerOpen) {
    // The full-screen viewer: only its video - the shopper's pick, else the
    // one most recently brought on screen.
    let best: HTMLVideoElement | null = null;
    let at = -Infinity;
    for (const [el, s] of all) {
      if (s.kind !== "viewer" || s.visibleSince === null || s.userPaused) continue;
      if (!s.userPlay && (reduced || s.blocked)) continue;
      const rank = (s.userPlay ? 1e15 : 0) + s.visibleSince;
      if (rank > at) {
        at = rank;
        best = el;
      }
    }
    return best;
  }
  if (reduced) return null;
  const band = all.filter(([, s]) => s.kind === "band");
  if (hoverDevice()) {
    // The one hovered most recently, while it's on screen and hasn't finished.
    let best: HTMLVideoElement | null = null;
    let at = 0;
    for (const [el, s] of band) {
      if (s.wantedAt > at && s.ratio >= OFF) {
        at = s.wantedAt;
        best = el;
      }
    }
    return best;
  }
  // Touch: the one most recently brought on screen that hasn't played this
  // time; ones that came on screen together play in page order.
  const pool = band
    .filter(([, s]) => s.visibleSince !== null && !s.done && !s.blocked)
    .sort(([a], [b]) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));
  let best: HTMLVideoElement | null = null;
  let at = -Infinity;
  for (const [el, s] of pool) {
    const since = s.visibleSince ?? 0;
    if (best === null || since > at + TOGETHER_MS) {
      best = el;
      at = since;
    }
  }
  return best;
}

/** Start one: the file waits in data-src until then. A band video always starts from the beginning. */
function begin(el: HTMLVideoElement, s: Slot) {
  const src = el.dataset.src;
  if (src && el.getAttribute("src") !== src) el.setAttribute("src", src);
  el.muted = true;
  if (s.kind === "band" && el.currentTime > 0) el.currentTime = 0;
  void el.play().catch((err: unknown) => {
    if ((err as { name?: string } | null)?.name === "NotAllowedError" && !s.userPlay) {
      s.blocked = true;
      s.notify();
    }
  });
}

/** Stop a band video: paused at the start, so its poster and play button show (BandVideo). */
function rest(el: HTMLVideoElement) {
  if (!el.paused) el.pause();
  if (el.readyState > 0 && el.currentTime > 0) el.currentTime = 0;
}

function reconcile() {
  const viewerOpen = [...slots.values()].some((s) => s.kind === "viewer" && s.visibleSince !== null);
  if (viewerOpen) {
    // Watched in the viewer: the band stops, and plays again by itself only
    // after it has left the screen and come back.
    for (const s of slots.values()) {
      if (s.kind !== "band") continue;
      s.wantedAt = 0;
      if (s.ratio >= OFF) s.done = true;
    }
  }
  const chosen = choose(viewerOpen);
  for (const [el, s] of slots) {
    if (el === chosen) {
      if (el.paused) begin(el, s);
    } else if (s.kind === "band") {
      rest(el);
    } else if (!el.paused) {
      el.pause();
    }
  }
}

/** Computers: hovering a band video, or Tabbing onto it, starts it from the beginning. */
function want(el: HTMLVideoElement) {
  const s = slots.get(el);
  if (!s || s.kind !== "band" || reducedMotion() || !hoverDevice()) return;
  if (s.wantedAt && !el.paused) return; // already playing: carry on
  for (const o of slots.values()) if (o.kind === "band") o.wantedAt = 0;
  s.wantedAt = performance.now();
  reconcile();
}

/** At the end: a band video stops (no loop); the viewer's (reduced motion only) waits for a tap. */
function ended(el: HTMLVideoElement) {
  const s = slots.get(el);
  if (!s) return;
  if (s.kind === "band") {
    s.wantedAt = 0;
    s.done = true;
  } else {
    s.userPlay = false;
  }
  reconcile();
}

// A mouse plugged in, or the motion setting changed: decide again.
let watchingModes = false;
function watchModes() {
  if (watchingModes || typeof window === "undefined" || !window.matchMedia) return;
  watchingModes = true;
  const changed = () => {
    for (const s of slots.values()) s.notify();
    reconcile();
  };
  window.matchMedia(HOVER_QUERY).addEventListener?.("change", changed);
  window.matchMedia(REDUCE_QUERY).addEventListener?.("change", changed);
}

/** Track a video: how much of it is on screen, and play or stop it accordingly. */
function register(el: HTMLVideoElement, kind: Slot["kind"], onChange?: (s: Slot) => void): () => void {
  watchModes();
  const slot: Slot = {
    kind,
    ratio: 0,
    visibleSince: null,
    userPlay: false,
    userPaused: false,
    wantedAt: 0,
    done: false,
    blocked: false,
    notify: () => onChange?.(slot),
  };
  slots.set(el, slot);
  slot.notify();
  let obs: IntersectionObserver | undefined;
  if (typeof IntersectionObserver !== "undefined") {
    obs = new IntersectionObserver(
      (entries) => {
        // A batch can hold more than one entry for it (scrolled away and back
        // within a frame): the last is the current one.
        const entry = entries[entries.length - 1];
        slot.ratio = entry.isIntersecting ? entry.intersectionRatio : 0;
        if (slot.ratio >= ON) {
          if (slot.visibleSince === null) slot.visibleSince = performance.now();
        } else if (slot.visibleSince !== null) {
          slot.visibleSince = null;
          slot.userPlay = false;
        }
        // Gone from the screen: a computer's video stops; on touch it may play again when back.
        if (slot.ratio < OFF) {
          slot.wantedAt = 0;
          slot.done = false;
        }
        reconcile();
      },
      { threshold: [0, OFF, ON, 1] },
    );
    obs.observe(el);
  }
  return () => {
    obs?.disconnect();
    slots.delete(el);
    el.pause();
    reconcile();
  };
}

function subscribeTo(query: string) {
  return (cb: () => void) => {
    const mq = typeof window !== "undefined" ? window.matchMedia?.(query) : undefined;
    mq?.addEventListener?.("change", cb);
    return () => mq?.removeEventListener?.("change", cb);
  };
}
const subscribeHover = subscribeTo(HOVER_QUERY);
const subscribeReduce = subscribeTo(REDUCE_QUERY);
const subscribeWide = subscribeTo(WIDE_QUERY);
const wideScreen = () => matches(WIDE_QUERY);
const serverFalse = () => false;

function focusVisible(el: Element): boolean {
  try {
    return el.matches(":focus-visible");
  } catch {
    return false;
  }
}

/* ------------------------------------------------------------------ */
/* Icons                                                               */
/* ------------------------------------------------------------------ */

/** The play button on a poster: a 60px white disc (94%), a thin white ring, a soft shadow and a black triangle. */
function PlayDisc() {
  return (
    <span
      data-play-disc=""
      className="grid h-[60px] w-[60px] place-items-center rounded-full border"
      style={{ backgroundColor: "rgba(255,255,255,0.94)", borderColor: "rgba(255,255,255,0.65)", boxShadow: "0 3px 18px rgba(0,0,0,0.2)" }}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" className="h-6 w-6">
        <path d="M8 4.5v15L20.5 12z" fill="#151515" />
      </svg>
    </span>
  );
}

/** The blue verified seal (components/site/CheckBadge). */
function VerifiedSeal({ className = "" }: { className?: string }) {
  return <CheckBadge color="#00A3F5" data-verified-seal="" className={className} />;
}

/* ------------------------------------------------------------------ */
/* The band's video                                                    */
/* ------------------------------------------------------------------ */

const BAND_POSITION = "50% 30%";

function BandVideo({
  video,
  warm,
  label,
  onOpen,
}: {
  video: CreatorVideo;
  /** Computers: load it now (preload="auto") so a hover starts it at once. */
  warm: boolean;
  label: string;
  onOpen: () => void;
}) {
  const ref = useRef<HTMLVideoElement>(null);
  // Showing frames: the poster and play button hide; any other time they show.
  const [showing, setShowing] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    return register(el, "band");
  }, []);

  useEffect(() => {
    const el = ref.current;
    const src = el?.dataset.src;
    if (warm && el && src && el.getAttribute("src") !== src) el.setAttribute("src", src);
  }, [warm]);

  const src = pickSource(video.sources, 720);
  const poster = shopifyImg(video.poster.url, 480);

  return (
    <button
      type="button"
      onClick={onOpen}
      onMouseEnter={(e) => {
        // v253 (from v252): not while a mouse button is held (dragging the row), nor just after a drag.
        if (e.buttons !== 0 || performance.now() < hoverQuietUntil) return;
        if (ref.current) want(ref.current);
      }}
      onFocus={(e) => {
        if (ref.current && focusVisible(e.currentTarget)) want(ref.current);
      }}
      aria-label={label}
      className="relative block aspect-[4/5] w-full shrink-0 overflow-hidden rounded-[12px] bg-[#e9e6e1] md:aspect-auto md:h-[338px] md:w-[190px]"
    >
      <video
        ref={ref}
        data-creator-video=""
        data-src={src}
        muted
        playsInline
        preload={warm ? "auto" : "none"}
        disablePictureInPicture
        aria-label={video.alt}
        onPlaying={() => setShowing(true)}
        onPause={() => setShowing(false)}
        onEmptied={() => setShowing(false)}
        onEnded={() => ref.current && ended(ref.current)}
        style={{ objectPosition: BAND_POSITION }}
        className="pointer-events-none absolute inset-0 h-full w-full select-none object-cover"
      />
      <span
        aria-hidden="true"
        data-poster-cover=""
        className={`pointer-events-none absolute inset-0 ${showing ? "invisible" : ""}`}
      >
        <img
          src={poster}
          alt=""
          loading="lazy"
          decoding="async"
          style={{ objectPosition: BAND_POSITION }}
          className="h-full w-full object-cover"
        />
        <span className="absolute inset-0 grid place-items-center">
          <PlayDisc />
        </span>
      </span>
    </button>
  );
}

/* ------------------------------------------------------------------ */
/* The viewer's video                                                  */
/* ------------------------------------------------------------------ */

function ViewerVideo({ video }: { video: CreatorVideo }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  const [needsTap, setNeedsTap] = useState(false);
  const [userPaused, setUserPaused] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    return register(el, "viewer", (s) => {
      setNeedsTap(s.blocked || reducedMotion());
      // It loops, except with reduced motion: then it plays when tapped and stops at the end.
      el.loop = !reducedMotion();
    });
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

  const src = pickSource(video.sources, 1080);
  const poster = shopifyImg(video.poster.url, 720);
  const showBigPlay = !playing && (needsTap || userPaused);

  return (
    <div className="absolute inset-0">
      <video
        ref={ref}
        data-creator-video=""
        data-src={src}
        poster={poster}
        muted
        playsInline
        preload="none"
        disablePictureInPicture
        aria-label={video.alt}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => ref.current && ended(ref.current)}
        className="pointer-events-none h-full w-full select-none object-cover"
      />
      {showBigPlay ? (
        <button type="button" aria-label="Play video" onClick={toggle} className="absolute inset-0 grid place-items-center">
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
      )}
    </div>
  );
}

/** The viewer's name line: "Alisya B. ✓ Verified creator", white over the video. */
function NameLine({ video }: { video: CreatorVideo }) {
  if (!video.displayName && !video.badge) return null;
  return (
    <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
      {video.displayName && <span data-clarity-mask="true" className="text-[13px] font-medium text-white">{video.displayName}</span>}
      {video.badge && (
        <span className="inline-flex items-center gap-1 text-[12px] text-white/80">
          <Check aria-hidden="true" className="h-3 w-3" strokeWidth={2.4} />
          {video.badge}
        </span>
      )}
    </p>
  );
}

/** A five-point star, drawn here. */
const STAR_POINTS = "12,2.8 14.645,9.159 21.511,9.71 16.28,14.19 17.878,20.89 12,17.3 6.122,20.89 7.72,14.19 2.489,9.71 9.355,9.159";

/**
 * v245 (ads chat, after Smooche): her own rating at the top of the card - five
 * stars, 16px (15px on phones), 2px apart, the rated ones dusty rose #B99099
 * and the rest #E9DDE0; then, when she was sent it free, "Gifted" (12px
 * #8A8A8A) 8px after. Only with a rating from the data - never default stars.
 */
function CardStars({ rating, gifted }: { rating: number; gifted: boolean }) {
  return (
    <div data-creator-stars="" className="mb-3 flex items-center">
      <span role="img" aria-label={`Rated ${rating} out of 5`} className="flex gap-0.5">
        {[1, 2, 3, 4, 5].map((i) => {
          const colour = i <= rating ? "#B99099" : "#E9DDE0";
          return (
            <svg
              key={i}
              viewBox="0 0 24 24"
              aria-hidden="true"
              focusable="false"
              data-star={i <= rating ? "on" : "off"}
              className="h-[15px] w-[15px] md:h-4 md:w-4"
            >
              <polygon points={STAR_POINTS} fill={colour} stroke={colour} strokeWidth="1" strokeLinejoin="round" />
            </svg>
          );
        })}
      </span>
      {gifted && (
        <span data-gifted="" className="ml-2 text-[12px] leading-none text-[#8A8A8A]">
          Gifted
        </span>
      )}
    </div>
  );
}

/** The card's name line: the name, 12px, the blue seal, 6px, the badge text. */
function CardNameLine({ video }: { video: CreatorVideo }) {
  if (!video.displayName && !video.badge) return null;
  return (
    <p data-name-line="" className="mt-4 flex flex-wrap items-center">
      {video.displayName && (
        <span data-clarity-mask="true" className="mr-3 text-[15px] leading-[23px] text-[#151515] md:text-[16px]">{video.displayName}</span>
      )}
      {video.badge && (
        <span className="inline-flex items-center">
          <VerifiedSeal className="h-4 w-4 shrink-0 md:w-[17px]" />
          <span className="ml-1.5 text-[13px] leading-[23px] text-[#585858] md:text-[14px]">{video.badge}</span>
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
                  {/* v253 (from v252) computers: min-h-0 - with a long quote under it,
                      the video gives up the room rather than the page overflowing. */}
                  <div className="relative aspect-[9/16] h-[min(76dvh,calc((100vw-32px)*16/9))] max-h-full overflow-hidden rounded-[16px] bg-[#1a1a1a] md:min-h-0">
                    <ViewerVideo video={v} />
                    <div className="pointer-events-none absolute inset-x-0 top-0 h-20 bg-gradient-to-b from-black/45 to-transparent" />
                    <div className="pointer-events-none absolute left-3.5 right-3.5 top-3">
                      <NameLine video={v} />
                    </div>
                  </div>
                  {/* The title, then (v253 from v252, computers) her full quote.
                      Phones: the title alone, as before. */}
                  {(v.caption || v.quote) && (
                    <div
                      data-viewer-words=""
                      className={`mt-3 w-full text-center md:max-w-[420px] ${v.caption ? "" : "hidden md:block"}`}
                    >
                      {v.caption && <p className="text-[13px] text-white/90">{v.caption}</p>}
                      {v.quote && (
                        <p data-viewer-quote="" className="mt-1 hidden text-[13px] leading-[18px] text-white/75 md:block">
                          {v.quote}
                        </p>
                      )}
                    </div>
                  )}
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
/* v253 (from v252): moving the row on computers                       */
/* ------------------------------------------------------------------ */

/** The scroll position that puts each slide at the left edge (the last ones end the row). */
function slideStops(el: HTMLElement): number[] {
  const max = Math.max(0, el.scrollWidth - el.clientWidth);
  return [...el.children].map((c) => Math.min((c as HTMLElement).offsetLeft, max));
}

/** The slide edge nearest to where the row is now. */
function nearestStop(el: HTMLElement): number {
  const stops = slideStops(el);
  let best = stops[0] ?? 0;
  for (const s of stops) if (Math.abs(s - el.scrollLeft) < Math.abs(best - el.scrollLeft)) best = s;
  return best;
}

/** The position `n` slides on (or back) from the slide at the left edge - now, or where the row is already heading. */
function stopAfter(el: HTMLElement, n: number, from: number | null = null): number {
  const stops = slideStops(el);
  if (!stops.length) return 0;
  const now = from ?? el.scrollLeft;
  let at = 0;
  stops.forEach((s, i) => {
    if (Math.abs(s - now) < Math.abs(stops[at] - now)) at = i;
  });
  return stops[Math.max(0, Math.min(stops.length - 1, at + n))];
}

/* ------------------------------------------------------------------ */
/* The band                                                            */
/* ------------------------------------------------------------------ */

export const CREATOR_BAND_PILL = "Real try-ons";
export const CREATOR_BAND_HEADLINE = "Women Who Finally Found A Bodysuit That Works.";
/** Computers: how many videos load as soon as the band comes near the screen. */
const PRELOAD_FIRST = 3;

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
  const section = useRef<HTMLElement>(null);
  const scroller = useRef<HTMLUListElement>(null);
  const [nav, setNav] = useState({ overflow: false, start: true, end: true });
  const computer = useSyncExternalStore(subscribeHover, hoverDevice, serverFalse);
  const reduced = useSyncExternalStore(subscribeReduce, reducedMotion, serverFalse);
  const wide = useSyncExternalStore(subscribeWide, wideScreen, serverFalse);
  // v253 (from v252): computers' layout with more slides than fit - the row can
  // be dragged and moved with Left/Right (the arrows show too). All fitting: none of that.
  const browse = wide && nav.overflow;
  /** The mouse press on the row: where it started, and whether it has become a drag. */
  const drag = useRef<{ id: number; x: number; left: number; moved: boolean } | null>(null);
  const [dragging, setDragging] = useState(false);
  /** The click that comes with the release of a drag isn't a click. */
  const swallowClick = useRef(false);
  /** The latest glide (a newer one, or a drag, takes over), and where it's heading. */
  const glideId = useRef(0);
  const aim = useRef<number | null>(null);
  // Computers: the band is near the screen (load the first videos), and how
  // many slides have come near in the carousel (load those too).
  const [near, setNear] = useState(false);
  const [nearSlides, setNearSlides] = useState(0);

  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const update = () => {
      const overflow = el.scrollWidth > el.clientWidth + 2;
      const start = el.scrollLeft <= 2;
      const end = el.scrollLeft + el.clientWidth >= el.scrollWidth - 2;
      // v253 (from v252): only when something changed - a drag scrolls on every mouse move.
      setNav((was) => (was.overflow === overflow && was.start === start && was.end === end ? was : { overflow, start, end }));
      // Near: showing in the carousel, or within 100px of it.
      const box = el.getBoundingClientRect();
      let n = 0;
      el.querySelectorAll(":scope > li").forEach((li, i) => {
        if (li.getBoundingClientRect().left < box.right + 100) n = i + 1;
      });
      setNearSlides((was) => Math.max(was, n));
    };
    update();
    el.addEventListener("scroll", update, { passive: true });
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(update) : undefined;
    ro?.observe(el);
    return () => {
      el.removeEventListener("scroll", update);
      ro?.disconnect();
    };
  }, [videos.length]);

  useEffect(() => {
    const el = section.current;
    if (!el || near || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver((entries) => entries.some((e) => e.isIntersecting) && setNear(true), { rootMargin: "600px 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, [near, videos.length]);

  if (!videos.length) return null;

  /** v253 (from v252): ease the row to `left` (a slide's edge); scroll-snap waits until it's there. */
  const glide = (el: HTMLUListElement, left: number) => {
    const id = ++glideId.current;
    aim.current = left;
    el.style.scrollSnapType = "none";
    let timer = 0;
    const settle = () => {
      el.removeEventListener("scrollend", settle);
      window.clearTimeout(timer);
      if (glideId.current !== id) return;
      aim.current = null;
      el.style.scrollSnapType = "";
    };
    el.addEventListener("scrollend", settle);
    timer = window.setTimeout(settle, 1000);
    el.scrollTo({ left, behavior: reduced ? "auto" : "smooth" });
  };
  /** The arrows and Left/Right: one slide on or back. */
  const step = (dir: 1 | -1) => {
    const el = scroller.current;
    if (el) glide(el, stopAfter(el, dir, aim.current));
  };

  // v253 (from v252): dragging the row with a mouse (touch scrolls it natively).
  const onPointerDown = (e: ReactPointerEvent<HTMLUListElement>) => {
    if (!browse || e.pointerType !== "mouse" || e.button !== 0) return;
    drag.current = { id: e.pointerId, x: e.clientX, left: e.currentTarget.scrollLeft, moved: false };
  };
  const endDrag = (el: HTMLUListElement, pointerId: number) => {
    const d = drag.current;
    if (!d || d.id !== pointerId) return;
    drag.current = null;
    if (!d.moved) return;
    try {
      if (el.hasPointerCapture(pointerId)) el.releasePointerCapture(pointerId);
    } catch {
      /* already released */
    }
    setDragging(false);
    hoverQuietUntil = performance.now() + AFTER_DRAG_MS;
    swallowClick.current = true;
    window.setTimeout(() => {
      swallowClick.current = false;
    }, 0);
    glide(el, nearestStop(el));
  };
  const onPointerMove = (e: ReactPointerEvent<HTMLUListElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const el = e.currentTarget;
    if (e.buttons === 0) {
      // The button came up where the row didn't hear it.
      endDrag(el, e.pointerId);
      return;
    }
    const dx = e.clientX - d.x;
    if (!d.moved) {
      if (Math.abs(dx) <= DRAG_SLOP) return;
      // A drag, not a click: from here the point she grabbed stays under the
      // mouse (counted from where the row is now, in case an arrow's glide
      // was still moving it).
      d.moved = true;
      d.left = el.scrollLeft;
      glideId.current++;
      aim.current = null;
      el.style.scrollSnapType = "none";
      try {
        el.setPointerCapture(e.pointerId);
      } catch {
        /* the pointer is gone */
      }
      setDragging(true);
    }
    el.scrollLeft = d.left - dx;
  };
  const onClickCapture = (e: ReactMouseEvent<HTMLUListElement>) => {
    if (!swallowClick.current) return;
    swallowClick.current = false;
    e.preventDefault();
    e.stopPropagation();
  };
  /** The row itself focused: Left/Right move it a slide. */
  const onKeyDown = (e: ReactKeyboardEvent<HTMLUListElement>) => {
    if (!browse || e.target !== e.currentTarget || e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    step(e.key === "ArrowLeft" ? -1 : 1);
  };

  const container = place === "page" ? "mx-auto max-w-[1320px] px-5 md:px-10" : "container-px";
  const headingId = `try-ons-${place}`;
  const listId = `try-ons-list-${place}`;
  const shopLink =
    "mt-1.5 block text-[14px] font-medium uppercase leading-[19px] text-[#151515] underline transition-opacity hover:opacity-60";
  const preload = computer && !reduced && near;

  return (
    <section ref={section} aria-labelledby={headingId} className="bg-[#f9f9f9] py-6 font-sans md:py-8">
      <div className={container}>
        <span className="inline-flex items-center rounded-[5px] bg-white px-4 py-1.5 text-[14px] font-semibold uppercase leading-[16px] tracking-[-0.4px] text-[#585858]">
          {CREATOR_BAND_PILL}
        </span>
        <h2
          id={headingId}
          className="mt-4 font-sans text-[28px] font-semibold leading-[34px] tracking-[-1px] text-[#151515] md:text-[36px] md:leading-[43px]"
        >
          {CREATOR_BAND_HEADLINE}
        </h2>

        {/* v253: the side-by-side slides as before v252; while they don't all
            fit, a mouse can drag the row (v252) - grab cursor (the videos take
            the row's, buttons otherwise keep their own arrow), the click that
            ends a drag swallowed. */}
        <ul
          ref={scroller}
          id={listId}
          data-try-ons-row=""
          tabIndex={browse ? 0 : undefined}
          aria-label={browse ? "Try-on videos" : undefined}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={(e) => endDrag(e.currentTarget, e.pointerId)}
          onPointerCancel={(e) => endDrag(e.currentTarget, e.pointerId)}
          onLostPointerCapture={(e) => endDrag(e.currentTarget, e.pointerId)}
          onMouseDown={(e) => {
            // No text selection and no dragged "ghost" of a picture or link.
            if (browse && e.button === 0) e.preventDefault();
          }}
          onDragStart={(e) => {
            if (browse) e.preventDefault();
          }}
          onClickCapture={onClickCapture}
          onKeyDown={onKeyDown}
          className={`no-scrollbar relative -mx-5 mt-6 flex snap-x snap-mandatory scroll-px-5 gap-3 overflow-x-auto overscroll-x-contain px-5 md:mx-0 md:scroll-px-0 md:px-0${
            browse
              ? " cursor-grab outline-offset-4 focus-visible:outline-2 focus-visible:outline-[#151515] [&>li>button]:cursor-[inherit]"
              : ""
          }${dragging ? " cursor-grabbing select-none [&_*]:cursor-grabbing" : ""}`}
        >
          {videos.map((v, i) => {
            const here = !!onShopColour && v.product.handle === currentHandle;
            return (
              <li key={v.id} className="flex w-[86vw] shrink-0 snap-start flex-col gap-2 md:w-auto md:flex-row">
                <BandVideo
                  video={v}
                  warm={preload && i < Math.max(PRELOAD_FIRST, nearSlides)}
                  label={`Watch ${v.displayName || "her"} try it on${v.caption ? `: ${v.caption}` : ""}`}
                  onOpen={() => setOpenAt(i)}
                />
                <div data-creator-card="" className="flex flex-col rounded-[12px] bg-white px-5 py-6 md:h-[338px] md:w-[380px]">
                  {v.rating !== null && <CardStars rating={v.rating} gifted={v.gifted} />}
                  {v.caption && (
                    <p className="line-clamp-2 text-[18px] font-semibold capitalize leading-[1.3] tracking-[-0.6px] text-[#151515] md:text-[20px]">
                      {v.caption}
                    </p>
                  )}
                  {v.quote && (
                    <p className="mt-3 line-clamp-4 text-[16px] leading-[24px] tracking-[-0.36px] text-[#151515] md:text-[18px] md:leading-[27px]">
                      {v.quote}
                    </p>
                  )}
                  <CardNameLine video={v} />
                  <div className="mt-4 flex items-center gap-3 rounded-[3px] bg-[#f9f9f9] p-2 md:mt-auto">
                    {v.product.image && (
                      <img
                        src={shopifyImg(v.product.image.url, 120)}
                        alt=""
                        loading="lazy"
                        decoding="async"
                        className="h-11 w-11 shrink-0 rounded-[3px] bg-white object-cover"
                      />
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[14px] leading-[19px] text-[#151515]">{v.product.title}</p>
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
                </div>
              </li>
            );
          })}
        </ul>

        {/* Desktop only, and only when the slides don't all fit. v243 (ads
            chat): the product photos' 40px round white arrows. v253: a slide
            per press, eased onto the slide's edge like a drag. */}
        {nav.overflow && (
          <div className="mt-4 hidden gap-3 md:flex">
            <RoundArrow dir="prev" aria-label="Previous try-on" aria-controls={listId} onClick={() => step(-1)} disabled={nav.start} />
            <RoundArrow dir="next" aria-label="Next try-on" aria-controls={listId} onClick={() => step(1)} disabled={nav.end} />
          </div>
        )}
        {/* v249 (ads chat, homepage brief): one plain line under the cards,
            the captions' size, no link. Homepage only. v250 (owner): the
            hashtag is #AuvellaRotation - "my daily rotation" is an everyday
            phrase on TikTok, so posts under it got lost among other people's. */}
        {place === "home" && (
          <p
            data-share-line=""
            className="mt-5 text-[18px] leading-[1.3] tracking-[-0.6px] text-[#151515] md:text-[20px]"
          >
            Wearing yours? Share it with #AuvellaRotation
          </p>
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
