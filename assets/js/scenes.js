/* Merchantora — animated scenes. No dependencies. Loaded with `defer` on pages that use them.
 *
 * Principles:
 *  - Every scene starts only when it nears the viewport and stops rendering when it leaves.
 *  - Canvas scenes stop their loop entirely when off-screen (dust).
 *  - Scroll-linked scenes compute a 0..1 progress and write CSS custom properties; the
 *    browser animates transforms/opacity on the compositor.
 *  - prefers-reduced-motion: every scene renders a composed, static end state.
 */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const small = () => innerWidth < 760;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
  const DPR = Math.min(2, devicePixelRatio || 1);
  const loadImg = src => new Promise((res, rej) => { const i = new Image(); i.decoding = 'async'; i.onload = () => res(i); i.onerror = rej; i.src = src; });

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
     HERO — the still life recedes as the page scrolls on: the photograph
     drifts slower than the page and darkens, the type lifts away.
     (The load-in light is pure CSS.)
     =================================================================== */
  const hero = $('[data-hero]');
  if (hero && !reduced) watch(hero, () => hero.style.setProperty('--hp', clamp(scrollY / (hero.offsetHeight * .9)).toFixed(3)));

  /* ===================================================================
     SCENE B — spice constellation: objects drift into place and turn
     with scroll; pointer adds a gentle 3D tilt by depth.
     =================================================================== */
  $$('[data-constellation]').forEach(stage => {
    const objs = $$('.cobj', stage).map(el => {
      const depth = parseFloat(el.dataset.depth || 1);
      if (depth < .6) el.classList.add('cobj--far');
      const x = parseFloat(el.style.getPropertyValue('--x')), y = parseFloat(el.style.getPropertyValue('--y'));
      return { el, depth, rot: parseFloat(el.style.getPropertyValue('--rot')), dx: (x - 50) / 50, dy: (y - 50) / 50, spin: (x > 50 ? 1 : -1) };
    });
    if (reduced) return;
    let px = 0, py = 0;
    const update = () => {
      const r = stage.getBoundingClientRect();
      // 0 when the stage enters from below, ~0.5 when centred, 1 when it leaves the top
      const p = clamp(1 - (r.top + r.height) / (innerHeight + r.height));
      const settle = 1 - smooth(.08, .5, p); // 1 = scattered, 0 = composed
      const exit = smooth(.55, 1, p);       // drift upward as the section leaves
      const k = small() ? .5 : 1;
      objs.forEach(o => {
        const tx = o.dx * settle * 260 * o.depth * k;
        const ty = (o.dy * settle * 180 + settle * 120 - exit * 140) * o.depth * k;
        // rotation proportional to distance travelled: objects that move more, turn more
        const r2 = o.rot + o.spin * (settle * 70 + exit * 40) * o.depth;
        o.el.style.setProperty('--tx', tx.toFixed(1) + 'px');
        o.el.style.setProperty('--ty', ty.toFixed(1) + 'px');
        o.el.style.setProperty('--r', r2.toFixed(2) + 'deg');
        o.el.style.setProperty('--tiltx', (py * -14 * o.depth).toFixed(2) + 'deg');
        o.el.style.setProperty('--tilty', (px * 18 * o.depth).toFixed(2) + 'deg');
      });
    };
    if (fine) stage.addEventListener('pointermove', e => {
      const r = stage.getBoundingClientRect();
      px = (e.clientX - r.left) / r.width - .5; py = (e.clientY - r.top) / r.height - .5;
      schedule();
    });
    watch(stage, update);
    stage.addEventListener('scene:in', update);
  });

  /* ===================================================================
     SCENE C — golden spice dust: a dense cloud that disperses with scroll
     to reveal the photograph and headline underneath.
     =================================================================== */
  $$('[data-dust]').forEach(section => {
    if (reduced) { section.classList.add('is-static'); return; }
    const canvas = $('canvas', section), ctx = canvas.getContext('2d');
    const sticky = $('.dust-scene__sticky', section);
    const COLORS = ['#f6d77a', '#f0c14b', '#e3a72f', '#d48a1c', '#c97a12', '#fbe3a1'];
    let parts = [], puffs = [], w = 0, h = 0, raf = 0, on = false, p = 0, pEased = 0;
    // pre-rendered soft puff for volumetric depth
    const puff = document.createElement('canvas'); puff.width = puff.height = 128;
    const pc = puff.getContext('2d'), rg = pc.createRadialGradient(64, 64, 0, 64, 64, 64);
    rg.addColorStop(0, 'rgba(236,170,60,.22)'); rg.addColorStop(.45, 'rgba(220,145,40,.1)'); rg.addColorStop(1, 'rgba(227,150,40,0)');
    pc.fillStyle = rg; pc.fillRect(0, 0, 128, 128);

    const build = () => {
      w = sticky.clientWidth; h = sticky.clientHeight;
      canvas.width = Math.round(w * DPR); canvas.height = Math.round(h * DPR);
      ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
      const N = small() ? 1600 : 4200;
      const blobs = Array.from({ length: 9 }, (_, i) => ({ x: w * (.04 + i * .115), y: h * (.5 + Math.sin(i * 1.7) * .18), s: Math.max(w, h) * (.16 + (i % 3) * .05) }));
      parts = Array.from({ length: N }, () => {
        const b = blobs[(Math.random() * blobs.length) | 0];
        const g = () => (Math.random() + Math.random() + Math.random() - 1.5) / 1.5;
        const x = b.x + g() * b.s * 1.6, y = b.y + g() * b.s;
        const ang = Math.atan2(y - h * .5, x - w * .5) + (Math.random() - .5) * 1.4;
        return { x, y, ang, dist: (.35 + Math.random() * .9) * Math.max(w, h), r: Math.random() < .9 ? .5 + Math.random() * 1.3 : 1.8 + Math.random() * 1.6,
          c: COLORS[(Math.random() * COLORS.length) | 0], a: .35 + Math.random() * .6, ph: Math.random() * 6.28, sp: .3 + Math.random() * .8, lift: Math.random() * .5 };
      });
      puffs = Array.from({ length: small() ? 40 : 90 }, () => {
        const b = blobs[(Math.random() * blobs.length) | 0];
        return { x: b.x + (Math.random() - .5) * b.s * 2.6, y: b.y + (Math.random() - .5) * b.s * 1.6, s: 220 + Math.random() * 320, ph: Math.random() * 6.28, dist: (.2 + Math.random() * .6) * w, ang: Math.random() * 6.28 };
      });
    };
    const frame = now => {
      raf = 0;
      if (!on) return;
      const t = now / 1000;
      pEased += (p - pEased) * .12;                       // inertia: dust keeps drifting after scrolling stops
      const d = smooth(.02, .8, pEased);                   // dispersal
      section.style.setProperty('--imgo', (.25 + d * .75).toFixed(3));
      section.style.setProperty('--imgs', (1.18 - d * .18).toFixed(3));
      section.style.setProperty('--copy', smooth(.45, .8, pEased).toFixed(3));
      ctx.clearRect(0, 0, w, h);
      ctx.globalCompositeOperation = 'lighter';
      for (const f of puffs) {
        const ex = Math.cos(f.ang) * f.dist * d, ey = Math.sin(f.ang) * f.dist * d - d * 120;
        const alpha = (1 - d) * .8;
        if (alpha < .02) continue;
        ctx.globalAlpha = alpha;
        const s = f.s * (1 + d * .8) + Math.sin(t * .4 + f.ph) * 10;
        ctx.drawImage(puff, f.x + ex - s / 2 + Math.sin(t * .3 + f.ph) * 14, f.y + ey - s / 2, s, s);
      }
      for (const q of parts) {
        const swirl = Math.sin(t * q.sp + q.ph);
        const dd = d * q.dist;
        const x = q.x + Math.cos(q.ang + swirl * .25 * d) * dd + swirl * 6;
        const y = q.y + Math.sin(q.ang) * dd * .7 - d * (80 + q.lift * 260) + Math.cos(t * q.sp + q.ph) * 4;
        const alpha = q.a * (1 - d * .85);
        if (alpha < .02 || x < -10 || x > w + 10 || y < -10 || y > h + 10) continue;
        ctx.globalAlpha = alpha;
        ctx.fillStyle = q.c;
        ctx.fillRect(x, y, q.r, q.r);
      }
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
      raf = requestAnimationFrame(frame);
    };
    const start = () => { if (!parts.length) build(); on = true; if (!raf) raf = requestAnimationFrame(frame); };
    section.addEventListener('scene:in', start);
    section.addEventListener('scene:out', () => { on = false; });
    watch(section, () => { p = pinProgress(section); });
    addEventListener('resize', () => { if (parts.length) build(); });
  });

  /* ===================================================================
     THE JOURNEY OF A SPICE — sticky storytelling. Each stage's text
     scrolls past while the photograph beside it wipes in from below;
     the previous one darkens and recedes. A rail with a peppercorn marks
     progress. Below 1024px each stage carries its own inline photograph.
     =================================================================== */
  $$('[data-story]').forEach(body => {
    const steps = $$('[data-step]', body), frames = $$('[data-frame]', body);
    const inl = $$('.ss__frame--inline', body);
    const nOut = $('[data-story-n]', body), kOut = $('[data-story-k]', body);
    const viewer = $('.ss__viewer', body);
    const keys = steps.map(s => $('.ss__k', s)?.textContent || '');
    let active = -1;
    const setActive = i => {
      if (i === active) return; active = i;
      steps.forEach((s, j) => s.classList.toggle('is-active', j === i));
      if (nOut) nOut.textContent = String(i + 1).padStart(2, '0');
      if (kOut) kOut.textContent = keys[i];
    };
    if (reduced) { steps.forEach(s => s.classList.add('is-active')); frames.forEach(f => f.style.setProperty('--in', 1)); inl.forEach(f => f.style.setProperty('--in', 1)); setActive(0); steps.forEach(s => s.classList.add('is-active')); return; }
    const update = () => {
      const mid = innerHeight * .55;
      if (viewer && getComputedStyle(viewer).display !== 'none') {
        // continuous position: 0 at stage 1 centred, 1 at stage 2 centred ...
        const centres = steps.map(s => { const r = s.getBoundingClientRect(); return r.top + r.height / 2; });
        let pos = 0;
        for (let j = 0; j < centres.length - 1; j++) {
          if (mid >= centres[j + 1]) pos = j + 1;
          else if (mid > centres[j]) { pos = j + (mid - centres[j]) / (centres[j + 1] - centres[j]); break; }
        }
        if (mid < centres[0]) pos = 0;
        frames.forEach((f, j) => {
          const inn = j === 0 ? 1 : smooth(j - .62, j - .08, pos);
          const out = smooth(j + .1, j + .7, pos);
          f.style.setProperty('--in', inn.toFixed(3));
          f.style.setProperty('--out', out.toFixed(3));
        });
        body.style.setProperty('--sp', (pos / (steps.length - 1)).toFixed(4));
        setActive(Math.round(pos));
      } else {
        inl.forEach(f => {
          const r = f.getBoundingClientRect();
          f.style.setProperty('--in', smooth(innerHeight * 1.02, innerHeight * .5, r.top) .toFixed(3));
        });
      }
    };
    watch(body, update);
    body.addEventListener('scene:in', update);
    addEventListener('resize', update);
    update();
  });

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

