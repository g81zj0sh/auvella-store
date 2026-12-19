import { storefrontApiRequest, type ShopifyProduct } from "@/lib/shopify";
import { withoutHidden } from "@/lib/perks";
import { articleBodyOrText, cleanText, clipAtWord, type BodySegment } from "@/lib/articleHtml";

/*
 * v255 (blog brief, 11 Dec 2026): "Style notes" - how-to and outfit articles
 * that bring shoppers from Google to the bodysuit pages.
 *
 * The articles live in Shopify (Online Store > Blog posts, the "News" blog,
 * handle news), so a new one goes live without a deploy: /blog and the
 * article pages are edge-cached for 5 minutes (lib/edgeCache) and the
 * sitemap is built on every request, well inside the brief's hour.
 *
 * Every query is named, so the market directive still applies (lib/shopify),
 * and every fetch here throws when Shopify doesn't answer (a 402 comes back
 * as no data): an outage is a 500, which isn't cached and which search
 * engines retry - never an empty blog or a 404 that would drop an article.
 */

export const BLOG_HANDLE = "news";
export const SITE = "https://auvellawear.com";
export const BLOG_TITLE = "Style notes";
export const BLOG_LINE =
  "How to wear bodysuits as tops, what to wear under backless and strapless outfits, and how to find your fit.";
export const PAGE_SIZE = 12;
/** Past this a ?page= is a 404 without asking Shopify. */
export const MAX_PAGE = 100;

export interface ArticleImage {
  url: string;
  altText: string | null;
  width: number | null;
  height: number | null;
}

/** An article in the /blog list. */
export interface ArticleSummary {
  handle: string;
  title: string;
  /** The excerpt, or the article's opening when it has none. */
  summary: string;
  publishedAt: string;
  image: ArticleImage | null;
}

/** An article under "Read next". */
export interface ArticleTile {
  handle: string;
  title: string;
  image: ArticleImage | null;
}

/** An article page, ready to render. */
export interface ArticleView {
  handle: string;
  title: string;
  publishedAt: string;
  image: ArticleImage | null;
  /** <title>: Shopify's SEO title, or "<title> — Auvella". */
  pageTitle: string;
  /** Shopify's SEO description, the excerpt, or the body's opening. */
  description: string;
  segments: BodySegment[];
  /** The products the body's {{product:...}} slots ask for. */
  handles: string[];
}

export interface ArticlePageData {
  article: ArticleView | null;
  /** The 2 newest other articles. */
  readNext: ArticleTile[];
  /** Shopify's brand logo (Settings > Brand), for the publisher in the JSON-LD. */
  logo: ArticleImage | null;
}

/** A product slot's handle and the product it shows. */
export interface ArticleProduct {
  handle: string;
  product: ShopifyProduct;
}

export function articlePath(handle: string): string {
  return `/blog/${encodeURIComponent(handle)}`;
}

export function articleUrl(handle: string): string {
  return `${SITE}${articlePath(handle)}`;
}

/* Explicit time zone: the Worker formats in UTC otherwise, and the server
   and the browser must print the same day ("10 December 2026"). */
const DATE = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Europe/London",
  day: "numeric",
  month: "long",
  year: "numeric",
});

export function formatArticleDate(iso: string): string {
  const time = Date.parse(iso);
  return Number.isNaN(time) ? "" : DATE.format(time);
}

function dimension(v: unknown): number | null {
  return typeof v === "number" && Number.isFinite(v) && v > 0 ? v : null;
}

function toImage(raw: any): ArticleImage | null {
  if (!raw || typeof raw.url !== "string" || !raw.url) return null;
  const alt = typeof raw.altText === "string" ? raw.altText.replace(/\s+/g, " ").trim() : "";
  return { url: raw.url, altText: alt || null, width: dimension(raw.width), height: dimension(raw.height) };
}

function noAnswer(): never {
  throw new Error("Shopify didn't answer for the blog");
}

