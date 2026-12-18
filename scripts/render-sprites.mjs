// Renders the transparent spice "object" sprites used by the animated scenes.
// Each sprite is drawn as a shaded SVG (gradients + turbulence bump lighting)
// and rasterised to WebP with alpha, so the browser only animates cheap bitmaps.
//
// Usage (one-off, needs sharp):  npm i --no-save sharp && node scripts/render-sprites.mjs
import sharp from 'sharp';
import { mkdirSync } from 'node:fs';

const OUT = new URL('../assets/img/sprites/', import.meta.url).pathname;
mkdirSync(OUT, { recursive: true });

const texture = (id, freq, scale, light = '#fff6e0', az = 225, el = 48, surf = 1.6) => `
  <filter id="${id}" x="-10%" y="-10%" width="120%" height="120%" color-interpolation-filters="sRGB">
    <feTurbulence type="fractalNoise" baseFrequency="${freq}" numOctaves="4" seed="7" result="n"/>
    <feDiffuseLighting in="n" surfaceScale="${surf}" lighting-color="${light}" result="l"><feDistantLight azimuth="${az}" elevation="${el}"/></feDiffuseLighting>
    <feComposite in="l" in2="SourceGraphic" operator="in" result="lc"/>
    <feBlend in="SourceGraphic" in2="lc" mode="multiply" result="m"/>
    <feComposite in="m" in2="SourceAlpha" operator="in"/>
  </filter>`;

