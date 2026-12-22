# Homepage hero

Status on 22 December 2026: in place on the `redesign/cinematic` branch. Not deployed.

## Idea (revised 22 December 2026)

Three heroes, one brand. Same palette, type, buttons and light; a different story on each page.

| Page | Story | Desktop | Phone |
|---|---|---|---|
| Home | The spice portfolio | A top-down arrangement of whole spices in brass bowls and loose on dark wood, placed on the right and feathered into a deep forest field; headline on the open left; eight spice names linking to their pages in the foot (1240 px and wider). Compact (86% of the screen, at most 900 px) so the next section shows | The whole arrangement on top, words in the dark below. Phones and portrait tablets use the same test (`max-width: 900px` and portrait) in the CSS and in `hero.js` |
| Quality | Precision: looking closely | A sample board: black pepper macro under a loupe that drifts (and follows the pointer), cardamom and cloves beside it; the five stages as a line under the text | Headline, then the board, then the words and buttons |
| Private Label | Packaging and presentation | Unbranded kraft pouches and glass jars on a dark green backdrop, wide across the frame; words over the backdrop on the left; the four private-label steps in the foot; "Unbranded packaging, shown for illustration" | The pouches fill the top, words below |

Photo hero motion (`assets/js/hero.js`, shared by Home and Private Label; templates in `scripts/cinema.mjs`, plates in `scripts/cinema-data.mjs`): the picture opens dark and a warm light sweeps in over 3.2 s, the camera tracks slowly sideways (Home from the right, Private Label from the left) and pushes in about 5% over half a minute, then settles; the picture dims and pushes in as the page scrolls. The headline and buttons appear at once. No chapters, tabs, particles or floating pieces. Rendered at the screen's density up to 2x within a pixel budget; drops quality on a slow device. Pause button; rests off screen; reduced motion shows the settled frame; no-WebGL, no-script and data-saver show a still (`still-*.webp` for Home, `pl-still-*.webp` for Private Label, captured with `npm run images:hero-still`).

Quality motion is CSS plus a few lines in `site.js` (the loupe): a focus pull on the sample. It stops under reduced motion.

## Photographs: December 2026 heroes

Supplied by Merchantora on 22 December 2026 (masters in `source-images/supplied/dec22/`). **To confirm: who made them and that Merchantora may use them on the website.** The cardamom picture's original file name suggests it was generated; the factory and workshop pictures show people and must not be read as Merchantora staff or premises, hence the caption. They show spices only, are not presented as Merchantora stock, and carry no place captions.

| File | Used for |
|---|---|
| `hero-spice-arrangement.png` (1254 px square) | Homepage hero (`public/assets/hero/arrangement-*`). Upscaled 2x to `source-images/hero/arrangement.jpg` (Lanczos, sharpened; compared with a MetalFX spatial upscale, which looked waxier) so it stays sharp on 2x screens |
| `collection-packaging.jpg` (1672 x 941) | Private Label hero (`public/assets/hero/packaging-*`), upscaled the same way to `source-images/hero/packaging.jpg` |
| `sorting-line.jpg`, `hands-cloves-nutmeg.jpg` | Homepage quality section, captioned "Representative image" |
| `hero-cardamom-sack.jpg` | Earlier homepage hero; built plates archived in `source-footage/hero-plates-archive/` |
| `flatlay-wood.jpg` | Not used: cinnamon dominates it |
| `pepper-macro.jpg`, `cardamom-pile.jpg`, `cloves-macro.jpg` | Quality sample board |
| `chilli-dust.jpg`, `nutmeg-mace-macro.jpg`, `pepper-macro.jpg` | Earlier Private Label pouch windows (CSS pouches removed); `pepper-macro.jpg` still on the homepage quality section |
| `turmeric.jpg` | Not used: turmeric is not in the range |

The earlier five-chapter plates are archived in `source-footage/hero-plates-archive/` (gitignored); their masters and sources below are kept so they can be rebuilt.

## Photographs: earlier five-chapter hero

All from Pexels, each marked "Free" on its page (checked 22 December 2026). The [Pexels licence](https://www.pexels.com/license/) lists website use, needs no attribution and allows modification. It does not allow selling unaltered copies, use in a trademark, or implying endorsement. The pictures show spices only: no people, brands or places. They are not photographs of Merchantora stock.

| File in `source-images/hero/` | Pexels photo | Photographer |
|---|---|---|
| `star-anise.jpg` | 30112806 | Raul Ling |
| `cardamom.jpg` | 19986442 | Stepan Vrany |
| `cloves.jpg` | 20023555 | Stepan Vrany |
| `cassia.jpg` | 4095076 (titled "cinnamon") | Zezen Zaenal Mutaqin |
| `black-pepper.jpg` | 8559086 | Frank Cone |
| `bed-star-anise.jpg` (journey, Vietnam) | 30453028 | Raul Ling |
| `bed-nutmeg.jpg` (journey, Indonesia) | 35339664 | Art |

Changes made: crop, colour grade, sharpening, and lifting single spices off their background.

To replace one with Merchantora photography, save it over the file, run `npm run images:hero`, adjust `at`, `focal` and `width` in `scripts/cinema-data.mjs`, then build. If the subject sits elsewhere in the frame, lift it again with `scripts/tools/lift.swift` and update `lift` in `scripts/hero-images.mjs`.
