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

    // desktop: one pinned stage. Fly through each landscape, cross the map, arrive at the next.
    mm.add('(min-width: 901px) and (min-height: 520px) and (prefers-reduced-motion: no-preference)', () => {
      stage.classList.add('is-cinema');
      const q = (i, s) => $(s, stops[i]);
      const cam = i => () => { const w = svg.clientWidth, h = w * VB.height / VB.width, [x, y, z] = pts[i]; return { x: innerWidth / 2 - x / VB.width * w * z, y: innerHeight / 2 - y / VB.height * h * z, scale: z }; };
      const val = (i, k) => () => cam(i)()[k];
      stops.forEach((s, i) => { if (i) G.set(s, { autoAlpha: 0 }); });
      G.set(svg, { x: val(0, 'x'), y: val(0, 'y'), scale: val(0, 'scale'), transformOrigin: '0 0' });
      G.set(mapEl, { autoAlpha: 0 }); G.set(legs, { strokeDasharray: 1, strokeDashoffset: 1 }); G.set(nodes, { opacity: 0 }); G.set(nodes[0], { opacity: 1 });
      const HOLD = 1, GO = 1.7;
      let active = -1; const mark = n => { if (n !== active) { active = n; marks.forEach((m, k) => m.classList.toggle('on', k === n)); stops.forEach((s, k) => s.toggleAttribute('inert', k !== n)); } };
      const tl = G.timeline({ defaults: { ease: 'none' }, scrollTrigger: { trigger: stage, start: 'top top', end: () => '+=' + innerHeight * (stops.length * 1.35), pin: true, scrub: .7, invalidateOnRefresh: true, anticipatePin: 1, onUpdate: self => { const t = self.progress * tl.duration(); mark(clamp(Math.floor((t + GO * .42) / (HOLD + GO)), 0, stops.length - 1)); } } });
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
      // pieces lean away from the pointer
      const bits = $$('.jr-bit', stage).map((b, i) => ({ x: G.quickTo(b, 'x', { duration: 1.4, ease: 'power3' }), y: G.quickTo(b, 'y', { duration: 1.4, ease: 'power3' }), k: 16 + (i % 3) * 16 }));
      const move = e => { if (paused) return; const x = e.clientX / innerWidth - .5, y = e.clientY / innerHeight - .5; bits.forEach(b => { b.x(-x * b.k * 2); b.y(-y * b.k * 1.4); }); };
      stage.addEventListener('pointermove', move, { passive: true });
      return () => { stage.classList.remove('is-cinema'); stage.removeEventListener('pointermove', move); stops.forEach(s => s.removeAttribute('inert')); };
    });

    // phones and tablets: a vertical sequence, no pinning
    mm.add('(max-width: 900px) and (prefers-reduced-motion: no-preference), (max-height: 519px) and (prefers-reduced-motion: no-preference)', () => {
      stops.forEach(s => {
        const st = { trigger: s, start: 'top bottom', end: 'bottom top', scrub: true };
        G.fromTo($('.jr-scene__img', s), { scale: 1.22, yPercent: -5 }, { scale: 1.04, yPercent: 5, ease: 'none', scrollTrigger: st });
        G.fromTo($('.jr-spice', s), { xPercent: 34, rotation: 12, scale: .72 }, { xPercent: 0, rotation: 0, scale: 1, ease: 'power2.out', scrollTrigger: { trigger: s, start: 'top 85%', end: 'top 15%', scrub: .5 } });
      });
    });
  }

  // idle CSS motion only runs while its scene is on screen
  const io = new IntersectionObserver(es => es.forEach(e => e.target.classList.toggle('is-near', e.isIntersecting)), { rootMargin: '10%' });
  $$('.jr-stage').forEach(e => io.observe(e));
})();
