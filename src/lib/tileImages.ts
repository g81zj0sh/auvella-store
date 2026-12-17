/*
 * Collection-tile photos: the product's own model in a natural pose (hand on
 * hip, weight on one leg...) rather than standing square to the camera, as on
 * skims.com. One per product and colour, made by editing that colour's own
 * model front shot so the woman and the garment stay the same. Used ONLY by
 * the collection tile; the product page keeps its normal photos.
 *
 * v258 (ads chat, 17 Dec 2026): the four bodysuits' photos (-v4) are the same
 * shots cropped closer, head to thigh, so the bodysuit shows bigger. Under
 * new names, so no phone keeps showing an old one it has saved.
 *
 * TILE_IMAGES[handle][colour] = path under /public.
 */
export const TILE_IMAGES: Record<string, Record<string, string>> = {
  // Test product (4 Oct 2026), pending Joshua's go for the rest.
  "one-piece-shapewear-bodysuit-with-tummy-control": {
    "Black": "/tiles/one-piece-shapewear-bodysuit-with-tummy-control-black-v4.webp",
    "Nude": "/tiles/one-piece-shapewear-bodysuit-with-tummy-control-nude-v4.webp",
    "Brown": "/tiles/one-piece-shapewear-bodysuit-with-tummy-control-brown-v4.webp",
  },
  "invisible-front-buckle-strapless-bra": {
    "Black": "/tiles/invisible-front-buckle-strapless-bra-black.webp",
    "Nude": "/tiles/invisible-front-buckle-strapless-bra-nude.webp",
  },
  "high-waist-shaping-shorts-with-lace-trim": {
    "Nude": "/tiles/high-waist-shaping-shorts-with-lace-trim-nude.webp",
    "Black": "/tiles/high-waist-shaping-shorts-with-lace-trim-black.webp",
  },
  "auvella-long-sleeve-sculpting-bodysuit": {
    "Nude": "/tiles/auvella-long-sleeve-sculpting-bodysuit-nude-v2.webp",
    "Coffee": "/tiles/auvella-long-sleeve-sculpting-bodysuit-coffee-v2.webp",
    "Black": "/tiles/auvella-long-sleeve-sculpting-bodysuit-black-v2.webp",
    "White": "/tiles/auvella-long-sleeve-sculpting-bodysuit-white-v2.webp",
  },
  "auvella-seamless-comfort-bralette": {
    "Nude": "/tiles/auvella-seamless-comfort-bralette-nude.webp",
    "Black": "/tiles/auvella-seamless-comfort-bralette-black.webp",
    "Grey": "/tiles/auvella-seamless-comfort-bralette-grey.webp",
    "Brown": "/tiles/auvella-seamless-comfort-bralette-brown.webp",
  },
  "fleece-lined-drawstring-lounge-set": {
    "Black": "/tiles/fleece-lined-drawstring-lounge-set-black.webp",
    "Grey": "/tiles/fleece-lined-drawstring-lounge-set-grey.webp",
    "Pink": "/tiles/fleece-lined-drawstring-lounge-set-pink.webp",
    "White": "/tiles/fleece-lined-drawstring-lounge-set-white.webp",
  },
  "satin-cami-pajama-set": {
    "Pink": "/tiles/satin-cami-pajama-set-pink.webp",
    "Navy Blue": "/tiles/satin-cami-pajama-set-navy-blue.webp",
    "Black": "/tiles/satin-cami-pajama-set-black.webp",
    "Red": "/tiles/satin-cami-pajama-set-red.webp",
  },
  "satin-long-sleeve-pajama-set": {
    "White": "/tiles/satin-long-sleeve-pajama-set-white.webp",
    "Champagne": "/tiles/satin-long-sleeve-pajama-set-champagne.webp",
    "Berry Fuchsia": "/tiles/satin-long-sleeve-pajama-set-berry-fuchsia.webp",
    "Navy": "/tiles/satin-long-sleeve-pajama-set-navy.webp",
    "Black": "/tiles/satin-long-sleeve-pajama-set-black.webp",
  },
  "seamless-sculpt-sports-bra": {
    "Green": "/tiles/seamless-sculpt-sports-bra-green.webp",
    "Red": "/tiles/seamless-sculpt-sports-bra-red.webp",
    "Blue": "/tiles/seamless-sculpt-sports-bra-blue.webp",
    "Brown": "/tiles/seamless-sculpt-sports-bra-brown.webp",
    "Black": "/tiles/seamless-sculpt-sports-bra-black.webp",
    "Dark Grey": "/tiles/seamless-sculpt-sports-bra-dark-grey.webp",
    "Petrol Blue": "/tiles/seamless-sculpt-sports-bra-navy-blue.webp",
    "Clay": "/tiles/seamless-sculpt-sports-bra-clay.webp",
    "Plum Purple": "/tiles/seamless-sculpt-sports-bra-plum-purple.webp",
    "Cherry Red": "/tiles/seamless-sculpt-sports-bra-cherry-red.webp",
  },
  "v-neck-bodycon-mini-dress": {
    "Aqua Blue": "/tiles/v-neck-bodycon-mini-dress-aqua-blue-v2.webp",
    "Black": "/tiles/v-neck-bodycon-mini-dress-black-v2.webp",
    "Blue": "/tiles/v-neck-bodycon-mini-dress-blue-v2.webp",
  },
  "ribbed-short-sleeve-mini-dress": {
    "Brown": "/tiles/ribbed-short-sleeve-mini-dress-brown.webp",
    "Black": "/tiles/ribbed-short-sleeve-mini-dress-black.webp",
    "Dark Grey": "/tiles/ribbed-short-sleeve-mini-dress-dark-grey.webp",
    "White": "/tiles/ribbed-short-sleeve-mini-dress-white.webp",
  },
  "long-sleeve-sculpt-maxi-dress": {
    "Coffee": "/tiles/long-sleeve-sculpt-maxi-dress-coffee.webp",
    "Black": "/tiles/long-sleeve-sculpt-maxi-dress-black.webp",
    "Navy Blue": "/tiles/long-sleeve-sculpt-maxi-dress-navy-blue.webp",
  },
  "strapless-slim-fit-bodysuit": {
    "Brown": "/tiles/strapless-slim-fit-bodysuit-brown.webp",
    "White": "/tiles/strapless-slim-fit-bodysuit-white.webp",
    "Black": "/tiles/strapless-slim-fit-bodysuit-black.webp",
  },
  "cotton-lace-brief": {
    "Blue": "/tiles/cotton-lace-brief-blue-v2.webp",
    "Pink": "/tiles/cotton-lace-brief-pink-v2.webp",
    "White": "/tiles/cotton-lace-brief-white-v2.webp",
    "Black": "/tiles/cotton-lace-brief-black-v2.webp",
  },
  "long-sleeve-zip-one-piece-swimsuit": {
    "Navy Palm": "/tiles/long-sleeve-zip-one-piece-swimsuit-royal-blue.webp",
    "Wine Red": "/tiles/long-sleeve-zip-one-piece-swimsuit-wine-red.webp",
    "Light Blue": "/tiles/long-sleeve-zip-one-piece-swimsuit-light-blue.webp",
    "Green": "/tiles/long-sleeve-zip-one-piece-swimsuit-green.webp",
    "Brown": "/tiles/long-sleeve-zip-one-piece-swimsuit-brown.webp",
    "Black": "/tiles/long-sleeve-zip-one-piece-swimsuit-black.webp",
    "Print": "/tiles/long-sleeve-zip-one-piece-swimsuit-print.webp",
  },
  "high-waist-body-shaping-shorts": {
    "Nude": "/tiles/high-waist-body-shaping-shorts-nude-v2.webp",
    "Black": "/tiles/high-waist-body-shaping-shorts-black-v2.webp",
  },
  "womens-velvet-jumpsuit-long-sleeve-square-neck": {
    "Apricot": "/tiles/womens-velvet-jumpsuit-long-sleeve-squar-apricot.webp",
    "Brown": "/tiles/womens-velvet-jumpsuit-long-sleeve-squar-brown.webp",
    "White": "/tiles/womens-velvet-jumpsuit-long-sleeve-squar-white.webp",
    "Black": "/tiles/womens-velvet-jumpsuit-long-sleeve-squar-black.webp",
  },
  "strapless-tummy-control-body-shaper": {
    "White": "/tiles/strapless-tummy-control-body-shaper-white-v4.webp",
    "Coffee": "/tiles/strapless-tummy-control-body-shaper-coffee-v4.webp",
    "Nude": "/tiles/strapless-tummy-control-body-shaper-nude-v4.webp",
    "Black": "/tiles/strapless-tummy-control-body-shaper-black-v4.webp",
  },
  "lace-breathable-thong-underwear": {
    "Black Floral": "/tiles/lace-breathable-thong-underwear-black-floral-v2.webp",
    "Angora Red": "/tiles/lace-breathable-thong-underwear-angora-red-v2.webp",
    "Iris Purple": "/tiles/lace-breathable-thong-underwear-iris-purple-v2.webp",
    "Nude": "/tiles/lace-breathable-thong-underwear-nude-v2.webp",
    "Brown": "/tiles/lace-breathable-thong-underwear-brown-v2.webp",
    "White": "/tiles/lace-breathable-thong-underwear-white-v2.webp",
  },
  // v166: Skims-style re-shoot (square, flat #EEEEEE); the tile is the new
  // front shot cropped to the tile shape (v258: closer, head to thigh).
  "seamless-sculpting-bodysuit": {
    "Coffee": "/tiles/seamless-sculpting-bodysuit-coffee-v4.webp",
    "Nude": "/tiles/seamless-sculpting-bodysuit-nude-v4.webp",
    "Black": "/tiles/seamless-sculpting-bodysuit-black-v4.webp",
  },
  "slim-fit-long-sleeve-top": {
    "Nude": "/tiles/slim-fit-long-sleeve-top-nude-v2.webp",
    "Blue": "/tiles/slim-fit-long-sleeve-top-blue-v2.webp",
    "White": "/tiles/slim-fit-long-sleeve-top-white-v2.webp",
    "Light Grey": "/tiles/slim-fit-long-sleeve-top-light-grey-v2.webp",
    "Grey": "/tiles/slim-fit-long-sleeve-top-grey-v2.webp",
    "Black": "/tiles/slim-fit-long-sleeve-top-black-v2.webp",
  },
  "sleeveless-ribbed-midi-dress": {
    "Black": "/tiles/sleeveless-ribbed-midi-dress-black.webp",
    "Light Blue": "/tiles/sleeveless-ribbed-midi-dress-light-blue.webp",
    "Green": "/tiles/sleeveless-ribbed-midi-dress-green.webp",
    "Beige": "/tiles/sleeveless-ribbed-midi-dress-khaki.webp",
    "White": "/tiles/sleeveless-ribbed-midi-dress-white.webp",
  },
  "u-neck-slit-maxi-dress": {
    "White": "/tiles/u-neck-slit-maxi-dress-white.webp",
    "Haze Blue": "/tiles/u-neck-slit-maxi-dress-haze-blue.webp",
    "Baby Pink": "/tiles/u-neck-slit-maxi-dress-baby-pink.webp",
    "Brown": "/tiles/u-neck-slit-maxi-dress-brown.webp",
    "Black": "/tiles/u-neck-slit-maxi-dress-black.webp",
  },
  "off-shoulder-sculpt-midi-dress": {
    "Green": "/tiles/off-shoulder-sculpt-midi-dress-green.webp",
    "Red": "/tiles/off-shoulder-sculpt-midi-dress-red.webp",
    "Pink": "/tiles/off-shoulder-sculpt-midi-dress-pink.webp",
    "Sky Blue": "/tiles/off-shoulder-sculpt-midi-dress-sky-blue.webp",
    "Navy Blue": "/tiles/off-shoulder-sculpt-midi-dress-navy-blue.webp",
    "Apricot": "/tiles/off-shoulder-sculpt-midi-dress-apricot.webp",
    "Brown": "/tiles/off-shoulder-sculpt-midi-dress-brown.webp",
    "Black": "/tiles/off-shoulder-sculpt-midi-dress-black.webp",
  },
  "solid-colour-bikini-set": {
    "Dark Blue": "/tiles/solid-colour-bikini-set-dark-blue.webp",
    "Coffee": "/tiles/solid-colour-bikini-set-coffee.webp",
    "Peacock Blue": "/tiles/solid-colour-bikini-set-peacock-blue.webp",
    "Champagne": "/tiles/solid-colour-bikini-set-champagne.webp",
    "Lake Blue": "/tiles/solid-colour-bikini-set-lake-blue.webp",
    "Light Purple": "/tiles/solid-colour-bikini-set-light-purple.webp",
    "Dark Purple": "/tiles/solid-colour-bikini-set-dark-purple.webp",
    "Fluorescent Green": "/tiles/solid-colour-bikini-set-fluorescent-green.webp",
    "Emerald Green": "/tiles/solid-colour-bikini-set-emerald-green.webp",
    "Hot Pink": "/tiles/solid-colour-bikini-set-hot-pink.webp",
    "Royal Blue": "/tiles/solid-colour-bikini-set-royal-blue.webp",
    "Blue": "/tiles/solid-colour-bikini-set-blue.webp",
    "Orange": "/tiles/solid-colour-bikini-set-orange.webp",
    "Black": "/tiles/solid-colour-bikini-set-black.webp",
    "Pink": "/tiles/solid-colour-bikini-set-pink.webp",
    "Yellow": "/tiles/solid-colour-bikini-set-yellow.webp",
    "Apricot": "/tiles/solid-colour-bikini-set-apricot.webp",
    "Purple": "/tiles/solid-colour-bikini-set-purple.webp",
    "White": "/tiles/solid-colour-bikini-set-white.webp",
  },
  "ribbed-cut-out-one-piece-swimsuit": {
    "Red": "/tiles/ribbed-cut-out-one-piece-swimsuit-red.webp",
    "Blue": "/tiles/ribbed-cut-out-one-piece-swimsuit-blue.webp",
    "Black": "/tiles/ribbed-cut-out-one-piece-swimsuit-black.webp",
  },
  "long-sleeve-lounge-set-with-built-in-bra": {
    "Pink": "/tiles/long-sleeve-lounge-set-with-built-in-bra-pink.webp",
    "Red": "/tiles/long-sleeve-lounge-set-with-built-in-bra-red.webp",
    "Black": "/tiles/long-sleeve-lounge-set-with-built-in-bra-black.webp",
    "White": "/tiles/long-sleeve-lounge-set-with-built-in-bra-white.webp",
    "Grey": "/tiles/long-sleeve-lounge-set-with-built-in-bra-grey.webp",
  },
  "womens-tie-side-triangle-bikini-set": {
    "Blue": "/tiles/womens-tie-side-triangle-bikini-set-blue.webp",
    "Black": "/tiles/womens-tie-side-triangle-bikini-set-black.webp",
    "Red": "/tiles/womens-tie-side-triangle-bikini-set-red.webp",
    "Yellow": "/tiles/womens-tie-side-triangle-bikini-set-yellow.webp",
    "Pink": "/tiles/womens-tie-side-triangle-bikini-set-pink.webp",
    "White": "/tiles/womens-tie-side-triangle-bikini-set-white.webp",
  },
  "womens-high-waisted-ruched-bikini-bottoms": {
    "Leopard Print": "/tiles/womens-high-waisted-ruched-bikini-bottom-leopard-print.webp",
    "Petrol Blue": "/tiles/womens-high-waisted-ruched-bikini-bottom-royal-blue.webp",
    "Hot Pink": "/tiles/womens-high-waisted-ruched-bikini-bottom-glitter.webp",
    "White": "/tiles/womens-high-waisted-ruched-bikini-bottom-white.webp",
    "Army Green": "/tiles/womens-high-waisted-ruched-bikini-bottom-army-green.webp",
    "Deep Red": "/tiles/womens-high-waisted-ruched-bikini-bottom-deep-red.webp",
    "Turquoise": "/tiles/womens-high-waisted-ruched-bikini-bottom-sky-blue.webp",
    "Orange": "/tiles/womens-high-waisted-ruched-bikini-bottom-orange.webp",
    "Black": "/tiles/womens-high-waisted-ruched-bikini-bottom-black.webp",
  },
  "satin-tie-waist-robe": {
    "Berry": "/tiles/satin-tie-waist-robe-berry-v2.webp",
    "Champagne": "/tiles/satin-tie-waist-robe-champagne-v2.webp",
    "Blush Pink": "/tiles/satin-tie-waist-robe-blush-pink-v2.webp",
    "Wine Red": "/tiles/satin-tie-waist-robe-wine-red-v2.webp",
    "Silver Grey": "/tiles/satin-tie-waist-robe-silver-grey-v2.webp",
    "Champagne Gold": "/tiles/satin-tie-waist-robe-champagne-gold-v2.webp",
    "Champagne Yellow": "/tiles/satin-tie-waist-robe-champagne-yellow-v2.webp",
    "Sunset Red": "/tiles/satin-tie-waist-robe-sunset-red-v2.webp",
    "Watermelon Red": "/tiles/satin-tie-waist-robe-watermelon-red-v2.webp",
  },
  "seamless-shaping-long-sleeve-bodysuit": {
    "Medium Brown": "/tiles/seamless-shaping-long-sleeve-bodysuit-medium-brown-v4.webp",
    "Rose Pink": "/tiles/seamless-shaping-long-sleeve-bodysuit-rose-pink-v4.webp",
    "Bright Red": "/tiles/seamless-shaping-long-sleeve-bodysuit-bright-red-v4.webp",
    "Brown": "/tiles/seamless-shaping-long-sleeve-bodysuit-brown-v4.webp",
    "Nude": "/tiles/seamless-shaping-long-sleeve-bodysuit-nude-v4.webp",
    "Black": "/tiles/seamless-shaping-long-sleeve-bodysuit-black-v4.webp",
  },
  "womens-high-waisted-breathable-traceless-thong-panties": {
    "Scarlet": "/tiles/womens-high-waisted-breathable-traceless-thong-panties-scarlet-v2.webp",
    "Coffee": "/tiles/womens-high-waisted-breathable-traceless-thong-panties-coffee-v2.webp",
    "Clay": "/tiles/womens-high-waisted-breathable-traceless-thong-panties-clay-v2.webp",
    "White": "/tiles/womens-high-waisted-breathable-traceless-thong-panties-white-v2.webp",
    "Black": "/tiles/womens-high-waisted-breathable-traceless-thong-panties-black-v2.webp",
  },
  "maternity-nursing-bra-front-opening-push-up": {
    "White": "/tiles/maternity-nursing-bra-front-opening-push-up-white-v2.webp",
    "Burgundy": "/tiles/maternity-nursing-bra-front-opening-push-up-burgundy-v2.webp",
    "Basic Pink": "/tiles/maternity-nursing-bra-front-opening-push-up-basic-pink-v2.webp",
    "Mocha": "/tiles/maternity-nursing-bra-front-opening-push-up-mocha-v2.webp",
    "Chocolate": "/tiles/maternity-nursing-bra-front-opening-push-up-chocolate-v2.webp",
    "Taupe": "/tiles/maternity-nursing-bra-front-opening-push-up-taupe-v2.webp",
    "Light Nude": "/tiles/maternity-nursing-bra-front-opening-push-up-light-nude-v2.webp",
    "Rouge": "/tiles/maternity-nursing-bra-front-opening-push-up-rouge-v2.webp",
    "Light Brown": "/tiles/maternity-nursing-bra-front-opening-push-up-light-brown-v2.webp",
    "Light Pink": "/tiles/maternity-nursing-bra-front-opening-push-up-light-pink-v2.webp",
    "Dusty Rose": "/tiles/maternity-nursing-bra-front-opening-push-up-dusty-rose-v2.webp",
    "Grey": "/tiles/maternity-nursing-bra-front-opening-push-up-grey-v2.webp",
    "Nude": "/tiles/maternity-nursing-bra-front-opening-push-up-nude-v2.webp",
    "Black": "/tiles/maternity-nursing-bra-front-opening-push-up-black-v2.webp",
  },
  "womens-swimwear": {
    "Sky Blue": "/tiles/womens-swimwear-sky-blue.webp",
    "Light Grey": "/tiles/womens-swimwear-light-grey.webp",
    "Dark Grey": "/tiles/womens-swimwear-dark-grey.webp",
    "Coffee": "/tiles/womens-swimwear-coffee.webp",
    "Fruit Green": "/tiles/womens-swimwear-fruit-green.webp",
    "Fluorescent Green": "/tiles/womens-swimwear-fluorescent-green.webp",
    "Watermelon Red": "/tiles/womens-swimwear-watermelon-red.webp",
    "Deep Purple": "/tiles/womens-swimwear-deep-purple.webp",
    "Lotus Pink": "/tiles/womens-swimwear-lotus-pink.webp",
    "Dark Green": "/tiles/womens-swimwear-dark-green.webp",
    "Orange": "/tiles/womens-swimwear-orange.webp",
    "Military Green": "/tiles/womens-swimwear-military-green.webp",
    "Black": "/tiles/womens-swimwear-black.webp",
    "Lake Blue": "/tiles/womens-swimwear-lake-blue.webp",
    "Red": "/tiles/womens-swimwear-red.webp",
    "Yellow": "/tiles/womens-swimwear-yellow.webp",
    "Pink": "/tiles/womens-swimwear-pink.webp",
    "Beige": "/tiles/womens-swimwear-beige.webp",
  },
  "lace-scoop-bralette-comfortable-seamless-underwear": {
    "Black Floral": "/tiles/lace-scoop-bralette-comfortable-seamless-underwear-black-floral-v2.webp",
    "Purple": "/tiles/lace-scoop-bralette-comfortable-seamless-underwear-purple-v2.webp",
    "Angora Red": "/tiles/lace-scoop-bralette-comfortable-seamless-underwear-angora-red-v2.webp",
    "Black": "/tiles/lace-scoop-bralette-comfortable-seamless-underwear-black-v2.webp",
    "Brown": "/tiles/lace-scoop-bralette-comfortable-seamless-underwear-brown-v2.webp",
    "Chinese Red": "/tiles/lace-scoop-bralette-comfortable-seamless-underwear-chinese-red-v2.webp",
    "Dream Blue": "/tiles/lace-scoop-bralette-comfortable-seamless-underwear-dream-blue-v2.webp",
    "Pink": "/tiles/lace-scoop-bralette-comfortable-seamless-underwear-pink-v2.webp",
    "Nude": "/tiles/lace-scoop-bralette-comfortable-seamless-underwear-nude-v2.webp",
  },
  "womens-one-piece-diamond-swimsuit": {
    "Black": "/tiles/womens-one-piece-diamond-swimsuit-black.webp",
    "Pink": "/tiles/womens-one-piece-diamond-swimsuit-pink.webp",
  },
  "womens-two-piece-swimsuit": {
    "Green": "/tiles/womens-two-piece-swimsuit-green.webp",
    "Black": "/tiles/womens-two-piece-swimsuit-black.webp",
    "Red": "/tiles/womens-two-piece-swimsuit-red.webp",
    "White": "/tiles/womens-two-piece-swimsuit-white.webp",
  },
  "womens-lace-long-sleeve-dress": {
    "Wine Red": "/tiles/womens-lace-long-sleeve-dress-wine-red.webp",
    "Black": "/tiles/womens-lace-long-sleeve-dress-black.webp",
    "White": "/tiles/womens-lace-long-sleeve-dress-white.webp",
  },
  "jelly-cup-multi-way-strapless-bra": {
    "Dark Brown Leopard": "/tiles/jelly-cup-multi-way-strapless-bra-dark-brown-leopard-v2.webp",
    "Pink Leopard": "/tiles/jelly-cup-multi-way-strapless-bra-pink-leopard-v2.webp",
    "White": "/tiles/jelly-cup-multi-way-strapless-bra-white-v2.webp",
    "Brown": "/tiles/jelly-cup-multi-way-strapless-bra-brown-v2.webp",
    "Nude": "/tiles/jelly-cup-multi-way-strapless-bra-nude-v2.webp",
    "Black": "/tiles/jelly-cup-multi-way-strapless-bra-black-v2.webp",
  },
  "waist-shaping-fitness-body-shaper": {
    "Nude": "/tiles/waist-shaping-fitness-body-shaper-nude-v2.webp",
    "Pink": "/tiles/waist-shaping-fitness-body-shaper-pink-v2.webp",
    "Black": "/tiles/waist-shaping-fitness-body-shaper-black-v2.webp",
  },
  "high-waisted-tummy-control-shaping-pants": {
    "Mint": "/tiles/high-waisted-tummy-control-shaping-pants-mint-v2.webp",
    "Nude": "/tiles/high-waisted-tummy-control-shaping-pants-nude-v2.webp",
    "Black": "/tiles/high-waisted-tummy-control-shaping-pants-black-v2.webp",
  },
  "women-asymmetric-long-sleeve-t-shirt-and-wide-leg-pants-set": {
    "Off-White": "/tiles/women-asymmetric-long-sleeve-t-shirt-and-wide-leg-pants-set-off-white-v2.webp",
    "Navy Blue": "/tiles/women-asymmetric-long-sleeve-t-shirt-and-wide-leg-pants-set-navy-blue-v2.webp",
    "Khaki": "/tiles/women-asymmetric-long-sleeve-t-shirt-and-wide-leg-pants-set-khaki-v2.webp",
    "Grey": "/tiles/women-asymmetric-long-sleeve-t-shirt-and-wide-leg-pants-set-grey-v2.webp",
    "Dark Grey": "/tiles/women-asymmetric-long-sleeve-t-shirt-and-wide-leg-pants-set-dark-grey-v2.webp",
    "Dark Green": "/tiles/women-asymmetric-long-sleeve-t-shirt-and-wide-leg-pants-set-dark-green-v2.webp",
    "Brick Red": "/tiles/women-asymmetric-long-sleeve-t-shirt-and-wide-leg-pants-set-brick-red-v2.webp",
    "Black": "/tiles/women-asymmetric-long-sleeve-t-shirt-and-wide-leg-pants-set-black-v2.webp",
  },
  "seamless-tummy-control-body-shaper-cami": {
    "Blue": "/tiles/seamless-tummy-control-body-shaper-cami-blue-v2.webp",
    "Pink": "/tiles/seamless-tummy-control-body-shaper-cami-pink-v2.webp",
    "Brown": "/tiles/seamless-tummy-control-body-shaper-cami-brown-v2.webp",
    "Nude": "/tiles/seamless-tummy-control-body-shaper-cami-nude-v2.webp",
    "White": "/tiles/seamless-tummy-control-body-shaper-cami-white-v2.webp",
    "Black": "/tiles/seamless-tummy-control-body-shaper-cami-black-v2.webp",
  },
  "womens-menstrual-period-panties": {
    "Silver Grey": "/tiles/womens-menstrual-period-panties-silver-grey-v2.webp",
    "Apricot": "/tiles/womens-menstrual-period-panties-apricot-v2.webp",
    "Denim Blue": "/tiles/womens-menstrual-period-panties-denim-blue-v2.webp",
    "Watermelon Red": "/tiles/womens-menstrual-period-panties-watermelon-red-v2.webp",
    "Black": "/tiles/womens-menstrual-period-panties-black-v2.webp",
  },
  "seamless-support-bra-with-tummy-control": {
    "Black": "/tiles/seamless-support-bra-with-tummy-control-black-v2.webp",
    "Enchanted Red": "/tiles/seamless-support-bra-with-tummy-control-enchanted-red-v2.webp",
    "Light Green": "/tiles/seamless-support-bra-with-tummy-control-light-green-v2.webp",
    "Light Brown": "/tiles/seamless-support-bra-with-tummy-control-light-brown-v2.webp",
    "Nude": "/tiles/seamless-support-bra-with-tummy-control-nude-v2.webp",
  },
  "women-waist-training-compression-garment": {
    "Black": "/tiles/women-waist-training-compression-garment-black.webp",
  },
  "cowl-neck-lace-up-back-mini-dress": {
    "White": "/tiles/cowl-neck-lace-up-mini-dress-white.webp",
    "Black": "/tiles/cowl-neck-lace-up-mini-dress-black.webp",
    "Burgundy": "/tiles/cowl-neck-lace-up-mini-dress-burgundy.webp",
  },
  "thick-rib-knit-lounge-set": {
    "Blue": "/tiles/thick-rib-knit-lounge-set-blue.webp",
    "Oatmeal": "/tiles/thick-rib-knit-lounge-set-oatmeal.webp",
    "Grey": "/tiles/thick-rib-knit-lounge-set-grey.webp",
    "Black": "/tiles/thick-rib-knit-lounge-set-black.webp",
  },
};

