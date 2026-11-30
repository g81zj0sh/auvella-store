import { ChevronLeft, ChevronRight } from "lucide-react";
import type { ButtonHTMLAttributes } from "react";

/*
 * v243 (ads chat, 30 Nov 2026): the round arrows - a white circle with a soft
 * shadow and a dark 18px chevron. 40px on the product photos (36px on phones)
 * and under the Real try-ons band. Callers place them.
 */
export function RoundArrow({
  dir,
  size = 40,
  className = "",
  ...props
}: { dir: "prev" | "next"; size?: 36 | 40 } & Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children">) {
  const Icon = dir === "prev" ? ChevronLeft : ChevronRight;
  return (
    <button
      type="button"
      data-round-arrow=""
      {...props}
      className={`grid shrink-0 place-items-center rounded-full bg-white text-[#151515] transition-opacity hover:opacity-80 disabled:cursor-default disabled:opacity-40 ${
        size === 36 ? "h-9 w-9" : "h-10 w-10"
      } ${className}`}
      style={{ boxShadow: "0 1px 3px rgba(0,0,0,0.12)" }}
    >
      <Icon aria-hidden="true" className="h-[18px] w-[18px]" strokeWidth={1.75} />
    </button>
  );
}
