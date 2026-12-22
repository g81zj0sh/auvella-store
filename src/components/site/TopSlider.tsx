import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
  type RefObject,
} from "react";
import { Link } from "@tanstack/react-router";
import { Check, ChevronsLeftRight } from "lucide-react";
import normalTopImg from "@/assets/home/normal-top-red-v2.webp";
import bodysuitImg from "@/assets/home/long-sleeve-bright-red-v2.webp";
import { useShippingCountry } from "@/lib/shipping";
import { smoothScrollToId } from "@/lib/smoothScroll";
import { inTopSliderCountry, TOP_SLIDER_COLOUR, TOP_SLIDER_HANDLE } from "@/lib/topSlider";

/*
 * v262 (ads chat, 18 Dec 2026): "Your jeans are fine. Your top isn't." - the
 * same woman, pose, colour and jeans in a normal top and in the Long Sleeve,
 * with a line to drag between the two. On the homepage (under the trust bar)
 * and on the Long Sleeve page (v264: in the place of "How it acts"), for the
 * countries in lib/topSlider. Words, layout and behaviour are the ads chat's
 * working example.
 */

/** Where the line starts: 54% runs it down her nose, not through her eye, and
    the loose hem stops right at it. */
const START = 54;

/**
 * Whether it shows. Every page is rendered closed (`hidden`: no gap, its photos
 * don't load) and the Worker opens it for its countries on the way out
 * (lib/topSliderServer), so it's there from the first paint. After that it
 * follows Ship to, which can differ from what the Worker saw (a saved choice, a
 * change in the menu): it then opens or closes only while its place is still
 * below the screen, so nothing the shopper is looking at moves.
 *
 * v264: the section it stands in for on the Long Sleeve page goes by this same
 * answer, so there's always exactly one of the two.
 */
function useOpen(section: RefObject<HTMLElement | null>, place: RefObject<HTMLElement | null>) {
  const { country, ready } = useShippingCountry();
  const wanted = ready ? inTopSliderCountry(country.code) : null;
  // Moving around the site the country is already known: right from the start.
  const [open, setOpen] = useState(wanted === true);

  // On the page she landed on: as the Worker sent it.
  useLayoutEffect(() => {
    if (section.current && !section.current.hidden) setOpen(true);
  }, [section]);

  useEffect(() => {
    if (wanted === null || wanted === open) return;
    const change = () => {
      if (!place.current || place.current.getBoundingClientRect().top < window.innerHeight) return;
      window.removeEventListener("scroll", change);
      setOpen(wanted);
    };
    window.addEventListener("scroll", change, { passive: true });
    change();
    return () => window.removeEventListener("scroll", change);
  }, [wanted, open, place]);

  return { open, uk: country.code === "GB" };
}

/** The line's place in words, for screen readers. */
function valueText(pos: number): string {
  if (pos <= 2) return "Bodysuit";
  if (pos >= 98) return "Normal top";
  return `${Math.round(pos)}% normal top, ${Math.round(100 - pos)}% bodysuit`;
}

const KEY_STEPS: Record<string, number> = {
  ArrowLeft: -5,
  ArrowDown: -5,
  ArrowRight: 5,
  ArrowUp: 5,
  PageDown: -20,
  PageUp: 20,
};

// Semi-bold, as the rest of the section: bold would be one more font weight for
// the homepage's first paint, which no other text there uses.
const CHIP =
  "absolute top-3 rounded-[6px] px-2.5 py-2 text-[11px] font-semibold uppercase leading-none tracking-[0.1em]";
/** Labels fade out once the line passes them (moveTo marks them). */
const FADES = "transition-opacity duration-[180ms] data-off:opacity-0";

/** The places where she has had the nudge, or has moved the line herself: coming
    back to the homepage doesn't play it again. */
const nudged = new Set<string>();

/** A finger takes the line once it goes sideways. Until then, and when it goes up
    or down, it's the page's. Not sooner than 8px: a thumb rolls a little as it
    lands, also when it's about to swipe up. Nor later on a page she has zoomed in:
    it's 8px on the glass, as an iPhone takes the touch itself after 10 there. */
