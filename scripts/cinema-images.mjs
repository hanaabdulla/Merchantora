// Builds the cinematic assets in public/assets/ from the masters in source-images/.
//   node scripts/cinema-images.mjs        (dev dependency: sharp)
//
//   source-images/cutouts/piece-*    single spices, lifted from the product photos
//   source-images/cutouts/product-*  whole product groups, lifted from the same photos
//     (lifted with scripts/tools/lift.swift, which uses the macOS Vision subject model)
//   source-images/supplied/*         photographs supplied for the redesign
import sharp from 'sharp';
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const SRC = ROOT + 'source-images/', OUT = ROOT + 'public/assets/';
for (const d of ['spices', 'dust', 'scenes', 'branding']) mkdirSync(OUT + d, { recursive: true });
const sizes = {};
const jobs = [];

/* ---------------------------------------------------------------- spices */
// Pieces from the old white-background sheets are regraded to the same golden key light.
async function golden(file) {
  const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width: w, height: h } = info;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4, t = (x / w) * .35 + (y / h) * .65; // light falls off towards lower right
    const l = 1.02 - t * .72;
    data[i] = Math.min(255, data[i] * l * 1.0); data[i + 1] = Math.min(255, data[i + 1] * l * .86); data[i + 2] = Math.min(255, data[i + 2] * l * .66);
  }
  return sharp(data, { raw: { width: w, height: h, channels: 4 } }).png().toBuffer();
}
const pieces = { 'star-1': 1000, 'star-2': 460, 'star-3': 420, 'cardamom-1': 340, 'cardamom-3': 460, 'clove-1': 380, 'clove-2': 340, 'clove-3': 380, 'nutmeg-2': 440, 'nutmeg-3': 480, 'mace-1': 520, 'ginger-1': 440, 'cassia-1': 460, 'pepper-1': 220, 'pepper-2': 220, 'pepper-3': 220, 'coriander-1': 200, 'coriander-2': 220, 'cumin-1': 200 };
const regrade = { 'chilli-1': 480, 'chilli-2': 480, 'cassia-2': 480 };
async function piece(name, input, max) {
  const base = await sharp(input).resize({ width: max, height: max, fit: 'inside', withoutEnlargement: true }).png().toBuffer();
  const info = await sharp(base).webp({ quality: 82, alphaQuality: 90, effort: 5 }).toFile(`${OUT}spices/${name}.webp`);
  sizes[name] = [info.width, info.height];
  // pre-blurred copy for depth of field, padded so the blur is not clipped
  const pad = Math.round(Math.max(info.width, info.height) * .14);
  const ext = await sharp(base).extend({ top: pad, bottom: pad, left: pad, right: pad, background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer();
  await sharp(ext).resize({ width: 200, height: 200, fit: 'inside' }).blur(3.4).webp({ quality: 60, alphaQuality: 70 }).toFile(`${OUT}spices/${name}-soft.webp`);
}
for (const [n, max] of Object.entries(pieces)) jobs.push(n === 'cumin-1' ? sharp(`${SRC}cutouts/piece-${n}.webp`).tint({ r: 178, g: 138, b: 88 }).png().toBuffer().then(b => piece(n, b, max)) : piece(n, `${SRC}cutouts/piece-${n}.webp`, max));
for (const [n, max] of Object.entries(regrade)) jobs.push(golden(`${SRC}cutouts/piece-${n}.webp`).then(b => piece(n, b, max)));
const products = {};
for (const s of ['black-pepper', 'cardamom', 'cassia', 'star-anise', 'cloves', 'coriander', 'cumin', 'dry-ginger', 'nutmeg-mace', 'red-chilli']) jobs.push((async () => {
  const m = `${SRC}cutouts/product-${s}.webp`, { width, height } = await sharp(m).metadata();
  products[s] = { w: width, h: height, widths: [640, Math.min(1280, width)] };
  for (const w of products[s].widths) await sharp(m).resize({ width: w }).webp({ quality: w > 700 ? 80 : 76, alphaQuality: 90, effort: 5 }).toFile(`${OUT}spices/product-${s}-${w}.webp`);
})());

/* ------------------------------------------------------------------ dust */
for (const n of ['dust-fall']) for (const w of [900, 1800]) jobs.push(
  sharp(`${SRC}supplied/${n}.jpg`).resize({ width: w }).linear([1.12, .93, .7], [-14, -15, -12]).webp({ quality: w > 1000 ? 50 : 46, effort: 5 }).toFile(`${OUT}dust/${n}-${w}.webp`));

/* ---------------------------------------------------------------- scenes */
const scene = (name, img, ws, q = 66) => ws.map(w => img().then(b => sharp(b).resize({ width: w }).webp({ quality: q, effort: 5 }).toFile(`${OUT}scenes/${name}-${w}.webp`)));
jobs.push(...scene('kerala', () => sharp(`${SRC}supplied/pepper-plantation-mist.jpg`).modulate({ saturation: .88 }).toBuffer(), [980], 80));
jobs.push(...scene('idukki', () => sharp(`${SRC}supplied/cardamom-forest.jpg`).modulate({ saturation: .78, brightness: .92 }).toBuffer(), [900, 1600], 66));
// Vietnam and Indonesia: no landscape photograph yet, so the scene is the spice itself, close up and out of focus
for (const [k, tone] of [['bed-star-anise', .8], ['bed-nutmeg', .62]]) jobs.push(...scene(k, () => sharp(`${SRC}hero/${k}.jpg`).blur(7).modulate({ brightness: tone, saturation: .9 }).linear([1.06, .96, .84], [0, 0, 0]).png().toBuffer(), [900, 1920], 64));

await Promise.all(jobs);
const sorted = o => Object.fromEntries(Object.entries(o).sort());
writeFileSync(SRC + 'cinema-sizes.json', JSON.stringify({ pieces: sorted(sizes), products: sorted(products) }, null, 1));
console.log(`cinema: ${Object.keys(sizes).length} pieces, ${Object.keys(products).length} products`);
