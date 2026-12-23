/* Photo hero (Home and Private Label): a camera moving slowly over a still life.
   One photograph (or several chapters, if more are configured). Each is a photograph lit by a moving key light, with a depth map for parallax.
   A few single spices drift past the lens. If any of this is unavailable, the still picture stays. */
(() => {
  'use strict';
  const hero = document.querySelector('[data-spices]'); if (!hero) return;
  const cfg = JSON.parse(hero.dataset.spices), canvas = hero.querySelector('.chero__canvas'), toggle = hero.querySelector('[data-motion-toggle]');
  const tabs = [...hero.querySelectorAll('[data-spice]')], now = hero.querySelector('.chero__now');
  const calm = matchMedia('(prefers-reduced-motion: reduce)'), net = navigator.connection;
  const giveUp = () => { // the still picture, for the shape of this screen
    hero.classList.remove('is-live'); hero.classList.add('is-still'); toggle.hidden = true; if (hero.querySelector('.chero__still')) return;
    const p = document.createElement('picture'), s = document.createElement('source'), i = new Image(); s.media = cfg.still.media; s.srcset = cfg.base + cfg.still.tall; i.className = 'chero__still'; i.alt = ''; p.append(s, i); i.src = cfg.base + cfg.still.wide; canvas.before(p);
  };
  if (net && (net.saveData || /(^|-)2g$/.test(net.effectiveType || ''))) return giveUp();
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'high-performance' });
  if (!gl) return giveUp();

  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t;
  const smooth = t => (t = clamp(t), t * t * (3 - 2 * t)), out = t => 1 - (1 - clamp(t)) ** 3, inn = t => clamp(t) ** 2.4;

  /* ---------------------------------------------------------------- shaders */
  const LIGHT = `
  uniform vec2 uLight; uniform float uReach, uExp;
  float key(vec2 p){ vec2 d=(p-uLight)/uReach; return exp(-dot(d,d)); }`;
  const VS_FULL = `#version 300 es
  void main(){ vec2 p=vec2((gl_VertexID<<1)&2, gl_VertexID&2); gl_Position=vec4(p*2.-1.,0.,1.); }`;
  const FS_PLATE = `#version 300 es
  precision highp float; uniform sampler2D uTex, uDepth; uniform vec2 uRes, uAt, uFocal, uPar, uEdge; uniform float uWidth, uAspect, uRot, uFlip, uBlur, uTexW, uSeed, uAmb; out vec4 o;
  ${LIGHT}
  vec2 rot(vec2 v,float a){ float c=cos(a),s=sin(a); return vec2(c*v.x+s*v.y,-s*v.x+c*v.y); }
  float lum(vec3 c){ return dot(c,vec3(.3,.59,.11)); }
  float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
  void main(){
    vec2 p=vec2(gl_FragCoord.x,uRes.y-gl_FragCoord.y), q=rot(p-uAt,uRot)/uWidth; q.x*=uFlip;
    vec2 uv=uFocal+q*vec2(1.,uAspect);
    float d=texture(uDepth,uv).r; uv+=(d-.45)*uPar*vec2(1.,uAspect);
    vec2 e=smoothstep(vec2(0.),uEdge,uv)*smoothstep(vec2(0.),uEdge,1.-uv); float edge=e.x*e.y;
    if(edge<=0.){ o=vec4(0.); return; }
    float base=max(0.,log2(uTexW/uWidth)), r=uBlur*(1.3-.6*d); vec3 c;
    if(r<.6) c=textureLod(uTex,uv,max(0.,base-.35)).rgb;
    else { float l=base+log2(max(1.,r*.55)); vec2 s=r/uWidth*vec2(1.,uAspect); c=textureLod(uTex,uv,l).rgb; float w=1.;
      for(int i=0;i<11;i++){ float a=float(i)*2.39996, k=sqrt((float(i)+.5)/11.); c+=textureLod(uTex,uv+s*k*vec2(cos(a),sin(a)),l).rgb; w+=1.; } c/=w; }
    // raking light: the picture's own texture answers the direction of the lamp
    float lod=base+1.6, t=3.2/uWidth; vec2 dir=normalize(uLight-p+.001), uvd=rot(dir,uRot); uvd.x*=uFlip;
    float g=lum(textureLod(uTex,uv,lod).rgb)-lum(textureLod(uTex,uv+uvd*t*vec2(1.,uAspect),lod).rgb);
    float k=key(p);
    vec3 lit=c*(uAmb+k*uExp*(1.+clamp(g*3.2,-.35,.5))*(.62+.62*d));
    lit+=pow(c,vec3(2.6))*vec3(1.,.78,.46)*k*k*uExp*.45;
    float m=max(lit.r,max(lit.g,lit.b)); lit*=(1.-exp(-m*1.3))/max(m,.001)*.96; lit=mix(lit,vec3(lum(lit))*vec3(1.08,1.,.84),.16); lit=pow(max(lit,0.),vec3(1.18,1.13,1.15));
    lit*=edge; lit+=(hash(p+uSeed)-.5)*.014*step(.001,uExp);
    o=vec4(max(lit,0.),1.);
  }`;
  const VS_FLOAT = `#version 300 es
  uniform vec2 uRes, uPos; uniform vec3 uRot; uniform float uSize; out vec2 vUv, vP;
  void main(){
    vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1); vUv=c; vec3 v=vec3(c-.5,0.);
    float a=cos(uRot.z),b=sin(uRot.z); v.xy=vec2(a*v.x-b*v.y,b*v.x+a*v.y);
    a=cos(uRot.x);b=sin(uRot.x); v.yz=vec2(a*v.y-b*v.z,b*v.y+a*v.z);
    a=cos(uRot.y);b=sin(uRot.y); v.xz=vec2(a*v.x+b*v.z,-b*v.x+a*v.z);
    vec2 p=uPos+v.xy*uSize/(1.+v.z*.55); vP=p;
    gl_Position=vec4(p.x/uRes.x*2.-1.,1.-p.y/uRes.y*2.,0.,1.); }`;
  const FS_FLOAT = `#version 300 es
  precision highp float; in vec2 vUv, vP; uniform sampler2D uTex; uniform float uBlur, uSize, uAlpha, uTexW; out vec4 o;
  ${LIGHT}
  void main(){
    float base=max(0.,log2(uTexW/uSize)); vec4 c;
    if(uBlur<.8) c=textureLod(uTex,vUv,max(0.,base-.3));
    else { float l=base+log2(max(1.,uBlur*.5)), s=uBlur/uSize; c=textureLod(uTex,vUv,l); for(int i=0;i<12;i++){ float a=float(i)*2.39996,k=sqrt((float(i)+.5)/12.); c+=textureLod(uTex,vUv+s*k*vec2(cos(a),sin(a)),l); } c/=13.; }
    float k=key(vP); vec3 lit=c.rgb*vec3(1.,.93,.82)*(.05+k*uExp*.95);
    o=vec4(lit,c.a)*uAlpha;
  }`;
  const VS_DUST = `#version 300 es
  layout(location=0) in vec4 a; uniform vec2 uRes; uniform float uT, uPx, uDrift; out float vA; ${LIGHT}
  void main(){ vec2 p=vec2(fract(a.x+uT*.006*(a.w-.3)+sin(uT*.21+a.z*40.)*.008), fract(a.y+uT*.009*(.4+a.w)-uDrift*(.2+a.w)))*uRes;
    vA=key(p)*uExp*(.35+.65*a.w)*(.6+.4*sin(uT*.9+a.z*60.)); gl_PointSize=uPx*(1.4+a.z*a.z*5.); gl_Position=vec4(p.x/uRes.x*2.-1.,1.-p.y/uRes.y*2.,0.,1.); }`;
  const FS_DUST = `#version 300 es
  precision mediump float; in float vA; out vec4 o; void main(){ float d=length(gl_PointCoord-.5)*2.; float a=smoothstep(1.,.0,d)*vA*.5; o=vec4(vec3(1.,.8,.48)*a,0.); }`;
  const program = (vs, fs) => {
    const p = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); gl.attachShader(p, h); }
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || 'shader');
    const u = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name] = gl.getUniformLocation(p, a.name); }
    return { p, u };
  };
  let P, F, D;
  const vao = gl.createVertexArray(), dustVao = gl.createVertexArray(), DUST = 60;
  let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  gl.bindVertexArray(dustVao); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, Float32Array.from({ length: DUST * 4 }, rnd), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);

  /* --------------------------------------------------------------- pictures */
  const tall = () => matchMedia("(max-width: 900px) and (max-aspect-ratio: 4/5)").matches; // same test as the portrait CSS
  const texture = async (url, premultiply) => {
    const img = new Image(); img.src = cfg.base + url; await img.decode();
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, !!premultiply);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img); gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return { t, w: img.naturalWidth, h: img.naturalHeight };
  };
  const plates = [];
  const plate = i => plates[i] ||= Promise.all([texture(`${cfg.spices[i].file}-${cfg.spices[i].widths[tall() ? 0 : 1]}.webp`), texture(`${cfg.spices[i].file}-depth.webp`)]).then(([tex, depth]) => (plates[i].ready = { tex, depth }));
  const floats = [];

  /* ------------------------------------------------------------ composition */
  // at: where the spice sits on screen. focal: the matching point in the photograph.
  // width: photograph width. rot in radians. reach: radius of the light.
  const compose = (i, w, h) => {
    const s = cfg.spices[i], T = tall(), v = T ? s.tall : s.wide, u = T ? Math.min(w, h * .62) : v.cover ? Math.max(w, h * s.aspect) : Math.max(h * 1.45, w * .82); // cover: the plate fills the frame
    return { at: [v.at[0] * w, (v.at[1] - (T && w / h > .53 && w / dpr < 480 ? .05 : 0)) * h], focal: v.focal, width: v.width * u, rot: (v.rot || 0) * Math.PI / 180, flip: v.flip ? -1 : 1, reach: (v.reach || 1) * (T ? Math.min(w * .78, h * .42) : Math.min(w * .44, h * .82)), light: [.16, -.2], unit: T ? w : h };
  };

  /* ----------------------------------------------------------------- render */
  let W = 0, H = 0, dpr = 1, quality = 1;
  const size = () => { dpr = Math.min(devicePixelRatio || 1, 2, Math.sqrt(5.6e6 / Math.max(1, hero.clientWidth * hero.clientHeight))) * quality; /* sharp on high-density screens, within a pixel budget */ W = Math.round(hero.clientWidth * dpr); H = Math.round(hero.clientHeight * dpr); if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; } };
  const S = { t: 0, cur: 0, prev: -1, since: 0, change: 9, intro: 9, travel: 0, px: 0, py: 0, tx: 0, ty: 0, scroll: 0 };
  const HOLD = 7.6, CHANGE = 2.1, INTRO = 3.2;
  let paused = false, onScreen = true, ready = false, raf = 0, last = 0;
  try { paused = sessionStorage.getItem('m-paused') === '1'; } catch { /* private mode */ }

  const drawPlate = (i, zoom, blur, exp, age, sweep) => {
    const A = plates[i]?.ready; if (!A || exp <= .002) return;
    const c = compose(i, W, H), { p, u } = P; gl.useProgram(p); gl.bindVertexArray(vao);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, A.tex.t); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, A.depth.t); gl.uniform1i(u.uTex, 0); gl.uniform1i(u.uDepth, 1);
    const L = light(c, age, sweep);
    gl.uniform2f(u.uEdge, ...((tall() ? cfg.spices[i].tall : cfg.spices[i].wide).edge || cfg.spices[i].edge || [.2, .16])); gl.uniform2f(u.uRes, W, H); const dr = (cfg.spices[i].drift || 0) * c.unit * (1 - smooth(Math.min(1, age / 26))); // a slow camera track that settles on the composition
    gl.uniform2f(u.uAt, c.at[0] + dr - S.px * W * .006, c.at[1] - S.py * H * .006 + S.scroll * H * .1); gl.uniform2f(u.uFocal, ...c.focal);
    gl.uniform2f(u.uPar, (S.px * .012 + Math.sin(age * .32 + i) * .011) * c.flip, S.py * .01 + Math.cos(age * .27 + i) * .008);
    gl.uniform1f(u.uWidth, c.width * zoom); gl.uniform1f(u.uAspect, A.tex.w / A.tex.h); gl.uniform1f(u.uRot, c.rot + Math.sin(age * .17) * .03); gl.uniform1f(u.uFlip, c.flip); gl.uniform1f(u.uBlur, blur * c.unit * .03); gl.uniform1f(u.uTexW, A.tex.w); gl.uniform1f(u.uSeed, S.t % 7); gl.uniform1f(u.uAmb, .05 * Math.min(1, exp));
    gl.uniform2f(u.uLight, ...L); gl.uniform1f(u.uReach, c.reach); gl.uniform1f(u.uExp, exp * 1.5 * (cfg.spices[i].light || 1));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  // the lamp comes in from the upper right and travels slowly across the spice
  const light = (c, age, sweep) => { const a = age * .2; return [c.at[0] + (c.light[0] + Math.cos(a) * .12) * c.reach + (1 - sweep) * c.reach * .855 + S.px * W * .02, c.at[1] + (c.light[1] + Math.sin(a) * .08) * c.reach - (1 - sweep) * c.reach * 1.1 + S.py * H * .02]; };
  const draw = () => {
    gl.viewport(0, 0, W, H); gl.clearColor(...(cfg.clear || [.051, .035, .024]), 1); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    const I = S.intro / INTRO, x = S.change / CHANGE, dim = 1 - S.scroll * .75, push = 1 + (cfg.spices[S.cur].push || 0) * smooth(S.since / 32), settle = (1 + .07 * Math.exp(-S.since * .22)) * push;
    const inT = smooth((x - .22) / .78), introZoom = I < 1 ? 1 + .85 * (1 - out(I)) : 1;
    if (S.prev >= 0 && x < .8) drawPlate(S.prev, 1.0 + .42 * inn(x / .8), 1.15 * inn(x / .7), (1 - smooth(x / .74)) * dim, S.sincePrev + S.change, 1);
    drawPlate(S.cur, (settle + (x < 1 ? .3 * (1 - out(x)) : 0)) * introZoom * (1 + S.scroll * .22), (x < 1 ? 1.1 * (1 - inT) : 0) + (I < 1 ? .9 * (1 - smooth(I / .75)) : 0) + S.scroll * .5, (x < 1 ? inT : 1) * smooth(I / .62) * dim, S.since, Math.min(smooth(x), smooth(I * 1.15)));

    const T = tall(), c = compose(S.cur, W, H), L = light(c, S.since, smooth(I)), vis = smooth((I - .3) / .6) * dim, Lx = [L[0], L[1]];
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.useProgram(F.p); gl.bindVertexArray(vao); gl.activeTexture(gl.TEXTURE0); gl.uniform1i(F.u.uTex, 0); gl.uniform2f(F.u.uRes, W, H); gl.uniform2f(F.u.uLight, ...Lx); gl.uniform1f(F.u.uReach, c.reach * 1.5); gl.uniform1f(F.u.uExp, 1.05 * vis);
    // each piece rises out of the shadow below the frame and leaves above it: solid, never a ghost.
    // During a change of spice the camera moves in, so they swell and hurry a little.
    const rush = x < 1 ? 1 + .3 * Math.sin(x * Math.PI) ** 2 : 1;
    for (const f of floats) {
      const u = (((f.phase + S.travel) % 1) + 1) % 1, d = f.size * (T ? Math.min(W * 1.5, H * .8) : H) * rush, sway = Math.sin(S.t * .3 + f.phase * 9) * .008;
      const X = (mix(f.from, f.to, u) + sway - (T ? 0 : S.px * (.006 + f.soft * .02))) * W, Y = mix(H * (T ? .62 : 1) + d * .6, -d * .6, u) - S.py * H * (.006 + f.soft * .02) - S.scroll * H * .3 * (1 + f.soft);
      const alpha = moving() ? clamp((performance.now() - f.born) / 600) : 1;
      gl.bindTexture(gl.TEXTURE_2D, f.tex.t); gl.uniform2f(F.u.uPos, X, Y); gl.uniform3f(F.u.uRot, Math.sin(S.t * .23 * f.spin + f.phase * 7) * .55, Math.cos(S.t * .19 * f.spin + f.phase * 5) * .6, f.phase * 6.28 + S.t * .07 * f.spin);
      gl.uniform1f(F.u.uSize, d); gl.uniform1f(F.u.uBlur, f.soft * (T ? W * .03 : H * .022)); gl.uniform1f(F.u.uAlpha, alpha); gl.uniform1f(F.u.uTexW, f.tex.w);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    if (cfg.dust === false) return;
    gl.blendFunc(gl.ONE, gl.ONE); gl.useProgram(D.p); gl.bindVertexArray(dustVao); gl.uniform2f(D.u.uRes, W, H); gl.uniform1f(D.u.uT, S.t); gl.uniform1f(D.u.uPx, dpr); gl.uniform1f(D.u.uDrift, S.travel * .25); gl.uniform2f(D.u.uLight, ...Lx); gl.uniform1f(D.u.uReach, c.reach * 1.2); gl.uniform1f(D.u.uExp, vis);
    gl.drawArrays(gl.POINTS, 0, T ? 28 : DUST);
  };

  /* --------------------------------------------------------------- chapters */
  const label = i => { const s = cfg.spices[i]; tabs.forEach((b, k) => { if (k === i) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current'); }); if (now && now.dataset.i !== String(i)) { now.dataset.i = i; now.href = s.href; now.querySelector('b').textContent = s.name; now.querySelector('i').textContent = s.latin; if (now.animate && moving()) now.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 900, easing: 'cubic-bezier(.2,.7,.2,1)' }); } };
  const moving = () => !paused && !calm.matches;
  const many = cfg.spices.length > 1;
  let wanted = 0;
  const show = async i => {
    wanted = i; try { await plate(i); } catch { return; }
    if (wanted !== i || i === S.cur) return;
    S.prev = S.cur; S.sincePrev = S.since; S.cur = i; S.since = 0; S.change = moving() ? 0 : 9; S.intro = 9; label(i);
    if (!moving()) { S.since = 3; S.prev = -1; draw(); }
    if (many) plate((i + 1) % cfg.spices.length).catch(() => {}); // the next one is ready before it is needed
  };
  const running = () => ready && onScreen && moving() && !document.hidden;
  let slow = 0;
  const frame = ts => {
    raf = 0; if (!running()) return;
    const raw = (ts - last) / 1000, dt = clamp(raw, 0, .1); last = ts;
    if (raw > .034 && raw < .5) { if (++slow > 45 && quality > .5) { quality *= .75; slow = 0; size(); } } else slow = Math.max(0, slow - .5);
    S.t += dt; S.since += dt; S.change += dt; S.intro += dt; if (many) hero.style.setProperty('--p', clamp(S.since / HOLD).toFixed(3));
    const push = S.change < CHANGE ? Math.sin(clamp(S.change / CHANGE) * Math.PI) * .52 : 0; S.travel += dt * (.017 + push * .24);
    S.px += (S.tx - S.px) * Math.min(1, dt * 2.2); S.py += (S.ty - S.py) * Math.min(1, dt * 2.2);
    if (many && S.since > HOLD && wanted === S.cur) show((S.cur + 1) % cfg.spices.length);
    draw(); raf = requestAnimationFrame(frame);
  };
  const wake = () => { if (!raf && running()) { last = performance.now(); raf = requestAnimationFrame(frame); } };
  const still = () => { if (ready && !running()) { if (calm.matches) { S.intro = S.change = 9; S.prev = -1; S.since = Math.max(3, S.since); S.scroll = 0; } draw(); } };

  /* --------------------------------------------------------------- controls */
  const setPaused = v => { paused = v; document.documentElement.classList.toggle('motion-paused', v); toggle.setAttribute('aria-pressed', String(v)); toggle.setAttribute('aria-label', v ? 'Play motion' : 'Pause motion'); toggle.querySelector('span').textContent = v ? 'Play' : 'Pause'; try { sessionStorage.setItem('m-paused', v ? '1' : ''); } catch { /* private mode */ } dispatchEvent(new Event('motionchange')); wake(); };
  toggle.addEventListener('click', () => setPaused(!paused));
  tabs.forEach((b, i) => b.addEventListener('click', () => show(i)));
  if (matchMedia('(hover: hover) and (pointer: fine)').matches) hero.addEventListener('pointermove', e => { S.tx = e.clientX / innerWidth * 2 - 1; S.ty = e.clientY / innerHeight * 2 - 1; }, { passive: true });
  addEventListener('scroll', () => { if (!calm.matches) S.scroll = clamp(scrollY / hero.clientHeight); }, { passive: true });
  new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; wake(); }).observe(hero);
  let wasTall = tall(), rz; new ResizeObserver(() => { clearTimeout(rz); rz = setTimeout(async () => { if (!ready) return; size(); if (tall() !== wasTall) { wasTall = tall(); plates.length = 0; await Promise.all([plate(S.cur), pieces()]).catch(() => {}); } draw(); }, 90); }).observe(hero);
  document.addEventListener('visibilitychange', wake);
  calm.addEventListener('change', () => { toggle.hidden = calm.matches; still(); wake(); });
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); ready = false; giveUp(); });

  const pieces = async () => { const list = tall() ? cfg.floats.tall : cfg.floats.wide; if (!list.length) { floats.length = 0; return; } const tex = {}; await Promise.all([...new Set(list.map(f => f[0]))].map(async n => { tex[n] = await texture(`float-${n}.webp`, true); })); floats.length = 0; list.forEach(([n, from, to, size, soft, spin], k) => floats.push({ tex: tex[n], from, to, size, soft, spin, born: performance.now(), phase: (k * .618 + .12) % 1 })); };
  const start = async () => {
    // the words paint first; the scene is then prepared in small steps
    const step = () => new Promise(r => setTimeout(r, 0)); await document.fonts?.ready; await new Promise(r => { requestAnimationFrame(() => requestAnimationFrame(r)); setTimeout(r, 400); }); await step();
    try { P = program(VS_FULL, FS_PLATE); await step(); F = program(VS_FLOAT, FS_FLOAT); await step(); D = program(VS_DUST, FS_DUST); await step(); await plate(0); await step(); } catch { return giveUp(); }
    size(); let seen = false; try { seen = sessionStorage.getItem('m-intro') === '1'; sessionStorage.setItem('m-intro', '1'); } catch { /* private mode */ }
    if (moving() && !seen && scrollY < innerHeight * .4) S.intro = 0; else S.since = 3;
    ready = true; toggle.hidden = calm.matches; if (paused) setPaused(true); label(0); draw(); hero.classList.add('is-live'); wake();
    setTimeout(() => pieces().then(still, () => {}), 500); if (many) setTimeout(() => plate(1).catch(() => {}), 1800);
  };
  start();
  hero.scene = { S, draw, plate, label, stop: () => { onScreen = false; } }; // used by the still and the checks
})();