/* ------------------------------------------------------------------ */
/* The list and the sitemap                                            */
/* ------------------------------------------------------------------ */

const LIST_QUERY = `
  query BlogArticleList($first: Int!, $after: String) {
    blog(handle: "${BLOG_HANDLE}") {
      articles(first: $first, after: $after, sortKey: PUBLISHED_AT, reverse: true) {
        pageInfo { hasNextPage endCursor }
        nodes {
          handle title excerpt content(truncateAt: 400) publishedAt
          image { url altText width height }
        }
      }
    }
  }
`;

const DATES_QUERY = `
  query BlogArticleDates($first: Int!, $after: String) {
    blog(handle: "${BLOG_HANDLE}") {
      articles(first: $first, after: $after, sortKey: PUBLISHED_AT, reverse: true) {
        pageInfo { hasNextPage endCursor }
        nodes { handle publishedAt }
      }
    }
  }
`;

/** The newest `limit` articles, 250 a request (Shopify's most). */
async function newestArticles<T>(query: string, limit: number, map: (node: any) => T | null): Promise<T[]> {
  const out: T[] = [];
  let after: string | null = null;
  for (let call = 0; call < 40 && out.length < limit; call++) {
    const res = await storefrontApiRequest(query, { first: Math.min(250, limit - out.length), after });
    if (!res) noAnswer();
    const articles = res.data?.blog?.articles;
    if (!articles) break; // no such blog: no articles
    for (const node of articles.nodes ?? []) {
      const item = node && typeof node.handle === "string" && node.handle ? map(node) : null;
      if (item) out.push(item);
    }
    if (!articles.pageInfo?.hasNextPage || !articles.pageInfo.endCursor) break;
    after = articles.pageInfo.endCursor;
  }
  return out;
}

/** One page of the list (12, newest first) and whether older ones follow. */
export async function fetchArticleList(page: number): Promise<{ articles: ArticleSummary[]; hasOlder: boolean }> {
  const all = await newestArticles(LIST_QUERY, PAGE_SIZE * page + 1, (n): ArticleSummary | null =>
    typeof n.publishedAt === "string"
      ? {
          handle: n.handle,
          title: cleanText(n.title),
          summary: cleanText(n.excerpt) || clipAtWord(cleanText(n.content), 160),
          publishedAt: n.publishedAt,
          image: toImage(n.image),
        }
      : null,
  );
  return {
    articles: all.slice(PAGE_SIZE * (page - 1), PAGE_SIZE * page),
    hasOlder: all.length > PAGE_SIZE * page,
  };
}

export function blogListQuery(page: number) {
  return {
    queryKey: ["blog-list", page],
    queryFn: () => fetchArticleList(page),
    staleTime: 5 * 60_000,
  };
}

/** Every published article's handle and date, newest first (the sitemap). */
export async function fetchArticleDates(): Promise<{ handle: string; publishedAt: string }[]> {
  return newestArticles(DATES_QUERY, 10_000, (n) =>
    typeof n.publishedAt === "string" ? { handle: n.handle as string, publishedAt: n.publishedAt as string } : null,
  );
}

/* ------------------------------------------------------------------ */
/* An article                                                          */
/* ------------------------------------------------------------------ */

const ARTICLE_QUERY = `
  query BlogArticle($handle: String!) {
    shop {
      brand {
        logo { image { url altText width height } }
        squareLogo { image { url altText width height } }
      }
    }
    blog(handle: "${BLOG_HANDLE}") {
      articleByHandle(handle: $handle) {
        handle title contentHtml excerpt publishedAt tags
        image { url altText width height }
        seo { title description }
      }
      articles(first: 3, sortKey: PUBLISHED_AT, reverse: true) {
        nodes { handle title image { url altText width height } }
      }
    }
  }
`;

