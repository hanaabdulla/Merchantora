// Captures the still hero pictures from the live scene. Usage: npm run build, npm run serve, then npm run images:hero-still
import { chromium } from 'playwright-core';
import sharp from 'sharp';
const out = new URL('../public/assets/hero/', import.meta.url).pathname, base = process.env.BASE || 'http://127.0.0.1:4321/';
const b = await chromium.launch();
// Home and Private Label each have their own pair
await Promise.all([['', 'still'], ['private-label.html', 'pl-still']].flatMap(([path, pre]) => [[pre + '-wide-1920', 1920, 1080, 1, path], [pre + '-tall-780', 390, 780, 2, path]]).map(async ([name, width, height, deviceScaleFactor, path]) => {
  const p = await (await b.newContext({ viewport: { width, height }, deviceScaleFactor, reducedMotion: 'reduce' })).newPage();
  await p.goto(base + path); await p.waitForSelector('.chero.is-live'); await p.waitForTimeout(1500);
  await p.addStyleTag({ content: '.nav, .chero__inner, .chero__foot, .chero__shade, .skip { visibility: hidden !important; } .chero { height: 100vh; min-height: 0 !important; }' });
  await p.waitForTimeout(500);
  const { size } = await sharp(await p.screenshot()).webp({ quality: 72, effort: 6 }).toFile(`${out}${name}.webp`); console.log(name, (size / 1024).toFixed(0) + ' KB');
}));
await b.close();
