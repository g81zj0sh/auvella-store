import { SOCIAL_LINKS } from "@/lib/socialLinks";
import { Link } from "@tanstack/react-router";
import { ArrowRight, ChevronUp, Loader2 } from "lucide-react";
import { useState, useEffect } from "react";
import { subscribeToNewsletter } from "@/lib/klaviyo";
import { identifyKlaviyo } from "@/lib/klaviyoOnsite";
import { openCookieSettings } from "@/lib/consent";
import { SHOP_LINKS } from "@/lib/focusStore";
import { useUkDay } from "@/lib/ukDay";
import paymentMethodsAssetImg from "@/assets/payment-methods.png";
const paymentMethodsAsset = { url: paymentMethodsAssetImg };

/* Footer — SKIMS layout: white, three centred columns
   (HELP · JOIN THE ROTATION · MORE), slim legal bar with payment icons. */

const help: { label: string; slug?: string; to?: string }[] = [
  { label: "Order Tracking", to: "/tracking" },
  { label: "Returns & Exchanges", slug: "returns" },
  { label: "Size Guide", slug: "size-guide" },
  { label: "Shipping", slug: "shipping" },
  { label: "FAQs", slug: "contact" },
  { label: "Contact Us", slug: "contact" },
  // v255 (blog brief): the blog, from every page. The menu stays Bodysuits only.
  { label: "Style notes", to: "/blog" },
];

const more: { label: string; slug?: string; href?: string }[] = [
  { label: "About Us", slug: "about" },
  { label: "Size Guide", slug: "size-guide" },
];

/* Social row — icons only, centred beneath the newsletter, the way SKIMS does
   it. Dead until real account URLs are supplied. */
const socials = ["Instagram", "Facebook", "YouTube", "TikTok"] as const;

/* Back-to-top — appears once the page has scrolled, bottom right, SKIMS-style.
   Lifted by --buy-bar-h (set by the product page) so it sits above the sticky bar. */
function BackToTop() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const onScroll = () => setShow(window.scrollY > 600);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  return (
    <button
      aria-label="Back to top"
      onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
      className={`fixed bottom-[calc(1.25rem+var(--buy-bar-h,0px))] right-5 z-40 grid h-11 w-11 place-items-center rounded-full bg-[#0a0a0a] text-white transition-[opacity,bottom] duration-300 ${
        show ? "opacity-100" : "pointer-events-none opacity-0"
      }`}
    >
      <ChevronUp className="h-4 w-4" strokeWidth={1.6} />
    </button>
  );
}

const socialPath: Record<(typeof socials)[number], React.ReactNode> = {
  Instagram: (
    <>
      <rect x="2" y="2" width="20" height="20" rx="5" fill="none" stroke="currentColor" strokeWidth="1.8" />
      <circle cx="12" cy="12" r="4.2" fill="none" stroke="currentColor" strokeWidth="1.8" />
      <circle cx="17.2" cy="6.8" r="1.2" fill="currentColor" />
    </>
  ),
  Facebook: (
    <path fill="currentColor" d="M13.5 21v-7h2.4l.4-2.9h-2.8V9.2c0-.84.23-1.41 1.44-1.41h1.54V5.19c-.27-.04-1.18-.12-2.25-.12-2.22 0-3.74 1.36-3.74 3.85v2.19H8v2.9h2.47V21h3.03z" />
  ),
  YouTube: (
    <path fill="currentColor" d="M21.6 7.2a2.5 2.5 0 0 0-1.76-1.77C18.28 5 12 5 12 5s-6.28 0-7.84.43A2.5 2.5 0 0 0 2.4 7.2 26 26 0 0 0 2 12a26 26 0 0 0 .4 4.8 2.5 2.5 0 0 0 1.76 1.77C5.72 19 12 19 12 19s6.28 0 7.84-.43a2.5 2.5 0 0 0 1.76-1.77A26 26 0 0 0 22 12a26 26 0 0 0-.4-4.8zM10 15.2V8.8L15.5 12 10 15.2z" />
  ),
  TikTok: (
    <path fill="currentColor" d="M16.6 3c.3 1.62 1.36 2.98 2.83 3.66.63.3 1.32.47 2.07.49v3.02a7.4 7.4 0 0 1-3.9-1.2v5.55A5.98 5.98 0 0 1 11.62 20 5.98 5.98 0 0 1 5.5 14.02c0-3.3 2.68-5.98 5.98-5.98.28 0 .56.02.83.06v3.1a2.9 2.9 0 0 0-.83-.12 2.94 2.94 0 1 0 2.94 2.94V3h2.18z" />
  ),
};

