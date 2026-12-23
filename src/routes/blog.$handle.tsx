import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Header } from "@/components/site/Header";
import { Footer } from "@/components/site/Footer";
import { ProductCard } from "@/components/site/ProductCard";
import { EditorialImage } from "@/components/site/EditorialImage";
import { FOCUS_COLLECTION } from "@/lib/focusStore";
import { shopifyImg, shopifySrcSet, type ShopifyProduct } from "@/lib/shopify";
import { COLUMN_SIZES } from "@/lib/articleHtml";
import {
  articlePageQuery,
  articleProductsQuery,
  articleUrl,
  blogPostingJsonLd,
  breadcrumbJsonLd,
  formatArticleDate,
  type ArticleImage,
  type ArticleTile,
} from "@/lib/blog";
import { allPriced, storeWhen } from "@/lib/edgeCache";
import { stillToAsk } from "@/lib/stillToAsk";

/*
 * v255 (blog brief, 11 Dec 2026): one article from Shopify's News blog,
 * server-rendered (the whole text is in the HTML) and edge-cached like every
 * page (lib/edgeCache). The body is cleaned in lib/articleHtml; a paragraph of
 * just {{product:<handle>}} shows that product's card from the Bodysuits page,
 * or nothing at all when it isn't an active product.
 */

export const Route = createFileRoute("/blog/$handle")({
  loader: async ({ params, context }) => {
    const qc = context.queryClient;
    let page = await qc.ensureQueryData(articlePageQuery(params.handle));
    // A remembered miss may be out of date (published since): ask again.
    if (!page.article) page = await qc.fetchQuery({ ...articlePageQuery(params.handle), staleTime: 0 });
    // Shopify answered (lib/blog throws otherwise) and has no such article.
    if (!page.article) throw notFound();
    const { handles } = page.article;
    // The cards never hold up the article: if they fail here the page
    // renders without them and the browser fetches them (null = not loaded).
    const products = handles.length
      ? await qc.ensureQueryData(articleProductsQuery(handles)).catch(() => null)
      : [];
    return { article: page.article, readNext: page.readNext, logo: page.logo, products };
  },
  // v263: kept for everyone (lib/edgeCache) only with its product cards (null:
  // they didn't load) and their prices.
  headers: ({ loaderData }) => {
    const products = loaderData?.products;
    return storeWhen(!!products && allPriced(products.map((p) => p.product)));
  },
  head: ({ loaderData }) => {
    if (!loaderData) return {};
    const { article, logo } = loaderData;
    const url = articleUrl(article.handle);
    const image = article.image?.url;
    return {
      meta: [
        { title: article.pageTitle },
        { name: "description", content: article.description },
        { property: "og:type", content: "article" },
        { property: "og:title", content: article.pageTitle },
        { property: "og:description", content: article.description },
        { property: "og:url", content: url },
        ...(image
          ? [
              { property: "og:image", content: image },
              { name: "twitter:image", content: image },
            ]
          : []),
        { name: "twitter:card", content: "summary_large_image" },
        { name: "twitter:title", content: article.pageTitle },
        { name: "twitter:description", content: article.description },
        { "script:ld+json": blogPostingJsonLd(article, logo) },
        { "script:ld+json": breadcrumbJsonLd(article) },
      ],
      links: [{ rel: "canonical", href: url }],
    };
  },
  component: ArticlePage,
});

const BLACK_BUTTON =
  "inline-flex h-11 items-center rounded-control bg-[#0a0a0a] px-6 text-[11px] uppercase tracking-[0.18em] text-white transition-opacity hover:opacity-90";

