import { useQuery } from "@tanstack/react-query";
import { storefrontApiRequest } from "@/lib/shopify";

/*
 * Creator videos: "Styled by UK creators" (v241, the ads chat's brief of
 * 29 Nov 2026).
 *
 * The videos live in Shopify as metaobjects of type "creator_video" (storefront
 * access PUBLIC_READ; only ACTIVE entries come back), so the list is read live
 * - each server copy keeps it 10 minutes, as does the browser - and a new entry
 * shows without a release. An empty list shows nothing.
 *
 * Fields: creator_handle ("@themomway_"), creator_name, video (a Shopify Video:
 * MP4 renditions 480/720/1080p plus HLS), poster (720x1280 image), product (the
 * product she wears), colours (the exact Color option values she wears),
 * caption (one short line), sort_order (lower first), show_on_homepage.
 *
 * Rules (brief): the files are silent - no sound, no unmute; the gallery takes
 * the 1080p MP4 (or the nearest above), cards the 720p, falling back to the
 * largest; no stars, "verified", review counts, "gifted" or logos - just the
 * @handle.
 *
 * v242 (ads chat, 30 Nov 2026): the "Real try-ons" band. New fields:
 * display_name ("Alisya B."), quote (her own words), badge, and the product's
 * featured image for the card's product box. The caption is now the card's
 * bold title. creator_handle and creator_name stay in the data but aren't
 * shown anywhere.
 *
 * v243: the badge field now allows only "Verified creator" or "Verified buyer"
 * (set in Shopify); the card shows whichever the entry has, after a blue
 * verified seal - the site never writes the text itself.
 *
 * v245 (ads chat, 30 Nov 2026): two more fields - rating (her own 1-5 star
 * rating, filled only when she has actually given one) and gifted (true when
 * she was sent it free). The card shows stars only with a rating, never by
 * default.
 */

export type CreatorVideoSource = { url: string; width: number; height: number };

export type CreatorVideo = {
  /** The metaobject's handle (stable key). */
  id: string;
  /** Kept in the data, never shown (v242). */
  creatorHandle: string;
  /** Kept in the data, never shown (v242). */
  creatorName: string;
  /** The card's bold title. */
  caption: string;
  /** v242: the name shown, e.g. "Alisya B."; her own words; the label after the name. */
  displayName: string;
  quote: string;
  badge: string;
  /** v245: her own star rating, 1-5 - null when she hasn't given one (no stars shown). */
  rating: number | null;
  /** v245: she was sent it free ("Gifted" after the stars). */
  gifted: boolean;
  colours: string[];
  sortOrder: number;
  showOnHomepage: boolean;
  product: { handle: string; title: string; image: { url: string; alt: string } | null };
  poster: { url: string; alt: string; width: number; height: number };
  /** The video's alt text, for aria-label. */
  alt: string;
  /** MP4 renditions only, on cdn.shopify.com. */
  sources: CreatorVideoSource[];
};

const QUERY = `
  query CreatorVideos {
    metaobjects(type: "creator_video", first: 50) {
      nodes {
        handle
        creator_handle: field(key: "creator_handle") { value }
        creator_name: field(key: "creator_name") { value }
        caption: field(key: "caption") { value }
        display_name: field(key: "display_name") { value }
        quote: field(key: "quote") { value }
        badge: field(key: "badge") { value }
        rating: field(key: "rating") { value }
        gifted: field(key: "gifted") { value }
        colours: field(key: "colours") { value }
        sort_order: field(key: "sort_order") { value }
        show_on_homepage: field(key: "show_on_homepage") { value }
        product: field(key: "product") { reference { ... on Product { handle title featuredImage { url altText } } } }
        poster: field(key: "poster") { reference { ... on MediaImage { image { url altText width height } } } }
        video: field(key: "video") { reference { ... on Video { alt sources { url mimeType width height } } } }
      }
    }
  }
`;

/** The Storefront API hands video files out on the store's own domain
    (www.auvellawear.com/cdn/shop/videos/…), which only works while that domain
    points at Shopify; their canonical home is cdn.shopify.com (as
    lib/galleryVideo). */
