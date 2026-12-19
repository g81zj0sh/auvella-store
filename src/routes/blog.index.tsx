import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { Header } from "@/components/site/Header";
import { Footer } from "@/components/site/Footer";
import { EditorialImage } from "@/components/site/EditorialImage";
import {
  BLOG_LINE,
  BLOG_TITLE,
  MAX_PAGE,
  SITE,
  blogBreadcrumbJsonLd,
  blogJsonLd,
  blogListQuery,
  formatArticleDate,
  type ArticleSummary,
} from "@/lib/blog";
import { storeWhen } from "@/lib/edgeCache";

/*
 * v255 (blog brief, 11 Dec 2026): /blog, "Style notes" - the articles from
 * Shopify's News blog, newest first, 12 a page (lib/blog).
 */

/** The page asked for: the router reads ?page=2 as the number 2; anything
    else (1, "abc", 2.5, "02") is page 1, plain /blog. */
function pageNumber(value: unknown): number {
  return typeof value === "number" && Number.isInteger(value) && value >= 2 ? value : 1;
}

export const Route = createFileRoute("/blog/")({
  validateSearch: (search: Record<string, unknown>): { page?: number } => {
    const page = pageNumber(search.page);
    return page > 1 ? { page } : {};
  },
  // Again here: a param the check above drops still reaches this unchanged.
  loaderDeps: ({ search }) => ({ page: pageNumber(search.page) }),
  loader: async ({ deps, context }) => {
    const { page } = deps;
    if (page > MAX_PAGE) throw notFound();
    const { articles, hasOlder } = await context.queryClient.ensureQueryData(blogListQuery(page));
    // Past the last page: nothing there.
    if (page > 1 && !articles.length) throw notFound();
    return { page, articles, hasOlder };
  },
  // v263: kept for everyone (lib/edgeCache) once there are articles to show.
  headers: ({ loaderData }) => storeWhen(!!loaderData?.articles.length),
  head: ({ loaderData }) => {
    if (!loaderData) return {};
    const { page, articles } = loaderData;
    const title = `${BLOG_TITLE} — Auvella`;
    const url = page > 1 ? `${SITE}/blog?page=${page}` : `${SITE}/blog`;
    // v260 (blog brief 2f): shared links show the newest article's photo.
    // Without one the root's og-image.png stays.
    const image = articles[0]?.image?.url;
    return {
      meta: [
        { title },
        { name: "description", content: BLOG_LINE },
        { property: "og:title", content: title },
        { property: "og:description", content: BLOG_LINE },
        { property: "og:type", content: "website" },
        { property: "og:url", content: url },
        ...(image
          ? [
              { property: "og:image", content: image },
              { name: "twitter:image", content: image },
            ]
          : []),
        { name: "twitter:card", content: "summary_large_image" },
        { name: "twitter:title", content: title },
        { name: "twitter:description", content: BLOG_LINE },
        // Nothing to read yet: keep the empty page out of search results.
        ...(articles.length
          ? [{ "script:ld+json": blogJsonLd() }, { "script:ld+json": blogBreadcrumbJsonLd() }]
          : [{ name: "robots", content: "noindex" }]),
      ],
      links: [{ rel: "canonical", href: url }],
    };
  },
  component: BlogIndex,
});

const OUTLINE_BUTTON =
  "inline-flex h-11 items-center rounded-control border border-[#0a0a0a] px-6 text-[11px] uppercase tracking-[0.18em] text-[#0a0a0a] transition-colors hover:bg-[#0a0a0a] hover:text-white";

function BlogIndex() {
  const { page, articles, hasOlder } = Route.useLoaderData();
  return (
    <div className="min-h-screen bg-white">
      <Header />
      <main className="container-px mx-auto max-w-6xl pb-24 pt-32 md:pt-40">
        <h1 className="font-serif text-3xl font-light text-[#0a0a0a] md:text-4xl">{BLOG_TITLE}</h1>
        <div className="mt-2 h-px w-12 bg-[#0a0a0a]/20" />
        {articles.length ? (
          <>
            <p className="mt-5 max-w-3xl text-pretty text-[14px] leading-relaxed text-[#555555]">{BLOG_LINE}</p>
            <ul className="mt-10 grid grid-cols-1 gap-x-6 gap-y-12 sm:grid-cols-2 md:mt-14 lg:grid-cols-3">
              {articles.map((a, i) => (
                <li key={a.handle}>
                  <ArticleCard article={a} eager={page === 1 && i < 3} />
                </li>
              ))}
            </ul>
            {(hasOlder || page > 1) && (
              <nav aria-label="More articles" className="mt-16 flex flex-wrap items-center justify-center gap-4">
                {page > 1 && (
                  <Link to="/blog" search={page > 2 ? { page: page - 1 } : {}} rel="prev" className={OUTLINE_BUTTON}>
                    Newer articles
                  </Link>
                )}
                {hasOlder && (
                  <Link to="/blog" search={{ page: page + 1 }} rel="next" className={OUTLINE_BUTTON}>
                    Older articles
                  </Link>
                )}
              </nav>
            )}
          </>
        ) : (
          <p className="mt-6 text-[14px] leading-relaxed text-[#555555]">New articles soon.</p>
        )}
      </main>
      <Footer />
    </div>
  );
}

function ArticleCard({ article, eager }: { article: ArticleSummary; eager: boolean }) {
  return (
    <Link to="/blog/$handle" params={{ handle: article.handle }} className="group block">
      <div className="relative aspect-[4/5] overflow-hidden bg-[#F4F4F4]">
        {article.image && (
          <EditorialImage
            src={article.image.url}
            alt={article.image.altText ?? ""}
            position="center"
            eager={eager}
            sizes="(min-width: 1280px) 325px, (min-width: 1024px) calc((100vw - 128px) / 3), (min-width: 768px) calc((100vw - 104px) / 2), (min-width: 640px) calc((100vw - 64px) / 2), calc(100vw - 40px)"
          />
        )}
      </div>
      <h2 className="mt-4 font-serif text-[20px] font-light leading-snug text-[#0a0a0a] group-hover:underline group-hover:underline-offset-4">
        {article.title}
      </h2>
      {article.summary && (
        <p className="mt-2 line-clamp-3 text-[13px] leading-relaxed text-[#555555]">{article.summary}</p>
      )}
      <p className="mt-3 text-[12px] text-[#888888]">
        <time dateTime={article.publishedAt}>{formatArticleDate(article.publishedAt)}</time>
      </p>
    </Link>
  );
}
