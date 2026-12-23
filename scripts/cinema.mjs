// Homepage scenes: hero, geographical journey, spice collection.
import { sizes, map, stops, ringPiece, labelSpices, heroNames } from './cinema-data.mjs';
import { readFileSync } from 'node:fs';
const heroEls = JSON.parse(readFileSync(new URL('./hero-elements.json', import.meta.url))); // where every cut-out spice sits (scripts/hero-scroll-images.mjs)

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const pieceImg = (n, cls = '', attrs = '') => { const [w, h] = sizes.pieces[n]; return `<img class="${cls}" src="assets/spices/${n}.webp" width="${w}" height="${h}" alt="" loading="lazy" decoding="async"${attrs}>`; };
const productImg = (slug, alt, sz, cls = '') => { const p = sizes.products[slug]; return `<img class="${cls}" src="assets/spices/product-${slug}-640.webp" srcset="${p.widths.map(w => `assets/spices/product-${slug}-${w}.webp ${w}w`).join(', ')}" sizes="${sz}" width="${p.w}" height="${p.h}" alt="${esc(alt)}" loading="lazy" decoding="async">`; };

// Photo heroes: one camera moving slowly over a still life (assets/js/hero.js). Shared by Home and Private Label;
// each page brings its own photograph, composition and words. The picture is the no-script, no-WebGL and data-saver version.
const TALL = '(max-width: 900px) and (max-aspect-ratio: 4/5)';
const heroAssets = (plate, r = '') => `<link rel="preload" as="image" type="image/webp" href="${r}assets/hero/${plate.file}-${plate.widths[0]}.webp" media="${TALL}" fetchpriority="low">
<link rel="preload" as="image" type="image/webp" href="${r}assets/hero/${plate.file}-${plate.widths[1]}.webp" media="(min-width: 901px), (min-aspect-ratio: 4/5)" fetchpriority="low">
<script src="${r}assets/js/hero.js" defer></script>`;
export const heroPreload = `<link rel="preload" as="font" type="font/woff2" href="assets/fonts/marcellus-400.woff2" crossorigin>
<link rel="preload" as="image" type="image/webp" href="assets/hero/sh-arrangement-960.webp" media="(max-width: 900px) and (max-aspect-ratio: 4/5)" fetchpriority="high">
<link rel="preload" as="image" type="image/webp" href="assets/hero/sh-arrangement-1672.webp" media="(min-width: 901px), (min-aspect-ratio: 4/5)" fetchpriority="high">
<script src="assets/js/spice-hero.js" defer></script>
<script src="assets/js/vendor/gsap.min.js" defer></script>
<script src="assets/js/vendor/ScrollTrigger.min.js" defer></script>
<script src="assets/js/home.js" defer></script>
`;
export const labelPreload = `<link rel="preload" as="font" type="font/woff2" href="assets/fonts/marcellus-400.woff2" crossorigin>
${heroAssets(labelSpices[0])}
`;
const photoHero = ({ cls = '', id, plates, still, base = 'assets/hero/', top = '', eyebrow, title, text, ctas, foot, chip = true, scene = {} }) => `
<section class="chero ${cls} on-dark" aria-labelledby="${id}" data-spices='${JSON.stringify({ base, still: { media: TALL, tall: still + '-tall-780.webp', wide: still + '-wide-1920.webp' }, spices: plates.map(s => ({ ...s, href: s.href || `products/${s.slug}.html` })), floats: { wide: [], tall: [] }, ...scene })}'>
  <div class="chero__scene" aria-hidden="true">
    <noscript><picture><source media="${TALL}" srcset="${base}${still}-tall-780.webp" width="780" height="1560"><img class="chero__still" src="${base}${still}-wide-1920.webp" width="1920" height="1080" alt=""></picture></noscript>
    <canvas class="chero__canvas"></canvas>
    <div class="chero__shade"></div>
  </div>
  <div class="wrap chero__inner">
    ${top}<p class="chero__eyebrow">${eyebrow}</p>
    <h1 id="${id}">${title}</h1>
    <p class="chero__text">${text}</p>
    <div class="chero__ctas">${ctas}</div>
  </div>
  <div class="wrap chero__foot">
    ${chip ? `<a class="chero__now" href="${plates[0].href}"><span class="chero__label">In the picture</span><b>${plates[0].name}</b> <i>${plates[0].latin}</i></a>` : ''}
    ${foot || ''}
    <button class="motion-btn" type="button" aria-pressed="false" aria-label="Pause motion" data-motion-toggle hidden><i aria-hidden="true"></i><span>Pause</span></button>
  </div>
</section>`;
// HOME HERO: whole spices that crack, break apart and become powder as the page scrolls (assets/js/spice-hero.js).
// Every spice is cut out of the photograph (scripts/hero-scroll-images.mjs) and broken on one canvas.
// Without script, or with reduced motion, it is a still: the whole-spice arrangement and the words.
export const hero = ({ arrow }) => `
<section class="shero on-dark" id="top" aria-labelledby="hero-h" data-spice-hero data-els='${JSON.stringify(heroEls)}'>
  <div class="shero__stick">
    <div class="shero__stage" aria-hidden="true">
      <div class="sh-arr"><img src="assets/hero/sh-arrangement-960.webp" srcset="assets/hero/sh-arrangement-960.webp 960w, assets/hero/sh-arrangement-1672.webp 1672w" sizes="(max-width: 900px) 190vw, 100vw" alt="" fetchpriority="high"></div>
      <canvas class="sh-scene"></canvas>
      <div class="shero__shade"></div>
    </div>
    <div class="wrap shero__inner">
      <p class="shero__eyebrow">Spice sourcing &amp; export · Kochi, Kerala</p>
      <h1 id="hero-h"><span>Where the</span> <span>World of Spices</span> <em>Begins.</em></h1>
      <p class="shero__text">Cardamom, pepper, cloves, star anise, nutmeg and more: exceptional whole spices, and the places they come from.</p>
      <div class="shero__ctas"><a class="btn btn--gold" href="#products">Explore Our Spices ${arrow}</a><a class="btn btn--ghost" href="#journey">Discover Their Origins</a></div>
    </div>
    <div class="wrap shero__foot">
      <ul class="shero__names" aria-label="Explore the spices">${heroNames.map(([slug, name]) => `<li><a href="products/${slug}.html">${name}</a></li>`).join('')}</ul>
      <span class="shero__cue" aria-hidden="true">Scroll</span>
    </div>
  </div>
</section>`;
export const labelHeroPhoto = ({ r, arrow }) => photoHero({
  cls: 'chero--label', id: 'pl-h', plates: labelSpices, still: 'pl-still', base: r + 'assets/hero/',
  top: `<ol class="crumbs"><li><a href="${r}index.html">Home</a></li><li>Private Label</li></ol>`,
  eyebrow: 'Private Label',
  title: 'From ingredient <em>to brand.</em>',
  text: 'Sourcing and private-label spice solutions from specification to finished pack, designed around your brand and market requirements.',
  ctas: `<a class="btn btn--gold" href="${r}contact.html">Start a private label enquiry ${arrow}</a><a class="btn btn--ghost" href="#pack">See how it’s packed</a>`,
  foot: `<ul class="chero__names chero__steps" aria-label="What we cover">${['Spice selection', 'Specification', 'Packaging', 'Finished pack'].map(t => `<li>${t}</li>`).join('')}</ul>`,
});