export async function fetchArticlePage(handle: string): Promise<ArticlePageData> {
  const res = await storefrontApiRequest(ARTICLE_QUERY, { handle });
  if (!res) noAnswer();
  const brand = res.data?.shop?.brand;
  const logo = toImage(brand?.logo?.image) ?? toImage(brand?.squareLogo?.image);
  const blog = res.data?.blog;
  const a = blog?.articleByHandle;
  if (!a || typeof a.handle !== "string" || !a.handle || typeof a.publishedAt !== "string") {
    return { article: null, readNext: [], logo };
  }
  const image = toImage(a.image);
  // The featured image is the first on the page; without one, the body's is.
  const body = articleBodyOrText(typeof a.contentHtml === "string" ? a.contentHtml : "", { eagerFirstImage: !image });
  const title = cleanText(a.title);
  const readNext: ArticleTile[] = (blog.articles?.nodes ?? [])
    .filter((n: any) => n && typeof n.handle === "string" && n.handle && n.handle !== a.handle)
    .slice(0, 2)
    .map((n: any) => ({ handle: n.handle, title: cleanText(n.title), image: toImage(n.image) }));
  return {
    article: {
      handle: a.handle,
      title,
      publishedAt: a.publishedAt,
      image,
      pageTitle: cleanText(a.seo?.title) || `${title} — Auvella`,
      // An article with no words at all still says what the blog is.
      description:
        cleanText(a.seo?.description) || cleanText(a.excerpt) || clipAtWord(body.text, 155) || BLOG_LINE,
      segments: body.segments,
      handles: body.handles,
    },
    readNext,
    logo,
  };
}

export function articlePageQuery(handle: string) {
  return {
    queryKey: ["blog-article", handle],
    queryFn: () => fetchArticlePage(handle),
    staleTime: 5 * 60_000,
  };
}

/* ------------------------------------------------------------------ */
/* Product cards in an article                                         */
/* ------------------------------------------------------------------ */

/* The Bodysuits page's own product fields (lib/shopify
   COLLECTION_BY_HANDLE_QUERY), so a card here is the same card. */
const CARD_FIELDS = `
  id title description handle productType
  priceRange { minVariantPrice { amount currencyCode } }
  images(first: 40) { edges { node { url altText } } }
  variants(first: 100) {
    edges {
      node {
        id title
        price { amount currencyCode }
        compareAtPrice { amount currencyCode }
        availableForSale
        selectedOptions { name value }
        image { url altText }
      }
    }
  }
  options { name values }
`;

/* Shopify returns an UNLISTED product by handle (a direct link still opens
   it) but leaves it out of its product list, which holds exactly the ACTIVE
   ones (checked against the admin, 11 Dec 2026). Drafts, archived and
   deleted products and typos come back as nothing at all. */
const LISTED_QUERY = `
  query ListedProducts($after: String) {
    products(first: 250, after: $after) {
      pageInfo { hasNextPage endCursor }
      nodes { handle }
    }
  }
`;

async function activeHandles(): Promise<Set<string>> {
  const out = new Set<string>();
  let after: string | null = null;
  for (let call = 0; call < 8; call++) {
    const res = await storefrontApiRequest(LISTED_QUERY, { after });
    const products = res?.data?.products;
    if (!products) noAnswer();
    for (const node of products.nodes ?? [])
      if (typeof node?.handle === "string") out.add(node.handle);
    if (!products.pageInfo?.hasNextPage || !products.pageInfo.endCursor) break;
    after = products.pageInfo.endCursor;
  }
  return out;
}

