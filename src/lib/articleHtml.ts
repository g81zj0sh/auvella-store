import { shopifyImg, shopifySrcSet } from "@/lib/shopify";
import { legacyRedirect } from "@/lib/legacyRedirects";
import { buildTree, isElem, type TElem, type Token } from "@/lib/htmlTree";

/*
 * v255 (blog brief, 11 Dec 2026): an article's Shopify HTML -> the article
 * page's body (routes/blog.$handle).
 *
 * Plain string work, no DOM, so the server and the browser turn the same
 * article into exactly the same markup. Two steps:
 *  1. The HTML is read the way a browser reads it - the HTML standard's
 *     tokenizer (quotes, comments, a tag cut off at the end) and tree
 *     construction (lib/htmlTree: bold or a link that runs on across blocks,
 *     what a table can't hold moved in front of it).
 *  2. That tree is written out in a small set of elements, each piece of
 *     text with the bold, italics, strike-through, raised/lowered text and
 *     link it shows in a browser (from its tags and their style
 *     attributes), and its lines: a div or the like inside a list item, a
 *     cell or a heading is a line break, a pre's line breaks stay. The
 *     result is one a browser reads back unchanged - no block in a
 *     paragraph, no link in a link - so nothing in an article can open or
 *     close the page's own elements.
 *
 * What stays:
 *  - p, h2-h4 (h1 becomes h2 - the page's H1 is the title; h5/h6 become
 *    h4), ul/ol/li (with a list's start number and a, A, i, I numbering; an
 *    item whose marker is hidden keeps it hidden), blockquote,
 *    figure/figcaption, simple tables (wrapped so a wide one scrolls sideways
 *    on a phone), hr, br, strong/em, s, sub/sup.
 *  - an in-page link (a contents list's "#..."), with an id on the block it
 *    goes to ("article-..."); with nothing to go to, its text stays unlinked.
 *  - a[href]: http(s), mailto:, tel:, # and paths. Links to this site (either
 *    host) lose the host, and an old theme URL is written as where it now
 *    lives (lib/legacyRedirects: its permanent moves, and Shopify-only pages
 *    on Shopify's host); links to other sites open in a new tab. Anything
 *    else (javascript:, data:...) keeps its text and loses the link.
 *  - img: https only (the shop's own /cdn/shop/ files read from Shopify's
 *    CDN), with its alt text and size; Shopify CDN images get a srcset at the
 *    column's widths. Lazy, except the first one when the article has no
 *    featured image (it's then the first image on the page).
 *  - text as written (a browser reads its &...; references as it would in
 *    Shopify's own pages); < and > in it are escaped.
 * What goes:
 *  - script, style, iframe, svg and the like, with what's in them; comments;
 *    anything hidden (the hidden attribute, display:none).
 *  - every other attribute (class, style, on*...). Ids and names too (but
 *    for the "article-..." ones above): they would shadow the page
 *    scripts' globals (window.fbq, window.klaviyo).
 *  - every other tag, keeping its text (span, font, u...); div, section and
 *    the like end a paragraph.
 *  - whatever is left showing nothing: an empty paragraph, item or list.
 *
 * Product cards: a top-level paragraph of nothing but {{product:<handle>}}
 * (one or more) becomes product slots; {{product:...}} text anywhere else is
 * removed - never shown raw.
 */

const SITE = "https://auvellawear.com";

export type BodySegment = { kind: "html"; html: string } | { kind: "products"; handles: string[] };

export interface ArticleBody {
  /** The body in order: runs of HTML, and runs of product slots between them. */
  segments: BodySegment[];
  /** Every product handle the body asks for, once each, in order. */
  handles: string[];
  /** The body as one line of plain text (the meta description's last resort). */
  text: string;
}

/** The width the article column paints at: 335px on a 375px phone
    (container-px), 592px from 768px, 544px from 1280px (max-w-2xl less its
    padding). */
export const COLUMN_SIZES = "(min-width: 1280px) 544px, (min-width: 768px) 592px, calc(100vw - 40px)";

/** At most this many different products per article (one Storefront request
    per 8, all at once). */
export const MAX_ARTICLE_PRODUCTS = 24;

/** How deep elements may nest (a browser stops at 512; this keeps every
    pass short on any input). */
const MAX_DEPTH = 100;
/** Deeper than this in the tree (formatting moved around by the tree
    construction can add a few levels), what's inside isn't read. */
const MAX_TREE_DEPTH = 400;
/** {{product:...}} taken out again while taking one out leaves another -
    past this many rounds, the braces themselves go. */
const MAX_PASSES = 16;
/** Links and bold, italics... written for one article, in characters as
    written (a real article's are a few tens of thousands): formatting left
    open around many blocks is written again in each, and past this what
    follows isn't linked or formatted. */
const MAX_MARKUP_CHARS = 1_000_000;
/** An article's HTML is read up to this many characters, and this many tags
    and pieces of text (a real article's: under 100,000 and a few thousand);
    the rest is left out. */
const MAX_BODY_CHARS = 1_000_000;
const MAX_TOKENS = 60_000;
/** Longer link and image addresses aren't used (real ones are a few hundred
    characters at most): the text isn't linked, the image is left out. */
const MAX_URL = 4096;
/** Images shown in one article, and their markup in characters (a real
    one has a few dozen, in tens of thousands); later ones are left out. */
const MAX_IMAGES = 300;
const MAX_IMAGE_CHARS = 2_000_000;
/** Characters read taking {{product:...}} out, for one article. */
const MAX_TOKEN_READING = 8_000_000;

function own<T>(map: Record<string, T>, key: string): T | undefined {
  return Object.prototype.hasOwnProperty.call(map, key) ? map[key] : undefined;
}

/* ------------------------------------------------------------------ */
/* Character references                                                */
/* ------------------------------------------------------------------ */

/** The names a browser also reads without their ";": U+00A0-U+00FF in order,
    then the rest. */
const LATIN1 =
  "nbsp iexcl cent pound curren yen brvbar sect uml copy ordf laquo not shy reg macr " +
  "deg plusmn sup2 sup3 acute micro para middot cedil sup1 ordm raquo frac14 frac12 frac34 iquest " +
  "Agrave Aacute Acirc Atilde Auml Aring AElig Ccedil Egrave Eacute Ecirc Euml Igrave Iacute Icirc Iuml " +
  "ETH Ntilde Ograve Oacute Ocirc Otilde Ouml times Oslash Ugrave Uacute Ucirc Uuml Yacute THORN szlig " +
  "agrave aacute acirc atilde auml aring aelig ccedil egrave eacute ecirc euml igrave iacute icirc iuml " +
  "eth ntilde ograve oacute ocirc otilde ouml divide oslash ugrave uacute ucirc uuml yacute thorn yuml";
const LEGACY: Record<string, string> = {
  amp: "&", AMP: "&", lt: "<", LT: "<", gt: ">", GT: ">", quot: '"', QUOT: '"', COPY: "\u00a9", REG: "\u00ae",
};
LATIN1.split(" ").forEach((name, k) => {
  LEGACY[name] = String.fromCharCode(0xa0 + k);
});

/** Names read with their ";": the above and the ones Shopify's editor and
    pasted text use. Any other "&name;" is left as written (a browser reads
    it on the page). */
const NAMED: Record<string, string> = {
  ...LEGACY,
  apos: "'", hellip: "\u2026", mdash: "\u2014", ndash: "\u2013", lsquo: "\u2018", rsquo: "\u2019",
  sbquo: "\u201a", ldquo: "\u201c", rdquo: "\u201d", bdquo: "\u201e", lsaquo: "\u2039", rsaquo: "\u203a",
  bull: "\u2022", trade: "\u2122", euro: "\u20ac", dagger: "\u2020", Dagger: "\u2021", permil: "\u2030",
  prime: "\u2032", Prime: "\u2033", minus: "\u2212", larr: "\u2190", uarr: "\u2191", rarr: "\u2192",
  darr: "\u2193", harr: "\u2194", hearts: "\u2665", starf: "\u2605", star: "\u2606", check: "\u2713",
  OElig: "\u0152", oelig: "\u0153", Scaron: "\u0160", scaron: "\u0161", Yuml: "\u0178", fnof: "\u0192",
  circ: "\u02c6", tilde: "\u02dc", ensp: "\u2002", emsp: "\u2003", thinsp: "\u2009", zwnj: "\u200c",
  zwj: "\u200d", lrm: "\u200e", rlm: "\u200f", NoBreak: "\u2060", ZeroWidthSpace: "\u200b",
  NonBreakingSpace: "\u00a0", Tab: "\t", NewLine: "\n", lcub: "{", rcub: "}", lbrace: "{", rbrace: "}",
  colon: ":", lpar: "(", rpar: ")", num: "#", excl: "!", quest: "?", ast: "*", sol: "/", bsol: "\\",
};

/** More names a browser reads: HTML 4's symbols and Greek letters, and the
    punctuation and spaces editors write. "name hex" pairs. */
const MORE_NAMES =
  "Alpha 391 Beta 392 Gamma 393 Delta 394 Epsilon 395 Zeta 396 Eta 397 Theta 398 Iota 399 Kappa 39a Lambda 39b " +
  "Mu 39c Nu 39d Xi 39e Omicron 39f Pi 3a0 Rho 3a1 Sigma 3a3 Tau 3a4 Upsilon 3a5 Phi 3a6 Chi 3a7 Psi 3a8 Omega 3a9 " +
  "alpha 3b1 beta 3b2 gamma 3b3 delta 3b4 epsilon 3b5 zeta 3b6 eta 3b7 theta 3b8 iota 3b9 kappa 3ba lambda 3bb " +
  "mu 3bc nu 3bd xi 3be omicron 3bf pi 3c0 rho 3c1 sigmaf 3c2 sigma 3c3 tau 3c4 upsilon 3c5 phi 3c6 chi 3c7 psi 3c8 " +
  "omega 3c9 thetasym 3d1 upsih 3d2 piv 3d6 oline 203e frasl 2044 weierp 2118 image 2111 real 211c alefsym 2135 " +
  "crarr 21b5 lArr 21d0 uArr 21d1 rArr 21d2 dArr 21d3 hArr 21d4 forall 2200 part 2202 exist 2203 empty 2205 " +
  "nabla 2207 isin 2208 notin 2209 ni 220b prod 220f sum 2211 lowast 2217 radic 221a prop 221d infin 221e " +
  "ang 2220 and 2227 or 2228 cap 2229 cup 222a int 222b there4 2234 sim 223c cong 2245 asymp 2248 approx 2248 " +
  "ne 2260 equiv 2261 le 2264 ge 2265 sub 2282 sup 2283 nsub 2284 sube 2286 supe 2287 oplus 2295 otimes 2297 " +
  "perp 22a5 sdot 22c5 lceil 2308 rceil 2309 lfloor 230a rfloor 230b lang 27e8 rang 27e9 loz 25ca spades 2660 " +
  "clubs 2663 diams 2666 dollar 24 percnt 25 plus 2b comma 2c period 2e semi 3b equals 3d commat 40 lsqb 5b " +
  "lbrack 5b rsqb 5d rbrack 5d Hat 5e lowbar 5f grave 60 verbar 7c vert 7c VerticalLine 7c midast 2a pm b1 " +
  "half bd centerdot b7 angst c5 ohm 3a9 hairsp 200a numsp 2007 puncsp 2008 emsp13 2004 emsp14 2005 " +
  "MediumSpace 205f hyphen 2010 dash 2010 horbar 2015 nldr 2025 mldr 2026 bullet 2022 lsquor 201a rsquor 2019 " +
  "ldquor 201e rdquor 201d OpenCurlyQuote 2018 CloseCurlyQuote 2019 OpenCurlyDoubleQuote 201c " +
  "CloseCurlyDoubleQuote 201d frac13 2153 frac23 2154 frac15 2155 frac25 2156 frac35 2157 frac45 2158 " +
  "frac16 2159 frac56 215a frac18 215b frac38 215c frac58 215d frac78 215e TRADE 2122 copysr 2117 caret 2041 " +
  "cross 2717 checkmark 2713 bigstar 2605 phone 260e female 2640 male 2642 sung 266a flat 266d natural 266e " +
  "sharp 266f heartsuit 2665 spadesuit 2660 clubsuit 2663 diamondsuit 2666 leftarrow 2190 uparrow 2191 " +
  "rightarrow 2192 downarrow 2193 LeftArrow 2190 RightArrow 2192";
{
  const p = MORE_NAMES.split(" ");
  for (let k = 0; k < p.length; k += 2) NAMED[p[k]] = String.fromCodePoint(parseInt(p[k + 1], 16));
}

