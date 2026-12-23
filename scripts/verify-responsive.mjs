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
    const cut = await page.evaluate(() => [...document.querySelectorAll('.chero__inner *, .chero__foot, .chero__foot *, .shero__inner *, .shero__foot, .shero__foot *, .phero__text *')].filter(e => { const b = e.getBoundingClientRect(); return b.width && (b.right > innerWidth + .5 || b.left < -.5); }).map(e => e.className || e.tagName));
    if (cut.length) problems.push(`${w}px ${p}: cut off at the side: ${[...new Set(cut)].join(', ')}`);
    if (r.over > 0) problems.push(`${w}px ${p}: overflows by ${r.over}px`);
    if (r.small.length) problems.push(`${w}px ${p}: small tap targets ${[...new Set(r.small)].join(', ')}`);
  }
  // hero: worst contrast of headline, text and eyebrow at several points of the scroll run, while the words are still shown
  await page.goto(BASE, { waitUntil: 'load' }); await page.waitForTimeout(1800);
  const fits = await page.evaluate(() => document.querySelector('.shero__ctas').getBoundingClientRect().bottom <= innerHeight);
  if (!fits) lines.push(`${w}x${h}: buttons sit below the first screen`);
  await page.screenshot({ path: `${OUT}hero-${w}.png` });
  const sels = [['.shero h1', 3], ['.shero__text', 4.5], ['.shero__eyebrow', 4.5]], worst = sels.map(() => 99), boxes = { b: sels.map(([sel, need]) => ({ sel, need })) };
  for (const f of [0, .15, .3, .45, .6, .75, .9]) {
    const st = await page.evaluate(async f => { const e = document.querySelector('.shero'); scrollTo({ top: e.offsetTop + Math.max(0, e.offsetHeight - innerHeight) * f, behavior: 'instant' });
      const at = performance.now(), want = f * .8; while (e.scene && Math.abs(e.scene.p - want) > .004 && performance.now() - at < 3000) await new Promise(r => setTimeout(r, 40)); /* the picture eases up to the scroll position */ await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
      const box = sel => { const e = document.querySelector(sel), g = document.createRange(), lines = [], walk = document.createTreeWalker(e, NodeFilter.SHOW_TEXT); while (walk.nextNode()) { g.selectNodeContents(walk.currentNode); lines.push(...g.getClientRects()); } if (!lines.length) return null; // hidden at this size; the lettering only
        const x = Math.min(...lines.map(l => l.left)), y = Math.min(...lines.map(l => l.top)); return { x, y, w: Math.max(...lines.map(l => l.right)) - x, h: Math.max(...lines.map(l => l.bottom)) - y }; };
      return { o: +getComputedStyle(document.querySelector('.shero__inner')).opacity, b: ['.shero h1', '.shero__text', '.shero__eyebrow'].map(box) }; }, f);
    if (st.o < .6) continue; // the words have faded out by this point of the run
    await page.addStyleTag({ content: '.shero__inner, .shero__foot, .nav { visibility: hidden !important }' });
    await page.waitForTimeout(60); const shot = await page.screenshot({ clip: { x: 0, y: 0, width: w, height: h } });
    await page.evaluate(() => document.querySelectorAll('style').forEach(s => s.textContent.startsWith('.shero__inner, .shero__foot, .nav') && s.remove()));
    for (const [i, b] of st.b.entries()) {
      if (!b) { worst[i] = undefined; continue; }
      const left = Math.max(0, Math.floor(b.x)), top = Math.max(0, Math.floor(b.y)), width = Math.min(w - left, Math.ceil(b.w)), height = Math.ceil(b.h); if (top + height > h) continue;
      const px = await sharp(shot).extract({ left, top, width, height }).removeAlpha().resize(48, 24, { fit: 'fill' }).raw().toBuffer(); // small-patch averages
      const a = (i === 1 ? .76 : 1) * st.o; /* the supporting line is ivory at 76% */ for (let k = 0; k < px.length; k += 3) { const [r, g, c] = [px[k], px[k + 1], px[k + 2]], bg = lum(r, g, c), fg = lum(241 * a + r * (1 - a), 232 * a + g * (1 - a), 217 * a + c * (1 - a)); if (worst[i] !== undefined) worst[i] = Math.min(worst[i], (fg + .05) / (bg + .05)); }
    }
  }
  boxes.b.forEach((b, i) => { if (worst[i] !== undefined && worst[i] < b.need) problems.push(`${w}px hero ${b.sel}: contrast ${worst[i].toFixed(2)} (needs ${b.need})`); });
  lines.push(`${w}x${h}: worst contrast headline ${worst[0].toFixed(1)}, text ${worst[1].toFixed(1)}, eyebrow ${worst[2] === undefined ? 'hidden' : worst[2].toFixed(1)}`);
  await ctx.close();
} }));
await browser.close();
console.log(lines.join('\n')); console.log(problems.length ? 'PROBLEMS\n' + problems.join('\n') : 'All widths pass.'); process.exitCode = problems.length ? 1 : 0;
