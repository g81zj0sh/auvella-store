import type { StateStorage } from "zustand/middleware";

/*
 * v265: the browser's storage for what the site remembers - the bag, Ship to,
 * favourites, recently viewed, the cookie answer - made so that it can't fail.
 *
 * A browser set to block all site data throws at the mere mention of
 * localStorage; others have none (null) or are full and refuse to save. The
 * saved stores then ran without zustand's `persist`, and the first use of that
 * turned every page into "This page didn't load". Now whatever the browser
 * won't keep is kept here: everything works while the page is open, and the
 * next visit starts afresh.
 */

/** What this tab last read or saved. Used only when the browser fails. */
const known = new Map<string, string | null>();
/** The names whose last save the browser didn't keep, with what it held instead.
 *  `known` counts until that changes: then another tab has saved since. */
export const refused = new Map<string, string | null | undefined>();

/** What the browser itself holds, or undefined if it won't say. */
export function held(name: string): string | null | undefined {
  try {
    return window.localStorage.getItem(name);
  } catch {
    return undefined;
  }
}

export const safeStorage = {
  getItem: (name: string): string | null => {
    const now = held(name);
    if (now === undefined) {
      /* as last known */
    } else if (refused.has(name) && refused.get(name) === undefined) {
      refused.set(name, now); // It wouldn't say when it refused: taken as from before.
    } else if (!refused.has(name) || refused.get(name) !== now) {
      refused.delete(name);
      known.set(name, now);
    }
    return known.get(name) ?? null;
  },
  setItem: (name: string, value: string): void => {
    if (typeof window === "undefined") return; // The server serves everyone.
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
    else refused.set(name, now);
  },
  removeItem: (name: string): void => {
    known.delete(name);
    refused.delete(name);
    try {
      window.localStorage.removeItem(name);
    } catch {
      /* it never held it */
    }
  },
} satisfies StateStorage;

/** For zustand's `persist`. None on the server, as before: a store there
 *  belongs to no one visitor, so nothing may be kept in it. */
export function browserStorage(): typeof safeStorage {
  if (typeof window === "undefined") throw new Error("No browser storage on the server");
  return safeStorage;
}
