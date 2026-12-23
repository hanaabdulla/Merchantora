// Homepage hero plate: the supplied spice arrangement composed as one wide still life.
// Usage: node scripts/hero-table.mjs  ->  source-images/hero/table.jpg (then npm run images:hero -- table)
//
// The arrangement fills the right of the frame at full height and runs off the top, right and
// bottom edges; on the left it continues into a deep green-charcoal surface that holds the
// headline. One grade over the whole plate: shadows towards forest green, spices kept warm,
// and a key light from the upper right that falls away towards the words.
import sharp from 'sharp';
const src = new URL('../source-images/hero/', import.meta.url).pathname;
const W = 3400, H = 2000;
const A = 1960, AX = 1500, AY = 30; // arrangement size and position on the plate
const arr = await sharp(src + 'arrangement.jpg').resize(A, A).removeAlpha().raw().toBuffer();
// where the spices are: blurred brightness, so pieces outlast the dark wood between them as the picture fades
const lum = await sharp(src + 'arrangement.jpg').resize(A, A).greyscale().blur(5).raw().toBuffer();
// surface: the arrangement's own left edge, mirrored and blurred far out of focus, so its grain continues
const strip = await sharp(await sharp(await sharp(src + 'arrangement.jpg').resize(A, A).toBuffer()).extract({ left: 0, top: 0, width: 700, height: A }).flop().toBuffer()).resize(AX + 140, H, { fit: 'fill' }).blur(60).removeAlpha().raw().toBuffer();
const field = [17, 33, 26]; // deep forest
// low-frequency noise for an irregular, natural edge between spices and surface
const rnd = (() => { let s = 11; return () => (s = s * 16807 % 2147483647) / 2147483647; })();
const waves = Array.from({ length: 5 }, (_, i) => [rnd() * 6.28, (i + 1) * 1.7, .5 / (i + 1)]);
const wobble = y => waves.reduce((a, [p, f, amp]) => a + Math.sin(y / H * f * 6.28 + p) * amp, 0);
const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const out = Buffer.alloc(W * H * 3);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const o = (y * W + x) * 3;
  // surface colour: blurred grain, darkened and pulled into the forest field
  let r, g, b;
  { const sx = Math.min(AX + 139, x), so = (y * (AX + 140) + sx) * 3, k = .26;
    // faint grain of a dark wooden table: long horizontal streaks and fine film grain
    const streak = Math.sin(y * .043 + Math.sin(x * .0021 + y * .004) * 2.2) * .5 + Math.sin(y * .17 + x * .0008) * .25, grain = (rnd() - .5) * 3;
    r = field[0] + strip[so] * k * .55 + streak * 2.4 + grain; g = field[1] + strip[so + 1] * k * .5 + streak * 2.2 + grain; b = field[2] + strip[so + 2] * k * .42 + streak * 1.6 + grain; }
  const ax = x - AX, ay = y - AY;
  if (ax >= 0 && ay >= 0 && ax < A && ay < A) {
    const ao = (ay * A + ax) * 3, base = sm(0, 820, ax + wobble(y) * 200 - 60);
    const piece = sm(.16, .42, lum[ay * A + ax] / 255), edge = Math.min(1, base * (1 + piece * 1.6)) * sm(0.02, .6, base) * sm(0, 160, ay) * sm(0, 160, A - ay);
    r += (arr[ao] - r) * edge; g += (arr[ao + 1] - g) * edge; b += (arr[ao + 2] - b) * edge;
  }
  // grade: shadows to forest green, mid-tones and highlights stay warm
  const L = (.3 * r + .59 * g + .11 * b) / 255, sh = (1 - Math.min(1, L * 2.2)) ** 2;
  r = r * (1 - sh * .32) + field[0] * sh * .3; g = g * (1 - sh * .12) + field[1] * sh * .3; b = b * (1 - sh * .22) + field[2] * sh * .3;
  // key light from the upper right, falling away towards the headline and the foot of the frame
  const dx = (x - 2700) / 2300, dy = (y - 620) / 1700, light = .58 + .52 * Math.exp(-(dx * dx + dy * dy) * 1.25);
  const foot = 1 - .35 * sm(H * .72, H, y);
  const k = light * foot;
  out[o] = Math.min(255, r * k); out[o + 1] = Math.min(255, g * k); out[o + 2] = Math.min(255, b * k);
}
await sharp(out, { raw: { width: W, height: H, channels: 3 } }).jpeg({ quality: 93, mozjpeg: true }).toFile(src + 'table.jpg');
await sharp(src + 'table.jpg').resize(1400).toFile(process.env.PREVIEW || '/dev/null').catch(() => {});
console.log('table.jpg', W, H);
