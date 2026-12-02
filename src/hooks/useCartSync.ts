import { useEffect } from "react";
import { useCartStore } from "@/stores/cartStore";

/*
 * v248 (ads chat, 1 Dec 2026, URGENT): on every visit, once the saved bag is
 * restored (the root component restores it after mount), the bag is rebuilt
 * from Shopify's cart (stores/cartStore syncCart) - so a bag that had drifted
 * from Shopify's lines is put right before the shopper sees it. Again when
 * the tab is shown.
 */
export function useCartSync() {
  const syncCart = useCartStore((s) => s.syncCart);
  useEffect(() => {
    const unsubHydrate = useCartStore.persist.onFinishHydration(() => void syncCart());
    if (useCartStore.persist.hasHydrated()) void syncCart();
    const onVis = () => {
      if (document.visibilityState === "visible") void syncCart();
    };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      unsubHydrate();
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [syncCart]);
}
