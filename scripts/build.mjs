// Generates every page of the Merchantora site from shared components + data.
// Zero dependencies:  node scripts/build.mjs
//
// Content on these pages is carried over from the original Merchantora site.
// Where the redesign shows something the original did not state, it is either a
// general fact about the spice (see scripts/data.mjs) or explicitly labelled as
// illustrative on the page.
//
// Output:
//   - Pages are written to the repository root (so the repo itself stays browsable
//     and `npm run serve` works locally).
//   - A clean, deployable copy of the site (pages + assets only) is assembled in
//     `dist/`. This is the Vercel Output Directory (see vercel.json). It deliberately
//     excludes scripts/, node_modules/, package files and the legacy zip.
import { readFileSync, writeFileSync, mkdirSync, rmSync, cpSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { company, products, categories, commercial, images } from './data.mjs';
import { hero, heroPreload, journey, collection, labelHeroPhoto, labelPreload } from './cinema.mjs';

const OUT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DIST = join(OUT, 'dist');
const written = [];
const V = '20261222'; // asset version for cache busting
// Public origin for canonical, og:image, breadcrumbs and the sitemap.
// TO CONFIRM: the production domain. Override with SITE_URL=https://… npm run build
const SITE = (process.env.SITE_URL || 'https://merchantora.in').replace(/\/$/, '');
const abs = path => `${SITE}/${path === 'index.html' ? '' : path}`;
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const bySlug = Object.fromEntries(products.map(p => [p.slug, p]));
const catLabel = Object.fromEntries(categories.map(c => [c.id, c.label]));

/* ---------------------------------------------------------------- helpers */
function img(r, name, alt, { sizes = '100vw', cls = '', eager = false, attrs = '' } = {}) {
  const m = images[name];
  if (!m) throw new Error(`Unknown image ${name}`);
  const srcset = m.widths.map(w => `${r}assets/img/${name}-${w}.webp ${w}w`).join(', ');
  const def = m.widths[Math.min(1, m.widths.length - 1)];
  return `<img src="${r}assets/img/${name}-${def}.webp" srcset="${srcset}" sizes="${sizes}" width="${m.w}" height="${m.h}" alt="${esc(alt)}"${cls ? ` class="${cls}"` : ''} ${eager ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async"${attrs ? ' ' + attrs : ''}>`;
}
const arrow = '<span class="arr" aria-hidden="true">→</span>';

const NAV = [
  ['products.html', 'Products'], ['sourcing.html', 'Sourcing'], ['quality.html', 'Quality'],
  ['export.html', 'Markets & Export'], ['private-label.html', 'Private Label'], ['insights.html', 'Insights'], ['about.html', 'About'],
];

function header(r, current) {
  const links = NAV.map(([h, t]) => `<li><a href="${r}${h}"${current === h ? ' aria-current="page"' : ''}>${t}</a></li>`).join('');
  return `<a class="skip" href="#main">Skip to content</a>
<header class="nav">
  <div class="nav__bar">
    <a class="brand" href="${r}index.html" aria-label="Merchantora home">
      <img class="brand__sym" src="${r}assets/img/logo-symbol.webp" width="160" height="137" alt="">
      <img class="brand__wm" src="${r}assets/img/logo-wordmark.webp" width="400" height="35" alt="Merchantora">
    </a>
    <nav aria-label="Primary"><ul class="nav__links">${links}</ul></nav>
    <a class="btn btn--gold btn--sm nav__cta" href="${r}contact.html">Talk to Us <span class="count" data-enq-count aria-label="items in enquiry list"></span> ${arrow}</a>
    <button class="burger" type="button" aria-expanded="false" aria-controls="menu" aria-label="Open menu"><i></i><i></i></button>
  </div>
</header>
<div class="menu" id="menu">
  <nav aria-label="Mobile"><ol>${links}<li><a href="${r}contact.html">Talk to Us</a></li></ol></nav>
  <div class="menu__foot">
    <a href="mailto:${company.email}">${company.email}</a>
    <a href="https://wa.me/${company.whatsapp}" rel="noopener">WhatsApp ${company.whatsappDisplay}</a>
    <span>${company.city}</span>
  </div>
</div>`;
}

function footer(r) {
  return `<footer class="footer">
  <div class="wrap">
    <div class="footer__grid">
      <div>
        <a class="brand" href="${r}index.html" aria-label="Merchantora home">
          <img class="brand__sym" src="${r}assets/img/logo-symbol.webp" width="160" height="137" alt="" loading="lazy">
          <img class="brand__wm" src="${r}assets/img/logo-wordmark.webp" width="400" height="35" alt="Merchantora" loading="lazy">
        </a>
        <p>${company.tagline}</p>
        <p style="margin-top:14px">${company.city}<br><a href="mailto:${company.email}">${company.email}</a><br><a href="https://wa.me/${company.whatsapp}" rel="noopener">WhatsApp ${company.whatsappDisplay}</a></p>
      </div>
      <div><h3>Products</h3><ul class="footer__cols">${products.map(p => `<li><a href="${r}products/${p.slug}.html">${p.name}</a></li>`).join('')}<li><a href="${r}products.html">All products →</a></li></ul></div>
      <div><h3>Explore</h3><ul><li><a href="${r}sourcing.html">Sourcing</a></li><li><a href="${r}quality.html">Quality</a></li><li><a href="${r}export.html">Markets &amp; Export</a></li><li><a href="${r}private-label.html">Private Label</a></li></ul></div>
      <div><h3>Company</h3><ul><li><a href="${r}about.html">About</a></li><li><a href="${r}insights.html">Insights</a></li><li><a href="${r}contact.html">Contact</a></li></ul></div>
    </div>
    <div class="footer__base"><span>© 2026 Merchantora. All rights reserved.</span><span>${company.city}</span></div>
  </div>
</footer>`;
}

function page({ path, title, description, body, current = '', scenes = false, preload = '', css = '', jsonld = null }) {
  const depth = path.split('/').length - 1;
  // 404 is served at arbitrary URLs, so it needs root-absolute asset paths.
  const r = path === '404.html' ? '/' : '../'.repeat(depth);
  const ld = jsonld ? `<script type="application/ld+json">${JSON.stringify(jsonld)}</script>` : '';
  const html = `<!DOCTYPE html>
<html lang="en" class="no-js">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<meta name="theme-color" content="#130d09">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Merchantora">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:image" content="${SITE}/assets/img/og-image.jpg">
${path === '404.html' ? '<meta name="robots" content="noindex">' : `<link rel="canonical" href="${abs(path)}">\n<meta property="og:url" content="${abs(path)}">`}
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" type="image/png" href="${r}assets/img/favicon.png">
<link rel="apple-touch-icon" href="${r}assets/img/apple-touch-icon.png">
${preload}<link rel="stylesheet" href="${r}assets/css/site.css?v=${V}">
${css}<script src="${r}assets/js/site.js?v=${V}" defer></script>
${scenes ? `<script src="${r}assets/js/scenes.js?v=${V}" defer></script>\n` : ''}${ld}
</head>
<body data-root="${r}">
${header(r, current)}
<main id="main">
${body(r)}
</main>
${footer(r)}
</body>
</html>
`;
  const file = join(OUT, path);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, html);
  written.push(path);
  return path;
}

/* ------------------------------------------------------------ components */
/* Closing enquiry. Three compositions so pages do not end the same way:
   photo (full-bleed photograph), split (photograph beside the text), type (typographic,
   with the direct contacts). Copy is page-specific. */
const cta = (r, { variant = 'photo', eyebrow = 'Start a conversation', title = 'Tell us<br>what you’re looking for.', text = 'From a single shipment to long-term supply partnerships, let’s build a sourcing solution around your requirements.', image = 'spices-dark', alt = 'Green cardamom, cloves, black pepper and cinnamon on a dark surface', href = 'contact.html', rep = false } = {}) => {
  const ctas = `<div class="cta__row rv" style="--d:.2s">
      <a class="btn btn--gold" href="${r}${href}">Start a Conversation ${arrow}</a>
      <a class="btn btn--ghost" href="https://wa.me/${company.whatsapp}" rel="noopener">WhatsApp Our Team</a>
    </div>`;
  const copy = `<span class="eyebrow rv">${eyebrow}</span><h2 id="cta-h" class="rv">${title}</h2><p class="rv" style="--d:.1s">${text}</p>`;
  if (variant === 'split') return `
<section class="cta cta--split on-dark" aria-labelledby="cta-h">
  <div class="cta__media rv-img">${img(r, image, alt, { sizes: '(max-width:900px) 100vw, 50vw' })}${rep ? '<p class="rep">Representative image</p>' : ''}</div>
  <div class="cta__body">${copy}${ctas}</div>
</section>`;
  if (variant === 'type') return `
<section class="cta cta--type on-dark" aria-labelledby="cta-h">
  <div class="wrap cta__grid">
    <div>${copy}${ctas}</div>
    <dl class="cta__direct rv" style="--d:.15s">
      <div><dt>Email</dt><dd><a href="mailto:${company.email}">${company.email}</a></dd></div>
      <div><dt>WhatsApp</dt><dd><a href="https://wa.me/${company.whatsapp}" rel="noopener">${company.whatsappDisplay}</a></dd></div>
      <div><dt>Based in</dt><dd>${company.city}</dd></div>
    </dl>
  </div>
</section>`;
  return `
<section class="cta on-dark" aria-labelledby="cta-h">
  <div class="cta__bg"><span data-parallax=".25" style="display:block;height:100%">${img(r, image, alt)}</span></div>
  <div class="wrap">${copy}${ctas}</div>
</section>`;
};