const sprites = {
  // ---- green cardamom pod (horizontal), 3-ridged ovoid with a stem stub
  cardamom: { w: 400, h: 230, svg: `
    <defs>
      <linearGradient id="g" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#c9d58a"/><stop offset=".3" stop-color="#9fb357"/>
        <stop offset=".66" stop-color="#768b34"/><stop offset="1" stop-color="#46561c"/>
      </linearGradient>
      <linearGradient id="len" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stop-color="#3d4a17" stop-opacity=".55"/><stop offset=".25" stop-color="#3d4a17" stop-opacity="0"/>
        <stop offset=".8" stop-color="#3d4a17" stop-opacity="0"/><stop offset="1" stop-color="#3d4a17" stop-opacity=".5"/>
      </linearGradient>
      <radialGradient id="hl" cx=".45" cy=".32" r=".5"><stop offset="0" stop-color="#f2f6d2" stop-opacity=".6"/><stop offset="1" stop-color="#f2f6d2" stop-opacity="0"/></radialGradient>
      ${texture('t', '.006 .05', 2, '#fffbe8', 250, 60, 1.2)}
      <clipPath id="pod"><path id="shape" d="M36 118 C 40 58, 110 30, 200 30 C 290 30, 350 62, 372 112 C 352 166, 292 198, 200 198 C 108 198, 34 172, 36 118 Z"/></clipPath>
    </defs>
    <g clip-path="url(#pod)">
      <rect width="400" height="230" fill="url(#g)" filter="url(#t)"/>
      <rect width="400" height="230" fill="url(#len)"/>
      <path d="M36 92 C 110 64, 290 60, 372 104" fill="none" stroke="#56691f" stroke-width="7" stroke-opacity=".38"/>
      <path d="M36 92 C 110 64, 290 60, 372 104" fill="none" stroke="#e6edb8" stroke-width="2" stroke-opacity=".45" transform="translate(0 -5)"/>
      <path d="M36 142 C 110 166, 290 166, 372 120" fill="none" stroke="#34420f" stroke-width="7" stroke-opacity=".42"/>
      <ellipse cx="190" cy="66" rx="120" ry="26" fill="url(#hl)"/>
    </g>
    <path d="M36 118 C 40 58, 110 30, 200 30 C 290 30, 350 62, 372 112 C 352 166, 292 198, 200 198 C 108 198, 34 172, 36 118 Z" fill="none" stroke="#3a4713" stroke-opacity=".5" stroke-width="2"/>
    <path d="M38 114 C 26 110, 14 112, 8 116 C 14 122, 26 122, 38 120 Z" fill="#8a7a44"/>
    <path d="M372 112 L 392 110 L 372 116 Z" fill="#5b6c22"/>` },

  // ---- black peppercorn: wrinkled sphere
  peppercorn: { w: 200, h: 200, svg: `
    <defs>
      <radialGradient id="g" cx=".36" cy=".32" r=".75"><stop offset="0" stop-color="#6e4b34"/><stop offset=".45" stop-color="#3a261a"/><stop offset="1" stop-color="#120b07"/></radialGradient>
      <radialGradient id="sp" cx=".33" cy=".28" r=".22"><stop offset="0" stop-color="#fff2dc" stop-opacity=".55"/><stop offset="1" stop-color="#fff2dc" stop-opacity="0"/></radialGradient>
      <filter id="t" x="-5%" y="-5%" width="110%" height="110%">
        <feTurbulence type="turbulence" baseFrequency=".055" numOctaves="3" seed="3" result="n"/>
        <feDiffuseLighting in="n" surfaceScale="5" lighting-color="#ffe9cc" result="l"><feDistantLight azimuth="225" elevation="40"/></feDiffuseLighting>
        <feBlend in="SourceGraphic" in2="l" mode="multiply" result="m"/>
        <feComposite in="m" in2="SourceAlpha" operator="in"/>
      </filter>
    </defs>
    <circle cx="100" cy="100" r="88" fill="url(#g)" filter="url(#t)"/>
    <circle cx="100" cy="100" r="88" fill="url(#sp)"/>
    <circle cx="100" cy="100" r="87" fill="none" stroke="#000" stroke-opacity=".35" stroke-width="3"/>` },

  // ---- cinnamon / cassia quill: rolled bark cylinder with spiral end
  cinnamon: { w: 640, h: 120, svg: `
    <defs>
      <linearGradient id="g" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#7a3a19"/><stop offset=".2" stop-color="#b8693a"/><stop offset=".42" stop-color="#d79661"/>
        <stop offset=".6" stop-color="#bd7442"/><stop offset=".86" stop-color="#83411e"/><stop offset="1" stop-color="#55260f"/>
      </linearGradient>
      ${texture('t', '.003 .22', 3, '#fff0dc', 265, 52, 2)}
    </defs>
    <path d="M30 26 L596 22 Q608 60 596 98 L30 94 Q22 60 30 26 Z" fill="url(#g)" filter="url(#t)"/>
    <path d="M40 46 C 200 40, 420 44, 590 38" stroke="#4a210c" stroke-opacity=".55" stroke-width="2.2" fill="none"/>
    <path d="M40 48 C 200 42, 420 46, 590 40" stroke="#eab384" stroke-opacity=".35" stroke-width="1.2" fill="none" transform="translate(0 3)"/>
    <path d="M30 26 L596 22" stroke="#f0b98a" stroke-opacity=".35" stroke-width="1.5"/>
    <ellipse cx="598" cy="60" rx="15" ry="38" fill="#4a210c"/>
    <path d="M598 24 C 618 34, 618 88, 598 97 C 582 90, 582 40, 600 42 C 610 50, 610 78, 598 82 C 590 78, 592 58, 600 58" fill="none" stroke="#d58f58" stroke-width="5" stroke-linecap="round"/>
    <path d="M598 24 C 618 34, 618 88, 598 97" fill="none" stroke="#8a4520" stroke-width="2"/>
    <ellipse cx="30" cy="60" rx="9" ry="34" fill="#3d1a08" opacity=".6"/>` },

  // ---- clove: tapered stem, four sepals and a round bud
  clove: { w: 180, h: 360, svg: `
    <defs>
      <linearGradient id="s" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#3a1d10"/><stop offset=".45" stop-color="#7d4426"/><stop offset="1" stop-color="#2d150b"/></linearGradient>
      <radialGradient id="b" cx=".38" cy=".32" r=".7"><stop offset="0" stop-color="#a7643a"/><stop offset=".55" stop-color="#6a361c"/><stop offset="1" stop-color="#2e160b"/></radialGradient>
      ${texture('t', '.03 .06', 2, '#ffe6cc', 230, 50, 2.4)}
    </defs>
    <g filter="url(#t)">
      <path d="M78 128 L102 128 L96 330 Q90 346 84 330 Z" fill="url(#s)"/>
      <path d="M90 150 C 60 140, 38 112, 30 82 C 54 96, 70 112, 90 124 C 110 112, 126 96, 150 82 C 142 112, 120 140, 90 150 Z" fill="#5b2e17" stroke="#341a0c" stroke-width="3" stroke-linejoin="round"/>
      <circle cx="90" cy="86" r="38" fill="url(#b)"/>
      <path d="M60 104 C 50 84, 52 64, 62 54 M120 104 C 130 84, 128 64, 118 54" stroke="#3a1c0e" stroke-width="5" fill="none" stroke-linecap="round"/>
    </g>
    <circle cx="78" cy="72" r="12" fill="#fff" opacity=".12"/>` },

  // ---- star anise: eight boat-shaped carpels with glossy seeds
  'star-anise': { w: 320, h: 320, svg: (() => {
    let petals = '';
    for (let i = 0; i < 8; i++) {
      const a = i * 45 + (i % 2 ? 4 : -3);
      const len = 128 + (i % 3) * 6;
      petals += `<g transform="rotate(${a} 160 160)">
        <path d="M160 160 C 140 140, 146 ${160 - len * .6}, 160 ${160 - len} C 174 ${160 - len * .6}, 180 140, 160 160 Z" fill="url(#p)" stroke="#3b180b" stroke-width="2.5"/>
        <path d="M160 152 C 154 ${160 - len * .45}, 156 ${160 - len * .75}, 160 ${160 - len * .9} C 164 ${160 - len * .75}, 166 ${160 - len * .45}, 160 152 Z" fill="#2a1007" opacity=".8"/>
        <ellipse cx="160" cy="${160 - len * .48}" rx="7" ry="13" fill="url(#seed)"/>
      </g>`;
    }
    return `<defs>
      <linearGradient id="p" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#5a260f"/><stop offset=".5" stop-color="#9c4f26"/><stop offset="1" stop-color="#4a1e0b"/></linearGradient>
      <radialGradient id="seed" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#e8b27a"/><stop offset=".5" stop-color="#a5612f"/><stop offset="1" stop-color="#5a2a10"/></radialGradient>
      ${texture('t', '.02 .05', 2, '#ffe9d2', 220, 52, 2.4)}
    </defs><g filter="url(#t)">${petals}<circle cx="160" cy="160" r="14" fill="#4a1e0b"/></g>`;
  })() },

  // ---- woven basket, back layer (inner wall seen through the opening)
  'basket-back': { w: 1000, h: 640, svg: basket('back') },
  // ---- woven basket, front layer (front wall + rim), drawn over the pods
  'basket-front': { w: 1000, h: 640, svg: basket('front') },
};

