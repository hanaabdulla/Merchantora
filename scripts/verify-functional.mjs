// Functional checks for interactive features. Usage: npm run serve, then node scripts/verify-functional.mjs
import { chromium } from 'playwright-core';
const BASE = process.env.BASE || 'http://127.0.0.1:4321/';
const results = [];
const check = (name, ok, extra = '') => results.push(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra ? ' — ' + extra : ''}`);

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await ctx.newPage();
const errs = []; page.on('pageerror', e => errs.push(e.message));

// 1. Product filtering + search + URL sync
await page.goto(BASE + 'products.html');
const visibleCount = () => page.$$eval('[data-filter-grid] .pcard', cs => cs.filter(c => !c.hidden).length);
check('products: all 10 cards initially', await visibleCount() === 10);
await page.click('[data-filter="seeds-pods"]');
check('filter: Seeds & pods shows 4', await visibleCount() === 4, String(await visibleCount()));
check('filter: URL updated', page.url().includes('category=seeds-pods'));
await page.click('[data-filter="Vietnam"]');
check('filter: Vietnam origin shows 2 (cassia, star anise)', await visibleCount() === 2, String(await visibleCount()));
await page.click('[data-filter="all"]');
await page.fill('#product-search', 'clove');
check('search: "clove" shows 1', await visibleCount() === 1);
await page.fill('#product-search', 'zzz');
check('search: empty state shown', await page.$eval('[data-empty]', e => e.classList.contains('show')));
await page.click('[data-empty] [data-reset]');
check('search: reset restores 10', await visibleCount() === 10);
await page.goto(BASE + 'products.html?category=bark-rhizome');
check('filter: deep link ?category=bark-rhizome shows 2', await visibleCount() === 2);

// 2. Card -> detail page, related links, prev/next, direct URL refresh
await page.goto(BASE + 'products.html');
await page.click('.pcard[href$="star-anise.html"]');
await page.waitForURL(/star-anise\.html/);
check('card navigates to detail page', (await page.textContent('h1')).includes('Star Anise'));
await page.reload();
check('detail page survives refresh', (await page.textContent('h1')).includes('Star Anise'));
const rel = await page.$$eval('.pgrid .pcard', as => as.map(a => a.getAttribute('href')));
check('related products link to detail pages', rel.length === 4 && rel.every(h => /products\/[a-z-]+\.html$/.test(h)), rel.join(','));
await page.click('.pd-nav a:last-child'); await page.waitForLoadState();
check('next-product link works', (await page.textContent('h1')).includes('Nutmeg'));

// 3. Enquiry list -> contact form pre-selection
await page.goto(BASE + 'products/cloves.html');
await page.click('.toggle-enq');
check('add to enquiry toggles pressed', await page.getAttribute('.toggle-enq', 'aria-pressed') === 'true');
check('nav count badge shows 1', (await page.textContent('.nav__cta [data-enq-count]')).trim() === '1');
await page.goto(BASE + 'contact.html?product=cumin');
const checked = await page.$$eval('input[name="products"]:checked', cs => cs.map(c => c.value).sort());
check('contact form preselects list + ?product', JSON.stringify(checked) === '["cloves","cumin"]', JSON.stringify(checked));

// 4. Form validation and compose
await page.click('#enquiry-form button[type="submit"]');
const invalid = await page.$$eval('#enquiry-form [aria-invalid="true"]', els => els.map(e => e.name));
check('empty submit flags name, email, destination', ['name', 'email', 'destination'].every(n => invalid.includes(n)), invalid.join(','));
check('error status shown', await page.$eval('.form__status', e => e.classList.contains('bad')));
await page.fill('#f-name', 'Test Buyer'); await page.fill('#f-email', 'not-an-email'); await page.fill('#f-dest', 'Rotterdam');
await page.click('#enquiry-form button[type="submit"]');
check('bad email rejected', (await page.textContent('#err-email')).length > 5);
await page.fill('#f-email', 'buyer@example.com');
await page.click('#enquiry-form button[type="submit"]').catch(() => {});
await page.waitForTimeout(400);
const ok = await page.$eval('.form__status', e => e.classList.contains('ok') && e.textContent.includes('ready'));
check('valid submit shows success + copy/open actions', ok);
const openHref = await page.getAttribute('.form__status a.btn', 'href');
check('composed mailto includes products + destination', openHref.startsWith('mailto:info@merchantora.in') && decodeURIComponent(openHref).includes('Cloves, Cumin') && decodeURIComponent(openHref).includes('Rotterdam'));

// 5. Quality accordion
await page.goto(BASE + 'quality.html');
await page.click('#qb2');
check('accordion opens clicked item, closes others', await page.getAttribute('#qb2', 'aria-expanded') === 'true' && await page.getAttribute('#qb0', 'aria-expanded') === 'false');

// 6. Insights chart tabs
await page.goto(BASE + 'insights.html');
const d0 = await page.getAttribute('.chart path.ln', 'd');
await page.click('[data-series="1"]');
check('chart tab redraws line', d0 !== await page.getAttribute('.chart path.ln', 'd'));

// 7. Mobile menu
const m = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
const mp = await m.newPage();
await mp.goto(BASE + 'index.html');
await mp.click('.burger');
await mp.waitForTimeout(900);
check('mobile menu opens', await mp.getAttribute('.burger', 'aria-expanded') === 'true' && !(await mp.$eval('#menu', e => e.hasAttribute('inert'))));
await mp.click('#menu a[href="sourcing.html"]');
await mp.waitForURL(/sourcing\.html/);
check('mobile menu link navigates', (await mp.textContent('h1')).includes('Sourced'));
check('mobile hero: photo loads at a width that covers a portrait screen', await (async () => { await mp.goto(BASE + 'index.html'); await mp.waitForTimeout(2000); return mp.$eval('.hero__photo img', e => e.complete && e.naturalWidth >= 1600); })());

// 8. Hero: headline visible at once; photograph loaded eagerly; no canvas, particles or replay control
await page.goto(BASE + 'index.html'); await page.waitForTimeout(400);
check('hero headline visible immediately', await page.$eval('.hero h1', e => e.getBoundingClientRect().height > 0 && getComputedStyle(e).visibility === 'visible'));
await page.waitForTimeout(1600);
check('hero photograph loaded', await page.$eval('.hero__photo img', e => e.complete && e.naturalWidth > 0 && e.getAttribute('fetchpriority') === 'high'));
check('hero has no canvas or replay control', (await page.$$('.hero canvas, .hero__replay, .hero__amb')).length === 0);
await page.evaluate(() => scrollTo({ top: innerHeight * .6, behavior: 'instant' })); await page.waitForTimeout(400);
check('hero type fades as the page scrolls', await page.$eval('.hero__inner', e => +getComputedStyle(e).opacity < .5));
await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
check('hero has no video', (await page.$$('.hero video')).length === 0);
// story: active stage follows scroll; all 8 stages present
check('story has 8 stages and frames', (await page.$$('[data-step]')).length === 8 && (await page.$$('.ss__viewer [data-frame]')).length === 8);
await page.evaluate(() => { const el = document.getElementById('stage-6'); const r = el.getBoundingClientRect(); scrollTo({ top: scrollY + r.top + r.height / 2 - innerHeight * .55, behavior: 'instant' }); }); await page.waitForTimeout(600);
check('story: stage 6 active on scroll', await page.$eval('#stage-6', e => e.classList.contains('is-active')) && (await page.textContent('[data-story-n]')) === '06');

// 9. Reduced motion: scenes render static end states, no pinning
const rm = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
const rp = await rm.newPage(); const rerr = []; rp.on('pageerror', e => rerr.push(e.message));
await rp.goto(BASE + 'index.html'); await rp.waitForTimeout(1500);
check('reduced motion: hero photograph shown without the light-up animation', await rp.$eval('.hero__photo img', e => getComputedStyle(e).animationName === 'none' && +getComputedStyle(e).opacity === 1));
check('reduced motion: dust scene static', await rp.$eval('.dust-scene', e => e.classList.contains('is-static')));
check('reduced motion: all story stages shown', (await rp.$$('.ss__step.is-active')).length === 8);
await rp.goto(BASE + 'private-label.html');
check('reduced motion: pack scene static', await rp.$eval('.pack-scene', e => e.classList.contains('is-static')));
check('reduced motion: no errors', rerr.length === 0, rerr.join('; '));

check('no page errors in run', errs.length === 0, errs.join('; '));
await browser.close();
console.log(results.join('\n'));
