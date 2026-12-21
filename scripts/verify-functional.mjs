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
// origins stay hidden everywhere until company.originsConfirmed is set in scripts/data.mjs
check('origins: no origin filter or label while unconfirmed', (await page.$$('[data-filter="Vietnam"], .pcard__origin')).length === 0);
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
await mp.goto(BASE + 'index.html'); await mp.waitForSelector('.chero.is-live');
check('mobile: journey is a vertical sequence, not pinned', await mp.$eval('.jr-stage', e => !e.classList.contains('is-cinema') && !e.closest('.pin-spacer')));
check('mobile: hero scene fills the screen width', await mp.$eval('.chero__canvas', e => e.clientWidth === 390));

// 8. Homepage: the agreed sections only, in order; working CTAs; unique photography
await page.goto(BASE + 'index.html'); await page.waitForTimeout(400);
check('hero headline visible immediately', await page.$eval('.chero h1', e => e.getBoundingClientRect().height > 0 && getComputedStyle(e).visibility === 'visible'));
await page.waitForTimeout(1200);
check('hero scene is live', await page.$eval('.chero', e => e.classList.contains('is-live')));
await page.click('[data-motion-toggle]');
const px = () => page.$eval('.chero__canvas', c => { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let h = 0; for (let i = 0; i < d.length; i += 97) h = (h * 31 + d[i]) | 0; return h; });
const f1 = await px(); await page.waitForTimeout(400);
check('pause button freezes the hero', f1 === await px() && await page.getAttribute('[data-motion-toggle]', 'aria-pressed') === 'true');
await page.click('[data-motion-toggle]'); await page.waitForTimeout(400);
check('play button resumes the hero', f1 !== await px());
const order = await page.$$eval('main > section', ss => ss.map(s => s.id || s.className.split(' ')[0]));
check('homepage sections: hero, journey, products, approach, buyers, enquiry', JSON.stringify(order) === JSON.stringify(['chero', 'journey', 'products', 'approach', 'buyers', 'enquire']), order.join(','));
check('every temporary image carries a visible placeholder tag', (await page.$$('.ph-tag[data-placeholder]')).length === 4);
const { stops } = await import('./cinema-data.mjs');
check('journey stops match the data file', (await page.$$('.jr-stop')).length === stops.length);
// collection: next, keyboard and the enquiry hand-off
await page.$eval('.col-stage', e => e.scrollIntoView({ behavior: 'instant' }));
const shown = () => page.$$eval('.col-panel:not([hidden]) h3', h => h.map(x => x.textContent).join());
await page.click('[data-next]'); check('collection: next shows the second spice', await shown() === 'Cardamom', await shown());
await page.focus('.col-node[aria-pressed="true"]'); await page.keyboard.press('ArrowRight');
check('collection: arrow keys move on', await shown() === 'Cassia', await shown());
await page.click('.col-node[data-i="7"]'); check('collection: choosing on the ring works', await shown() === 'Red Chilli', await shown());
await page.click('.col-panel:not([hidden]) .btn'); await page.waitForURL(/contact\.html/);
check('collection: Enquire preselects that spice', await page.$eval('input[value="red-chilli"]', e => e.checked));
await page.goto(BASE + 'index.html');
const cards = await page.$$eval('#products .pcard', as => as.map(a => a.getAttribute('href')));
check('10 product cards, each to its own page', cards.length === 10 && new Set(cards).size === 10 && cards.every(h => /^products\/[a-z-]+\.html$/.test(h)), cards.length);
check('product cards share one image ratio', await page.$$eval('#products .pcard__media', ms => new Set(ms.map(m => (m.clientWidth / m.clientHeight).toFixed(2))).size === 1));
const ctas = await page.$$eval('.chero__ctas a, .enquire__ctas a', as => as.map(a => a.textContent.replace('→', '').trim().replace(/\s+/g, ' ') + '=' + a.getAttribute('href')));
check('hero and enquiry CTAs point to collection, journey, contact and WhatsApp', ctas.join('|') === 'Explore Our Spices=#products|Discover Their Origins=#journey|Start an Enquiry=contact.html|Contact Us on WhatsApp=https://wa.me/919656275128', ctas.join(' | '));
await page.click('#products .pcard[href="products/cumin.html"]'); await page.waitForURL(/cumin\.html/);
check('product card opens its product page', (await page.textContent('h1')).includes('Cumin'));

// 9. Reduced motion: scenes render static end states, no pinning
const rm = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
const rp = await rm.newPage(); const rerr = []; rp.on('pageerror', e => rerr.push(e.message));
await rp.goto(BASE + 'index.html'); await rp.waitForTimeout(1500);
check('reduced motion: hero is a composed still', await rp.$eval('.chero', e => e.classList.contains('is-live')) && await rp.$eval('.chero__canvas', c => { const d = c.getContext('2d').getImageData(c.width * .7 | 0, c.height * .45 | 0, 1, 1).data; return d[3] > 200; }));
check('reduced motion: journey is not pinned, nothing floats', await rp.$eval('.jr-stage', e => !e.classList.contains('is-cinema')) && await rp.$eval('.jr-float', e => getComputedStyle(e).animationName === 'none'));
const nj = await browser.newContext({ viewport: { width: 1440, height: 900 }, javaScriptEnabled: false });
const np = await nj.newPage(); await np.goto(BASE + 'index.html');
check('no JavaScript: headline, 4 stops and 10 products readable', await np.isVisible('.chero h1') && await np.isVisible('.chero__still') && (await np.locator('.jr-copy:visible').count()) === 4 && (await np.locator('#products .pcard:visible').count()) === 10);
await np.screenshot({ path: '.verify/nojs-home.png', fullPage: true }); await rp.screenshot({ path: '.verify/reduced-home.png', fullPage: true });
await rp.goto(BASE + 'private-label.html');
check('reduced motion: pack scene static', await rp.$eval('.pack-scene', e => e.classList.contains('is-static')));
check('reduced motion: no errors', rerr.length === 0, rerr.join('; '));

check('no page errors in run', errs.length === 0, errs.join('; '));
await browser.close();
console.log(results.join('\n'));
process.exitCode = results.some(r => r.startsWith('FAIL')) ? 1 : 0;