function ArticlePage() {
  const { article, readNext, products: loaded } = Route.useLoaderData();
  /* Priced like the Bodysuits page (the brief) and, since v266, like the product
     page in every country: seeded from the loader, then live, as the homepage's
     essentials (routes/index) - the browser asks again once it has drawn these,
     and when Ship to changes (root route). If the server couldn't load them
     (null) they come that way too; if Shopify doesn't answer, the cards on
     screen stay. */
  const { data: products = [] } = useQuery({
    ...articleProductsQuery(article.handles),
    initialData: loaded ?? undefined,
    initialDataUpdatedAt: loaded ? 0 : undefined,
    enabled: article.handles.length > 0,
    refetchOnWindowFocus: stillToAsk,
    refetchOnReconnect: stillToAsk,
  });
  const byHandle = new Map(products.map((p) => [p.handle, p.product]));

  return (
    <div className="min-h-screen bg-white">
      <Header />
      <main className="container-px mx-auto max-w-2xl pb-24 pt-32 md:pt-40">
        <article>
          <h1 className="font-serif text-3xl font-light text-[#0a0a0a] md:text-4xl">{article.title}</h1>
          <div className="mt-2 h-px w-12 bg-[#0a0a0a]/20" />
          <p className="mt-4 text-[13px] text-[#888888]">
            <time dateTime={article.publishedAt}>{formatArticleDate(article.publishedAt)}</time>
          </p>
          {article.image && <FeaturedImage image={article.image} />}
          {article.segments.map((segment, i) =>
            segment.kind === "html" ? (
              <div key={i} className="article-body mt-8" dangerouslySetInnerHTML={{ __html: segment.html }} />
            ) : (
              <ProductRow
                key={i}
                products={segment.handles.flatMap((h) => {
                  const p = byHandle.get(h);
                  return p ? [p] : [];
                })}
              />
            ),
          )}
        </article>
        <ReadNext items={readNext} />
        <div className="mt-14 flex justify-center">
          <Link to="/collections/$handle" params={{ handle: FOCUS_COLLECTION }} className={BLACK_BUTTON}>
            Shop bodysuits
          </Link>
        </div>
      </main>
      <Footer />
    </div>
  );
}

/** At the column's width, in its own shape. The page's first image. */
function FeaturedImage({ image }: { image: ArticleImage }) {
  return (
    <img
      src={shopifyImg(image.url, 1200)}
      srcSet={shopifySrcSet(image.url, 2000)}
      sizes={COLUMN_SIZES}
      alt={image.altText ?? ""}
      width={image.width ?? undefined}
      height={image.height ?? undefined}
      loading="eager"
      fetchPriority="high"
      decoding="async"
      draggable={false}
      className="mt-8 block h-auto w-full"
    />
  );
}

/** Product cards as on the Bodysuits page: two across, edge to edge on a
    phone; one on its own sits in the middle. */
function ProductRow({ products }: { products: ShopifyProduct[] }) {
  if (!products.length) return null;
  return (
    <div className="-mx-5 mt-10 flex flex-wrap justify-center gap-x-px gap-y-8 md:mx-0 md:gap-x-3">
      {products.map((p) => (
        <div key={p.node.id} className="basis-[calc(50%-0.5px)] md:basis-[calc(50%-6px)]">
          <ProductCard product={p} bleed />
        </div>
      ))}
    </div>
  );
}

function ReadNext({ items }: { items: ArticleTile[] }) {
  if (!items.length) return null;
  return (
    <section aria-labelledby="read-next" className="mt-16 border-t border-[#EBEBEB] pt-10">
      <h2 id="read-next" className="font-serif text-2xl font-light text-[#0a0a0a]">
        Read next
      </h2>
      <ul className="mt-6 grid grid-cols-2 gap-4 md:gap-6">
        {items.map((a) => (
          <li key={a.handle}>
            <Link to="/blog/$handle" params={{ handle: a.handle }} className="group block">
              <div className="relative aspect-[4/5] overflow-hidden bg-[#F4F4F4]">
                {a.image && (
                  <EditorialImage
                    src={a.image.url}
                    alt={a.image.altText ?? ""}
                    position="center"
                    sizes="(min-width: 1280px) 260px, (min-width: 768px) 284px, calc(50vw - 28px)"
                    maxWidth={800}
                  />
                )}
              </div>
              <p className="mt-3 font-serif text-[17px] font-light leading-snug text-[#0a0a0a] group-hover:underline group-hover:underline-offset-4">
                {a.title}
              </p>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
