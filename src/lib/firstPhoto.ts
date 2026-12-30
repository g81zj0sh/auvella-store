/*
 * v278 (ads chat, 30 Dec 2026): a link can open a product page on a certain photo.
 *
 * ?photo=7, in the three Facebook ads' links: whoever tapped the ad sees the woman
 * in it first. If the colour shown has such a photo, the server draws the page on
 * it, as it otherwise does on photo 1, so nothing moves and that photo loads first.
 * It's a copy of its own in the page store (lib/edgeCache): every other visitor's
 * page is as ever.
 *
 * Two things can't be drawn, and the small script right behind the phone's row of
 * photos does them before anything is on the screen: it puts the row on that photo,
 * and takes ?photo= off the address (as lib/adLanding does with an old path). So it
 * counts for this one opening only: a reload, Back or a link passed on is as
 * without it.
 */

declare global {
  interface Window {
    /** The photo the page was drawn on, counted from 0, until the page wakes up. */
    __openedOn?: number;
  }
}

/** The photo this page opens on, counted from 0. The server goes by the link's
    number (`wanted`: whatever stood there, the router hands on everything), the
    browser, which no longer sees it there, by what the server drew. */
export function openingPhoto(wanted: unknown, photos: number): number {
  if (typeof window !== "undefined") return window.__openedOn ?? 0;
  const n = typeof wanted === "number" && Number.isInteger(wanted) ? wanted : 1;
  return n > 1 && n <= photos ? n - 1 : 0;
}

/** For right behind the row, in the page's HTML. The rest of the address stays as it
    came, letter by letter. */
export const openRowScript = (photo: number) =>
  `(function(row,rest){window.__openedOn=${photo};row.scrollLeft=${photo}*row.clientWidth;
history.replaceState(history.state,"",location.pathname+rest+location.hash)
})(document.currentScript.previousElementSibling,location.search.replace(/([?&])photo=[^&]*&?/,"$1").replace(/[?&]$/,""))`;
