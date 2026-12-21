// Builds the cinematic assets in public/assets/ from the masters in source-images/.
//   node scripts/cinema-images.mjs        (dev dependency: sharp)
//
//   source-images/cutouts/piece-*    single spices, lifted from the product photos
//   source-images/cutouts/product-*  whole product groups, lifted from the same photos
//     (lifted with scripts/tools/lift.swift, which uses the macOS Vision subject model)
//   source-images/supplied/*         photographs supplied for the redesign
//
// To replace a temporary asset: drop the final file over its master, run this script,
// then remove its entry from `placeholders` in scripts/cinema-data.mjs.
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
jobs.push(sharp(`${SRC}cutouts/piece-star-1.webp`).resize({ width: 560 }).webp({ quality: 78, alphaQuality: 88, effort: 5 }).toFile(`${OUT}spices/star-1-small.webp`));
const products = {};
for (const s of ['black-pepper', 'cardamom', 'cassia', 'star-anise', 'cloves', 'coriander', 'cumin', 'dry-ginger', 'nutmeg-mace', 'red-chilli']) jobs.push((async () => {
  const m = `${SRC}cutouts/product-${s}.webp`, { width, height } = await sharp(m).metadata();
  products[s] = { w: width, h: height, widths: [640, Math.min(1280, width)] };
  for (const w of products[s].widths) await sharp(m).resize({ width: w }).webp({ quality: w > 700 ? 80 : 76, alphaQuality: 90, effort: 5 }).toFile(`${OUT}spices/product-${s}-${w}.webp`);
})());

/* ------------------------------------------------------------------ dust */
for (const n of ['dust-fall', 'dust-burst']) for (const w of [900, 1800]) jobs.push(
  sharp(`${SRC}supplied/${n}.jpg`).resize({ width: w }).linear([1.12, .93, .7], [-14, -15, -12]).webp({ quality: w > 1000 ? 50 : 46, effort: 5 }).toFile(`${OUT}dust/${n}-${w}.webp`));

/* ---------------------------------------------------------------- scenes */
const scene = (name, img, ws, q = 66) => ws.map(w => img().then(b => sharp(b).resize({ width: w }).webp({ quality: q, effort: 5 }).toFile(`${OUT}scenes/${name}-${w}.webp`)));
// hero: thrown out of focus, so it reads as depth behind the spice
jobs.push(...scene('hero-warehouse', () => sharp(`${SRC}photos/warehouse.jpg`).blur(2.2).modulate({ brightness: .82, saturation: .95 }).png().toBuffer(), [960, 1536, 1920], 58));
jobs.push(...scene('hero-warehouse-tall', () => sharp(`${SRC}photos/warehouse.jpg`).extract({ left: 560, top: 0, width: 480, height: 1024 }).blur(1.6).modulate({ brightness: .82 }).png().toBuffer(), [780], 58));
jobs.push(...scene('kerala', () => sharp(`${SRC}supplied/pepper-plantation-mist.jpg`).modulate({ saturation: .88 }).toBuffer(), [980], 80));
jobs.push(...scene('idukki', () => sharp(`${SRC}supplied/cardamom-forest.jpg`).modulate({ saturation: .78, brightness: .92 }).toBuffer(), [900, 1920], 62));

