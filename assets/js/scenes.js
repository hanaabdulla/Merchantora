/* Merchantora — animated scenes. No dependencies. Loaded with `defer` on pages that use them.
 *
 * Principles:
 *  - Every scene starts only when it nears the viewport and stops rendering when it leaves.
 *  - Canvas scenes stop their loop entirely once settled (basket) or off-screen (dust, pack).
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
     HERO — a live studio scene. Real-photo spices are poured into a real
     woven basket: 2D rigid bodies (circle colliders, sized per spice),
     restitution and friction per contact, settling torque so elongated
     pods come to rest lying flat, sleep, and the loop stops once settled.
     Hard landings throw up a little spice dust. Ambient pieces (CSS) drift
     through three depth planes; pointer and scroll add parallax.
     =================================================================== */
  const hero = $('[data-hero]');
  if (hero) {
    const canvas = $('.hero__pour', hero), ctx = canvas.getContext('2d');
    const dustC = $('.hero__dust', hero), dctx = dustC.getContext('2d');
    const basketImg = $('.hero__basket', hero);
    const BW = 963, RIM = { cx: 483, cy: 203, rx: 426, ry: 150 };   // basket cutout px (scripts/images.mjs)
    const floorY = x => 372 - 190 * ((x - RIM.cx) / 380) ** 2;      // inner bowl, in basket px
    const slopeAt = x => -380 * (x - RIM.cx) / 144400;
    const XL = RIM.cx - 380, XR = RIM.cx + 380;
    // per spice: collider radius, drawn length (basket px), elongated?, dust colour
    const KIND = {
      cardamom: { r: 16, len: 64, long: true, dust: '#b7b26a' },
      peppercorn: { r: 9.5, len: 22, long: false, dust: '#6b4a30' },
      clove: { r: 12, len: 54, long: true, dust: '#7a4a2a' },
      'star-anise': { r: 22, len: 52, long: false, dust: '#9a5a2e' },
      nutmeg: { r: 18.5, len: 44, long: false, dust: '#b08a5c' },
    };
    const kinds = Object.keys(KIND);
    const srcs = canvas.dataset.pour.split('|').map(s => s.split(','));
    const [backSrc, frontSrc] = canvas.dataset.basket.split('|');
    let imgs = {}, back, front, items = [], sparks = [], running = false, simT = 0, last = 0, visibleNow = true, rect = null, s = 1, W = 0, H = 0;

    let seed = 11;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const gauss = () => (rnd() + rnd() + rnd() - 1.5) / 1.5;

    const stage = $('.hero__stage', hero);
    const measure = () => {
      W = stage.offsetWidth; H = stage.offsetHeight;
      canvas.width = Math.round(W * DPR); canvas.height = Math.round(H * DPR);
      dustC.width = Math.round(hero.offsetWidth * DPR); dustC.height = Math.round(hero.offsetHeight * DPR);
      // basket rectangle in stage coordinates; divide out the stage's scroll scale
      const sr = stage.getBoundingClientRect(), br = basketImg.getBoundingClientRect(), k = sr.width / W || 1;
      rect = { x: (br.left - sr.left) / k, y: (br.top - sr.top) / k, w: br.width / k };
      s = rect.w / BW;
    };

    const reset = () => {
      seed = 11 + Math.floor(Math.random() * 997);
      const mix = small() ? { cardamom: 60, peppercorn: 44, clove: 14, 'star-anise': 7, nutmeg: 5 } : { cardamom: 96, peppercorn: 70, clove: 24, 'star-anise': 12, nutmeg: 8 };
      const bag = [];
      for (const k of kinds) for (let i = 0; i < mix[k]; i++) bag.push(k);
      for (let i = bag.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [bag[i], bag[j]] = [bag[j], bag[i]]; }
      // a couple of star anise and nutmeg near the end so they crown the pile
      const top = -(rect.y / s) - 40;
      items = bag.map((k, i) => {
        const K = KIND[k], list = imgs[k];
        const sway = Math.sin(i * .07) * 60;
        return {
          k, K, im: list[Math.floor(rnd() * list.length)], r: K.r * (.92 + rnd() * .16),
          x: RIM.cx + sway + gauss() * 90, y: top - rnd() * 80, vx: (rnd() - .5) * 90, vy: 260 + rnd() * 220,
          a: rnd() * Math.PI * 2, w: (rnd() - .5) * 9, roll: rnd() * 6.28, rollV: K.long ? 6 + rnd() * 6 : 0,
          flip: rnd() > .5 ? 1 : -1, t0: i * (small() ? .03 : .019) + rnd() * .03,
          live: false, asleep: false, sleep: 0, contact: false, landed: false,
        };
      });
      sparks = []; simT = 0;
      hero.classList.remove('is-settled');
    };

    const spray = (p, speed) => {
      const n = Math.min(10, 3 + (speed / 300) | 0);
      for (let i = 0; i < n; i++) sparks.push({ x: p.x + (rnd() - .5) * p.r, y: p.y + p.r * .6, vx: (rnd() - .5) * 260, vy: -120 - rnd() * 260, life: .6 + rnd() * .5, c: p.K.dust, sz: 1 + rnd() * 2 });
    };

    const step = dt => {
      simT += dt;
      const G = 2200;
      for (const p of items) {
        if (!p.live) { if (simT >= p.t0) p.live = true; else continue; }
        if (p.asleep) continue;
        p.contact = false;
        p.vy += G * dt; p.vx *= .999; p.vy *= .999;
        p.x += p.vx * dt; p.y += p.vy * dt;
        p.a += p.w * dt; p.roll += p.rollV * dt;
        const fy = floorY(p.x) - p.r;
        if (p.y > fy) {
          if (!p.landed && p.vy > 650) spray(p, p.vy);
          p.landed = true;
          p.y = fy;
          if (p.vy > 0) p.vy *= p.k === 'peppercorn' ? -.34 : -.2;   // peppercorns bounce a little more
          p.vx = p.vx * .84 - slopeAt(p.x) * 900 * dt;
          p.contact = true;
        }
        if (p.x < XL + p.r) { p.x = XL + p.r; p.vx = Math.abs(p.vx) * .3; p.contact = true; }
        if (p.x > XR - p.r) { p.x = XR - p.r; p.vx = -Math.abs(p.vx) * .3; p.contact = true; }
      }
      for (let i = 0; i < items.length; i++) {
        const a = items[i]; if (!a.live) continue;
        for (let j = i + 1; j < items.length; j++) {
          const b = items[j]; if (!b.live || (a.asleep && b.asleep)) continue;
          const dx = b.x - a.x, dy = b.y - a.y, d2 = dx * dx + dy * dy, min = (a.r + b.r) * .9;
          if (d2 >= min * min || d2 === 0) continue;
          const d = Math.sqrt(d2), nx = dx / d, ny = dy / d, over = min - d;
          const ia = a.asleep ? 0 : 1 / (a.r * a.r), ib = b.asleep ? 0 : 1 / (b.r * b.r), m = ia + ib;   // inverse mass ~ 1/size²
          if (!m) continue;
          a.x -= nx * over * ia / m; a.y -= ny * over * ia / m;
          b.x += nx * over * ib / m; b.y += ny * over * ib / m;
          const rvx = b.vx - a.vx, rvy = b.vy - a.vy, vn = rvx * nx + rvy * ny;
          if (vn < 0) {
            if (!b.landed && vn < -650) { spray(b, -vn); }
            a.landed = b.landed = a.landed || b.landed || ny > .3;
            const e = (a.k === 'peppercorn' || b.k === 'peppercorn') ? .3 : .16;
            const jn = -(1 + e) * vn / m;
            a.vx -= jn * nx * ia; a.vy -= jn * ny * ia; b.vx += jn * nx * ib; b.vy += jn * ny * ib;
            const tx = -ny, ty = nx, vt = rvx * tx + rvy * ty, f = .55 / m;   // dry spice is grippy: piles hold a slope
            a.vx += vt * tx * f * ia; a.vy += vt * ty * f * ia; b.vx -= vt * tx * f * ib; b.vy -= vt * ty * f * ib;
            a.w += vt * .012 * (a.asleep ? 0 : 1); b.w -= vt * .012 * (b.asleep ? 0 : 1);
          }
          if (ny > .3) b.contact = true; else if (ny < -.3) a.contact = true;
          if (b.asleep && over > 3 && Math.abs(vn) > 180) b.asleep = false;
          if (a.asleep && over > 3 && Math.abs(vn) > 180) a.asleep = false;
        }
      }
      let done = simT > 1;
      for (const p of items) {
        if (!p.live) { done = false; continue; }
        if (p.asleep) continue;
        if (p.contact) {
          p.w *= .85; p.rollV *= .88; p.vx *= .96;
          if (p.K.long) { // turn to lie along the surface
            const target = Math.atan(slopeAt(p.x));
            const diff = ((p.a - target) % Math.PI + Math.PI * 1.5) % Math.PI - Math.PI / 2;
            p.a -= diff * Math.min(1, 6 * dt) * .5;
          }
          if (Math.hypot(p.vx, p.vy) < 30 && Math.abs(p.w) < .8) { p.sleep += dt; if (p.sleep > .25) { p.asleep = true; p.vx = p.vy = p.w = 0; } }
          else p.sleep = 0;
        }
        if (!p.asleep) done = false;
      }
      for (const q of sparks) { q.vy += 900 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.life -= dt; }
      sparks = sparks.filter(q => q.life > 0);
      return (done && !sparks.length) || simT > 14;
    };

    const draw = () => {
      ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
      ctx.clearRect(0, 0, W, H);
      ctx.translate(rect.x, rect.y); ctx.scale(s, s);
      const bh = back.height * BW / back.width;
      ctx.drawImage(back, 0, 0, BW, bh);
      const order = items.filter(p => p.live).sort((a, b) => a.y - b.y);
      for (const p of order) {
        const w = p.K.len * p.r / p.K.r, h = w * p.im.height / p.im.width;
        const squash = p.K.long ? .7 + .3 * Math.abs(Math.cos(p.roll)) : 1;   // apparent width as a pod rolls about its axis
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.a); ctx.scale(p.flip, squash);
        ctx.drawImage(p.im, -w / 2, -h / 2, w, h);
        ctx.restore();
      }
      // depth: what lies deeper in the basket sits in its shadow
      ctx.save();
      ctx.beginPath(); ctx.ellipse(RIM.cx, RIM.cy, RIM.rx, RIM.ry + 60, 0, 0, Math.PI * 2); ctx.clip();
      const g = ctx.createLinearGradient(0, RIM.cy - 40, 0, RIM.cy + RIM.ry + 10);
      g.addColorStop(0, 'rgba(20,10,4,0)'); g.addColorStop(1, 'rgba(20,10,4,.42)');
      ctx.fillStyle = g; ctx.fillRect(0, RIM.cy - 40, BW, 400);
      ctx.restore();
      ctx.drawImage(front, 0, 0, BW, bh);
      for (const q of sparks) { ctx.globalAlpha = Math.min(1, q.life * 1.6) * .8; ctx.fillStyle = q.c; ctx.fillRect(q.x, q.y, q.sz, q.sz); }
      ctx.globalAlpha = 1;
    };

    const loop = now => {
      if (!running) return;
      const dt = Math.min(.04, (now - last) / 1000 || .016); last = now;
      let finished = false;
      for (let i = 0; i < 3; i++) finished = step(dt / 3) || finished;
      draw();
      if (finished) { running = false; hero.classList.add('is-settled'); return; }
      if (!visibleNow) { running = false; return; }
      requestAnimationFrame(loop);
    };
    const play = () => { if (running) return; running = true; last = performance.now(); requestAnimationFrame(loop); };
    const pour = () => {
      reset();
      if (reduced) { for (let i = 0; i < 2400 && !step(1 / 120); i++); sparks = []; draw(); hero.classList.add('is-settled'); return; }
      play();
    };

    /* ambient dust: fine golden motes and a warm haze around the basket */
    let motes = [], dustOn = false, draf = 0, hp = 0, hpE = 0;
    const haze = document.createElement('canvas'); haze.width = haze.height = 128;
    { const c = haze.getContext('2d'), rg = c.createRadialGradient(64, 64, 0, 64, 64, 64); rg.addColorStop(0, 'rgba(227,160,60,.16)'); rg.addColorStop(1, 'rgba(227,160,60,0)'); c.fillStyle = rg; c.fillRect(0, 0, 128, 128); }
    const buildDust = () => {
      const n = small() ? 140 : 360;
      motes = Array.from({ length: n }, () => ({ x: Math.random() * W, y: Math.random() * H, r: Math.random() < .85 ? .6 + Math.random() * 1.2 : 1.8 + Math.random() * 1.4, a: .15 + Math.random() * .5, sp: 6 + Math.random() * 18, ph: Math.random() * 6.28, c: ['#f2cf7d', '#e3a72f', '#c98a3a', '#f7e2ad'][Math.random() * 4 | 0] }));
    };
    const dustFrame = now => {
      draf = 0; if (!dustOn) return;
      const t = now / 1000;
      hpE += (hp - hpE) * .1;
      dctx.setTransform(DPR, 0, 0, DPR, 0, 0);
      dctx.clearRect(0, 0, W, H);
      if (rect) {
        dctx.globalAlpha = 1 - hpE;
        const cx = rect.x + rect.w * .5, cy = rect.y + rect.w * .2, R = rect.w * 1.1;
        dctx.drawImage(haze, cx - R / 2 + Math.sin(t * .3) * 20, cy - R / 2, R, R);
      }
      for (const m of motes) {
        m.y -= m.sp * .016; if (m.y < -10) { m.y = H + 10; m.x = Math.random() * W; }
        const x = m.x + Math.sin(t * .5 + m.ph) * 10 + (m.x - W * .6) * hpE * .6, y = m.y - hpE * 160 * (m.r);
        dctx.globalAlpha = m.a * (.6 + .4 * Math.sin(t * 1.3 + m.ph)) * (1 - hpE * .8);
        dctx.fillStyle = m.c; dctx.fillRect(x, y, m.r, m.r);
      }
      dctx.globalAlpha = 1;
      draf = requestAnimationFrame(dustFrame);
    };

    // pointer + scroll parallax for the ambient planes and the stage
    if (fine && !reduced) {
      let raf = 0, mx = 0, my = 0;
      hero.addEventListener('pointermove', e => {
        mx = e.clientX / innerWidth - .5; my = e.clientY / innerHeight - .5;
        if (!raf) raf = requestAnimationFrame(() => { raf = 0; hero.style.setProperty('--mx', mx.toFixed(3)); hero.style.setProperty('--my', my.toFixed(3)); });
      });
    }
    $$('.hero__amb', hero).forEach(l => l.style.setProperty('--depth', l.dataset.depth));
    if (!reduced) watch(hero, () => { hp = clamp(scrollY / innerHeight); hero.style.setProperty('--hp', hp.toFixed(3)); });

    (async () => {
      try {
        const load = list => Promise.all(list.map(loadImg));
        const loaded = await Promise.all([loadImg(backSrc), loadImg(frontSrc), ...srcs.map(load)]);
        [back, front] = loaded; kinds.forEach((k, i) => { imgs[k] = loaded[i + 2]; });
      } catch { return; } // the static basket image stays
      measure();
      hero.classList.add('is-live');
      const replay = document.createElement('button');
      replay.className = 'hero__replay'; replay.type = 'button'; replay.textContent = 'Pour again ↻';
      replay.addEventListener('click', () => { running = false; requestAnimationFrame(pour); });
      hero.append(replay);
      const startDust = () => { if (reduced) return; if (!motes.length) buildDust(); dustOn = true; if (!draf) draf = requestAnimationFrame(dustFrame); };
      hero.addEventListener('scene:in', () => { visibleNow = true; hero.style.removeProperty('--play'); startDust(); if (items.some(p => !p.asleep) && !hero.classList.contains('is-settled')) play(); });
      hero.addEventListener('scene:out', () => { visibleNow = false; dustOn = false; hero.style.setProperty('--play', 'paused'); });
      let rz = 0;
      addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { measure(); buildDust(); if (items.length) draw(); }, 150); });
      startDust();
      // start the pour once the headline has landed
      setTimeout(pour, reduced ? 0 : 650);
    })();
  }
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

