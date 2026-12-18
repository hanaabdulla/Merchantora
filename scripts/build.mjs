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
import { writeFileSync, mkdirSync, rmSync, cpSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { company, products, categories, commercial, images } from './data.mjs';

const OUT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DIST = join(OUT, 'dist');
const written = [];
const V = '20261218'; // asset version for cache busting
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
const sprite = (r, n) => `${r}assets/img/sprites/${n}.webp`;
const arrow = '<span class="arr" aria-hidden="true">→</span>';

const NAV = [
  ['products.html', 'Products'], ['sourcing.html', 'Sourcing'], ['quality.html', 'Quality'],
  ['export.html', 'Markets & Export'], ['private-label.html', 'Private Label'], ['insights.html', 'Insights'], ['about.html', 'About'],
];

function header(r, current, light) {
  const links = NAV.map(([h, t]) => `<li><a href="${r}${h}"${current === h ? ' aria-current="page"' : ''}>${t}</a></li>`).join('');
  return `<a class="skip" href="#main">Skip to content</a>
<header class="nav${light ? ' nav--light' : ''}">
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
    <p class="footer__big">Connecting spice origins with <em>global markets.</em></p>
    <div class="footer__grid">
      <div>
        <a class="brand" href="${r}index.html" aria-label="Merchantora home">
          <img class="brand__sym" src="${r}assets/img/logo-symbol.webp" width="160" height="137" alt="" loading="lazy">
          <img class="brand__wm" src="${r}assets/img/logo-wordmark.webp" width="400" height="35" alt="Merchantora" loading="lazy">
        </a>
        <p>${company.tagline}</p>
        <p style="margin-top:14px">${company.city}<br><a href="mailto:${company.email}">${company.email}</a><br><a href="https://wa.me/${company.whatsapp}" rel="noopener">WhatsApp ${company.whatsappDisplay}</a></p>
      </div>
      <div><h4>Products</h4><ul>${products.slice(0, 6).map(p => `<li><a href="${r}products/${p.slug}.html">${p.name}</a></li>`).join('')}<li><a href="${r}products.html">All products →</a></li></ul></div>
      <div><h4>Explore</h4><ul><li><a href="${r}sourcing.html">Sourcing</a></li><li><a href="${r}quality.html">Quality</a></li><li><a href="${r}export.html">Markets &amp; Export</a></li><li><a href="${r}private-label.html">Private Label</a></li></ul></div>
      <div><h4>Company</h4><ul><li><a href="${r}about.html">About</a></li><li><a href="${r}insights.html">Insights</a></li><li><a href="${r}contact.html">Contact</a></li></ul></div>
    </div>
    <div class="footer__base"><span>© 2026 Merchantora. All rights reserved.</span><span>${company.city}</span></div>
  </div>
</footer>`;
}

function page({ path, title, description, body, current = '', light = false, scenes = false, preload = '', jsonld = null }) {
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
<meta name="theme-color" content="#0b231b">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Merchantora">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:image" content="${r}assets/img/og-image.jpg">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" type="image/png" href="${r}assets/img/favicon.png">
<link rel="apple-touch-icon" href="${r}assets/img/apple-touch-icon.png">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght@0,9..144,300..500;1,9..144,300..500&family=Hanken+Grotesk:wght@400;500;600&display=swap">
${preload}<link rel="stylesheet" href="${r}assets/css/site.css?v=${V}">
<script src="${r}assets/js/site.js?v=${V}" defer></script>
${scenes ? `<script src="${r}assets/js/scenes.js?v=${V}" defer></script>\n` : ''}${ld}
</head>
<body data-root="${r}">
${header(r, current, light)}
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
const cta = (r, { title = 'Tell us<br>what you’re looking for.', text = 'From a single shipment to long-term supply partnerships, let’s build a sourcing solution around your requirements.', image = 'spice-still', alt = 'Whole spices on a dark wooden table' } = {}) => `
<section class="cta" aria-labelledby="cta-h">
  <div class="cta__bg"><span data-parallax=".25" style="display:block;height:100%">${img(r, image, alt)}</span></div>
  <div class="wrap">
    <h2 id="cta-h" class="rv">${title}</h2>
    <p class="rv" style="--d:.1s">${text}</p>
    <div class="cta__row rv" style="--d:.2s">
      <a class="btn btn--gold" href="${r}contact.html">Start a Conversation ${arrow}</a>
      <a class="btn btn--ghost" href="https://wa.me/${company.whatsapp}" rel="noopener">WhatsApp Our Team</a>
    </div>
  </div>
</section>`;

const pcard = (r, p, i, { vt = true } = {}) => {
  const regions = p.origin.split(',').map(s => s.trim());
  return `<a class="pcard pcard--3d rv" style="--d:${(i % 5) * 0.07}s" href="${r}products/${p.slug}.html" data-category="${p.category}" data-regions="${esc(regions.join('|'))}" data-search="${esc((p.name + ' ' + p.tagline + ' ' + p.origin + ' ' + p.botanical).toLowerCase())}" data-tilt>
  <div class="pcard__media" data-cursor="View"${vt ? ` style="view-transition-name:p-${p.slug}"` : ''}>
    ${img(r, p.img, `${p.name}, whole spice`, { sizes: '(max-width:680px) 50vw, (max-width:980px) 33vw, 22vw' })}
    <span class="pcard__origin">${esc(p.origin)}</span>
    <span class="pcard__go" aria-hidden="true">→</span>
  </div>
  <div class="pcard__body"><div><h3>${p.name}</h3><p>${p.tagline}</p></div><span class="pcard__num">${String(products.indexOf(p) + 1).padStart(2, '0')}</span></div>
</a>`;
};

const filterBar = (withSearch, withRegions) => {
  const counts = Object.fromEntries(categories.map(c => [c.id, products.filter(p => p.category === c.id).length]));
  let html = `<div class="filters" role="group" aria-label="Filter products">
  <button class="chip" type="button" data-filter="all" aria-pressed="true">All <sup>${products.length}</sup></button>
  ${categories.map(c => `<button class="chip" type="button" data-filter="${c.id}" aria-pressed="false">${c.label} <sup>${counts[c.id]}</sup></button>`).join('')}`;
  if (withRegions) html += `<span class="filters__sep" aria-hidden="true"></span>${['Kerala', 'India', 'Vietnam', 'Indonesia', 'Sri Lanka'].map(o => `<button class="chip" type="button" data-filter="${o}" aria-pressed="false">${o}</button>`).join('')}`;
  if (withSearch) html += `<label class="search"><span class="sr-only">Search products</span><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg><input id="product-search" type="search" placeholder="Search spices" autocomplete="off"></label>`;
  return html + '</div>';
};

const steps = (items, n = items.length) => `<ol class="steps" style="--n:${n}">${items.map(([h, p], i) => `<li style="--i:${i}"><h3>${h}</h3><p>${p}</p></li>`).join('')}</ol>`;
const features = (items, cols = 4) => `<div class="feature-list" style="--cols:${cols}">${items.map(([h, p], i) => `<div class="rv" style="--d:${i * 0.08}s"><b>${String(i + 1).padStart(2, '0')}</b><h3>${h}</h3><p>${p}</p></div>`).join('')}</div>`;
const phero = (r, { eyebrow, title, text, image, alt, crumbs = [] }) => `
<section class="phero">
  <div class="phero__glow" aria-hidden="true"></div>
  <div class="wrap phero__grid">
    <div>
      <ol class="crumbs"><li><a href="${r}index.html">Home</a></li>${crumbs.map(c => `<li>${c}</li>`).join('')}</ol>
      <span class="eyebrow">${eyebrow}</span>
      <h1 data-split>${title}</h1>
      <p class="lead rv" style="--d:.3s">${text}</p>
    </div>
    <div class="phero__media rv-img">${img(r, image, alt, { sizes: '(max-width:860px) 100vw, 40vw', eager: true })}</div>
  </div>
</section>`;

const marketsMap = `<div class="map rv" style="--d:.15s"><svg viewBox="0 0 1000 500" role="img" aria-label="Map connecting India with the Middle East, Europe, Asia and the Americas">
<defs><pattern id="dt" width="9" height="9" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1.8" fill="rgba(245,239,227,.28)"/></pattern><clipPath id="lc"><polygon points="33,66 111,55 236,50 277,61 327,88 347,116 305,133 288,152 275,180 250,169 230,177 230,194 255,205 269,222 283,227 263,222 236,205 208,194 188,166 175,161 155,133 138,97 83,83 41,83"/><polygon points="283,227 333,222 361,250 402,266 388,311 338,347 319,375 305,402 291,383 300,333 305,300 275,263"/><polygon points="452,208 452,191 472,166 486,150 527,147 588,163 619,216 641,216 611,263 611,291 591,325 555,347 533,300 525,252 522,236 477,238"/><polygon points="472,150 500,144 527,127 538,138 555,144 577,150 600,150 597,172 622,216 644,205 661,188 658,177 686,180 702,200 713,227 722,211 755,188 772,216 777,244 794,222 800,200 833,188 838,166 861,152 888,125 944,88 1000,69 972,58 888,50 777,36 694,47 611,61 555,55 513,77 527,91 513,105 494,116 475,130"/><polygon points="816,311 838,300 877,283 894,280 905,302 925,325 916,352 888,355 861,338 819,344"/><polygon points="347,83 375,83 444,55 444,22 333,22 305,36"/></clipPath></defs>
<rect width="1000" height="500" fill="url(#dt)" clip-path="url(#lc)"/>
<g fill="none" stroke="#e3a72f" stroke-width="1.6"><path class="flow" d="M711 222Q690 160 639 181"/><path class="flow" d="M711 222Q640 110 528 111"/><path class="flow" d="M711 222Q760 190 792 222"/><path class="flow" d="M711 222Q500 330 300 230"/></g>
<g font-family="Hanken Grotesk,sans-serif" font-size="17" fill="#f5efe3">
<circle class="node" cx="711" cy="222" r="7" fill="#e3a72f"/><circle cx="711" cy="222" r="6" fill="#e3a72f"/><text x="722" y="248">India</text>
<circle cx="639" cy="181" r="5" fill="#f5efe3"/><text x="560" y="168">Middle East</text><circle cx="528" cy="111" r="5" fill="#f5efe3"/><text x="540" y="104">Europe</text>
<circle cx="792" cy="222" r="5" fill="#f5efe3"/><text x="804" y="228">Asia</text><circle cx="300" cy="230" r="5" fill="#f5efe3"/><text x="248" y="258">Americas</text></g></svg></div>`;

const packs = `<div class="packs" aria-hidden="true"><div class="pack"><b>BLACK PEPPER</b><span class="mark">M</span><small>PREMIUM GRADE</small></div><div class="pack"><b>CARDAMOM</b><span class="mark">M</span><small>PREMIUM GRADE</small></div><div class="pack"><b>CASSIA</b><span class="mark">M</span><small>PREMIUM GRADE</small></div></div>`;

/* hero: falling, rotating whole spices in three depth layers.
   Hand-placed (not random) so the composition is deliberate. [sprite, x%, size px, fall s, delay s, drift vw, extra class] */
const heroSpices = (r) => {
  const layers = {
    back: [['peppercorn', 8, 16, 26, -3, 2], ['cardamom', 22, 34, 30, -18, -3], ['clove', 37, 26, 28, -9, 3], ['peppercorn', 55, 14, 24, -15, -2], ['cardamom', 71, 30, 32, -4, 4], ['peppercorn', 88, 15, 27, -21, -3], ['star-anise', 63, 34, 34, -26, 2]],
    mid: [['cardamom', 14, 58, 19, -6, 5], ['cinnamon', 44, 150, 23, -14, -4], ['peppercorn', 30, 26, 17, -2, 3], ['clove', 79, 46, 20, -11, -5], ['cardamom', 92, 52, 18, -16, -3], ['star-anise', 4, 64, 24, -20, 4], ['peppercorn', 66, 24, 16, -8, 2]],
    front: [['cardamom', 84, 120, 13, -3, -6], ['peppercorn', 20, 54, 11, -7, 4], ['cinnamon', 60, 280, 16, -11, 5]],
  };
  const dust = Array.from({ length: 26 }, (_, i) => `<i style="--x:${(i * 37) % 100}%;--y:${(i * 53) % 100}%;--t:${9 + (i % 7) * 2}s;--dl:${-(i * 1.3) % 12}s;--s:${2 + (i % 3)}px"></i>`).join('');
  const html = Object.entries(layers).map(([layer, items]) => `<div class="spice-layer spice-layer--${layer}" data-depth="${layer === 'back' ? 0.25 : layer === 'mid' ? 0.6 : 1.2}">${items.map(([n, x, s, t, dl, dx], i) => {
    const w = s, h = n === 'cinnamon' ? Math.round(s * 120 / 640) : n === 'cardamom' ? Math.round(s * 230 / 400) : n === 'clove' ? s * 2 : s;
    return `<span class="spice spice--${n}" style="--x:${x}%;--t:${t}s;--dl:${dl}s;--dx:${dx}vw;--r0:${(i * 47) % 360}deg;--rs:${(i % 2 ? 1 : -1) * (n === 'cinnamon' ? 220 : 300)}deg"><img src="${sprite(r, n)}" width="${w}" height="${h}" alt="" decoding="async"></span>`;
  }).join('')}</div>`).join('');
  return `<div class="spices" aria-hidden="true"><div class="dust">${dust}</div>${html}</div>`;
};

/* ------------------------------------------------------------------- HOME */
const journeyStages = (r) => [
  { n: '01', t: 'Spice sourcing & origin', p: 'Sourcing begins by understanding where the product comes from, how it is produced, what is available and which supplier relationships can support the requirement.', role: true, media: img(r, 'pepper-plantation', 'A grower harvesting black pepper on a hillside plantation', { sizes: '(max-width:800px) 100vw, 45vw' }) },
  { n: '02', t: 'Selection & procurement', p: 'Identify suitable origins and supplier options, review samples and quality information, then confirm commercial terms and supply.', role: true, media: img(r, 'harvest-vine', 'A farmer picking ripe pepper berries from the vine into a basket', { sizes: '(max-width:800px) 100vw, 45vw' }) },
  { n: '03', t: 'Quality inspection', p: 'Sampling and visual inspection of each lot, with moisture, purity and laboratory testing against the agreed specification.', role: true, media: `${img(r, 'cumin', 'Cumin seeds in a bowl with a sampling scoop', { sizes: '(max-width:800px) 100vw, 45vw' })}<div class="panel-spec"><span class="label">Checked against specification</span><ul><li>Sampling</li><li>Moisture</li><li>Purity</li><li>Grade</li></ul></div>` },
  { n: '04', t: 'Cleaning & processing', p: 'Merchantora works across growers, processors and exporters. Cleaning and processing take place with processing partners at origin, aligned to the buyer’s specification.', role: false, media: img(r, 'coriander', 'Clean coriander seeds in a wooden bowl', { sizes: '(max-width:800px) 100vw, 45vw' }) },
  { n: '05', t: 'Packaging', p: 'Packing formats are agreed before supply. For private-label buyers, packaging is coordinated around the brand, from specification to finished pack.', role: true, media: packs, link: ['private-label.html', 'See the packing sequence'] },
  { n: '06', t: 'Storage & shipment prep', p: 'Packed lots are held and prepared for dispatch, with lot records following each consignment through the supply process.', role: false, media: img(r, 'red-chilli', 'Dried red chillies packed in a jute sack', { sizes: '(max-width:800px) 100vw, 45vw' }) },
  { n: '07', t: 'Export & logistics', p: 'Shipment and export documentation are coordinated for the order: commercial, quality and shipping documents together.', role: true, media: img(r, 'port', 'A container ship loading at port at dusk', { sizes: '(max-width:800px) 100vw, 45vw', attrs: 'style="object-position:50% 62%"' }), link: ['export.html', 'Follow a shipment'] },
  { n: '08', t: 'Delivery to the client', p: 'Shipment and documentation are coordinated through delivery, so buyers have clearer visibility from specification to arrival.', role: true, media: `<div class="route"><svg viewBox="0 0 500 400" aria-hidden="true"><g fill="none" stroke="rgba(245,239,227,.25)"><circle cx="250" cy="200" r="150"/><circle cx="250" cy="200" r="95"/></g><path class="dash" d="M120 290 C 180 140, 320 120, 390 150" fill="none" stroke="#e3a72f" stroke-width="2.5"/><circle cx="120" cy="290" r="9" fill="#e3a72f"/><circle cx="390" cy="150" r="12" fill="#f5efe3"/><circle cx="390" cy="150" r="24" fill="none" stroke="#f5efe3" stroke-opacity=".4"/><text x="104" y="324" fill="#f5efe3" font-family="Hanken Grotesk" font-size="15">Origin</text><text x="356" y="124" fill="#f5efe3" font-family="Hanken Grotesk" font-size="15">Your facility</text></svg></div>` },
];

page({
  path: 'index.html', current: '', scenes: true,
  title: 'Merchantora | Premium spice sourcing, from Kerala to global markets',
  description: 'Merchantora connects trusted spice origins with food businesses worldwide through data-driven sourcing, rigorous quality standards and dependable supply.',
  preload: `<link rel="preload" as="image" href="assets/video/hero-poster.webp" type="image/webp" media="(min-width:641px)">\n<link rel="preload" as="image" href="assets/video/hero-poster-640.webp" type="image/webp" media="(max-width:640px)">\n`,
  jsonld: { '@context': 'https://schema.org', '@type': 'Organization', name: 'Merchantora', email: company.email, telephone: '+' + company.whatsapp, address: { '@type': 'PostalAddress', addressLocality: 'Kochi', addressRegion: 'Kerala', addressCountry: 'IN' }, description: company.tagline },
  body: r => `
<section class="hero on-dark" aria-label="Introduction">
  <div class="hero__media" aria-hidden="true">
    <picture><source media="(max-width:640px)" srcset="assets/video/hero-poster-640.webp"><img src="assets/video/hero-poster.webp" width="1280" height="720" alt="" fetchpriority="high"></picture>
    <video muted loop playsinline preload="none" data-src-webm="assets/video/hero.webm" data-src-mp4="assets/video/hero.mp4"></video>
  </div>
  <div class="hero__shade"></div>
  ${heroSpices(r)}
  <div class="wrap hero__inner">
    <span class="hero__kicker"><i></i>Spice sourcing · Market intelligence · Global supply</span>
    <h1><span class="ln"><span style="--i:0">From Origin</span></span><span class="ln"><span style="--i:1">to <em>Opportunity.</em></span></span></h1>
    <div class="hero__row">
      <div class="hero__copy">
        <p class="hero__tag">${company.tagline}</p>
        <p>Merchantora connects trusted origins with food businesses worldwide through data-driven sourcing, rigorous quality standards and dependable supply.</p>
        <div class="hero__ctas"><a class="btn btn--gold" href="products.html">Explore Products ${arrow}</a><a class="btn btn--ghost" href="contact.html">Talk to Our Team</a></div>
      </div>
      <ol class="hero__chapters" aria-label="Story chapters"><li><a href="#sourcing"><b>01</b>Origin</a></li><li><a href="#quality"><b>02</b>Quality</a></li><li><a href="#journey"><b>03</b>Journey</a></li><li><a href="#markets"><b>04</b>Global reach</a></li></ol>
    </div>
  </div>
  <span class="hero__scroll" aria-hidden="true"></span>
</section>

<div class="marquee" aria-hidden="true"><div class="marquee__track">${[0, 1].map(() => `<span>${products.map(p => p.name).join('</span><span>')}</span>`).join('')}</div></div>

<section class="section bg-ivory grain" id="intro">
  <div class="wrap intro__grid">
    <h2 class="intro__title" data-split>Closer to the source. <em class="accent">Closer to what matters.</em></h2>
    <div class="intro__text rv">
      <p class="lead">Merchantora sits between spice origins and the food businesses that rely on them, working across growers, processors, exporters and buyers to bring clarity and consistency to every shipment.</p>
      <div class="journey-words"><span>ORIGIN</span><span>QUALITY</span><span>INTELLIGENCE</span><span>GLOBAL SUPPLY</span></div>
    </div>
    <div class="media intro__media-a rv-img"><span data-parallax=".12" style="display:block;height:112%;margin-top:-6%">${img(r, 'pepper-hand', 'Hands picking ripening pepper berries from the vine', { sizes: '(max-width:900px) 100vw, 56vw' })}</span></div>
    <div class="media intro__media-b rv-img">${img(r, 'ginger-still', 'Dry ginger and whole spices on a stone slab', { sizes: '(max-width:900px) 70vw, 30vw', attrs: 'style="object-position:30% 50%"' })}</div>
  </div>
</section>

<!-- Scene B: spice constellation (scroll-linked rotation and depth) -->
<section class="constellation bg-cream" id="products" aria-labelledby="products-h">
  <div class="constellation__stage" data-constellation>
    ${[['cinnamon', 6, 18, 300, -18, 1.1], ['cardamom', 78, 12, 150, 24, .8], ['peppercorn', 88, 64, 70, 0, 1.3], ['clove', 12, 70, 70, -30, .9], ['star-anise', 70, 74, 130, 12, .7], ['peppercorn', 24, 40, 44, 0, .5], ['cardamom', 60, 30, 96, -40, .45], ['peppercorn', 46, 82, 54, 0, 1.0], ['clove', 92, 34, 54, 40, .6], ['cinnamon', 54, 6, 190, 8, .35]].map(([n, x, y, w, rot, depth], i) => `<img class="cobj cobj--${n}" src="${sprite(r, n)}" alt="" aria-hidden="true" loading="lazy" decoding="async" style="--x:${x}%;--y:${y}%;--w:${w}px;--rot:${rot}deg;--depth:${depth};--i:${i}" data-depth="${depth}">`).join('')}
    <div class="constellation__copy">
      <span class="eyebrow">Our products</span>
      <h2 id="products-h" data-split>Ingredients <em class="accent">with an origin.</em></h2>
      <p class="lead rv" style="margin:24px auto 0;text-align:center">Carefully sourced spices selected for quality, consistency and commercial requirements.</p>
    </div>
  </div>
  <!-- Scene D: product collection -->
  <div class="wrap collection">
    ${filterBar(false, false)}
    <div class="pgrid pgrid--5" data-filter-grid>${products.map((p, i) => pcard(r, p, i)).join('')}</div>
    <p class="results" data-results aria-live="polite" style="margin-top:18px"></p>
    <div class="empty" data-empty><p>No products in this group yet.</p><button class="link" type="button" data-reset>Show all products</button></div>
    <div style="margin-top:28px"><a class="link" href="products.html">Browse the full product range →</a></div>
  </div>
</section>

<!-- Scene A: cardamom basket -->
<section class="section bg-forest on-dark basket-scene" aria-labelledby="basket-h">
  <div class="wrap basket-scene__grid">
    <div>
      <span class="eyebrow">Cardamom · Kerala, India</span>
      <h2 id="basket-h" data-split>Selected <em class="accent">pod by pod.</em></h2>
      <p class="lead rv" style="margin-top:24px">${bySlug.cardamom.summary}</p>
      <div class="rv" style="--d:.15s;margin-top:30px;display:flex;flex-wrap:wrap;gap:12px;align-items:center">
        <a class="btn btn--gold" href="products/cardamom.html">Discover Cardamom ${arrow}</a>
        <button class="btn btn--ghost btn--sm" type="button" data-basket-replay>Pour again ↻</button>
      </div>
    </div>
    <div class="basket" data-basket data-sprites="${sprite(r, 'cardamom')}|${sprite(r, 'basket-back')}|${sprite(r, 'basket-front')}" role="img" aria-label="Animated illustration: green cardamom pods falling into a woven basket">
      <canvas></canvas>
    </div>
  </div>
</section>

<!-- Product journey -->
<section class="journey" id="journey" aria-labelledby="journey-h">
  <div class="wrap journey__intro">
    <div class="head">
      <div><span class="eyebrow">The product journey</span><h2 id="journey-h" data-split>From the vine <em class="accent">to your door.</em></h2></div>
      <div class="rv"><p class="lead">Follow a spice through the supply chain, from origin to the client’s facility. Stages marked <span class="tag tag--role" style="margin:0 4px">Merchantora</span> are part of how Merchantora works; stages marked <span class="tag tag--illus" style="margin:0 4px">Illustrative</span> show the wider supply chain carried out with partners.</p></div>
    </div>
  </div>
  <div class="journey__pin">
    <div class="journey__sticky">
      <div class="wrap">
        <div class="journey__rail" role="tablist" aria-label="Journey stages">${journeyStages(r).map((s, i) => `<button class="journey__dot" type="button" aria-current="false"><b>${i + 1}</b>${s.t.split(' &')[0].split(' to')[0]}</button>`).join('')}</div>
        <div class="journey__progress" aria-hidden="true"><i></i><span class="seed"></span></div>
        <div class="journey__track">
          ${journeyStages(r).map(s => `<article class="stage">
            <div class="stage__media">${s.media}</div>
            <div class="stage__body"><span class="stage__n" aria-hidden="true">${s.n}</span><h3>${s.t}</h3><p>${s.p}</p>
              <span class="tag ${s.role ? 'tag--role' : 'tag--illus'}">${s.role ? 'Merchantora' : 'Illustrative · with partners'}</span>
              ${s.link ? `<a class="link" style="margin-top:18px;width:fit-content" href="${r}${s.link[0]}">${s.link[1]} →</a>` : ''}</div>
          </article>`).join('')}
        </div>
      </div>
    </div>
  </div>
  <div class="wrap journey__outro"><p class="note">Stage photography is representative of the spices and origins Merchantora works with.</p></div>
</section>

<section class="split bg-ivory" id="sourcing" aria-labelledby="sourcing-h">
  <div class="split__media">
    <span data-parallax=".1" style="position:absolute;inset:0">${img(r, 'cardamom-hills', 'Green cardamom pods on a stone ledge above misty Kerala hills', { sizes: '(max-width:900px) 100vw, 50vw' })}</span>
    <div class="pin" style="--px:58%;--py:30%"><span>Kerala<br>India</span></div>
  </div>
  <div class="split__body">
    <span class="eyebrow">Sourcing</span>
    <h2 id="sourcing-h" data-split>Sourced where <em class="accent">quality begins.</em></h2>
    <p class="lead rv" style="margin-top:22px">Strong sourcing starts with strong relationships. Merchantora works closer to origin to understand availability, quality, seasonality and market conditions.</p>
    <div class="origins rv"><span>Kerala, India</span><span>Vietnam</span><span>Indonesia</span><span>Sri Lanka</span></div>
    <p class="note rv">Origins are indicative and confirmed per order.</p>
    <div class="rv" style="margin-top:30px"><a class="btn" href="sourcing.html">Our Sourcing Approach ${arrow}</a></div>
  </div>
</section>

<!-- Scene C: golden spice dust reveal -->
<section class="dust-scene" aria-labelledby="quality-reveal-h" data-dust>
  <div class="dust-scene__sticky">
    <div class="dust-scene__img">${img(r, 'spice-still', 'Dried red chillies, cinnamon quills and black pepper on a dark table', { sizes: '100vw' })}</div>
    <canvas aria-hidden="true"></canvas>
    <div class="wrap dust-scene__copy">
      <span class="eyebrow">Quality</span>
      <h2 id="quality-reveal-h">Quality isn’t checked at the end. <em class="accent">It’s built into the process.</em></h2>
    </div>
  </div>
</section>

<section class="section bg-ivory grain" id="quality" aria-labelledby="quality-h">
  <div class="wrap two">
    <div class="sticky-col">
      <span class="eyebrow">Quality control</span>
      <h2 id="quality-h" data-split>A process built around <em class="accent">the specification.</em></h2>
      <p class="lead rv" style="margin-top:22px">Quality starts before a shipment exists. We align the requirement with origin supply and use checks at multiple stages.</p>
      <div class="chips rv"><span>Specifications</span><span>Sampling</span><span>Moisture</span><span>Purity</span><span>Grade</span><span>Lab testing</span><span>Traceability</span></div>
    </div>
    <div class="qtabs rv">
      ${[['SOURCE', 'Agree specifications and grade with the supplier.'], ['INSPECT', 'Sampling and visual inspection of each lot.'], ['TEST', 'Moisture, purity and laboratory testing against spec.'], ['VERIFY', 'Third-party inspection, documentation and traceability.'], ['SHIP', 'Packing and dispatch coordinated end to end.']].map(([h, p], i) => `<div class="qtab"><button type="button" aria-expanded="${i === 0}" aria-controls="q${i}" id="qb${i}"><span>${String(i + 1).padStart(2, '0')}</span><span>${h}</span><i aria-hidden="true"></i></button><div class="qtab__panel" id="q${i}" role="region" aria-labelledby="qb${i}"><div><p>${p}</p></div></div></div>`).join('')}
      <div style="margin-top:28px"><a class="link" href="quality.html">How quality is managed →</a></div>
    </div>
  </div>
</section>

<section class="section bg-deep on-dark" id="solutions" aria-labelledby="why-h">
  <div class="wrap">
    <div class="head"><div><span class="eyebrow">Why Merchantora</span><h2 id="why-h" data-split>Built for buyers <em class="accent">who can’t compromise.</em></h2></div></div>
    <div class="why">
      ${[['Source first', 'Trusted relationships closer to origin.'], ['Market intelligence', 'Data-driven commodity insights.'], ['Quality control', 'Specification-based inspection and verification.'], ['Reliable execution', 'Coordinated sourcing and shipment processes.'], ['Global reach', 'Connecting origins with international buyers.']].map(([h, p], i) => `<div class="why__row rv" style="--d:${i * 0.06}s"><b>${String(i + 1).padStart(2, '0')}</b><h3>${h}</h3><p>${p}</p></div>`).join('')}
    </div>
  </div>
</section>

<section class="section bg-forest on-dark" id="markets" aria-labelledby="markets-h">
  <div class="wrap markets">
    <div>
      <span class="eyebrow">Global markets</span>
      <h2 id="markets-h" data-split>From origin <em class="accent">to global markets.</em></h2>
      <p class="lead rv" style="margin-top:22px">Connecting spice origins with global markets, through reliable sourcing and efficient supply.</p>
      <ul class="market-list rv"><li><b>India</b><span>Origin relationships and supply coordination closer to producing regions.</span></li><li><b>Middle East</b><span>Trade support for importers, wholesalers, manufacturers and food businesses.</span></li><li><b>Global markets</b><span>Flexible sourcing and shipment coordination built around destination requirements.</span></li></ul>
      <div class="rv" style="margin-top:30px"><a class="btn btn--ghost" href="export.html">Explore Markets &amp; Export ${arrow}</a></div>
    </div>
    ${marketsMap}
  </div>
</section>

<section class="section bg-ivory" id="industries" aria-labelledby="ind-h">
  <div class="wrap">
    <div class="head"><div><span class="eyebrow">Who we work with</span><h2 id="ind-h" data-split>Built around <em class="accent">your business.</em></h2></div></div>
    <div class="bento">
      ${[['Food Manufacturers', 'Consistent specifications for production at scale.'], ['Importers', 'Reliable origin supply and documentation.'], ['Wholesalers & Traders', 'Flexible volumes and clear pricing.'], ['HoReCa', 'Dependable quality for professional kitchens.'], ['Private Label Brands', 'Sourcing through to branded packs.'], ['Ingredient Companies', 'Raw materials with traceable origin.']].map(([h, p], i) => `<div class="tile rv" style="--d:${i * 0.05}s"><b>${String(i + 1).padStart(2, '0')}</b><div><h3>${esc(h)}</h3><p>${p}</p></div></div>`).join('')}
    </div>
  </div>
</section>

<section class="section bg-cream" id="private" aria-labelledby="pl-h">
  <div class="wrap pl">
    <div>
      <span class="eyebrow">Private label</span>
      <h2 id="pl-h" data-split>From ingredient <em class="accent">to brand.</em></h2>
      <p class="lead rv" style="margin:22px 0 30px">Sourcing and private-label spice solutions, from specification to finished pack.</p>
      <a class="btn rv" href="private-label.html">Explore Private Label ${arrow}</a>
    </div>
    <div class="pl__stage rv-img">${packs}</div>
  </div>
</section>

<section class="section bg-ivory" id="sustainability" aria-labelledby="sus-h">
  <div class="wrap two">
    <div><span class="eyebrow">Sustainability</span><h2 id="sus-h" data-split>Better sourcing <em class="accent">for a changing world.</em></h2></div>
    <ul class="ruled rv">${[['Responsible sourcing', 'Suppliers chosen on consistency and conduct'], ['Traceability', 'Records that follow each lot'], ['Supplier relationships', 'Long-term over one-off'], ['Efficient logistics', 'Less handling, less delay'], ['Long-term partnerships', 'Supporting growers who improve practice']].map(([b, s]) => `<li><b>${b}</b><span>${s}</span></li>`).join('')}</ul>
  </div>
</section>

<section class="section bg-ivory" id="insights" aria-labelledby="ins-h" style="padding-top:0">
  <div class="wrap">
    <div class="head"><div><span class="eyebrow">Insights</span><h2 id="ins-h" data-split>Inside <em class="accent">the spice trade.</em></h2></div><div class="rv"><a class="link" href="insights.html">Market intelligence →</a></div></div>
    <div class="icards">${[['Market Intelligence', 'Reading the pepper market', 'Understanding the forces behind pepper market movement.'], ['Origin Stories', 'A harvest season in Kerala', 'A closer look at the origin and seasonality behind supply.'], ['Commodity Insights', 'Cardamom: grade and seasonality', 'How grade and harvest timing influence cardamom sourcing.'], ['Industry Trends', 'From origin to port', 'What happens between origin supply and export shipment.']].map(([k, h, p], i) => `<article class="icard rv" style="--d:${i * 0.08}s"><span class="label">${k}</span><div><h3>${h}</h3><p>${p}</p><span class="soon">Article coming soon</span></div></article>`).join('')}</div>
  </div>
</section>

<section class="section bg-cream" id="about" aria-labelledby="about-h">
  <div class="wrap story">
    <div><span class="eyebrow">Company story</span><h2 id="about-h" data-split>Building a smarter <em class="accent">way to source.</em></h2><p class="lead rv" style="margin-top:22px">Merchantora is a modern evolution of traditional commodity sourcing, based in Kochi, Kerala.</p><div class="rv" style="margin-top:28px"><a class="link" href="about.html">About Merchantora →</a></div></div>
    <div class="tl rv">${[['Better information', 'Price and supply monitoring that informs every decision.'], ['Better sourcing', 'Specification-led supply, closer to origin.'], ['Better relationships', 'Long-term partnerships with growers and buyers.'], ['Better execution', 'Enquiry to shipment, coordinated.']].map(([h, p]) => `<div><h3>${h}</h3><p class="muted">${p}</p></div>`).join('')}</div>
  </div>
</section>

${cta(r, { image: 'cloves', alt: 'Whole cloves in a dark stone bowl' })}`,
});

/* --------------------------------------------------------------- PRODUCTS */
page({
  path: 'products.html', current: 'products.html', light: false,
  title: 'Products | Merchantora',
  description: 'Black pepper, cardamom, cassia, star anise, nutmeg & mace, cloves, dry ginger, red chilli, cumin and coriander, sourced closer to origin and aligned to buyer specification.',
  body: r => `
${phero(r, { eyebrow: 'Products', title: 'Ingredients <em class="accent">with an origin.</em>', text: 'A focused range of premium spices sourced closer to origin, selected around specification, seasonality, consistency and commercial requirements.', image: 'harvest-vine', alt: 'A farmer harvesting fresh black pepper from the vine on a Kerala plantation', crumbs: ['Products'] })}
<section class="section bg-ivory" aria-labelledby="range-h">
  <div class="wrap">
    <div class="head"><div><span class="eyebrow">Product range</span><h2 id="range-h" data-split>Premium spices for <em class="accent">demanding buyers.</em></h2></div><p class="lead rv">Merchantora works with origin supply to provide spices suited to food manufacturing, importing, wholesale, HoReCa and private-label requirements.</p></div>
    ${filterBar(true, true)}
    <p class="results" data-results aria-live="polite"></p>
    <div class="pgrid" data-filter-grid data-sync-url>${products.map((p, i) => pcard(r, p, i)).join('')}</div>
    <div class="empty" data-empty><h3>No spices match that search.</h3><p class="muted" style="margin:10px 0 18px">Try another name, or tell us what you’re looking for. A broader origin-led portfolio can be developed around buyer specifications.</p><button class="btn btn--sm" type="button" data-reset>Clear filters</button></div>
    <p class="note" style="margin-top:26px">Origins shown are indicative and confirmed per order.</p>
  </div>
</section>
<section class="section bg-cream" aria-labelledby="custom-h">
  <div class="wrap">
    <div class="head"><div><span class="eyebrow">Beyond the list</span><h2 id="custom-h" data-split>Other spices &amp; <em class="accent">custom specifications.</em></h2></div></div>
    ${features([['Black Pepper', 'Whole and processed pepper sourced from Kerala and other established origins, with grade and specification aligned to buyer requirements.'], ['Cardamom', 'Green cardamom selected around pod quality, colour, aroma, size and seasonality.'], ['Other Spices', 'A broader origin-led portfolio can be developed around buyer specifications and supply requirements.'], ['Custom Specifications', 'Grade, moisture, cleanliness, packing, documentation and shipment requirements can be aligned before supply.']])}
  </div>
</section>
<section class="section bg-ivory" aria-labelledby="how-h">
  <div class="wrap">
    <div class="head"><div><span class="eyebrow">How we source</span><h2 id="how-h" data-split>Specification first. <em class="accent">Origin close.</em></h2></div><p class="lead rv">Every product conversation starts with what the buyer actually needs. We align the specification, identify suitable origin supply, validate quality and execute the shipment.</p></div>
    ${steps([['Origin selection', 'Identify suitable producing regions and supplier relationships for the requirement.'], ['Specification', 'Agree grade, packing, quality parameters and commercial requirements.'], ['Sampling', 'Review samples and validate against agreed specifications.'], ['Supply execution', 'Coordinate documentation, packing and shipment through the agreed process.']])}
  </div>
</section>
${cta(r, { image: 'ginger-still', alt: 'Dry ginger and whole spices on a stone slab' })}`,
});

/* -------------------------------------------------------- PRODUCT DETAILS */
products.forEach((p, idx) => {
  const prev = products[(idx - 1 + products.length) % products.length];
  const next = products[(idx + 1) % products.length];
  const related = [...products.filter(x => x !== p && x.category === p.category), ...products.filter(x => x !== p && x.category !== p.category)].slice(0, 4);
  const heroImg = p.heroImg || p.img;
  page({
    path: `products/${p.slug}.html`, current: 'products.html', light: true, scenes: p.slug === 'cardamom',
    title: `${p.name} | Merchantora`,
    description: `${p.name} (${p.botanical}) from ${p.origin}. ${p.tagline} Grades to buyer specification; packing on request. Enquire with Merchantora.`,
    jsonld: { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'Home', item: '../index.html' }, { '@type': 'ListItem', position: 2, name: 'Products', item: '../products.html' }, { '@type': 'ListItem', position: 3, name: p.name }] },
    body: r => `
<section class="pd-hero" style="--accent:${p.accent}">
  <div class="pd-hero__bg" aria-hidden="true">${img(r, p.img, '', { sizes: '40vw' })}</div>
  <div class="wrap pd-hero__grid">
    <div>
      <ol class="crumbs"><li><a href="${r}index.html">Home</a></li><li><a href="${r}products.html">Products</a></li><li aria-current="page">${p.name}</li></ol>
      <span class="eyebrow">${catLabel[p.category]} · ${esc(p.origin)}</span>
      <h1 data-split>${p.name}</h1>
      <p class="pd-hero__latin">${p.botanical} — ${p.part.toLowerCase()}</p>
      <p class="pd-hero__tag rv">${p.tagline}</p>
      ${p.summary ? `<p class="lead rv" style="--d:.1s">${p.summary}</p>` : ''}
      <div class="pd-hero__ctas rv" style="--d:.2s">
        <a class="btn" href="${r}contact.html?product=${p.slug}">Request a quote ${arrow}</a>
        <button class="btn btn--ghost toggle-enq" type="button" data-slug="${p.slug}" aria-pressed="false"><span>Add to enquiry list</span></button>
      </div>
    </div>
    <div class="pd-hero__media">
      <div class="media" style="view-transition-name:p-${p.slug}">${img(r, heroImg, `${p.name}${heroImg === p.img ? ', whole spice' : ''}`, { sizes: '(max-width:900px) 90vw, 40vw', eager: true })}</div>
      <div class="pd-hero__stamp" aria-hidden="true"><svg viewBox="0 0 128 128"><defs><path id="c-${p.slug}" d="M64 64 m-50 0 a50 50 0 1 1 100 0 a50 50 0 1 1 -100 0"/></defs><text><textPath href="#c-${p.slug}">Origin · ${esc(p.origin)} · Merchantora ·</textPath></text></svg><b>${String(idx + 1).padStart(2, '0')}</b></div>
    </div>
  </div>
</section>

<section class="section--tight bg-cream" aria-label="Key facts">
  <div class="wrap"><dl class="facts rv">
    <div><dt>Origin</dt><dd>${esc(p.origin)}</dd></div>
    <div><dt>Form</dt><dd>${p.forms || p.part}</dd></div>
    <div><dt>Grade</dt><dd>To buyer specification</dd></div>
    <div><dt>Packing</dt><dd>On request</dd></div>
  </dl></div>
</section>

${p.slug === 'cardamom' ? `<section class="section bg-forest on-dark basket-scene" aria-labelledby="basket-h">
  <div class="wrap basket-scene__grid">
    <div><span class="eyebrow">Selected pod by pod</span><h2 id="basket-h" data-split>Colour, size <em class="accent">and aroma.</em></h2><p class="lead rv" style="margin-top:22px">Pod quality, colour, aroma, size and seasonality guide how cardamom is selected for each requirement.</p><div class="rv" style="margin-top:26px"><button class="btn btn--ghost btn--sm" type="button" data-basket-replay>Pour again ↻</button></div></div>
    <div class="basket" data-basket data-sprites="${sprite(r, 'cardamom')}|${sprite(r, 'basket-back')}|${sprite(r, 'basket-front')}" role="img" aria-label="Animated illustration: green cardamom pods falling into a woven basket"><canvas></canvas></div>
  </div>
</section>` : ''}

<section class="section bg-ivory" aria-labelledby="about-h">
  <div class="wrap two">
    <div class="sticky-col">
      <span class="eyebrow">About the spice</span>
      <h2 id="about-h" style="font-size:clamp(2rem,4vw,3.4rem)">${p.name}</h2>
      <p class="pd-hero__latin">${p.botanical}</p>
      <div class="media rv-img" style="aspect-ratio:4/3;margin-top:28px;max-width:440px">${img(r, p.img, `${p.name} close-up`, { sizes: '(max-width:900px) 100vw, 34vw' })}</div>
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
        <tr><th scope="row">Origin</th><td>${esc(p.origin)} <em>(indicative, confirmed per order)</em></td></tr>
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

<section class="section bg-cream" aria-labelledby="rel-h">
  <div class="wrap">
    <div class="head"><div><span class="eyebrow">Related products</span><h2 id="rel-h" style="font-size:clamp(2rem,4vw,3.4rem)">You may also need</h2></div><div class="rv"><a class="link" href="${r}products.html">All products →</a></div></div>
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
${phero(r, { eyebrow: 'Sourcing', title: 'Sourced where <em class="accent">quality begins.</em>', text: 'Strong sourcing starts with strong relationships. Merchantora works closer to origin to understand availability, quality, seasonality and supplier capability.', image: 'pepper-hand', alt: 'Hands picking ripening pepper berries from the vine', crumbs: ['Sourcing'] })}
<section class="split bg-ivory" aria-labelledby="o-h">
  <div class="split__media"><span data-parallax=".1" style="position:absolute;inset:0">${img(r, 'pepper-plantation', 'A grower harvesting pepper on a hillside plantation in Kerala', { sizes: '(max-width:900px) 100vw, 50vw' })}</span><div class="pin" style="--px:40%;--py:55%"><span>Kerala<br>India</span></div></div>
  <div class="split__body">
    <span class="eyebrow">Origin-first sourcing</span>
    <h2 id="o-h" data-split>Closer to the people and places <em class="accent">behind the product.</em></h2>
    <p class="lead rv" style="margin-top:22px">Sourcing begins by understanding where the product comes from, how it is produced, what is available and which supplier relationships can support the requirement.</p>
    <ul class="ruled rv" style="margin-top:30px">${[['Kerala, India', 'A key origin for premium spices, including black pepper and cardamom.'], ['Supplier relationships', 'Long-term relationships create better visibility into supply and quality.'], ['Seasonality', 'Harvest timing and crop conditions influence availability and commercial decisions.'], ['Traceability', 'Records and lot information support clearer supply visibility.']].map(([b, s]) => `<li><b>${b}</b><span>${s}</span></li>`).join('')}</ul>
  </div>
</section>
<section class="section bg-cream" aria-labelledby="wf-h">
  <div class="wrap">
    <div class="head"><div><span class="eyebrow">Sourcing workflow</span><h2 id="wf-h" data-split>From requirement <em class="accent">to origin supply.</em></h2></div><p class="lead rv">We move from buyer requirement to suitable origin supply through a structured sourcing process.</p></div>
    ${steps([['Understand', 'Capture product, grade, volume, timing and destination requirements.'], ['Identify', 'Find suitable origins and supplier options.'], ['Validate', 'Review samples, specifications and quality information.'], ['Secure', 'Confirm commercial terms and supply.'], ['Execute', 'Coordinate packing, documentation and shipment.']])}
  </div>
</section>
<section class="section bg-forest on-dark" aria-labelledby="rs-h">
  <div class="wrap two">
    <div><span class="eyebrow">Responsible sourcing</span><h2 id="rs-h" data-split>Better sourcing <em class="accent">for a changing world.</em></h2><p class="lead rv" style="margin-top:22px">Responsible sourcing is part of building durable supply relationships and maintaining confidence in the product journey.</p></div>
    ${features([['Consistency', 'Suppliers assessed around quality and supply performance.'], ['Traceability', 'Records that follow each lot through the supply process.'], ['Relationships', 'Long-term supplier relationships built around clear expectations.']], 1)}
  </div>
</section>
${cta(r, { image: 'cardamom-hills', alt: 'Cardamom pods above misty Kerala hills' })}`,
});

page({
  path: 'quality.html', current: 'quality.html',
  title: 'Quality | Merchantora',
  description: 'Quality is managed across sourcing, inspection, testing, verification and shipment so the agreed specification remains visible throughout the order.',
  body: r => `
${phero(r, { eyebrow: 'Quality', title: 'Quality isn’t checked at the end. <em class="accent">It’s built into the process.</em>', text: 'Quality is managed across sourcing, inspection, testing, verification and shipment so the agreed specification remains visible throughout the order.', image: 'pepper-bowl', alt: 'Black pepper samples in a wooden bowl for inspection', crumbs: ['Quality'] })}
<section class="section bg-ivory grain" aria-labelledby="qc-h">
  <div class="wrap qflow">
    <div class="qflow__media rv-img">
      <div class="media">${img(r, 'spice-still', 'Whole spices laid out for inspection', { sizes: '(max-width:900px) 100vw, 42vw' })}</div>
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
<section class="section bg-cream" aria-labelledby="bp-h">
  <div class="wrap">
    <div class="head"><div><span class="eyebrow">Buyer protection</span><h2 id="bp-h" data-split>Documentation that <em class="accent">creates visibility.</em></h2></div><p class="lead rv">The exact checks and documentation depend on product, destination and buyer requirements. The objective is consistent execution against an agreed specification.</p></div>
    ${features([['Specifications', 'Clear product and quality parameters before order confirmation.'], ['Sampling', 'Samples reviewed before supply is released.'], ['Traceability', 'Lot-level information maintained through the supply process.'], ['Documentation', 'Relevant inspection, testing and shipment records coordinated for the order.']])}
  </div>
</section>
${cta(r, { image: 'cumin', alt: 'Cumin seeds in a bowl with a scoop' })}`,
});

/* Scene F: export journey (package along a route) */
const exportScene = (r) => `
<section class="ship-scene" data-ship aria-labelledby="ship-h">
  <div class="ship-scene__sticky">
    <div class="wrap ship-scene__head">
      <span class="eyebrow">Follow a shipment</span>
      <h2 id="ship-h">From packed lot <em class="accent">to your door.</em></h2>
    </div>
    <div class="ship-scene__stage">
      <div class="ship-scene__photo" aria-hidden="true">${img(r, 'port', '', { sizes: '60vw', attrs: 'style="object-position:50% 62%"' })}</div>
      <svg class="ship-scene__map" viewBox="0 0 1200 520" aria-hidden="true">
        <defs><linearGradient id="sea" x1="0" x2="1"><stop offset="0" stop-color="#173f31"/><stop offset="1" stop-color="#0f2f24"/></linearGradient></defs>
        <path d="M640 0 H1200 V520 H560 C 600 420, 590 300, 620 220 C 640 160, 610 60, 640 0 Z" fill="url(#sea)" opacity=".75"/>
        <g fill="none" stroke="rgba(245,239,227,.08)">${Array.from({ length: 8 }, (_, i) => `<path d="M${700 + i * 60} 0 C ${680 + i * 60} 200, ${720 + i * 60} 340, ${700 + i * 60} 520"/>`).join('')}</g>
        <path id="ship-route" d="M90 400 C 200 400, 230 300, 330 300 S 470 330, 560 260 S 700 120, 860 150 S 1040 250, 1120 170" fill="none" stroke="rgba(245,239,227,.22)" stroke-width="2" stroke-dasharray="4 10"/>
        <path class="ship-scene__trail" d="M90 400 C 200 400, 230 300, 330 300 S 470 330, 560 260 S 700 120, 860 150 S 1040 250, 1120 170" fill="none" stroke="#e3a72f" stroke-width="3" stroke-linecap="round"/>
        ${[[90, 400, 'Warehouse'], [330, 300, 'Inland'], [560, 260, 'Port'], [860, 150, 'Ocean'], [1120, 170, 'Delivery']].map(([x, y, t], i) => `<g class="ship-stop" data-stop="${i}" transform="translate(${x} ${y})"><circle r="26" fill="#0b231b" stroke="rgba(245,239,227,.35)" stroke-width="1.5"/><circle class="ship-stop__ring" r="26" fill="none" stroke="#e3a72f" stroke-width="2"/><g class="ship-stop__icon" fill="none" stroke="#f5efe3" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${[
          '<path d="M-12 10 V-4 L0 -12 L12 -4 V10 Z M-5 10 V2 H5 V10"/>',
          '<path d="M-14 6 V-6 H4 V6 M4 -2 H10 L14 2 V6 H-14"/><circle cx="-8" cy="8" r="3"/><circle cx="8" cy="8" r="3"/>',
          '<path d="M-12 10 H12 M-8 10 V-10 M-8 -10 H8 M4 -10 V-2 M0 -2 H8 V4 H0 Z"/>',
          '<path d="M-14 2 H14 L10 10 H-10 Z M-8 2 V-6 H2 V2 M2 -2 H8 V2"/>',
          '<path d="M-10 -2 L0 -10 L10 -2 V10 H-10 Z M-4 10 V2 H4 V10"/>'][i]}</g><text y="50" text-anchor="middle" fill="#f5efe3" font-family="Hanken Grotesk" font-size="15">${t}</text></g>`).join('')}
        <g class="ship-scene__pkg"><g class="ship-scene__pkg-inner">
          <rect x="-22" y="-18" width="44" height="34" rx="3" fill="#c98f55"/><rect x="-22" y="-18" width="44" height="9" rx="2" fill="#dba872"/>
          <rect x="-4" y="-18" width="8" height="34" fill="#0f2f24" opacity=".85"/><text x="0" y="12" text-anchor="middle" font-family="Fraunces" font-size="8" fill="#0f2f24">M</text>
        </g></g>
      </svg>
    </div>
    <div class="wrap ship-scene__captions">
      ${[['Storage & preparation', 'Packed, labelled lots are held and prepared for dispatch.', false], ['Inland transport', 'The consignment moves from origin to the port of export.', false], ['Port & documentation', 'Export and shipping documentation coordinated for the order.', true], ['Ocean freight', 'Shipment coordinated with documentation through to arrival.', true], ['Delivery', 'Coordinate shipment and documentation through delivery.', true]].map(([h, p, role], i) => `<div class="ship-cap" data-cap="${i}"><b>${String(i + 1).padStart(2, '0')}</b><h3>${h}</h3><p>${p}</p><span class="tag ${role ? 'tag--role' : 'tag--illus'}">${role ? 'Merchantora coordinates' : 'Illustrative · with partners'}</span></div>`).join('')}
    </div>
  </div>
</section>`;

page({
  path: 'export.html', current: 'export.html', scenes: true,
  title: 'Markets & Export | Merchantora',
  description: 'Connecting spice origins with international buyers through reliable sourcing, documentation and efficient supply execution.',
  body: r => `
${phero(r, { eyebrow: 'Export', title: 'From origin <em class="accent">to global markets.</em>', text: 'Connecting spice origins with international buyers through reliable sourcing, documentation and efficient supply execution.', image: 'port', alt: 'Container ship loading at a port at sunset', crumbs: ['Markets &amp; Export'] })}
<section class="section bg-forest on-dark" aria-labelledby="gt-h">
  <div class="wrap markets">
    <div>
      <span class="eyebrow">Global trade</span>
      <h2 id="gt-h" data-split>Built for <em class="accent">international buyers.</em></h2>
      <p class="lead rv" style="margin-top:22px">Merchantora connects origin supply with buyers across markets while keeping sourcing, quality and execution aligned.</p>
      <ul class="market-list rv"><li><b>India</b><span>Origin relationships and supply coordination closer to producing regions.</span></li><li><b>Middle East</b><span>Trade support for importers, wholesalers, manufacturers and food businesses.</span></li><li><b>Global Markets</b><span>Flexible sourcing and shipment coordination built around destination requirements.</span></li></ul>
    </div>
    ${marketsMap}
  </div>
</section>
${exportScene(r)}
<section class="section bg-ivory" aria-labelledby="ep-h">
  <div class="wrap">
    <div class="head"><div><span class="eyebrow">Export process</span><h2 id="ep-h" data-split>A clearer route from <em class="accent">order to shipment.</em></h2></div><p class="lead rv">International supply requires more than finding a product. Specifications, documentation, quality checks, packing and shipment coordination need to work together.</p></div>
    ${steps([['Requirement', 'Understand product, grade, volume, destination and commercial terms.'], ['Source &amp; sample', 'Identify origin supply and validate samples.'], ['Confirm', 'Agree specification, packing, pricing and documentation.'], ['Inspect &amp; release', 'Complete agreed quality checks before dispatch.'], ['Ship', 'Coordinate shipment and documentation through delivery.']])}
  </div>
</section>
<section class="section bg-cream" aria-labelledby="ts-h">
  <div class="wrap">
    <div class="head"><div><span class="eyebrow">Trade support</span><h2 id="ts-h" data-split>Documentation <em class="accent">and execution.</em></h2></div><p class="lead rv">We coordinate the practical requirements around an export order so buyers have clearer visibility from specification through shipment.</p></div>
    ${features([['Commercial documents', 'Quotation, purchase documentation and agreed trade terms.'], ['Quality documents', 'Product specifications, inspection and testing records as applicable.'], ['Shipment documentation', 'Export and shipping documentation coordinated for the order.']], 3)}
  </div>
</section>
${cta(r, { image: 'pepper-plantation', alt: 'Pepper plantation on Kerala hills' })}`,
});

/* Scene E: pour → sort → pack → seal */
const packScene = (r) => `
<section class="pack-scene" data-pack aria-labelledby="pack-h" data-sprite="${sprite(r, 'peppercorn')}">
  <div class="pack-scene__sticky">
    <div class="wrap pack-scene__grid">
      <div class="pack-scene__copy">
        <span class="eyebrow">From specification to finished pack</span>
        <h2 id="pack-h">Poured, sorted, <em class="accent">packed and sealed.</em></h2>
        <ol class="pack-steps">
          ${[['Pour', 'Approved product is released for packing against the agreed specification.'], ['Sort', 'Cleanliness and grade are checked so only conforming product moves on.'], ['Pack', 'Product is filled into the agreed format: bulk or retail-ready packs.'], ['Seal', 'Packs are sealed, labelled and prepared for dispatch.']].map(([h, p], i) => `<li data-pstep="${i}"><b>${String(i + 1).padStart(2, '0')}</b><div><h3>${h}</h3><p>${p}</p></div></li>`).join('')}
        </ol>
        <p class="note" style="margin-top:18px">Illustrative sequence. Packing is coordinated with packing partners.</p>
      </div>
      <div class="pack-scene__stage" aria-hidden="true">
        <canvas></canvas>
        <svg class="pk-scoop" viewBox="0 0 220 120"><defs><linearGradient id="sc" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d9dcd6"/><stop offset="1" stop-color="#8d928a"/></linearGradient></defs><path d="M10 20 H150 Q170 20 170 40 V70 Q170 100 140 100 H40 Q10 100 10 70 Z" fill="url(#sc)" stroke="#5d625a" stroke-width="2"/><path d="M14 26 H150" stroke="#fff" stroke-opacity=".6" stroke-width="3"/><rect x="168" y="44" width="50" height="16" rx="8" fill="#6b4a2b"/></svg>
        <svg class="pk-sieve" viewBox="0 0 420 80"><defs><pattern id="mesh" width="8" height="8" patternUnits="userSpaceOnUse"><path d="M0 0 L8 8 M8 0 L0 8" stroke="#8a6a3e" stroke-width="1"/></pattern></defs><path d="M10 20 L410 34 L400 60 L20 46 Z" fill="url(#mesh)" stroke="#6b4a2b" stroke-width="5" stroke-linejoin="round"/><path d="M10 20 L410 34" stroke="#b5874f" stroke-width="7" stroke-linecap="round"/></svg>
        <svg class="pk-funnel" viewBox="0 0 160 140"><defs><linearGradient id="fn" x1="0" x2="1"><stop offset="0" stop-color="#7c8079"/><stop offset=".5" stop-color="#d5d8d1"/><stop offset="1" stop-color="#7c8079"/></linearGradient></defs><path d="M6 6 H154 L96 84 V134 H64 V84 Z" fill="url(#fn)" stroke="#4d514b" stroke-width="2"/></svg>
        <div class="pk-pouch">
          <svg viewBox="0 0 220 300"><defs>
            <linearGradient id="kraft" x1="0" x2="1"><stop offset="0" stop-color="#a97a46"/><stop offset=".3" stop-color="#d0a06a"/><stop offset=".7" stop-color="#c3925c"/><stop offset="1" stop-color="#946634"/></linearGradient>
            <clipPath id="pouchClip"><path d="M24 40 H196 L206 282 Q110 296 14 282 Z"/></clipPath></defs>
            <path d="M24 40 H196 L206 282 Q110 296 14 282 Z" fill="url(#kraft)"/>
            <g clip-path="url(#pouchClip)"><rect class="pk-fill" x="0" y="300" width="220" height="300" fill="#2a1a10" opacity=".28"/></g>
            <g class="pk-label"><rect x="46" y="112" width="128" height="118" rx="6" fill="#f6efe1"/><rect x="46" y="112" width="128" height="16" rx="4" fill="#0f2f24"/><text x="110" y="166" text-anchor="middle" font-family="Fraunces" font-size="17" fill="#0f2f24">BLACK</text><text x="110" y="188" text-anchor="middle" font-family="Fraunces" font-size="17" fill="#0f2f24">PEPPER</text><text x="110" y="214" text-anchor="middle" font-family="Hanken Grotesk" font-size="7" letter-spacing="2" fill="#0f2f24">PREMIUM GRADE</text></g>
            <g class="pk-top"><path d="M24 40 L30 4 H190 L196 40 Z" fill="#b88552"/><rect class="pk-seal" x="28" y="10" width="164" height="10" fill="#0f2f24" opacity="0"/></g>
          </svg>
          <div class="pk-bars"><i></i><i></i></div>
          <span class="pk-stamp">Sealed</span>
        </div>
      </div>
    </div>
  </div>
</section>`;

page({
  path: 'private-label.html', current: 'private-label.html', scenes: true,
  title: 'Private Label | Merchantora',
  description: 'Sourcing and private-label spice solutions from specification to finished pack, designed around your brand and market requirements.',
  body: r => `
${phero(r, { eyebrow: 'Private Label', title: 'From ingredient <em class="accent">to brand.</em>', text: 'Sourcing and private-label spice solutions from specification to finished pack, designed around your brand and market requirements.', image: 'spice-still', alt: 'Whole spices on a dark wooden table', crumbs: ['Private Label'] })}
<section class="section bg-ivory" aria-labelledby="pp-h">
  <div class="wrap">
    <div class="head"><div><span class="eyebrow">Private label</span><h2 id="pp-h" data-split>A supply partner <em class="accent">behind the brand.</em></h2></div><p class="lead rv">We support brands that need more than bulk ingredients: from product selection and specification through packaging and finished-pack execution.</p></div>
    ${features([['Product sourcing', 'Identify the right spice and origin for the product concept.'], ['Specification', 'Define grade, quality, pack size and product requirements.'], ['Packaging', 'Coordinate packaging formats and presentation around the brand.'], ['Finished pack', 'Move from approved specification to production and shipment.']])}
  </div>
</section>
${packScene(r)}
<section class="section bg-cream" aria-labelledby="fs-h">
  <div class="wrap">
    <div class="head"><div><span class="eyebrow">Five-step process</span><h2 id="fs-h" data-split>From brief <em class="accent">to finished product.</em></h2></div></div>
    ${steps([['Brief', 'Understand your brand, product, target market and requirements.'], ['Source', 'Select the product and origin that fit the brief.'], ['Develop', 'Align specification, sample and packaging direction.'], ['Approve', 'Confirm final product, artwork, packaging and commercial details.'], ['Deliver', 'Coordinate production, quality control and shipment.']])}
  </div>
</section>
${cta(r, { image: 'star-anise', alt: 'Star anise close-up', title: 'Let’s build <em class="accent">your range.</em>' })}`,
});

const chartSeries = [[160, 140, 130, 100, 110, 80, 95, 70, 85, 60, 70, 55], [170, 150, 160, 120, 130, 140, 100, 110, 80, 90, 70, 80], [130, 135, 120, 125, 105, 110, 100, 105, 90, 95, 85, 90]];
page({
  path: 'insights.html', current: 'insights.html',
  title: 'Insights | Merchantora',
  description: 'Market movement, supply trends, origin signals and demand trends brought together so buyers can source with greater visibility.',
  body: r => `
${phero(r, { eyebrow: 'Market Intelligence', title: 'Trade with <em class="accent">better intelligence.</em>', text: 'Market movement, supply trends, origin signals and demand trends brought together so buyers can source with greater visibility.', image: 'red-chilli', alt: 'Dried red chillies in a jute sack', crumbs: ['Insights'] })}
<section class="section bg-ivory" aria-labelledby="mi-h">
  <div class="wrap">
    <div class="head"><div><span class="eyebrow">Market intelligence</span><h2 id="mi-h" data-split>Information that supports <em class="accent">better sourcing decisions.</em></h2></div><p class="lead rv">Commodity markets move with harvests, weather, supply, logistics, demand and origin conditions. Merchantora turns these signals into practical sourcing context.</p></div>
    <div class="dash rv">
      <div class="pane">
        <h3>Market movement</h3><p class="note">Conceptual illustration. Live data to be connected.</p>
        <div class="tabs" role="group" aria-label="Commodity">${['Black pepper', 'Cardamom', 'Cumin'].map((t, i) => `<button class="chip" type="button" data-series="${i}" aria-pressed="${i === 0}">${t}</button>`).join('')}</div>
        <svg class="chart" data-chart='${JSON.stringify(chartSeries)}' viewBox="0 0 600 220" width="100%" role="img" aria-label="Illustrative trend line, not real market data"><g stroke="rgba(31,29,25,.08)"><path d="M0 40H600M0 110H600M0 180H600"/></g><path class="ln" stroke="#173f31" stroke-width="2.6" d=""/></svg>
      </div>
      <div class="pane" data-bars><h3>Signals</h3><p class="note">Illustrative indicators.</p><div class="bars">${[['Supply trends', 'Stable', 68], ['Origin signals', 'Watching', 52], ['Demand trends', 'Rising', 80], ['Market movement', 'Active', 60]].map(([a, b, w]) => `<div><span>${a}<em>${b}</em></span><i><b data-w="${w}"></b></i></div>`).join('')}</div></div>
    </div>
    <div style="margin-top:56px">${features([['Market movement', 'Follow price and supply changes affecting key commodities.'], ['Signals', 'Track origin, crop and supply indicators that may affect availability.'], ['Seasonality', 'Understand harvest cycles and when supply conditions typically change.'], ['Demand', 'Monitor demand patterns that can influence procurement conditions.']])}</div>
  </div>
</section>
<section class="section bg-cream" aria-labelledby="st-h">
  <div class="wrap">
    <div class="head"><div><span class="eyebrow">Inside the spice trade</span><h2 id="st-h" data-split>Origin-led stories and <em class="accent">commodity context.</em></h2></div><p class="lead rv">Explore practical perspectives around the products and markets behind the supply chain.</p></div>
    <div class="icards">${[['Market Intelligence', 'Reading the pepper market', 'Understanding the forces behind pepper market movement.'], ['Origin Stories', 'A harvest season in Kerala', 'A closer look at the origin and seasonality behind supply.'], ['Commodity Insights', 'Cardamom: grade and seasonality', 'How grade and harvest timing influence cardamom sourcing.'], ['Industry Trends', 'From origin to port', 'What happens between origin supply and export shipment.']].map(([k, h, p], i) => `<article class="icard rv" style="--d:${i * 0.08}s"><span class="label">${k}</span><div><h3>${h}</h3><p>${p}</p><span class="soon">Article coming soon</span></div></article>`).join('')}</div>
  </div>
</section>
${cta(r, { image: 'pepper-hand', alt: 'Hands picking pepper berries' })}`,
});

page({
  path: 'about.html', current: 'about.html',
  title: 'About | Merchantora',
  description: 'Merchantora is a modern evolution of traditional commodity sourcing, bringing together origin relationships, market intelligence, quality control and reliable execution.',
  body: r => `
${phero(r, { eyebrow: 'Company Story', title: 'Building a smarter <em class="accent">way to source.</em>', text: 'Merchantora is a modern evolution of traditional commodity sourcing, bringing together origin relationships, market intelligence, quality control and reliable execution.', image: 'ginger-still', alt: 'Dry ginger and whole spices on a stone slab', crumbs: ['About'] })}
<section class="section bg-ivory grain" aria-labelledby="who-h">
  <div class="wrap">
    <div class="head"><div><span class="eyebrow">Who we are</span><h2 id="who-h" data-split>Closer to origin. <em class="accent">Closer to what matters.</em></h2></div><p class="lead rv">We sit between spice origins and the food businesses that rely on them, working across growers, processors, exporters and buyers. Based in Kochi, Kerala.</p></div>
    ${features([['Origin relationships', 'Long-term relationships help us understand availability, seasonality and supply realities.'], ['Commercial thinking', 'Sourcing is connected to specifications, pricing, timing and market requirements.'], ['Technology &amp; information', 'Better information helps buyers make clearer procurement decisions.'], ['Reliable execution', 'The goal is a dependable process from sourcing through shipment.']])}
  </div>
</section>
<section class="section bg-forest on-dark" aria-labelledby="ap-h">
  <div class="wrap story">
    <div><span class="eyebrow">Our approach</span><h2 id="ap-h" data-split>Four principles guide <em class="accent">the way we work.</em></h2><p class="lead rv" style="margin-top:22px">Merchantora is built around a simple idea: better sourcing comes from being closer to the source and more disciplined about what happens between origin and buyer.</p></div>
    <div class="tl rv">${[['Better information', 'Understand the market before making a sourcing decision.'], ['Better sourcing', 'Work closer to origin and specification.'], ['Better relationships', 'Build supplier and buyer relationships for the long term.'], ['Better execution', 'Turn an agreed requirement into reliable supply.']].map(([h, p]) => `<div><h3>${h}</h3><p class="muted">${p}</p></div>`).join('')}</div>
  </div>
</section>
${cta(r, { image: 'pepper-plantation', alt: 'Pepper plantation on Kerala hills' })}`,
});

page({
  path: 'contact.html', current: 'contact.html', light: true,
  title: 'Contact | Merchantora',
  description: 'Tell us what you’re looking for. From a single shipment to long-term supply partnerships, let’s build a sourcing solution around your requirements.',
  body: r => `
<section class="section bg-ivory grain" style="padding-top:clamp(130px,14vw,190px)" aria-labelledby="c-h">
  <div class="wrap two">
    <div class="sticky-col">
      <ol class="crumbs" style="color:var(--ink-3)"><li><a href="${r}index.html">Home</a></li><li>Contact</li></ol>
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
        <div class="form__actions"><button class="btn" type="submit">Send by email ${arrow}</button><button class="btn btn--ghost" type="button" data-send-whatsapp>Send via WhatsApp</button></div>
        <p class="field--full note">Sending opens your email app or WhatsApp with the enquiry pre-filled. Nothing is stored on this website.</p>
        <div class="form__status" role="status"></div>
      </form>
    </div>
  </div>
</section>
<section class="section bg-cream" aria-labelledby="inc-h">
  <div class="wrap">
    <div class="head"><div><span class="eyebrow">Start a conversation</span><h2 id="inc-h" data-split>Tell us about <em class="accent">the requirement.</em></h2></div></div>
    ${features([['Product', 'What spice or ingredient are you looking for?'], ['Specification', 'Grade, quality parameters, packing and any certifications.'], ['Quantity &amp; timing', 'Expected volume and required delivery window.'], ['Destination', 'Country, port or market for the shipment.']])}
  </div>
</section>
<section class="section bg-ivory" aria-labelledby="nx-h">
  <div class="wrap">
    <div class="head"><div><span class="eyebrow">What happens next</span><h2 id="nx-h" data-split>A practical <em class="accent">conversation first.</em></h2></div><p class="lead rv">We review the requirement, identify the relevant sourcing route and come back with the information needed to move forward.</p></div>
    ${steps([['Review', 'Understand your requirement and commercial context.'], ['Source', 'Check suitable origin and supplier options.'], ['Respond', 'Share availability, specifications and next steps.'], ['Execute', 'Move forward with sampling, confirmation and supply.']])}
  </div>
</section>`,
});

/* 404 */
page({
  path: '404.html', title: 'Page not found | Merchantora', description: 'This page could not be found.',
  body: r => `<section class="nf"><div><span class="eyebrow">404</span><h1>Lost at sea.</h1><p class="lead" style="margin:20px auto 32px;color:var(--on-dark-2)">The page you’re looking for doesn’t exist or has moved.</p><div class="cta__row"><a class="btn btn--gold" href="${r}index.html">Back to home ${arrow}</a><a class="btn btn--ghost" href="${r}products.html">Browse products</a></div></div></section>`,
});

console.log(`Built ${written.length} pages.`);

/* ------------------------------------------------- deployable output: dist/ */
rmSync(DIST, { recursive: true, force: true }); // only ever the generated dist/ folder
for (const path of written) {
  mkdirSync(dirname(join(DIST, path)), { recursive: true });
  cpSync(join(OUT, path), join(DIST, path));
}
const ASSETS = ['assets/css', 'assets/js', 'assets/img', 'assets/video'];
for (const dir of ASSETS) {
  if (!existsSync(join(OUT, dir))) throw new Error(`Missing ${dir}: deploy would be incomplete`);
  cpSync(join(OUT, dir), join(DIST, dir), { recursive: true });
}
console.log(`Wrote deployable site to dist/ (${written.length} pages + ${ASSETS.join(', ')}).`);
