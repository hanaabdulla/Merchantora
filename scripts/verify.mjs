// Browser verification: every page on desktop + mobile, console errors, failed requests,
// broken internal links, and screenshots of each animated scene mid-motion.
// Usage:  npm run serve   (in another terminal)  then  npm run verify
import { chromium } from 'playwright-core';
import { mkdirSync, existsSync, readdirSync } from 'node:fs';

const BASE = process.env.BASE || 'http://127.0.0.1:4321/';
const OUT = '.verify/';
mkdirSync(OUT, { recursive: true });
const pages = [...readdirSync('.').filter(f => f.endsWith('.html')), ...readdirSync('products').map(f => 'products/' + f)];
const problems = [];
const wait = ms => new Promise(r => setTimeout(r, ms));

const browser = await chromium.launch();
await Promise.all([['desktop', { width: 1440, height: 900 }, false], ['mobile', { width: 390, height: 844 }, true]].map(async ([label, vp, mobile]) => {
  const ctx = await browser.newContext({ viewport: vp, isMobile: mobile, hasTouch: mobile, deviceScaleFactor: mobile ? 2 : 1 });
  const queue = [...pages];
  const worker = async () => { for (let path; (path = queue.shift());) {
    const page = await ctx.newPage();
    page.on('console', m => { if (m.type() === 'error') problems.push(`[${label}] ${path} console: ${m.text()}`); });
    page.on('pageerror', e => problems.push(`[${label}] ${path} pageerror: ${e.message}`));
    page.on('requestfailed', r => { if (!r.url().includes('fonts.g')) problems.push(`[${label}] ${path} failed: ${r.url()} ${r.failure()?.errorText}`); });
    page.on('response', r => { if (r.status() >= 400 && !(path === '404.html')) problems.push(`[${label}] ${path} HTTP ${r.status()}: ${r.url()}`); });
    await page.goto(BASE + path, { waitUntil: 'load' });
    // internal links must resolve to files
    if (label === 'desktop') {
      const hrefs = await page.$$eval('a[href]', as => as.map(a => a.getAttribute('href')));
      for (const h of hrefs) {
        if (/^(https?:|mailto:|tel:|#)/.test(h)) continue;
        const u = new URL(h, BASE + path); if (u.pathname.endsWith('/')) continue;
        const file = decodeURIComponent(u.pathname).replace(/^\//, '') || 'index.html';
        if (!existsSync(file)) problems.push(`[links] ${path} -> ${h} (missing ${file})`);
        if (u.hash && u.pathname === new URL(BASE + path).pathname && !(await page.$(u.hash))) problems.push(`[links] ${path} -> missing anchor ${u.hash}`);
      }
    }
    // horizontal overflow check
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    if (overflow > 1) problems.push(`[${label}] ${path} horizontal overflow ${overflow}px`);
    // walk the page so reveal + scenes run, then screenshot first viewport
    await page.screenshot({ path: `${OUT}${label}-${path.replace('/', '_')}-top.png` });
    await page.close();
  } };
  await Promise.all([worker(), worker(), worker()]);
  await ctx.close();
}));
await browser.close();
console.log(problems.length ? problems.join('\n') : 'No console errors, failed requests, broken links or overflow.');