const landscape = (s) => `<img class="jr-scene__img" src="assets/scenes/${s.scene.file}-${s.scene.widths[0]}.webp" srcset="${s.scene.widths.map(w => `assets/scenes/${s.scene.file}-${w}.webp ${w}w`).join(', ')}" sizes="100vw" width="${s.scene.w}" height="${s.scene.h}" alt="${esc(s.scene.alt)}" style="object-position:${s.scene.focus}" loading="lazy" decoding="async">`;

export const journey = () => {
  const pt = id => map.stops[id];
  const legs = stops.slice(1).map((s, i) => {
    const [ax, ay] = pt(stops[i].id), [bx, by] = pt(s.id), lift = Math.max(12, Math.hypot(bx - ax, by - ay) * .28);
    return `<path class="jr-leg" pathLength="1" d="M${ax} ${ay}Q${((ax + bx) / 2).toFixed(1)} ${(Math.min(ay, by) - lift).toFixed(1)} ${bx} ${by}"/>`;
  }).join('');
  return `
<section class="journey on-dark" id="journey" aria-labelledby="journey-h">
  <div class="wrap journey__head">
    <div><span class="eyebrow">Sourcing &amp; origin</span><h2 id="journey-h">Every Spice Has an <em class="accent">Origin.</em></h2></div>
    <div><p>Four landscapes and the spices that belong to them. This is the natural story of each spice, not a list of Merchantora’s sourcing locations.</p><a class="link" href="sourcing.html">How we source <span class="arr" aria-hidden="true">→</span></a></div>
  </div>
  <div class="jr-stage" data-journey>
    <div class="jr-map" aria-hidden="true"><svg viewBox="0 0 ${map.w} ${map.h}" data-map='${JSON.stringify(stops.map(s => [...pt(s.id), s.map.zoom]))}'>
      <defs><path id="jr-land" d="${map.d}"/></defs>
      <use href="#jr-land" class="jr-land"/>${legs}
      ${stops.map(s => `<g class="jr-node"><circle cx="${pt(s.id)[0]}" cy="${pt(s.id)[1]}" r="7"/><circle cx="${pt(s.id)[0]}" cy="${pt(s.id)[1]}" r="2.4"/></g>`).join('')}
    </svg></div>
    ${stops.map((s, i) => `<article class="jr-stop" data-stop="${s.id}" aria-labelledby="jr-${s.id}">
      <div class="jr-scene">${landscape(s)}</div>
      <div class="jr-veil" aria-hidden="true"></div>
      <div class="jr-spice"><div class="jr-float">${productImg(s.product, s.spice, '(max-width: 900px) 88vw, 48vw')}</div>${s.bits.map((b, k) => `<span class="jr-bit jr-bit--${k + 1}">${pieceImg(b)}</span>`).join('')}</div>
      <div class="jr-copy">
        <p class="jr-region">${esc(s.region)}</p>
        <h3 id="jr-${s.id}">${s.place}</h3>
        <p class="jr-name">${esc(s.spice)}</p>
        <p class="jr-text">${s.text}</p>
        <a class="link" href="products/${s.slug}.html">About ${s.slug === 'nutmeg-mace' ? 'nutmeg and mace' : s.slug.replace('-', ' ')} <span class="arr" aria-hidden="true">→</span></a>
      </div>
      <div class="jr-notes"><p class="jr-rep">Representative image</p></div>
    </article>`).join('')}
    <img class="jr-dust" src="assets/dust/dust-fall-900.webp" srcset="assets/dust/dust-fall-900.webp 900w, assets/dust/dust-fall-1800.webp 1800w" sizes="100vw" width="1800" height="949" alt="" aria-hidden="true" loading="lazy" decoding="async">
    <ol class="jr-progress" aria-hidden="true">${stops.map(s => `<li><span>${s.place}</span></li>`).join('')}</ol>
    <a class="jr-skip" href="#products">Skip journey</a>
  </div>
</section>`;
};

