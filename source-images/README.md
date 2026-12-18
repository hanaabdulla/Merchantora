# Source images

Master files for every photograph and cutout on the site. Nothing here is served directly. `npm run images` (`scripts/images.mjs`, needs the dev dependency sharp) turns them into the responsive WebP files in `assets/img/`, then writes `photo-sizes.json` and `sprite-sizes.json`. `scripts/data.mjs` reads those two manifests, so commit them along with any change here.

## Photos (`photos/*.jpg`)

| File | Used for | Origin |
| --- | --- | --- |
| origin-harvest | Journey 01 Origin, Sourcing CTA | Supplied by Merchantora |
| harvest-hands | Journey 01 inset, Sourcing split | Supplied by Merchantora |
| bowl-closeup | Homepage intro | Supplied by Merchantora |
| spices-dark | Quality hero, Journey 08, homepage and About CTAs | Supplied by Merchantora |
| basket-spread | Homepage intro, About hero, Products CTA | Supplied by Merchantora |
| flatlay | Products hero | Supplied by Merchantora |
| pepper-green | Insights hero | Supplied by Merchantora |
| cardamom-macro | Cardamom feature (home and cardamom page) | Supplied by Merchantora |
| assortment | Homepage quality reveal, Quality CTA | Supplied by Merchantora |
| p-&lt;product&gt; | One photograph per product (cards and product heroes) | Generated, photorealistic |
| inspection | Journey 03, Quality flow | Generated, photorealistic |
| processing | Journey 04, packing sequence "Sort" | Generated, photorealistic |
| packing-pour | Journey 05, packing sequence "Pour" | Generated, photorealistic |
| packaging-retail | Private-label hero and band, Journey 05 inset, packing "Pack" | Generated, photorealistic |
| sealed-sacks | Journey 06 inset, packing "Seal", Private-label CTA | Generated, photorealistic |
| shipment | Export hero, Journey 06 | Generated, photorealistic |
| warehouse | Export CTA | Generated, photorealistic |

Four older photographs were kept as WebP only and have no master here: `harvest-vine` (Journey 02), `cardamom-hills` (Sourcing hero), `pepper-plantation` (Sourcing, Insights) and `port` (Export shipment scene). Their sizes are listed directly in `scripts/data.mjs`.

Rules every image here follows:

- No baked-in text: no logos, carrier or brand names, labels, certification marks, numbers or watermarks. All text on the site is HTML.
- No imagery that implies operations Merchantora has not confirmed, such as owned warehouses, fleets or named carriers. Packing and shipment images are representative, and the site says so where it matters.
- One subject per image. A photograph is not reused in an unrelated section.

Supplied images that were **not** used: a warehouse showing a courier brand and another company's name, a warehouse with "INDIA SPICE EXPORTS / ORGANIC" signage (an unverified claim), and a loading scene with heavy signage.

## Cutout sheets (`cutout-sheets/*.jpg`)

Whole spices photographed apart on a plain light background, plus an empty woven basket. `images.mjs` cuts each piece out using a threshold, morphological opening and connected components, with a soft alpha edge. It rotates elongated pieces so their long axis is horizontal; the hero physics relies on that. Which pieces are used is listed in `images.mjs` (`picks`).

The basket produces two layers: `basket.webp` (whole) and `basket-front.webp` (only the front wall, below the inner rim ellipse `RIM`). The hero draws the spices between the two, so they fall *into* the basket. If you replace `basket.jpg`, re-measure `RIM` in `images.mjs` and keep the same values in `assets/js/scenes.js`.