/* v246 (ads chat, 1 Dec 2026, "focus the store"): the "More" column opens
   with the menu's links (lib/focusStore; v247: just Bodysuits), then About
   Us and Size Guide.
   Shapewear, Bras, Lounge & Sleep, Dresses, Swim and New In are in the
   full-store-2026-12-01 tag (docs/full-store-2026-12-01.md). */
const shopLinks = SHOP_LINKS;

export function Footer() {
  const [email, setEmail] = useState("");
  const [done, setDone] = useState(false);
  const [sending, setSending] = useState(false);
  const [failed, setFailed] = useState(false);

  return (
    <footer className="border-t border-[#EBEBEB] bg-white">
      <div className="container-px grid gap-14 py-16 text-center md:grid-cols-3 md:gap-8 md:py-20">
        {/* HELP */}
        <div>
          <p className="text-[13px] font-medium uppercase tracking-[0.12em] text-[#0a0a0a]">Help</p>
          <ul className="mt-5 space-y-3">
            {help.map((l) => (
              <li key={l.label}>
                {l.to ? (
                  <Link to={l.to} className="text-[13px] text-[#555555] transition-colors hover:text-[#0a0a0a]">
                    {l.label}
                  </Link>
                ) : (
                  <Link
                    to="/pages/$slug"
                    params={{ slug: l.slug! }}
                    className="text-[13px] text-[#555555] transition-colors hover:text-[#0a0a0a]"
                  >
                    {l.label}
                  </Link>
                )}
              </li>
            ))}
          </ul>
        </div>

        {/* v249 (ads chat, homepage brief): "The Rotation" - was STAY IN THE
            KNOW. No discount promised here; the consent line and form stay. */}
        <div id="newsletter" className="scroll-mt-24">
          <p className="text-[13px] font-medium uppercase tracking-[0.12em] text-[#0a0a0a]">
            Join the Rotation
          </p>
          <p className="mx-auto mt-4 max-w-xs text-[13px] leading-relaxed text-[#555555]">
            First look at new colours and restocks, and a say in which colour comes next.
          </p>
          {/* Signs up to the Klaviyo Newsletter list (double opt-in): the
              confirmation email comes first, then the welcome email with the
              WELCOME10 code the shipping popup's "10% off" points here for. */}
          <div aria-live="polite">
            {done ? (
              <p className="mx-auto mt-6 max-w-xs text-[13px] leading-relaxed text-[#0a0a0a]">
                Nearly there — check your inbox to confirm your email. Your 10% welcome code
                follows.
              </p>
            ) : (
              <>
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const value = email.trim();
                    if (!value || sending) return;
                    setSending(true);
                    setFailed(false);
                    const ok = await subscribeToNewsletter({ email: value, source: "Footer" });
                    setSending(false);
                    if (ok) {
                      setDone(true);
                      // Bag tracking (v186): links this browser to the profile, consent permitting.
                      identifyKlaviyo({ email: value });
                    } else setFailed(true);
                  }}
                  className="mx-auto mt-6 flex max-w-xs overflow-hidden rounded-control border border-[#0a0a0a]"
                >
                  <input
                    data-clarity-typed="hidden"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="your email"
                    aria-label="Email address"
                    className="min-w-0 flex-1 bg-transparent px-3 py-3 text-[16px] md:text-[13px] text-[#0a0a0a] placeholder:text-[#888888] focus:outline-none"
                  />
                  <button
                    aria-label="Subscribe"
                    disabled={sending}
                    className="flex items-center justify-center border-l border-[#0a0a0a] px-4 text-[#0a0a0a] transition-colors hover:bg-[#0a0a0a] hover:text-white focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#0a0a0a] disabled:cursor-wait"
                  >
                    {sending ? (
                      <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.5} />
                    ) : (
                      <ArrowRight className="h-4 w-4" strokeWidth={1.5} />
                    )}
                  </button>
                </form>
                {failed && (
                  <p className="mx-auto mt-2 max-w-xs text-[12px] text-[#b42318]">
                    Couldn't sign you up just now. Please try again.
                  </p>
                )}
              </>
            )}
          </div>
          <p className="mx-auto mt-4 max-w-xs text-[11px] leading-relaxed text-[#888888]">
            By subscribing you agree to receive recurring marketing emails from Auvella. View{" "}
            <Link to="/pages/$slug" params={{ slug: "terms" }} className="underline underline-offset-2">Terms</Link> &{" "}
            <Link to="/pages/$slug" params={{ slug: "privacy" }} className="underline underline-offset-2">Privacy</Link>.
          </p>

          <div className="mt-9 flex items-center justify-center gap-7">
            {socials.map((name) => (
              <a
                key={name}
                href={SOCIAL_LINKS[name]}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`Auvella on ${name}`}
                className="text-[#0a0a0a] transition-opacity hover:opacity-60"
              >
                <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" xmlns="http://www.w3.org/2000/svg">
                  {socialPath[name]}
                </svg>
              </a>
            ))}
          </div>
        </div>

        {/* MORE */}
        <div>
          <p className="text-[13px] font-medium uppercase tracking-[0.12em] text-[#0a0a0a]">More</p>
          <ul className="mt-5 space-y-3">
            {shopLinks.map((l) => (
              <li key={l.label}>
                {l.to === "/collections/$handle" ? (
                  <Link
                    to="/collections/$handle"
                    params={{ handle: l.handle }}
                    className="text-[13px] text-[#555555] transition-colors hover:text-[#0a0a0a]"
                  >
                    {l.label}
                  </Link>
                ) : (
                  <Link
                    to="/product/$handle"
                    params={{ handle: l.handle }}
                    className="text-[13px] text-[#555555] transition-colors hover:text-[#0a0a0a]"
                  >
                    {l.label}
                  </Link>
                )}
              </li>
            ))}
            {more.map((l) => (
              <li key={l.label}>
                {l.slug ? (
                  <Link
                    to="/pages/$slug"
                    params={{ slug: l.slug }}
                    className="text-[13px] text-[#555555] transition-colors hover:text-[#0a0a0a]"
                  >
                    {l.label}
                  </Link>
                ) : (
                  <a
                    href={l.href}
                    target="_blank"
                    rel="noreferrer"
                    className="text-[13px] text-[#555555] transition-colors hover:text-[#0a0a0a]"
                  >
                    {l.label}
                  </a>
                )}
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* Legal bar */}
      <div className="border-t border-[#EBEBEB]">
        <div className="container-px flex flex-col items-center justify-between gap-5 py-6 text-[11px] uppercase tracking-[0.16em] text-[#888888] md:flex-row">
          {/* v275: closer together on laptops, so that it stays on one line. */}
          <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 md:justify-start md:gap-x-2.5 xl:max-[1439px]:gap-x-[5px] xl:max-[1439px]:tracking-[0.08em]">
            {/* v264: the UK's year, as the stored page has it (lib/ukDay). */}
            <p>© {useUkDay().slice(0, 4)} AUVELLA</p>
            <span className="text-[#DDDDDD]">|</span>
            <Link to="/pages/$slug" params={{ slug: "privacy" }} className="transition-colors hover:text-[#0a0a0a]">Privacy</Link>
            <span className="text-[#DDDDDD]">|</span>
            <Link to="/pages/$slug" params={{ slug: "terms" }} className="transition-colors hover:text-[#0a0a0a]">Terms</Link>
            <span className="text-[#DDDDDD]">|</span>
            {/* v273 (owner): who runs the shop, read live from Shopify. */}
            <Link to="/pages/legal-notice" className="transition-colors hover:text-[#0a0a0a]">Legal notice</Link>
            <span className="text-[#DDDDDD]">|</span>
            <Link to="/pages/$slug" params={{ slug: "returns" }} className="transition-colors hover:text-[#0a0a0a]">Returns</Link>
            <span className="text-[#DDDDDD]">|</span>
            <Link to="/pages/$slug" params={{ slug: "shipping" }} className="transition-colors hover:text-[#0a0a0a]">Shipping</Link>
            <span className="text-[#DDDDDD]">|</span>
            {/* v188: reopens the cookie banner, so a choice can be changed later. */}
            <button type="button" onClick={openCookieSettings} className="cursor-pointer uppercase transition-colors hover:text-[#0a0a0a]">Cookie settings</button>
          </div>
          <img
            src={paymentMethodsAsset.url}
            alt="Accepted payment methods"
            loading="lazy"
            className="h-6 w-auto"
          />
        </div>
      </div>
      <BackToTop />
    </footer>
  );
}
