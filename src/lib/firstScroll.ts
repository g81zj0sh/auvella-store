import { getElementScrollRestorationEntry } from "@tanstack/router-core";
import type { AnyRouter, ParsedLocation } from "@tanstack/react-router";

/*
 * v263 (owner, 19 Dec 2026): someone who scrolls while the page is still
 * loading stays where they are.
 *
 * Every page comes with a small script of the router's at its end. Long before
 * the main script is there, it puts a reload (or Back from another site) at its
 * old place and a new visit at the top. The router then did all that once more
 * when the page woke up: seconds later on a slow phone, so anyone who had
 * scrolled or swiped by then was thrown back.
 *
 * Now that second time is left out for whoever has moved the page themselves.
 * For everyone else it stays, as it puts right what the fonts and an article's
 * photos moved in the meantime. Every later page is as before: a new one starts
 * at the top, Back keeps its place.
 */

type BeforeWaking = {
  /** The page on the screen. Back pressed early changes the address, not the page. */
  path: string;
  /** Which visit to it in the history: the router's name for it. A new visit has
      none yet, nor has one made by a link to a #place on the page. */
  key?: string;
  /** v264: and its #place, which tells those two apart. */
  hash: string;
  /** Since it loaded, Back or Forward led to another visit to it, one with a name. */
  other?: boolean;
  /** They scrolled or swiped it on this visit: a finger, the wheel, a key or the
      scroll bar. */
  moved?: boolean;
  /** Still the same visit? If not, nothing noted before counts. */
  look: () => void;
  stop: () => void;
};

declare global {
  interface Window {
    __beforeWaking?: BeforeWaking;
  }
}

/** At the end of every page's HTML (routes/__root), so it runs long before the
    main script. A scroll counts as theirs after a swipe, the wheel or a key that
    scrolls, or while a mouse button is down: the browser scrolls by itself too,
    when a photo above loads, and a tap must not make that theirs. And only on the
    visit they did it on: the page may still be gliding when Back is pressed. v264: a
    tap on a link to a #place on the page counts as theirs too. If it changes the
    address, that's a new visit, and the router finds the #place by itself. */
export const BEFORE_WAKING_SCRIPT = `(function(w,b,hand){
var kinds=["touchmove","wheel","keydown","mousedown","mouseup","click","scroll"],how={capture:true,passive:true};
function key(){return(history.state||{}).__TSR_key}
function note(e){var k=e.type;b.look();
if(k==="scroll"){if(hand)b.moved=true}
else if(k==="click"){if(e.target.closest('a[href^="#"]'))b.moved=true,hand=false}
else if(k!=="keydown"||/^(Page|Arrow|Home|End|Tab| )/.test(e.key))hand=k!=="mouseup"}
kinds.forEach(function(k){w.addEventListener(k,note,how)});
b.key=key();
b.look=function(){var k=key(),h=location.hash;if(b.key!==k||b.hash!==h)b.key=k,b.hash=h,b.other=!!k,b.moved=hand=false};
b.stop=function(){kinds.forEach(function(k){w.removeEventListener(k,note,how)})};
})(window,window.__beforeWaking={path:location.pathname,hash:location.hash})`;

const withoutSlash = (pathname: string) => pathname.replace(/\/+$/, "");

/** For the router's `scrollRestoration`: may it put the page that was just drawn
    at its place? */
export function scrollUnlessMoved(
  router: () => AnyRouter,
): true | ((at: { location: ParsedLocation }) => boolean) {
  // On the server it decides whether the page gets the small script: always.
  if (typeof window === "undefined") return true;
  // The router is about to give a new visit its name: from here on another name
  // isn't another visit.
  const note = window.__beforeWaking;
  if (note) {
    note.look();
    note.look = () => undefined;
  }
  let waking = true;
  return ({ location }) => {
    if (!waking) return true;
    waking = false;
    const before = window.__beforeWaking;
    before?.stop();
    // Back or Forward before it woke up, or a link tapped the moment it did: what
    // was drawn is already another page than the one they scrolled, or another
    // visit to the same one.
    if (!before || withoutSlash(before.path) !== withoutSlash(location.pathname)) return true;
    if (before.key && before.key !== location.state.__TSR_key) return true;
    if (before.hash !== window.location.hash) return true;
    // It belongs at the top (no old place, no #place), yet isn't there: their doing
    // too (a screen reader, say), or the browser's own way back to where they were.
    const old = getElementScrollRestorationEntry(router(), { getElement: () => window });
    const placed = before.other || old?.scrollY || location.hash || window.scrollY <= 0;
    if (!before.moved && placed) return true;
    // Told to the router as a scroll, so that Back to this page finds the place
    // again even if they never scroll any further.
    document.dispatchEvent(new Event("scroll"));
    return false;
  };
}