/** &#128;-&#159; as a browser reads them (Windows-1252: &#150; is "–"). */
const C1 = [
  0x20ac, 0x81, 0x201a, 0x192, 0x201e, 0x2026, 0x2020, 0x2021, 0x2c6, 0x2030, 0x160, 0x2039, 0x152, 0x8d, 0x17d, 0x8f,
  0x90, 0x2018, 0x2019, 0x201c, 0x201d, 0x2022, 0x2013, 0x2014, 0x2dc, 0x2122, 0x161, 0x203a, 0x153, 0x9d, 0x17e, 0x178,
];

function fromCode(n: number): string {
  if (n === 0 || n > 0x10ffff || (n >= 0xd800 && n <= 0xdfff)) return "\ufffd";
  return String.fromCodePoint(n >= 0x80 && n <= 0x9f ? C1[n - 0x80] : n);
}

const DIGIT = /[0-9]/;
const HEX = /[0-9a-fA-F]/;
const ALNUM = /[A-Za-z0-9]/;

/** The reference at s[i] (an "&") as a browser reads it - its text and where
    it ends - or null when that "&" is just an "&". */
function refAt(s: string, i: number, attribute: boolean): { text: string; end: number } | null {
  let j = i + 1;
  if (s[j] === "#") {
    j++;
    const hex = s[j] === "x" || s[j] === "X";
    if (hex) j++;
    const digits = j;
    while (j < s.length && (hex ? HEX : DIGIT).test(s[j])) j++;
    if (j === digits) return null;
    const code = parseInt(s.slice(digits, j), hex ? 16 : 10);
    return { text: fromCode(code), end: s[j] === ";" ? j + 1 : j };
  }
  const start = j;
  while (j < s.length && ALNUM.test(s[j])) j++;
  if (j === start) return null;
  const name = s.slice(start, j);
  if (s[j] === ";") {
    const text = own(NAMED, name);
    if (text !== undefined) return { text, end: j + 1 };
  }
  // Otherwise the longest old name it starts with ("&notit;" is "&not;it;") -
  // in an attribute, not when a letter, a digit or "=" follows it.
  for (let k = Math.min(name.length, 6); k >= 2; k--) {
    const text = own(LEGACY, name.slice(0, k));
    if (text === undefined) continue;
    if (attribute && (k < name.length || s[j] === "=")) return null;
    return { text, end: start + k };
  }
  return null;
}

/** Character references read as a browser does (text, or an attribute's
    value). */
function decodeRefs(s: string, attribute = false): string {
  let out = "";
  let i = 0;
  for (;;) {
    const amp = s.indexOf("&", i);
    if (amp < 0) return out + s.slice(i);
    out += s.slice(i, amp);
    const ref = refAt(s, amp, attribute);
    if (ref) {
      out += ref.text;
      i = ref.end;
    } else {
      out += "&";
      i = amp + 1;
    }
  }
}

export function decodeEntities(s: string): string {
  return decodeRefs(s, false);
}

/** A reference cut off by the end of a piece of text means what it meant
    with a tag after it, whatever follows it on the page ("&nbsp" + "x" must
    not become "&nbspx"): finished with its ";", or an "&amp;". */
