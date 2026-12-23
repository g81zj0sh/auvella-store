import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { catchUp, followOtherTabs } from "@/lib/otherTabs";
import { isHiddenHandle } from "@/lib/perks";
import { browserStorage } from "@/lib/safeStorage";

/*
 * Favourites ("wishlist", but the customer-facing word is always Favourites).
 * Stored as product handles in localStorage so it survives visits without an
 * account. Sharing (which will require an account) comes later.
 */

interface FavoritesStore {
  handles: string[];
  toggle: (handle: string) => void;
  has: (handle: string) => boolean;
  remove: (handle: string) => void;
}

export const useFavorites = create<FavoritesStore>()(
  persist(
    (set, get) => ({
      handles: [],
      toggle: (handle) => {
        // The hidden perk products (lib/perks) can't be saved.
        if (isHiddenHandle(handle)) return;
        // v266: the heart she tapped decides whether it goes in or out - of the
        // newest list, with what another tab has saved.
        const add = !get().handles.includes(handle);
        newestFirst();
        set((s) => {
          const others = s.handles.filter((h) => h !== handle);
          return { handles: add ? [...others, handle] : others };
        });
      },
      has: (handle) => get().handles.includes(handle),
      remove: (handle) => {
        newestFirst();
        set((s) => ({ handles: s.handles.filter((h) => h !== handle) }));
      },
    }),
    { name: "auvella_favourites_v1", storage: createJSONStorage(browserStorage) },
  ),
);

/** v266: another tab's favourites first, so that saving this tab's keeps them. */
function newestFirst(): void {
  catchUp(useFavorites);
}
followOtherTabs(useFavorites);
