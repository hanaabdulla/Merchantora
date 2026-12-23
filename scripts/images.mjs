// Builds every optimised image the site uses from `source-images/`.
//   node scripts/images.mjs        (dev dependency: sharp)
//
// 1. Photos: source-images/photos/<name>.jpg -> assets/img/<name>-<width>.webp
//    (widths per photo below; `scripts/data.mjs` lists the same names and sizes).
// 2. Spice cutouts: individual whole spices are cut out of studio "cutout sheets"
//    (spices photographed apart on a plain background) -> assets/img/spices/*.webp,
//    each rotated so its long axis is horizontal (the animation code relies on that).
//
// Sources are photorealistic images supplied by Merchantora or generated for the
// section they illustrate; see source-images/README.md.
import sharp from 'sharp';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SRC = join(ROOT, 'source-images');
const IMG = join(ROOT, 'assets/img');
const SPICES = join(IMG, 'spices');
mkdirSync(SPICES, { recursive: true });

/* ------------------------------------------------------------------ photos */
export const photos = {
  'hero-origin': [640, 1024, 1672],          // homepage hero: pepper vine and spices, Kerala hills and a port beyond
  'kerala-harvest': [640, 1024, 1600, 2400], // homepage approach section
  // product portfolio: one bowl per spice, cropped from a single art-directed set (same bowls, light and surface)
  ...Object.fromEntries(['black-pepper', 'cardamom', 'cassia', 'star-anise', 'nutmeg-mace', 'cloves', 'dry-ginger', 'red-chilli', 'cumin', 'coriander'].map(s => [`b-${s}`, [320, 640]])),
  'origin-harvest': [640, 1024],
  'harvest-hands': [579],
  'spices-dark': [640, 1024, 1600, 1920],
  'basket-spread': [640, 1024, 1536],
  flatlay: [640, 1024, 1600, 1920],
  'pepper-green': [640, 1024, 1529],
  'cardamom-macro': [640, 1024],
  assortment: [640, 1024, 1600, 2121],
  inspection: [640, 1264],
  processing: [640, 1024, 1536],
  'packing-pour': [640, 1024, 1536],
  'packaging-retail': [640, 1024, 1536],
  'sealed-sacks': [640, 1024, 1536],
  warehouse: [640, 1024, 1536],
  shipment: [640, 1024, 1536],
  ...Object.fromEntries(['black-pepper', 'cardamom', 'cassia', 'star-anise', 'nutmeg-mace', 'cloves', 'dry-ginger', 'red-chilli', 'cumin', 'coriander'].map(s => [`p-${s}`, [480, 800, 1200, 1536]])),
  // Quality and Private Label heroes: macro photographs supplied by Merchantora (December 2026)
  'pepper-macro': [640, 1200, 2048],
  'cardamom-pile': [480, 1000],
  'cloves-macro': [480, 800],
  'chilli-dust': [420, 853],
  'nutmeg-mace-macro': [420, 828],
  // homepage quality section (supplied December 2026; representative, not Merchantora's own facility)
  'sorting-line': [640, 1200, 1600],
  'hands-cloves-nutmeg': [480, 1024],
  // Sourcing page origin atlas (supplied December 2026; representative, colour-graded to one warm, muted look)
  'origin-forest': [640, 1024, 1600, 1920],
  'origin-pepper-vine': [480, 800, 1200],
  'origin-chilli-harvest': [480, 900],
  'origin-collection': [640, 1024, 1536],
};

// node scripts/images.mjs pepper-macro cloves-macro   rebuilds only those photos (no cutouts)
const only = process.argv.slice(2);
const sizes = only.length ? JSON.parse(readFileSync(join(SRC, 'photo-sizes.json'), 'utf8')) : {};
for (const [name, widths] of Object.entries(photos).filter(([n]) => !only.length || only.includes(n))) {
  const src = join(SRC, 'photos', `${name}.jpg`);
  const meta = await sharp(src).metadata();
  sizes[name] = { w: meta.width, h: meta.height, widths };
  for (const w of widths) {
    await sharp(src).resize({ width: Math.min(w, meta.width) }).webp({ quality: w <= 640 ? 74 : 70, effort: 6 }).toFile(join(IMG, `${name}-${w}.webp`));
  }
}
writeFileSync(join(SRC, 'photo-sizes.json'), JSON.stringify(sizes, null, 1));

