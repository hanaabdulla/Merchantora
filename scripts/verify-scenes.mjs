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
await wait(2600); await shot('01-hero');
await page.mouse.move(vp.width * .8, vp.height * .3); await wait(1300); await shot('02-hero-parallax');

await scrollTo('.constellation', 0, -vp.height * .55); await wait(500); await shot('03-constellation-enter');
await scrollTo('.constellation', 0, 0); await wait(500); await shot('04-constellation-settled');
await scrollTo('.collection', 0, -120); await wait(1400); await shot('05-collection');

await scrollTo('.basket-scene', 0, -60); await wait(700); await shot('06-basket-pouring');
await wait(900); await shot('07-basket-filling');
await wait(3500); await shot('08-basket-settled');

for (const p of [.05, .45, .95]) { await scrollTo('.journey__pin', p); await wait(700); await shot(`09-journey-${p}`); }

for (const p of [0, .3, .55, .9]) { await scrollTo('.dust-scene', p); await wait(1200); await shot(`10-dust-${p}`); }

await page.goto(BASE + 'private-label.html', { waitUntil: 'load' });
for (const p of [.12, .4, .66, .93]) { await scrollTo('.pack-scene', p); await wait(1800); await shot(`11-pack-${p}`); }

await page.goto(BASE + 'export.html', { waitUntil: 'load' });
for (const p of [.05, .45, .62, .98]) { await scrollTo('.ship-scene', p); await wait(500); await shot(`12-ship-${p}`); }

await page.goto(BASE + 'products/cardamom.html', { waitUntil: 'load' });
await wait(1200); await shot('13-product-hero');

await browser.close();
console.log(errors.length ? 'ERRORS:\n' + errors.join('\n') : `Captured scenes (${mode}), no errors.`);