/*
 * The colour a product's tile opens on, where it isn't the first colour
 * (Joshua, 12 Oct 2026: grids were mostly black and nude; on skims.com the
 * colours change as you scroll). Chosen per collection so a row rarely
 * shows two of the same hue, and only where the colour has its own tile
 * photo and stock. Neutral-only products and the hero shapewear pieces keep
 * their first colour. The tile falls back to the first colour if the one
 * named here sells out. That colour leads the tile's swatch row, and
 * tapping the tile opens the product page on it.
 */
export const TILE_DEFAULT_COLOUR: Record<string, string> = {
  // Shapewear
  "seamless-support-bra-with-tummy-control": "Enchanted Red",
  "seamless-tummy-control-body-shaper-cami": "Blue",
  "high-waisted-tummy-control-shaping-pants": "Mint",
  "seamless-shaping-long-sleeve-bodysuit": "Rose Pink",
  "seamless-sculpting-bodysuit": "Coffee",
  // Bras and underwear
  "womens-menstrual-period-panties": "Denim Blue",
  "cotton-lace-brief": "Pink",
  // Lounge and sleep
  "women-asymmetric-long-sleeve-t-shirt-and-wide-leg-pants-set": "Dark Green",
  "slim-fit-long-sleeve-top": "Blue",
  "fleece-lined-drawstring-lounge-set": "Pink",
  "thick-rib-knit-lounge-set": "Oatmeal",
  // Dresses
  "cowl-neck-lace-up-back-mini-dress": "Burgundy",
  "off-shoulder-sculpt-midi-dress": "Green",
  "u-neck-slit-maxi-dress": "Baby Pink",
  // Swim
  "womens-two-piece-swimsuit": "Red",
  "womens-swimwear": "Sky Blue",
  "womens-high-waisted-ruched-bikini-bottoms": "Orange",
  "ribbed-cut-out-one-piece-swimsuit": "Blue",
  "solid-colour-bikini-set": "Hot Pink",
};
