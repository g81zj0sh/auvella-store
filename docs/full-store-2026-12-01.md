# Full store save point — 1 December 2026

On 1 December 2026 the store was focused on bodysuits plus two "fixes", the
Stick-On Push-Up Bra and Lift Tape (release v246). Everything else was
**unlisted** in Shopify, not deleted, and taken off the site. This file lists
what came off the site, where it lived, and how to bring each piece back.

## The save point

- Git tag **`full-store-2026-12-01`** is commit `baa29443` — v245, "Smooth gift
  unlock, tap a locked gift, creator star ratings" — the last live version of
  the full store.
- Any file below can be copied back from the tag:
  `https://github.com/g81zj0sh/auvella-store/blob/full-store-2026-12-01/<path>`
  (or `git checkout full-store-2026-12-01 -- <path>`).
- To undo v246 in one go: revert its commit on `main` (the pull request's
  Revert button), then set the 42 products below back to Active in Shopify.

## What v246 added (the switches)

| What | Where |
|---|---|
| The focus: `FOCUS_COLLECTION` (bodysuits), `FIXES`, `SHOP_LINKS` (the menu's three links), `focusCollectionRedirect` | `src/lib/focusStore.ts` |
| `focusBodysuitsQuery` (the Bodysuits collection, the pool for every recommendation row), `fetchFixes` | `src/lib/focusProducts.ts` |
| 302 for every `/collections/<handle>` except bodysuits, query string kept | `src/server.ts` (after `legacyRedirect`) and the top of the loader in `src/routes/collections.$handle.tsx` (clicks inside the site) |
| A product Shopify doesn't return at all is a 302 to `/collections/bodysuits` (it was a real 404 since v188) | end of the loader in `src/routes/product.$handle.tsx` |
| v247 (owner, 1 Dec 2026): the two fixes only in "Complete the look" — not in the menu, footer, 404 page, homepage or search suggestions (`SHOP_LINKS` is just Bodysuits). v246's homepage fixes row (`FixesSection`) was taken out again; the card's `fromPrice` option it used is still there | `src/lib/focusStore.ts`, `src/routes/index.tsx`, `src/components/site/ProductCard.tsx` |

## Menu, desktop and phone — `src/components/site/Header.tsx`

Now: **Bodysuits** (`/collections/bodysuits`) only. v246 also had the
Stick-On Push-Up Bra and Lift Tape; v247 (owner) took them off — they're made
for the bodysuits and sold in "Complete the look". Logo, search, favourites,
account and bag are unchanged.

Removed (each top-level item linked to its collection):

| Menu item | Dropdown at the tag |
|---|---|
| Shapewear (`shapewear`) | All Shapewear, Bodysuits, Shorts & Waist, The Everyday Support Edit; tiles "The Everyday Support Edit — Held where it helps, free where it doesn't. The pieces we'd put in your bag first." and "Bodysuits — One continuous knit, no waistband to dig in — and an open gusset on the one-piece."; Shop by Colour chips |
| Bras (`bras`) | tile "Bras — Wide straps, wide bands, nothing that digs. Strapless that stays where you put it."; Shop by Colour chips |
| Underwear (`underwear`) | none |
| Lounge & Sleep (`loungewear-sleepwear`) | All Lounge & Sleep, Sets, Robes & Sleep; tiles "Sets — One thing to put on, nothing underneath it. The set with the bra built in." and "Robes & Sleep — For the part of the day after the bra comes off."; Shop by Colour chips |
| Dresses (`dresses`) | All Dresses, Maxi, Midi, Mini; Shop by Colour chips |
| Swim (`swim`) — out of season 1 Nov to end of Feb, so not showing on 1 Dec | All Swim, One-Piece, Bikinis & Bottoms; tiles "One-Piece — Cut to hold its line in and out of the water." and "Bikinis & Bottoms — Sets and separates."; Shop by Colour chips |
| New In (`new-in`) | none |

"Shop by Colour" chips in every panel: Black, White, Nude, Beige, Brown, Grey,
Red, Blue, Yellow, Green, Pink, Purple, each to `/collections/<item>?colour=<name>`.

Code at the tag: `NAV_ALL`, `IMG`, `swimInSeason`, `currentNav`,
`NAV_PALETTE`, `ColourColumn`, `MegaPanel`, `SimplePanel`, and the phone
menu's expandable rows (`expanded` state). To bring them back, copy those into
`Header.tsx` and map `currentNav()` instead of `SHOP_LINKS` in both menus.

## Homepage, top to bottom — `src/routes/index.tsx`

Kept: announcement bar, hero ("Built for the day, not the photo."), "The Daily
Rotation" December slide, trust bar, "Start with the essentials", "Real
try-ons", the scrolling bar, the brand quote. v246 added a "The fixes" row
after "Real try-ons" (the bra and the tape); v247 (owner) removed it again.

Removed or changed:

| What | Linked to | Code at the tag |
|---|---|---|
| Hero line "Shapewear, bras and lounge built to hold where it helps and stay put all day." (now "Bodysuits built to hold where it helps and stay put all day.", `HERO_LINE`) | — | hero, first slide |
| Hero button "Shop Best Sellers" | `/collections/everyday-support-edit` | hero |
| Hero button "Explore Sleep & Lounge" | scrolled to `#sleep` | hero (used `smoothScrollToId`) |
| Hero line "Loved by women for everyday comfort, sculpting support and elevated softness." | — | hero |
| Page description "Shapewear, bras and lounge built to hold where it helps and stay put all day. Our shapewear runs S–4XL." (now `HERO_LINE`) | — | `head` |
| Two-panel split (`#bestsellers`): "The Everyday Support Edit — Holds where it helps. No roll-down, no digging, no adjusting." and "Shapewear — Holds where it helps. Nowhere else." | `everyday-support-edit`, `shapewear` | "SECTION 2"; images `src/assets/home/bestsellers-v1.webp`, `src/assets/home/shapewear-v7.webp` |
| Category row (`#sleep`, what "Explore Sleep & Lounge" pointed at): Bodysuits, Lounge & Sleep, Bras, Dresses | `bodysuits`, `loungewear-sleepwear`, `bras`, `dresses` | "SECTION 3"; editorial images via `lib/editorialImages` |
| Banner "MADE FOR YOUR BODY — Stays put. Doesn't dig. Disappears under white." with "Shop Now" | `shapewear` | "SECTION 4", `BannerVideo`; video `src/assets/media/made-for-your-body.mp4` |
| Second category row: Sets, Shorts & Waist, Robes & Sleep, New Arrivals | `sets`, `shorts-and-waist`, `robes-and-sleep`, `new-in` | "SECTION 5" |
| "The Auvella Edit" lookbook: 9 photos with "Shop This Look" | Tummy Control Sculpting Bodysuit (×2), Long Sleeve Zip-Front Swimsuit, Ice Silk High-Waist Shaping Shorts, Satin Tie-Waist Robe, Strapless Tummy Control Bodysuit, Tie-Side Triangle Bikini Set, Open-Back Sculpting Bodysuit, Long Sleeve Sculpting Bodysuit | "SECTION 7", `UgcStrip`, `ugcItems`, `lookAlt`; photos `src/assets/ugc/` |
| Scrolling bar "NEW DROPS WEEKLY" | — | `MarqueeStrip` |

Helpers that went with them: `Panel`, `PanelCaption`, `SmallPanelCaption`,
`PANEL_IMG`, `useVideoInView`. The image and video files are all still in
`src/assets`. To bring a section back, copy its JSX from `Index()` at the tag
plus the helpers and imports it uses.

## Footer — `src/components/site/Footer.tsx`

"More" now: Bodysuits, About Us, Size Guide (v246 also had the bra and the
tape; v247 took them off).
Removed: Shapewear, Bras, Lounge & Sleep, Dresses, Swim, New In (the
`shopLinks` list at the tag). Help, newsletter, social icons and policy links
are unchanged.

## Other links and rows that changed

| Where | Before (at the tag) | Now | File |
|---|---|---|---|
| 404 page | Shop all, Shapewear, Bras | Bodysuits (the menu's links) | `src/routes/__root.tsx` (`NOT_FOUND_LINKS`) |
| Empty bag | "Shop Best Sellers" (`everyday-support-edit`) and "New In" | "Shop Bodysuits" | `src/components/site/CartDrawer.tsx` |
| Bag, "Frequently bought together" | Shopify's recommendations | Shopify's picks among the bodysuits, then the Bodysuits collection | `CartDrawer.tsx` |
| Account | "Continue Shopping" and "Shop Best Sellers" to `everyday-support-edit` | to `bodysuits`; "Shop Bodysuits" | `src/routes/account.index.tsx` |
| Favourites, empty | "Shop Best Sellers" | "Shop Bodysuits" | `src/routes/favourites.tsx` |
| Search | suggestions Bodysuit, Shapewear, Bra, Lounge Set, Pyjamas, Thong; first four products of the catalogue before typing; "browse everything new" (`new-in`) | Bodysuit; four from the Bodysuits collection; "browse all bodysuits" | `src/components/site/SearchDrawer.tsx` |
| Product page breadcrumb | one category link worked out from the title (`inferCollection`: Dresses, Swim, Bras, Shapewear…) | "Home / Bodysuits" on bodysuits, "Home" elsewhere (`Crumbs`) | `src/routes/product.$handle.tsx` |
| Product page "We Think You'd Like" | Shopify's recommendations plus a 30-product search across the categories, bodysuits first on bodysuit pages | the Bodysuits collection | `product.$handle.tsx` (`Rail` call) |
| Product page visual search | Shopify's recommendations plus a search of the old category; "explore everything new" | recommendations among the bodysuits, then the Bodysuits collection; "explore all bodysuits" | `product.$handle.tsx` (`VisualSearchResults`) |
| Underwear bundle note | "briefs and thongs" linked to `/collections/underwear` | plain text | `product.$handle.tsx` |
| Bodysuits page | category tile row (Shapewear, Bras, Underwear, Dresses) | none | `src/routes/collections.$handle.tsx` (the `<CategoryTiles>` call; the component is still in the file) |
| sitemap.xml | every collection with products, `/collections/all`, every product, help and policy pages | homepage, `/collections/bodysuits`, its products, the two fixes, help and policy pages | `src/routes/sitemap[.]xml.tsx` |

Not changed, by the owner's choice (1 December 2026): the Body Adhesive popup
after adding the strapless or open-back bodysuits stays on, so it still offers
Body Adhesive (by direct link) once that's unlisted — `GLUE_PAIRS` in
`src/lib/glueOffer.ts`.

## Redirects now in place

- Every `/collections/<handle>` except `bodysuits` → **302** to
  `/collections/bodysuits`, same query string (`?ref=`, `?colour=`, `utm_*`):
  shapewear, everyday-support-edit, shorts-and-waist, bras, underwear,
  loungewear-sleepwear, sets, robes-and-sleep, robes, dresses, maxi-dresses,
  midi-dresses, mini-dresses, swim, bikinis, one-piece, new-in, activewear,
  accessories, sleep-accessories, warm-layers, nursing-and-maternity,
  cool-shapewear, duo-eligible, laundry-bag, all, and any other handle.
- The older permanent redirects are unchanged and now chain into the 302:
  `/collections` → `/collections/all` (301), `/pages/best-sellers` →
  `/collections/everyday-support-edit` (301), old collection handles
  (`src/lib/collectionHandles.ts`).
- `/product/<handle>` that Shopify doesn't return → 302 to `/collections/bodysuits`.
  Unlisted products still open by direct link.

## Bringing a category back

1. Shopify: set its products back to Active (the ads chat unlisted them).
2. Site: let its collection page answer again — make `focusCollectionRedirect`
   (`src/lib/focusStore.ts`) and the loader check in `collections.$handle.tsx`
   skip its handle, or remove both to bring every category back.
3. Copy its menu item, homepage sections and footer link back from the tag
   (sections above).
4. Widen the rows again if wanted: "We Think You'd Like", visual search, the
   bag's "Frequently bought together", the search suggestions and default
   grid, and the sitemap (table above).

## The products

### Staying listed (8)

- Bodysuits:
  - Seamless Long Sleeve Shaping Bodysuit (`seamless-shaping-long-sleeve-bodysuit`)
  - Open-Back Sculpting Bodysuit (`seamless-sculpting-bodysuit`)
  - Tummy Control Sculpting Bodysuit (`one-piece-shapewear-bodysuit-with-tummy-control`)
  - Strapless Tummy Control Bodysuit (`strapless-tummy-control-body-shaper`)
  - Long Sleeve Sculpting Bodysuit* (`auvella-long-sleeve-sculpting-bodysuit`)
  - Strapless Slim-Fit Bodysuit* (`strapless-slim-fit-bodysuit`)
- Fixes: Stick-On Push-Up Bra (`stick-on-push-up-bra`), Lift Tape (`lift-tape`)

\* The owner may unlist these two later.

### Unlisted by the ads chat after the deploy (42)

- Dresses (8): Cowl Neck Lace-Up Back Mini Dress (`cowl-neck-lace-up-back-mini-dress`), Lace Long Sleeve Maxi Dress (`womens-lace-long-sleeve-dress`), Long Sleeve Sculpt Maxi Dress (`long-sleeve-sculpt-maxi-dress`), Off-Shoulder Sculpt Midi Dress (`off-shoulder-sculpt-midi-dress`), Ribbed Short Sleeve Mini Dress (`ribbed-short-sleeve-mini-dress`), Sleeveless Ribbed Midi Dress (`sleeveless-ribbed-midi-dress`), U-Neck Slit Maxi Dress (`u-neck-slit-maxi-dress`), V-Neck Bodycon Mini Dress (`v-neck-bodycon-mini-dress`)
- Swim (9): Embellished Backless Swimsuit (`womens-one-piece-diamond-swimsuit`), High-Waist Ruched Bikini Bottoms (`womens-high-waisted-ruched-bikini-bottoms`), Long Sleeve Zip-Front Swimsuit (`long-sleeve-zip-one-piece-swimsuit`), Padded Bikini Set (`womens-swimwear`), Puff Sleeve Lace-Up Bikini Set (`womens-two-piece-swimsuit`), Ribbed Cut-Out Swimsuit (`ribbed-cut-out-one-piece-swimsuit`), Solid Colour Bikini Set (`solid-colour-bikini-set`), Tie-Side Triangle Bikini Set (`womens-tie-side-triangle-bikini-set`), Two-Tone Bikini Set (`womens-swimwear-1`)
- Lounge & sleep (9): Asymmetric Top & Wide Leg Trouser Set (`women-asymmetric-long-sleeve-t-shirt-and-wide-leg-pants-set`), Fleece Drawstring Lounge Set (`fleece-lined-drawstring-lounge-set`), Long Sleeve Built-In Bra Lounge Set (`long-sleeve-lounge-set-with-built-in-bra`), Satin Cami Pyjama Set (`satin-cami-pajama-set`), Satin Long Sleeve Pyjama Set (`satin-long-sleeve-pajama-set`), Satin Tie-Waist Robe (`satin-tie-waist-robe`), Silk Eye Mask (`silk-sleep-eye-mask`), Slim Fit Long Sleeve Top (`slim-fit-long-sleeve-top`), Velvet Square Neck Jumpsuit (`womens-velvet-jumpsuit-long-sleeve-square-neck`)
- Bras (6): Front-Buckle Strapless Bra (`invisible-front-buckle-strapless-bra`), Front-Opening Nursing Bra (`maternity-nursing-bra-front-opening-push-up`), Jelly Cup Multi-Way Strapless Bra (`jelly-cup-multi-way-strapless-bra`), Lace Scoop Bralette (`lace-scoop-bralette-comfortable-seamless-underwear`), Seamless Comfort Bralette (`auvella-seamless-comfort-bralette`), Seamless Sculpt Sports Bra (`seamless-sculpt-sports-bra`)
- Underwear (3): Cotton Lace Brief (`cotton-lace-brief`), Ice Silk High-Waist Thong (`womens-high-waisted-breathable-traceless-thong-panties`), Lace Thong (`lace-breathable-thong-underwear`)
- Other shapewear (6): Compression Waist Shaper (`women-waist-training-compression-garment`), High-Waist Tummy Control Shaping Shorts (`high-waisted-tummy-control-shaping-pants`), Ice Silk High-Waist Shaping Shorts (`high-waist-body-shaping-shorts`), Lace-Trim High-Waist Shaping Shorts (`high-waist-shaping-shorts-with-lace-trim`), Seamless Tummy Control Cami (`seamless-tummy-control-body-shaper-cami`), Zip-Front Waist Shaper (`waist-shaping-fitness-body-shaper`)
- Accessories (1): Body Adhesive (`body-adhesive-glue-for-clothing-security`)

Already hidden, no change: Auvella Shipping Protection and Anti-Snag
Shapewear Wash Bag (unlisted gift items), and 4 drafts (Leak-Proof Period
Briefs, Seamless Tummy Control Bra, Seamless Wireless Full Cup Bra, Thick
Rib-Knit Lounge Set).

Note: on 1 December 2026 Shopify's "bodysuits" collection also held the
Seamless Tummy Control Cami and the Zip-Front Waist Shaper (both in the 42).
The Bodysuits page lists whatever is listed in that collection, so they drop
off it once they're unlisted.
