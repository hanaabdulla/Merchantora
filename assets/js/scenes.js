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
})();
