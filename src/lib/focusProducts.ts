import { fetchCollectionByHandle, fetchProductsByHandles, type ShopifyProduct } from "@/lib/shopify";
import { FIX_HANDLES, FOCUS_COLLECTION } from "@/lib/focusStore";

/*
 * v246 (lib/focusStore): the products the focused store shows.
 */

/** The Bodysuits collection's products, in Shopify's order: every
    recommendation row's pool (product pages, the bag, search). Shopify
    leaves unlisted products out of collections. */
export const focusBodysuitsQuery = {
  queryKey: ["focus-bodysuits"],
  queryFn: async (): Promise<ShopifyProduct[]> =>
    (await fetchCollectionByHandle(FOCUS_COLLECTION, 48))?.products ?? [],
  staleTime: 5 * 60_000,
};

/** The two fixes as products, in FIXES order (the homepage row, the sitemap). */
export function fetchFixes(): Promise<ShopifyProduct[]> {
  return fetchProductsByHandles([...FIX_HANDLES]);
}
