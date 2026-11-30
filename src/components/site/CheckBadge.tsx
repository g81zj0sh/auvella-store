import type { SVGProps } from "react";

/*
 * A verified seal: eight rounded scallops with a white tick. Drawn here (v243),
 * after the shape of Heroicons' "check-badge". Blue (#00A3F5) on the Real
 * try-ons cards, dusty rose (#B99099) in the product page's guarantee box.
 */
export function CheckBadge({ color, ...props }: { color: string } & Omit<SVGProps<SVGSVGElement>, "color" | "viewBox">) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" {...props}>
      <path
        fill={color}
        d="M8.603 3.799A4.49 4.49 0 0 1 12 2.25A4.49 4.49 0 0 1 15.397 3.799A4.49 4.49 0 0 1 18.894 5.106A4.49 4.49 0 0 1 20.201 8.603A4.49 4.49 0 0 1 21.75 12A4.49 4.49 0 0 1 20.201 15.397A4.49 4.49 0 0 1 18.894 18.894A4.49 4.49 0 0 1 15.397 20.201A4.49 4.49 0 0 1 12 21.75A4.49 4.49 0 0 1 8.603 20.201A4.49 4.49 0 0 1 5.106 18.894A4.49 4.49 0 0 1 3.799 15.397A4.49 4.49 0 0 1 2.25 12A4.49 4.49 0 0 1 3.799 8.603A4.49 4.49 0 0 1 5.106 5.106A4.49 4.49 0 0 1 8.603 3.799Z"
      />
      <path d="M8.4 12.3l2.45 2.45 4.75-5.4" fill="none" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