// Sourcing page range legend: small copies of the transparent product cutouts
// (public/assets/spices/product-*, built by cinema-images.mjs).  node scripts/images.mjs range
if (!only.length || only.includes('range')) {
  for (const s of ['black-pepper', 'cardamom', 'cassia', 'star-anise', 'nutmeg-mace', 'cloves', 'dry-ginger', 'red-chilli', 'cumin', 'coriander']) {
    await sharp(join(ROOT, 'public/assets/spices', `product-${s}-640.webp`)).resize({ width: 240 }).webp({ quality: 80, alphaQuality: 90, effort: 6 }).toFile(join(IMG, `range-${s}-240.webp`));
  }
}
if (only.length) process.exit(0);

/* ------------------------------------------------------------- cutouts */
// Separate objects on a flat background: threshold, morphological opening, connected
// components, then a soft alpha from the distance to the background colour.
async function cutSheet(file, bg, { minArea, thr = bg === 'black' ? 22 : 34, open = bg === 'black' ? 2 : 1 }) {
  const { data, info } = await sharp(file).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const W = info.width, H = info.height, N = W * H;
  const score = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const r = data[i * 3], g = data[i * 3 + 1], b = data[i * 3 + 2];
    score[i] = bg === 'black' ? Math.max(r, g, b) : 255 - Math.min(r, g, b);
  }
  const mask = new Uint8Array(N);
  for (let i = 0; i < N; i++) mask[i] = score[i] > thr ? 1 : 0;
  const morph = (a, rad, erode) => {
    const t = new Uint8Array(N), o = new Uint8Array(N);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let v = erode; for (let k = -rad; k <= rad; k++) { const xx = x + k; const s = xx < 0 || xx >= W ? 0 : a[y * W + xx]; if (erode ? !s : s) { v = 1 - erode; break; } } t[y * W + x] = v; }
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let v = erode; for (let k = -rad; k <= rad; k++) { const yy = y + k; const s = yy < 0 || yy >= H ? 0 : t[yy * W + x]; if (erode ? !s : s) { v = 1 - erode; break; } } o[y * W + x] = v; }
    return o;
  };
  const opened = morph(morph(mask, open, 1), open, 0);
  const lab = new Int32Array(N), stack = new Int32Array(N), comps = [];
  let n = 0;
  for (let i = 0; i < N; i++) {
    if (!opened[i] || lab[i]) continue;
    n++; let sp = 0, area = 0, x0 = W, y0 = H, x1 = 0, y1 = 0;
    stack[sp++] = i; lab[i] = n;
    while (sp) {
      const j = stack[--sp], x = j % W, y = (j / W) | 0; area++;
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue;
        const k = yy * W + xx; if (opened[k] && !lab[k]) { lab[k] = n; stack[sp++] = k; }
      }
    }
    if (area >= minArea) comps.push({ id: n, x0, y0, x1, y1 });
  }
  // reading order: rows (by centre y, 60px bands), then left to right
  comps.sort((a, b) => Math.round((a.y0 + a.y1) / 120) - Math.round((b.y0 + b.y1) / 120) || a.x0 - b.x0);
  const D = open + 3, pad = 4, lo = bg === 'black' ? thr * .45 : thr * .4, hi = bg === 'black' ? thr * 1.6 : thr * 2.2;
  return comps.map(c => {
    const X0 = Math.max(0, c.x0 - pad - D), Y0 = Math.max(0, c.y0 - pad - D), X1 = Math.min(W - 1, c.x1 + pad + D), Y1 = Math.min(H - 1, c.y1 + pad + D);
    const w = X1 - X0 + 1, h = Y1 - Y0 + 1, out = Buffer.alloc(w * h * 4);
    const mem = new Uint8Array(w * h), grow = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (lab[(Y0 + y) * W + X0 + x] === c.id) mem[y * w + x] = 1;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (!mem[y * w + x]) continue;
      for (let dy = -D; dy <= D; dy++) for (let dx = -D; dx <= D; dx++) { const xx = x + dx, yy = y + dy; if (xx >= 0 && yy >= 0 && xx < w && yy < h && dx * dx + dy * dy <= D * D) grow[yy * w + xx] = 1; }
    }
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const si = (Y0 + y) * W + X0 + x, o = (y * w + x) * 4;
      let a = grow[y * w + x] ? Math.min(1, Math.max(0, (score[si] - lo) / (hi - lo))) : 0;
      if (mem[y * w + x] && score[si] > thr) a = 1;
      let r = data[si * 3], g = data[si * 3 + 1], b = data[si * 3 + 2];
      if (a > 0 && a < 1) {
        if (bg === 'white') { const k = 255 * (1 - a); r = (r - k) / a; g = (g - k) / a; b = (b - k) / a; } // remove the white fringe
        else { const k = Math.max(a, .35); r /= k; g /= k; b /= k; }
      }
      out[o] = Math.max(0, Math.min(255, r)); out[o + 1] = Math.max(0, Math.min(255, g)); out[o + 2] = Math.max(0, Math.min(255, b)); out[o + 3] = Math.round(a * 255);
    }
    return { buf: out, w, h };
  });
}