// Vietnam and Indonesia: no landscape photograph exists yet. These are drawn atmosphere
// plates, deliberately not photographic, and the page labels them as placeholders.
function plate(kind) {
  const W = 1920, H = 1200; let seed = kind === 'vietnam' ? 11 : 29;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const wave = (() => { const a = Array.from({ length: 6 }, () => [rnd() * 6.28, rnd() * 6.28]); return (x, f, l) => a.reduce((s, [p], i) => s + Math.sin(x * f * 1.9 ** i + p + l * 3.1) / 1.75 ** i, 0); })();
  const ridge = (base, amp, f, l, extra = () => 0) => { let d = `M0 ${H}`; for (let x = 0; x <= W; x += 4) d += `L${x} ${(base - amp * wave(x / W, f, l) - extra(x)).toFixed(1)}`; return d + `L${W} ${H}Z`; };
  const hump = (cx, w, h, p = 2) => x => h * Math.exp(-(Math.abs((x - cx) / w) ** p));
  const sum = (...f) => x => f.reduce((s, g) => s + g(x), 0);
  const sun = kind === 'vietnam' ? [1330, 470] : [700, 560];
  const layers = kind === 'vietnam'
    ? [ // steep limestone towers, receding
      [ridge(720, 26, 9, 0, sum(hump(260, 90, 190, 3), hump(520, 70, 250, 3), hump(900, 110, 210, 3), hump(1240, 80, 170, 3), hump(1600, 120, 260, 3))), '#8a5a30', 7, .75],
      [ridge(840, 30, 8, 1, sum(hump(120, 120, 260, 3), hump(720, 100, 280, 3), hump(1080, 80, 190, 3), hump(1460, 110, 310, 3), hump(1830, 90, 220, 3))), '#5f3a1f', 4, .9],
      [ridge(960, 34, 7, 2, sum(hump(380, 150, 270, 3), hump(1250, 130, 220, 3), hump(1760, 150, 330, 3))), '#3a2213', 2, 1],
      [ridge(1090, 30, 10, 3, hump(100, 260, 130)), '#1d1009', 1, 1]]
    : [ // volcano over a still sea, island in front
      [ridge(730, 7, 6, 0, x => { const c = 1290, a = Math.abs(x - c); return a < 40 ? 392 : 400 * Math.exp(-(((a - 40) / 250) ** 1.05)); }), '#7d4a28', 5, .9],
      [ridge(770, 6, 9, 1, sum(hump(330, 200, 110), hump(1700, 190, 90))), '#56331c', 3, .95],
      [ridge(1080, 24, 9, 3, sum(hump(60, 320, 190), hump(1880, 300, 150))), '#1d1009', 1.4, 1]];
  const mist = y => `<ellipse cx="${W / 2 + (rnd() - .5) * 700}" cy="${y}" rx="1250" ry="58" fill="#e6b777" opacity=".22" filter="url(#m)"/>`;
  const sea = kind === 'indonesia' ? `<rect y="782" width="${W}" height="420" fill="url(#sea)"/>${Array.from({ length: 90 }, () => { const y = 790 + rnd() ** 1.6 * 330, s = (y - 780) / 330; return `<rect x="${sun[0] - 30 - s * 210 + rnd() * (60 + s * 420)}" y="${y}" width="${14 + s * 70}" height="${1 + s * 2.4}" fill="#ffcf8a" opacity="${.12 + rnd() * .4}"/>`; }).join('')}` : '';
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><defs>
<linearGradient id="s" x2="0" y2="1"><stop offset="0" stop-color="#1c0f08"/><stop offset=".3" stop-color="#5a3015"/><stop offset=".56" stop-color="#c07a32"/><stop offset=".68" stop-color="#e2a455"/><stop offset="1" stop-color="#6b3c1b"/></linearGradient>
<linearGradient id="sea" x2="0" y2="1"><stop offset="0" stop-color="#a5662c"/><stop offset="1" stop-color="#25140b"/></linearGradient>
<radialGradient id="g"><stop offset="0" stop-color="#fff0c8"/><stop offset=".12" stop-color="#ffd58c" stop-opacity=".85"/><stop offset=".5" stop-color="#f0a24a" stop-opacity=".25"/><stop offset="1" stop-color="#f0a24a" stop-opacity="0"/></radialGradient>
<filter id="m" x="-20%" y="-200%" width="140%" height="500%"><feGaussianBlur stdDeviation="46"/></filter>
${layers.map((l, i) => `<filter id="b${i}"><feGaussianBlur stdDeviation="${l[2]}"/></filter>`).join('')}
<filter id="n"><feTurbulence baseFrequency=".8" numOctaves="2"/><feColorMatrix values="0 0 0 0 1 0 0 0 0 .85 0 0 0 0 .6 0 0 0 .5 -.18"/></filter></defs>
<rect width="${W}" height="${H}" fill="url(#s)"/><circle cx="${sun[0]}" cy="${sun[1]}" r="560" fill="url(#g)"/>${sea ? layers.slice(0, 2).map((l, i) => `<path d="${l[0]}" fill="${l[1]}" opacity="${l[3]}" filter="url(#b${i})"/>`).join('') + sea + mist(785) : ''}
${layers.map((l, i) => sea && i < 2 ? '' : `<path d="${l[0]}" fill="${l[1]}" opacity="${l[3]}" filter="url(#b${i})"/>${mist(760 + i * 125)}`).join('')}
<rect width="${W}" height="${H}" filter="url(#n)" opacity=".3"/></svg>`);
}
for (const k of ['vietnam', 'indonesia']) jobs.push(...scene(`placeholder-${k}`, () => sharp(plate(k)).png().toBuffer(), [900, 1920], 84));

await Promise.all(jobs);
const sorted = o => Object.fromEntries(Object.entries(o).sort());
writeFileSync(SRC + 'cinema-sizes.json', JSON.stringify({ pieces: sorted(sizes), products: sorted(products) }, null, 1));
console.log(`cinema: ${Object.keys(sizes).length} pieces, ${Object.keys(products).length} products`);
