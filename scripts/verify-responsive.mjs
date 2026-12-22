// Seven widths on every page type: overflow, tap-target size and, on the hero, text contrast
// against every spice, through its light and its transitions. Usage: npm run serve (other terminal), then npm run verify:responsive
import { chromium, webkit } from 'playwright-core';
import sharp from 'sharp';
import { mkdirSync } from 'node:fs';
const BASE = process.env.BASE || 'http://127.0.0.1:4321/', OUT = '.verify/responsive/'; mkdirSync(OUT, { recursive: true });
const sizes = [[360, 740], [375, 667], [390, 844], [430, 932], [768, 1024], [1024, 768], [1440, 900], [1920, 1080]];
const pages = ['index.html', 'products.html', 'products/cardamom.html', 'sourcing.html', 'quality.html', 'export.html', 'private-label.html', 'about.html', 'insights.html', 'contact.html'];
const problems = [], lines = [];
const browser = await (process.env.ENGINE === 'webkit' ? webkit : chromium).launch();
const lin = v => { v /= 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }, lum = (r, g, b) => .2126 * lin(r) + .7152 * lin(g) + .0722 * lin(b);
await Promise.all([0, 1, 2, 3].map(async () => { for (let s; s = sizes.shift();) {
  const [w, h] = s, ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: w < 1100 }), page = await ctx.newPage();
  for (const p of pages) {
    await page.goto(BASE + p, { waitUntil: 'load' });
    const r = await page.evaluate(() => ({ over: document.documentElement.scrollWidth - innerWidth, small: innerWidth > 1100 ? [] : [...document.querySelectorAll('main .btn, main button, main input:not([type=checkbox]), main select, .burger')].filter(e => { const b = e.getBoundingClientRect(); return b.width && b.height && b.height < 43.5; }).map(e => e.className || e.name || e.tagName) }));
    const cut = await page.evaluate(() => [...document.querySelectorAll('.chero__inner *, .chero__foot, .chero__foot *, .phero__text *')].filter(e => { const b = e.getBoundingClientRect(); return b.width && (b.right > innerWidth + .5 || b.left < -.5); }).map(e => e.className || e.tagName));
    if (cut.length) problems.push(`${w}px ${p}: cut off at the side: ${[...new Set(cut)].join(', ')}`);
    if (r.over > 0) problems.push(`${w}px ${p}: overflows by ${r.over}px`);
    if (r.small.length) problems.push(`${w}px ${p}: small tap targets ${[...new Set(r.small)].join(', ')}`);
  }
  // hero: worst contrast of headline, text and spice name as the camera moves in
  await page.goto(BASE, { waitUntil: 'load' }); await page.waitForSelector('.chero.is-live'); await page.waitForTimeout(3400);
  const boxes = await page.evaluate(() => { document.querySelector('.chero').scene.stop();
    const box = (sel, need) => { const e = document.querySelector(sel), g = document.createRange(); g.selectNodeContents(e); const lines = [], walk = document.createTreeWalker(e, NodeFilter.SHOW_TEXT); while (walk.nextNode()) { g.selectNodeContents(walk.currentNode); lines.push(...g.getClientRects()); } // the lettering only, not the empty line beside it
      const x = Math.min(...lines.map(l => l.left)), y = Math.min(...lines.map(l => l.top)); return { sel, need, x, y, w: Math.max(...lines.map(l => l.right)) - x, h: Math.max(...lines.map(l => l.bottom)) - y }; };
    return { fits: document.querySelector('.chero__ctas').getBoundingClientRect().bottom <= innerHeight, b: [box('.chero h1', 3), box('.chero__text', 4.5), box('.chero__now b', 4.5)] }; });
  if (!boxes.fits) lines.push(`${w}x${h}: buttons sit below the first screen`);
  await page.screenshot({ path: `${OUT}hero-${w}.png` });
  await page.addStyleTag({ content: '.chero__inner, .chero__foot, .nav { visibility: hidden !important }' });
  const worst = boxes.b.map(() => 99);
  const n = await page.$eval('.chero', e => JSON.parse(e.dataset.spices).spices.length);
  const states = [...Array(n).keys()].flatMap(i => [1, 3, 8, 20, 40].map(since => [i, since, 9]));
  for (const [i, since, change] of states) {
    await page.evaluate(async ([i, since, change]) => { const x = document.querySelector('.chero').scene; await x.plate(i); Object.assign(x.S, { cur: i, prev: -1, sincePrev: 7.6, since, change, intro: 9, travel: i * .31 + since * .05, t: i * 8 + since, px: 0, py: 0, scroll: 0 }); x.draw(); await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); }, [i, since, change]);
    const shot = await page.screenshot({ clip: { x: 0, y: 0, width: w, height: h } });
    for (const [i, b] of boxes.b.entries()) {
      const left = Math.max(0, Math.floor(b.x)), top = Math.floor(b.y), width = Math.min(w - left, Math.ceil(b.w)), height = Math.ceil(b.h); if (top + height > h) continue;
      const px = await sharp(shot).extract({ left, top, width, height }).removeAlpha().resize(48, 24, { fit: 'fill' }).raw().toBuffer(); // small-patch averages
      const a = i === 1 ? .76 : 1; /* the supporting line is ivory at 76% */ for (let k = 0; k < px.length; k += 3) { const [r, g, c] = [px[k], px[k + 1], px[k + 2]], bg = lum(r, g, c), fg = lum(241 * a + r * (1 - a), 232 * a + g * (1 - a), 217 * a + c * (1 - a)); worst[i] = Math.min(worst[i], (fg + .05) / (bg + .05)); }
    }
  }
  boxes.b.forEach((b, i) => { if (worst[i] < b.need) problems.push(`${w}px hero ${b.sel}: contrast ${worst[i].toFixed(2)} (needs ${b.need})`); });
  lines.push(`${w}x${h}: worst contrast headline ${worst[0].toFixed(1)}, text ${worst[1].toFixed(1)}, spice name ${worst[2].toFixed(1)}`);
  await ctx.close();
} }));
await browser.close();
console.log(lines.join('\n')); console.log(problems.length ? 'PROBLEMS\n' + problems.join('\n') : 'All widths pass.'); process.exitCode = problems.length ? 1 : 0;