function basket(layer) {
  // opening ellipse: centre (500,190) rx 420 ry 92 ; body tapers to bottom at y≈600
  const weave = (dark) => {
    let rows = '';
    for (let r = 0; r < 16; r++) {
      const y = 180 + r * 27;
      for (let c = -1; c < 40; c++) {
        const x = c * 28 + (r % 2 ? 14 : 0) - 14;
        rows += `<rect x="${x * 2}" y="${y}" width="50" height="22" rx="10" fill="url(#${dark ? 'wd' : 'w'})"/>`;
      }
    }
    // vertical stakes
    for (let c = 0; c < 40; c++) rows += `<rect x="${c * 56 + 22}" y="170" width="8" height="460" rx="4" fill="#3d2410" opacity=".7"/>`;
    return rows;
  };
  const defs = `<defs>
    <linearGradient id="w" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e2b877"/><stop offset=".5" stop-color="#c08a4a"/><stop offset="1" stop-color="#8a5a28"/></linearGradient>
    <linearGradient id="wd" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6e4a22"/><stop offset="1" stop-color="#3b2510"/></linearGradient>
    <linearGradient id="shade" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#1c1006" stop-opacity=".7"/><stop offset=".22" stop-color="#1c1006" stop-opacity="0"/><stop offset=".72" stop-color="#1c1006" stop-opacity="0"/><stop offset="1" stop-color="#1c1006" stop-opacity=".75"/></linearGradient>
    <linearGradient id="vshade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1c1006" stop-opacity=".0"/><stop offset="1" stop-color="#1c1006" stop-opacity=".55"/></linearGradient>
    <linearGradient id="rim" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f0cb8c"/><stop offset=".5" stop-color="#b98142"/><stop offset="1" stop-color="#6b4218"/></linearGradient>
    <clipPath id="body"><path d="M80 190 A420 92 0 0 0 920 190 L842 560 Q500 650 158 560 Z"/></clipPath>
    <clipPath id="inner"><ellipse cx="500" cy="190" rx="410" ry="86"/></clipPath>
    ${texture('t', '.03 .08', 2, '#fff1dc', 235, 55, 1.8)}
  </defs>`;
  if (layer === 'back') {
    return `${defs}<g clip-path="url(#inner)" filter="url(#t)">
      <rect x="0" y="90" width="1000" height="220" fill="#5a3a1a"/>
      <g transform="translate(0 -95) scale(1 .7)">${weave(true)}</g>
      <ellipse cx="500" cy="250" rx="400" ry="90" fill="#1c1006" opacity=".55"/>
    </g>
    <path d="M80 190 A420 92 0 0 1 920 190" fill="none" stroke="url(#rim)" stroke-width="26" stroke-linecap="round" filter="url(#t)"/>
    <path d="M80 190 A420 92 0 0 1 920 190" fill="none" stroke="#5a3712" stroke-width="26" stroke-dasharray="7 15" stroke-opacity=".5"/>`;
  }
  return `${defs}
    <ellipse cx="500" cy="602" rx="360" ry="30" fill="#000" opacity=".28" filter="url(#blur)"/>
    <g clip-path="url(#body)" filter="url(#t)">
      <rect x="0" y="100" width="1000" height="560" fill="#9a6a33"/>
      ${weave(false)}
      <rect x="0" y="100" width="1000" height="560" fill="url(#shade)"/>
      <rect x="0" y="100" width="1000" height="560" fill="url(#vshade)"/>
    </g>
    <path d="M80 190 A420 92 0 0 0 920 190" fill="none" stroke="url(#rim)" stroke-width="30" stroke-linecap="round" filter="url(#t)"/>
    <path d="M80 190 A420 92 0 0 0 920 190" fill="none" stroke="#5a3712" stroke-width="30" stroke-dasharray="7 15" stroke-opacity=".55"/>
    <path d="M94 186 A406 86 0 0 0 906 186" fill="none" stroke="#fff3d6" stroke-opacity=".35" stroke-width="3"/>
    <defs><filter id="blur"><feGaussianBlur stdDeviation="14"/></filter></defs>`;
}

for (const [name, s] of Object.entries(sprites)) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${s.w}" height="${s.h}" viewBox="0 0 ${s.w} ${s.h}">${s.svg}</svg>`;
  await sharp(Buffer.from(svg)).webp({ quality: 86, alphaQuality: 90, effort: 6 }).toFile(`${OUT}${name}.webp`);
  console.log('rendered', name);
}
