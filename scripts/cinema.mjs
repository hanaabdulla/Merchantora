// Homepage scenes: hero, geographical journey, spice collection.
import { sizes, map, placeholders, stops, ringPiece, orbit } from './cinema-data.mjs';

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const tag = (key, cls = '') => placeholders[key] ? `<p class="ph-tag ${cls}" data-placeholder="${key}"><b>Placeholder</b> ${esc(placeholders[key])} to come</p>` : '';
const pieceImg = (n, cls = '', attrs = '') => { const [w, h] = sizes.pieces[n]; return `<img class="${cls}" src="assets/spices/${n}.webp" width="${w}" height="${h}" alt="" loading="lazy" decoding="async"${attrs}>`; };
const productImg = (slug, alt, sz, cls = '') => { const p = sizes.products[slug]; return `<img class="${cls}" src="assets/spices/product-${slug}-640.webp" srcset="${p.widths.map(w => `assets/spices/product-${slug}-${w}.webp ${w}w`).join(', ')}" sizes="${sz}" width="${p.w}" height="${p.h}" alt="${esc(alt)}" loading="lazy" decoding="async">`; };

export const heroPreload = '<link rel="preload" as="font" type="font/woff2" href="assets/fonts/marcellus-400.woff2" crossorigin>\n<link rel="preload" as="image" type="image/webp" href="assets/scenes/hero-warehouse-1536.webp" media="(min-width: 761px)" fetchpriority="high">\n<link rel="preload" as="image" type="image/webp" href="assets/scenes/hero-warehouse-tall-780.webp" media="(max-width: 760px)" fetchpriority="high">\n<link rel="preload" as="image" type="image/webp" href="assets/spices/star-1.webp" media="(min-width: 761px)">\n<link rel="preload" as="image" type="image/webp" href="assets/spices/star-1-small.webp" media="(max-width: 760px)">\n<link rel="preload" as="image" type="image/webp" href="assets/dust/dust-burst-900.webp" media="(max-width: 760px)">\n<script src="assets/js/vendor/gsap.min.js" defer></script>\n<script src="assets/js/vendor/ScrollTrigger.min.js" defer></script>\n<script src="assets/js/orbit.js" defer></script>\n<script src="assets/js/home.js" defer></script>\n';

export const hero = ({ arrow }) => `
<section class="chero on-dark" aria-labelledby="hero-h" data-orbit='${JSON.stringify({ star: 'star-1', items: orbit })}'>
  <div class="chero__scene" aria-hidden="true">
    <picture class="chero__bg"><source media="(max-width: 760px)" srcset="assets/scenes/hero-warehouse-tall-780.webp"><img src="assets/scenes/hero-warehouse-1536.webp" srcset="assets/scenes/hero-warehouse-960.webp 960w, assets/scenes/hero-warehouse-1536.webp 1536w, assets/scenes/hero-warehouse-1920.webp 1920w" sizes="100vw" width="1536" height="1024" alt="" fetchpriority="high"></picture>
    <div class="chero__shaft"></div>
    <picture class="chero__dust"><source media="(max-width: 760px)" srcset="assets/dust/dust-burst-900.webp"><img src="assets/dust/dust-burst-1800.webp" width="1800" height="1199" alt="" decoding="async" fetchpriority="high"></picture>
    <picture class="chero__still"><source media="(max-width: 760px)" srcset="assets/spices/star-1-small.webp"><img src="assets/spices/star-1.webp" width="1000" height="891" alt=""></picture>
    <canvas class="chero__canvas"></canvas>
    <div class="chero__shade"></div>
  </div>
  <div class="wrap chero__inner">
    <p class="chero__place">Kochi, Kerala · India</p>
    <h1 id="hero-h">Where the World of Spices <em>Begins.</em></h1>
    <p class="chero__text">Discover exceptional whole spices and the places they come from.</p>
    <div class="chero__ctas"><a class="btn btn--gold" href="#products">Explore Our Spices ${arrow}</a><a class="btn btn--ghost" href="#journey">Discover Their Origins</a></div>
  </div>
  ${tag('hero', 'ph-tag--hero')}
  <button class="motion-btn" type="button" aria-pressed="false" data-motion-toggle hidden><i aria-hidden="true"></i><span>Pause motion</span></button>
</section>`;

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
    <h2 id="journey-h">Every Spice Has an <em class="accent">Origin.</em></h2>
    <p>Four landscapes and the spices that belong to them. This is the natural story of each spice, not a list of Merchantora’s sourcing locations.</p>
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
      <div class="jr-notes">${s.scene.file.startsWith('placeholder') ? '' : '<p class="jr-rep">Representative image</p>'}${tag(s.id)}</div>
    </article>`).join('')}
    <img class="jr-dust" src="assets/dust/dust-fall-900.webp" srcset="assets/dust/dust-fall-900.webp 900w, assets/dust/dust-fall-1800.webp 1800w" sizes="100vw" width="1800" height="949" alt="" aria-hidden="true" loading="lazy" decoding="async">
    <ol class="jr-progress" aria-hidden="true">${stops.map(s => `<li><span>${s.place}</span></li>`).join('')}</ol>
    <a class="jr-skip" href="#products">Skip journey</a>
  </div>
</section>`;
};

export const collection = ({ products, r, pcard, arrow }) => `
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
  <div class="col-list bg-ivory">
    <div class="wrap">
      <div class="shead"><div><h2 class="h-sm">The full range</h2></div><div><p>Carefully sourced whole spices selected for quality, consistency and commercial requirements.</p><a class="link" href="products.html">View all products ${arrow}</a></div></div>
      <div class="pgrid pgrid--5">${products.map((p, i) => pcard(r, p, i)).join('')}</div>
    </div>
  </div>
</section>`;

export const placeholderReport = () => Object.values(placeholders).map(v => `  - ${v}`).join('\n');