/* Large numbered rows: the alternative to a 4-column grid. */
const ledger = items => `<ol class="ledger">${items.map(([h, p], i) => `<li class="rv" style="--d:${i * 0.06}s"><span class="ledger__n">${String(i + 1).padStart(2, '0')}</span><h3>${h}</h3><p>${p}</p></li>`).join('')}</ol>`;

const pcard = (r, p, i, { vt = true, id = false } = {}) => {
  const regions = p.origin.split(',').map(s => s.trim());
  return `<a class="pcard"${id ? ` id="spice-${p.slug}"` : ''} href="${r}products/${p.slug}.html" data-category="${p.category}" data-regions="${company.originsConfirmed ? esc(regions.join('|')) : ''}" data-search="${esc((p.name + ' ' + p.tagline + ' ' + (company.originsConfirmed ? p.origin : '') + ' ' + p.botanical).toLowerCase())}">
  <div class="pcard__media"${vt ? ` style="view-transition-name:p-${p.slug}"` : ''}>${img(r, 'b-' + p.slug, `${p.name}, whole, in a stoneware bowl`, { sizes: '(max-width:680px) 46vw, (max-width:1100px) 30vw, 250px' })}</div>
  <div class="pcard__body"><p class="pcard__latin">${p.botanical}</p><h3>${p.name}</h3>${company.originsConfirmed ? `<span class="pcard__origin">${esc(p.origin)}</span>` : ''}<p>${p.tagline}</p><span class="pcard__go" aria-hidden="true">View spice ${arrow}</span></div>
</a>`;
};

const filterBar = (withSearch, withRegions) => {
  const counts = Object.fromEntries(categories.map(c => [c.id, products.filter(p => p.category === c.id).length]));
  let html = `<div class="filters" role="group" aria-label="Filter products">
  <button class="chip" type="button" data-filter="all" aria-pressed="true">All <sup>${products.length}</sup></button>
  ${categories.map(c => `<button class="chip" type="button" data-filter="${c.id}" aria-pressed="false">${c.label} <sup>${counts[c.id]}</sup></button>`).join('')}`;
  if (withRegions && company.originsConfirmed) html += `<span class="filters__sep" aria-hidden="true"></span>${['Kerala', 'India', 'Vietnam', 'Indonesia', 'Sri Lanka'].map(o => `<button class="chip" type="button" data-filter="${o}" aria-pressed="false">${o}</button>`).join('')}`;
  if (withSearch) html += `<label class="search"><span class="sr-only">Search products</span><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg><input id="product-search" type="search" placeholder="Search spices" autocomplete="off"></label>`;
  return html + '</div>';
};

const steps = (items, n = items.length) => `<ol class="steps" style="--n:${n}">${items.map(([h, p], i) => `<li style="--i:${i}"><h3>${h}</h3><p>${p}</p></li>`).join('')}</ol>`;
const features = (items, cols = 4) => `<div class="feature-list" style="--cols:${cols}">${items.map(([h, p], i) => `<div class="rv" style="--d:${i * 0.08}s"><b>${String(i + 1).padStart(2, '0')}</b><h3>${h}</h3><p>${p}</p></div>`).join('')}</div>`;
/* Page heroes. Three compositions so pages don't share one template:
   - full:  full-bleed photograph, text over a directional shade, bottom-left
   - split: text on deep charcoal, photograph filling the right half to the viewport edge
   - band:  headline first, then a wide cinematic photograph band
   No decoration over the photograph. */
const phero = (r, { variant = 'full', eyebrow, title, text, image, alt, crumbs = [], focus = '50% 50%' }) => {
  const head = `<ol class="crumbs"><li><a href="${r}index.html">Home</a></li>${crumbs.map(c => `<li>${c}</li>`).join('')}</ol>
      <span class="eyebrow">${eyebrow}</span>
      <h1 data-split>${title}</h1>
      <p class="lead rv" style="--d:.3s">${text}</p>`;
  const photo = sizes => `<span class="phero__img" data-parallax="${variant === 'split' ? '.08' : '.16'}">${img(r, image, alt, { sizes, eager: true, attrs: `style="object-position:${focus}"` })}</span>`;
  if (variant === 'split') return `
<section class="phero phero--split on-dark">
  <div class="phero__media">${photo('(max-width:860px) 100vw, 52vw')}</div>
  <div class="wrap phero__body"><div class="phero__text">${head}</div></div>
</section>`;
  if (variant === 'band') return `
<section class="phero phero--band on-dark">
  <div class="wrap phero__body"><div class="phero__text">${head}</div></div>
  <div class="phero__media">${photo('100vw')}</div>
</section>`;
  return `
<section class="phero phero--full on-dark">
  <div class="phero__media">${photo('100vw')}</div>
  <div class="phero__shade" aria-hidden="true"></div>
  <div class="wrap phero__body"><div class="phero__text">${head}</div></div>
</section>`;
};

const marketsMap = (k = '') => `<div class="map rv" style="--d:.15s"><svg viewBox="200 20 760 400" role="img" aria-label="Map connecting India with the Middle East, Europe, Asia and the Americas">
<defs><pattern id="dt${k}" width="9" height="9" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1.8" fill="rgba(245,239,227,.34)"/></pattern><clipPath id="lc${k}"><polygon points="33,66 111,55 236,50 277,61 327,88 347,116 305,133 288,152 275,180 250,169 230,177 230,194 255,205 269,222 283,227 263,222 236,205 208,194 188,166 175,161 155,133 138,97 83,83 41,83"/><polygon points="283,227 333,222 361,250 402,266 388,311 338,347 319,375 305,402 291,383 300,333 305,300 275,263"/><polygon points="452,208 452,191 472,166 486,150 527,147 588,163 619,216 641,216 611,263 611,291 591,325 555,347 533,300 525,252 522,236 477,238"/><polygon points="472,150 500,144 527,127 538,138 555,144 577,150 600,150 597,172 622,216 644,205 661,188 658,177 686,180 702,200 713,227 722,211 755,188 772,216 777,244 794,222 800,200 833,188 838,166 861,152 888,125 944,88 1000,69 972,58 888,50 777,36 694,47 611,61 555,55 513,77 527,91 513,105 494,116 475,130"/><polygon points="816,311 838,300 877,283 894,280 905,302 925,325 916,352 888,355 861,338 819,344"/><polygon points="347,83 375,83 444,55 444,22 333,22 305,36"/></clipPath></defs>
<rect width="1000" height="500" fill="url(#dt${k})" clip-path="url(#lc${k})"/>
<g fill="none" stroke="#cda869" stroke-width="1.6"><path class="flow" d="M711 222Q690 160 639 181"/><path class="flow" d="M711 222Q640 110 528 111"/><path class="flow" d="M711 222Q760 190 792 222"/><path class="flow" d="M711 222Q500 330 300 230"/></g>
<g font-family="Hanken Grotesk,sans-serif" font-size="17" fill="#f1e8d9">
<circle class="node" cx="711" cy="222" r="7" fill="#cda869"/><circle cx="711" cy="222" r="6" fill="#cda869"/><text x="722" y="248">India</text>
<circle cx="639" cy="181" r="5" fill="#f1e8d9"/><text x="560" y="168">Middle East</text><circle cx="528" cy="111" r="5" fill="#f1e8d9"/><text x="540" y="104">Europe</text>
<circle cx="792" cy="222" r="5" fill="#f1e8d9"/><text x="804" y="228">Asia</text><circle cx="300" cy="230" r="5" fill="#f1e8d9"/><text x="248" y="258">Americas</text></g></svg></div>`;


/* Cardamom: a real macro photograph, revealed and slowly pushed in with scroll,
   with real cardamom pods drifting through the foreground. */
