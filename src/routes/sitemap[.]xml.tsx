import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { fetchCollectionByHandle } from "@/lib/shopify";
import { FOCUS_COLLECTION, FOCUS_COLLECTION_PATH } from "@/lib/focusStore";
import { fetchFixes } from "@/lib/focusProducts";

const BASE_URL = "https://auvellawear.com";

/* v196: the sitemap listed only home and the products. It now has the
   collection pages and the info pages too - every one answered 200 on the
   live site (16 Oct 2026). */
const INFO_PATHS = [
  "/pages/shipping",
  "/pages/returns",
  "/pages/privacy",
  "/pages/terms",
  "/pages/contact",
  "/pages/about",
  "/pages/size-guide",
  "/tracking",
];

/* v246 (ads chat, 1 Dec 2026, "focus the store"): only the homepage, the
   Bodysuits page, the products listed in it, the two fixes and the help and
   policy pages. Every other collection is a temporary redirect to Bodysuits
   now and the other products are unlisted (lib/focusStore). The full list
   (every collection with something in it, /collections/all, every product)
   is in the full-store-2026-12-01 tag. */
export const Route = createFileRoute("/sitemap.xml")({
  server: {
    handlers: {
      GET: async () => {
        // Either Shopify call can fail on its own; the rest still lists.
        const [bodysuitPaths, fixPaths] = await Promise.all([
          fetchCollectionByHandle(FOCUS_COLLECTION, 100)
            .then((c) => (c?.products ?? []).map((p) => `/product/${p.node.handle}`))
            .catch(() => [] as string[]),
          fetchFixes()
            .then((products) => products.map((p) => `/product/${p.node.handle}`))
            .catch(() => [] as string[]),
        ]);
        const paths = [...new Set(["/", FOCUS_COLLECTION_PATH, ...bodysuitPaths, ...fixPaths, ...INFO_PATHS])];

        const urls = paths.map(
          (path) =>
            `  <url>\n    <loc>${BASE_URL}${path}</loc>\n    <changefreq>weekly</changefreq>\n  </url>`,
        );

        const xml = [
          `<?xml version="1.0" encoding="UTF-8"?>`,
          `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">`,
          ...urls,
          `</urlset>`,
        ].join("\n");

        return new Response(xml, {
          headers: {
            "Content-Type": "application/xml",
            "Cache-Control": "public, max-age=3600",
          },
        });
      },
    },
  },
});