/** Up to 8 products in one request (about 600 of Shopify's query cost). */
async function productsByHandle(handles: string[]): Promise<Map<string, ShopifyProduct>> {
  const vars = handles.map((_, i) => `$h${i}: String!`).join(", ");
  const query = `query ArticleProducts(${vars}) {\n${handles
    .map((_, i) => `p${i}: product(handle: $h${i}) { ${CARD_FIELDS} }`)
    .join("\n")}\n}`;
  const res = await storefrontApiRequest(query, Object.fromEntries(handles.map((h, i) => [`h${i}`, h])));
  if (!res) noAnswer();
  const out = new Map<string, ShopifyProduct>();
  handles.forEach((handle, i) => {
    const node = res.data?.[`p${i}`];
    // null is Shopify's "no such product"; nothing at all is no answer.
    if (node === undefined) noAnswer();
    if (node && typeof node.handle === "string") out.set(handle, { node });
  });
  return out;
}

/** The ACTIVE products for an article's slots, in the order asked. Throws
    when Shopify doesn't answer, so a failed refetch keeps the cards shown. */
export async function fetchArticleProducts(handles: string[]): Promise<ArticleProduct[]> {
  const wanted = [...new Set(handles)];
  if (!wanted.length) return [];
  const chunks: string[][] = [];
  for (let i = 0; i < wanted.length; i += 8) chunks.push(wanted.slice(i, i + 8));
  const [active, ...found] = await Promise.all([activeHandles(), ...chunks.map(productsByHandle)]);
  const byHandle = new Map(found.flatMap((m) => [...m]));
  const out: ArticleProduct[] = [];
  for (const handle of wanted) {
    const product = byHandle.get(handle);
    if (product && active.has(product.node.handle) && withoutHidden([product]).length) out.push({ handle, product });
  }
  return out;
}

export function articleProductsQuery(handles: string[]) {
  return {
    queryKey: ["blog-products", handles.join(",")],
    queryFn: () => fetchArticleProducts(handles),
    staleTime: 5 * 60_000,
  };
}

/* ------------------------------------------------------------------ */
/* Structured data                                                     */
/* ------------------------------------------------------------------ */

const AUVELLA = { "@type": "Organization", name: "Auvella", url: SITE } as const;

/** The publisher's logo when Shopify's Brand settings have none (Google
    wants one): the wordmark set there on 11 Dec 2026. */
const FALLBACK_LOGO: ArticleImage = {
  url: "https://cdn.shopify.com/s/files/1/0988/0738/2311/files/auvella-wordmark-dark.png?v=1787787997",
  altText: "Auvella",
  width: 698,
  height: 170,
};

export function blogPostingJsonLd(article: ArticleView, brandLogo: ArticleImage | null) {
  const url = articleUrl(article.handle);
  const logo = brandLogo ?? FALLBACK_LOGO;
  return {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: article.title,
    ...(article.description ? { description: article.description } : {}),
    ...(article.image ? { image: [article.image.url] } : {}),
    datePublished: article.publishedAt,
    // Shopify's Storefront API has no updated date for an article.
    dateModified: article.publishedAt,
    author: AUVELLA,
    publisher: {
      ...AUVELLA,
      logo: {
        "@type": "ImageObject",
        url: logo.url,
        ...(logo.width && logo.height ? { width: logo.width, height: logo.height } : {}),
      },
    },
    mainEntityOfPage: { "@type": "WebPage", "@id": url },
  };
}

/** Home > Style notes: the start of every blog page's breadcrumb. */
const BLOG_CRUMBS = [
  { "@type": "ListItem", position: 1, name: "Home", item: `${SITE}/` },
  { "@type": "ListItem", position: 2, name: BLOG_TITLE, item: `${SITE}/blog` },
];

export function breadcrumbJsonLd(article: ArticleView) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      ...BLOG_CRUMBS,
      { "@type": "ListItem", position: 3, name: article.title, item: articleUrl(article.handle) },
    ],
  };
}

/** v260 (blog brief 2f): /blog itself, once it has articles. */
export function blogJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "Blog",
    name: BLOG_TITLE,
    description: BLOG_LINE,
    url: `${SITE}/blog`,
    publisher: AUVELLA,
  };
}

export function blogBreadcrumbJsonLd() {
  return { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: BLOG_CRUMBS };
}
