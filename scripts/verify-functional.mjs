// Functional checks for interactive features. Usage: npm run serve, then node scripts/verify-functional.mjs
import { chromium, webkit } from 'playwright-core';
const BASE = process.env.BASE || 'http://127.0.0.1:4321/';
const results = [];
const check = (name, ok, extra = '') => results.push(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra ? ' — ' + extra : ''}`);

const engine = process.env.ENGINE === 'webkit' ? webkit : chromium;
const browser = await engine.launch(engine === chromium && process.platform === 'darwin' ? { channel: 'chromium', args: ['--use-angle=metal'] } : {}); // on the graphics card: the hero lowers its resolution on a software renderer
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await ctx.newPage();
const errs = []; page.on('pageerror', e => errs.push(`${page.url().replace(BASE, '')}: ${e.message}`));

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
await page.click('[data-filter="seeds-pods"]');
await page.click('.az a[href="#spice-cloves"]'); await page.waitForTimeout(900);
check('A to Z: a spice hidden by a filter is shown and reached', await visibleCount() === 10 && await page.$eval('#spice-cloves', e => { const r = e.getBoundingClientRect(); return !e.hidden && r.top > 0 && r.bottom < innerHeight; }));
check('A to Z: lists all ten spices alphabetically', (await page.$$eval('.az a', a => a.map(x => x.textContent))).join() === 'Black Pepper,Cardamom,Cassia,Cloves,Coriander,Cumin,Dry Ginger,Nutmeg & Mace,Red Chilli,Star Anise');
check('filters stay in reach while scrolling', await page.$eval('.catalog-bar', e => getComputedStyle(e).position === 'sticky' && e.getBoundingClientRect().top < 120));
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
check('product page: way back to all spices and named neighbours at the top', await page.getAttribute('.pd-trail__all', 'href') === '../products.html' && (await page.textContent('.pd-trail a[rel="next"]')).includes('Nutmeg') && (await page.textContent('.pd-trail a[rel="prev"]')).includes('Cassia'));
check('product page: related row names the same family', (await page.textContent('[aria-labelledby="rel-h"] .eyebrow')).startsWith('Same family'));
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
await page.evaluate(() => scrollTo(0, 0)); await page.waitForSelector('.qs--main.is-loupe');
const lens = () => page.$eval('.qs__loupe', e => getComputedStyle(e).transform);
const l0 = await lens(); await page.waitForTimeout(700);
check('quality hero: the loupe magnifies the sample and drifts by itself', l0 !== await lens() && await page.$eval('.qs__loupe', e => /pepper-macro/.test(e.style.backgroundImage)));
const fr = await (await page.$('.qs--main .qs__frame')).boundingBox(); await page.mouse.move(fr.x + fr.width * .2, fr.y + fr.height * .8); await page.waitForTimeout(1200);
check('quality hero: the loupe follows the pointer', await page.$eval('.qs__loupe', (e, w) => Math.abs(parseFloat(e.style.getPropertyValue('--lx')) - w * .2) < w * .08, fr.width));
check('quality hero: CTAs go to the enquiry and the five stages', await page.getAttribute('.qhero__ctas a.btn--gold', 'href') === 'contact.html' && await page.getAttribute('.qhero__ctas a.btn--ghost', 'href') === '#qc-h' && !!(await page.$('#qc-h')));
await page.goto(BASE + 'private-label.html');
await page.waitForSelector('.chero--label.is-live');
check('private label hero: its own photograph, the packaging, named as illustrative', await page.$eval('.chero--label', e => JSON.parse(e.dataset.spices).spices[0].file === 'packaging') && (await page.textContent('.chero__now')).includes('Shown for illustration'));
check('private label hero: enquiry CTA and a link to the packing sequence', await page.getAttribute('.chero__ctas a.btn--gold', 'href') === 'contact.html' && await page.getAttribute('.chero__ctas a.btn--ghost', 'href') === '#pack' && !!(await page.$('section#pack')));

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
const mreq = []; mp.on('request', r => mreq.push(r.url()));
await mp.goto(BASE + 'index.html'); await mp.waitForSelector('.shero.is-scroll'); await mp.waitForTimeout(2600);
check('mobile: loads the phone-size hero photograph and the cut-outs', mreq.some(u => /sh-arrangement-960/.test(u)) && mreq.some(u => /sh-spices/.test(u)) && !mreq.some(u => /sh-arrangement-1672/.test(u)), mreq.filter(u => /hero\//.test(u)).map(u => u.split('/').pop()).join(','));
check('mobile: the headline and both buttons fit the first screen', await mp.$eval('.shero__ctas', e => e.getBoundingClientRect().bottom <= innerHeight) && await mp.$eval('.shero h1', e => e.getBoundingClientRect().top >= 0));
check('mobile: journey is the desktop scene, held by the page itself', await mp.$eval('.jr-stage', e => e.classList.contains('is-cinema') && getComputedStyle(e).position === 'sticky' && !e.closest('.pin-spacer')));
{ // each stop takes the stage in turn, held at the top, with the map and the route between them
  const at = p => mp.evaluate(async p => { const j = document.querySelector('.journey'), s = document.querySelector('.jr-stage'), top = j.getBoundingClientRect().top + scrollY + s.previousElementSibling.offsetHeight, run = j.offsetHeight - s.previousElementSibling.offsetHeight - s.offsetHeight;
    scrollTo({ top: top + run * p, behavior: 'instant' }); await new Promise(r => setTimeout(r, 1100)); const o = e => +getComputedStyle(e).opacity * (getComputedStyle(e).visibility === 'visible');
    return { top: Math.round(s.getBoundingClientRect().top), on: [...document.querySelectorAll('.jr-stop')].findIndex(e => !e.inert), words: [...document.querySelectorAll('.jr-copy')].map(e => +(o(e) * (getComputedStyle(e.parentElement).visibility === 'visible')).toFixed(1)).join(), map: o(document.querySelector('.jr-map')) }; }, p);
  const seen = []; for (const p of [.05, .35, .645, .95]) seen.push(await at(p)); const between = await at((1 + .95) / 9.1);
  check('mobile: the four stops take the stage in turn', seen.map(s => s.on).join() === '0,1,2,3' && seen.every((s, i) => s.top === 0 && s.words === [0, 1, 2, 3].map(k => +(k === i)).join()), JSON.stringify(seen));
  check('mobile: the map shows between stops', between.map > .9, JSON.stringify(between));
  check('mobile: Skip journey goes on to the next section', await mp.getAttribute('.jr-skip', 'href') === '#quality');
}
await mp.goto(BASE + 'products.html');
await mp.selectOption('[data-family]', 'buds');
check('mobile products: the family menu filters', (await mp.$$eval('[data-filter-grid] .pcard', cs => cs.filter(c => !c.hidden).length)) === 1);
await mp.selectOption('[data-jump]', '#spice-cumin'); await mp.waitForTimeout(900);
check('mobile products: the spice menu shows the whole range and goes to that spice', await mp.$eval('#spice-cumin', e => { const r = e.getBoundingClientRect(); return !e.hidden && r.top > 0 && r.bottom < innerHeight; }) && await mp.$eval('[data-family]', e => e.value) === 'all');
check('mobile products: the menus are one row, the chip rows are hidden', await mp.isVisible('.catalog-bar__m') && !(await mp.isVisible('.az')) && await mp.$eval('.catalog-bar', e => e.offsetHeight < 80));

// 8. Homepage: the agreed sections only, in order; working CTAs; unique photography
await page.goto(BASE + 'index.html'); await page.waitForTimeout(400);
check('hero headline visible immediately', await page.$eval('.shero h1', e => e.getBoundingClientRect().height > 0 && getComputedStyle(e).visibility === 'visible'));
await page.waitForSelector('.shero.is-scroll'); await page.waitForTimeout(1200);
const hs = () => page.$eval('.shero', e => e.scene);
const hgo = async p => { // to scroll progress p: the stage lets go at .8, the rest runs while the next section comes in
  await page.evaluate(p => { const e = document.querySelector('.shero'), run = e.offsetHeight - innerHeight; scrollTo({ top: e.offsetTop + (p <= .8 ? p / .8 * run : run + (p - .8) / .2 * innerHeight * .5), behavior: 'instant' }); }, p);
  await page.waitForFunction(p => Math.abs(document.querySelector('.shero').scene.p - p) < .004, p, { timeout: 8000 }); await page.waitForTimeout(400); return hs(); };
const heroShot = () => page.locator('.sh-scene').evaluate(c => new Promise(r => { dispatchEvent(new Event('resize')); r(c.toDataURL('image/png')); })); // redrawn and read in the same task
await page.waitForFunction(() => document.querySelector('.shero').scene?.ready, null, { timeout: 15000 }); await page.waitForTimeout(200);
check('hero: the cut-out spices take over from the photograph', await page.$eval('.shero', e => e.classList.contains('is-split')) && (await hs()).shards > 400, JSON.stringify(await hs()));
const h0 = await hgo(0), i0 = await heroShot(), h10 = await hgo(.1);
check('hero: opens on whole spices and holds them', h0.cracked === 0 && h10.cracked === 0);
const h27 = await hgo(.27); check('hero: then they crack, still in place', h27.cracked > .8 && h27.broken < .4 && h27.powder === 0, JSON.stringify(h27));
const h42 = await hgo(.42), i42 = await heroShot(); check('hero: then they break apart, not yet powder', h42.broken > .7 && h42.powder < .3, JSON.stringify(h42));
const h72 = await hgo(.72); check('hero: every piece is powder before the stage lets go', h72.powder === 1 && await page.$eval('.shero__stick', e => Math.abs(e.getBoundingClientRect().top) < 1), JSON.stringify(h72));
await page.waitForTimeout(400); const still = await heroShot(); await page.waitForTimeout(500); check('hero: nothing plays by itself, the picture waits for the scroll', still === await heroShot());
await hgo(.9); check('hero: the powder is still settling as the next section comes in', await page.$eval('.statement', e => { const t = e.getBoundingClientRect().top; return t > 0 && t < innerHeight; }));
await hgo(.42); const again = await heroShot(); await hgo(0); check('hero: scrolling back puts the spices together again, exactly', again === i42 && (await hs()).cracked === 0 && i0 === await heroShot());
check('hero: no gap between the hero and the next section', await page.evaluate(() => Math.abs(document.querySelector('.shero').getBoundingClientRect().bottom - document.querySelector('.statement').getBoundingClientRect().top) < 1));
await page.mouse.move(700, 450); for (let i = 0; i < 40; i++) { await page.mouse.wheel(0, 100); await page.waitForTimeout(16); } await page.waitForTimeout(500);
check('hero: no scroll trapping, an ordinary wheel passes straight through', await page.evaluate(() => scrollY) >= 3900, String(await page.evaluate(() => scrollY)));
check('hero: the run on the stage is at most two and a half screens', await page.$eval('.shero', e => e.offsetHeight - innerHeight <= innerHeight * 2.5));
check('hero: the first button leads to the products', await page.getAttribute('.shero__ctas .btn--gold', 'href') === '#products');
check('hero: names several spices, each linked to its page', (await page.$$eval('.shero__names a', a => a.map(x => x.getAttribute('href')).join())) === 'products/cardamom.html,products/black-pepper.html,products/cloves.html,products/star-anise.html,products/nutmeg-mace.html,products/red-chilli.html,products/cumin.html,products/coriander.html');
check('hero: the motion layers are decorative', await page.$eval('.shero__stage', e => e.getAttribute('aria-hidden') === 'true'));
await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
const order = await page.$$eval('main > section', ss => ss.map(s => s.id || s.className.split(' ')[0]));
check('homepage sections: hero, statement, products, origins, quality, private label, enquiry', JSON.stringify(order) === JSON.stringify(['top', 'statement', 'products', 'journey', 'quality', 'private-label', 'enquire']), order.join(','));
check('quality and private label sections lead to their pages', (await page.$$eval('#quality .btn, #private-label .btn, #private-label .link', a => a.map(x => x.getAttribute('href')).join())) === 'quality.html,private-label.html,contact.html', await page.$$eval('#quality .btn, #private-label .btn, #private-label .link', a => a.map(x => x.getAttribute('href')).join()));
check('enquiry names who we serve', (await page.$$eval('#enquire .serve-mini li', l => l.length)) >= 3);
check('journey: four stops, each linking to a product', (await page.$$eval('.jr-stop .link', a => a.map(x => x.getAttribute('href')))).join() === 'products/black-pepper.html,products/cardamom.html,products/star-anise.html,products/nutmeg-mace.html');
check('desktop: journey is one pinned stage', await page.$eval('.jr-stage', e => e.classList.contains('is-cinema')));
await page.$eval('#products', e => e.scrollIntoView({ behavior: 'instant' }));
const shown = () => page.$$eval('.col-panel:not([hidden]) h3', h => h.map(x => x.textContent).join());
const first = await shown();
check('collection: the ring shows ten spices, one at a time', (await page.$$('.col-node')).length === 10 && (await page.$$('.col-panel:not([hidden])')).length === 1 && !!(await page.$('.col-ring')));
await page.click('[data-next]'); await page.waitForTimeout(500); const second = await shown();
check('collection: next moves to another spice', second && second !== first, first + ' -> ' + second);
await page.click('.col-node[data-i="7"]'); await page.waitForTimeout(500); const seventh = await shown();
check('collection: choosing on the ring works', seventh && seventh !== second, seventh);
check('collection: Enquire preselects that spice', /contact\.html\?product=[a-z-]+$/.test(await page.getAttribute('.col-panel:not([hidden]) .btn', 'href')));
check('homepage: no full-range grid, the collection is the only product section', !(await page.$('.col-list, #products .pcard, #products .filters')));
await page.goto(BASE + 'index.html');
const details = await page.$$eval('.col-panel .link', as => as.map(a => a.getAttribute('href')));
check('collection: ten spices, each with a link to its own page', details.length === 10 && new Set(details).size === 10 && details.every(h => /^products\/[a-z-]+\.html$/.test(h)), details.length);
const ctas = await page.$$eval('.shero__ctas a, .cta .cta__row a', as => as.map(a => a.textContent.replace('→', '').trim().replace(/\s+/g, ' ') + '=' + a.getAttribute('href')));
check('hero and enquiry CTAs point to collection, journey, contact and WhatsApp', ctas.join('|') === 'Explore Our Spices=#products|Discover Their Origins=#journey|Start a Conversation=contact.html|WhatsApp Our Team=https://wa.me/919656275128', ctas.join(' | '));
await page.$eval('.col-panel:not([hidden]) .link', a => a.click()); await page.waitForURL(/products\/[a-z-]+\.html/);
check('collection: Product details opens that product page', (await page.textContent('h1')).length > 2 && /products\//.test(page.url()));

// 9. Reduced motion: scenes render static end states, no pinning
const rm = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
const rp = await rm.newPage(); const rerr = []; rp.on('pageerror', e => rerr.push(e.message));
await rp.goto(BASE + 'index.html'); await rp.waitForTimeout(1200);
check('reduced motion: hero is the still arrangement, no scroll run', await rp.$eval('.shero', e => !e.classList.contains('is-scroll') && e.offsetHeight <= innerHeight + 2) && await rp.$eval('.sh-arr img', e => e.naturalWidth > 0));
check('reduced motion: the spices are still named and linked', (await rp.$$eval('.shero__names a', a => a.length)) === 8);
check('reduced motion: journey is not pinned, nothing floats', await rp.$eval('.jr-stage', e => !e.classList.contains('is-cinema')) && await rp.$eval('.jr-float', e => getComputedStyle(e).animationName === 'none'));
const nj = await browser.newContext({ viewport: { width: 1440, height: 900 }, javaScriptEnabled: false });
const np = await nj.newPage(); await np.goto(BASE + 'index.html');
check('no JavaScript: headline, picture, 4 journey stops and the collection readable', await np.isVisible('.shero h1') && await np.isVisible('.sh-arr img') && (await np.locator('.jr-stop:visible').count()) === 4 && await np.isVisible('.col-panel h3'));
await np.screenshot({ path: '.verify/nojs-home.png', fullPage: true }); await rp.screenshot({ path: '.verify/reduced-home.png', fullPage: true });
await rp.goto(BASE + 'private-label.html');
check('reduced motion: pack scene static', await rp.$eval('.pack-scene', e => e.classList.contains('is-static')));
await rp.waitForSelector('.chero--label.is-live'); await rp.waitForTimeout(500); const pt = await rp.$eval('.chero', e => e.scene.S.t); await rp.waitForTimeout(400);
check('reduced motion: the private label photograph holds still', pt === await rp.$eval('.chero', e => e.scene.S.t) && !(await rp.isVisible('[data-motion-toggle]')));
await rp.goto(BASE + 'quality.html'); await rp.waitForSelector('.qs--main.is-loupe'); await rp.waitForTimeout(600);
const rl = await rp.$eval('.qs__loupe', e => getComputedStyle(e).transform); await rp.waitForTimeout(600);
check('reduced motion: the loupe holds still', rl === await rp.$eval('.qs__loupe', e => getComputedStyle(e).transform));
check('reduced motion: no errors', rerr.length === 0, rerr.join('; '));

// Chromium sometimes drops the cross-fade between two pages and logs it; the navigation itself completes. Shown, not failed.
const skipped = errs.filter(e => e.endsWith('ViewTransition opt-in disabled')), real = errs.filter(e => !skipped.includes(e));
check('no page errors in run', real.length === 0, real.join('; '));
if (skipped.length) results.push(`NOTE  the browser skipped ${skipped.length} page cross-fade(s)`);
await browser.close();
console.log(results.join('\n'));
process.exitCode = results.some(r => r.startsWith('FAIL')) ? 1 : 0;
