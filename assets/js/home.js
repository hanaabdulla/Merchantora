/* Homepage scenes. Everything here enhances markup that already reads without it. */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const root = document.documentElement;
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const G = window.gsap, ST = window.ScrollTrigger;
  if (G && ST) { G.registerPlugin(ST); ST.config({ ignoreMobileResize: true }); }
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

  // the hero owns the pause button; everything here follows it
  let paused = false;
  const readPaused = () => { try { paused = sessionStorage.getItem('m-paused') === '1'; } catch { /* private mode */ } root.classList.toggle('motion-paused', paused); };
  readPaused(); addEventListener('motionchange', readPaused);

  /* ---------------------------------------------------------------- journey */
  const stage = $('[data-journey]');
  if (stage && G && ST) {
    const stops = $$('.jr-stop', stage), mapEl = $('.jr-map', stage), svg = $('.jr-map svg', stage), legs = $$('.jr-leg', stage), nodes = $$('.jr-node', stage), dust = $('.jr-dust', stage), marks = $$('.jr-progress li', stage);
    const pts = JSON.parse(svg.dataset.map), VB = svg.viewBox.baseVal;
    const mm = G.matchMedia();

    // One held stage, one timeline, on every screen. Fly through each landscape, cross the map, arrive at the next.
    // phone: held with position: sticky over a CSS runway (.is-run in cinema.css), because a script pin jumps when the
    // address bar collapses. The framing and distances differ; the sequence does not.
    const cinema = phone => () => {
      const journey = stage.parentElement, skip = $('.jr-skip', stage), back = skip.getAttribute('href');
      stage.classList.add('is-cinema');
      if (phone) { journey.classList.add('is-run'); skip.setAttribute('href', '#quality'); }
      const vw = () => phone ? stage.clientWidth : innerWidth, vh = () => phone ? stage.clientHeight : innerHeight;
      const q = (i, s) => $(s, stops[i]);
      const cam = i => () => { const w = svg.clientWidth, h = w * VB.height / VB.width, [x, y, z] = pts[i]; return { x: vw() / 2 - x / VB.width * w * z, y: vh() / 2 - y / VB.height * h * z, scale: z }; };
      const val = (i, k) => () => cam(i)()[k];
      stops.forEach((s, i) => { if (i) G.set(s, { autoAlpha: 0 }); });
      G.set(svg, { x: val(0, 'x'), y: val(0, 'y'), scale: val(0, 'scale'), transformOrigin: '0 0' });
      G.set(mapEl, { autoAlpha: 0 }); G.set(legs, { strokeDasharray: 1, strokeDashoffset: 1 }); G.set(nodes, { opacity: 0 }); G.set(nodes[0], { opacity: 1 });
      const HOLD = 1, GO = 1.7;
      let active = -1; const mark = n => { if (n !== active) { active = n; marks.forEach((m, k) => m.classList.toggle('on', k === n)); stops.forEach((s, k) => s.toggleAttribute('inert', k !== n)); } };
      const tl = G.timeline({ defaults: { ease: 'none' }, scrollTrigger: { ...(phone ? { trigger: journey, start: () => 'top+=' + stage.previousElementSibling.offsetHeight + ' top', end: () => '+=' + (journey.offsetHeight - stage.previousElementSibling.offsetHeight - stage.offsetHeight), scrub: .5 } : { trigger: stage, start: 'top top', end: () => '+=' + innerHeight * (stops.length * 1.35), pin: true, scrub: .7, anticipatePin: 1 }), invalidateOnRefresh: true, onUpdate: self => { const t = self.progress * tl.duration(); mark(clamp(Math.floor((t + GO * .42) / (HOLD + GO)), 0, stops.length - 1)); } } });
      mark(0);
      // slow push-in while each landscape is on screen
      const drift = (i, at, from) => tl.fromTo(q(i, '.jr-scene'), { scale: from }, { scale: from + .07, duration: HOLD, immediateRender: false }, at);
      // arrival of the first stop
      tl.fromTo(q(0, '.jr-scene'), { scale: 1.02 }, { scale: 1.09, duration: HOLD }, 0);
      for (let i = 0; i < stops.length - 1; i++) {
        const t = HOLD + i * (HOLD + GO), n = i + 1;
        tl.to(q(i, '.jr-copy'), { opacity: 0, y: -50, duration: .3, ease: 'power1.in' }, t)
          .to(q(i, '.jr-notes'), { opacity: 0, duration: .2 }, t)
          .to(q(i, '.jr-spice'), { scale: 2.7, xPercent: -46, yPercent: 12, rotation: -14, duration: .62, ease: 'power2.in' }, t + .04)
          .to(q(i, '.jr-spice'), { opacity: 0, duration: .24 }, t + .4)
          .to(q(i, '.jr-scene'), { scale: 1.75, duration: .72, ease: 'power2.in' }, t)
          .to(q(i, '.jr-scene'), { opacity: 0, duration: .36 }, t + .34)
          .to(q(i, '.jr-veil'), { opacity: 0, duration: .3 }, t + .4)
          .fromTo(dust, { xPercent: 34, scale: 1.1, opacity: 0, rotation: 8 }, { xPercent: 4, scale: 1.5, opacity: .85, rotation: 0, duration: .5, immediateRender: false }, t + .12)
          .to(dust, { xPercent: -30, scale: 2.1, opacity: 0, rotation: -8, duration: .7 }, t + .62)
          .to(mapEl, { autoAlpha: 1, duration: .24 }, t + .4)
          .to(svg, { x: val(n, 'x'), y: val(n, 'y'), scale: val(n, 'scale'), duration: .66, ease: 'power1.inOut' }, t + .5)
          .to(legs[i], { strokeDashoffset: 0, duration: .6, ease: 'power1.inOut' }, t + .5)
          .to(nodes[n], { opacity: 1, duration: .12 }, t + 1)
          .set(stops[n], { autoAlpha: 1 }, t + 1.04)
          .fromTo(q(n, '.jr-scene'), { opacity: 0, scale: 1.5 }, { opacity: 1, scale: 1.02, duration: .56, ease: 'power2.out', immediateRender: false }, t + 1.05)
          .fromTo(q(n, '.jr-veil'), { opacity: 0 }, { opacity: 1, duration: .4, immediateRender: false }, t + 1.1)
          .to(mapEl, { autoAlpha: 0, duration: .3 }, t + 1.18)
          .set(stops[i], { autoAlpha: 0 }, t + 1.1)
          .fromTo(q(n, '.jr-spice'), { opacity: 0, scale: .34, xPercent: 46, yPercent: -26, rotation: 20 }, { opacity: 1, scale: 1, xPercent: 0, yPercent: 0, rotation: 0, duration: .58, ease: 'power2.out', immediateRender: false }, t + 1.1)
          .fromTo(q(n, '.jr-copy'), { opacity: 0, y: 46 }, { opacity: 1, y: 0, duration: .3, ease: 'power2.out', immediateRender: false }, t + 1.3)
          .fromTo(q(n, '.jr-notes'), { opacity: 0 }, { opacity: 1, duration: .2, immediateRender: false }, t + 1.45);
        drift(n, t + GO, 1.02);
      }
      // hidden stops must start hidden
      stops.slice(1).forEach((_, k) => G.set([q(k + 1, '.jr-copy'), q(k + 1, '.jr-spice'), q(k + 1, '.jr-scene'), q(k + 1, '.jr-notes'), q(k + 1, '.jr-veil')], { opacity: 0 }));
      G.set(dust, { opacity: 0 });
      const reset = () => { stage.classList.remove('is-cinema'); journey.classList.remove('is-run'); skip.setAttribute('href', back); stops.forEach(s => s.removeAttribute('inert')); };
      if (phone) return reset;
      // pieces lean away from the pointer
      const bits = $$('.jr-bit', stage).map((b, i) => ({ x: G.quickTo(b, 'x', { duration: 1.4, ease: 'power3' }), y: G.quickTo(b, 'y', { duration: 1.4, ease: 'power3' }), k: 16 + (i % 3) * 16 }));
      const move = e => { if (paused) return; const x = e.clientX / innerWidth - .5, y = e.clientY / innerHeight - .5; bits.forEach(b => { b.x(-x * b.k * 2); b.y(-y * b.k * 1.4); }); };
      stage.addEventListener('pointermove', move, { passive: true });
      return () => { reset(); stage.removeEventListener('pointermove', move); };
    };
    mm.add('(min-width: 901px) and (min-height: 520px) and (prefers-reduced-motion: no-preference)', cinema(false));
    mm.add('(max-width: 900px) and (min-height: 520px) and (prefers-reduced-motion: no-preference)', cinema(true));

    // too short to hold a full scene (a phone on its side): a vertical sequence
    mm.add('(max-height: 519px) and (prefers-reduced-motion: no-preference)', () => {
      stops.forEach(s => {
        const st = { trigger: s, start: 'top bottom', end: 'bottom top', scrub: true };
        G.fromTo($('.jr-scene__img', s), { scale: 1.22, yPercent: -5 }, { scale: 1.04, yPercent: 5, ease: 'none', scrollTrigger: st });
        G.fromTo($('.jr-spice', s), { xPercent: 34, rotation: 12, scale: .72 }, { xPercent: 0, rotation: 0, scale: 1, ease: 'power2.out', scrollTrigger: { trigger: s, start: 'top 85%', end: 'top 15%', scrub: .5 } });
      });
    });
  }

  /* ------------------------------------------- collection (restored from c894ace, 21 December 2026) */
  const col = $('[data-collection]');
  if (col) {
    const nodes = $$('.col-node', col), shots = $$('.col-product', col), panels = $$('.col-panel', col), count = $('.col-count b', col), N = nodes.length;
    const state = { a: 0 }; let cur = 0;
    const layout = () => {
      const w = col.clientWidth, h = col.clientHeight, m = w <= 900;
      const cx = m ? w * .5 : w * .68, cy = m ? h * .335 : h * .53, rx = m ? w * .43 : Math.min(w * .29, 560), ry = m ? h * .135 : h * .27;
      col.style.setProperty('--cx', cx + 'px'); col.style.setProperty('--cy', cy + 'px'); col.style.setProperty('--rx', rx + 'px'); col.style.setProperty('--ry', ry + 'px');
      return { cx, cy, rx, ry };
    };
    let L = layout();
    const place = () => nodes.forEach((n, i) => { const a = (i / N - state.a) * Math.PI * 2 + Math.PI / 2, s = Math.sin(a), d = (s + 1) / 2; n.style.transform = `translate3d(${(L.cx + L.rx * Math.cos(a)).toFixed(1)}px, ${(L.cy + L.ry * s).toFixed(1)}px, 0) translate(-50%, -50%) scale(${(.55 + .45 * d).toFixed(3)})`; n.style.zIndex = d > .52 ? 6 : 1; n.style.opacity = (.4 + .6 * d).toFixed(2); });
    const go = (i, dir) => {
      i = (i + N) % N; if (i === cur) return;
      const prev = cur; cur = i; let step = i - prev; if (Math.abs(step) > N / 2) step -= Math.sign(step) * N; dir = dir || Math.sign(step);
      nodes.forEach((n, k) => n.setAttribute('aria-pressed', String(k === i))); panels.forEach((p, k) => { p.hidden = k !== i; }); count.textContent = i + 1;
      const target = Math.round((state.a + step / N) * N) / N;
      shots.forEach((s, k) => s.classList.toggle('is-on', k === i));
      if (!G || calm.matches || paused) { state.a = target; place(); if (G) { G.killTweensOf(shots); G.set(shots, { clearProps: 'all' }); } return; }
      G.to(state, { a: target, duration: 1.1, ease: 'power3.inOut', onUpdate: place, overwrite: true });
      shots.forEach((s, k) => { if (k !== i && k !== prev) { G.killTweensOf(s); G.set(s, { opacity: 0 }); } });
      G.to(shots[prev], { opacity: 0, xPercent: -26 * dir, yPercent: 8, scale: .7, rotation: -10 * dir, duration: .6, ease: 'power2.in', overwrite: true });
      G.fromTo(shots[i], { opacity: 0, xPercent: 22 * dir, yPercent: 22, scale: .36, rotation: 16 * dir }, { opacity: 1, xPercent: 0, yPercent: 0, scale: 1, rotation: 0, duration: 1.05, delay: .22, ease: 'power3.out', overwrite: true });
      G.fromTo(panels[i].children, { opacity: 0, y: 18 }, { opacity: 1, y: 0, duration: .45, stagger: .04, ease: 'power2.out', overwrite: true });
    };
    place(); col.classList.add('is-ready');
    nodes.forEach((n, i) => n.addEventListener('click', () => go(i)));
    $('[data-prev]', col).addEventListener('click', () => go(cur - 1, -1)); $('[data-next]', col).addEventListener('click', () => go(cur + 1, 1));
    col.addEventListener('keydown', e => { if (e.key === 'ArrowRight') { e.preventDefault(); go(cur + 1, 1); } else if (e.key === 'ArrowLeft') { e.preventDefault(); go(cur - 1, -1); } else return; if (e.target.classList.contains('col-node')) nodes[cur].focus({ preventScroll: true }); });
    let sx = null, sy = 0; col.addEventListener('pointerdown', e => { sx = e.target.closest('a, .col-nav') ? null : e.clientX; sy = e.clientY; }); addEventListener('pointerup', e => { if (sx === null) return; const dx = e.clientX - sx; if (Math.abs(dx) > 46 && Math.abs(dx) > Math.abs(e.clientY - sy) * 1.4) go(cur + (dx < 0 ? 1 : -1), dx < 0 ? 1 : -1); sx = null; });
    new ResizeObserver(() => { L = layout(); place(); }).observe(col);
    if (G && ST) G.matchMedia().add('(prefers-reduced-motion: no-preference)', () => { G.fromTo('.col-products', { scale: .8, yPercent: 14 }, { scale: 1, yPercent: 0, ease: 'none', scrollTrigger: { trigger: col, start: 'top bottom', end: 'top top', scrub: .5 } }); });
  }

  // idle CSS motion only runs while its scene is on screen
  const io = new IntersectionObserver(es => es.forEach(e => e.target.classList.toggle('is-near', e.isIntersecting)), { rootMargin: '10%' });
  $$('.jr-stage, .col-stage').forEach(e => io.observe(e));
})();
