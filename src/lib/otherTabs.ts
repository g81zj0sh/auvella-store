import { safeStorage } from "@/lib/safeStorage";

/*
 * v266 (ads chat, 23 Dec 2026): the shop open in two tabs is one shop. Each tab
 * keeps its own copy of what is saved (Ship to, favourites) and saves the whole
 * of it at every change, so a tab that was open already went on with an older
 * copy: it asked Shopify for the new country's prices but wrote them in the old
 * currency - a price that exists nowhere - and its next favourite put the older
 * list over the newer. Now a tab takes over what another saves: at once, and
 * again when it is shown (browsers put tabs in the background to sleep). The bag
 * has its own way (stores/cartStore, v225).
 */

/** A store kept with zustand's `persist` - which isn't there on the server. */
interface SavedStore {
  getState: () => unknown;
  persist?: {
    getOptions: () => { name?: string; version?: number };
    hasHydrated: () => boolean;
    rehydrate: () => unknown;
  };
}

/** Takes over what another tab has saved since this one last read or saved. Not
 *  before the first restore: the first render has to match the server's. */
export function catchUp({ getState, persist }: SavedStore): void {
  if (!persist?.hasHydrated()) return;
  const { name = "", version } = persist.getOptions();
  const saved = safeStorage.getItem(name);
  // This tab's copy stays when nothing is saved (site data deleted), and when a
  // tab with another version of the store saved it: the two would go on turning
  // each other's save into their own version.
  if (!saved?.endsWith(`"version":${version}}`)) return;
  if (saved !== JSON.stringify({ state: getState(), version })) void persist.rehydrate();
}

/** From now on this tab follows the others. */
export function followOtherTabs(store: SavedStore): void {
  if (typeof window === "undefined") return;
  const shown = () => {
    if (document.visibilityState === "visible") catchUp(store);
  };
  window.addEventListener("storage", (e) => {
    if (e.key === store.persist?.getOptions().name) catchUp(store);
  });
  document.addEventListener("visibilitychange", shown);
  window.addEventListener("pageshow", shown);
}
