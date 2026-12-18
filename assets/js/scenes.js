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
     HERO — pointer + scroll parallax on the three spice depth layers
     =================================================================== */
  const spices = $('.hero .spices');
  if (spices && !reduced) {
    const hero = spices.closest('.hero');
    $$('.spice-layer', spices).forEach(l => l.style.setProperty('--depth', l.dataset.depth));
    if (fine) {
      let raf = 0, mx = 0, my = 0;
      hero.addEventListener('pointermove', e => {
        mx = e.clientX / innerWidth - .5; my = e.clientY / innerHeight - .5;
        if (!raf) raf = requestAnimationFrame(() => { raf = 0; spices.style.setProperty('--mx', mx.toFixed(3)); spices.style.setProperty('--my', my.toFixed(3)); });
      });
    }
    watch(hero, () => spices.style.setProperty('--sy', Math.round(Math.min(scrollY, innerHeight) * .35)));
    // CSS animations keep running off-screen unless paused
    hero.addEventListener('scene:out', () => spices.style.setProperty('--play', 'paused'));
    hero.addEventListener('scene:in', () => spices.style.removeProperty('--play'));
    const style = document.createElement('style');
    style.textContent = '.spices .spice,.spices .spice img,.spices .dust i{animation-play-state:var(--play,running)}';
    document.head.append(style);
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
     SCENE A — cardamom pods fall into a woven basket.
     Small 2D rigid-body sim: circles for collision, elongated sprites for
     rendering, a fake "roll about the long axis" for 3D tumbling, and
     settling torque so pods come to rest lying flat. The loop stops once
     every pod is asleep.
     =================================================================== */
  $$('[data-basket]').forEach(async box => {
    const canvas = $('canvas', box);
    const ctx = canvas.getContext('2d');
    const [podSrc, backSrc, frontSrc] = box.dataset.sprites.split('|');
    const W = 1000, H = 760, BY = 120;            // logical space; basket drawn at y=BY
    const CX = 500, CY = BY + 190, RX = 420, RY = 92; // rim ellipse
    const R = 15, PW = 64, PH = 37;               // collider radius, sprite size
    const floorY = x => 372 - 64 * ((x - CX) / 400) ** 2;
    const XL = 128, XR = 872;
    let pod, back, front, pods = [], running = false, started = false, simT = 0, last = 0;

    const resize = () => {
      const w = box.clientWidth, h = box.clientHeight;
      canvas.width = Math.round(w * DPR); canvas.height = Math.round(h * DPR);
      ctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
      if (pods.length) draw();
    };
    // deterministic pseudo-random so every pour is natural but repeatable
    let seed = 7;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const gauss = () => (rnd() + rnd() + rnd() - 1.5) / 1.5;

    const reset = () => {
      seed = 7 + Math.floor(Math.random() * 1000);
      const n = small() ? 80 : 120;
      pods = Array.from({ length: n }, (_, i) => ({
        x: clamp(CX + gauss() * 170, 200, 800), y: -40 - rnd() * 40,
        vx: (rnd() - .5) * 60, vy: 40 + rnd() * 80,
        a: rnd() * Math.PI, w: (rnd() - .5) * 7,          // angle, angular velocity
        roll: rnd() * 6.28, rollV: 5 + rnd() * 6,           // spin about long axis (visual)
        s: .88 + rnd() * .24, flip: rnd() > .5 ? 1 : -1,
        t0: i * .042 + rnd() * .05, live: false, sleep: 0, asleep: false, contact: false,
      }));
      simT = 0;
    };

    const step = dt => {
      simT += dt;
      const G = 1900;
      for (const p of pods) {
        if (!p.live) { if (simT >= p.t0) p.live = true; else continue; }
        if (p.asleep) continue;
        p.contact = false;
        p.vy += G * dt;
        p.vx *= .999; p.vy *= .999;
        p.x += p.vx * dt; p.y += p.vy * dt;
        p.a += p.w * dt;
        p.roll += p.rollV * dt;
        // floor (bowl-shaped inner bottom of the basket)
        const fy = floorY(p.x) - R;
        if (p.y > fy) {
          p.y = fy;
          if (p.vy > 0) p.vy *= -.22;
          const slope = -148 * (p.x - CX) / 160000; // dy/dx of the floor
          p.vx = p.vx * .86 - slope * 900 * dt;    // slide toward the centre, with friction
          p.contact = true;
        }
        if (p.x < XL + R) { p.x = XL + R; p.vx = Math.abs(p.vx) * .3; p.contact = true; }
        if (p.x > XR - R) { p.x = XR - R; p.vx = -Math.abs(p.vx) * .3; p.contact = true; }
      }
      // pod–pod collisions
      for (let i = 0; i < pods.length; i++) {
        const a = pods[i]; if (!a.live) continue;
        for (let j = i + 1; j < pods.length; j++) {
          const b = pods[j]; if (!b.live || (a.asleep && b.asleep)) continue;
          const dx = b.x - a.x, dy = b.y - a.y, d2 = dx * dx + dy * dy, min = 2 * R * .92;
          if (d2 >= min * min || d2 === 0) continue;
          const d = Math.sqrt(d2), nx = dx / d, ny = dy / d, over = min - d;
          const ma = a.asleep ? 0 : 1, mb = b.asleep ? 0 : 1, m = ma + mb;
          a.x -= nx * over * ma / m; a.y -= ny * over * ma / m;
          b.x += nx * over * mb / m; b.y += ny * over * mb / m;
          const rvx = b.vx - a.vx, rvy = b.vy - a.vy, vn = rvx * nx + rvy * ny;
          if (vn < 0) {
            const jn = -(1.18) * vn / m;                       // restitution .18
            a.vx -= jn * nx * ma; a.vy -= jn * ny * ma; b.vx += jn * nx * mb; b.vy += jn * ny * mb;
            const tx = -ny, ty = nx, vt = rvx * tx + rvy * ty;  // friction + induced spin
            a.vx += vt * tx * .2 * ma; a.vy += vt * ty * .2 * ma; b.vx -= vt * tx * .2 * mb; b.vy -= vt * ty * .2 * mb;
            a.w += vt * .012 * ma; b.w -= vt * .012 * mb;
          }
          if (ny > .3) b.contact = true; else if (ny < -.3) a.contact = true;
          if (b.asleep && over > 3 && Math.abs(vn) > 160) b.asleep = false;
        }
      }
      // settling: contact damps spin and turns pods to lie along the surface
      let done = simT > 1;
      for (const p of pods) {
        if (!p.live) { done = false; continue; }
        if (p.asleep) continue;
        if (p.contact) {
          p.w *= .9; p.rollV *= .9;
          const target = Math.atan(-148 * (p.x - CX) / 160000) + (p.flip > 0 ? 0 : 0);
          let diff = ((p.a - target) % Math.PI + Math.PI * 1.5) % Math.PI - Math.PI / 2; // nearest lying angle
          p.a -= diff * Math.min(1, 6 * dt) * .5;
          const sp = Math.hypot(p.vx, p.vy);
          if (sp < 22 && Math.abs(p.w) < .5) { p.sleep += dt; if (p.sleep > .35) { p.asleep = true; p.vx = p.vy = p.w = 0; } }
          else p.sleep = 0;
        }
        if (!p.asleep) done = false;
      }
      return done || simT > 10;
    };

    const draw = () => {
      ctx.clearRect(0, 0, W, H);
      ctx.drawImage(back, 0, BY, 1000, 640);
      const order = pods.filter(p => p.live).sort((a, b) => a.y - b.y);
      for (const p of order) {
        const squash = .62 + .38 * Math.abs(Math.cos(p.roll)); // apparent width as the pod rolls
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.a);
        ctx.scale(p.s * p.flip, p.s * squash);
        ctx.drawImage(pod, -PW / 2, -PH / 2, PW, PH);
        ctx.restore();
      }
      // depth: pods deeper inside the basket sit in its shadow
      ctx.save();
      ctx.beginPath(); ctx.ellipse(CX, CY, RX - 6, RY + 60, 0, 0, Math.PI * 2); ctx.clip();
      const g = ctx.createLinearGradient(0, CY - 60, 0, CY + RY);
      g.addColorStop(0, 'rgba(25,14,5,0)'); g.addColorStop(1, 'rgba(25,14,5,.38)');
      ctx.fillStyle = g; ctx.fillRect(0, CY - 60, W, 300);
      ctx.restore();
      ctx.drawImage(front, 0, BY, 1000, 640);
    };

    const loop = now => {
      if (!running) return;
      const dt = Math.min(.05, (now - last) / 1000 || .016); last = now;
      let finished = false;
      const sub = 3;
      for (let i = 0; i < sub; i++) finished = step(dt / sub) || finished;
      draw();
      if (finished) { running = false; return; }
      if (!visibleNow) { running = false; return; } // resume on scene:in
      requestAnimationFrame(loop);
    };
    let visibleNow = false;
    const play = () => { if (running) return; running = true; last = performance.now(); requestAnimationFrame(loop); };
    const pour = () => {
      reset();
      if (reduced) { for (let i = 0; i < 1400 && !step(1 / 120); i++); draw(); return; }
      play();
    };

    try { [pod, back, front] = await Promise.all([loadImg(podSrc), loadImg(backSrc), loadImg(frontSrc)]); }
    catch { box.hidden = true; return; }
    resize();
    new ResizeObserver(resize).observe(box);
    const io = new IntersectionObserver(([e]) => {
      visibleNow = e.isIntersecting;
      if (!visibleNow) return;
      if (!started && e.intersectionRatio > .35) { started = true; pour(); }
      else if (started && !running && pods.some(p => !p.asleep)) play();
    }, { threshold: [0, .35] });
    io.observe(box);
    // initial empty basket
    ctx.drawImage(back, 0, BY, 1000, 640); ctx.drawImage(front, 0, BY, 1000, 640);
    $$('[data-basket-replay]', box.closest('section')).forEach(b => b.addEventListener('click', () => { started = true; running = false; requestAnimationFrame(pour); }));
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
     SCENE E — pour → sort → pack → seal (pinned, scroll-driven)
     Scroll drives the tools (scoop tilt, sieve shake, fill level, seal
     press); a light particle stream runs while the scene is on screen.
     =================================================================== */
  $$('[data-pack]').forEach(async section => {
    const steps = $$('[data-pstep]', section);
    if (reduced) {
      section.classList.add('is-static');
      section.style.setProperty('--fill', 1);
      const fill = $('.pk-fill', section); fill.setAttribute('y', 130);
      section.style.setProperty('--stamp', 1);
      $('.pk-seal', section).setAttribute('opacity', 1);
      return;
    }
    const stage = $('.pack-scene__stage', section);
    const canvas = $('canvas', stage), ctx = canvas.getContext('2d');
    const fill = $('.pk-fill', section), seal = $('.pk-seal', section);
    const LW = 1000, LH = 800;
    const SIEVE = { x0: 111, y0: 302, x1: 549, y1: 317 };
    const sieveY = x => SIEVE.y0 + (x - SIEVE.x0) * (SIEVE.y1 - SIEVE.y0) / (SIEVE.x1 - SIEVE.x0);
    const FUNNEL = { top: 362, neck: 440, out: 485, cx: 585, half: 70 };
    let pepper, parts = [], p = 0, on = false, raf = 0, last = 0, fillY = 300;
    try { pepper = await loadImg(section.dataset.sprite); } catch { return; }
    const resize = () => { canvas.width = Math.round(stage.clientWidth * DPR); canvas.height = Math.round(stage.clientHeight * DPR); ctx.setTransform(canvas.width / LW, 0, 0, canvas.height / LH, 0, 0); };
    resize(); new ResizeObserver(resize).observe(stage);

    const phase = () => p < .3 ? 0 : p < .54 ? 1 : p < .8 ? 2 : 3;
    const update = () => {
      p = pinProgress(section);
      const ph = phase();
      steps.forEach((s, i) => s.classList.toggle('is-active', i === ph));
      const pour = smooth(.02, .14, p) * (1 - smooth(.6, .7, p));
      section.style.setProperty('--scoop', (-38 * pour).toFixed(2) + 'deg');
      const fillP = smooth(.42, .8, p);
      fillY = 300 - fillP * 170;
      fill.setAttribute('y', fillY.toFixed(1));
      const press = smooth(.82, .9, p) * (1 - smooth(.93, .97, p));
      section.style.setProperty('--bars', smooth(.79, .83, p).toFixed(3) * (1 - smooth(.95, .99, p)));
      section.style.setProperty('--press', press.toFixed(3));
      seal.setAttribute('opacity', smooth(.88, .91, p).toFixed(2));
      section.style.setProperty('--fold', (smooth(.8, .88, p) * 6).toFixed(1) + 'px');
      section.style.setProperty('--stamp', smooth(.92, .97, p).toFixed(3));
      section.style.setProperty('--lift', (-smooth(.95, 1, p) * 14).toFixed(1) + 'px');
      section.style.setProperty('--tip', (smooth(.95, 1, p) * -3).toFixed(2) + 'deg');
    };
    const emit = dt => {
      const ph = phase();
      const pourOn = p > .06 && p < .66;
      if (pourOn) {
        const n = Math.round(dt * 70 * (small() ? .6 : 1) + Math.random());
        for (let i = 0; i < n; i++) parts.push({ k: 'pep', x: 96 + Math.random() * 16, y: 166 + Math.random() * 6, vx: 20 + Math.random() * 40, vy: 40 + Math.random() * 40, st: 'fall', r: 9 + Math.random() * 4, a: Math.random() * 6 });
      }
      if (ph === 1 || (p > .28 && p < .6)) {
        if (Math.random() < dt * 30) parts.push({ k: 'dust', x: 160 + Math.random() * 380, y: sieveY(300) + 18, vx: (Math.random() - .5) * 10, vy: 30, st: 'fall', r: 2 + Math.random() * 2, life: 1 });
      }
    };
    const shake = () => (p > .28 && p < .58) ? Math.sin(performance.now() / 45) * 5 : 0;
    const simulate = dt => {
      const G = 1500;
      const sh = shake();
      section.style.setProperty('--shake', sh.toFixed(1) + 'px');
      for (const q of parts) {
        if (q.k === 'dust') { q.vy += 300 * dt; q.y += q.vy * dt; q.x += q.vx * dt; q.life -= dt * .8; continue; }
        if (q.st === 'fall') {
          q.vy += G * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.a += dt * 4;
          if (q.x > SIEVE.x0 && q.x < SIEVE.x1 && q.y + q.r > sieveY(q.x) && q.y - q.r < sieveY(q.x) + 20 && q.vy > 0) {
            q.y = sieveY(q.x) - q.r; q.vy = -q.vy * .18; q.st = Math.abs(q.vy) < 60 ? 'roll' : 'fall'; q.vx = Math.max(q.vx, 40);
          }
          // funnel walls guide product to the neck
          if (q.y > FUNNEL.top && q.y < FUNNEL.out) {
            const t = clamp((q.y - FUNNEL.top) / (FUNNEL.neck - FUNNEL.top));
            const half = FUNNEL.half * (1 - t) + 14 * t;
            if (Math.abs(q.x - FUNNEL.cx) > half - q.r * .5) { q.x = FUNNEL.cx + Math.sign(q.x - FUNNEL.cx) * (half - q.r * .5); q.vx *= -.3; }
            q.vy = Math.min(q.vy, 420);
          }
          if (q.y > 512 && q.x > 480 && q.x < 690) q.dead = true; // absorbed at the pouch mouth
          if (q.y > LH + 40) q.dead = true;
        } else if (q.st === 'roll') {
          q.vx += 300 * dt; q.vx *= .995; q.x += q.vx * dt; q.y = sieveY(q.x) - q.r + Math.sin(q.x * .3) * 1.2; q.a += q.vx * dt / q.r;
          if (q.x > SIEVE.x1) { q.st = 'fall'; q.vy = 20; q.vx = Math.min(q.vx, 90); }
        }
      }
      parts = parts.filter(q => !q.dead && !(q.k === 'dust' && q.life <= 0));
      if (parts.length > 500) parts.splice(0, parts.length - 500);
    };
    const draw = () => {
      ctx.clearRect(0, 0, LW, LH);
      const sh = shake();
      for (const q of parts) {
        if (q.k === 'dust') { ctx.globalAlpha = Math.max(0, q.life) * .6; ctx.fillStyle = '#9c7a4a'; ctx.fillRect(q.x, q.y, q.r, q.r); continue; }
        ctx.globalAlpha = 1;
        ctx.save(); ctx.translate(q.x + (q.st === 'roll' ? sh : 0), q.y); ctx.rotate(q.a);
        ctx.drawImage(pepper, -q.r, -q.r, q.r * 2, q.r * 2); ctx.restore();
      }
      ctx.globalAlpha = 1;
    };
    const frame = now => {
      raf = 0; if (!on) return;
      const dt = Math.min(.04, (now - last) / 1000 || .016); last = now;
      emit(dt); simulate(dt); draw();
      raf = requestAnimationFrame(frame);
    };
    section.addEventListener('scene:in', () => { on = true; last = performance.now(); if (!raf) raf = requestAnimationFrame(frame); });
    section.addEventListener('scene:out', () => { on = false; });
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