function goesSideways(from: { x: number; y: number } | null, to: { clientX: number; clientY: number }) {
  if (!from) return false;
  const dx = Math.abs(to.clientX - from.x);
  const zoom = window.visualViewport?.scale ?? 1;
  return dx * zoom > 8 && dx > Math.abs(to.clientY - from.y);
}

/** The picture: both photos, their labels, the line and its handle. */
function Compare({ page }: { page: string }) {
  const frameRef = useRef<HTMLDivElement>(null);
  const handleRef = useRef<HTMLButtonElement>(null);
  /* Moved straight on the elements, not through React: the line follows the
     finger without a render per frame. `pending` is a finger that's down but
     hasn't said yet whether it's scrolling the page or moving the line;
     `dragged`: this press has moved the line already. */
  const line = useRef({
    pos: START,
    dragging: false,
    dragged: false,
    frame: 0,
    pending: null as { x: number; y: number } | null,
  });

  const moveTo = (to: number) => {
    const frame = frameRef.current;
    const handle = handleRef.current;
    if (!frame || !handle) return;
    const pos = Math.max(0, Math.min(100, to));
    // On the narrowest phones (320px) the labels reach further into the picture.
    const sooner = frame.clientWidth < 320 ? 7 : 0;
    line.current.pos = pos;
    frame.style.setProperty("--pos", `${pos}%`);
    frame.querySelectorAll<HTMLElement>("[data-until]").forEach((label) => {
      const until = Number(label.dataset.until);
      label.toggleAttribute(
        "data-off",
        label.dataset.side === "left" ? pos < until + sooner : pos > until - sooner,
      );
    });
    handle.setAttribute("aria-valuenow", String(Math.round(pos)));
    handle.setAttribute("aria-valuetext", valueText(pos));
  };
  const moveToPointer = (clientX: number) => {
    const box = frameRef.current?.getBoundingClientRect();
    if (box?.width) moveTo(((clientX - box.left) / box.width) * 100);
  };
  /** The shopper has it now: the nudge stops, or never starts. */
  const takeOver = () => {
    nudged.add(page);
    cancelAnimationFrame(line.current.frame);
  };
  const grab = (e: React.PointerEvent<HTMLDivElement>) => {
    takeOver();
    line.current.dragging = line.current.dragged = true;
    // The mouse is held on to outside the picture too. A finger already is, by
    // the browser, and taking it over here would end the drag (letGo).
    if (e.pointerType === "touch") return;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      /* the pointer is already up */
    }
  };
  const letGo = () => {
    line.current.pending = null;
    line.current.dragging = false;
  };

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    // Ctrl and a click is a right click on a Mac.
    if (e.button || e.ctrlKey) return;
    // A second finger: she's pinching to zoom.
    if (!e.isPrimary) return letGo();
    line.current.dragged = false;
    // A finger only takes the line once it goes sideways, or taps (onClick):
    // swiping past the picture scrolls the page (touch-action below) and leaves
    // the line.
    if (e.pointerType === "touch") {
      line.current.pending = { x: e.clientX, y: e.clientY };
      return;
    }
    grab(e);
    moveToPointer(e.clientX);
  };
  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!line.current.dragging && goesSideways(line.current.pending, e)) grab(e);
    if (line.current.dragging) moveToPointer(e.clientX);
  };
  /* v264: an iPhone gives a sideways drag back to the page as soon as the finger
     drifts up or down a little (WebKit bugs 203335 and 232545): the page scrolls
     and the line is dropped partway. So from the first move that goes sideways,
     the rest of that touch is kept from the page. Judged by the touch's own moves:
     the line can already have jumped to a thumb that goes on up. Any other touch is
     left alone and scrolls the page, and so is a pen, and two fingers zoom, also
     with one of them beside the picture. React's own onTouchMove is passive and
     can't keep anything. */
  useEffect(() => {
    const frame = frameRef.current;
    const state = line.current;
    if (!frame) return;
    let kept: typeof state.pending = null; // the touch it has kept, by where it began
    const keep = (e: TouchEvent) => {
      if (e.touches.length === 1 && goesSideways(state.pending, e.touches[0])) kept = state.pending;
      if (kept && kept === state.pending && e.cancelable) e.preventDefault();
    };
    frame.addEventListener("touchmove", keep, { passive: false });
    return () => frame.removeEventListener("touchmove", keep);
  }, []);
  /* A tap, as the browser sees it: a finger that only stops the gliding page
     isn't one. After a drag the line already is where it was left, and a key on
     the handle sends a click too, without a place (detail 0). */
  const onClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (line.current.dragged || !e.detail) return;
    takeOver();
    moveToPointer(e.clientX);
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    const step = KEY_STEPS[e.key];
    const to =
      step !== undefined
        ? line.current.pos + step
        : e.key === "Home"
          ? 0
          : e.key === "End"
            ? 100
            : null;
    if (to === null) return;
    e.preventDefault();
    takeOver();
    moveTo(to);
  };

  /* One small nudge the first time it's seen (about 6% each way, then back), so
     people know it moves. None with reduced motion, or once it's been touched. */
  useEffect(() => {
    const frame = frameRef.current;
    const state = line.current;
    if (!frame || nudged.has(page) || typeof IntersectionObserver === "undefined") return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const seen = new IntersectionObserver(
      (entries) => {
        if (!entries[entries.length - 1].isIntersecting) return;
        seen.disconnect();
        if (nudged.has(page)) return;
        nudged.add(page);
        let started: number | null = null;
        const step = (now: number) => {
          started ??= now;
          const t = Math.max(0, Math.min(1, (now - started - 350) / 1500));
          moveTo(t < 1 ? START + Math.sin(t * Math.PI * 2) * 7 * (1 - t * 0.25) : START);
          if (t < 1) state.frame = requestAnimationFrame(step);
        };
        state.frame = requestAnimationFrame(step);
      },
      { threshold: 0.55 },
    );
    seen.observe(frame);
    return () => {
      seen.disconnect();
      cancelAnimationFrame(state.frame);
    };
  }, [page]);

  return (
    <div
      ref={frameRef}
      data-compare=""
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={letGo}
      onPointerCancel={letGo}
      onLostPointerCapture={letGo}
      onClick={onClick}
      style={{ "--pos": `${START}%` } as CSSProperties}
      className="relative aspect-[3/4] w-full cursor-ew-resize touch-pan-y touch-pinch-zoom select-none overflow-hidden rounded-[10px] bg-[#e9e6e4]"
    >
      <div className="absolute inset-0">
        <Photo
          src={bodysuitImg}
          alt="The Long Sleeve bodysuit in Bright Red stays smooth inside the same jeans, with both arms raised"
        />
        <span
          data-side="right"
          data-until="74"
          className={`${CHIP} ${FADES} right-3 bg-[#151515] text-white`}
        >
          Bodysuit
        </span>
        <Pointer
          side="right"
          until={61}
          from={[82, 93]}
          to={[63.6, 70.6]}
          label="No hem to untuck"
        />
      </div>
      {/* On top, cut off at the line. v264: the frame's grey until its photo is
          in, so the bodysuit never shows under "Normal top". */}
      <div
        className="absolute inset-0 bg-[#e9e6e4]"
        style={{ clipPath: "inset(0 calc(100% - var(--pos)) 0 0)" }}
      >
        <Photo
          src={normalTopImg}
          alt="An ordinary red long sleeve top has come untucked at the front and hangs over her belt, with both arms raised"
        />
        <span
          data-side="left"
          data-until="34"
          className={`${CHIP} ${FADES} left-3 bg-white text-[#151515]`}
        >
          Normal top
        </span>
        <Pointer side="left" until={44} from={[18, 93]} to={[42, 75.2]} label="Half in, half out" />
      </div>
      <span
        aria-hidden="true"
        style={{ left: "var(--pos)" }}
        className="pointer-events-none absolute inset-y-0 -ml-px w-0.5 bg-white shadow-[0_0_8px_rgba(0,0,0,0.28)]"
      />
      <button
        ref={handleRef}
        type="button"
        role="slider"
        aria-label="Slide to compare the two tops"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={START}
        aria-valuetext={valueText(START)}
        onKeyDown={onKeyDown}
        style={{ left: "var(--pos)" }}
        className="absolute top-[59%] -ml-[23px] -mt-[23px] grid h-[46px] w-[46px] cursor-ew-resize touch-pan-y touch-pinch-zoom place-items-center rounded-full bg-white text-[#151515] shadow-[0_2px_12px_rgba(0,0,0,0.3)] focus-visible:outline-[3px] focus-visible:outline-offset-[3px] focus-visible:outline-[#151515] lg:-ml-[26px] lg:-mt-[26px] lg:h-[52px] lg:w-[52px]"
      >
        <ChevronsLeftRight aria-hidden="true" className="h-[22px] w-[22px]" strokeWidth={2.2} />
      </button>
    </div>
  );
}