const cardamomFeature = (r, { home = false } = {}) => `
<section class="cfeat on-dark" aria-labelledby="cf-h" data-cfeat>
  <div class="cfeat__photo"><span class="cfeat__img">${img(r, 'cardamom-macro', 'Macro photograph of whole green cardamom pods on weathered wood', { sizes: '(max-width:900px) 100vw, 64vw' })}</span></div>
  <div class="wrap cfeat__grid">
    <div class="cfeat__copy">
      <span class="eyebrow">${home ? 'Cardamom · Kerala, India' : 'Selected pod by pod'}</span>
      <h2 id="cf-h" data-split>${home ? 'Selected <em class="accent">pod by pod.</em>' : 'Colour, size <em class="accent">and aroma.</em>'}</h2>
      <p class="lead rv" style="margin-top:22px">${bySlug.cardamom.summary}</p>
      <dl class="cfeat__facts rv"><div><dt>Botanical</dt><dd><i>Elettaria cardamomum</i></dd></div><div><dt>Part</dt><dd>Dried green seed pods</dd></div><div><dt>Graded on</dt><dd>Pod colour, size and aroma</dd></div></dl>
      <div class="rv" style="margin-top:30px">${home ? `<a class="btn btn--gold" href="products/cardamom.html">Discover Cardamom ${arrow}</a>` : `<a class="btn btn--gold" href="${r}contact.html?product=cardamom">Request a quote ${arrow}</a>`}</div>
    </div>
  </div>
</section>`;

/* Quality hero: a sample board. One macro photograph under a moving loupe, two smaller samples.
   Precision through looking closely; no instruments, no claims beyond the page's own copy. */
const sample = (r, name, label, latin, alt, cls, sizes, extra = '') => `<figure class="qs ${cls}"${extra}>
  <span class="qs__frame">${img(r, name, alt, { sizes, eager: cls === 'qs--main' })}${cls === 'qs--main' ? '<span class="qs__loupe" aria-hidden="true"></span>' : ''}</span>
  <figcaption><b>${label}</b><i>${latin}</i></figcaption>
</figure>`;
const qualityHero = r => `
<section class="qhero on-dark" aria-labelledby="qh-h">
  <div class="wrap qhero__grid">
    <div class="qhero__text">
      <ol class="crumbs"><li><a href="${r}index.html">Home</a></li><li>Quality</li></ol>
      <span class="eyebrow">Quality</span>
      <h1 id="qh-h" data-split>Built into <em class="accent">the process.</em></h1>
      <p class="lead rv" style="--d:.3s">Quality isn’t checked at the end. It is managed across sourcing, inspection, testing, verification and shipment, so the agreed specification stays visible throughout the order.</p>
      <div class="qhero__ctas rv" style="--d:.4s"><a class="btn btn--gold" href="${r}contact.html">Share your specification ${arrow}</a><a class="btn btn--ghost" href="#qc-h">See the five stages</a></div>
      <ol class="qhero__line rv" style="--d:.5s" aria-label="Five stages">${['Source', 'Inspect', 'Test', 'Verify', 'Ship'].map((t, i) => `<li><span>${String(i + 1).padStart(2, '0')}</span>${t}</li>`).join('')}</ol>
    </div>
    <div class="qhero__board">
      ${sample(r, 'pepper-macro', 'Black pepper', 'Piper nigrum', 'Macro photograph of whole black peppercorns, each wrinkle visible', 'qs--main', '(max-width:900px) 100vw, 40vw', ' data-loupe')}
      ${sample(r, 'cardamom-pile', 'Green cardamom', 'Elettaria cardamomum', 'Whole green cardamom pods on weathered wood', 'qs--a', '(max-width:900px) 48vw, 18vw')}
      ${sample(r, 'cloves-macro', 'Cloves', 'Syzygium aromaticum', 'Close detail of whole cloves', 'qs--b', '(max-width:900px) 48vw, 18vw')}
    </div>
  </div>
</section>`;

/* Private label hero: a label studio. Three unbranded pouches in different materials, each with
   a window onto the spice and a blank label that reads "Your brand". Clearly illustrative. */
/* ------------------------------------------------------------------- HOME */
/* One narrative: spice (hero) -> where spices grow (journey) -> products -> approach ->
   buyers -> enquiry -> footer. The first three scenes live in scripts/cinema.mjs. One photograph per purpose; no image repeats. */
const serve = [
  ['Importers & Distributors', 'Whole spices sourced to an agreed specification for distribution in destination markets.'],
  ['Food Manufacturers', 'Consistent ingredient supply for seasonings, sauces, snacks, ready meals and processed foods.'],
  ['Wholesalers & Traders', 'Supply options and market information across key origins to support buying decisions.'],
  ['Private Label & Ingredient Businesses', 'Products and packing formats coordinated around your brand and specification.'],
];
const approach = [
  ['Intelligent Sourcing', 'We identify products and supply options aligned with buyer requirements.'],
  ['Quality Assurance', 'We work from an agreed specification, so sampling, inspection and quality checks can be settled before an order is confirmed.'],
  ['Supply Coordination', 'We coordinate processing, packaging, documentation and shipment requirements with relevant partners.'],
];

page({
  path: 'index.html', current: '',
  title: 'Merchantora | Premium spice sourcing, Kochi, Kerala',
  description: 'Merchantora is a spice sourcing and trading business in Kochi, Kerala. Explore ten whole spices, discover where they grow and send an enquiry.',
  preload: heroPreload,
  css: `<link rel="stylesheet" href="assets/css/cinema.css?v=${V}">\n`,
  jsonld: { '@context': 'https://schema.org', '@type': 'Organization', name: 'Merchantora', email: company.email, telephone: '+' + company.whatsapp, address: { '@type': 'PostalAddress', addressLocality: 'Kochi', addressRegion: 'Kerala', addressCountry: 'IN' }, description: company.tagline },
  body: r => `
${hero({ arrow })}
<section class="statement" aria-labelledby="st-h">
  <div class="wrap statement__grid">
    <span class="eyebrow rv">The Merchantora approach</span>
    <h2 id="st-h" class="statement__h" data-split>Closer to origin. <em class="accent">More confidence in every shipment.</em></h2>
    <div class="statement__side rv" style="--d:.2s">
      <p>Merchantora sits between spice origins and the food businesses that rely on them, working across growers, processors, exporters and buyers from its base in Kochi, Kerala.</p>
      <ol class="statement__three">${approach.map(([t, d], i) => `<li><b>${String(i + 1).padStart(2, '0')}</b><h3>${t}</h3><p>${d}</p></li>`).join('')}</ol>
    </div>
  </div>
</section>
${collection({ products, r, arrow })}
${journey({ img, r })}

<section class="hq on-dark" id="quality" aria-labelledby="hq-h">
  <div class="wrap hq__grid">
    <div class="hq__copy">
      <span class="eyebrow">Quality</span>
      <h2 id="hq-h" data-split>Quality isn’t checked at the end. <em class="accent">It’s built into the process.</em></h2>
      <p class="rv">Quality is managed across sourcing, inspection, testing, verification and shipment, so the agreed specification remains visible throughout the order.</p>
    </div>
    <figure class="hq__lead rv-img">${img('', 'sorting-line', 'Green cardamom pods running down a stainless sorting line while a worker in a hairnet watches', { sizes: '(max-width:900px) 100vw, 54vw' })}</figure>
    <div class="hq__pair">
      <figure class="hq__detail rv">${img('', 'inspection', 'Gloved hands picking through black peppercorns on a white inspection tray', { sizes: '(max-width:900px) 56vw, 24vw' })}</figure>
      <p class="hq__note rv" style="--d:.1s"><span>Representative images</span>Sorting at scale, then a closer look by hand.</p>
    </div>
    <div class="hq__act">
      <ol class="qhero__line rv" aria-label="Five stages">${['Source', 'Inspect', 'Test', 'Verify', 'Ship'].map((t, i) => `<li><span>${String(i + 1).padStart(2, '0')}</span>${t}</li>`).join('')}</ol>
      <a class="btn btn--gold rv" href="quality.html">Explore quality ${arrow}</a>
    </div>
  </div>
</section>

<section class="hpl bg-paper" id="private-label" aria-labelledby="hpl-h">
  <div class="wrap hpl__grid">
    <figure class="hpl__media rv-img">${img('', 'packaging-retail', 'Unbranded kraft pouches of cardamom, black pepper, cassia and star anise beside glass jars of spices', { sizes: '(max-width:900px) 100vw, 56vw', attrs: 'style="object-position:30% 55%"' })}<figcaption>Unbranded packaging, shown for illustration.</figcaption></figure>
    <div class="hpl__copy">
      <span class="eyebrow">Private label</span>
      <h2 id="hpl-h" data-split>From ingredient <em class="accent">to brand.</em></h2>
      <p class="rv">We support brands that need more than bulk ingredients: from product selection and specification through packaging and finished-pack execution.</p>
      ${ledger([['Product sourcing', 'The right spice and origin for the product concept.'], ['Specification', 'Grade, quality, pack size and product requirements.'], ['Packaging', 'Formats and presentation around your brand.'], ['Finished pack', 'From approved specification to production and shipment.']])}
      <div class="hpl__ctas rv"><a class="btn btn--gold" href="private-label.html">Explore private label ${arrow}</a><a class="link" href="contact.html">Start an enquiry ${arrow}</a></div>
    </div>
  </div>
</section>

<section class="cta cta--split cta--home on-dark" id="enquire" aria-labelledby="cta-h">
  <div class="cta__media rv-img">${img('', 'assortment', 'Whole spices sorted side by side: star anise, cassia, cloves and peppercorns', { sizes: '(max-width:900px) 100vw, 50vw' })}</div>
  <div class="cta__body">
    <span class="eyebrow rv">Start a conversation</span><h2 id="cta-h" class="rv">Let’s build your next <em class="accent">sourcing partnership.</em></h2>
    <p class="rv" style="--d:.1s">Tell us what you need. We’ll work with you to explore the right product, specification, volume and supply requirements.</p>
    <div class="cta__row rv" style="--d:.2s"><a class="btn btn--gold" href="contact.html">Start a Conversation ${arrow}</a><a class="btn btn--ghost" href="https://wa.me/${company.whatsapp}" rel="noopener">WhatsApp Our Team</a></div>
    <div class="serve-mini rv" style="--d:.3s" aria-labelledby="buyers-h"><h3 id="buyers-h">Who we serve</h3><ul>${serve.map(([t, d]) => `<li><b>${t}</b><span>${d}</span></li>`).join('')}</ul></div>
  </div>
</section>`,
});

