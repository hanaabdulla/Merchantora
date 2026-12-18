/* Merchantora — animated scenes. No dependencies. Loaded with `defer` on pages that use them.
 *
 * Principles:
 *  - Every scene starts only when it nears the viewport and stops rendering when it leaves.
 *  - No canvas loops: scenes only write CSS custom properties from scroll position.
 *  - Scroll-linked scenes compute a 0..1 progress and write CSS custom properties; the
 *    browser animates transforms/opacity on the compositor.
 *  - prefers-reduced-motion: every scene renders a composed, static end state.
 */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };

  /* ---------- shared visibility + scroll scheduler ---------- */
  const visible = new Set();
  const scrollJobs = new Map(); // element -> fn
  const vio = new IntersectionObserver(es => es.forEach(e => {
    e.isIntersecting ? visible.add(e.target) : visible.delete(e.target);
    e.target.dispatchEvent(new CustomEvent(e.isIntersecting ? 'scene:in' : 'scene:out'));
  }), { rootMargin: '15% 0px 15% 0px' });
  let queued = false;
  const runScroll = () => { queued = false; scrollJobs.forEach((fn, el) => { if (visible.has(el)) fn(); }); };
  const schedule = () => { if (!queued) { queued = true; requestAnimationFrame(runScroll); } };
  addEventListener('scroll', schedule, { passive: true });
  addEventListener('resize', schedule, { passive: true });
  const watch = (el, fn) => { if (fn) scrollJobs.set(el, fn); vio.observe(el); };
  // progress of a tall pinned section: 0 when its top reaches the viewport top, 1 at the end
  const pinProgress = el => { const r = el.getBoundingClientRect(); return clamp(-r.top / Math.max(1, r.height - innerHeight)); };

  /* ===================================================================
     CARDAMOM FEATURE — the macro photograph opens from the right edge and
     eases out of a slow zoom as the section arrives; drifts on exit.
     =================================================================== */
  $$('[data-cfeat]').forEach(sec => {
    if (reduced) { sec.style.setProperty('--cr', 0); sec.style.setProperty('--cz', 1); return; }
    const update = () => {
      const r = sec.getBoundingClientRect(), vh = innerHeight;
      const enter = smooth(vh * .95, vh * .2, r.top);     // 0 below the fold → 1 once settled
      sec.style.setProperty('--cr', (1 - enter).toFixed(3));
      sec.style.setProperty('--cz', enter.toFixed(3));
      sec.style.setProperty('--cy', ((r.top + r.height / 2 - vh / 2) * -.08).toFixed(1));
    };
    watch(sec, update);
    sec.addEventListener('scene:in', update);
    update();
  });

  /* ===================================================================
     PACKING SEQUENCE — pinned; four photographs (pour → sort → pack →
     seal) wipe across in turn while the matching step expands.
     =================================================================== */
  $$('[data-pack]').forEach(section => {
    const steps = $$('[data-pstep]', section), frames = $$('[data-pk]', section);
    const set = i => steps.forEach((s, j) => s.classList.toggle('is-active', j === i));
    if (reduced) { section.classList.add('is-static'); frames.forEach(f => f.style.setProperty('--in', 1)); set(frames.length - 1); steps.forEach(s => s.classList.add('is-active')); return; }
    const update = () => {
      const pos = smooth(.03, .9, pinProgress(section)) * (frames.length - 1);
      frames.forEach((f, j) => f.style.setProperty('--in', (j === 0 ? 1 : smooth(j - .7, j - .1, pos)).toFixed(3)));
      set(Math.round(pos));
    };
    watch(section, update);
    update();
  });
  /* ===================================================================
     SCENE F — a package travels warehouse → inland → port → ocean →
     delivery along an SVG route; stops light up, the port photograph
     opens through a circular mask.
     =================================================================== */
  $$('[data-ship]').forEach(section => {
    const route = $('#ship-route', section), trail = $('.ship-scene__trail', section);
    const pkg = $('.ship-scene__pkg', section), inner = $('.ship-scene__pkg-inner', section);
    const stops = $$('.ship-stop', section), caps = $$('.ship-cap', section);
    const L = route.getTotalLength();
    section.style.setProperty('--len', L.toFixed(0));
    // length along the route at which each stop sits
    const stopAt = stops.map(s => {
      const m = s.getAttribute('transform').match(/translate\(([\d.]+) ([\d.]+)\)/);
      const sx = +m[1], sy = +m[2];
      let best = 0, bd = Infinity;
      for (let l = 0; l <= L; l += 4) { const pt = route.getPointAtLength(l); const d = (pt.x - sx) ** 2 + (pt.y - sy) ** 2; if (d < bd) { bd = d; best = l; } }
      return best / L;
    });
    const place = p => {
      const l = clamp(p) * L;
      const pt = route.getPointAtLength(l), pt2 = route.getPointAtLength(Math.min(L, l + 2));
      const ang = Math.atan2(pt2.y - pt.y, pt2.x - pt.x) * 180 / Math.PI;
      pkg.setAttribute('transform', `translate(${pt.x.toFixed(1)} ${(pt.y - 30).toFixed(1)})`);
      // tilt with the road/sea, softened so the box never looks thrown around
      inner.setAttribute('transform', `rotate(${(ang * .35).toFixed(1)}) translate(0 ${(Math.sin(p * 60) * 1.5).toFixed(1)})`);
      section.style.setProperty('--p', clamp(p).toFixed(4));
      let active = 0;
      stops.forEach((s, i) => { const onS = p >= stopAt[i] - .01; s.classList.toggle('is-on', onS); if (onS) active = i; });
      caps.forEach((c, i) => c.classList.toggle('is-active', i === active));
      // port photo opens around the port stop and closes again at sea
      const open = smooth(stopAt[2] - .1, stopAt[2], p) * (1 - smooth(stopAt[3] - .05, stopAt[3] + .05, p));
      section.style.setProperty('--pr', (open * 75).toFixed(1) + '%');
    };
    if (reduced) { section.classList.add('is-static'); place(1); return; }
    watch(section, () => place(smooth(.04, .96, pinProgress(section))));
    place(0);
  });
})();

