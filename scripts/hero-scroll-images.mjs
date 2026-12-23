// Homepage hero layers for the scroll-driven spice transformation (assets/js/spice-hero.js).
// Usage: node scripts/hero-scroll-images.mjs   (needs the dev dependency sharp)
// Masters: source-images/supplied/dec23/ (generated images supplied by Merchantora, 23 December 2026).
//   sh-arrangement  the photograph itself (first paint, reduced motion, no script)
//   sh-spices       every spice cut out on its own (scripts/hero-outlines.mjs), packed into one sheet with transparency
//   sh-after        the same table without the whole spices: ground powder heaped in the bowls
//   sh-puffs        eight puffs of powder taken from the supplied powder cloud, as brightness only; the script gives
//                   each the colour of the spice it comes from
// scripts/hero-elements.json lists where every cut-out sits, in the photograph and on the sheet.
import sharp from 'sharp';
import { writeFileSync } from 'node:fs';
import { outlines, bowls, around, bodies } from './hero-outlines.mjs';
const src = new URL('../source-images/supplied/dec23/', import.meta.url).pathname, out = new URL('../public/assets/hero/', import.meta.url).pathname;
const kb = n => (n / 1024).toFixed(0) + ' KB', clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t, ease = t => t * t * (3 - 2 * t);
const hash = (x, y) => { const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return v - Math.floor(v); };
const noise = (x, y) => { const ix = Math.floor(x), iy = Math.floor(y), fx = ease(x - ix), fy = ease(y - iy); return mix(mix(hash(ix, iy), hash(ix + 1, iy), fx), mix(hash(ix, iy + 1), hash(ix + 1, iy + 1), fx), fy); };
const fbm = (x, y, n = 4) => { let s = 0, a = .5, t = 0; for (let i = 0; i < n; i++) { s += a * noise(x + i * 17, y - i * 9); t += a; a *= .5; x *= 2; y *= 2; } return s / t; };

for (const w of [960, 1672]) console.log(`sh-arrangement-${w}`.padEnd(24), kb((await sharp(src + 'spice-arrangement.png').removeAlpha().resize({ width: w }).webp({ quality: 72, effort: 5 }).toFile(`${out}sh-arrangement-${w}.webp`)).size));

const { data: rgb, info } = await sharp(src + 'spice-arrangement.png').removeAlpha().raw().toBuffer({ resolveWithObject: true });
const W = info.width, H = info.height, N = W * H;

// ---------- cut every spice out ----------
const svgOf = (s, grow = 0) => Array.isArray(s[0]) ? `<path d="M${s.map(p => p.join(' ')).join('L')}Z" stroke="#fff" stroke-width="${2 + grow * 2}" stroke-linejoin="round"/>`
  : s.length === 3 ? `<circle cx="${s[0]}" cy="${s[1]}" r="${s[2] + .5 + grow}"/>` : `<path d="M${s[0]} ${s[1]}L${s[2]} ${s[3]}" stroke="#fff" stroke-width="${(s[4] + grow) * 2}" stroke-linecap="round"/>`;