// rotate a cutout so its principal (long) axis is horizontal, then trim
async function horizontal({ buf, w, h }) {
  let sx = 0, sy = 0, sw = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const a = buf[(y * w + x) * 4 + 3] / 255; sx += a * x; sy += a * y; sw += a; }
  const mx = sx / sw, my = sy / sw; let cxx = 0, cyy = 0, cxy = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const a = buf[(y * w + x) * 4 + 3] / 255; cxx += a * (x - mx) ** 2; cyy += a * (y - my) ** 2; cxy += a * (x - mx) * (y - my); }
  const deg = .5 * Math.atan2(2 * cxy, cxx - cyy) * 180 / Math.PI;
  const rotated = await sharp(buf, { raw: { width: w, height: h, channels: 4 } }).rotate(-deg, { background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer();
  return sharp(rotated).trim({ threshold: 1 }).png().toBuffer();
}

const sheetA = await cutSheet(join(SRC, 'cutout-sheets/sheet-a.jpg'), 'white', { minArea: 800 });  // star anise ×5, nutmeg ×4, chilli ×4
const sheetB = await cutSheet(join(SRC, 'cutout-sheets/sheet-b.jpg'), 'white', { minArea: 300 });  // peppercorn ×12, clove ×10
const sheetC = await cutSheet(join(SRC, 'cutout-sheets/sheet-c.jpg'), 'white', { minArea: 800 });  // cardamom ×10, cinnamon ×3, ginger ×3
// two cutouts per spice: the product pages show one whole piece and a second, smaller one
const pick = {
  cardamom: [sheetC, [2, 3], true],
  cinnamon: [sheetC, [10, 11], true],
  ginger: [sheetC, [13, 14], false],
  'star-anise': [sheetA, [0, 2], false],
  nutmeg: [sheetA, [5, 6], true],
  chilli: [sheetA, [9, 10], true],
  peppercorn: [sheetB, [0, 2], false],
  clove: [sheetB, [12, 14], true],
};
const spriteSizes = {};
for (const [name, [sheet, idx, rotate]] of Object.entries(pick)) {
  for (const [i, k] of idx.entries()) {
    const c = sheet[k];
    const png = rotate ? await horizontal(c) : await sharp(c.buf, { raw: { width: c.w, height: c.h, channels: 4 } }).trim({ threshold: 1 }).png().toBuffer();
    const s = sharp(png).resize({ width: 320, height: 320, fit: 'inside', withoutEnlargement: true });
    const file = join(SPICES, `${name}-${i + 1}.webp`);
    const info = await s.webp({ quality: 82, alphaQuality: 90, effort: 6 }).toFile(file);
    (spriteSizes[name] ||= []).push([info.width, info.height]);
  }
}

writeFileSync(join(SRC, 'sprite-sizes.json'), JSON.stringify(spriteSizes, null, 1));
console.log('photos:', Object.keys(photos).length, ' sprites:', Object.entries(spriteSizes).map(([k, v]) => `${k}×${v.length}`).join(' '));