function Photo({ src, alt }: { src: string; alt: string }) {
  return (
    <img
      src={src}
      alt={alt}
      width={1080}
      height={1440}
      loading="lazy"
      decoding="async"
      draggable={false}
      className="pointer-events-none h-full w-full object-cover"
    />
  );
}

/** A round marker on the photo, a line to it and its label. Places are % of the picture. */
function Pointer({
  side,
  until,
  from,
  to,
  label,
}: {
  side: "left" | "right";
  until: number;
  from: [number, number];
  to: [number, number];
  label: string;
}) {
  return (
    <div data-side={side} data-until={until} className={`pointer-events-none ${FADES}`}>
      <svg
        aria-hidden="true"
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        className="absolute inset-0 h-full w-full overflow-visible drop-shadow-[0_0_1.5px_rgba(0,0,0,0.55)]"
      >
        <line
          x1={from[0]}
          y1={from[1]}
          x2={to[0]}
          y2={to[1]}
          stroke="#fff"
          strokeWidth="1.6"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      <span
        aria-hidden="true"
        style={{ left: `${to[0]}%`, top: `${to[1]}%` }}
        className="absolute -ml-[7px] -mt-[7px] h-3.5 w-3.5 rounded-full border-[3px] border-[#151515] bg-white shadow-[0_0_0_2px_#fff]"
      />
      <span
        style={{ [side]: "3.5%", top: `${from[1]}%` }}
        className="absolute -translate-y-1/2 whitespace-nowrap rounded-[6px] bg-white px-[9px] py-2 text-[12px] font-semibold leading-none text-[#151515] shadow-[0_1px_6px_rgba(0,0,0,0.16)] lg:text-[13px]"
      >
        {label}
      </span>
    </div>
  );
}