/* --------------------------------------------------------------- PRODUCTS */
page({
  path: 'products.html', current: 'products.html',
  title: 'Products | Merchantora',
  description: 'Black pepper, cardamom, cassia, star anise, nutmeg & mace, cloves, dry ginger, red chilli, cumin and coriander, sourced closer to origin and aligned to buyer specification.',
  body: r => `
${phero(r, { variant: 'band', eyebrow: 'Products', title: 'Ingredients <em class="accent">with an origin.</em>', text: 'A focused range of premium spices sourced closer to origin, selected around specification, seasonality, consistency and commercial requirements.', image: 'flatlay', alt: 'Cardamom, star anise, black pepper, cinnamon, cumin, chilli flakes, cloves and coriander laid out on wood', crumbs: ['Products'] })}
<section class="section bg-base" aria-labelledby="range-h">
  <div class="wrap">
    <div class="head"><div><span class="eyebrow">Product range</span><h2 id="range-h" data-split>Premium spices for <em class="accent">demanding buyers.</em></h2></div><p class="lead rv">Merchantora works with origin supply to provide spices suited to food manufacturing, importing, wholesale, HoReCa and private-label requirements.</p></div>
    <div class="catalog-tools"><label class="search"><span class="sr-only">Search products</span><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg><input id="product-search" type="search" placeholder="Search spices" autocomplete="off"></label><p class="results" data-results aria-live="polite"></p></div>
    <div class="catalog-bar">
      ${filterBar(false, true)}
      <div class="catalog-bar__m">
        <label><span class="sr-only">Spice family</span><select data-family><option value="all">All spices (${products.length})</option>${categories.map(c => `<option value="${c.id}">${c.label} (${products.filter(p => p.category === c.id).length})</option>`).join('')}</select></label>
        <label><span class="sr-only">Go to a spice</span><select data-jump><option value="">Go to a spice…</option>${[...products].sort((a, b) => a.name.localeCompare(b.name)).map(p => `<option value="#spice-${p.slug}">${esc(p.name)}</option>`).join('')}</select></label>
      </div>
      <nav class="az" aria-label="Spices A to Z"><span class="az__label" aria-hidden="true">A–Z</span>${[...products].sort((a, b) => a.name.localeCompare(b.name)).map(p => `<a href="#spice-${p.slug}" data-az>${p.name}</a>`).join('')}</nav>
    </div>
    <div class="pgrid pgrid--5" data-filter-grid data-sync-url>${products.map((p, i) => pcard(r, p, i, { id: true })).join('')}</div>
    <div class="empty" data-empty><h3>No spices match that search.</h3><p class="muted" style="margin:10px 0 18px">Try another name, or tell us what you’re looking for. A broader origin-led portfolio can be developed around buyer specifications.</p><button class="btn btn--sm" type="button" data-reset>Clear filters</button></div>
  </div>
</section>
<section class="duo bg-raised" aria-labelledby="custom-h">
  <div class="duo__media rv-img">${img(r, 'processing', 'Peppercorns cleaned on a woven bamboo sieve as chaff drifts away', { sizes: '(max-width:900px) 100vw, 50vw' })}</div>
  <div class="duo__body">
    <span class="eyebrow">Beyond the list</span>
    <h2 id="custom-h" data-split>Other spices &amp; <em class="accent">custom specifications.</em></h2>
    <p class="lead rv" style="margin-top:22px">A broader origin-led portfolio can be developed around buyer specifications and supply requirements.</p>
    ${ledger([['Grade &amp; cleanliness', 'Grade, moisture and cleanliness aligned before supply.'], ['Packing', 'Packing formats agreed around the order.'], ['Documentation &amp; shipment', 'Documentation and shipment requirements set out up front.']])}
    <a class="link rv" style="margin-top:30px" href="${r}sourcing.html">How we source ${arrow}</a>
  </div>
</section>
${cta(r, { image: 'basket-spread', alt: 'Whole spices gathered in a woven basket among green leaves', eyebrow: 'Not on the list?', title: 'Tell us the spice <em class="accent">and the specification.</em>', text: 'Every product conversation starts with what the buyer actually needs: grade, packing, volume, destination and timing.' })}`,
});

