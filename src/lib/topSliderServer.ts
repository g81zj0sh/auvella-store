/*
 * v262: opens the "Normal top / Bodysuit" slider (components/site/TopSlider)
 * for visitors in its countries (lib/topSlider), on the way out of the Worker.
 *
 * One render serves everyone for a few minutes (lib/edgeCache), so a page can't
 * be rendered for one country. The slider's section is always rendered closed:
 * `hidden`, so it leaves no gap and its photos don't load. Here that one word is
 * taken off for the countries that see it, after the page store, so the section
 * is there from the first paint and nothing moves once the browser knows the
 * country. Everyone else gets the page exactly as it was rendered.
 *
 * v264: on the Long Sleeve page the slider takes the place of "How it acts"
 * (components/site/ProductStory). That section is closed in the same step, so
 * everyone gets one of the two, and never both.
 */
import { visitorCountry } from "./countryApi";
import { inTopSliderCountry, TOP_SLIDER_HANDLE } from "./topSlider";

type RewriterElement = {
  setAttribute(name: string, value: string): void;
  removeAttribute(name: string): void;
};
type Rewriter = {
  on(selector: string, handlers: { element(el: RewriterElement): void }): Rewriter;
  transform(response: Response): Response;
};
// Cloudflare's streaming HTML rewriter; absent outside Workers (then the browser opens it).
const HTMLRewriterCtor = (globalThis as unknown as { HTMLRewriter?: new () => Rewriter })
  .HTMLRewriter;

/** The two pages that have it. */
const PATHS = new Set(["/", `/product/${TOP_SLIDER_HANDLE}`]);

/** `page` with the slider open, when it has one and `visitor` is in its countries. */
export function withTopSlider(page: Response, path: string, visitor: Request): Response {
  if (!HTMLRewriterCtor || !PATHS.has(path) || page.status !== 200) return page;
  if (!(page.headers.get("content-type") ?? "").includes("text/html")) return page;
  // Cloudflare can't tell: the UK, as in the browser (lib/shipping, detectCountry).
  if (!inTopSliderCountry(visitorCountry(visitor) ?? "GB")) return page;
  return new HTMLRewriterCtor()
    .on("section[data-top-slider]", {
      element(el) {
        el.removeAttribute("hidden");
      },
    })
    .on("div[data-top-slider-instead]", {
      element(el) {
        el.setAttribute("hidden", "");
      },
    })
    .transform(page);
}
