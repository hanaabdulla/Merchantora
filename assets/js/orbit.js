/* SpiceOrbit: spices, golden ring and dust travelling around a centre spice, on one canvas.
   new SpiceOrbit(canvas, { star, items, dust, layout(w, h), base })
   - items: [piece, size relative to star, radius factor, speed factor]
   - layout returns { cx, cy, star, rx, ry, tilt, keep(x, y) } in CSS px; keep() fades
     whatever drifts behind the headline.
   Pieces rock rather than spin fully, so the golden key light stays on the same side. */
(() => {
  'use strict';
  const TAU = Math.PI * 2;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const smooth = (v, a, b) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
  const outCubic = t => 1 - (1 - t) ** 3;
  const outBack = t => 1 + 2.1 * (t - 1) ** 3 + 1.1 * (t - 1) ** 2;
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const load = src => new Promise(res => { const i = new Image(); i.decoding = 'async'; i.onload = () => res(i); i.onerror = () => res(null); i.src = src; });

  function dot(rgb, core) {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, `rgba(${rgb},1)`); g.addColorStop(core, `rgba(${rgb},.75)`); g.addColorStop(Math.min(1, core * 2.4), `rgba(${rgb},.16)`); g.addColorStop(1, `rgba(${rgb},0)`);
    x.fillStyle = g; x.fillRect(0, 0, 64, 64); return c;
  }

  class SpiceOrbit {
    constructor(canvas, o) {
      Object.assign(this, { canvas, o, ctx: canvas.getContext('2d'), t: 0, intro: 0, introOn: false, scroll: 0, px: 0, py: 0, tx: 0, ty: 0, ready: false, dead: false });
      this.period = o.period || 50; // seconds per turn
      this.items = o.items.map(([name, size, rad, speed], i) => ({ name, size, rad, speed, a0: i / o.items.length * TAU + (rnd() - .5) * .16, rot: (rnd() - .5) * .9, w: .16 + rnd() * .14, p: rnd() * TAU, axis: rnd() * TAU, delay: .85 + (i % 7) * .07 }));
      const kinds = [['255,205,120', .22], ['240,165,50', .2], ['205,80,35', .24]].map(a => dot(...a));
      this.glow = dot('255,196,104', .06); this.bokeh = dot('255,176,80', .4);
      this.dust = Array.from({ length: o.dust }, (_, i) => ({ a: rnd() * TAU, r: .25 + rnd() ** .7 * 1.35, h: (rnd() - .5) * (rnd() < .3 ? 1.5 : .4), s: .8 + rnd() ** 3 * 3.6, v: .5 + rnd() * 1.1, p: rnd() * TAU, img: kinds[rnd() < .5 ? 0 : rnd() < .72 ? 1 : 2], big: i % 26 === 0 }));
      // a few large, unfocused pieces cross the foreground, close to the lens
      this.pass = (o.pass || []).map((n, i) => ({ k: n, at: i / o.pass.length, y: [.2, .84, .5][i % 3], s: [1.05, .85, .62][i % 3] }));
      this.resize();
    }
    async load() {
      // start as soon as the centre spice is here; the others join as they arrive
      const src = n => `assets/spices/${n}.webp`;
      this.starImg = await load(src(this.o.star));
      this.rest = Promise.all(this.items.map(async it => { it.img = await load(src(it.name)); it.soft = await load(src(it.name + '-soft')); }));
      this.ready = true; return this;
    }
    resize() {
      const w = this.canvas.clientWidth, h = this.canvas.clientHeight; if (!w || !h) return;
      // cap the backing store: at most 2x, and never more than ~3.6 MP
      const d = Math.min(devicePixelRatio || 1, 2, Math.sqrt(3.6e6 / (w * h)));
      this.w = w; this.h = h; this.d = d; this.canvas.width = Math.round(w * d); this.canvas.height = Math.round(h * d);
      this.L = this.o.layout(w, h);
      const s = Math.round(this.L.star * d); this.sc = document.createElement('canvas'); this.sc.width = this.sc.height = Math.max(2, Math.round(s * 1.12));
    }
    skipIntro() { this.intro = 9; this.introOn = true; }
    step(dt) { this.t += dt; if (this.introOn) this.intro += dt; const k = 1 - Math.exp(-dt * 3.2); this.px += (this.tx - this.px) * k; this.py += (this.ty - this.py) * k; this.draw(); }

    place(it) {
      const { L, scroll: p } = this, T = this.intro;
      const e = clamp((T - it.delay) / 1.25), born = outBack(e);
      const a = it.a0 + this.t / this.period * TAU * it.speed - (1 - outCubic(e)) * 2.6 + p * 1.5;
      const sn = Math.sin(a), depth = (sn + 1) / 2;
      // scrolling pushes the camera through the orbit: near pieces rush past, far ones follow
      const dolly = 1 + p * p * (1.1 + depth * 3.4) + p * .35;
      const wob = Math.sin(this.t * .5 + it.p) * .035;
      const x = L.rx * (it.rad + wob) * Math.cos(a) * born * dolly, y = L.ry * (it.rad + wob) * sn * born * dolly + Math.sin(this.t * .62 + it.p) * L.star * .028;
      const c = Math.cos(L.tilt), s = Math.sin(L.tilt), par = .3 + depth;
      return { x: L.cx + x * c - y * s + this.px * par * 26, y: L.cy + x * s + y * c + this.py * par * 18, depth, size: it.size * L.star * (.55 + .45 * depth) * (1 + p * p * (.5 + depth * 2.6)) * (.3 + .7 * clamp(born)), alpha: smooth(e, 0, .3) * (1 - smooth(p, .72, 1)) };
    }
    drawItem(it) {
      const { ctx } = this, P = it.P; if (!it.img || P.alpha <= .01) return;
      const near = smooth(this.scroll, .3, .8) * smooth(P.depth, .5, 1);
      const soft = Math.max(1 - smooth(P.depth, .16, .46), near);           // far pieces and very near pieces lose focus
      const a = P.alpha * (.42 + .58 * smooth(P.depth, 0, .6)) * this.L.keep(P.x, P.y, P.size);
      if (a < .01) return;
      const img = it.img, m = Math.max(img.width, img.height), w = img.width / m * P.size, h = img.height / m * P.size;
      const rock = it.rot + Math.sin(this.t * it.w + it.p) * .5 + this.scroll * (it.p - 3) * .35;
      const tumble = .84 + .16 * Math.cos(this.t * it.w * 1.7 + it.p);       // foreshortening: reads as turning in space
      ctx.save(); ctx.translate(P.x, P.y); ctx.rotate(it.axis); ctx.scale(1, tumble); ctx.rotate(-it.axis + rock);
      if (soft < 1) { ctx.globalAlpha = a * (1 - soft); ctx.drawImage(img, -w / 2, -h / 2, w, h); }
      if (soft > 0 && it.soft) { ctx.globalAlpha = a * soft; const k = 1.28; const sw = Math.max(it.soft.width, it.soft.height); ctx.drawImage(it.soft, -it.soft.width / sw * P.size * k / 2, -it.soft.height / sw * P.size * k / 2, it.soft.width / sw * P.size * k, it.soft.height / sw * P.size * k); }
      ctx.restore();
    }
    ring(front) {
      const { ctx, L, t, scroll: p } = this, on = smooth(this.intro, 1.3, 2.3) * (1 - smooth(p, .25, .7)); if (on <= 0) return;
      const N = 48, k = 1 + p * 1.4, sweep = smooth(this.intro, 1.3, 2.4);
      ctx.save(); ctx.translate(L.cx + this.px * 14, L.cy + this.py * 10); ctx.rotate(L.tilt); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'butt';
      const pt = a => [L.rx * k * Math.cos(a), L.ry * k * Math.sin(a)];
      for (let i = 0; i < N; i++) {
        const a = (front ? 0 : Math.PI) + i / N * Math.PI, b = a + Math.PI / N; if (i / N > sweep) break;
        const lum = .32 + .3 * Math.sin(a * 2 + t * .34) + .22 * Math.sin(a * 5 - t * .5) + (front ? .24 : 0);
        if (lum <= .02) continue;
        const [x0, y0] = pt(a), [x1, y1] = pt(b);
        const cx = L.cx + x0 * Math.cos(L.tilt) - y0 * Math.sin(L.tilt), al = on * lum * L.keep(cx, L.cy + y0, 0);
        ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1);
        ctx.strokeStyle = `rgba(245,170,70,${(al * .16).toFixed(3)})`; ctx.lineWidth = front ? 11 : 6; ctx.stroke();
        ctx.strokeStyle = `rgba(255,214,140,${al.toFixed(3)})`; ctx.lineWidth = (front ? 1.7 : .9) + lum * .9; ctx.stroke();
      }
      for (let i = 0; i < 3; i++) {
        const a = (t * (.2 + i * .035) + i * 2.2) % TAU; if ((a < Math.PI) !== front) continue;
        const [x, y] = pt(a), s = L.star * (.34 + .1 * i) * (front ? 1 : .6); ctx.globalAlpha = on * .85 * L.keep(L.cx + x, L.cy + y, 0); ctx.drawImage(this.glow, x - s / 2, y - s / 2, s, s);
      }
      ctx.restore();
    }
    dustLayer(front) {
      const { ctx, L, t, scroll: p } = this, T = this.intro, out = outCubic(clamp((T - .55) / 1.7)); if (T < .5) return;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const c = Math.cos(L.tilt), s = Math.sin(L.tilt);
      for (const d of this.dust) {
        const a = d.a + t / this.period * TAU * d.v * 1.5 + p * d.v * 1.8 - (1 - out) * 1.6, sn = Math.sin(a), dep = (sn + 1) / 2; if ((sn > 0) !== front) continue;
        const k = d.r * out * (1 + p * (.8 + dep * 2.4)), x = L.rx * k * Math.cos(a), y = L.ry * k * sn + d.h * L.star + Math.sin(t * .4 + d.p) * 8;
        const X = L.cx + x * c - y * s + this.px * (d.big ? 60 : 22 * dep), Y = L.cy + x * s + y * c + this.py * 16; if (X < -90 || Y < -90 || X > this.w + 90 || Y > this.h + 90) continue;
        const tw = .55 + .45 * Math.sin(t * 1.3 * d.v + d.p), sz = d.big ? 34 + d.s * 16 * dep : d.s * 2.6 * (.5 + dep) * (1 + p * 1.6);
        ctx.globalAlpha = out * (1 - smooth(p, .7, 1)) * tw * (d.big ? .13 : .3 + .6 * dep) * (.25 + .75 * L.keep(X, Y, 0));
        ctx.drawImage(d.big ? this.bokeh : d.img, X - sz / 2, Y - sz / 2, sz, sz);
      }
      ctx.restore();
    }
    travellers() {
      const { ctx, L, t, scroll: p } = this, on = smooth(this.intro, 2, 4) * (1 - smooth(p, .5, .85)); if (on <= 0) return;
      for (const q of this.pass) {
        const it = this.items[q.k]; if (!it?.soft) continue;
        const u = (t / 26 + q.at) % 1, x = this.w * (1.22 - u * 1.15) + this.px * 70, y = this.h * (q.y + (u - .5) * -.34) + this.py * 50 + p * this.h * .3;
        const s = L.star * q.s * (1 + p * 1.6), a = on * .8 * smooth(u, 0, .08) * L.keep(x, y, s); if (a < .01) continue;
        const m = Math.max(it.soft.width, it.soft.height), w = it.soft.width / m * s, h = it.soft.height / m * s;
        ctx.save(); ctx.translate(x, y); ctx.rotate(t * .13 * (q.at > .5 ? -1 : 1) + q.at * 5); ctx.globalAlpha = a; ctx.drawImage(it.soft, -w / 2, -h / 2, w, h); ctx.restore();
      }
    }
    star() {
      const { ctx, L, t, scroll: p, starImg: img, d } = this, T = this.intro; if (!img) return;
      const e = outCubic(clamp((T - .05) / 1.75)), light = clamp((T - .15) / 1.5), al = smooth(T, .05, .8) * (1 - smooth(p, .55, .92)); if (al <= 0) return;
      const size = L.star * (.42 + .58 * e) * (1 + p * p * 1.9), rock = -.5 * (1 - e) + Math.sin(t * .24) * .16 + p * .5;
      const x = L.cx + this.px * 10, y = L.cy + this.py * 8 + Math.sin(t * .5) * L.star * .018;
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = al * (.22 + .16 * Math.sin(Math.PI * light)); const g = size * 2.3; ctx.drawImage(this.glow, x - g / 2, y - g / 2, g, g); ctx.restore();
      // light the spice on its own small canvas so the sweep only touches its surface
      const sc = this.sc, S = sc.width, sx = sc.getContext('2d'), m = Math.max(img.width, img.height), w = img.width / m * S / 1.12, h = img.height / m * S / 1.12;
      sx.globalCompositeOperation = 'source-over'; sx.clearRect(0, 0, S, S); sx.save(); sx.translate(S / 2, S / 2); sx.rotate(rock); sx.scale(1, .95 + .05 * Math.cos(t * .4)); sx.drawImage(img, -w / 2, -h / 2, w, h); sx.restore();
      sx.globalCompositeOperation = 'source-atop';
      const reveal = smooth(light, 0, 1), lx = S * (-.35 + 1.0 * reveal), gr = sx.createRadialGradient(lx, S * .22, S * .05, lx, S * .3, S * (.45 + 1.05 * reveal));
      gr.addColorStop(0, 'rgba(10,5,2,0)'); gr.addColorStop(.45, 'rgba(10,5,2,.1)'); gr.addColorStop(1, `rgba(10,5,2,${.96 - .42 * reveal})`); sx.fillStyle = gr; sx.fillRect(0, 0, S, S);
      // a glint keeps travelling across the seeds
      const gx = S * (((t * .11) % 1.7) - .35), hi = sx.createLinearGradient(gx - S * .16, 0, gx + S * .16, S * .1); hi.addColorStop(0, 'rgba(255,190,90,0)'); hi.addColorStop(.5, 'rgba(255,190,90,.17)'); hi.addColorStop(1, 'rgba(255,190,90,0)');
      sx.globalCompositeOperation = 'source-atop'; sx.fillStyle = hi; sx.fillRect(0, 0, S, S);
      ctx.globalAlpha = al; const D = size * 1.12; ctx.drawImage(sc, x - D / 2, y - D / 2, D, D); ctx.globalAlpha = 1;
    }
    draw() {
      const { ctx, d } = this; if (!this.w) return;
      ctx.setTransform(d, 0, 0, d, 0, 0); ctx.clearRect(0, 0, this.w, this.h);
      for (const it of this.items) it.P = this.place(it);
      const order = [...this.items].sort((a, b) => a.P.depth - b.P.depth);
      this.dustLayer(false); this.ring(false);
      for (const it of order) if (it.P.depth < .5) this.drawItem(it);
      this.star();
      this.ring(true);
      for (const it of order) if (it.P.depth >= .5) this.drawItem(it);
      this.dustLayer(true); this.travellers();
    }
  }
  window.SpiceOrbit = SpiceOrbit;
})();