/* -------------------------------------------------------- PRODUCT DETAILS */
const cutouts = JSON.parse(readFileSync(join(OUT, 'source-images/cinema-sizes.json'), 'utf8')).products;
products.forEach((p, idx) => {
  const prev = products[(idx - 1 + products.length) % products.length];
  const next = products[(idx + 1) % products.length];
  const related = [...products.filter(x => x !== p && x.category === p.category), ...products.filter(x => x !== p && x.category !== p.category)].slice(0, 4);
  const heroImg = p.heroImg || p.img;
  page({
    path: `products/${p.slug}.html`, current: 'products.html', scenes: true,
    title: `${p.name} | Merchantora`,
    description: `${p.name} (${p.botanical})${company.originsConfirmed ? ` from ${p.origin}` : ''}. ${p.tagline} Grades to buyer specification; packing on request. Enquire with Merchantora.`,
    jsonld: { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'Home', item: abs('index.html') }, { '@type': 'ListItem', position: 2, name: 'Products', item: abs('products.html') }, { '@type': 'ListItem', position: 3, name: p.name }] },
    body: r => `
<section class="pd-hero on-dark" style="--accent:${p.accent}">
  <div class="pd-hero__media" style="view-transition-name:p-${p.slug}"><span data-parallax=".12" style="position:absolute;inset:-6% 0">${img(r, p.img, `${p.name}, whole spice`, { sizes: '100vw', eager: true })}</span></div>
  <div class="pd-hero__shade" aria-hidden="true"></div>
  <div class="wrap pd-hero__body">
    <ol class="crumbs"><li><a href="${r}index.html">Home</a></li><li><a href="${r}products.html">Products</a></li><li aria-current="page">${p.name}</li></ol>
    <span class="eyebrow">${catLabel[p.category]}${company.originsConfirmed ? ` · ${esc(p.origin)}` : ''}</span>
    <h1 data-split>${p.name}</h1>
    <p class="pd-hero__latin">${p.botanical} — ${p.part.toLowerCase()}</p>
    <p class="pd-hero__tag rv">${p.tagline}</p>
    ${p.summary ? `<p class="lead rv" style="--d:.1s">${p.summary}</p>` : ''}
    <div class="pd-hero__ctas rv" style="--d:.2s">
      <a class="btn btn--gold" href="${r}contact.html?product=${p.slug}">Request a quote ${arrow}</a>
      <button class="btn btn--ghost toggle-enq" type="button" data-slug="${p.slug}" aria-pressed="false"><span>Add to enquiry list</span></button>
    </div>
  </div>
</section>
<nav class="pd-trail" aria-label="Browse spices"><div class="wrap pd-trail__in">
  <a class="pd-trail__all" href="${r}products.html">← All spices</a>
  <span class="pd-trail__count">${idx + 1} of ${products.length}</span>
  <a href="${r}products/${prev.slug}.html" rel="prev"><span>Previous</span> ${prev.name}</a>
  <a href="${r}products/${next.slug}.html" rel="next"><span>Next</span> ${next.name} →</a>
</div></nav>

<section class="section--tight bg-raised" aria-label="Key facts">
  <div class="wrap"><dl class="facts rv">
    ${company.originsConfirmed ? `<div><dt>Origin</dt><dd>${esc(p.origin)}</dd></div>` : ''}
    <div><dt>Form</dt><dd>${p.forms || p.part}</dd></div>
    <div><dt>Grade</dt><dd>To buyer specification</dd></div>
    <div><dt>Packing</dt><dd>On request</dd></div>
  </dl></div>
</section>

${p.slug === 'cardamom' ? cardamomFeature(r) : ''}

<section class="section bg-base" aria-labelledby="about-h">
  <div class="wrap two">
    <div class="sticky-col">
      <span class="eyebrow">About the spice</span>
      <h2 id="about-h" style="font-size:clamp(2rem,4vw,3.4rem)">${p.name}</h2>
      <p class="pd-hero__latin">${p.botanical}</p>
      <div class="pd-cut rv" style="--accent:${p.accent}"><img src="${r}assets/spices/product-${p.slug}-640.webp" srcset="${cutouts[p.slug].widths.map(w => `${r}assets/spices/product-${p.slug}-${w}.webp ${w}w`).join(', ')}" sizes="(max-width:900px) 80vw, 34vw" width="${cutouts[p.slug].w}" height="${cutouts[p.slug].h}" alt="${esc(p.name)}, whole" loading="lazy" decoding="async"></div>
    </div>
    <div>
      <p class="lead rv" style="max-width:60ch;color:var(--ink)">${p.about}</p>

      <h3 class="rv" style="margin:56px 0 22px">Typical applications</h3>
      <ul class="uses rv" style="--accent:${p.accent}">${p.uses.map(u => `<li>${u}</li>`).join('')}</ul>
      <p class="note" style="margin-top:14px">General uses of the spice across the food industry.</p>

      <h3 class="rv" style="margin:56px 0 12px">Specification &amp; supply</h3>
      <table class="specs rv">
        <tr><th scope="row">Botanical name</th><td><i>${p.botanical}</i></td></tr>
        <tr><th scope="row">Part used</th><td>${p.part}</td></tr>
        ${company.originsConfirmed ? `<tr><th scope="row">Origin</th><td>${esc(p.origin)}</td></tr>` : ''}
        ${commercial.map(([k, v]) => `<tr><th scope="row">${k}</th><td>${v}</td></tr>`).join('')}
        <tr><th scope="row">Varieties &amp; grades</th><td>Agreed against your specification. <a class="link" href="${r}contact.html?product=${p.slug}">Share your requirement</a></td></tr>
      </table>

      <div class="acc rv" style="margin-top:56px">
        <details><summary>How is the grade agreed?</summary><div><p>Every product conversation starts with what the buyer actually needs. Grade, moisture, cleanliness, packing, documentation and shipment requirements can be aligned before supply, and samples are reviewed and validated against the agreed specification.</p></div></details>
        <details><summary>What quality checks apply?</summary><div><p>Sampling and visual inspection of each lot; moisture, microbiological or other relevant testing as required; and review of results against the agreed buyer specification before the approved lot is released for shipment. The exact checks depend on product, destination and buyer requirements.</p></div></details>
        <details><summary>Which documents come with a shipment?</summary><div><p>Commercial documents (quotation, purchase documentation and agreed trade terms), quality documents (product specifications, inspection and testing records as applicable) and export and shipping documentation coordinated for the order.</p></div></details>
        <details><summary>Is private label available?</summary><div><p>Yes. Merchantora supports brands from product selection and specification through packaging and finished-pack execution. <a class="link" href="${r}private-label.html">Private label</a></p></div></details>
      </div>

      <div class="enq-card rv" style="margin-top:56px">
        <h3>Looking for ${p.name}?</h3>
        <p>Share the specification, quantity, destination and timing. We review the requirement, identify the relevant sourcing route and come back with the information needed to move forward.</p>
        <div class="row"><a class="btn btn--gold" href="${r}contact.html?product=${p.slug}">Enquire about ${p.name} ${arrow}</a><a class="btn btn--ghost" href="https://wa.me/${company.whatsapp}?text=${encodeURIComponent(`Hello Merchantora, I'd like to enquire about ${p.name}.`)}" rel="noopener">WhatsApp</a></div>
      </div>
    </div>
  </div>
</section>

<section class="section bg-raised" aria-labelledby="rel-h">
  <div class="wrap">
    <div class="head"><div><span class="eyebrow">${related[0].category === p.category ? `Same family · ${catLabel[p.category]}` : 'Related products'}</span><h2 id="rel-h" style="font-size:clamp(2rem,4vw,3.4rem)">You may also need</h2></div><div class="rv"><a class="link" href="${r}products.html">All spices →</a></div></div>
    <div class="pgrid">${related.map((x, i) => pcard(r, x, i, { vt: false })).join('')}</div>
    <nav class="pd-nav" aria-label="Previous and next product" style="margin-top:64px">
      <a href="${r}products/${prev.slug}.html"><span>← Previous</span><b>${prev.name}</b></a>
      <a href="${r}products/${next.slug}.html"><span>Next →</span><b>${next.name}</b></a>
    </nav>
  </div>
</section>`,
  });
});

/* ----------------------------------------------------------- INNER PAGES */
page({
  path: 'sourcing.html', current: 'sourcing.html',
  title: 'Sourcing | Merchantora',
  description: 'Strong sourcing starts with strong relationships. Merchantora works closer to origin to understand availability, quality, seasonality and supplier capability.',
  body: r => `
${phero(r, { variant: 'full', eyebrow: 'Sourcing', title: 'Sourced where <em class="accent">quality begins.</em>', text: 'Strong sourcing starts with strong relationships. Merchantora works closer to origin to understand availability, quality, seasonality and supplier capability.', image: 'cardamom-hills', alt: 'Cardamom pods on a stone ledge above misty hills', focus: '50% 60%', crumbs: ['Sourcing'] })}
<section class="atlas bg-base" aria-labelledby="o-h">
  <div class="wrap">
    <div class="atlas__head">
      <div class="atlas__title"><span class="eyebrow">Origin-first sourcing</span><h2 id="o-h" data-split>Many spices. <em class="accent">Many landscapes.</em></h2></div>
      <p class="lead rv">Whole spices come from forest understorey, climbing vines, orchard trees and open fields. Sourcing begins by understanding how each one is grown, harvested and dried, because that shapes what is available and how it performs against a specification.</p>
      <p class="atlas__note rv" style="--d:.08s">The images in this section are representative. They show how spices grow and are handled in general, and do not depict Merchantora’s sourcing locations, suppliers, people or stock.</p>
    </div>
    <div class="atlas__pair">
      <figure class="atlas__plate atlas__plate--wide atlas__plate--forest">
        <div class="atlas__img rv-img">${img(r, 'origin-forest', 'Low spice plants growing beneath tall evergreen trees, lit by late sun', { sizes: '(max-width:700px) 92vw, (max-width:1500px) 60vw, 860px' })}</div>
        <figcaption><b>Cultivation</b><span>Cardamom grows in the filtered shade of evergreen forest.</span></figcaption>
      </figure>
      <figure class="atlas__plate atlas__plate--narrow atlas__plate--chilli">
        <div class="atlas__img rv-img">${img(r, 'origin-chilli-harvest', 'Hands tossing red chillies above a field of chillies laid out to dry', { sizes: '(max-width:700px) 92vw, (max-width:1500px) 40vw, 600px' })}</div>
        <figcaption><b>Harvest</b><span>Red chillies are picked, then sun-dried in the open.</span></figcaption>
      </figure>
    </div>
    <div class="atlas__body">
      <h3 class="rv">Different crops. <em class="accent">One agreed specification.</em></h3>
      <ul class="atlas__facts rv" style="--d:.08s">${[['Supplier relationships', 'Long-term relationships create better visibility into supply and quality.'], ['Seasonality', 'Harvest timing and crop conditions influence availability and commercial decisions.'], ['Traceability', 'Records and lot information support clearer supply visibility.']].map(([b, t]) => `<li><b>${b}</b><span>${t}</span></li>`).join('')}</ul>
    </div>
    <div class="atlas__pair atlas__pair--mirror">
      <figure class="atlas__plate atlas__plate--narrow atlas__plate--nutmeg">
        <div class="atlas__img rv-img">${img(r, 'nutmeg-mace-macro', 'A whole nutmeg beside one still wrapped in bright red mace', { sizes: '(max-width:700px) 92vw, (max-width:1500px) 40vw, 600px' })}</div>
        <figcaption><b>Natural forms</b><span>Nutmeg is the seed. Mace is the red lace that wraps it.</span></figcaption>
      </figure>
      <figure class="atlas__plate atlas__plate--wide atlas__plate--vine">
        <div class="atlas__img rv-img">${img(r, 'origin-pepper-vine', 'Spikes of green and ripening red peppercorns hanging from a pepper vine', { sizes: '(max-width:700px) 92vw, (max-width:1500px) 60vw, 860px' })}</div>
        <figcaption><b>The crop</b><span>Black pepper ripens in long spikes on climbing vines.</span></figcaption>
      </figure>
    </div>
    <div class="atlas__crops rv">
      <div class="atlas__crops-head"><h3>The range, by how it grows</h3><p>Pods, berries, buds, bark and seeds: each spice is dried and handled in its own way.</p></div>
      <dl>${[['Forest shade', ['cardamom']], ['Vines &amp; trees', ['black-pepper', 'cloves', 'nutmeg-mace', 'cassia', 'star-anise']], ['Open fields', ['red-chilli', 'cumin', 'coriander']], ['Rhizomes', ['dry-ginger']]].map(([t, slugs]) => `<div><dt>${t}</dt><dd><ul>${slugs.map(sl => { const c = cutouts[sl]; return `<li><a href="${r}products/${sl}.html"><img src="${r}assets/img/range-${sl}-240.webp" width="240" height="${Math.round(240 * c.h / c.w)}" alt="" loading="lazy" decoding="async"><span>${esc(bySlug[sl].name)}</span></a></li>`; }).join('')}</ul></dd></div>`).join('')}</dl>
      <a class="link" href="${r}products.html">Explore the ten spices ${arrow}</a>
    </div>
  </div>
</section>
<section class="section bg-raised" aria-labelledby="wf-h">
  <div class="wrap">
    <div class="head"><div><span class="eyebrow">Sourcing workflow</span><h2 id="wf-h" data-split>From requirement <em class="accent">to origin supply.</em></h2></div><p class="lead rv">We move from buyer requirement to suitable origin supply through a structured sourcing process.</p></div>
    ${steps([['Understand', 'Capture product, grade, volume, timing and destination requirements.'], ['Identify', 'Find suitable origins and supplier options.'], ['Validate', 'Review samples, specifications and quality information.'], ['Secure', 'Confirm commercial terms and supply.'], ['Execute', 'Coordinate packing, documentation and shipment.']])}
  </div>
</section>
<section class="section bg-deep on-dark" aria-labelledby="rs-h">
  <div class="wrap two">
    <div><span class="eyebrow">Responsible sourcing</span><h2 id="rs-h" data-split>Better sourcing <em class="accent">for a changing world.</em></h2><p class="lead rv" style="margin-top:22px">Responsible sourcing is part of building durable supply relationships and maintaining confidence in the product journey.</p></div>
    ${ledger([['Consistency', 'Suppliers assessed around quality and supply performance.'], ['Traceability', 'Records that follow each lot through the supply process.'], ['Relationships', 'Long-term supplier relationships built around clear expectations.']])}
  </div>
</section>
${cta(r, { variant: 'type', eyebrow: 'Start with the requirement', title: 'Tell us what you need <em class="accent">and where it’s going.</em>', text: 'Product, grade, volume, timing and destination. We move from your requirement to suitable origin supply.' })}`,
});

page({
  path: 'quality.html', current: 'quality.html',
  title: 'Quality | Merchantora',
  description: 'Quality is managed across sourcing, inspection, testing, verification and shipment so the agreed specification remains visible throughout the order.',
  body: r => `
${qualityHero(r)}
<section class="section bg-base" aria-labelledby="qc-h">
  <div class="wrap qflow">
    <div class="qflow__media rv-img">
      <div class="media">${img(r, 'inspection', 'Gloved hands sorting black peppercorns on an inspection tray', { sizes: '(max-width:900px) 100vw, 42vw' })}</div>
      <div class="qflow__badge"><span class="label">Five stages</span><b>From supplier to shipment</b></div>
    </div>
    <div>
      <span class="eyebrow">Quality control</span>
      <h2 id="qc-h" data-split>A process built around <em class="accent">the specification.</em></h2>
      <p class="lead rv" style="margin:22px 0 30px">Quality starts before a shipment exists. We align the requirement with origin supply and use checks at multiple stages.</p>
      <div class="qtabs rv">${[['SOURCE', 'Agree specifications and grade with the supplier.'], ['INSPECT', 'Sampling and visual inspection of each lot.'], ['TEST', 'Moisture, microbiological or other relevant testing as required.'], ['VERIFY', 'Review results against the agreed buyer specification.'], ['SHIP', 'Release and coordinate the approved lot for shipment.']].map(([h, p], i) => `<div class="qtab"><button type="button" aria-expanded="${i === 0}" aria-controls="q${i}" id="qb${i}"><span>${String(i + 1).padStart(2, '0')}</span><span>${h}</span><i aria-hidden="true"></i></button><div class="qtab__panel" id="q${i}" role="region" aria-labelledby="qb${i}"><div><p>${p}</p></div></div></div>`).join('')}</div>
    </div>
  </div>
</section>
<section class="section bg-raised" aria-labelledby="bp-h">
  <div class="wrap">
    <div class="two">
      <div class="sticky-col"><span class="eyebrow">Buyer protection</span><h2 id="bp-h" data-split>Documentation that <em class="accent">creates visibility.</em></h2><p class="lead rv" style="margin-top:22px">The exact checks and documentation depend on product, destination and buyer requirements. The objective is consistent execution against an agreed specification.</p></div>
      ${ledger([['Specifications', 'Clear product and quality parameters before order confirmation.'], ['Sampling', 'Samples reviewed before supply is released.'], ['Traceability', 'Lot-level information maintained through the supply process.'], ['Documentation', 'Relevant inspection, testing and shipment records coordinated for the order.']])}
    </div>
  </div>
</section>
${cta(r, { variant: 'type', eyebrow: 'Quality, agreed up front', title: 'Start with <em class="accent">the specification.</em>', text: 'Share the grade, quality parameters, packing and documents you need. Checks are agreed around your product, destination and requirements.' })}`,
});

/* The five stages of a shipment, with who does what kept visible. */
const exportStages = r => `
<section class="ship on-dark" aria-labelledby="ship-h">
  <div class="wrap ship__head"><span class="eyebrow">Follow a shipment</span><h2 id="ship-h" data-split>From packed lot <em class="accent">to your door.</em></h2></div>
  <figure class="ship__photo">${img(r, 'warehouse', 'Rows of jute spice sacks on pallets in a warehouse', { sizes: '100vw', attrs: 'style="object-position:50% 55%"' })}</figure>
  <div class="wrap"><ol class="ship__list">${[['Storage & preparation', 'Packed, labelled lots are held and prepared for dispatch.', false], ['Inland transport', 'The consignment moves from origin to the port of export.', false], ['Port & documentation', 'Export and shipping documentation coordinated for the order.', true], ['Ocean freight', 'Shipment coordinated with documentation through to arrival.', true], ['Delivery', 'Coordinate shipment and documentation through delivery.', true]].map(([h, p, role]) => `<li><h3>${esc(h)}</h3><p>${p}</p>${role ? '<span>Merchantora coordinates</span>' : ''}</li>`).join('')}</ol></div>
</section>`;

page({
  path: 'export.html', current: 'export.html',
  title: 'Markets & Export | Merchantora',
  description: 'Connecting spice origins with international buyers through reliable sourcing, documentation and efficient supply execution.',
  body: r => `
${phero(r, { variant: 'full', eyebrow: 'Export', title: 'From origin <em class="accent">to global markets.</em>', text: 'Connecting spice origins with international buyers through reliable sourcing, documentation and efficient supply execution.', image: 'shipment', alt: 'Palletised export cartons and jute spice sacks beside an open shipping container at dusk', focus: '62% 50%', crumbs: ['Markets &amp; Export'] })}
<section class="section bg-deep on-dark" aria-labelledby="gt-h">
  <div class="wrap markets">
    <div>
      <span class="eyebrow">Global trade</span>
      <h2 id="gt-h" data-split>Built for <em class="accent">international buyers.</em></h2>
      <p class="lead rv" style="margin-top:22px">Merchantora connects origin supply with buyers across markets while keeping sourcing, quality and execution aligned.</p>
      <ul class="market-list rv"><li><b>India</b><span>Origin relationships and supply coordination closer to producing regions.</span></li><li><b>Middle East</b><span>Trade support for importers, wholesalers, manufacturers and food businesses.</span></li><li><b>Global Markets</b><span>Flexible sourcing and shipment coordination built around destination requirements.</span></li></ul>
    </div>
    ${marketsMap()}
  </div>
</section>
${exportStages(r)}
<section class="section bg-base" aria-labelledby="ep-h">
  <div class="wrap">
    <div class="head"><div><span class="eyebrow">Export process</span><h2 id="ep-h" data-split>A clearer route from <em class="accent">order to shipment.</em></h2></div><p class="lead rv">International supply requires more than finding a product. Specifications, documentation, quality checks, packing and shipment coordination need to work together.</p></div>
    ${steps([['Requirement', 'Understand product, grade, volume, destination and commercial terms.'], ['Source &amp; sample', 'Identify origin supply and validate samples.'], ['Confirm', 'Agree specification, packing, pricing and documentation.'], ['Inspect &amp; release', 'Complete agreed quality checks before dispatch.'], ['Ship', 'Coordinate shipment and documentation through delivery.']])}
  </div>
</section>
<section class="section bg-raised" aria-labelledby="ts-h">
  <div class="wrap">
    <div class="two">
      <div class="sticky-col"><span class="eyebrow">Trade support</span><h2 id="ts-h" data-split>Documentation <em class="accent">and execution.</em></h2><p class="lead rv" style="margin-top:22px">We coordinate the practical requirements around an export order so buyers have clearer visibility from specification through shipment.</p></div>
      ${ledger([['Commercial documents', 'Quotation, purchase documentation and agreed trade terms.'], ['Quality documents', 'Product specifications, inspection and testing records as applicable.'], ['Shipment documentation', 'Export and shipping documentation coordinated for the order.']])}
    </div>
  </div>
</section>
${cta(r, { variant: 'type', eyebrow: 'Shipping to a new market?', title: 'Tell us the destination <em class="accent">and the requirement.</em>', text: 'Product, grade, volume, destination and commercial terms. We coordinate sourcing, documentation and shipment around them.' })}`,
});

/* Scene E: pour → sort → pack → seal. A pinned photographic sequence: each
   step's photograph wipes in over the last as you scroll, real peppercorns drift past. */
const packScene = (r) => {
  const steps = [
    ['Pour', 'Approved product is released for packing against the agreed specification.', 'packing-pour', 'Black peppercorns poured from a steel scoop into a lined kraft bulk bag'],
    ['Sort', 'Cleanliness and grade are checked so only conforming product moves on.', 'processing', 'Peppercorns cleaned on a woven bamboo sieve as chaff drifts away'],
    ['Pack', 'Product is filled into the agreed format: bulk or retail-ready packs.', 'packaging-retail', 'Unbranded kraft pouches and glass jars filled with whole spices'],
    ['Seal', 'Packs are sealed, labelled and prepared for dispatch.', 'sealed-sacks', 'Machine-stitched jute sacks of spices on a pallet'],
  ];
  return `
<section class="pack-scene" id="pack" data-pack aria-labelledby="pack-h">
  <div class="pack-scene__sticky">
    <div class="wrap pack-scene__grid">
      <div class="pack-scene__copy">
        <span class="eyebrow">From specification to finished pack</span>
        <h2 id="pack-h">Poured, sorted, <em class="accent">packed and sealed.</em></h2>
        <ol class="pack-steps">${steps.map(([h, p], i) => `<li data-pstep="${i}"><b>${String(i + 1).padStart(2, '0')}</b><div><h3>${h}</h3><p>${p}</p></div></li>`).join('')}</ol>
        <p class="note" style="margin-top:18px">Representative photography. Packing is coordinated with packing partners.</p>
      </div>
      <div class="pack-scene__stage">
        ${steps.map(([h, , im, alt], i) => `<figure class="pk-frame" data-pk="${i}">${img(r, im, alt, { sizes: '(max-width:900px) 100vw, 56vw' })}<figcaption><b>${String(i + 1).padStart(2, '0')}</b>${h}</figcaption></figure>`).join('')}
      </div>
    </div>
  </div>
</section>`;
};

page({
  path: 'private-label.html', current: 'private-label.html', scenes: true,
  preload: labelPreload,
  css: `<link rel="stylesheet" href="assets/css/cinema.css?v=${V}">\n`,
  title: 'Private Label | Merchantora',
  description: 'Sourcing and private-label spice solutions from specification to finished pack, designed around your brand and market requirements.',
  body: r => `
${labelHeroPhoto({ r, arrow })}
<section class="section bg-base" aria-labelledby="pp-h">
  <div class="wrap">
    <div class="two">
      <div class="sticky-col"><span class="eyebrow">Private label</span><h2 id="pp-h" data-split>A supply partner <em class="accent">behind the brand.</em></h2><p class="lead rv" style="margin-top:22px">We support brands that need more than bulk ingredients: from product selection and specification through packaging and finished-pack execution.</p></div>
      ${ledger([['Product sourcing', 'Identify the right spice and origin for the product concept.'], ['Specification', 'Define grade, quality, pack size and product requirements.'], ['Packaging', 'Coordinate packaging formats and presentation around the brand.'], ['Finished pack', 'Move from approved specification to production and shipment.']])}
    </div>
  </div>
</section>
${packScene(r)}
<section class="section bg-raised" aria-labelledby="fs-h">
  <div class="wrap">
    <div class="head"><div><span class="eyebrow">Five-step process</span><h2 id="fs-h" data-split>From brief <em class="accent">to finished product.</em></h2></div></div>
    ${steps([['Brief', 'Understand your brand, product, target market and requirements.'], ['Source', 'Select the product and origin that fit the brief.'], ['Develop', 'Align specification, sample and packaging direction.'], ['Approve', 'Confirm final product, artwork, packaging and commercial details.'], ['Deliver', 'Coordinate production, quality control and shipment.']])}
  </div>
</section>
${cta(r, { image: 'sealed-sacks', alt: 'Stitched jute sacks of spices on a pallet', eyebrow: 'Private label', title: 'Let’s build <em class="accent">your range.</em>', text: 'Tell us about your brand, product, target market and requirements. We take it from brief to finished pack.' })}`,
});

const chartSeries = [[160, 140, 130, 100, 110, 80, 95, 70, 85, 60, 70, 55], [170, 150, 160, 120, 130, 140, 100, 110, 80, 90, 70, 80], [130, 135, 120, 125, 105, 110, 100, 105, 90, 95, 85, 90]];
page({
  path: 'insights.html', current: 'insights.html',
  title: 'Insights | Merchantora',
  description: 'Market movement, supply trends, origin signals and demand trends brought together so buyers can source with greater visibility.',
  body: r => `
${phero(r, { variant: 'band', eyebrow: 'Market Intelligence', title: 'Trade with <em class="accent">better intelligence.</em>', text: 'Market movement, supply trends, origin signals and demand trends brought together so buyers can source with greater visibility.', image: 'assortment', alt: 'Whole spices sorted side by side: star anise, cassia, cloves and peppercorns', focus: '50% 50%', crumbs: ['Insights'] })}
<section class="section bg-base" aria-labelledby="mi-h">
  <div class="wrap">
    <div class="head"><div><span class="eyebrow">Market intelligence</span><h2 id="mi-h" data-split>Information that supports <em class="accent">better sourcing decisions.</em></h2></div><p class="lead rv">Commodity markets move with harvests, weather, supply, logistics, demand and origin conditions. Merchantora turns these signals into practical sourcing context.</p></div>
    <div class="dash rv">
      <div class="pane">
        <h3>Market movement</h3><p class="note">Conceptual illustration. Live data to be connected.</p>
        <div class="tabs" role="group" aria-label="Commodity">${['Black pepper', 'Cardamom', 'Cumin'].map((t, i) => `<button class="chip" type="button" data-series="${i}" aria-pressed="${i === 0}">${t}</button>`).join('')}</div>
        <svg class="chart" data-chart='${JSON.stringify(chartSeries)}' viewBox="0 0 600 220" width="100%" role="img" aria-label="Illustrative trend line, not real market data"><g stroke="rgba(241,232,217,.12)"><path d="M0 40H600M0 110H600M0 180H600"/></g><path class="ln" stroke="#cda869" stroke-width="2.6" d=""/></svg>
      </div>
      <div class="pane"><h3>What we follow</h3><ul class="track">${[['Market movement', 'Price and supply changes affecting key commodities.'], ['Origin signals', 'Origin, crop and supply indicators that may affect availability.'], ['Seasonality', 'Harvest cycles and when supply conditions typically change.'], ['Demand', 'Demand patterns that can influence procurement conditions.']].map(([a, b]) => `<li><b>${a}</b><span>${b}</span></li>`).join('')}</ul></div>
    </div>
  </div>
</section>
<section class="section bg-raised" aria-labelledby="st-h">
  <div class="wrap">
    <div class="head"><div><span class="eyebrow">Inside the spice trade</span><h2 id="st-h" data-split>Origin-led stories and <em class="accent">commodity context.</em></h2></div><p class="lead rv">Explore practical perspectives around the products and markets behind the supply chain.</p></div>
    <div class="icards">${[['Market Intelligence', 'Reading the pepper market', 'Understanding the forces behind pepper market movement.'], ['Origin Stories', 'A harvest season in Kerala', 'A closer look at the origin and seasonality behind supply.'], ['Commodity Insights', 'Cardamom: grade and seasonality', 'How grade and harvest timing influence cardamom sourcing.'], ['Industry Trends', 'From origin to port', 'What happens between origin supply and export shipment.']].map(([k, h, p], i) => `<article class="icard rv" style="--d:${i * 0.08}s"><span class="label">${k}</span><div><h3>${h}</h3><p>${p}</p><span class="soon">Article coming soon</span></div></article>`).join('')}</div>
  </div>
</section>
${cta(r, { variant: 'split', rep: true, image: 'pepper-plantation', alt: 'A grower among pepper vines', eyebrow: 'Sourcing with context', title: 'Bring us <em class="accent">your sourcing question.</em>', text: 'Harvests, supply and demand, discussed around your product and timing.' })}`,
});

page({
  path: 'about.html', current: 'about.html',
  title: 'About | Merchantora',
  description: 'Merchantora is a modern evolution of traditional commodity sourcing, bringing together origin relationships, market intelligence, quality control and reliable execution.',
  body: r => `
${phero(r, { variant: 'full', eyebrow: 'Company Story', title: 'Building a smarter <em class="accent">way to source.</em>', text: 'Merchantora is a modern evolution of traditional commodity sourcing, bringing together origin relationships, market intelligence, quality control and reliable execution.', image: 'basket-spread', alt: 'Whole spices gathered in a woven basket among green leaves', focus: '60% 50%', crumbs: ['About'] })}
<section class="section bg-base" aria-labelledby="who-h">
  <div class="wrap">
    <div class="head"><div><span class="eyebrow">Who we are</span><h2 id="who-h" data-split>Closer to origin. <em class="accent">Closer to what matters.</em></h2></div><p class="lead rv">We sit between spice origins and the food businesses that rely on them, working across growers, processors, exporters and buyers. Based in Kochi, Kerala.</p></div>
  </div>
</section>
<section class="duo bg-raised" aria-label="What Merchantora brings">
  <figure class="duo__media rv-img">${img(r, 'kerala-harvest', 'A grower carrying a basket of freshly picked cardamom and green pepper', { sizes: '(max-width:900px) 100vw, 50vw', attrs: 'style="object-position:60% 45%"' })}<figcaption class="rep">Representative image</figcaption></figure>
  <div class="duo__body">
    ${ledger([['Origin relationships', 'Long-term relationships help us understand availability, seasonality and supply realities.'], ['Commercial thinking', 'Sourcing is connected to specifications, pricing, timing and market requirements.'], ['Technology &amp; information', 'Better information helps buyers make clearer procurement decisions.'], ['Reliable execution', 'The goal is a dependable process from sourcing through shipment.']])}
  </div>
</section>
<section class="section bg-deep on-dark" aria-labelledby="ap-h">
  <div class="wrap story">
    <div><span class="eyebrow">Our approach</span><h2 id="ap-h" data-split>Four principles guide <em class="accent">the way we work.</em></h2><p class="lead rv" style="margin-top:22px">Merchantora is built around a simple idea: better sourcing comes from being closer to the source and more disciplined about what happens between origin and buyer.</p></div>
    <div class="tl rv">${[['Better information', 'Understand the market before making a sourcing decision.'], ['Better sourcing', 'Work closer to origin and specification.'], ['Better relationships', 'Build supplier and buyer relationships for the long term.'], ['Better execution', 'Turn an agreed requirement into reliable supply.']].map(([h, p]) => `<div><h3>${h}</h3><p class="muted">${p}</p></div>`).join('')}</div>
  </div>
</section>
${cta(r, { variant: 'type', eyebrow: 'Work with us', title: 'Tell us <em class="accent">what you’re looking for.</em>' })}`,
});

page({
  path: 'contact.html', current: 'contact.html',
  title: 'Contact | Merchantora',
  description: 'Tell us what you’re looking for. From a single shipment to long-term supply partnerships, let’s build a sourcing solution around your requirements.',
  body: r => `
<section class="section bg-base" style="padding-top:clamp(130px,14vw,190px)" aria-labelledby="c-h">
  <div class="wrap two">
    <div class="sticky-col">
      <ol class="crumbs"><li><a href="${r}index.html">Home</a></li><li>Contact</li></ol>
      <span class="eyebrow">Talk to Us</span>
      <h1 id="c-h" data-split style="font-size:var(--fs-h1)">Tell us what <em class="accent">you’re looking for.</em></h1>
      <p class="lead rv" style="margin-top:22px">From a single shipment to long-term supply partnerships, let’s build a sourcing solution around your requirements.</p>
      <div class="contact-card rv" style="margin-top:36px">
        <span class="label" style="color:var(--on-dark-2)">Direct</span>
        <dl>
          <div><dt>Email</dt><dd><a href="mailto:${company.email}">${company.email}</a></dd></div>
          <div><dt>WhatsApp</dt><dd><a href="https://wa.me/${company.whatsapp}" rel="noopener">${company.whatsappDisplay}</a></dd></div>
          <div><dt>Based in</dt><dd>${company.city}</dd></div>
        </dl>
      </div>
    </div>
    <div>
      <form id="enquiry-form" class="form rv" novalidate aria-describedby="form-help">
        <p id="form-help" class="field--full muted small">Share the product, specification, quantity, destination and timing. We can take it from there. Fields marked * are required.</p>
        <div class="field"><label for="f-name">Name *</label><input id="f-name" name="name" autocomplete="name" required aria-describedby="err-name"><span class="err" id="err-name" aria-live="polite"></span></div>
        <div class="field"><label for="f-company">Company <span class="opt">(optional)</span></label><input id="f-company" name="company" autocomplete="organization"></div>
        <div class="field"><label for="f-email">Email *</label><input id="f-email" name="email" type="email" autocomplete="email" required aria-describedby="err-email"><span class="err" id="err-email" aria-live="polite"></span></div>
        <div class="field"><label for="f-phone">Phone / WhatsApp <span class="opt">(optional)</span></label><input id="f-phone" name="phone" type="tel" autocomplete="tel"></div>
        <div class="field field--full"><fieldset><legend>Products</legend>
          <div class="pick">${products.map(p => `<label><input type="checkbox" name="products" value="${p.slug}" data-name="${p.name}"><span>${p.name}</span></label>`).join('')}</div></fieldset></div>
        <div class="field"><label for="f-dest">Destination country / port *</label><input id="f-dest" name="destination" autocomplete="country-name" required aria-describedby="err-destination"><span class="err" id="err-destination" aria-live="polite"></span></div>
        <div class="field"><label for="f-qty">Quantity <span class="opt">(optional)</span></label><input id="f-qty" name="quantity" placeholder="e.g. 1 × 20ft container"></div>
        <div class="field"><label for="f-timing">Timing <span class="opt">(optional)</span></label><select id="f-timing" name="timing"><option value="">Select…</option><option>As soon as possible</option><option>Within 1–3 months</option><option>Within 3–6 months</option><option>Ongoing / long-term supply</option><option>Just exploring</option></select></div>
        <div class="field"><label for="f-buyer">Business type <span class="opt">(optional)</span></label><select id="f-buyer" name="buyer"><option value="">Select…</option><option>Food manufacturer</option><option>Importer</option><option>Wholesaler / trader</option><option>HoReCa</option><option>Private label brand</option><option>Ingredient company</option><option>Other</option></select></div>
        <div class="field field--full"><label for="f-msg">Specification &amp; requirement</label><textarea id="f-msg" name="message" placeholder="Grade, quality parameters, packing and any certifications you need." aria-describedby="err-message"></textarea><span class="err" id="err-message" aria-live="polite"></span></div>
        <div class="form__actions"><button class="btn btn--gold" type="submit">Send by email ${arrow}</button><button class="btn btn--ghost" type="button" data-send-whatsapp>Send via WhatsApp</button></div>
        <p class="field--full note">Sending opens your email app or WhatsApp with the enquiry pre-filled. Nothing is stored on this website.</p>
        <div class="form__status" role="status"></div>
      </form>
    </div>
  </div>
</section>
<section class="section bg-raised" aria-labelledby="nx-h">
  <div class="wrap">
    <div class="head"><div><span class="eyebrow">What happens next</span><h2 id="nx-h" data-split>A practical <em class="accent">conversation first.</em></h2></div><p class="lead rv">We review the requirement, identify the relevant sourcing route and come back with the information needed to move forward.</p></div>
    ${steps([['Review', 'Understand your requirement and commercial context.'], ['Source', 'Check suitable origin and supplier options.'], ['Respond', 'Share availability, specifications and next steps.'], ['Execute', 'Move forward with sampling, confirmation and supply.']])}
  </div>
</section>`,
});

/* 404 */
page({
  path: '404.html', title: 'Page not found | Merchantora', description: 'This page could not be found.',
  body: r => `<section class="nf on-dark"><div><span class="eyebrow">404</span><h1>Lost at sea.</h1><p class="lead" style="margin:20px auto 32px;color:var(--on-dark-2)">The page you’re looking for doesn’t exist or has moved.</p><div class="cta__row"><a class="btn btn--gold" href="${r}index.html">Back to home ${arrow}</a><a class="btn btn--ghost" href="${r}products.html">Browse products</a></div></div></section>`,
});

const indexable = written.filter(p => p !== '404.html');
writeFileSync(join(OUT, 'public/sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${indexable.map(p => `  <url><loc>${abs(p)}</loc></url>`).join('\n')}\n</urlset>\n`);
writeFileSync(join(OUT, 'public/robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${SITE}/sitemap.xml\n`);
console.log(`Built ${written.length} pages.`);

/* ------------------------------------------------- deployable output: dist/ */
rmSync(DIST, { recursive: true, force: true }); // only ever the generated dist/ folder
for (const path of written) {
  mkdirSync(dirname(join(DIST, path)), { recursive: true });
  cpSync(join(OUT, path), join(DIST, path));
}
const ASSETS = ['assets/css', 'assets/js', 'assets/img', 'assets/fonts'];
for (const dir of ASSETS) {
  if (!existsSync(join(OUT, dir))) throw new Error(`Missing ${dir}: deploy would be incomplete`);
  cpSync(join(OUT, dir), join(DIST, dir), { recursive: true });
}
cpSync(join(OUT, 'public'), DIST, { recursive: true }); // public/assets/* is served as /assets/*
console.log(`Wrote deployable site to dist/ (${written.length} pages + ${ASSETS.join(', ')}).`);
