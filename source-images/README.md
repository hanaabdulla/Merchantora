# Source images

Master files for every photograph and cutout on the site. Nothing here is served directly. `npm run images` (`scripts/images.mjs`, needs the dev dependency sharp) turns them into the responsive WebP files in `assets/img/`, then writes `photo-sizes.json` and `sprite-sizes.json`. `scripts/data.mjs` reads those two manifests, so commit them along with any change here.

## Photos (`photos/*.jpg`)

| File | Used for | Origin |
| --- | --- | --- |
| hero-origin | Homepage hero | Supplied by Merchantora |
| b-&lt;product&gt; | Product cards (homepage, products page, related products) | Cropped from one supplied set of ten bowls (same bowls, light and surface), 640 px square |
| kerala-harvest | Homepage "Merchantora approach" | Supplied by Merchantora |
| origin-harvest | Not currently used (was Sourcing CTA) | Supplied by Merchantora |
| harvest-hands | Not currently used (was Sourcing split inset) | Supplied by Merchantora |
| nutmeg-mace-macro | Homepage quality section (representative) | Supplied by Merchantora, December 2026 |
| origin-forest, origin-pepper-vine, origin-chilli-harvest, origin-collection | Sourcing "origin atlas" (representative). origin-collection is not currently used: it is a generated scene and shows spices outside the range | Supplied by Merchantora, December 2026. Masters were colour-graded once (muted saturation, slight warm shift) so the four match |
| spices-dark | Quality hero, About CTA | Supplied by Merchantora |
| basket-spread | About hero, Products CTA | Supplied by Merchantora |
| flatlay | Products hero | Supplied by Merchantora |
| pepper-green | Insights hero | Supplied by Merchantora |
| cardamom-macro | Cardamom page feature | Supplied by Merchantora |
| assortment | Quality CTA | Supplied by Merchantora |
| p-&lt;product&gt; | Product page heroes | Generated, photorealistic |
| inspection | Quality flow | Generated, photorealistic |
| processing | Packing sequence "Sort" | Generated, photorealistic |
| packing-pour | Packing sequence "Pour" | Generated, photorealistic |
| packaging-retail | Private-label hero, packing "Pack" | Generated, photorealistic |
| sealed-sacks | Packing "Seal", Private-label CTA | Generated, photorealistic |
| shipment | Export hero | Generated, photorealistic |
| warehouse | Export CTA | Generated, photorealistic |

Three older photographs were kept as WebP only and have no master here: `cardamom-hills` (Sourcing hero), `pepper-plantation` (Sourcing, Insights) and `port` (Export shipment scene). Their sizes are listed directly in `scripts/data.mjs`.

Rules every image here follows:

- No baked-in text: no logos, carrier or brand names, labels, certification marks, numbers or watermarks. All text on the site is HTML.
- No imagery that implies operations Merchantora has not confirmed, such as owned warehouses, fleets or named carriers. Packing and shipment images are representative, and the site says so where it matters.
- One subject per image. A photograph is not reused in an unrelated section.

Supplied images that were **not** used: a warehouse showing a courier brand and another company's name, a warehouse with "INDIA SPICE EXPORTS / ORGANIC" signage (an unverified claim), and a loading scene with heavy signage.

## Cutout sheets (`cutout-sheets/*.jpg`)

Whole spices photographed apart on a plain light background. `images.mjs` cuts each piece out using a threshold, morphological opening and connected components, with a soft alpha edge, and rotates elongated pieces so their long axis is horizontal. The cutouts are used for the spice objects on the products constellation, page heroes and product pages. Which pieces are used is listed in `images.mjs` (`picks`).
