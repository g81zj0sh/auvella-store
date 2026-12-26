import { SOCIAL_LINKS } from "@/lib/socialLinks";
import { Link } from "@tanstack/react-router";
import { User, Menu, X, Globe, Check, ChevronDown, Heart } from "lucide-react";
import { useState, useEffect } from "react";

import { CartDrawer } from "@/components/site/CartDrawer";
import { isLoggedIn } from "@/lib/customerAuth";
import { FavouritesButton } from "@/components/site/FavouritesButton";
import { freeShippingThresholdFmt, useShippingCountry, COUNTRIES } from "@/lib/shipping";
import { inFreeDeliveryCountry } from "@/lib/freeDelivery";
import { BF_BAR_MESSAGES, useBlackFriday } from "@/lib/blackFriday";
import { DEC_BAR_MESSAGE, useDecemberOffer } from "@/lib/decemberOffer";
import { SearchDrawer } from "@/components/site/SearchDrawer";
import auvellaWordmarkImg from "@/assets/auvella-wordmark.png";
import { SHOP_LINKS, type ShopLink } from "@/lib/focusStore";
const auvellaWordmark = { url: auvellaWordmarkImg };
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  LANGUAGES,
  CURRENCIES,
  usePreferences,
  type LanguageCode,
} from "@/lib/preferences";

/* ------------------------------------------------------------------ */
/* Menu                                                                */
/* ------------------------------------------------------------------ */

/*
 * v246 (ads chat, 1 Dec 2026, "focus the store"): the menu is SHOP_LINKS
 * (lib/focusStore), on desktop and in the phone menu - v247 (owner): just
 * Bodysuits; the two fixes are sold in "Complete the look". The seven
 * categories with their mega panels, sub-links, descriptions and colour chips
 * are in the full-store-2026-12-01 tag (docs/full-store-2026-12-01.md).
 */
function ShopLinkTo({ link, className, onClick }: { link: ShopLink; className: string; onClick?: () => void }) {
  return link.to === "/collections/$handle" ? (
    <Link to="/collections/$handle" params={{ handle: link.handle }} onClick={onClick} className={className}>
      {link.label}
    </Link>
  ) : (
    <Link to="/product/$handle" params={{ handle: link.handle }} onClick={onClick} className={className}>
      {link.label}
    </Link>
  );
}

/* ------------------------------------------------------------------ */
/* Globe — currency + language behind one icon                         */
/* ------------------------------------------------------------------ */

/** "GB" → 🇬🇧 (regional indicator letters). */
function flagOf(code: string): string {
  return /^[A-Z]{2}$/.test(code)
    ? String.fromCodePoint(...[...code].map((ch) => 0x1f1e6 + ch.charCodeAt(0) - 65))
    : "";
}

/* A detected country we don't ship to isn't in COUNTRIES. Without its own
   (disabled) option the select would show the first country while the
   shopper's is elsewhere, and picking that first country would change
   nothing. */
function UnlistedCountryOption({ code, name }: { code: string; name: string }) {
  return COUNTRIES.some((c) => c.code === code) ? null : (
    <option value={code} disabled>
      {name}
    </option>
  );
}

