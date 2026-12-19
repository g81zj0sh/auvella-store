/*
 * v262 (ads chat, 18 Dec 2026): who sees the "Normal top / Bodysuit" slider
 * (components/site/TopSlider) on the homepage and the Long Sleeve page.
 *
 * TOP_SLIDER_COUNTRIES is the one setting: add a country's code to open it
 * there too. The Worker (lib/topSliderServer) and the browser both read it.
 */
export const TOP_SLIDER_COUNTRIES: readonly string[] = ["GB"];

export function inTopSliderCountry(code: string): boolean {
  return TOP_SLIDER_COUNTRIES.includes(code.toUpperCase());
}

/** The bodysuit in the picture - its own page has the slider too - and its colour there. */
export const TOP_SLIDER_HANDLE = "seamless-shaping-long-sleeve-bodysuit";
export const TOP_SLIDER_COLOUR = "Bright Red";
