import { createFileRoute } from "@tanstack/react-router";
import type {} from "@tanstack/react-start";
import { fetchCollectionByHandle, fetchProductsByHandles } from "@/lib/shopify";
import { FIX_HANDLES, FOCUS_COLLECTION, FOCUS_COLLECTION_PATH } from "@/lib/focusStore";
import { GLUE_HANDLE } from "@/lib/glueOffer";
import { articlePath, fetchArticleDates } from "@/lib/blog";

const BASE_URL = "https://auvellawear.com";

/** A W3C date-time as Shopify writes them ("2026-12-10T09:00:00Z"); anything
    else is re-written from the date it reads as, or left out. */
function lastmod(iso: string): string | null {
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2})$/.test(iso)) return iso;
  const time = Date.parse(iso);
  return Number.isNaN(time) ? null : new Date(time).toISOString();
}

/* v196: the sitemap listed only home and the products. It now has the
   collection pages and the info pages too - every one answered 200 on the
   live site (16 Oct 2026). v256 (SEO brief 4): not /tracking any more, a
   thin order-lookup page (the page itself stays). */
const INFO_PATHS = [
  "/pages/shipping",
  "/pages/returns",
  "/pages/privacy",
  "/pages/terms",
  "/pages/contact",
  "/pages/about",
  "/pages/size-guide",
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
        // Each Shopify call can fail on its own; the rest still lists.
        const [bodysuitPaths, extraPaths, articles] = await Promise.all([
          fetchCollectionByHandle(FOCUS_COLLECTION, 100)
            .then((c) => (c?.products ?? []).map((p) => `/product/${p.node.handle}`))
            .catch(() => [] as string[]),
          /* The two fixes, and v256 (SEO brief 4, owner's yes 13 Dec 2026)
             the Body Adhesive: live and indexable, but it wasn't listed. */
          fetchProductsByHandles([...FIX_HANDLES, GLUE_HANDLE])
            .then((products) => products.map((p) => `/product/${p.node.handle}`))
            .catch(() => [] as string[]),
          fetchArticleDates().catch(() => [] as { handle: string; publishedAt: string }[]),
        ]);
        const paths = [...new Set(["/", FOCUS_COLLECTION_PATH, ...bodysuitPaths, ...extraPaths, ...INFO_PATHS])];

        /* v256 (SEO brief 4): no <changefreq> (Google ignores it), and a
           <lastmod> only where there's a real date - the blog's below. */
        const url = (path: string, date: string | null = null) =>
          `  <url>\n    <loc>${BASE_URL}${path}</loc>${date ? `\n    <lastmod>${date}</lastmod>` : ""}\n  </url>`;
        const urls = paths.map((path) => url(path));

        /* v255 (blog brief): the blog, and every published article with the
           date it went out (newest first; Shopify keeps no updated date). The
           list's date is its newest article's. Built on each request (kept an
           hour at most, the header below), so an article published in
           Shopify is listed within the hour - no deploy. Owner, 13 Dec 2026:
           /blog only once it has an article - with none it is noindex (the
           brief), and a sitemap lists pages for search. */
        const blogEntries: { path: string; lastmod: string | null }[] = articles.length
          ? [
              { path: "/blog", lastmod: lastmod(articles[0].publishedAt) },
              ...articles.map((a) => ({ path: articlePath(a.handle), lastmod: lastmod(a.publishedAt) })),
            ]
          : [];
        const seen = new Set(paths);
        for (const entry of blogEntries) {
          if (seen.has(entry.path)) continue;
          seen.add(entry.path);
          urls.push(url(entry.path, entry.lastmod));
        }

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
