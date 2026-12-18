import { useEffect, useState } from "react";

/*
 * v208: "🔥 1.4k people viewed this in the last 24 hours" over the product
 * photo (owner's ask, after Gymshark). The count is real - distinct visitors
 * of this product page in the last 24 hours (lib/productViewsApi) - and the
 * badge only shows from 1,000 up; below that it renders nothing.
 *
 * It loads after the page, absolutely positioned over the photo, so nothing
 * moves when it appears, and the server HTML never depends on it.
 */

export const VIEWED_MIN = 1000;

/** 1,435 -> "1.4k" (rounded down, so it never overstates); 12,300 -> "12k". */
export function formatViews(count: number): string {
  if (count >= 10_000) return `${Math.floor(count / 1000)}k`;
  return `${(Math.floor(count / 100) / 10).toFixed(1)}k`;
}

/** Counts this visit (real browsers only) and returns the 24-hour figure. */
export function useProductViews(handle: string): number | null {
  // v261: kept with the product it was counted for. Opening another product
  // inside the site used to show it there for a moment, before this cleared it.
  const [seen, setSeen] = useState<{ handle: string; count: number } | null>(null);
  useEffect(() => {
    setSeen(null);
    let live = true;
    // Automated browsers (tests, crawlers that run scripts) only read the count.
    const method = navigator.webdriver ? "GET" : "POST";
    fetch(`/api/views/${encodeURIComponent(handle)}`, { method, keepalive: true })
      .then((r) => (r.ok ? (r.json() as Promise<{ count?: number }>) : null))
      .then((body) => {
        if (live && typeof body?.count === "number") setSeen({ handle, count: body.count });
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [handle]);
  return seen?.handle === handle ? seen.count : null;
}

export function ViewedBadge({ count, className = "" }: { count: number | null; className?: string }) {
  if (count === null || count < VIEWED_MIN) return null;
  return (
    <p
      className={`pointer-events-none flex items-center gap-1 rounded-pill bg-white/95 px-2.5 py-[5px] text-[10px] leading-none text-[#555555] shadow-[0_1px_3px_rgba(0,0,0,0.08)] ${className}`}
    >
      <span aria-hidden="true">🔥</span>
      <span>
        <span className="font-semibold text-[#0a0a0a]">{formatViews(count)}</span> people viewed this in the
        last 24 hours
      </span>
      {/* v209: a green "live" light, softly on and off (still if the visitor asks for less motion). */}
      <span
        aria-hidden="true"
        className="ml-0.5 h-[5px] w-[5px] shrink-0 animate-live-blink rounded-full bg-[#22c55e] shadow-[0_0_0_2px_rgba(34,197,94,0.18)] motion-reduce:animate-none"
      />
    </p>
  );
}