function GlobePicker({ light }: { light: boolean }) {
  /* Ship to (QA re-check, 27 Sept 2026). Changing it re-files the Shopify
     cart in that market and resets the currency to match. Laptops only
     (hidden below lg); phones and tablets have it in the menu (v236). */
  const { country: shipTo, setCountry } = useShippingCountry();
  const currency = usePreferences((s) => s.currency);
  const setCurrency = usePreferences((s) => s.setCurrency);
  const language = usePreferences((s) => s.language);
  const setLanguage = usePreferences((s) => s.setLanguage);

  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          aria-label="Region and language"
          className={`transition-opacity hover:opacity-60 ${light ? "text-white" : "text-[#0a0a0a]"}`}
        >
          <Globe className="h-[18px] w-[18px]" strokeWidth={1.5} />
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        sideOffset={14}
        className="w-72 overflow-hidden rounded-card border-[#EBEBEB] bg-white p-0 shadow-lg"
      >
        <div className="max-h-[70vh] overflow-y-auto p-4" data-no-translate>
          <p className="mb-2 text-[10px] uppercase tracking-[0.18em] text-[#888888]">Ship to</p>
          <select
            value={shipTo.code}
            onChange={(e) => {
              const c = COUNTRIES.find((x) => x.code === e.target.value);
              if (c) setCountry(c);
            }}
            aria-label="Ship to"
            className="mb-5 h-9 w-full rounded-control border border-[#EBEBEB] bg-white px-2 text-[12px] text-[#0a0a0a] focus:border-[#0a0a0a] focus:outline-none"
          >
            <UnlistedCountryOption code={shipTo.code} name={shipTo.name} />
            {COUNTRIES.map((c) => (
              <option key={c.code} value={c.code}>{c.name}</option>
            ))}
          </select>
          <p className="mb-2 text-[10px] uppercase tracking-[0.18em] text-[#888888]">Currency</p>
          <div className="grid grid-cols-3 gap-1">
            {CURRENCIES.map((c) => {
              const active = c.code === currency;
              return (
                <button
                  key={c.code}
                  onClick={() => setCurrency(c.code)}
                  className={`flex h-9 items-center justify-center gap-1 rounded-control border text-[11px] tracking-[0.08em] transition ${
                    active
                      ? "border-[#0a0a0a] bg-[#0a0a0a] text-white"
                      : "border-[#EBEBEB] text-[#0a0a0a] hover:border-[#0a0a0a]"
                  }`}
                >
                  {c.code}
                </button>
              );
            })}
          </div>
          <p className="mb-2 mt-5 text-[10px] uppercase tracking-[0.18em] text-[#888888]">Language</p>
          <div className="grid grid-cols-2 gap-1">
            {LANGUAGES.map((l) => {
              const active = l.code === language;
              return (
                <button
                  key={l.code}
                  onClick={() => setLanguage(l.code as LanguageCode)}
                  className={`flex h-9 items-center justify-between rounded-control border px-3 text-[11px] tracking-[0.06em] transition ${
                    active
                      ? "border-[#0a0a0a] bg-[#0a0a0a] text-white"
                      : "border-[#EBEBEB] text-[#0a0a0a] hover:border-[#0a0a0a]"
                  }`}
                >
                  {l.label}
                  {active && <Check className="h-3 w-3" />}
                </button>
              );
            })}
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}

/* ------------------------------------------------------------------ */
/* Header                                                              */
/* ------------------------------------------------------------------ */


/* Rotating announcement bar — SKIMS-style: one message at a time,
   fading out/in on a 5-second cycle, country-aware. */
function AnnouncementBar() {
  const { country } = useShippingCountry();
  const displayCurrency = usePreferences((s) => s.currency);
  // No duties line (v186): nothing in Shopify includes or collects duties or
  // taxes, so "Duties And Taxes Are Included" wasn't true. Owner: remove it.
  // v224: free delivery on 2+ items where it applies (lib/freeDelivery).
  // v235 (owner's brief, 13 Nov 2026): no delivery time up here - the
  // "arrives" dates sit under Add to Bag and in the bag (lib/deliveryEstimate).
  // v231: Black Friday leads while it runs (lib/blackFriday), by the clock.
  const blackFriday = useBlackFriday();
  // v238: then December's second bodysuit half price (lib/decemberOffer).
  const december = useDecemberOffer();
  const messages = [
    ...(blackFriday ? BF_BAR_MESSAGES : []),
    ...(december ? [DEC_BAR_MESSAGE] : []),
    ...(inFreeDeliveryCountry(country.code)
      ? ["Free delivery on 2+ items (excl. underwear)"]
      : [`Free Shipping On Orders Over ${freeShippingThresholdFmt(displayCurrency)}`]),
  ];
  const [idx, setIdx] = useState(0);
  const [shown, setShown] = useState(true);

  useEffect(() => {
    // One message: it just stays (no fade out and back in every 5 s).
    if (messages.length < 2) {
      setShown(true);
      return;
    }
    const cycle = setInterval(() => {
      setShown(false); // fade out…
      setTimeout(() => {
        setIdx((i) => (i + 1) % messages.length);
        setShown(true); // …fade the next one in
      }, 500);
    }, 5000);
    return () => clearInterval(cycle);
  }, [messages.length]);

  return (
    <div className="flex h-8 items-center justify-center border-b border-[#EBEBEB] bg-white px-4">
      {/* v271: one line wherever it fits, as every message of ours does. A page the
          browser translates can have a longer one: it takes two lines. Kept on one,
          it made the page wider than a phone, and Checkout in the bag was off the
          screen. */}
      <p
        className={`max-w-[calc(100vw-8px)] shrink-0 text-balance text-center text-[10px] uppercase tracking-[0.16em] text-[#0a0a0a] transition-opacity duration-500 ease-out ${
          shown ? "opacity-100" : "opacity-0"
        }`}
      >
        {messages[idx % messages.length]}
      </p>
    </div>
  );
}