// The collection, restored from c894ace (21 December 2026) at Merchantora's request: a dark stage with one large spice,
// the ring of ten pieces to choose from and a 1 of 10 carousel. The full-range grid below it was removed from the
// homepage at Merchantora's request (23 December 2026); the whole range, with its filters, is on products.html.
export const collection = ({ products, r, arrow }) => `
<section class="collection" id="products" aria-labelledby="products-h">
  <div class="col-stage on-dark" data-collection tabindex="-1">
    <div class="wrap col-head"><h2 id="products-h">Spices with an origin. <em class="accent">Quality with a purpose.</em></h2></div>
    <div class="col-ring" aria-hidden="true"><svg viewBox="-500 -500 1000 1000" preserveAspectRatio="none"><ellipse rx="496" ry="496"/></svg></div>
    <div class="col-products" aria-hidden="true">${products.map((p, i) => `<div class="col-product${i ? '' : ' is-on'}">${productImg(p.slug, '', '(max-width: 900px) 86vw, 50vw')}</div>`).join('')}</div>
    <div class="col-nodes" role="group" aria-label="Choose a spice">${products.map((p, i) => `<button type="button" class="col-node" data-i="${i}" aria-pressed="${!i}" aria-label="${esc(p.name)}">${pieceImg(ringPiece[p.slug])}</button>`).join('')}</div>
    <div class="wrap col-body">
      <div class="col-panels" aria-live="polite">${products.map((p, i) => `<article class="col-panel"${i ? ' hidden' : ''}>
        <p class="col-latin"><i>${p.botanical}</i> · ${p.part}</p>
        <h3>${esc(p.name)}</h3>
        <p class="col-tag">${p.tagline}</p>
        <p class="col-about">${p.about.match(/^.*?[.](?=\s|$)/)[0]}</p>
        <div class="col-ctas"><a class="btn btn--gold" href="${r}contact.html?product=${p.slug}">Enquire ${arrow}</a><a class="link" href="${r}products/${p.slug}.html">Product details</a></div>
      </article>`).join('')}</div>
      <div class="col-nav"><button type="button" data-prev aria-label="Previous spice">←</button><span class="col-count" aria-hidden="true"><b>1</b> of ${products.length}</span><button type="button" data-next aria-label="Next spice">→</button></div>
    </div>
  </div>
</section>`;
