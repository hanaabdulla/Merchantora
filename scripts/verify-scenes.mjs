// Captures each animated scene mid-motion (time- and scroll-based) for visual review.
// Usage: npm run serve (other terminal), then: node scripts/verify-scenes.mjs [desktop|mobile]
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';

const BASE = process.env.BASE || 'http://127.0.0.1:4321/';
const OUT = '.verify/scenes/';
mkdirSync(OUT, { recursive: true });
const mode = process.argv[2] || 'desktop';
const vp = mode === 'mobile' ? { width: 390, height: 844 } : { width: 1440, height: 900 };
const wait = ms => new Promise(r => setTimeout(r, ms));
const errors = [];

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: vp, isMobile: mode === 'mobile', hasTouch: mode === 'mobile', deviceScaleFactor: 1 });
const page = await ctx.newPage();
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => m.type() === 'error' && errors.push(m.text()));
const shot = name => page.screenshot({ path: `${OUT}${mode}-${name}.png` });
// scroll so that `sel` is at progress p of its pinned range (or its top at the viewport top)
const scrollTo = async (sel, p = 0, offset = 0) => {
  await page.evaluate(([s, p, o]) => {
    const el = document.querySelector(s); const r = el.getBoundingClientRect();
    const y = scrollY + r.top + Math.max(0, r.height - innerHeight) * p + o;
    window.scrollTo({ top: y, behavior: 'instant' });
  }, [sel, p, offset]);
};

await page.goto(BASE + 'index.html', { waitUntil: 'load' });
await wait(4200); await shot('01-hero');
for (const p of mode === 'mobile' ? [0, .3, .6, .95] : [0]) { await scrollTo('.jr-stage', p); await wait(1200); await shot(`02-journey-${p}`); }
for (const id of ['products', 'quality', 'private-label']) { await scrollTo('#' + id, 0, -40); await wait(1100); await shot('02-' + id); }
await scrollTo('#enquire', 0, -40); await wait(900); await shot('03-enquire');

await page.goto(BASE + 'private-label.html', { waitUntil: 'load' });
for (const p of [.1, .4, .66, .93]) { await scrollTo('.pack-scene', p); await wait(900); await shot(`20-pack-${p}`); }

await page.goto(BASE + 'export.html', { waitUntil: 'load' });
await wait(1500); await shot('21-export-hero'); await scrollTo('.ship', 0, -40); await wait(700); await shot('22-ship');

for (const pg of ['products', 'sourcing', 'quality', 'private-label', 'insights', 'about', 'contact']) {
  await page.goto(BASE + pg + '.html', { waitUntil: 'load' }); await wait(1800); await shot(`30-hero-${pg}`);
}
for (const pg of ['cardamom', 'black-pepper', 'cloves']) {
  await page.goto(BASE + 'products/' + pg + '.html', { waitUntil: 'load' }); await wait(1600); await shot(`31-pd-${pg}`);
}
await page.goto(BASE + 'products/cardamom.html', { waitUntil: 'load' });
await scrollTo('.cfeat', 0, -40); await wait(1200); await shot('32-pd-cardamom-feature');

await browser.close();
console.log(errors.length ? 'ERRORS:\n' + errors.join('\n') : `Captured scenes (${mode}), no errors.`);
