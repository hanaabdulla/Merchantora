// Builds the journey map outline from Natural Earth 1:50m land (public domain).
//   node scripts/map.mjs <ne_50m_land.geojson>   -> source-images/journey-map.json
// Land outline only: no country borders are drawn.
import { readFileSync, writeFileSync } from 'node:fs';
const LON0 = 36, LON1 = 158, LAT0 = -44, LAT1 = 62, W = 1000;
const k = W / (LON1 - LON0), H = Math.round((LAT1 - LAT0) * k);
export const project = (lon, lat) => [(lon - LON0) * k, (LAT1 - lat) * k];
const g = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const clip = (ring, inside, cut) => {
  const out = [];
  ring.forEach((p, i) => { const q = ring[(i + ring.length - 1) % ring.length]; const a = inside(p), b = inside(q); if (a !== b) out.push(cut(q, p)); if (a) out.push(p); });
  return out;
};
const lerpX = x => (a, b) => [x, a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0])];
const lerpY = y => (a, b) => [a[0] + (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]), y];
let d = '';
for (const f of g.features) {
  const polys = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates;
  for (const [outer] of polys) {
    let r = outer.slice(0, -1);
    r = clip(r, p => p[0] >= LON0, lerpX(LON0)); if (r.length) r = clip(r, p => p[0] <= LON1, lerpX(LON1));
    if (r.length) r = clip(r, p => p[1] >= LAT0, lerpY(LAT0)); if (r.length) r = clip(r, p => p[1] <= LAT1, lerpY(LAT1));
    if (r.length < 3) continue;
    const pts = []; for (const p of r) { const [x, y] = project(...p); const l = pts.at(-1); if (!l || Math.hypot(x - l[0], y - l[1]) > 2.1) pts.push([+x.toFixed(1), +y.toFixed(1)]); }
    if (pts.length < 5) continue;
    d += 'M' + pts.map(p => p.join(' ')).join('L') + 'Z';
  }
}
// a representative point for each stop (not a Merchantora site)
const stops = { kerala: [76.2, 10.6], idukki: [77.1, 9.8], vietnam: [106.6, 21.9], indonesia: [128.9, -3.6] };
writeFileSync(new URL('../source-images/journey-map.json', import.meta.url), JSON.stringify({ w: W, h: H, d, stops: Object.fromEntries(Object.entries(stops).map(([n, p]) => [n, project(...p).map(v => +v.toFixed(1))])) }));
console.log('map', W, H, d.length, 'chars');
