import { createFileRoute, redirect } from "@tanstack/react-router";

/*
 * Shopify's system emails and checkout link to its standard policy URLs
 * (/policies/privacy-policy etc.). Our policy pages live at /pages/<slug>,
 * so map every standard Shopify policy path onto ours.
 */

const POLICY_MAP: Record<string, string> = {
  "privacy-policy": "privacy",
  "terms-of-service": "terms",
  "refund-policy": "returns",
  "shipping-policy": "shipping",
  "contact-information": "contact",
  "subscription-policy": "terms",
  // v273: its own page (routes/pages.legal-notice). Until then the terms.
  "legal-notice": "legal-notice",
};

export const Route = createFileRoute("/policies/$slug")({
  loader: ({ params }) => {
    // v256 (SEO brief 5.7): Shopify's fixed policy URLs always map to the same
    // page, so their move is permanent (was the router's 307). Any other
    // /policies/ address keeps the temporary redirect to the privacy page, as
    // before - own keys only, so /policies/constructor isn't sent to a page
    // named after a JavaScript function.
    const known = Object.prototype.hasOwnProperty.call(POLICY_MAP, params.slug);
    const target = known ? POLICY_MAP[params.slug] : "privacy";
    throw redirect({ to: "/pages/$slug", params: { slug: target }, replace: true, statusCode: known ? 301 : 307 });
  },
  component: () => null,
});