const TRAILING_REF = /&(?:#(?:[xX][0-9a-fA-F]*|[0-9]*)|[A-Za-z0-9]*)$/;

function sealText(raw: string): string {
  const m = TRAILING_REF.exec(raw);
  if (!m) return raw;
  const head = raw.slice(0, m.index);
  const ref = m[0];
  if (ref[1] === "#") return /[0-9a-fA-F]$/.test(ref) && !/^&#[xX]$/.test(ref) ? `${head}${ref};` : `${head}&amp;${ref.slice(1)}`;
  const name = ref.slice(1);
  for (let k = Math.min(name.length, 6); k >= 2; k--) {
    if (own(LEGACY, name.slice(0, k)) !== undefined) return `${head}&${name.slice(0, k)};${name.slice(k)}`;
  }
  return `${head}&amp;${name}`;
}

/** Text from the article, ready for the page: as written, with < > and a
    lone & escaped. */
function textOut(raw: string): string {
  return sealText(raw)
    .replace(/&(?![A-Za-z0-9#])/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function attr(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

/** Zero-width spaces and joiners, direction marks, the word joiner, the BOM,
    the soft hyphen: never text. */
const ZERO_WIDTH = /[\u00ad\u200b-\u200f\u2060\ufeff]/g;
const ZERO_WIDTH_CHAR = /[\u00ad\u200b-\u200f\u2060\ufeff]/;
/** Runs of whitespace, no-break spaces included. */
const SPACES = /[\s\u00a0]+/g;
/** Whitespace, no-break and zero-width spaces: none of them is text here. */
const INVISIBLE = /[\s\u00a0\u00ad\u180e\u200b-\u200f\u2060-\u2064\ufeff]+/g;

const showsText = (raw: string) => decodeRefs(raw).replace(INVISIBLE, "") !== "";

/* ------------------------------------------------------------------ */
/* Plain text                                                          */
/* ------------------------------------------------------------------ */

/** {{product:...}} in plain text, whole or broken off. */
const TOKEN_TEXT = /\{\{\s*product\s*:(?:[^{}]{0,200}?\}\}|\s*[^{}\s]*\}?)/gi;
/** Text of nothing but {{product:...}}s. */
const ONLY_TOKENS = /^\s*(?:\{\{\s*product\s*:[^{}]{0,200}\}\}\s*)+$/i;
const EACH_TOKEN = /\{\{\s*product\s*:([^{}]{0,200})\}\}/gi;
/** A brace, as written or as a reference. */
const BRACES = /[{}]|&(?:lcub|rcub|lbrace|rbrace);|&#0*12[35](?![0-9]);?|&#[xX]0*7[bBdD](?![0-9a-fA-F]);?/g;

export function stripProductTokens(s: string): string {
  // Again while taking one out leaves another ("{{{{product:a}}product:").
  for (let pass = 0, prev = ""; prev !== s; pass++) {
    if (pass >= MAX_PASSES) return s.replace(/[{}]/g, "");
    prev = s;
    s = s.replace(TOKEN_TEXT, "");
  }
  return s;
}

/** HTML (the cleaned body) -> one line of plain text: words in different
    blocks, cells or lines stay apart. */
export function plainText(html: string): string {
  return decodeEntities(html.replace(/<\/?(?:a|strong|em|s|sub|sup|wbr)\b[^>]*>/gi, "").replace(/<[^>]*>/g, " "))
    .replace(SPACES, " ")
    .trim();
}

/** Plain text from Shopify (an excerpt, an SEO field): entities decoded,
    one line, no {{product:...}}. */
export function cleanText(s: string | null | undefined): string {
  return stripProductTokens(decodeEntities(s ?? ""))
    .replace(SPACES, " ")
    .trim();
}

/** Cut on a word boundary, the ellipsis counted in `max` (as the product
    pages' meta descriptions). */
export function clipAtWord(text: string, max: number): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  const space = cut.lastIndexOf(" ");
  return `${(space > max / 2 ? cut.slice(0, space) : cut.slice(0, max - 1)).replace(/[\s.,;:\u2014\u2013-]+$/, "")}\u2026`;
}

/* ------------------------------------------------------------------ */
/* Links and images                                                    */
/* ------------------------------------------------------------------ */

/** A link's target, or null when it isn't safe to keep. */
function linkHref(raw: string): { href: string; external: boolean } | null {
  const link = linkHrefOf(raw);
  return link && link.href.length <= MAX_URL ? link : null;
}

function linkHrefOf(raw: string): { href: string; external: boolean } | null {
  const v = raw.replace(/[\u0000-\u001f\u007f]/g, "").trim();
  if (!v || v.length > MAX_URL) return null;
  if (v.startsWith("#")) return { href: v, external: false };
  if (/^(?:mailto|tel):/i.test(v)) return { href: v, external: false };
  let url: URL;
  try {
    // A bare path ("products/x") is read from the site's root.
    url = new URL(v, `${SITE}/`);
  } catch {
    return null;
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") return null;
  const host = url.hostname.toLowerCase();
  if (host === "auvellawear.com" || host === "www.auvellawear.com") {
    // An old theme URL goes straight to where it lives now, and a page only
    // Shopify serves (a discount link, a cart permalink) to Shopify's host.
    const moved = legacyRedirect(url);
    if (moved && (moved.status === 301 || moved.location.startsWith("https://"))) {
      return { href: `${moved.location}${url.hash}`, external: false };
    }
    // Everything else is this site's (one leading slash: "//x" is another host).
    return { href: `${url.pathname.replace(/^\/+/, "/")}${url.search}${url.hash}`, external: false };
  }
  return { href: url.toString(), external: true };
}

/** Where the shop's own files (/cdn/shop/... on its hosts) live on Shopify's CDN. */
const SHOP_FILES = "https://cdn.shopify.com/s/files/1/0988/0738/2311/";
const SHOP_HOSTS = new Set(["auvellawear.com", "www.auvellawear.com", "bys-store-2961694-648466.myshopify.com"]);

/** An image address: https only (http is upgraded); nothing else loads. The
    shop's own files ("/cdn/shop/files/x.jpg", on any of its hosts) are read
    from Shopify's CDN. */
function imageSrc(raw: string): string | null {
  const src = imageSrcOf(raw);
  return src && src.length <= MAX_URL ? src : null;
}

function imageSrcOf(raw: string): string | null {
  let v = raw.replace(/[\u0000-\u001f\u007f]/g, "").trim();
  if (v.length > MAX_URL) return null;
  if (v.startsWith("//")) v = `https:${v}`;
  let url: URL;
  try {
    url = new URL(v, `${SITE}/`);
  } catch {
    return null;
  }
  if (SHOP_HOSTS.has(url.hostname.toLowerCase()) && url.pathname.startsWith("/cdn/shop/")) {
    return `${SHOP_FILES}${url.pathname.slice("/cdn/shop/".length)}${url.search}`;
  }
  // Any other address without its own scheme: not a file of this site's.
  if (!/^[a-z][a-z0-9+.-]*:/i.test(v)) return null;
  if (url.protocol === "http:") url.protocol = "https:";
  return url.protocol === "https:" ? url.toString() : null;
}

function dimension(raw: string | undefined): number | null {
  if (!raw || !/^\d{1,5}$/.test(raw.trim())) return null;
  const n = Number(raw.trim());
  return n >= 1 && n <= 10000 ? n : null;
}

const CELL_SCOPES = new Set(["row", "col", "rowgroup", "colgroup"]);

/** The attributes a cell, a list or an item keeps: spans, a header's scope,
    a numbered list's numbering. */
function keptAttrs(tag: string, attrs: Map<string, string>): string {
  const int = (name: string, ok: RegExp) => {
    const v = attrs.get(name)?.trim();
    return v && ok.test(v) ? Number(v) : null;
  };
  let out = "";
  if (tag === "td" || tag === "th") {
    for (const name of ["colspan", "rowspan"]) {
      const v = int(name, /^\d{1,2}$/);
      if (v !== null && v >= 1 && v <= 20) out += ` ${name}="${v}"`;
    }
    const scope = attrs.get("scope")?.trim().toLowerCase();
    if (tag === "th" && scope && CELL_SCOPES.has(scope)) out += ` scope="${scope}"`;
  } else if (tag === "ol") {
    const start = int("start", /^-?\d{1,4}$/);
    if (start !== null) out += ` start="${start}"`;
    if (attrs.has("reversed")) out += ' reversed=""';
  } else if (tag === "li") {
    const value = int("value", /^-?\d{1,4}$/);
    if (value !== null) out += ` value="${value}"`;
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* Reading the HTML (the HTML standard's tokenizer, for text and tags)  */
/* ------------------------------------------------------------------ */

const SPACE = /[\t\n\f\r ]/;
const ALPHA = /[A-Za-z]/;
const lowerAscii = (s: string) => s.replace(/[A-Z]+/g, (c) => c.toLowerCase());

/** Never markup inside: what's in them is gone, up to their end tag (to the
    end when there's none, as in a browser). The element itself still counts
    (an <xmp> ends a paragraph, as in a browser). */
const RAW_TEXT = new Set(["script", "style", "iframe", "textarea", "title", "noscript", "xmp", "noembed", "noframes", "plaintext"]);
/** Gone with what's inside them when closed; unclosed, just the tag goes. */
const DROPPED = new Set([
  "svg", "math", "object", "template", "select", "button", "audio", "video", "canvas", "map", "dialog",
  "applet", "frameset", "datalist",
]);

interface TagRead {
  name: string;
  attrs: Map<string, string>;
  selfClosing: boolean;
  end: number;
}

/** The tag whose name starts at s[p]; null when the input ends inside it (a
    browser drops it then). Attribute values come decoded; the first of a
    name wins. */
function readTag(s: string, p: number): TagRead | null {
  const n = s.length;
  let i = p;
  while (i < n && !SPACE.test(s[i]) && s[i] !== "/" && s[i] !== ">") i++;
  const name = lowerAscii(s.slice(p, i));
  const attrs = new Map<string, string>();
  for (;;) {
    while (i < n && SPACE.test(s[i])) i++;
    if (i >= n) return null;
    if (s[i] === ">") return { name, attrs, selfClosing: false, end: i + 1 };
    if (s[i] === "/") {
      if (s[i + 1] === ">") return { name, attrs, selfClosing: true, end: i + 2 };
      i++;
      continue;
    }
    const nameStart = i++;
    while (i < n && !SPACE.test(s[i]) && s[i] !== "/" && s[i] !== ">" && s[i] !== "=") i++;
    const attrName = lowerAscii(s.slice(nameStart, i));
    while (i < n && SPACE.test(s[i])) i++;
    let value = "";
    if (s[i] === "=") {
      i++;
      while (i < n && SPACE.test(s[i])) i++;
      const quote = s[i];
      if (quote === '"' || quote === "'") {
        const close = s.indexOf(quote, i + 1);
        if (close < 0) return null;
        value = s.slice(i + 1, close);
        i = close + 1;
      } else if (quote !== ">") {
        const start = i;
        while (i < n && !SPACE.test(s[i]) && s[i] !== ">") i++;
        value = s.slice(start, i);
      }
    }
    if (!attrs.has(attrName)) attrs.set(attrName, decodeRefs(value, true));
  }
}

/** Where a bogus comment (<?...>, </ x>, <!x...>) ends: at the first ">". */
function bogusEnd(s: string, p: number): number {
  const close = s.indexOf(">", p);
  return close < 0 ? s.length : close + 1;
}

/** Where "<!..." at s[lt] ends: a comment at its "-->" (or "--!>", or an
    abrupt "<!-->"), anything else (a doctype, CDATA) at its first ">". */
function declarationEnd(s: string, lt: number): number {
  const p = lt + 2;
  if (!s.startsWith("--", p)) return bogusEnd(s, p);
  const q = p + 2;
  if (s[q] === ">") return q + 1;
  if (s[q] === "-" && s[q + 1] === ">") return q + 2;
  const end = /--!?>/g;
  end.lastIndex = q;
  const m = end.exec(s);
  return m ? m.index + m[0].length : s.length;
}

/** Whether s[p...] is `name` (any case) and then the end of a tag name. */
function endTagAt(s: string, p: number, name: string): boolean {
  if (s.slice(p, p + name.length).toLowerCase() !== name) return false;
  const c = s[p + name.length];
  return c !== undefined && (SPACE.test(c) || c === "/" || c === ">");
}

/** Where a script's end tag starts, or -1: as a browser reads a script,
    where a "</script>" inside "<!--<script>...-->" doesn't end it. */
function scriptEnd(s: string, from: number): number {
  const n = s.length;
  /** 0: script, 1: in "<!--", 2: in "<!--<script". */
  let state = 0;
  let dashes = 0;
  for (let i = from; i < n; i++) {
    const c = s[i];
    if (c === "-") {
      if (state) dashes++;
      continue;
    }
    if (c === ">") {
      if (state && dashes >= 2) state = 0;
      dashes = 0;
      continue;
    }
    if (c !== "<") {
      dashes = 0;
      continue;
    }
    dashes = 0;
    if (state === 0) {
      if (s.startsWith("!--", i + 1)) {
        state = 1;
        dashes = 2;
        i += 3;
      } else if (s[i + 1] === "/" && endTagAt(s, i + 2, "script")) return i;
    } else if (state === 1) {
      if (s[i + 1] === "/" && endTagAt(s, i + 2, "script")) return i;
      if (endTagAt(s, i + 1, "script")) state = 2;
    } else if (s[i + 1] === "/" && endTagAt(s, i + 2, "script")) state = 1;
  }
  return -1;
}

/** Where the end tag of a raw-text element starts, or -1. */
function rawTextEnd(s: string, from: number, name: string): number {
  if (name === "script") return scriptEnd(s, from);
  const re = new RegExp(`</${name}[\\t\\n\\f\\r />]`, "gi");
  re.lastIndex = from;
  return re.exec(s)?.index ?? -1;
}

function tokenize(s: string): Token[] {
  const out: Token[] = [];
  const n = s.length;
  let i = 0;
  let text = 0;
  const flush = (end: number) => {
    if (end > text) out.push({ kind: "text", raw: sealText(s.slice(text, end)) });
  };
  while (i < n) {
    if (out.length >= MAX_TOKENS) {
      text = n;
      break;
    }
    const lt = s.indexOf("<", i);
    if (lt < 0) break;
    const c = s[lt + 1] ?? "";
    let end = -1;
    let tag: TagRead | null = null;
    let closing = false;
    if (ALPHA.test(c) || (c === "/" && ALPHA.test(s[lt + 2] ?? ""))) {
      closing = c === "/";
      tag = readTag(s, lt + (closing ? 2 : 1));
      if (!tag) {
        // Cut off by the end: a browser drops it, and there's nothing after.
        flush(lt);
        text = n;
        break;
      }
      end = tag.end;
    } else if (c === "/") {
      const d = s[lt + 2] ?? "";
      if (d === ">") end = lt + 3;
      else if (d) end = bogusEnd(s, lt + 2);
    } else if (c === "!") end = declarationEnd(s, lt);
    else if (c === "?") end = bogusEnd(s, lt + 1);
    if (end < 0) {
      // A "<" that starts nothing is text.
      i = lt + 1;
      continue;
    }
    flush(lt);
    i = text = end;
    if (!tag) {
      // A comment or a doctype shows nothing, but is still a step for the
      // tree ("<pre><!---->\n": that line break stays). "</>" is nothing.
      if (!(c === "/" && s[lt + 2] === ">")) out.push({ kind: "comment" });
      continue;
    }
    if (closing) {
      out.push({ kind: "end", name: tag.name });
      continue;
    }
    if (RAW_TEXT.has(tag.name)) {
      out.push({ kind: "raw", name: tag.name, attrs: tag.attrs });
      const close = tag.name === "plaintext" ? -1 : rawTextEnd(s, end, tag.name);
      const endTag = close < 0 ? null : readTag(s, close + 2);
      if (!endTag) {
        i = text = n;
        break;
      }
      i = text = endTag.end;
      continue;
    }
    out.push({ kind: "start", name: tag.name, attrs: tag.attrs, selfClosing: tag.selfClosing });
  }
  flush(n);
  return out;
}

/** Leaves out the DROPPED elements: each with what's inside it up to its own
    end tag, or just its tag when it has none. */
function dropContainers(tokens: Token[]): Token[] {
  const closes = new Map<number, number>();
  const open = new Map<string, number[]>();
  tokens.forEach((t, k) => {
    if (t.kind === "text" || t.kind === "comment" || !DROPPED.has(t.name)) return;
    if (t.kind === "start") {
      if (t.selfClosing && (t.name === "svg" || t.name === "math")) return;
      const list = open.get(t.name) ?? [];
      list.push(k);
      open.set(t.name, list);
    } else {
      const start = open.get(t.name)?.pop();
      if (start !== undefined) closes.set(start, k);
    }
  });
  const out: Token[] = [];
  for (let k = 0; k < tokens.length; k++) {
    const t = tokens[k];
    if (t.kind !== "text" && t.kind !== "comment" && DROPPED.has(t.name)) {
      k = closes.get(k) ?? k;
      continue;
    }
    out.push(t);
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* The article's own elements                                          */
/* ------------------------------------------------------------------ */

interface Elem {
  tag: string;
  /** Its kept attributes, written out (" href=..."). */
  attrs: string;
  kids: Node[];
  /** The id an in-page link goes to ("article-..."). */
  id?: string;
  /** An in-page link's "#..." (without the "#"), until it's found. */
  frag?: string;
  /** A list made for items that were in none. */
  loose?: boolean;
  /** An item its list counts (the numbers after it go on from it): kept
      even when empty, as a browser draws it. */
  counted?: boolean;
  /** An item whose marker is drawn: it shows, even when empty. */
  marker?: boolean;
  /** An item empty as written (not emptied by taking a token out). */
  blank?: boolean;
}
interface Img {
  img: true;
  src: string;
  cdn: boolean;
  alt: string;
  width: number | null;
  height: number | null;
}
interface Leaf {
  /** wbr: where a long word may wrap (and a line break in the text next to
      it shows as nothing, not a space). */
  leaf: "br" | "hr" | "wbr";
  /** A break where a block that showed nothing went (worked out again each
      time empties go). */
  soft?: boolean;
}
interface Text {
  raw: string;
}
type Node = Elem | Img | Leaf | Text;

const INLINE = new Set(["a", "strong", "em", "s", "sub", "sup"]);
const HEADINGS = new Set(["h2", "h3", "h4"]);
/** A table's rows and cells stay even when empty, for its shape. */
const TABLE_SHAPE = new Set(["thead", "tbody", "tfoot", "tr", "td", "th"]);
const SECTIONS = new Set(["thead", "tbody", "tfoot"]);
/** Read as their counterpart. */
const RENAME: Record<string, string> = { h1: "h2", h5: "h4", h6: "h4", dir: "ul", menu: "ul", image: "img" };
/** Blocks kept as they are. */
const BLOCK = new Set(["p", "h2", "h3", "h4", "ul", "ol", "li", "blockquote", "figure", "figcaption"]);
/** The kept blocks that a style putting them on a line makes a part of it. */
const FLATTENED = new Set(["p", "h2", "h3", "h4", "blockquote", "figure", "figcaption"]);
/** Blocks that aren't kept: what's in them is a paragraph (a line, in an
    item, a cell or a heading) of its own. */
const SEPARATOR = new Set([
  "div", "section", "article", "header", "footer", "main", "aside", "nav", "center", "address", "details", "summary",
  "hgroup", "dl", "dt", "dd", "pre", "listing", "fieldset", "legend", "form", "search", "option", "optgroup",
  "marquee",
]);
/** Never shown as text: gone with what's in them. */
const SKIP = new Set([
  ...RAW_TEXT, ...DROPPED, "input", "link", "meta", "base", "basefont", "bgsound", "param", "source", "track",
  "embed", "area", "keygen", "frame", "col", "colgroup", "head",
]);
/** Elements a browser lays out as blocks. */
const BLOCK_LEVEL = new Set([
  ...BLOCK, ...SEPARATOR, "h1", "h5", "h6", "dir", "menu", "table", "caption", "thead", "tbody", "tfoot", "tr", "td", "th", "hr",
]);
const ITALIC = new Set(["i", "em", "cite", "var", "dfn", "address"]);
const STRUCK = new Set(["s", "strike", "del"]);

function imageOf(attrs: Map<string, string>): Img | null {
  const src = imageSrc(attrs.get("src") ?? "");
  if (!src) return null;
  return {
    img: true,
    src,
    cdn: /^https:\/\/cdn\.shopify\.com\//i.test(src),
    alt: (attrs.get("alt") ?? "").replace(SPACES, " ").trim(),
    width: dimension(attrs.get("width")),
    height: dimension(attrs.get("height")),
  };
}

/* What a piece of text shows: from its elements and their style attributes. */

interface Fmt {
  /** Its font weight (400 normal; bold from 600). A heading's or a header
      cell's own weight isn't counted: the page gives them their look. */
  weight: number;
  italic: boolean;
  strike: boolean;
  script: "" | "sub" | "sup";
  /** Where it links to: a link, an in-page link ({ frag }), or nowhere. */
  link: { href: string; external: boolean } | { frag: string } | null;
  /** Line breaks in it are lines (pre, white-space: pre...). */
  pre: boolean;
}
const PLAIN: Fmt = { weight: 400, italic: false, strike: false, script: "", link: null, pre: false };

/** The properties read here; a style's others change nothing shown here. */
const READ_PROPERTIES = new Set([
  "font-weight", "font-style", "font", "text-decoration", "text-decoration-line", "vertical-align", "white-space",
  "white-space-collapse", "display", "list-style-type", "list-style",
]);
/** At most this many of a style's declarations are read (the last ones). */
const MAX_DECLARATIONS = 32;
/** CSS's white space is these five, not a no-break space and the like. */
const IMPORTANT = /![ \t\n\r\f]*important[ \t\n\r\f]*$/i;
const isCssSpace = (c: string) => c === " " || c === "\t" || c === "\n" || c === "\r" || c === "\f";
/** Trimmed of CSS's white space, by hand: a regex trying "spaces, then the
    end" at each space of a long run takes the run's square in time. */
const cssTrim = (s: string) => {
  let a = 0;
  let b = s.length;
  while (a < b && isCssSpace(s[a])) a++;
  while (b > a && isCssSpace(s[b - 1])) b--;
  return s.slice(a, b);
};
const CSS_SPACES = /[ \t\n\r\f]+/;
/** "url(" not in a longer word, and what follows it up to its address. */
const URL_START = /url\([ \t\n\r\f]*/iy;
const IDENT_CHAR = /[A-Za-z0-9_\-\\\u0080-\uffff]/;

/** A style attribute's declarations of the READ_PROPERTIES, as the cascade
    applies them: [name, value], lowercase, in order, the !important ones
    after the rest (they win over any other). Read as CSS reads it, in one
    pass: a comment is nothing between two words (one never closed runs to
    the end), and a ";" in quotes, in brackets (each closed by its own
    kind) or escaped doesn't end a declaration. */
function declarations(style: string | undefined): Array<[string, string]> {
  if (!style) return [];
  const parts: string[] = [];
  let part = "";
  /** Where the text not yet added to `part` starts. */
  let from = 0;
  let quote = "";
  /** The closing bracket each open one waits for, innermost last. */
  const closers: string[] = [];
  const n = style.length;
  let i = 0;
  for (; i < n; i++) {
    const c = style[i];
    if (c === "\\") {
      if (style[i + 1] !== "\n") i++;
      continue;
    }
    if (quote) {
      if (c === quote || c === "\n") quote = "";
      continue;
    }
    if ((c === "u" || c === "U") && !IDENT_CHAR.test(style[i - 1] ?? "")) {
      URL_START.lastIndex = i;
      if (URL_START.test(style)) {
        const at = URL_START.lastIndex;
        if (style[at] !== '"' && style[at] !== "'") {
          // An address not in quotes is one piece up to its ")": quotes,
          // brackets and "/*" in it are the address's.
          let j = at;
          while (j < n && style[j] !== ")") j += style[j] === "\\" && style[j + 1] !== "\n" ? 2 : 1;
          i = j;
          continue;
        }
      }
    }
    if (c === "/" && style[i + 1] === "*") {
      part += `${style.slice(from, i)} `;
      const end = style.indexOf("*/", i + 2);
      if (end < 0) {
        from = i = n;
        break;
      }
      i = end + 1;
      from = end + 2;
    } else if (c === '"' || c === "'") quote = c;
    else if (c === "(") closers.push(")");
    else if (c === "[") closers.push("]");
    else if (c === "{") closers.push("}");
    else if (closers.length && c === closers[closers.length - 1]) closers.pop();
    else if (c === ";" && !closers.length) {
      parts.push(part + style.slice(from, i));
      part = "";
      from = i + 1;
    }
  }
  parts.push(part + style.slice(from, Math.min(i, n)));
  const normal: Array<[string, string]> = [];
  const important: Array<[string, string]> = [];
  for (const p of parts) {
    const colon = p.indexOf(":");
    if (colon < 0) continue;
    const name = cssTrim(p.slice(0, colon)).toLowerCase();
    if (!READ_PROPERTIES.has(name)) continue;
    const raw = p.slice(colon + 1);
    const value = cssTrim(raw.replace(IMPORTANT, "")).toLowerCase();
    if (value) (IMPORTANT.test(raw) ? important : normal).push([name, value]);
  }
  return normal.concat(important).slice(-MAX_DECLARATIONS);
}

/** Read once per element as written: the copies HTML makes of it (bold
    left open, reopened in each paragraph after it) share its attributes. */
const DECLARATIONS = new WeakMap<Map<string, string>, Array<[string, string]>>();
function declarationsOf(attrs: Map<string, string>): Array<[string, string]> {
  let decls = DECLARATIONS.get(attrs);
  if (!decls) DECLARATIONS.set(attrs, (decls = declarations(attrs.get("style"))));
  return decls;
}

/** A font-weight value, or null if it isn't one. */
function weightOf(v: string, parent: number): number | null {
  if (v === "normal" || v === "initial") return 400;
  if (v === "bold") return 700;
  if (v === "bolder") return parent < 350 ? 400 : parent < 550 ? 700 : Math.max(parent, 900);
  if (v === "lighter") return parent < 550 ? 100 : parent < 750 ? 400 : 700;
  if (v === "inherit" || v === "unset") return parent;
  if (/^\d+(?:\.\d+)?$/.test(v)) {
    const n = Number(v);
    return n >= 1 && n <= 1000 ? n : null;
  }
  return null;
}

/** Words the font shorthand allows before its size that set neither its
    weight nor italics. */
const FONT_WORDS = new Set(["normal", "small-caps", "ultra-condensed", "extra-condensed", "condensed", "semi-condensed",
  "semi-expanded", "expanded", "extra-expanded", "ultra-expanded"]);
/** A size (and line height), and a font in quotes written on to it. */
const FONT_SIZE = /^(?:[\d.]+(?:[a-z]+|%)|xx-small|x-small|small|medium|large|x-large|xx-large|xxx-large|larger|smaller)(?:\/[^"']*)?(["'].*)?$/;
/** An angle. Its digits split one way only ("\d+\.?\d*" could split a long
    run of them every way, in the run's square in time). */
const ANGLE = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:deg|grad|rad|turn)$/;

/** The weight and italics the font shorthand sets, or null if it isn't one:
    a browser ignores it with any other word before the size, or no font
    after it. */
function fontOf(v: string, parent: number): { weight: number; italic: boolean } | null {
  let weight = 400;
  let italic = false;
  const words = v.split(CSS_SPACES);
  for (let k = 0; k < words.length; k++) {
    const word = words[k];
    if (k > 0 && words[k - 1] === "oblique" && ANGLE.test(word)) continue;
    const size = FONT_SIZE.exec(word);
    if (size) return size[1] || k < words.length - 1 ? { weight, italic } : null;
    if (word === "italic" || word === "oblique") italic = true;
    else if (!FONT_WORDS.has(word)) {
      // inherit, initial and unset stand alone, never with a size.
      const w = word === "inherit" || word === "initial" || word === "unset" ? null : weightOf(word, parent);
      if (w === null) return null;
      weight = w;
    }
  }
  return null;
}

/** A link's target: an in-page "#..." kept to look up later. */
function linkOf(href: string): Fmt["link"] {
  const v = href.replace(/[\u0000-\u001f\u007f]/g, "").trim();
  if (v.length > MAX_URL) return null;
  return v.startsWith("#") ? { frag: v.slice(1) } : linkHref(v);
}

/** linkOf, once per element as written (as DECLARATIONS). */
const LINKS = new WeakMap<Map<string, string>, Fmt["link"]>();
function linkOfAttrs(attrs: Map<string, string>): Fmt["link"] {
  let link = LINKS.get(attrs);
  if (link === undefined) LINKS.set(attrs, (link = linkOf(attrs.get("href") ?? "")));
  return link;
}

function fmtOf(tag: string, attrs: Map<string, string>, decls: Array<[string, string]>, f: Fmt): Fmt {
  const display = displayOf(decls);
  /** Put on a line by its style: inline, an atomic inline, or no box of
      its own (contents). */
  const inLine = display === "inline" || display === "atomic" || display === "contents";
  let weight = tag === "b" || tag === "strong" ? (weightOf("bolder", f.weight) as number) : f.weight;
  // A heading's and a header cell's bold is the page's look for them; a
  // heading a style puts on a line is a browser's bold text there.
  if (/^h[1-6]$/.test(tag)) weight = inLine ? 700 : 400;
  else if (tag === "th") weight = 400;
  let italic = f.italic || ITALIC.has(tag);
  /** This element's own decoration and alignment (not inherited, but a
      parent's line-through and raised text stay on what's in it). */
  let struck = STRUCK.has(tag);
  let script: Fmt["script"] = tag === "sub" || tag === "sup" ? tag : "";
  // A browser's own styles: pre and listing keep line breaks, nobr and a
  // nowrap cell don't.
  let pre = tag === "pre" || tag === "listing" ? true : tag === "nobr" || ((tag === "td" || tag === "th") && attrs.has("nowrap")) ? false : f.pre;
  let link = f.link;
  if (tag === "a" && attrs.has("href")) link = linkOfAttrs(attrs);
  /** Raised or lowered text only ever applies to text on a line: a block
      in a sup isn't raised (a block as its element is, or by its style). */
  const block = display === "block" || (!inLine && BLOCK_LEVEL.has(tag));
  for (const [name, v] of decls) {
    if (name === "font-weight") weight = weightOf(v, f.weight) ?? weight;
    else if (name === "font-style") {
      if (v === "italic" || v.startsWith("oblique")) italic = true;
      else if (v === "normal" || v === "initial") italic = false;
      else if (v === "inherit" || v === "unset") italic = f.italic;
    } else if (name === "font") {
      const font = fontOf(v, f.weight);
      if (font) ({ weight, italic } = font);
    } else if (name === "text-decoration" || name === "text-decoration-line") struck = v.includes("line-through");
    else if (name === "vertical-align" && !block) script = v === "super" ? "sup" : v === "sub" ? "sub" : "";
    else if (name === "white-space") {
      if (/^(?:pre|pre-wrap|pre-line|break-spaces)$/.test(v)) pre = true;
      else if (v === "normal" || v === "nowrap") pre = false;
    } else if (name === "white-space-collapse") {
      if (/^(?:preserve|preserve-breaks|break-spaces)$/.test(v)) pre = true;
      else if (v === "collapse") pre = false;
    }
  }
  // A line through is drawn by a box: an element without one (display:
  // contents) draws none of its own (checked in Chrome).
  if (display === "contents") struck = false;
  return {
    weight,
    italic,
    // A parent's line through isn't drawn into an atomic inline (an
    // inline-block...); its own is (checked in Chrome).
    strike: display === "atomic" ? struck : f.strike || struck,
    // Neither is raised by its own vertical-align: a block, or an element
    // without a box (contents: only its parent's applies; checked in Chrome).
    script: block ? "" : display === "contents" ? f.script : script || f.script,
    link,
    pre,
  };
}

/** What a display value makes an element: hidden, a block, part of a line
    (inline), an atomic inline (inline-block, inline-flex...: on a line, in
    a box of its own), no box of its own (contents: what's in it is part of
    the line it's on), or "" (what its element is). The values Chrome
    takes, each checked. */
type Display = "none" | "block" | "inline" | "atomic" | "contents" | "";
const DISPLAYS: Record<string, Display> = {
  none: "none", contents: "contents", block: "block", inline: "inline", "inline-block": "atomic", flow: "block",
  "flow-root": "block", flex: "block", "inline-flex": "atomic", grid: "block", "inline-grid": "atomic", table: "block",
  "inline-table": "atomic", "table-row-group": "", "table-header-group": "", "table-footer-group": "", "table-row": "",
  "table-cell": "", "table-column-group": "", "table-column": "", "table-caption": "block", "list-item": "block",
  ruby: "inline", "ruby-text": "inline", math: "inline", "-webkit-box": "block", "-webkit-inline-box": "atomic",
  "-webkit-flex": "block", "-webkit-inline-flex": "atomic", inherit: "", initial: "inline", unset: "inline", revert: "",
};
const DISPLAY_INNER = new Set(["flow", "flow-root", "table", "flex", "grid", "ruby", "math"]);

/** A display value as `Display`, or undefined if a browser ignores it. Two
    or three words: block or inline, how its inside is laid out, list-item
    (each once; a list item only laid out as flow or flow-root). */
function displayOfValue(v: string): Display | undefined {
  const one = own(DISPLAYS, v);
  if (one !== undefined) return one;
  const words = v.split(CSS_SPACES);
  if (words.length < 2 || words.length > 3) return undefined;
  let outer = "";
  let inner = "";
  let item = false;
  for (const w of words) {
    if ((w === "block" || w === "inline") && !outer) outer = w;
    else if (DISPLAY_INNER.has(w) && !inner) inner = w;
    else if (w === "list-item" && !item) item = true;
    else return undefined;
  }
  if (item && inner && inner !== "flow" && inner !== "flow-root") return undefined;
  if (outer !== "inline") return "block";
  // On a line: in a box of its own unless laid out as a line is (math is
  // flow outside MathML).
  return inner && inner !== "flow" && inner !== "ruby" && inner !== "math" ? "atomic" : "inline";
}

/** The display value a style gives an element (its last one a browser
    takes), or undefined: none. */
function displayValueOf(decls: Array<[string, string]>): string | undefined {
  for (let k = decls.length - 1; k >= 0; k--) {
    if (decls[k][0] === "display" && displayOfValue(decls[k][1]) !== undefined) return decls[k][1];
  }
  return undefined;
}

/** The display a style gives an element, or undefined: none. */
function displayOf(decls: Array<[string, string]>): Display | undefined {
  const v = displayValueOf(decls);
  return v === undefined ? undefined : displayOfValue(v);
}

const isTableDisplay = (v: string) => v === "table" || v === "inline-table" || v.split(CSS_SPACES).includes("table");
/** Elements a browser lays out in a box that holds what's in them: the
    blocks, items and cells, not a table or its rows. */
const OWN_BOX = new Set([...BLOCK_LEVEL].filter((t) => !["table", "caption", "thead", "tbody", "tfoot", "tr"].includes(t)));

/** What of an element a browser hides: "all" - display none (its style's,
    or the hidden attribute's, which any display its style gives
    overrides); "contents" - what's in it, its box kept (hidden=
    "until-found", any case: not display none but content-visibility:
    hidden, which only a box holding what's in it applies - a block, an
    atomic inline, an item, a cell; not a table or its rows, nor an inline
    or contents element; checked in Chrome); or "" - nothing. */
function hiding(el: TElem, decls: Array<[string, string]>): "all" | "contents" | "" {
  const v = displayValueOf(decls);
  const d = v === undefined ? undefined : displayOfValue(v);
  if (d === "none") return "all";
  const h = el.attrs.get("hidden");
  if (h === undefined) return "";
  if (lowerAscii(h) !== "until-found") return d === undefined ? "all" : "";
  if (d === "inline" || d === "contents") return "";
  // Nor a caption (checked in Chrome: it shows what's in it).
  if (d === "block" || d === "atomic") return isTableDisplay(v as string) || v === "table-caption" ? "" : "contents";
  if (v === "table-cell") return "contents";
  // A row, a group of them, a column; or as its element is.
  if (v !== undefined && v !== "inherit" && v !== "revert") return "";
  return OWN_BOX.has(el.tag) ? "contents" : "";
}
/** An element as if empty, its box kept: what hidden="until-found" shows. */
const emptied = (el: TElem): TElem => ({ ...el, first: null, last: null });

/** Boxes that draw no text of only white space directly in them (Chrome
    makes no box for it, whatever its white-space): tables, their rows,
    groups and columns, flex and grid boxes - not a cell or a caption
    (checked in Chrome). */
const SPACELESS = new Set([
  "table", "inline-table", "table-row", "table-row-group", "table-header-group", "table-footer-group", "table-column",
  "table-column-group", "flex", "inline-flex", "grid", "inline-grid", "-webkit-box", "-webkit-inline-box", "-webkit-flex",
  "-webkit-inline-flex",
]);
const dropsSpace = (v: string | undefined) =>
  v !== undefined && (SPACELESS.has(v) || v.split(CSS_SPACES).some((w) => w === "table" || w === "flex" || w === "grid"));
/** Text of only HTML white space (a reference to one counts; &nbsp; isn't). */
const spaceOnly = (raw: string) => /^[ \t\n\r\f]*$/.test(raw.includes("&") ? decodeEntities(raw) : raw);

/* Markers. A marker type: "1", "a", "A", "i" or "I" (numbered so), "disc",
   "circle" or "square" (bullets), "none", "inherit" (what's around it: an
   item's list's, a list's item's), or "" (not set here: a browser's own;
   the page's lists are numbered or have discs at every level). */

/** list-style-type's words. Counter styles not drawn here are numbers (one
    a browser doesn't know is decimal); other bullet shapes are discs. */
const LIST_TYPES: Record<string, string> = {
  none: "none", decimal: "1", "decimal-leading-zero": "1", "lower-alpha": "a", "lower-latin": "a", "upper-alpha": "A",
  "upper-latin": "A", "lower-roman": "i", "upper-roman": "I", disc: "disc", circle: "circle", square: "square",
  "disclosure-open": "disc", "disclosure-closed": "disc", initial: "disc", inherit: "inherit", unset: "inherit",
  revert: "", "revert-layer": "",
};
const CSS_WIDE = new Set(["inherit", "initial", "unset", "revert", "revert-layer"]);
/** A word that can name a counter style. */
const COUNTER_NAME = /^(?:--|-?[a-z_\u0080-\uffff\\])[a-z0-9_\-\u0080-\uffff\\]*$/;
const MARKER_STRING = /^(?:"[^"]*"|'[^']*')$/;

/** A list-style-type value as a marker type, or undefined if a browser
    ignores it. A string is drawn as written: a bullet here. */
function listTypeOf(v: string): string | undefined {
  const known = own(LIST_TYPES, v);
  if (known !== undefined) return known;
  if (MARKER_STRING.test(v)) return "disc";
  return COUNTER_NAME.test(v) ? "1" : undefined;
}

/** A value's words, a bracketed or quoted piece one word ("url(a b)"). */
function cssWords(v: string): string[] {
  const words: string[] = [];
  let word = "";
  let depth = 0;
  let quote = "";
  for (const c of v) {
    if (quote) {
      if (c === quote) quote = "";
    } else if (c === '"' || c === "'") quote = c;
    else if (c === "(") depth++;
    else if (c === ")" && depth) depth--;
    else if (!depth && isCssSpace(c)) {
      if (word) words.push(word);
      word = "";
      continue;
    }
    word += c;
  }
  if (word) words.push(word);
  return words;
}

/** The marker type the list-style shorthand sets, or undefined if a
    browser ignores it: its type; or none, when a "none" is left for it (a
    lone "none" is both the type and the image); or else disc, the type it
    resets to. */
function listStyleTypeOf(v: string): string | undefined {
  if (CSS_WIDE.has(v)) return LIST_TYPES[v];
  let positions = 0;
  let images = 0;
  let nones = 0;
  let type: string | undefined;
  for (const w of cssWords(v)) {
    if (w === "inside" || w === "outside") positions++;
    else if (w === "none") nones++;
    else if (w.includes("(")) images++;
    else {
      const t = listTypeOf(w);
      if (type !== undefined || t === undefined || CSS_WIDE.has(w)) return undefined;
      type = t;
    }
  }
  if (positions > 1 || images > 1 || nones + images + (type === undefined ? 0 : 1) > 2) return undefined;
  if (positions + images + nones === 0 && type === undefined) return undefined;
  return type ?? (nones ? "none" : "disc");
}

/** A list's or an item's own marker type: the type attribute's hint (as a
    browser reads it, exactly: 1, a, A, i or I on a numbered list or an
    item; none, disc, circle or square in any case on a bulleted list or an
    item; menu and dir have none), then its style's, which wins. `srcTag`:
    the element as written. */
function ownMarker(srcTag: string, attrs: Map<string, string>, decls: Array<[string, string]>): string {
  const t = attrs.get("type");
  let type = "";
  if (t !== undefined) {
    if ((srcTag === "ol" || srcTag === "li") && /^[1aAiI]$/.test(t)) type = t;
    else if ((srcTag === "ul" || srcTag === "li") && /^(?:none|disc|circle|square)$/i.test(t)) type = lowerAscii(t);
  }
  for (const [name, v] of decls) {
    const d = name === "list-style-type" ? listTypeOf(v) : name === "list-style" ? listStyleTypeOf(v) : undefined;
    if (d !== undefined) type = d;
  }
  return type;
}

/** The class each marker type is drawn with (styles.css, .article-body). */
const MARKER_CLASSES: Record<string, string> = {
  none: "no-marker", "1": "ol-decimal", a: "ol-lower-alpha", A: "ol-upper-alpha", i: "ol-lower-roman", I: "ol-upper-roman",
  disc: "ul-disc", circle: "ul-circle", square: "ul-square",
};
const markerAttr = (type: string) => {
  const c = own(MARKER_CLASSES, type);
  return c ? ` class="${c}"` : "";
};

/** How an item's own display lays it out: as an item (its marker drawn and
    counted), as a block (neither: not an item), or on a line (neither). */
function itemLayout(decls: Array<[string, string]>): "item" | "block" | "line" {
  const v = displayValueOf(decls);
  // revert: a browser's own, list-item; inherit: its list's, a block.
  if (v === undefined || v === "revert" || v.includes("list-item")) return "item";
  const d = displayOfValue(v);
  return d === "inline" || d === "atomic" || d === "contents" ? "line" : "block";
}

/** The ids "#frag" can go to: as written, decoded, and a Google Docs
    heading's ("#heading=h.x" goes to id "h.x"). */
function fragmentNames(frag: string): string[] {
  let decoded = frag;
  try {
    decoded = decodeURIComponent(frag);
  } catch {
    // as written
  }
  const names = [frag, decoded];
  for (const n of [frag, decoded]) if (n.startsWith("heading=")) names.push(n.slice("heading=".length));
  return names;
}

/** Every id the article's in-page links go to. */
function fragmentTargets(body: TElem): Set<string> {
  const out = new Set<string>();
  const todo: TElem[] = [body];
  while (todo.length) {
    const el = todo.pop()!;
    const href = el.tag === "a" ? el.attrs.get("href")?.replace(/[\u0000-\u001f\u007f]/g, "").trim() : undefined;
    if (href?.startsWith("#")) for (const n of fragmentNames(href.slice(1))) out.add(n);
    for (let c = el.first; c; c = c.next) if (isElem(c)) todo.push(c);
  }
  return out;
}

/** Where content goes while the tree is written out. */
interface Box {
  el: Elem | null;
  kids: Node[];
  /** root: the body (blocks only); line: a paragraph or heading (text
      only); flow: an item, a cell, a quote...; list: a list (its items, and
      anything else put straight in it). */
  kind: "root" | "line" | "flow" | "list";
  /** A paragraph made for text at the top level. */
  auto: boolean;
  /** Something shows since the last line break or block. */
  lineOpen: boolean;
  /** A block ended here: a line break before what shows next. */
  pendingBreak: boolean;
  /** Its open inline elements, outermost first. */
  inl: Array<{ key: string; el: Elem }>;
  /** A list's marker type (what its items have unless theirs differs). */
  marker?: string;
}

const newBox = (el: Elem | null, kids: Node[], kind: Box["kind"], auto = false): Box => ({
  el,
  kids,
  kind,
  auto,
  lineOpen: false,
  pendingBreak: false,
  inl: [],
});

const PRE_LF = /\n|&#0*10(?![0-9]);?|&#[xX]0*[aA](?![0-9a-fA-F]);?|&NewLine;/;

/** The browser's tree (lib/htmlTree) in the article's own elements. */
function writeOut(body: TElem): { nodes: Node[]; links: Elem[]; aliases: Map<string, string> } {
  const root: Node[] = [];
  const boxes: Box[] = [newBox(null, root, "root")];
  const links: Elem[] = [];
  const wanted = fragmentTargets(body);
  const aliases = new Map<string, string>();
  const used = new Set<string>();
  /** For each id made from more than one target: the next number to try
      (so many targets with one name are numbered in one go, not each from 2). */
  const nextNumber = new Map<string, number>();
  /** Links and formatting written so far, in characters (MAX_MARKUP_CHARS). */
  let markupChars = 0;
  let pendingIds: string[] = [];
  const top = () => boxes[boxes.length - 1];

  const name = (el: Elem, raw: string) => {
    if (!el.id) {
      // Dashes at the end trimmed by hand: /-+$/ tries again at each dash.
      const t = raw.replace(/[^A-Za-z0-9_-]+/g, "-").replace(/^-+/, "");
      let end = t.length;
      while (end && t[end - 1] === "-") end--;
      const base = `article-${t.slice(0, Math.min(end, 60)) || "x"}`;
      let id = base;
      if (used.has(id)) {
        let k = nextNumber.get(base) ?? 2;
        do id = `${base}-${k++}`;
        while (used.has(id));
        nextNumber.set(base, k);
      }
      used.add(id);
      el.id = id;
    }
    aliases.set(raw, el.id);
  };
  const takePending = (el: Elem) => {
    for (const raw of pendingIds) name(el, raw);
    pendingIds = [];
  };
  /** An element an in-page link goes to: its block gets the id. */
  const noteId = (src: TElem) => {
    const raw = src.attrs.get("id") ?? (src.tag === "a" ? src.attrs.get("name") : undefined);
    if (raw === undefined || !wanted.has(raw) || aliases.has(raw)) return;
    const b = top();
    if (b.el) name(b.el, raw);
    else pendingIds.push(raw);
  };

  const append = (b: Box, n: Node) => (b.inl.length ? b.inl[b.inl.length - 1].el.kids : b.kids).push(n);
  /** A short name for each address ("a0", "#0"...), so links to the same
      place are one: worked out once per link, however long its address. */
  const linkNames = new Map<string, string>();
  const linkKeys = new WeakMap<NonNullable<Fmt["link"]>, string>();
  const keyOf = (l: NonNullable<Fmt["link"]>): string => {
    let key = linkKeys.get(l);
    if (key === undefined) {
      const full = "frag" in l ? `#${l.frag}` : `a ${l.href}`;
      key = linkNames.get(full);
      if (key === undefined) linkNames.set(full, (key = `${full[0]}${linkNames.size}`));
      linkKeys.set(l, key);
    }
    return key;
  };
  /** A link's attributes as written: worked out once per link. */
  const linkAttrs = new WeakMap<NonNullable<Fmt["link"]>, string>();
  const attrsOf = (l: { href: string; external: boolean }): string => {
    let a = linkAttrs.get(l);
    if (a === undefined) {
      const blank = l.external ? ' target="_blank" rel="noopener noreferrer"' : "";
      linkAttrs.set(l, (a = ` href="${attr(l.href)}"${blank}`));
    }
    return a;
  };
  /** Opens and closes inline elements so what comes next is in exactly the
      ones `f` asks for (in the order a, strong, em, s, sub/sup). Formatting
      around many blocks is written again in each (as a browser shows it):
      past MAX_MARKUP_CHARS of it, no more is opened. */
  const sync = (b: Box, f: Fmt) => {
    const keys: string[] = [];
    const l = f.link;
    if (l) keys.push(keyOf(l));
    if (f.weight >= 600) keys.push("strong");
    if (f.italic) keys.push("em");
    if (f.strike) keys.push("s");
    if (f.script) keys.push(f.script);
    let i = 0;
    while (i < b.inl.length && i < keys.length && b.inl[i].key === keys[i]) i++;
    b.inl.length = i;
    for (; i < keys.length; i++) {
      let el: Elem;
      let size: number;
      if (i > 0 || !l) {
        el = { tag: keys[i], attrs: "", kids: [] };
        size = 2 * keys[i].length + 5;
      } else if ("frag" in l) {
        // Its address, filled in later, is a short id.
        el = { tag: "a", attrs: "", kids: [], frag: l.frag };
        size = 100;
      } else {
        el = { tag: "a", attrs: attrsOf(l), kids: [] };
        size = el.attrs.length + 7;
      }
      if (markupChars + size > MAX_MARKUP_CHARS) break;
      markupChars += size;
      if (el.frag !== undefined) links.push(el);
      append(b, el);
      b.inl.push({ key: keys[i], el });
    }
  };

  /** The box text goes in: at the top level, a paragraph of its own. */
  const lineBox = (): Box => {
    const b = top();
    if (b.kind !== "root") return b;
    const p: Elem = { tag: "p", attrs: "", kids: [] };
    b.kids.push(p);
    takePending(p);
    const nb = newBox(p, p.kids, "line", true);
    boxes.push(nb);
    return nb;
  };
  /** Where a block goes: out of a top-level paragraph, after what's open. */
  const blockPlace = (): Box => {
    let b = top();
    if (b.auto) {
      boxes.pop();
      b = top();
    }
    b.inl = [];
    b.lineOpen = b.pendingBreak = false;
    return b;
  };
  const open = (tag: string, attrs: string, kind: Box["kind"]): Box => {
    const b = blockPlace();
    const el: Elem = { tag, attrs, kids: [] };
    b.kids.push(el);
    takePending(el);
    const nb = newBox(el, el.kids, kind);
    boxes.push(nb);
    return nb;
  };
  const close = (b: Box) => {
    boxes.length = boxes.indexOf(b);
  };
  /** A block not kept starts or ends: a new paragraph, or a new line. */
  const boundary = () => {
    const b = top();
    if (b.auto) boxes.pop();
    else if (b.lineOpen) b.pendingBreak = true;
  };

  // The break a block leaves is soft: worked out again once what shows is
  // known (product tokens taken out, empties gone).
  const visible = (n: Node, f: Fmt) => {
    const b = lineBox();
    if (b.pendingBreak) {
      sync(b, f);
      append(b, { leaf: "br", soft: true });
      b.pendingBreak = false;
    }
    sync(b, f);
    append(b, n);
    b.lineOpen = true;
  };
  const text = (raw: string, f: Fmt) => {
    if (showsText(raw)) return visible({ raw }, f);
    // Spacing: only between things on a line.
    const b = top();
    if (b.kind === "root" || !b.lineOpen || b.pendingBreak) return;
    sync(b, f);
    append(b, { raw });
  };
  const br = (f: Fmt) => {
    const b = lineBox();
    if (b.pendingBreak) {
      sync(b, f);
      append(b, { leaf: "br", soft: true });
      b.pendingBreak = false;
    }
    sync(b, f);
    append(b, { leaf: "br" });
    b.lineOpen = false;
  };
  const textRun = (raw: string, f: Fmt) => {
    if (!f.pre || !PRE_LF.test(raw)) return text(raw, f);
    raw.split(PRE_LF).forEach((part, k) => {
      if (k) br(f);
      if (part) text(part, f);
    });
  };

  const cell = (parent: Elem, tag: string, src: TElem, f: Fmt, depth: number) => {
    const c: Elem = { tag, attrs: tag === "caption" ? "" : keptAttrs(tag, src.attrs), kids: [] };
    parent.kids.push(c);
    const nb = newBox(c, c.kids, "flow");
    boxes.push(nb);
    noteId(src);
    walk(src, f, depth, dropsSpace(displayValueOf(declarationsOf(src.attrs))));
    close(nb);
  };
  /** A table as rows and cells; anything else in it (only spacing, column
      tags, scripts can be) goes. */
  const table = (src: TElem, f: Fmt, depth: number) => {
    const t: Elem = { tag: "table", attrs: "", kids: [] };
    blockPlace().kids.push(t);
    takePending(t);
    const id = src.attrs.get("id");
    if (id !== undefined && wanted.has(id) && !aliases.has(id)) name(t, id);
    /** A part as it shows (null: not at all), and its look. */
    const part = (el: TElem, g: Fmt): { el: TElem; f: Fmt } | null => {
      const decls = declarationsOf(el.attrs);
      const hide = hiding(el, decls);
      if (hide === "all") return null;
      return { el: hide === "contents" ? emptied(el) : el, f: fmtOf(el.tag, el.attrs, decls, g) };
    };
    for (let c = src.first; c; c = c.next) {
      if (!isElem(c)) continue;
      const p = part(c, f);
      if (!p) continue;
      if (c.tag === "caption") cell(t, "caption", p.el, p.f, depth + 1);
      if (!SECTIONS.has(c.tag)) continue;
      const section: Elem = { tag: c.tag, attrs: "", kids: [] };
      t.kids.push(section);
      for (let r = p.el.first; r; r = r.next) {
        const q = isElem(r) && r.tag === "tr" ? part(r, p.f) : null;
        if (!q) continue;
        const tr: Elem = { tag: "tr", attrs: "", kids: [] };
        section.kids.push(tr);
        for (let d = q.el.first; d; d = d.next) {
          if (!isElem(d) || (d.tag !== "td" && d.tag !== "th")) continue;
          const k = part(d, q.f);
          if (k) cell(tr, d.tag, k.el, k.f, depth + 3);
        }
      }
    }
  };
  /** The marker type what's open passes on (CSS's inheritance): the
      nearest list's or item's, or a page's own, disc. */
  const inherited = () => {
    for (let k = boxes.length - 1; k >= 0; k--) if (boxes[k].marker !== undefined) return boxes[k].marker as string;
    return "disc";
  };
  /** An item; one that's in no list gets one (a browser shows its marker).
      `empty`: hidden="until-found" (counted, its marker not drawn); `drop`:
      as walk's. */
  const item = (src: TElem, f: Fmt, decls: Array<[string, string]>, depth: number, empty: boolean, drop: boolean) => {
    let loose: Box | null = null;
    const b = blockPlace();
    if (b.kind !== "list") {
      const last = b.kids[b.kids.length - 1];
      let ul = last && "kids" in last && last.loose ? last : null;
      if (!ul) {
        ul = { tag: "ul", attrs: "", kids: [], loose: true };
        b.kids.push(ul);
      }
      loose = newBox(ul, ul.kids, "list");
      loose.marker = "disc";
      boxes.push(loose);
    }
    // Its marker is its list's unless its own differs. An item a style lays
    // out as a block or on a line has none, and its list doesn't count it.
    const layout = itemLayout(decls);
    const listType = (loose ?? b).marker ?? "disc";
    const set = ownMarker(src.tag, src.attrs, decls);
    const type = set && set !== "inherit" ? set : listType;
    const drawn = layout === "item" && !empty && type !== "none";
    const cls =
      layout === "block" ? ' class="not-item"'
      : layout === "line" ? ' class="line-item"'
      : !drawn ? (listType === "none" ? "" : ' class="no-marker"')
      : type !== listType ? markerAttr(type)
      : "";
    const nb = open("li", cls + keptAttrs("li", src.attrs), "flow");
    nb.marker = type;
    const li = nb.el as Elem;
    li.counted = layout === "item";
    li.marker = drawn;
    noteId(src);
    walk(src, f, depth, drop);
    close(loose ?? nb);
  };

  /** `drop`: the box what's in `el` is laid out in draws no text of only
      white space (dropsSpace). */
  const walk = (el: TElem, f: Fmt, depth: number, drop = false) => {
    for (let c = el.first; c; c = c.next) {
      if (isElem(c)) visit(c, f, depth + 1, drop);
      else if (!(drop && spaceOnly(c.raw))) textRun(c.raw, f);
    }
  };
  const visit = (node: TElem, f: Fmt, depth: number, drop = false) => {
    if (depth > MAX_TREE_DEPTH || SKIP.has(node.tag)) return;
    const decls = declarationsOf(node.attrs);
    const hide = hiding(node, decls);
    if (hide === "all") return;
    const el = hide === "contents" ? emptied(node) : node;
    const g = fmtOf(el.tag, el.attrs, decls, f);
    // What's in an element without a box (contents) is in its parent's.
    const dv = displayValueOf(decls);
    const inner = dv === "contents" ? drop : dropsSpace(dv);
    const tag = own(RENAME, el.tag) ?? el.tag;
    if (tag === "img") {
      const img = imageOf(el.attrs);
      if (img) visible(img, g);
      return;
    }
    if (tag === "br") return br(g);
    if (tag === "wbr") {
      // Like spacing: only between things on a line.
      const b = top();
      if (b.kind === "root" || !b.lineOpen || b.pendingBreak) return;
      sync(b, g);
      append(b, { leaf: "wbr" });
      return;
    }
    if (tag === "hr") {
      blockPlace().kids.push({ leaf: "hr" });
      return;
    }
    if (tag === "table") return table(el, g, depth);
    const b = top();
    const display = dv === undefined ? undefined : displayOfValue(dv);
    const inLine = display === "inline" || display === "atomic" || display === "contents";
    // A paragraph, heading, quote or figure a style puts on a line isn't
    // kept: what's in it joins the line (lists and items keep their markers).
    if (BLOCK.has(tag) && !(inLine && FLATTENED.has(tag)) && !(b.kind === "line" && !b.auto)) {
      if (tag === "li") return item(el, g, decls, depth, hide === "contents", inner);
      const kind = tag === "ul" || tag === "ol" ? "list" : tag === "p" || HEADINGS.has(tag) ? "line" : "flow";
      // A list's markers: its own type, when not its kind's.
      const base = tag === "ol" ? "1" : "disc";
      const set = kind === "list" ? ownMarker(el.tag, el.attrs, decls) : "";
      const marker = set === "inherit" ? inherited() : set || base;
      const attrs = kind === "list" ? (marker === base ? "" : markerAttr(marker)) + keptAttrs(tag, el.attrs) : "";
      const nb = open(tag, attrs, kind);
      if (kind === "list") nb.marker = marker;
      noteId(el);
      walk(el, g, depth, inner);
      close(nb);
      return;
    }
    // A block that isn't kept (or one in a paragraph or heading): its own
    // paragraph, or its own lines. Its style can make it one, or not.
    const block = display === "block" ? true : inLine ? false : BLOCK.has(tag) || SEPARATOR.has(tag);
    if (block) boundary();
    noteId(el);
    walk(el, g, depth, inner);
    if (block) boundary();
  };

  walk(body, PLAIN, 0);
  return { nodes: hoist(root), links, aliases };
}

/** A table or a rule in a paragraph or heading (a browser keeps it there):
    the paragraph or heading ends before it and goes on after it. */
function hoist(list: Node[]): Node[] {
  const out: Node[] = [];
  for (const c of list) {
    if (!("kids" in c)) {
      out.push(c);
      continue;
    }
    c.kids = hoist(c.kids);
    const isBlock = (k: Node) => ("leaf" in k && k.leaf === "hr") || ("kids" in k && k.tag === "table");
    if (!(c.tag === "p" || HEADINGS.has(c.tag)) || !c.kids.some(isBlock)) {
      out.push(c);
      continue;
    }
    let part: Elem = { tag: c.tag, attrs: c.attrs, kids: [], id: c.id };
    out.push(part);
    for (const k of c.kids) {
      if (!isBlock(k)) {
        part.kids.push(k);
        continue;
      }
      out.push(k);
      part = { tag: c.tag, attrs: c.attrs, kids: [] };
      out.push(part);
    }
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* Product tokens, empties, writing out                                */
/* ------------------------------------------------------------------ */

/** A product handle as written in {{product:...}}, or null if it can't be one. */
function productHandle(raw: string): string | null {
  const handle = raw.replace(SPACES, " ").trim().toLowerCase();
  return /^[\p{L}\p{N}][\p{L}\p{N}_-]{0,254}$/u.test(handle) ? handle : null;
}

/** Plain text of `list`, line breaks as spaces. */
function flatText(list: Node[]): string {
  let s = "";
  for (const c of list) {
    if ("raw" in c) s += decodeEntities(c.raw);
    else if ("leaf" in c) s += c.leaf === "wbr" ? "" : " ";
    else if ("kids" in c) s += flatText(c.kids);
  }
  return s;
}

const hasImage = (list: Node[]): boolean => list.some((c) => "img" in c || ("kids" in c && hasImage(c.kids)));

/** Takes {{product:...}} text out of a run of text pieces (one paragraph's,
    say, across its bold and links) - again while taking one out leaves
    another ("{{{{product:a}}product:"). Whether it took any out. `reading`:
    what's left of the article's MAX_TOKEN_READING. */
function cutTokens(run: Text[], reading: { left: number }): boolean {
  let cut = false;
  for (let pass = 0; ; pass++) {
    let total = 0;
    for (const t of run) total += t.raw.length;
    reading.left -= total;
    if (!run.some((t) => t.raw.includes("{") || (t.raw.includes("&") && decodeRefs(t.raw).includes("{")))) return cut;
    if (pass >= MAX_PASSES || reading.left < 0) {
      // Tokens in tokens, or more than any real article has: no brace here
      // is shown.
      for (const t of run) t.raw = t.raw.replace(BRACES, "");
      return true;
    }
    // The run's text (zero-width characters left out), and for each of its
    // characters: which piece, and where in its raw text it came from.
    const piece = new Int32Array(total);
    const from = new Int32Array(total);
    const to = new Int32Array(total);
    const chunks: string[] = [];
    let len = 0;
    run.forEach((t, r) => {
      const raw = t.raw;
      let chunk = "";
      for (let i = 0; i < raw.length; ) {
        const ref = raw[i] === "&" ? refAt(raw, i, false) : null;
        const text = ref ? ref.text : raw[i];
        const end = ref ? ref.end : i + 1;
        for (let u = 0; u < text.length; u++) {
          if (ZERO_WIDTH_CHAR.test(text[u])) continue;
          chunk += text[u];
          piece[len] = r;
          from[len] = i;
          to[len] = end;
          len++;
        }
        i = end;
      }
      chunks.push(chunk);
    });
    const s = chunks.join("");
    const cuts: Array<Array<[number, number]>> = run.map(() => []);
    for (const m of s.matchAll(TOKEN_TEXT)) {
      const k = m.index!;
      const e = k + m[0].length - 1;
      const first = piece[k];
      const last = piece[e];
      for (let r = first; r <= last; r++) cuts[r].push([r === first ? from[k] : 0, r === last ? to[e] : run[r].raw.length]);
    }
    if (!cuts.some((c) => c.length)) return cut;
    cut = true;
    run.forEach((t, r) => {
      if (!cuts[r].length) return;
      let kept = "";
      let from = 0;
      for (const [a, b] of cuts[r]) {
        // What's left before a cut keeps its meaning ("&no" + "t" isn't "&not").
        kept += sealText(t.raw.slice(from, a));
        from = b;
      }
      t.raw = kept + t.raw.slice(from);
    });
  }
}

/** Takes {{product:...}} text out of `list`: across the inline elements in
    it, each block in it on its own. Whether it took any text out. */
function stripTokens(list: Node[], reading: { left: number }): boolean {
  let cut = false;
  let run: Text[] = [];
  const done = () => {
    if (run.length && cutTokens(run, reading)) cut = true;
    run = [];
  };
  const walk = (nodes: Node[]) => {
    for (const c of nodes) {
      if ("raw" in c) run.push(c);
      else if ("img" in c) c.alt = stripProductTokens(c.alt.replace(ZERO_WIDTH, "")).replace(SPACES, " ").trim();
      else if ("kids" in c) {
        if (INLINE.has(c.tag)) walk(c.kids);
        else {
          done();
          if (stripTokens(c.kids, reading)) cut = true;
        }
      } else if (c.leaf === "hr") done();
    }
  };
  walk(list);
  done();
  return cut;
}

/** `list` without what shows nothing: empty paragraphs, items, lists,
    headings, tables; an empty link or bold goes, its spaces stay. A table's
    rows and cells stay, for its shape. A block that goes still ended a line
    (a browser puts what follows it on a new one, even when the block is
    empty): a line break takes its place. `first`: the body as written (not
    yet with any token taken out). */
function prune(list: Node[], line: LineState = { open: false, owed: false }, shown = new WeakSet<Node>(), first = false): Node[] {
  const out: Node[] = [];
  const put = (n: Node, endsLine: boolean) => {
    if (line.owed) out.push({ leaf: "br", soft: true });
    out.push(n);
    line.owed = false;
    line.open = !endsLine;
  };
  /** Whether `k` (pruned already) shows anything - text, an image, a rule:
      `shown` has each text that does and each element with one in it, so
      no text is read more than once. */
  const lit = (k: Node) => ("img" in k ? true : "leaf" in k ? k.leaf === "hr" : shown.has(k));
  for (const c of list) {
    if ("raw" in c) {
      if (!c.raw) continue;
      if (showsText(c.raw)) {
        shown.add(c);
        put(c, false);
      } else out.push(c); // spacing
    } else if ("img" in c) put(c, false);
    else if ("leaf" in c) {
      if (c.leaf === "hr") {
        out.push(c);
        line.open = line.owed = false;
      } else if (c.leaf === "wbr") out.push(c);
      else if (c.soft) line.owed ||= line.open;
      else put(c, true);
    } else if (INLINE.has(c.tag)) {
      // On the same line as what's around it.
      c.kids = prune(c.kids, line, shown, first);
      if (c.kids.some(lit)) {
        shown.add(c);
        out.push(c);
      } else for (const k of c.kids) out.push(k);
    } else {
      c.kids = prune(c.kids, undefined, shown, first);
      trimBreak(c.kids);
      let showing = c.kids.some(lit);
      // An item empty as written stays, as a browser draws it: its list
      // counts it, and its marker shows. One a token's going emptied goes
      // (what was either side of it can meet: a token, also taken out).
      const blank = !!c.counted && !showing && (first || !!c.blank);
      if (blank) {
        c.blank = true;
        showing = !!c.marker;
      }
      if (showing) shown.add(c);
      if (TABLE_SHAPE.has(c.tag) || blank || showing) {
        out.push(c);
        line.open = line.owed = false;
      } else line.owed ||= line.open;
    }
  }
  return out;
}

interface LineState {
  /** Something shows on the line so far (since the last block or break). */
  open: boolean;
  /** A block ended it since: a break before what shows next. */
  owed: boolean;
}

/** A line break that ends a block shows nothing (a browser draws no line
    after it): it goes. */
function trimBreak(list: Node[]) {
  const last = list[list.length - 1];
  if (!last) return;
  if ("leaf" in last && last.leaf === "br") list.pop();
  else if ("kids" in last && INLINE.has(last.tag)) trimBreak(last.kids);
}

/** The ids in `list` (what an in-page link can still go to). */
function idsIn(list: Node[], out = new Set<string>()): Set<string> {
  for (const c of list) {
    if (!("kids" in c)) continue;
    if (c.id) out.add(c.id);
    idsIn(c.kids, out);
  }
  return out;
}

function imageHtml(img: Img, eager: boolean): string {
  let tag = `<img src="${attr(img.cdn ? shopifyImg(img.src, 1200) : img.src)}"`;
  if (img.cdn) tag += ` srcset="${attr(shopifySrcSet(img.src, 2000))}" sizes="${COLUMN_SIZES}"`;
  tag += ` alt="${attr(img.alt)}"`;
  if (img.width && img.height) tag += ` width="${img.width}" height="${img.height}"`;
  tag += eager ? ` loading="eager" fetchpriority="high"` : ` loading="lazy"`;
  return `${tag} decoding="async">`;
}

/** The images written so far: shown, tried, and their characters. */
interface Images {
  eager: boolean;
  seen: number;
  tried: number;
  chars: number;
}

function html(list: Node[], images: Images): string {
  let out = "";
  for (const c of list) {
    if ("raw" in c) out += textOut(c.raw);
    else if ("img" in c) {
      // Each is written in several sizes: past MAX_IMAGES, or
      // MAX_IMAGE_CHARS of them, they're left out.
      if (images.tried++ >= MAX_IMAGES) continue;
      const tag = imageHtml(c, images.eager && images.seen === 0);
      if (images.chars + tag.length > MAX_IMAGE_CHARS) continue;
      images.chars += tag.length;
      images.seen++;
      out += tag;
    } else if ("leaf" in c) out += `<${c.leaf}>`;
    else if (c.tag === "a" && !c.attrs) out += html(c.kids, images); // an in-page link to nothing kept
    else {
      const id = c.id ? ` id="${attr(c.id)}"` : "";
      if (c.tag === "table") out += `<div class="article-table"><table${id}>${html(c.kids, images)}</table></div>`;
      else out += `<${c.tag}${id}${c.attrs}>${html(c.kids, images)}</${c.tag}>`;
    }
  }
  return out;
}

/** Shopify's article HTML -> the page's body. */
export function articleBody(contentHtml: string, opts: { eagerFirstImage?: boolean } = {}): ArticleBody {
  // As a browser reads it: no NULs, line breaks as "\n" (MAX_BODY_CHARS of it).
  const source = capped(contentHtml).replace(/\u0000/g, "").replace(/\r\n?/g, "\n");
  const { nodes, links, aliases } = writeOut(buildTree(dropContainers(tokenize(source)), decodeEntities, MAX_DEPTH));

  type Item = { node: Node } | { handle: string };
  const items: Item[] = [];
  const seen = new Set<string>();
  const reading = { left: MAX_TOKEN_READING };
  for (const node of nodes) {
    if ("kids" in node && node.tag === "p" && !hasImage(node.kids)) {
      const text = flatText(node.kids).replace(ZERO_WIDTH, "");
      if (ONLY_TOKENS.test(text)) {
        for (const m of text.matchAll(EACH_TOKEN)) {
          const handle = productHandle(m[1]);
          // An unusable handle, or one past the limit: its slot shows nothing.
          if (handle && (seen.has(handle) || seen.size < MAX_ARTICLE_PRODUCTS)) {
            seen.add(handle);
            items.push({ handle });
          }
        }
        continue;
      }
    }
    // Taking a token out can empty an item between two halves of another
    // ("{{<li>{{product:a}}</li>product:b}}"): it goes, and they meet. So
    // again until none is left (each round takes text out, so it ends).
    let kept = prune([node], undefined, undefined, true);
    for (let round = 0; stripTokens(kept, reading); round++) {
      kept = prune(kept);
      if (round >= MAX_PASSES) {
        kept = []; // past any real article; never show a token
        break;
      }
    }
    for (const k of kept) items.push({ node: k });
  }

  // In-page links go to the block their target is in, if it's still there;
  // to nothing, their text stays unlinked ("#" and "#top": the page's top).
  const present = idsIn(items.flatMap((item) => ("node" in item ? [item.node] : [])));
  // Once per address: a link around many blocks is one in each.
  const targets = new Map<string, string | undefined>();
  for (const a of links) {
    const frag = a.frag ?? "";
    if (!targets.has(frag)) {
      const found = fragmentNames(frag)
        .map((n) => aliases.get(n))
        .find((v) => v !== undefined && present.has(v));
      targets.set(frag, found);
    }
    const id = targets.get(frag);
    if (id) a.attrs = ` href="#${attr(id)}"`;
    else if (frag === "" || frag.toLowerCase() === "top") a.attrs = ` href="#${attr(frag)}"`;
  }

  const images: Images = { eager: !!opts.eagerFirstImage, seen: 0, tried: 0, chars: 0 };
  const segments: BodySegment[] = [];
  for (const item of items) {
    const prev = segments[segments.length - 1];
    if ("handle" in item) {
      // The same product twice in a row is one card.
      if (prev?.kind === "products") {
        if (!prev.handles.includes(item.handle)) prev.handles.push(item.handle);
      } else segments.push({ kind: "products", handles: [item.handle] });
    } else {
      const out = html([item.node], images);
      if (prev?.kind === "html") prev.html += `\n${out}`;
      else segments.push({ kind: "html", html: out });
    }
  }
  const text = plainText(
    segments
      .filter((s): s is Extract<BodySegment, { kind: "html" }> => s.kind === "html")
      .map((s) => s.html)
      .join("\n"),
  );
  return { segments, handles: [...seen], text };
}

/** The first MAX_BODY_CHARS of an article's HTML (not half an emoji). */
function capped(contentHtml: unknown): string {
  const s = String(contentHtml ?? "");
  if (s.length <= MAX_BODY_CHARS) return s;
  const last = s.charCodeAt(MAX_BODY_CHARS - 1);
  return s.slice(0, last >= 0xd800 && last <= 0xdbff ? MAX_BODY_CHARS - 1 : MAX_BODY_CHARS);
}

/** HTML's text, roughly: each tag a space (one pass, whatever the input). */
function tagsOut(html: string): string {
  let s = "";
  for (let i = 0; ; ) {
    const lt = html.indexOf("<", i);
    if (lt < 0) return s + html.slice(i);
    s += `${html.slice(i, lt)} `;
    const gt = html.indexOf(">", lt + 1);
    if (gt < 0) return s;
    i = gt + 1;
  }
}

/** articleBody, for the page: should it ever fail on an article (it's tested
    on hostile HTML, but a page must not break on one it wasn't), the article
    is its words in one plain paragraph, {{product:...}} left out. */
export function articleBodyOrText(contentHtml: string, opts: { eagerFirstImage?: boolean } = {}): ArticleBody {
  try {
    return articleBody(contentHtml, opts);
  } catch (err) {
    console.error("[articleHtml] article shown as plain text:", err);
    try {
      return textOnlyBody(contentHtml);
    } catch {
      return { segments: [], handles: [], text: "" };
    }
  }
}

/** The fallback above. */
function textOnlyBody(contentHtml: string): ArticleBody {
  const text = cleanText(tagsOut(capped(contentHtml)));
  return { segments: text ? [{ kind: "html", html: `<p>${attr(text)}</p>` }] : [], handles: [], text };
}

/** The tree step on its own, for the tests (unused by the site, so left out
    of its build): the tree as tags and text, attributes sorted, raw-text
    elements empty. */
function treeText(el: TElem, text: (raw: string) => string): string {
  let s = "";
  for (let c = el.first; c; c = c.next) {
    if (!isElem(c)) {
      s += text(c.raw);
      continue;
    }
    const attrs = [...c.attrs]
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
      .map(([k, v]) => ` ${k}="${v.replace(/&/g, "&amp;").replace(/"/g, "&quot;")}"`)
      .join("");
    s += `<${c.tag}${attrs}>${RAW_TEXT.has(c.tag) ? "" : treeText(c, text)}</${c.tag}>`;
  }
  return s;
}

export const __test = {
  /** The tree for `input`: its text decoded, or (`raw`) as written, each
      piece between "\u0001" and "\u0002". */
  tree: (input: string, raw = false) =>
    treeText(
      buildTree(dropContainers(tokenize(input.replace(/\u0000/g, "").replace(/\r\n?/g, "\n"))), decodeEntities, MAX_DEPTH),
      raw ? (r) => `\u0001${r}\u0002` : (r) => decodeEntities(r).replace(/&/g, "&amp;").replace(/</g, "&lt;"),
    ),
  entityNames: () => Object.keys(NAMED),
  legacyNames: () => Object.keys(LEGACY),
  textOnlyBody,
  declarations,
};
