import { SHOPIFY_STORE_PERMANENT_DOMAIN, SHOPIFY_STOREFRONT_TOKEN } from "@/lib/shopify";

/*
 * Shopify's own legal notice (v273, owner, 27 Dec 2026): who runs the shop and
 * where, as written in Shopify under Settings > Policies. The page
 * (routes/pages.legal-notice) reads it from there every time.
 *
 * This code is public. So the notice's words, above all the name and the
 * address, are never written in it, nor in a test, a comment or a log.
 */

export type LegalNotice = { title: string; html: string };

/** The rest of the site asks in an older version (lib/shopify), which doesn't know
    the notice: it came with 2026-04. Once this one is out of service too, Shopify
    answers in the oldest that isn't, and that one knows it. */
const API_VERSION = "2026-10";
const WAIT_MS = 5000;

const QUERY = `query LegalNotice { shop { legalNotice { title body } } }`;

async function fetchLegalNotice(): Promise<LegalNotice> {
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), WAIT_MS);
  let notice: { title?: string; body?: string } | null | undefined;
  try {
    const response = await fetch(`https://${SHOPIFY_STORE_PERMANENT_DOMAIN}/api/${API_VERSION}/graphql.json`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Shopify-Storefront-Access-Token": SHOPIFY_STOREFRONT_TOKEN,
      },
      body: JSON.stringify({ query: QUERY }),
      signal: stop.signal,
    });
    if (!response.ok) throw new Error(`legal notice: HTTP ${response.status}`);
    const answer = (await response.json()) as {
      data?: { shop?: { legalNotice?: typeof notice } };
      errors?: { message: string }[];
    };
    if (answer.errors?.length)
      throw new Error(`legal notice: ${answer.errors.map((e) => e.message).join(", ")}`);
    notice = answer.data?.shop?.legalNotice;
  } finally {
    clearTimeout(timer);
  }
  // Cleaned like an article: nothing in it can open or close the page's own elements.
  const { articleBodyOrText } = await import("@/lib/articleHtml");
  const html = articleBodyOrText(notice?.body ?? "")
    .segments.map((s) => (s.kind === "html" ? s.html : ""))
    .join("");
  if (!html) throw new Error("legal notice: there is none in Shopify");
  return { title: notice?.title?.trim() || "Legal notice", html };
}

export const legalNoticeQuery = {
  queryKey: ["legal-notice"],
  queryFn: fetchLegalNotice,
  staleTime: 5 * 60_000,
};
