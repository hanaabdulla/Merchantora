/* Home hero: whole spices that crack, break into pieces and become powder as the page scrolls.

   Every spice in the photograph is cut out on its own (scripts/hero-scroll-images.mjs). Here each one is divided into
   irregular shards with real thickness, drawn with WebGL. As the page scrolls:
     cracks run across the spice from one point, the shards part, then burst away, turning and showing their inner flesh;
     each shard crumbles from its surface while grains of its own colour come off it;
     puffs of powder (the grain of the supplied powder photograph, in the colour of that spice) open where it was;
     the powder thins and drifts off, leaving ground powder in the bowls, while the next section arrives.

   The section is a sticky stage in a taller section; ordinary scrolling moves through it, nothing is hijacked.
   The picture depends only on scroll progress p: scrolling back puts the spices together again. p reaches 1 after the stage has
   let go, so the powder is still moving while the next section comes in.
   Without script, WebGL 2 or motion, or before the layers have loaded, the hero is the photograph. */
(() => {
  'use strict';
  const hero = document.querySelector('[data-spice-hero]'); if (!hero) return;
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  if (calm.matches) return;
  const tallQ = matchMedia('(max-width: 900px) and (max-aspect-ratio: 4/5)'); // same test as the CSS
  const $ = s => hero.querySelector(s);
  const stage = $('.shero__stage'), arrBox = $('.sh-arr'), arrImg = $('.sh-arr img'), foot = $('.shero__foot'), canvas = $('.sh-scene');
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: true, depth: false, powerPreference: 'high-performance' });
  if (!gl) return;
  const data = JSON.parse(hero.dataset.els), KINDS = ['pod', 'corn', 'stick', 'star', 'chilli', 'clove'];
  hero.classList.add('is-scroll');

  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t, ease = t => t * t * (3 - 2 * t), span = (p, a, b) => ease(clamp((p - a) / (b - a)));
  let seed = 11; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, rr = (a, b) => a + rnd() * (b - a);
  const hash = (x, y) => { const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return v - Math.floor(v); };
  const noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = ease(x - i), v = ease(y - j); return mix(mix(hash(i, j), hash(i + 1, j), u), mix(hash(i, j + 1), hash(i + 1, j + 1), u), v); };

  // ---------- the run ----------
  // Shares of p. The stage lets go at RELEASE; the rest happens while the next section scrolls in.
  const RELEASE = .8, TAIL = .5; // TAIL: screens of scrolling, after the stage lets go, in which p finishes
  const CRACK = .13, WAVE = .13, OPEN = .1; // first crack; how long the cracking takes to reach the last spice; crack to burst
  const EYE = [1180, 520]; // the middle of the arrangement, source px
  const FLY = 6.5, FALL = 260, FAR = 1300; // how fast shards leave, how they sink, distance of the eye
  // what each spice is like: powder colour, inner flesh, area per shard, how long the shards are along the grain, thickness
  const LIKE = {
    pod: { col: [150, 138, 66], flesh: [196, 178, 118], area: 520, grain: .5, thick: 4 },
    corn: { col: [104, 82, 62], flesh: [196, 170, 130], area: 190, grain: 1, thick: 6 },
    stick: { col: [186, 96, 40], flesh: [206, 128, 68], area: 840, grain: .3, thick: 4 },
    star: { col: [214, 124, 40], flesh: [198, 112, 52], area: 900, grain: 1, thick: 5 },
    chilli: { col: [192, 42, 18], flesh: [204, 84, 32], area: 860, grain: .55, thick: 3 },
    clove: { col: [128, 72, 38], flesh: [158, 98, 58], area: 200, grain: .5, thick: 4 },
  };

  // ---------- shaders ----------
  const COMMON = `#version 300 es
precision highp float; precision highp sampler2D;
uniform vec4 uView; /* source px to stage px: scale, x, y, push */ uniform vec2 uStage; uniform float uP;
const vec2 EYE = vec2(${EYE.map(v => v.toFixed(1))}); const float FLY = ${FLY.toFixed(1)}, FALL = ${FALL.toFixed(1)}, FAR = ${FAR.toFixed(1)};
float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
vec4 place(vec2 s, float z) { s = EYE + (s - EYE) * uView.w * FAR / (FAR - min(z, FAR * .7)); vec2 q = (uView.yz + s * uView.x) / uStage * 2. - 1.; return vec4(q.x, -q.y, 0, 1); }
`;
  const PROG = {
    table: [`out vec2 vUv; void main() { vec2 c = vec2(gl_VertexID & 1, gl_VertexID >> 1); vUv = c; gl_Position = place(c * vec2(${data.w}., ${data.h}.), 0.); }`,
      `in vec2 vUv; out vec4 o; uniform sampler2D uTex; uniform float uDim; void main() { o = vec4(texture(uTex, vUv).rgb * uDim, 1); }`],
    // a: place in the source, height above the shard's back, distance to its edge. b: which shard, face (0 flat, 1 side), side normal
    shard: [`layout(location = 0) in vec4 a; layout(location = 1) in vec4 b; uniform sampler2D uShards;
out vec2 vUv, vAt; out float vEdge, vFace, vShade; flat out vec4 vCrack, vFlesh; flat out float vFree; flat out vec3 vHit;
vec4 T(int k) { return texelFetch(uShards, ivec2(k, int(b.x)), 0); }
void main() {
  vec4 t0 = T(0), t1 = T(1), t2 = T(2), t3 = T(3), t4 = T(4), t5 = T(5); // see "shard sheet" below
  float open = smoothstep(t0.z, t0.w, uP), t = max(0., uP - t0.w), k = 1. - exp(-t * FLY);
  vec2 off = (t0.xy - t3.xy) * .07 * open * open + t1.xy * k + vec2(0, FALL * t * t);
  float ang = t1.w * k + (t2.w - .5) * .16 * open * open, c = cos(ang), s = sin(ang); vec3 n = t2.xyz;
  vec3 v = vec3(a.xy - t0.xy, a.z * min(1., open * 2.)), r = v * c + cross(n, v) * s + n * dot(n, v) * (1. - c);
  vec3 m = b.y < .5 ? vec3(0, 0, 1) : vec3(b.zw, 0), w = m * c + cross(n, m) * s + n * dot(n, m) * (1. - c);
  vec3 L = normalize(vec3(-.5, -.62, .6)); vShade = b.y < .5 ? 1. + .85 * (abs(dot(w, L)) - L.z) * min(1., abs(ang) * 3.) : .3 + .62 * max(0., dot(w, L));
  vUv = (a.xy + t3.zw) / vec2(${data.sw}., ${data.sh}.); vAt = a.xy; vEdge = a.w; vFace = b.y;
  vCrack = vec4(open, clamp((uP - t4.w) / .17, 0., 1.), t5.w, t2.w); vFlesh = vec4(t4.rgb, 1); vFree = k; vHit = t5.xyz;
  gl_Position = place(t0.xy + off + r.xy, t1.z * k + r.z);
}`, `in vec2 vUv, vAt; in float vEdge, vFace, vShade; flat in vec4 vCrack, vFlesh; flat in vec3 vHit; flat in float vFree; out vec4 o; uniform sampler2D uTex; uniform float uPx;
void main() {
  vec4 c = texture(uTex, vUv); float open = vCrack.x, gone = vCrack.y, al = c.a;
  vec3 flesh = vFlesh.rgb * (.55 + .75 * vn(vAt * .55)), col = c.rgb;
  if (vFace > .5) { if (al < .5) discard; col = flesh; al = 1.; }
  else if (!gl_FrontFacing) col = mix(c.rgb, flesh, .72);
  else if (vCrack.z > .5) { // the cracks: a thin dark line with a lit lip, running out from the point of impact
    float run = open * 1.5 * vHit.z - distance(vAt, vHit.xy) - 14. * (vn(vAt * .12) - .5), on = smoothstep(0., 10., run) * step(.001, open) * (1. - smoothstep(.12, .6, vFree)), wide = mix(.5, 1.7, open);
    col = mix(col, flesh * 1.05, on * .55 * (1. - smoothstep(wide, wide + 1.8, vEdge)));
    col = mix(col, vec3(.035, .018, .01), on * .92 * (1. - smoothstep(wide * .5, wide * .5 + max(.7, uPx), vEdge)));
  }
  col *= vShade;
  if (gone > 0.) { // crumbling: eaten away grain by grain, dusty at the edge of the break
    float n = vn(vAt * .11 + vCrack.w * 40.) * .5 + vn(vAt * .34) * .3 + vn(vAt * 1.1) * .2, d = n - mix(.02, .98, gone); if (d < 0.) discard;
    col = mix(col, flesh * 1.1, (1. - smoothstep(0., .14, d)) * .85 * step(.5, vCrack.z)); col = mix(col, flesh, gone * .45 * step(.5, vCrack.z)); al *= smoothstep(0., .035, d);
  }
  o = vec4(col * al, al);
}`],
    // one puff: a (place, start, full size), b (drift x, y, turn, tile), c (colour, strength)
    puff: [`layout(location = 0) in vec4 a; layout(location = 1) in vec4 b; layout(location = 2) in vec4 c; out vec2 vC; flat out vec4 vCol, vK; flat out float vTile;
void main() {
  vec2 q = vec2(gl_VertexID & 1, gl_VertexID >> 1) - .5; float t = max(0., uP - a.z), g = 1. - exp(-t * 7.5), late = max(0., uP - .74);
  float ang = b.z * (.6 + 1.6 * t), s = sin(ang), k = cos(ang), size = a.w * (.16 + .84 * g + .5 * t + 1.1 * late);
  vec2 at = a.xy + b.xy * (g * .75 + t * .8) + vec2(-260., -170.) * late * (.5 + fract(b.z * 7.));
  vC = q + .5; vCol = c; vTile = b.w; vK = vec4(smoothstep(0., .07, t), smoothstep(.68, 1., uP + (fract(b.z * 13.) - .5) * .12), t, b.z);
  gl_Position = vK.x <= 0. || vK.y >= 1. ? vec4(2, 2, 0, 1) : place(at + mat2(k, s, -s, k) * q * size, 0.);
}`, `in vec2 vC; flat in vec4 vCol, vK; flat in float vTile; out vec4 o; uniform sampler2D uTex; uniform float uGain;
void main() {
  vec2 w = vec2(vn(vC * 4. + vK.w * 9. + vK.z * 3.), vn(vC * 4. - vK.w * 7. - vK.z * 2.6)) - .5; // the inside keeps billowing
  vec2 u = clamp(vC + w * (.03 + .11 * vK.z), .006, .994); vec4 c = texture(uTex, (vec2(mod(vTile, 4.), floor(vTile / 4.)) + u) / vec2(4, 2));
  float n = vn(vC * 6. + vK.w * 20.) * .6 + vn(vC * 15.) * .4, thin = smoothstep(vK.y * 1.25 - .25, vK.y * 1.25 + .12, n * .8 + c.r * .2);
  float al = c.a * vK.x * vCol.a * thin * (1. - vK.y * .5) * uGain; if (al < .003) discard; float l = c.r;
  vec3 col = l < .5 ? mix(vCol.rgb * .16, vCol.rgb * .86, l * 2.) : mix(vCol.rgb * .86, min(vec3(1), vCol.rgb * 1.32 + vec3(.13, .09, .045)), l * 2. - 1.);
  o = vec4(col * al, al);
}`],
    // one grain: a (place, z, start), b (drift x, y, life, size), c (colour, seed), kind in the sign of life: chips fall, dust hangs
    grain: [`layout(location = 0) in vec4 a; layout(location = 1) in vec4 b; layout(location = 2) in vec4 c; uniform float uDpr; out vec4 vCol;
void main() {
  float life = abs(b.z), t = (uP - a.w) / life; if (t <= 0. || t >= 1.) { gl_Position = vec4(2, 2, 0, 1); gl_PointSize = 1.; vCol = vec4(0); return; }
  float chip = step(b.z, 0.), m = 1. - exp(-3.4 * t), s = c.a * 40.;
  vec2 at = a.xy + b.xy * m + mix(vec2(sin(s + t * 5.) * 26., cos(s * 1.7 + t * 4.) * 20.) * t, vec2(0, 190. * t * t), chip);
  gl_Position = place(at, a.z * (1. + m)); gl_PointSize = max(1., b.w * uDpr * (1. - .35 * t)); vCol = vec4(c.rgb, smoothstep(0., .06, t) * pow(1. - t, 1.1) * mix(.8, 1., chip));
}`, `in vec4 vCol; out vec4 o; void main() { float d = length(gl_PointCoord - .5), a = vCol.a * (1. - smoothstep(.34, .5, d)); o = vec4(vCol.rgb * (1.1 - .5 * gl_PointCoord.y) * a, a); }`],
  };
  const build = ([v, f]) => {
    const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const h = gl.createShader(t); gl.shaderSource(h, COMMON + s); gl.compileShader(h); gl.attachShader(p, h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS) && !gl.isContextLost()) throw Error(gl.getShaderInfoLog(h)); }
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p));
    const u = {}; for (let i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i--;) { const n = gl.getActiveUniform(p, i).name; u[n] = gl.getUniformLocation(p, n); } return { p, u };
  };
  const texture = img => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img); gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t; };
  const packed = (arr, divisor) => { const a = gl.createVertexArray(), n = arr.per / 4; gl.bindVertexArray(a); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(arr), gl.STATIC_DRAW);
    for (let i = 0; i < n; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, arr.per * 4, i * 16); if (divisor) gl.vertexAttribDivisor(i, 1); } return a; };

  // ---------- breaking the spices ----------
  // The cracks are the borders of cells grown around random points, bent by a noise that depends on place only,
  // so two neighbouring shards share exactly the same jagged edge and fit together without a gap until they part.
  const bend = (x, y) => [x + (noise(x / 9, y / 9) - .5) * 9 + (noise(x / 3 + 40, y / 3) - .5) * 3.4, y + (noise(x / 9 + 80, y / 9) - .5) * 9 + (noise(x / 3, y / 3 + 60) - .5) * 3.4];
  const cell = (pts, i, x0, y0, x1, y1, to, back) => { // the cell of point i, cut out of a box; `to` stretches space along the grain
    let poly = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(([x, y]) => to(x, y)); const [ax, ay] = pts[i];
    for (let j = 0; j < pts.length && poly.length; j++) { if (j === i) continue; const nx = pts[j][0] - ax, ny = pts[j][1] - ay, lim = nx * (ax + pts[j][0]) / 2 + ny * (ay + pts[j][1]) / 2, next = [];
      for (let k = 0; k < poly.length; k++) { const a = poly[k], b = poly[(k + 1) % poly.length], da = a[0] * nx + a[1] * ny - lim, db = b[0] * nx + b[1] * ny - lim; if (da <= 0) next.push(a); if (da < 0 !== db < 0 && da !== db) { const t = da / (da - db); next.push([mix(a[0], b[0], t), mix(a[1], b[1], t)]); } }
      poly = next; }
    return poly.map(q => back(...q));
  };
  let G3 = null;
  const breakUp = (sheet, few) => {
    const c = document.createElement('canvas'); c.width = data.sw; c.height = data.sh; const cx = c.getContext('2d', { willReadFrequently: true }); cx.drawImage(sheet, 0, 0);
    const px = cx.getImageData(0, 0, data.sw, data.sh).data, V = [], I = [], S = [], grains = [], puffs = [], info = []; V.per = 8; grains.per = 12; puffs.per = 12;
    const far = Math.hypot(700, 430);
    for (const [kind, bed, x, y, w, h, ax, ay] of data.els) {
      const like = LIKE[KINDS[kind]], solid = []; let sx = 0, sy = 0;
      for (let j = 0; j < h; j += 2) for (let i = 0; i < w; i += 2) if (px[((j + ay) * data.sw + i + ax) * 4 + 3] > 128) { solid.push([x + i, y + j]); sx += x + i; sy += y + j; }
      if (solid.length < 8) continue;
      const ox = sx / solid.length, oy = sy / solid.length, area = solid.length * 4;
      // when: the cracking starts at the star anise in front and travels outwards
      const tc = CRACK + WAVE * clamp(Math.hypot(ox - 1200, (oy - 690) * 1.1) / far) * .9 + rnd() * .025, tb = tc + OPEN + rnd() * .02;
      if (bed) { // shadows between the spices: they give way as the spices part
        const id = S.length / 24, base = V.length / 8, d = CRACK + OPEN + WAVE * clamp(Math.hypot(ox - 1200, oy - 690) / far);
        S.push(ox, oy, 9, 9.1, 0, 0, 0, 0, 0, 0, 1, .5, ox, oy, ax - x, ay - y, 0, 0, 0, d, 0, 0, 1, 0);
        for (const [i, j] of [[0, 0], [1, 0], [1, 1], [0, 1]]) V.push(x + i * w, y + j * h, 0, 99, id, 0, 0, 0); I.push(base, base + 1, base + 2, base, base + 2, base + 3); continue;
      }
      // the grain of the spice: its long axis
      let xx = 0, xy = 0, yy = 0; for (const [i, j] of solid) { xx += (i - ox) ** 2; xy += (i - ox) * (j - oy); yy += (j - oy) ** 2; }
      const th = .5 * Math.atan2(2 * xy, xx - yy), ca = Math.cos(th), sa = Math.sin(th), g = like.grain;
      const to = (X, Y) => [((X - ox) * ca + (Y - oy) * sa) * g, -(X - ox) * sa + (Y - oy) * ca], back = (u, v) => [ox + u / g * ca - v * sa, oy + u / g * sa + v * ca];
      let n = clamp(Math.round(area / like.area), area < 250 ? 2 : 4, few ? 18 : 30), pts = [];
      if (KINDS[kind] === 'star') { const r = Math.sqrt(area / 3.14); for (let k = 0; k < 8; k++) { const a = -1.62 + k * .785 + rr(-.08, .08); for (const f of [.62, 1.22]) pts.push(to(ox + Math.cos(a) * r * f, oy + Math.sin(a) * r * f)); } pts.push(to(ox, oy)); } // petal by petal
      else for (let k = 0; k < n; k++) { let best, bd = -1; for (let q = 0; q < 3; q++) { const s = solid[(rnd() * solid.length) | 0], t = to(...s), d = pts.length ? Math.min(...pts.map(o => (o[0] - t[0]) ** 2 + (o[1] - t[1]) ** 2)) : 1; if (d > bd) { bd = d; best = t; } } pts.push(best); }
      const own = pts.map(() => []); for (const s of solid) { const [u, v] = to(...s); let b = 0, bd = 1e9; for (let k = 0; k < pts.length; k++) { const d = (pts[k][0] - u) ** 2 + (pts[k][1] - v) ** 2; if (d < bd) { bd = d; b = k; } } own[b].push(s); }
      const hit = solid[(rnd() * solid.length) | 0], reach = Math.max(...solid.map(s => Math.hypot(s[0] - hit[0], s[1] - hit[1])));
      // where the whole spice is thrown: out from the middle of the arrangement, up, and towards the viewer
      const ux = (ox - EYE[0]) / 520, uy = (oy - 640) / 420, lx = ux * 120 + rr(-24, 24), ly = uy * 70 - rr(60, 130), lz = rr(40, 260);
      for (let k = 0; k < pts.length; k++) {
        if (own[k].length < 3) continue;
        const poly = cell(pts, k, x - 5, y - 5, x + w + 5, y + h + 5, to, back); if (poly.length < 3) continue;
        const ring = []; for (let e = 0; e < poly.length; e++) { const a = poly[e], b = poly[(e + 1) % poly.length], parts = Math.max(1, Math.min(12, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / (few ? 7 : 5)))); for (let q = 0; q < parts; q++) ring.push(bend(mix(a[0], b[0], q / parts), mix(a[1], b[1], q / parts))); }
        let area2 = 0; ring.forEach((a, e) => { const b = ring[(e + 1) % ring.length]; area2 += a[0] * b[1] - b[0] * a[1]; }); if (area2 < 0) ring.reverse();
        let mx = 0, my = 0; for (const s of own[k]) { mx += s[0]; my += s[1]; } mx /= own[k].length; my /= own[k].length;
        let deep = 1e9; for (let e = 0; e < ring.length; e++) deep = Math.min(deep, Math.hypot(ring[e][0] - mx, ring[e][1] - my)); deep = Math.max(2, deep);
        // its flight
        const dx = mx - ox, dy = my - oy, dl = Math.hypot(dx, dy) || 1, sp = rr(40, 120) * (.6 + 26 / (14 + Math.sqrt(own[k].length * 4))), late = Math.hypot(mx - hit[0], my - hit[1]) / reach * .025;
        const t1 = tb + late, vx = lx + dx / dl * sp + rr(-30, 30), vy = ly + dy / dl * sp * .9 + rr(-40, 20), vz = lz + rr(-60, 180), spin = rr(1.4, 4.4) * (rnd() < .5 ? -1 : 1), td = t1 + .06 + rnd() * .07;
        const nx = rr(-1, 1), ny = rr(-1, 1), nz = rr(-.7, .7), nl = Math.hypot(nx, ny, nz) || 1, id = S.length / 24, fl = rr(.85, 1.1) / 255, th2 = like.thick * rr(.7, 1.2);
        // shard sheet: six texels each
        S.push(mx, my, tc, t1, vx, vy, vz, spin, nx / nl, ny / nl, nz / nl, rnd(), ox, oy, ax - x, ay - y, like.flesh[0] * fl, like.flesh[1] * fl, like.flesh[2] * fl, td, hit[0], hit[1], reach, 1);
        info.push(tc, t1, td + .17);
        let base = V.length / 8; const m = ring.length;
        for (const z of [-th2, 0]) { V.push(mx, my, z, deep, id, 0, 0, 0); for (const r of ring) V.push(r[0], r[1], z, 0, id, 0, 0, 0); }
        const side = V.length / 8; for (let e = 0; e < m; e++) { for (const [r, z] of [[ring[e], 0], [ring[(e + 1) % m], 0], [ring[e], -th2], [ring[(e + 1) % m], -th2]]) { const l = Math.hypot(r[0] - mx, r[1] - my) || 1; V.push(r[0], r[1], z, 0, id, 1, (r[0] - mx) / l, (r[1] - my) / l); } }
        for (let e = 0; e < m; e++) { const a = base + 1 + e, b = base + 1 + (e + 1) % m; I.push(base, b, a); } // back
        for (let e = 0; e < m; e++) { const q = side + e * 4; I.push(q, q + 2, q + 1, q + 1, q + 2, q + 3); }
        base += m + 1; for (let e = 0; e < m; e++) { const a = base + 1 + e, b = base + 1 + (e + 1) % m; I.push(base, a, b); } // front
        // grains: chips as it bursts, dust as it crumbles, each starting where the shard is at that moment
        const many = Math.round(own[k].length * 4 / (few ? 34 : 15)) + 3;
        for (let q = 0; q < many; q++) {
          const s = own[k][(rnd() * own[k].length) | 0], chip = q % 6 === 0, at = chip ? t1 + rnd() * .02 : td + (rnd() ** .8) * .17 - .01, t = Math.max(0, at - t1), f = 1 - Math.exp(-t * FLY), o = ((s[1] - y + ay) * data.sw + s[0] - x + ax) * 4;
          const mixc = chip ? .35 : rr(.45, .9), lit = rr(.75, 1.3), col = [0, 1, 2].map(i => Math.min(1, mix(px[o + i] * 1.25, like.col[i], mixc) * lit / 255)), a = rnd() * 6.28, d = chip ? rr(60, 240) : rr(20, 150) * (1 + rnd());
          grains.push(s[0] + (mx - ox) * .07 + vx * f, s[1] + (my - oy) * .07 + vy * f + FALL * t * t, vz * f, at,
            Math.cos(a) * d + (chip ? vx * .7 : -50), Math.sin(a) * d * .8 + (chip ? vy * .7 - 30 : -46), chip ? -rr(.1, .2) : rr(.18, .4), chip ? rr(1.4, 3.4) : rnd() < .06 ? rr(2.4, 4) : rr(.8, 2.1), ...col, rnd());
        }
      }
      // puffs: as many as the spice has powder to give
      const pn = area > 9000 ? (few ? 3 : 5) : area > 2500 ? (few ? 1 : 2) : rnd() < (few ? .22 : .4) ? 1 : 0;
      for (let k = 0; k < pn; k++) { const s = solid[(rnd() * solid.length) | 0], size = clamp(150 + Math.sqrt(area) * 1.9, 170, 430) * rr(.8, 1.3), t = tb + .06 + k * .022 + rnd() * .04, lit = rr(.85, 1.12);
        puffs.push([t, [s[0] + lx * .5, s[1] + ly * .45, t, size, lx * .8 + rr(-70, 50), ly * .75 - rr(0, 70), rr(-1, 1), (rnd() * 8) | 0, ...like.col.map(v => v * lit / 255), rr(.72, .98)]]); }
    }
    // the shards
    G3 = { n: I.length, shards: info, vao: packed(V) }; gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(I), gl.STATIC_DRAW);
    G3.tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, G3.tex); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, 6, S.length / 24, 0, gl.RGBA, gl.FLOAT, new Float32Array(S)); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST);
    // a third of the puffs lie behind the flying shards, the rest in front
    const pile = q => { const a = q.flatMap(z => z[1]); a.per = 12; return { n: q.length, vao: packed(a, 1) }; };
    G3.behind = pile(puffs.filter((_, i) => i % 3 === 0)); G3.front = pile(puffs.filter((_, i) => i % 3)); G3.grains = { n: grains.length / 12, vao: packed(grains) };
  };

  // ---------- where the photograph sits on the stage (the same cover fit the CSS gives the still) ----------
  let W = 0, H = 0, dpr = 1, G = { s: 1, ox: 0, oy: 0 }, quality = 1;
  const measure = () => {
    W = stage.clientWidth; H = stage.clientHeight;
    dpr = Math.min(devicePixelRatio || 1, tallQ.matches ? 2 : 1.75, Math.sqrt(4.2e6 / (W * H))) * quality;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    const bw = arrBox.offsetWidth, bh = arrBox.offsetHeight, s = Math.max(bw / data.w, bh / data.h), [px, py] = getComputedStyle(arrImg).objectPosition.split(' ').map(v => parseFloat(v) / 100);
    G = { s, ox: arrBox.offsetLeft + (bw - data.w * s) * px, oy: arrBox.offsetTop + (bh - data.h * s) * py };
  };

  // ---------- frame ----------
  let P = null, tex = null, ready = false, shown = -1, raf = 0, then = 0, slow = 0;
  const target = () => { const top = -hero.getBoundingClientRect().top, run = hero.offsetHeight - innerHeight; return clamp(top <= run ? top / run * RELEASE : RELEASE + (top - run) / (innerHeight * TAIL) * (1 - RELEASE)); };
  const draw = p => {
    gl.viewport(0, 0, canvas.width, canvas.height); gl.clearColor(.03, .055, .043, 1); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND);
    gl.activeTexture(gl.TEXTURE0);
    const use = q => { gl.useProgram(q.p); gl.uniform1f(q.u.uP, p); gl.uniform2f(q.u.uStage, W, H); gl.uniform4f(q.u.uView, G.s, G.ox, G.oy, 1 + .05 * span(p, .1, 1)); return q.u; };
    const puffs = q => { const u = use(P.puff); gl.uniform1f(u.uGain, 1); gl.bindTexture(gl.TEXTURE_2D, tex.puffs); gl.bindVertexArray(q.vao); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, q.n); };
    let u = use(P.table); gl.uniform1f(u.uDim, 1 - .5 * span(p, .22, .5) + .3 * span(p, .72, 1)); gl.disable(gl.BLEND); gl.bindVertexArray(null); gl.bindTexture(gl.TEXTURE_2D, tex.after); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.enable(gl.BLEND);
    const powder = p > .28;
    if (powder) puffs(G3.behind);
    if (p < .75) { // every shard has gone by then
      u = use(P.shard); gl.uniform1i(u.uTex, 0); gl.uniform1i(u.uShards, 1); gl.uniform1f(u.uPx, 1 / (G.s * dpr)); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, G3.tex); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex.spices);
      gl.enable(gl.CULL_FACE); gl.frontFace(gl.CW); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.bindVertexArray(G3.vao); gl.drawElements(gl.TRIANGLES, G3.n, gl.UNSIGNED_INT, 0); gl.disable(gl.CULL_FACE);
    }
    if (powder) puffs(G3.front);
    if (p > .2) { u = use(P.grain); gl.uniform1f(u.uDpr, dpr * clamp(G.s, .75, 1.3)); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.bindVertexArray(G3.grains.vao); gl.drawArrays(gl.POINTS, 0, G3.grains.n); }
  };
  const render = p => {
    shown = p; foot.style.opacity = (1 - span(p, 0, .13)).toFixed(3);
    if (ready) draw(p);
    let cracked = 0, broken = 0, powder = 0; const n = ready ? G3.shards.length / 3 : 0; for (let i = 0; i < n; i++) { cracked += p > G3.shards[i * 3]; broken += p > G3.shards[i * 3 + 1]; powder += p > G3.shards[i * 3 + 2]; }
    hero.scene = { p, ready, shards: n, cracked: n ? cracked / n : 0, broken: n ? broken / n : 0, powder: n ? powder / n : 0 }; // shares of the shards, read by the tests
  };
  // the picture follows the scroll position closely, easing over the steps of a mouse wheel; it rests as soon as it has caught up
  const tick = now => {
    raf = 0; const t = target(), dt = Math.min(64, then ? now - then : 16); if (hero.getBoundingClientRect().bottom < -40) { then = 0; if (shown !== t) render(t); return; }
    if (then && dt > 40 && ready && shown > .2) { if (++slow > 14 && quality > .6) { quality *= .8; slow = 0; measure(); } } else slow = Math.max(0, slow - .25); // a slow device gets fewer pixels
    const next = shown < 0 || Math.abs(t - shown) < .0006 ? t : mix(shown, t, 1 - Math.exp(-dt / 65));
    if (next !== shown) render(next);
    if (next !== t) { then = now; raf = requestAnimationFrame(tick); } else then = 0;
  };
  const ask = () => { if (!raf) raf = requestAnimationFrame(tick); };
  addEventListener('scroll', ask, { passive: true });
  addEventListener('resize', () => { measure(); render(target()); });
  calm.addEventListener?.('change', () => location.reload());
  canvas.addEventListener('webglcontextlost', () => { ready = false; hero.classList.remove('is-split'); }); // back to the photograph
  measure(); render(target());

  // The cut-outs load after the page itself, so only the photograph competes for the first screen; the canvas takes over
  // from the photograph once its opening fade has finished (at p = 0 they are the same picture).
  const loadImg = src => new Promise((res, rej) => { const i = new Image(); i.decoding = 'async'; i.onload = () => res(i); i.onerror = rej; i.src = src; });
  const intro = new Promise(r => { if (!arrImg.getAnimations || !arrImg.getAnimations().length) return r(); Promise.all(arrImg.getAnimations().map(a => a.finished)).then(r, r); setTimeout(r, 2200); });
  const start = async () => {
    const base = arrImg.currentSrc ? arrImg.currentSrc.replace(/sh-arrangement-\d+\.webp.*$/, '') : 'assets/hero/';
    try {
      const [spices, after, puffs] = await Promise.all(['spices', 'after', 'puffs'].map(n => loadImg(`${base}sh-${n}.webp`)));
      P = Object.fromEntries(Object.entries(PROG).map(([k, v]) => [k, build(v)])); breakUp(spices, tallQ.matches); tex = { spices: texture(spices), after: texture(after), puffs: texture(puffs) };
      await intro; ready = true; measure(); render(target()); requestAnimationFrame(() => hero.classList.add('is-split'));
    } catch (e) { hero.classList.remove('is-scroll'); console.warn('Hero: showing the photograph.', e); }
  };
  if (document.readyState === 'complete') setTimeout(start, 150); else addEventListener('load', () => setTimeout(start, 150), { once: true });
})();