const BUTTON =
  "order-4 flex min-h-[50px] w-full max-w-[500px] items-center justify-center justify-self-center rounded-control bg-[#151515] text-[15px] font-semibold text-white transition-colors hover:bg-[#2b2b2b] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#151515] lg:w-auto lg:max-w-none lg:justify-self-start lg:px-[34px]";

/** Glides up to the colours and takes the keyboard and screen readers along: the
    next Tab would otherwise jump straight back down to the slider. */
function toColours(e: React.MouseEvent) {
  const picker = document.getElementById("colour-picker");
  if (!picker || !smoothScrollToId("colour-picker")) return;
  e.preventDefault();
  picker.tabIndex = -1;
  picker.style.outline = "none";
  picker.focus({ preventScroll: true });
}

export function TopSlider({
  page,
  instead,
}: {
  page: "home" | "product";
  /** The section it takes the place of: for whoever doesn't get the slider. */
  instead?: ReactNode;
}) {
  const placeRef = useRef<HTMLDivElement>(null);
  const sectionRef = useRef<HTMLElement>(null);
  const { open, uk } = useOpen(sectionRef, placeRef);
  const headingId = `your-top-${page}`;
  const points = [
    {
      title: "Nothing to re-tuck",
      text: "Sit down, stand up, reach for your bag. It's all one piece.",
    },
    {
      title: "Not just for jeans",
      text: "Ruched V-neck, sleeves to the wrist. Good with a skirt or trousers too.",
    },
    {
      title: uk ? "Sizes 8 to 24" : "Sizes S to XXL",
      text: (
        <>
          Cut close, so size up if you're between sizes.{" "}
          <span className="whitespace-nowrap">30-day returns.</span>
        </>
      ),
    },
  ];

  return (
    // Always in the page, so its place can be measured while the section is closed.
    <div ref={placeRef}>
      {instead && (
        // Rendered open, and closed by the Worker where it opens the slider.
        <div hidden={open} suppressHydrationWarning data-top-slider-instead="">
          {instead}
        </div>
      )}
      <section
        ref={sectionRef}
        hidden={!open}
        // The Worker may have opened it (useOpen).
        suppressHydrationWarning
        data-top-slider=""
        aria-labelledby={headingId}
        className="bg-white text-[#151515]"
      >
        {/* Phones and tablets: heading, picture, points, button, one under the
            other. Computers (1024px): words on the left, the picture right. */}
        <div className="mx-auto grid max-w-[1240px] gap-[22px] px-5 pb-11 pt-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,500px)] lg:items-center lg:gap-x-[clamp(48px,6vw,88px)] lg:px-10 lg:pb-20 lg:pt-[72px]">
          <div className="contents lg:grid lg:max-w-[520px] lg:gap-[30px] lg:justify-self-end">
            <div className="order-1">
              <h2
                id={headingId}
                className="text-balance text-center font-sans text-[28px] font-normal leading-[1.16] tracking-[-0.025em] min-[600px]:text-[36px] lg:text-left lg:text-[clamp(36px,3.6vw,50px)] lg:leading-[1.06]"
              >
                Your jeans are fine. <b className="block font-semibold">Your top isn't.</b>
              </h2>
              <p className="mx-auto mt-2.5 max-w-[326px] text-balance text-center text-[14px] leading-normal text-[#555555] min-[600px]:max-w-[372px] min-[600px]:text-[16px] lg:mx-0 lg:mt-[18px] lg:max-w-[438px] lg:text-left">
                Swap it for a bodysuit. It looks like a top, but there's no hem to come untucked.
              </p>
            </div>
            <ul className="order-3 grid w-full max-w-[500px] gap-3 justify-self-center lg:max-w-none lg:gap-[18px]">
              {points.map((p) => (
                <li key={p.title} className="grid grid-cols-[20px_1fr] items-start gap-2.5">
                  <Check
                    aria-hidden="true"
                    className="mt-px h-5 w-5 text-[#B99099]"
                    strokeWidth={2}
                  />
                  <div>
                    <p className="text-[14px] font-semibold leading-[1.35] lg:text-[16px]">
                      {p.title}
                    </p>
                    <p className="mt-0.5 text-pretty text-[13px] leading-[1.45] text-[#555555] lg:text-[14px]">
                      {p.text}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
            {page === "home" ? (
              <Link
                to="/product/$handle"
                params={{ handle: TOP_SLIDER_HANDLE }}
                search={{ colour: TOP_SLIDER_COLOUR }}
                data-top-slider-button=""
                className={BUTTON}
              >
                Pick your colour
              </Link>
            ) : (
              <a
                href="#colour-picker"
                onClick={toColours}
                data-top-slider-button=""
                className={BUTTON}
              >
                Pick your colour
              </a>
            )}
          </div>
          <div className="order-2 w-full max-w-[500px] justify-self-center">
            <Compare page={page} />
            <p className="mt-2.5 text-balance text-center text-[13px] leading-normal text-[#3d3d3d]">
              Made by us to show the difference. Not a customer photo.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