function canonicalVideoUrl(url: string): string {
  return url.replace(/^https?:\/\/[^/]+\/cdn\/shop\/videos\//, "https://cdn.shopify.com/videos/");
}

type Field = { value?: string | null } | null | undefined;
type RawNode = {
  handle: string;
  creator_handle?: Field;
  creator_name?: Field;
  caption?: Field;
  display_name?: Field;
  quote?: Field;
  badge?: Field;
  rating?: Field;
  gifted?: Field;
  colours?: Field;
  sort_order?: Field;
  show_on_homepage?: Field;
  product?: { reference?: { handle?: string; title?: string; featuredImage?: { url?: string; altText?: string | null } | null } | null } | null;
  poster?: { reference?: { image?: { url?: string; altText?: string | null; width?: number; height?: number } | null } | null } | null;
  video?: { reference?: { alt?: string | null; sources?: Array<{ url: string; mimeType?: string; width?: number; height?: number }> } | null } | null;
};

function parseColours(raw: string | null | undefined): string[] {
  if (!raw) return [];
  try {
    const v = JSON.parse(raw);
    return Array.isArray(v) ? v.filter((c): c is string => typeof c === "string" && c.trim() !== "").map((c) => c.trim()) : [];
  } catch {
    return raw.split(",").map((c) => c.trim()).filter(Boolean);
  }
}

/** v245: a whole number 1-5, else null - never a default rating. */
export function parseRating(raw: string | null | undefined): number | null {
  const s = (raw ?? "").trim();
  if (!/^[1-5]$/.test(s)) return null;
  return Number(s);
}

/** One entry as the site uses it, or null when it can't be shown (no MP4, poster or product). */
export function normalizeCreatorVideo(n: RawNode): CreatorVideo | null {
  const product = n.product?.reference;
  const image = n.poster?.reference?.image;
  const sources = (n.video?.reference?.sources ?? [])
    .filter((s) => s.mimeType === "video/mp4" && s.url)
    .map((s) => ({ url: canonicalVideoUrl(s.url), width: s.width ?? 0, height: s.height ?? 0 }));
  if (!product?.handle || !image?.url || !sources.length) return null;
  const handle = (n.creator_handle?.value ?? "").trim();
  const sort = parseInt(n.sort_order?.value ?? "", 10);
  const creatorName = (n.creator_name?.value ?? "").trim();
  const featured = product.featuredImage;
  return {
    id: n.handle,
    creatorHandle: handle && !handle.startsWith("@") ? `@${handle}` : handle,
    creatorName,
    caption: (n.caption?.value ?? "").trim(),
    // An entry without a display name shows the first name - never the @handle.
    displayName: (n.display_name?.value ?? "").trim() || creatorName,
    quote: (n.quote?.value ?? "").trim(),
    badge: (n.badge?.value ?? "").trim(),
    rating: parseRating(n.rating?.value),
    gifted: (n.gifted?.value ?? "").trim() === "true",
    colours: parseColours(n.colours?.value),
    sortOrder: Number.isFinite(sort) ? sort : 1000,
    showOnHomepage: (n.show_on_homepage?.value ?? "").trim() === "true",
    product: {
      handle: product.handle,
      title: product.title ?? "",
      image: featured?.url ? { url: featured.url, alt: featured.altText?.trim() || product.title || "" } : null,
    },
    poster: {
      url: image.url,
      alt: image.altText?.trim() || `${handle} wearing the ${product.title ?? "bodysuit"}`,
      width: image.width ?? 720,
      height: image.height ?? 1280,
    },
    alt: n.video?.reference?.alt?.trim() || `Video: ${(n.display_name?.value ?? "").trim() || creatorName || "a UK creator"} wearing the ${product.title ?? "bodysuit"}`,
    sources,
  };
}

/** The MP4 to play: the rendition `height` tall, else the nearest above it,
    else the largest there is (brief: gallery 1080, cards 720). */
export function pickSource(sources: CreatorVideoSource[], height: number): string {
  const exact = sources.find((s) => s.height === height);
  if (exact) return exact.url;
  const above = sources.filter((s) => s.height > height).sort((a, b) => a.height - b.height)[0];
  if (above) return above.url;
  return [...sources].sort((a, b) => b.height - a.height)[0]?.url ?? "";
}

/** Shopify, now: every showable entry, lowest sort_order first. */
export async function fetchCreatorVideos(): Promise<CreatorVideo[]> {
  const data = await storefrontApiRequest(QUERY);
  const nodes: RawNode[] = data?.data?.metaobjects?.nodes ?? [];
  if (!Array.isArray(data?.data?.metaobjects?.nodes)) throw new Error("creator videos unavailable");
  return nodes
    .map(normalizeCreatorVideo)
    .filter((v): v is CreatorVideo => v !== null)
    .sort((a, b) => a.sortOrder - b.sortOrder || a.id.localeCompare(b.id));
}

const TTL_MS = 10 * 60 * 1000;
let memo: { at: number; list: CreatorVideo[] } | null = null;

/**
 * For the loaders (server render and later visits): the copy this server or
 * browser holds when it is under 10 minutes old, else Shopify - waiting at most
 * `timeoutMs`, so a slow answer never holds the page up (the last copy, or
 * nothing, renders instead). No promise is shared between requests: a Worker
 * can't wait on another request's fetch. v263: null is "not loaded", so a page
 * without them isn't stored for everyone (lib/edgeCache); an empty list is
 * Shopify's answer.
 */
export async function getCreatorVideos(timeoutMs = 1500): Promise<CreatorVideo[] | null> {
  const now = Date.now();
  if (memo && now - memo.at < TTL_MS) return memo.list;
  const job = fetchCreatorVideos().then((list) => {
    memo = { at: Date.now(), list };
    return list;
  });
  try {
    return await Promise.race([
      job,
      new Promise<CreatorVideo[]>((_, reject) => setTimeout(() => reject(new Error("timeout")), timeoutMs)),
    ]);
  } catch {
    job.catch(() => {});
    return memo?.list ?? null;
  }
}

/** The live list in a component, seeded by the loader's copy. An empty copy
    (the loader gave up after 1.5 s, or there are no entries) isn't kept as the
    answer: the browser asks Shopify itself, so a slow reply can't hide the
    band for the next 10 minutes (v243). */
export function useCreatorVideos(initial?: CreatorVideo[] | null) {
  const { data } = useQuery({
    queryKey: ["creator-videos"],
    queryFn: fetchCreatorVideos,
    staleTime: TTL_MS,
    initialData: initial?.length ? initial : undefined,
  });
  return data ?? [];
}