export function Header({ transparent = false }: { transparent?: boolean }) {
  const [open, setOpen] = useState(false); // drawer mounted
  const [menuVisible, setMenuVisible] = useState(false); // drives the slide
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (!open) return;
    const id = requestAnimationFrame(() => setMenuVisible(true));
    document.body.style.overflow = "hidden";
    return () => {
      cancelAnimationFrame(id);
      document.body.style.overflow = "";
    };
  }, [open]);

  const closeMenu = () => {
    setMenuVisible(false); // slide out…
    window.setTimeout(() => {
      setOpen(false);
    }, 300);
  };

  useEffect(() => {
    if (!open) return;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  const overlay = transparent && !scrolled;
  const light = overlay;

  return (
    <>
      <header
        className={
          transparent
            ? `fixed left-0 right-0 top-0 z-40 transition-colors duration-300 ${
                overlay ? "bg-transparent" : "bg-white shadow-[0_1px_0_#EBEBEB]"
              }`
            : "sticky top-0 z-40 bg-white shadow-[0_1px_0_#EBEBEB] transition-colors duration-300"
        }
        style={{ ["--header-h" as string]: "88px" }}
      >
        <AnnouncementBar />
        <div className="relative flex h-14 items-center px-5 md:px-10">
          {/* Mobile: hamburger left */}
          <button
            className={`min-[1440px]:hidden -ml-1 p-1.5 ${light ? "text-white" : "text-[#0a0a0a]"}`}
            onClick={() => setOpen(true)}
            aria-label="Open menu"
          >
            <Menu className="h-5 w-5" strokeWidth={1.5} />
          </button>

          {/* Desktop: left nav. v196: from 1440px only - the seven links need
              about 600px, and below that they ran under the centred logo
              (New In couldn't be clicked at 1152-1366px), so laptops get the
              menu button, like tablets. v246: the three links, no panels. */}
          <nav className="hidden min-[1440px]:block">
            <ul
              className={`flex items-center gap-6 xl:gap-7 text-[11px] uppercase tracking-[0.14em] ${
                light ? "text-white" : "text-[#0a0a0a]"
              }`}
            >
              {SHOP_LINKS.map((item) => (
                <li key={item.label}>
                  <ShopLinkTo link={item} className="inline-block py-4 transition-opacity hover:opacity-60" />
                </li>
              ))}
            </ul>
          </nav>

          {/* Logo — always centred */}
          <Link
            to="/"
            onClick={(e) => {
              if (window.scrollY > 0 && window.location.pathname === "/") {
                e.preventDefault();
                window.scrollTo({ top: 0, behavior: "smooth" });
              }
            }}
            className={`absolute left-1/2 -translate-x-1/2 flex items-center ${
              light ? "text-white" : "text-[#0a0a0a]"
            }`}
            aria-label="Auvella"
          >
            {/* v242 (ads chat, 30 Nov 2026): under 410px the 140px wordmark ran
                into the search icon (6px over at 375px). There it's about
                120px (narrower on the smallest phones, never closer than 8px)
                and the icons sit 12px apart instead of 16. */}
            <img
              src={auvellaWordmark.url}
              alt="Auvella"
              className={`h-auto w-[min(120px,calc(100vw_-_248px))] min-[410px]:h-[34px] min-[410px]:w-auto ${light ? "" : "invert"}`}
            />
          </Link>


          {/* Right cluster */}
          <div
            className={`ml-auto flex items-center gap-3 min-[410px]:gap-4 md:gap-5 ${
              light ? "text-white" : "text-[#0a0a0a]"
            }`}
          >
            <div className="hidden lg:block">
              <GlobePicker light={light} />
            </div>
            <SearchDrawer light={light} />
            <FavouritesButton />
            <Link to="/account" aria-label="Account" className="hidden sm:block transition-opacity hover:opacity-60">
              <User className="h-[18px] w-[18px]" strokeWidth={1.5} />
            </Link>
            <CartDrawer />
          </div>
        </div>
      </header>

      {/* Mobile menu — slides in from the left over a dimmed backdrop */}
      {open && (
        <div className="fixed inset-0 z-[60] min-[1440px]:hidden">
          {/* Backdrop */}
          <button
            aria-label="Close menu"
            onClick={closeMenu}
            className={`absolute inset-0 bg-black/40 transition-opacity duration-300 ease-out ${
              menuVisible ? "opacity-100" : "opacity-0"
            }`}
          />

          {/* Drawer */}
          <div
            className={`absolute inset-y-0 left-0 flex w-[86%] max-w-[400px] flex-col bg-white text-[#0a0a0a] shadow-[24px_0_48px_-32px_rgba(0,0,0,0.25)] transition-transform duration-300 ease-out ${
              menuVisible ? "translate-x-0" : "-translate-x-full"
            }`}
          >
            <div className="flex h-14 shrink-0 items-center justify-between border-b border-[#EBEBEB] px-5">
              <span className="font-serif text-[17px] font-semibold uppercase tracking-[0.3em]">
                Auvella
              </span>
              <button onClick={closeMenu} aria-label="Close menu" className="-mr-2 p-2">
                <X className="h-5 w-5" strokeWidth={1.5} />
              </button>
            </div>

            <nav className="flex-1 overflow-y-auto px-5 pb-12">
              {/* v246: the three links (lib/focusStore), no sub-menus. */}
              <ul>
                {SHOP_LINKS.map((item, i) => (
                  <li
                    key={item.label}
                    style={{ transitionDelay: menuVisible ? `${80 + i * 40}ms` : "0ms" }}
                    className={`border-b border-[#EBEBEB] transition-all duration-300 ease-out ${
                      menuVisible ? "translate-x-0 opacity-100" : "-translate-x-3 opacity-0"
                    }`}
                  >
                    <div className="flex items-center">
                      <span className="w-8 shrink-0 text-[10px] tabular-nums tracking-[0.14em] text-[#B5B5B5]">
                        {String(i + 1).padStart(2, "0")}
                      </span>
                      <ShopLinkTo
                        link={item}
                        onClick={closeMenu}
                        className="flex-1 py-[17px] font-serif text-[21px] font-semibold uppercase leading-tight tracking-[0.08em]"
                      />
                    </div>
                  </li>
                ))}
              </ul>

              <MobileRegionRows />
            </nav>
          </div>
        </div>
      )}
    </>
  );
}

function MobileRegionRows() {
  /* v236: Ship to in the menu. The globe menu is laptops only, and since v235
     removed the first-visit popup a phone had no way to correct a wrongly
     detected country (wrong prices, delivery dates and free-delivery offer). */
  const { country: shipTo, setCountry } = useShippingCountry();
  const currency = usePreferences((s) => s.currency);
  const setCurrency = usePreferences((s) => s.setCurrency);
  const language = usePreferences((s) => s.language);
  const setLanguage = usePreferences((s) => s.setLanguage);
  const active = CURRENCIES.find((c) => c.code === currency) ?? CURRENCIES[0];

  // Client-only login check to avoid hydration mismatch.
  const [loggedIn, setLoggedIn] = useState(false);
  useEffect(() => {
    setLoggedIn(isLoggedIn());
  }, []);

  return (
    <div className="mt-8 border-t border-[#EBEBEB] pt-6" data-no-translate>
      {/* Ship to — same single row as Currency, native picker underneath */}
      <label className="relative flex h-10 w-fit cursor-pointer items-center gap-2 text-[13px] text-[#0a0a0a]">
        <span className="text-[#888888]">Ship to:</span>
        <span aria-hidden="true">{flagOf(shipTo.code)}</span>
        <span className="tracking-[0.04em]">{shipTo.name}</span>
        <ChevronDown className="h-3.5 w-3.5 text-[#0a0a0a]" strokeWidth={1.5} />
        <select
          aria-label="Ship to"
          value={shipTo.code}
          onChange={(e) => {
            const c = COUNTRIES.find((x) => x.code === e.target.value);
            if (c) setCountry(c);
          }}
          className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
        >
          <UnlistedCountryOption code={shipTo.code} name={shipTo.name} />
          {COUNTRIES.map((c) => (
            <option key={c.code} value={c.code}>
              {flagOf(c.code)} {c.name}
            </option>
          ))}
        </select>
      </label>

      {/* Currency — SKIMS-style single row, native picker underneath */}
      <label className="relative flex h-10 w-fit cursor-pointer items-center gap-2 text-[13px] text-[#0a0a0a]">
        <span className="text-[#888888]">Currency:</span>
        <span aria-hidden="true">{active.flag}</span>
        <span className="tracking-[0.04em]">{active.code}</span>
        <ChevronDown className="h-3.5 w-3.5 text-[#0a0a0a]" strokeWidth={1.5} />
        <select
          aria-label="Currency"
          value={currency}
          onChange={(e) => setCurrency(e.target.value)}
          className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
        >
          {CURRENCIES.map((c) => (
            <option key={c.code} value={c.code}>
              {c.flag} {c.code} — {c.country}
            </option>
          ))}
        </select>
      </label>

      {/* Login / My Account */}
      <Link
        to="/account"
        className="mt-2 flex h-10 w-fit items-center text-[13px] tracking-[0.04em] text-[#0a0a0a] transition-opacity hover:opacity-60"
      >
        {loggedIn ? "My Account" : "Login"}
      </Link>

      <p className="mt-5 text-[10px] uppercase tracking-[0.18em] text-[#888888]">Language</p>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {LANGUAGES.slice(0, 6).map((l) => (
          <button
            key={l.code}
            onClick={() => setLanguage(l.code as LanguageCode)}
            className={`h-8 rounded-control border px-2.5 text-[11px] tracking-[0.06em] ${
              l.code === language
                ? "border-[#0a0a0a] bg-[#0a0a0a] text-white"
                : "border-[#EBEBEB] text-[#0a0a0a]"
            }`}
          >
            {l.short}
          </button>
        ))}
      </div>

      {/* Socials — placeholders, URLs to be wired later */}
      <div className="mt-8 flex items-center justify-center gap-8 border-t border-[#EBEBEB] pt-6 pb-2">
        <SocialIcon label="Instagram">
          <rect x="2" y="2" width="20" height="20" rx="5" fill="none" stroke="currentColor" strokeWidth="1.8" />
          <circle cx="12" cy="12" r="4.2" fill="none" stroke="currentColor" strokeWidth="1.8" />
          <circle cx="17.2" cy="6.8" r="1.2" fill="currentColor" />
        </SocialIcon>
        <SocialIcon label="Facebook">
          <path
            fill="currentColor"
            d="M13.5 21v-7h2.4l.4-2.9h-2.8V9.2c0-.84.23-1.41 1.44-1.41h1.54V5.19c-.27-.04-1.18-.12-2.25-.12-2.22 0-3.74 1.36-3.74 3.85v2.19H8v2.9h2.47V21h3.03z"
          />
        </SocialIcon>
        <SocialIcon label="YouTube">
          <path
            fill="currentColor"
            d="M21.6 7.2a2.5 2.5 0 0 0-1.76-1.77C18.28 5 12 5 12 5s-6.28 0-7.84.43A2.5 2.5 0 0 0 2.4 7.2 26 26 0 0 0 2 12a26 26 0 0 0 .4 4.8 2.5 2.5 0 0 0 1.76 1.77C5.72 19 12 19 12 19s6.28 0 7.84-.43a2.5 2.5 0 0 0 1.76-1.77A26 26 0 0 0 22 12a26 26 0 0 0-.4-4.8zM10 15.2V8.8L15.5 12 10 15.2z"
          />
        </SocialIcon>
        <SocialIcon label="X">
          <path
            fill="currentColor"
            d="M17.2 3h3.06l-6.68 7.64L21.44 21h-6.15l-4.82-6.3L4.96 21H1.9l7.15-8.17L1.56 3h6.31l4.35 5.75L17.2 3zm-1.07 16.2h1.7L6.95 4.73H5.13L16.13 19.2z"
          />
        </SocialIcon>
        <SocialIcon label="TikTok">
          <path
            fill="currentColor"
            d="M16.6 3c.3 1.62 1.36 2.98 2.83 3.66.63.3 1.32.47 2.07.49v3.02a7.4 7.4 0 0 1-3.9-1.2v5.55A5.98 5.98 0 0 1 11.62 20 5.98 5.98 0 0 1 5.5 14.02c0-3.3 2.68-5.98 5.98-5.98.28 0 .56.02.83.06v3.1a2.9 2.9 0 0 0-.83-.12 2.94 2.94 0 1 0 2.94 2.94V3h2.18z"
          />
        </SocialIcon>
      </div>
    </div>
  );
}

/* Dead-link social icon — no navigation until real URLs are provided. */
function SocialIcon({ label, children }: { label: string; children: React.ReactNode }) {
  const href = SOCIAL_LINKS[label];
  if (!href) return null; // no account for this network yet
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`Auvella on ${label}`}
      className="text-[#0a0a0a] transition-opacity hover:opacity-60"
    >
      <svg viewBox="0 0 24 24" className="h-5 w-5" xmlns="http://www.w3.org/2000/svg">
        {children}
      </svg>
    </a>
  );
}
