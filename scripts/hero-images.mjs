// Homepage hero images. Usage: npm run images:hero (needs the dev dependency sharp)
// Masters are in source-images/hero/ (sources and licences: docs/hero.md).
//   <name>.jpg        the full macro photograph
//   lift-<name>.webp  the spice alone, lifted from that photograph with scripts/tools/lift.swift
import sharp from 'sharp';
import { mkdirSync } from 'node:fs';
const src = new URL('../source-images/', import.meta.url).pathname, out = new URL('../public/assets/hero/', import.meta.url).pathname;
mkdirSync(out, { recursive: true });
const save = async (img, file, opt) => console.log(file.padEnd(28), ((await img.webp({ effort: 6, ...opt }).toFile(out + file)).size / 1024).toFixed(0) + ' KB');

// where the lifted spice sits in its photograph: left, top, width, height as fractions
const plates = {
  'star-anise': { widths: [1500, 2400], lift: [.1111, .0104, .6875, .9688], sat: .96, mul: [1.02, .97, .9] },
  cardamom: { widths: [960, 1700], oval: [.635, .575, .27, .335], sat: .9, mul: [1, .98, .94] },
  cloves: { widths: [960, 1700], lift: [.0486, .1435, .8056, .8241], sat: .95, mul: [1.06, .98, .9] },
  cassia: { widths: [1300, 2200], lift: [0, 0, .64, .9518], sat: .92, mul: [1.04, .95, .86] },
  'black-pepper': { widths: [1500, 2000], sat: .62, mul: [1.1, .98, .84] }, // cool blues brought towards the warm key light
  // supplied by Merchantora, December 2026; masters upscaled 2x (Lanczos, sharpened) from the supplied files, see docs/hero.md
  // homepage: the spice portfolio, arranged in bowls and loose
  arrangement: { widths: [1100, 2000], q: 58, crisp: true, oval: [.5, .52, .44, .42], sat: .96, mul: [1.02, 1, .96] },
  // homepage, from 23 December 2026: the same arrangement composed as one wide plate on a forest-green table (scripts/hero-table.mjs)
  table: { widths: [1800, 3000], q: 60, crisp: true, oval: [.68, .5, .3, .52], sat: 1, mul: [1, 1, 1] },
  // private label: unbranded kraft pouches and jars
  packaging: { widths: [1400, 2800], oval: [.66, .62, .4, .38], sat: .94, mul: [1.03, 1, .95] },
  'cardamom-sack': { widths: [1000, 1672], oval: [.67, .66, .33, .34], sat: .86, mul: [1.07, .99, .88] },
};
// npm run images:hero -- cardamom-sack   builds only the named plates (and skips the drifting pieces)
const only = process.argv.slice(2);
for (const [name, p] of Object.entries(plates).filter(([n]) => !only.length || only.includes(n))) {
  const file = `${src}hero/${name}.jpg`, m = await sharp(file).metadata();
  for (const w of p.widths) await save(sharp(file).resize({ width: w }).modulate({ saturation: p.sat }).linear(p.mul, [-3, -3, -3]).sharpen(p.crisp ? { sigma: .3, m1: 0, m2: .3 } : { sigma: .6, m1: .4, m2: 1 }), `${name}-${w}.webp`, { quality: p.q || (name === 'black-pepper' ? 56 : w > 1600 ? 70 : 66) });
  // depth: near spice bright, bed dark, a little relief from the picture itself. Soft, so parallax never tears.
  const W = 256, H = Math.round(W * m.height / m.width);
  const relief = await sharp(file).resize(W, H, { fit: 'fill' }).greyscale().normalise().blur(7).linear(.42, 0).toColourspace('b-w').raw().toBuffer();
  let near = Buffer.alloc(W * H, 70);
  if (p.lift) { const [l, t, w, h] = p.lift, a = await sharp(`${src}hero/lift-${name}.webp`).ensureAlpha().extractChannel(3).resize(Math.round(w * W), Math.round(h * H), { fit: 'fill' }).toColourspace('b-w').raw().toBuffer({ resolveWithObject: true });
    near = Buffer.alloc(W * H); const L = Math.round(l * W), T = Math.round(t * H); for (let y = 0; y < a.info.height; y++) for (let x = 0; x < a.info.width; x++) if (T + y < H && L + x < W) near[(T + y) * W + L + x] = a.data[y * a.info.width + x]; }
  if (p.oval) { const [cx, cy, rx, ry] = p.oval; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) near[y * W + x] = ((x / W - cx) / rx) ** 2 + ((y / H - cy) / ry) ** 2 < 1 ? 230 : 40; }
  near = await sharp(near, { raw: { width: W, height: H, channels: 1 } }).blur(6).toColourspace('b-w').raw().toBuffer();
  const d = Buffer.alloc(W * H); for (let i = 0; i < d.length; i++) d[i] = Math.min(255, near[i] * .58 + relief[i]);
  await save(sharp(d, { raw: { width: W, height: H, channels: 1 } }), `${name}-depth.webp`, { quality: 80 });
}

// single spices that drift through the frame; padded so they can be thrown out of focus
const float = async (name, input, size, mul = [1, 1, 1]) => {
  const { data, info } = await sharp(input).ensureAlpha().trim({ background: { r: 0, g: 0, b: 0, alpha: 0 } }).resize({ width: size, height: size, fit: 'inside', withoutEnlargement: true }).linear([...mul, 1], [0, 0, 0, 0]).png().toBuffer({ resolveWithObject: true });
  const side = Math.round(Math.max(info.width, info.height) * 1.3), l = (side - info.width) >> 1, t = (side - info.height) >> 1;
  await save(sharp(data).extend({ left: l, right: side - info.width - l, top: t, bottom: side - info.height - t, background: { r: 0, g: 0, b: 0, alpha: 0 } }), `float-${name}.webp`, { quality: 74, alphaQuality: 88 });
};
if (only.length) process.exit(0);
await float('star', `${src}hero/lift-star-anise.webp`, 720, [1.02, .95, .86]);
await float('clove', `${src}hero/lift-cloves.webp`, 720, [1.05, .98, .9]);
await float('cardamom', `${src}cutouts/piece-cardamom-3.webp`, 520);
await float('pod', `${src}cutouts/piece-cardamom-1.webp`, 520);
{ // one peppercorn from the pepper photograph
  const r = 122, cx = 1338, cy = 942, blob = Buffer.from(`<svg width="${2 * r}" height="${2 * r}"><circle cx="${r}" cy="${r}" r="${r - 6}" fill="#fff"/></svg>`);
  const shade = Buffer.from(`<svg width="${2 * r}" height="${2 * r}"><radialGradient id="g" cx=".66" cy=".3" r=".78"><stop offset="0" stop-color="#fff"/><stop offset=".45" stop-color="#b89a78"/><stop offset="1" stop-color="#1c120b"/></radialGradient><rect width="100%" height="100%" fill="url(#g)"/></svg>`);
  await float('pepper', await sharp(await sharp(`${src}hero/black-pepper.jpg`).extract({ left: cx - r, top: cy - r, width: 2 * r, height: 2 * r }).modulate({ saturation: .6 }).png().toBuffer()).composite([{ input: shade, blend: 'multiply' }, { input: await sharp(blob).blur(2).png().toBuffer(), blend: 'dest-in' }]).png().toBuffer(), 244, [1.35, 1.2, 1]);
}

// The still picture (no script, no WebGL, data saver) is the live scene itself, captured by scripts/hero-still.mjs.
