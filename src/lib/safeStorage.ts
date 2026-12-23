import type { StateStorage } from "zustand/middleware";

/*
 * v265: the browser's storage for what the site remembers - the bag, Ship to,
 * favourites, recently viewed, the cookie answer - made so that it can't fail.
 *
 * A browser set to block all site data throws at the mere mention of
 * localStorage; others have none (null) or are full and refuse to save. With
 * the first, the saved stores ran without zustand's `persist`, whose first use
 * turned every page into "This page didn't load"; with the others every save
 * threw, so product pages ended the same way and nothing went into the bag.
 * Now whatever the browser won't keep is kept here: everything works while the
 * page is open, and the next visit starts afresh.
 */

/** What this tab last read or saved. Used only when the browser fails. */
const known = new Map<string, string | null>();
/** What the browser itself holds, or undefined if it won't say. */
type Held = string | null | undefined;
/** The names whose last save the browser didn't keep: what it `said` it held
 *  right after, and what this tab had last `seen` there. `known` counts until
 *  the browser shows something else: then another tab has saved since. */
export const refused = new Map<string, { said: Held; seen: Held }>();

export function held(name: string): Held {
  try {
    return window.localStorage.getItem(name);
  } catch {
    return undefined;
  }
}

export const safeStorage = {
  getItem: (name: string): string | null => {
    const now = held(name);
    const no = refused.get(name);
    if (now !== undefined) {
      /* It wouldn't say when it refused, and shows what this tab had last seen (or
         this tab never looked): that was there before. */
      if (no && no.said === undefined && (no.seen === undefined || no.seen === now)) no.said = now;
      if (!no || no.said !== now) {
        refused.delete(name);
        known.set(name, now);
      }
    }
    return known.get(name) ?? null;
  },
  setItem: (name: string, value: string): void => {
    if (typeof window === "undefined") return; // The server serves everyone.
    const no = refused.get(name);
    const seen = !no ? known.get(name) : no.said === undefined ? no.seen : no.said;
    known.set(name, value);
    let threw = false;
    try {
      window.localStorage.setItem(name, value);
    } catch {
      threw = true;
    }
    /* Some refuse without a word, so it's read back. If only that fails, the save
       went through: another tab's later one must count over it. */
    const now = held(name);
    if (now === value || (now === undefined && !threw)) refused.delete(name);
    else refused.set(name, { said: now, seen });
  },
  removeItem: (name: string): void => {
    known.delete(name);
    refused.delete(name);
    try {
      window.localStorage.removeItem(name);
    } catch {
      /* it may still hold it */
    }
  },
} satisfies StateStorage;

/** For zustand's `persist`. None on the server, as before: a store there
 *  belongs to no one visitor, so nothing may be kept in it. */
export function browserStorage(): typeof safeStorage {
  if (typeof window === "undefined") throw new Error("No browser storage on the server");
  return safeStorage;
}
