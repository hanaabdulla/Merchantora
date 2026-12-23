# Homepage hero

Status on 22 December 2026: in place on the `redesign/cinematic` branch. Not deployed.

## Idea (revised 22 December 2026)

Three heroes, one brand. Same palette, type, buttons and light; a different story on each page.

| Page | Story | Desktop | Phone |
|---|---|---|---|
| Home | Whole spices crack, break apart and become powder, as the page scrolls | Rebuilt 23 December 2026 (`assets/js/spice-hero.js`); see "Homepage scroll hero" below. Reduced motion, no WebGL 2 and no script: the photograph, one screen tall | The arrangement on top and the words in the dark below. Same sequence, shorter run, fewer shards and grains. Same media test as the CSS (`max-width: 900px` and portrait) |
| Quality | Precision: looking closely | A sample board: black pepper macro under a loupe that drifts (and follows the pointer), cardamom and cloves beside it; the five stages as a line under the text | Headline, then the board, then the words and buttons |
| Private Label | Packaging and presentation | Unbranded kraft pouches and glass jars on a dark green backdrop, wide across the frame; words over the backdrop on the left; the four private-label steps in the foot; "Unbranded packaging, shown for illustration" | The pouches fill the top, words below |

Photo hero motion (`assets/js/hero.js`, now used by Private Label only; Home moved to `spice-hero.js` on 23 December 2026; templates in `scripts/cinema.mjs`, plates in `scripts/cinema-data.mjs`): the picture opens dark and a warm light sweeps in over 3.2 s, the camera tracks slowly sideways (Home from the right, Private Label from the left) and pushes in about 5% over half a minute, then settles; the picture dims and pushes in as the page scrolls. The headline and buttons appear at once. No chapters, tabs, particles or floating pieces. Rendered at the screen's density up to 2x within a pixel budget; drops quality on a slow device. Pause button; rests off screen; reduced motion shows the settled frame; no-WebGL, no-script and data-saver show a still (`still-*.webp` for Home, `pl-still-*.webp` for Private Label, captured with `npm run images:hero-still`).

Quality motion is CSS plus a few lines in `site.js` (the loupe): a focus pull on the sample. It stops under reduced motion.

## Homepage scroll hero (23 December 2026)

A sticky stage in a taller section (330svh; 280svh on phones). Ordinary scrolling moves through it, nothing is hijacked. The picture depends only on scroll progress `p`, eased over about a tenth of a second so mouse-wheel steps look smooth; scrolling back puts the spices together again.

| p | What happens |
|---|---|
| 0 to .13 | The whole spices, still |
| .13 to .33 | Cracks run across each spice from one point, starting at the front star anise and travelling outwards; the pieces part slightly |
| .24 to .5 | The pieces burst away: about 800 shards with real thickness, turning, their inner flesh showing |
| .32 to .72 | Each shard crumbles from its surface; grains of its own colour come off it and puffs of powder open where it was |
| .8 | The stage lets go; the next section starts to come in |
| .72 to 1 | The powder thins and drifts off, leaving ground powder in the bowls. p reaches 1 half a screen after the stage lets go |

The timings are the constants under "the run" in `spice-hero.js`; colours, shard size and thickness per spice are in `LIKE` just below. On a slow device the canvas lowers its resolution. The words never move.

Built with `node scripts/hero-scroll-images.mjs` into `public/assets/hero/sh-*`, from images supplied by Merchantora on 23 December 2026 as generated images (`source-images/supplied/dec23/`). They are illustrations, not Merchantora stock. **To confirm: the usage rights for the generator's output.**

| Output | From |
|---|---|
| `sh-arrangement-{960,1672}.webp` | `spice-arrangement.png`, the still. Its partial transparency is removed, so it shows as photographed |
| `sh-spices.webp` | The same photograph with about 140 spices cut out one by one, following outlines traced by hand in `scripts/hero-outlines.mjs`. If the photograph changes, trace it again. Positions go to `scripts/hero-elements.json` |
| `sh-after.webp` | The table without the whole spices, ground powder in the bowls (filled and drawn by the script) |
| `sh-puffs.webp` | Eight patches of `powder-cloud.png`, as brightness only; the script colours them per spice |

`spice-burst.png` and `spice-burst-alt.png` are not used: they contain whole spices, which would reappear in the middle of the powder. The version before this one is archived in `source-footage/hero-scroll-v1/` (gitignored).

The previous composed `table` plate (`scripts/hero-table.mjs`, `public/assets/hero/table-*`, `still-*`) is no longer used on the homepage.

## Photographs: December 2026 heroes

Supplied by Merchantora on 22 December 2026 (masters in `source-images/supplied/dec22/`). **To confirm: who made them and that Merchantora may use them on the website.** The cardamom picture's original file name suggests it was generated; the factory and workshop pictures show people and must not be read as Merchantora staff or premises, hence the caption. They show spices only, are not presented as Merchantora stock, and carry no place captions.

| File | Used for |
|---|---|
| `hero-spice-arrangement.png` (1254 px square) | Homepage hero (`public/assets/hero/arrangement-*`). Upscaled 2x to `source-images/hero/arrangement.jpg` (Lanczos, sharpened; compared with a MetalFX spatial upscale, which looked waxier) so it stays sharp on 2x screens |
| `collection-packaging.jpg` (1672 x 941) | Private Label hero (`public/assets/hero/packaging-*`), upscaled the same way to `source-images/hero/packaging.jpg` |
| `sorting-line.jpg` | Homepage quality section, lead picture ("Representative images" note), with `inspection.jpg` and `nutmeg-mace-macro.jpg` as the pair beneath it; `hands-cloves-nutmeg.jpg` was used there until 23 December 2026 and is no longer shown |
| `hero-cardamom-sack.jpg` | Earlier homepage hero; built plates archived in `source-footage/hero-plates-archive/` |
| `flatlay-wood.jpg` | Not used: cinnamon dominates it |
| `pepper-macro.jpg`, `cardamom-pile.jpg`, `cloves-macro.jpg` | Quality sample board |
| `chilli-dust.jpg`, `nutmeg-mace-macro.jpg`, `pepper-macro.jpg` | Earlier Private Label pouch windows (CSS pouches removed); `pepper-macro.jpg` is no longer on the homepage quality section |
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