const boxOf = (shapes, grow = 0) => { // whole pixels around the shapes, inside the photograph
  const xs = [], ys = []; for (const s of shapes) if (Array.isArray(s[0])) for (const [x, y] of s) { xs.push(x); ys.push(y); } else { const r = s.at(-1); for (let k = 0; k < s.length - 1; k += 2) { xs.push(s[k] - r, s[k] + r); ys.push(s[k + 1] - r, s[k + 1] + r); } }
  const m = 5 + grow, x = Math.max(0, Math.floor(Math.min(...xs) - m)), y = Math.max(0, Math.floor(Math.min(...ys) - m)); return { x, y, w: Math.min(W, Math.ceil(Math.max(...xs) + m)) - x, h: Math.min(H, Math.ceil(Math.max(...ys) + m)) - y };
};
const raster = async (shapes, grow = 0) => { const b = boxOf(shapes, grow); return { ...b, m: await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${b.w}" height="${b.h}" viewBox="${b.x} ${b.y} ${b.w} ${b.h}"><rect x="${b.x}" y="${b.y}" width="100%" height="100%"/><g fill="#fff">${shapes.map(s => svgOf(s, grow)).join('')}</g></svg>`)).extractChannel(0).blur(.6).extractChannel(0).raw().toBuffer() }; };
const heapTop = (b, x) => { const l = b.rim[0], r = b.rim.at(-1), [px, py] = b.peak, side = x < px ? l : r, t = clamp((x - px) / (side[0] - px || 1)); return mix(py, side[1] - 3, t ** 1.7) + (fbm(x / 30, py / 9) - .5) * 7 * (1 - t); };
const heapShape = b => { const [x0, x1] = [b.rim[0][0], b.rim.at(-1)[0]], top = []; for (let x = x1; x >= x0; x -= 4) top.push([x, heapTop(b, x)]); return [...b.rim, ...top]; };

const union = new Float32Array(N), pieces = [];
const cut = (kind, { x: bx, y: by, w: bw, h: bh, m }, bed) => { // take what the spices in front have not claimed (reaching a pixel under them, so no seam shows)
  const A = new Float32Array(bw * bh); let x0 = bw, y0 = bh, x1 = 0, y1 = 0, sx = 0, sy = 0, sa = 0;
  for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) { const k = y * bw + x; if (!m[k]) continue; const v = m[k] / 255 * (1 - clamp((union[(y + by) * W + x + bx] - .985) * 90)); if (v < .02) continue; A[k] = v; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); sx += x * v; sy += y * v; sa += v; }
  if (sa < 60) return console.log('  nothing left of a', kind);
  const w = x1 - x0 + 1, h = y1 - y0 + 1, a = new Float32Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) a[y * w + x] = A[(y + y0) * bw + x + x0];
  pieces.push({ kind, bed, x: x0 + bx, y: y0 + by, w, h, cx: sx / sa + bx, cy: sy / sa + by, a });
  for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) { const i = (y + by) * W + x + bx; union[i] = Math.max(union[i], m[y * bw + x] / 255); }
};
const masks = await Promise.all(outlines.map(o => raster([o.shape])));
outlines.forEach((o, i) => cut(o.kind, masks[i], 0));
const keep = await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><rect width="100%" height="100%"/><g fill="#fff">${bodies.map(s => `<path d="M${s.map(p => p.join(' ')).join('L')}Z"/>`).join('')}</g></svg>`)).extractChannel(0).raw().toBuffer();
const spare = r => { for (let y = 0; y < r.h; y++) for (let x = 0; x < r.w; x++) r.m[y * r.w + x] *= 1 - keep[(y + r.y) * W + x + r.x] / 255; return r; };
for (const b of bowls) cut(b.kind, spare(await raster([heapShape(b), ...b.near], 7)), 1);
for (const g of around) { const r = await raster(g.extra ? [g.extra, ...g.near] : g.near, 7); cut(g.kind, g.extra ? spare(r) : r, 1); }

// pack them, tallest first, on shelves
const SW = 1024, PAD = 3; let px = PAD, py = PAD, shelf = 0;
for (const p of [...pieces].sort((a, b) => b.h - a.h)) { if (px + p.w + PAD > SW) { px = PAD; py += shelf + PAD * 2; shelf = 0; } p.ax = px; p.ay = py; px += p.w + PAD * 2; shelf = Math.max(shelf, p.h); }
const SH = py + shelf + PAD, sheet = Buffer.alloc(SW * SH * 4);
for (const p of pieces) for (let y = -PAD; y < p.h + PAD; y++) for (let x = -PAD; x < p.w + PAD; x++) { // colour runs on past the edge, transparent, so filtering never picks up black
  const X = clamp(p.x + x, 0, W - 1), Y = clamp(p.y + y, 0, H - 1), i = Y * W + X, ox = p.ax + x, oy = p.ay + y; if (ox < 0 || oy < 0 || ox >= SW || oy >= SH) continue;
  const o = (oy * SW + ox) * 4, inside = x >= 0 && y >= 0 && x < p.w && y < p.h; for (let c = 0; c < 3; c++) sheet[o + c] = rgb[i * 3 + c]; sheet[o + 3] = inside ? Math.round(p.a[y * p.w + x] * 255) : 0;
}
console.log(`sh-spices ${SW}x${SH}`.padEnd(24), kb((await sharp(sheet, { raw: { width: SW, height: SH, channels: 4 } }).webp({ quality: 80, alphaQuality: 85, effort: 5 }).toFile(out + 'sh-spices.webp')).size), pieces.length, 'pieces');

// ---------- the table afterwards ----------
// push-pull fill of the holes from the surroundings, then grain, then powder heaped in the bowls and left where the loose spices stood
const grow = await sharp(Buffer.from(union.map(v => v * 255)), { raw: { width: W, height: H, channels: 1 } }).blur(3).extractChannel(0).raw().toBuffer();
let lv = { w: W, h: H, c: new Float32Array(N * 3), a: new Float32Array(N) };
for (let i = 0; i < N; i++) { lv.a[i] = grow[i] > 5 ? 0 : keep[i] > 60 ? .01 : 1; /* fill from the backdrop and the table before the bowls */ for (let c = 0; c < 3; c++) lv.c[i * 3 + c] = rgb[i * 3 + c]; }
const pyr = [lv];
while (lv.w > 2 && lv.h > 2) {
  const w = Math.ceil(lv.w / 2), h = Math.ceil(lv.h / 2), n = { w, h, c: new Float32Array(w * h * 3), a: new Float32Array(w * h) };
  for (let y = 0; y < lv.h; y++) for (let x = 0; x < lv.w; x++) { const s = y * lv.w + x, d = (y >> 1) * w + (x >> 1), k = lv.a[s]; n.a[d] += k; for (let c = 0; c < 3; c++) n.c[d * 3 + c] += lv.c[s * 3 + c] * k; }
  for (let d = 0; d < w * h; d++) { if (n.a[d] > 0) for (let c = 0; c < 3; c++) n.c[d * 3 + c] /= n.a[d]; n.a[d] = Math.min(1, n.a[d]); }
  pyr.push(lv = n);
}
for (let l = pyr.length - 2; l >= 0; l--) {
  const a = pyr[l], b = pyr[l + 1];
  for (let y = 0; y < a.h; y++) for (let x = 0; x < a.w; x++) {
    const i = y * a.w + x, k = a.a[i]; if (k >= 1) continue;
    const fx = clamp(x / 2 - .25, 0, b.w - 1), fy = clamp(y / 2 - .25, 0, b.h - 1), x0 = fx | 0, y0 = fy | 0, x1 = Math.min(b.w - 1, x0 + 1), y1 = Math.min(b.h - 1, y0 + 1), tx = fx - x0, ty = fy - y0;
    for (let c = 0; c < 3; c++) { const up = mix(mix(b.c[(y0 * b.w + x0) * 3 + c], b.c[(y0 * b.w + x1) * 3 + c], tx), mix(b.c[(y1 * b.w + x0) * 3 + c], b.c[(y1 * b.w + x1) * 3 + c], tx), ty); a.c[i * 3 + c] = mix(up, a.c[i * 3 + c], k); }
    a.a[i] = 1;
  }
}
const after = Float32Array.from(pyr[0].c); for (let i = 0; i < N; i++) if (union[i] <= .02) for (let c = 0; c < 3; c++) after[i * 3 + c] = rgb[i * 3 + c];
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x, k = clamp(grow[i] / 40); if (!k) continue; const g = 1 + k * ((fbm(x / 9, y / 6) - .5) * .5 + (hash(x, y) - .5) * .25); for (let c = 0; c < 3; c++) after[i * 3 + c] *= g; }
const powder = { pod: [146, 136, 68], corn: [84, 68, 54], stick: [170, 88, 38], star: [186, 104, 36], chilli: [186, 34, 16], clove: [112, 58, 32] };
const heap = (i, x, y, topY, baseY, slope, col, k) => { // lit from the upper left like the photograph, with a grain
  const d = clamp((y - topY) / Math.max(8, baseY - topY)), lum = (.95 - slope * .55 - d * .5) * (.78 + .44 * fbm(x / 14, y / 7)) * (.72 + .56 * hash(x, y)) * (.85 + .3 * hash(x >> 1, y >> 1));
  for (let c = 0; c < 3; c++) after[i * 3 + c] = mix(after[i * 3 + c], clamp(col[c] * lum * .92, 0, 255), k);
};
for (const b of bowls) { // only where a whole spice or a gap covers it at the start
  const { x: bx, y: by, w, h, m } = await raster([heapShape(b)]), half = (b.rim.at(-1)[0] - b.rim[0][0]) / 2;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (m[y * w + x]) { const X = x + bx, Y = y + by; heap(Y * W + X, X, Y, heapTop(b, X), b.rim[3][1], (X - b.peak[0]) / half * .8, powder[b.kind], m[y * w + x] / 255); }
}
for (const p of pieces) { // a light dusting where the loose ones lay
  if (p.bed || p.kind === 'stick' || p.kind === 'chilli' || (p.kind !== 'star' && p.cy < 628) || (p.kind === 'clove')) continue;
  for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) { const X = x + p.x, Y = y + p.y, i = Y * W + X, dx = (X - p.cx) / (p.w * (p.kind === 'star' ? .3 : .5)), dy = (Y - (p.y + p.h * .72)) / (p.h * .3), r = Math.hypot(dx, dy) + (fbm(X / 12, Y / 8) - .5) * .7; const k = p.a[y * p.w + x] * clamp((1 - r) * 1.6) * (.35 + .65 * hash(X, Y)) * .8; if (k > .01) heap(i, X, Y, p.y + p.h * .4, p.y + p.h * 1.1, dx * .5, powder[p.kind], k); }
}
console.log('sh-after'.padEnd(24), kb((await sharp(Buffer.from(after.map(v => clamp(v, 0, 255))), { raw: { width: W, height: H, channels: 3 } }).webp({ quality: 74, effort: 5 }).toFile(out + 'sh-after.webp')).size));

// ---------- puffs of powder ----------
const cloud = await sharp(src + 'powder-cloud.png').ensureAlpha().raw().toBuffer({ resolveWithObject: true }), CW = cloud.info.width, CH = cloud.info.height;
const T = 320, patches = [[430, 420, 400], [860, 380, 430], [1230, 330, 400], [1130, 620, 420], [430, 620, 420], [1430, 500, 420], [1440, 240, 380], [640, 610, 400]];
const puffs = Buffer.alloc(T * 4 * T * 2 * 4);
patches.forEach(([cx, cy, size], n) => {
  const L = new Float32Array(T * T), A = new Float32Array(T * T);
  for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
    const X = Math.round(clamp(cx + (x / T - .5) * size, 0, CW - 1)), Y = Math.round(clamp(cy + (y / T - .5) * size, 0, CH - 1)), o = (Y * CW + X) * 4, d = cloud.data;
    L[y * T + x] = Math.max(d[o], d[o + 1], d[o + 2]) * .6 + (d[o] * .3 + d[o + 1] * .59 + d[o + 2] * .11) * .4;
    const r = Math.hypot(x / T - .5, y / T - .5) * 2, wob = (fbm(x / T * 5 + n * 31, y / T * 5) - .5) * .9; A[y * T + x] = d[o + 3] / 255 * ease(clamp((.92 - r + wob * (r + .25)) * 1.7)) * ease(clamp((1 - r) * 6));
  }
  const seen = [...L].filter((_, i) => A[i] > .3).sort((a, b) => a - b), lo = seen[(seen.length * .03) | 0], hi = seen[(seen.length * .985) | 0]; // each patch stretched to its own full range
  for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) { const i = y * T + x, o = (((n >> 2) * T + y) * T * 4 + (n & 3) * T + x) * 4, v = Math.round(clamp((L[i] - lo) / (hi - lo)) * 255); puffs[o] = puffs[o + 1] = puffs[o + 2] = v; puffs[o + 3] = Math.round(A[i] * 255); }
});
console.log('sh-puffs'.padEnd(24), kb((await sharp(puffs, { raw: { width: T * 4, height: T * 2, channels: 4 } }).webp({ quality: 70, alphaQuality: 70, effort: 5 }).toFile(out + 'sh-puffs.webp')).size));

// kind, whether it is a gap, place in the photograph, size, place on the sheet; drawn back to front
const kinds = ['pod', 'corn', 'stick', 'star', 'chilli', 'clove'];
writeFileSync(new URL('./hero-elements.json', import.meta.url), JSON.stringify({ w: W, h: H, sw: SW, sh: SH, els: [...pieces].reverse().map(p => [kinds.indexOf(p.kind), p.bed, p.x, p.y, p.w, p.h, p.ax, p.ay]) }) + '\n');
