// Copied from ../../mahjong-kids/source/src/tiles/tiles.js (tile art), plus a canvas renderer for 翻翻卡.
// 小小麻將 — tile art (tile artist). Original vector tiles, viewBox 0 0 100 136.
// API: tileSVG(code, {hint}) · tileBackSVG() · tileEl(code, {width, back, hint})
// Design rules: the centre pattern dominates; counts use big, well spaced symbols;
// no <defs>/ids (many inline SVGs on one page must never clash).

const INK = '#3b2a20';
const FACE = '#fffaf0';
const SIDE = '#e3c288';
const SIDE_DARK = '#c99d5a';
const FONT = `'PingFang TC','Noto Sans TC','Noto Sans CJK TC','Heiti TC','Microsoft JhengHei',sans-serif`;

const C = {
  blue: '#2b7de0', blueD: '#1a4f9c', blueL: '#9cc8ff',
  green: '#21a35a', greenD: '#136b3a', greenL: '#9be3b4',
  red: '#e8463f', redD: '#a3221d', redL: '#ffb3ad',
  navy: '#1f3a78', gold: '#f5b301',
};
const PAL = { blue: [C.blue, C.blueD, C.blueL], green: [C.green, C.greenD, C.greenL], red: [C.red, C.redD, C.redL] };

// Face area (inside outline, above the 3D bottom edge): x 4..96, y 4..122, centre (50,63)
const CX = 50, CY = 63;

// Count accent for the hint badge (1..9)
const HINT_COL = ['', '#e8463f', '#f08a1c', '#e0b000', '#2fae66', '#2b9bd0', '#2b6fe0', '#7a55d6', '#d24fa8', '#8a5a3c'];

const f = (n) => +n.toFixed(2);

function body(inner) {
  return `<svg viewBox="0 0 100 136" xmlns="http://www.w3.org/2000/svg">`
    // 3D body / thickness (shows at bottom and a little on the right)
    + `<rect x="4" y="5" width="93" height="128" rx="14" fill="${SIDE}" stroke="${INK}" stroke-width="4.5"/>`
    + `<path d="M8 120 Q8 129 18 129 L84 129 Q93 129 93 120" fill="none" stroke="${SIDE_DARK}" stroke-width="3" stroke-linecap="round"/>`
    // face
    + `<rect x="4" y="4" width="90" height="119" rx="13" fill="${FACE}" stroke="${INK}" stroke-width="4.5"/>`
    // soft inner shading right/bottom + highlight top/left
    + `<path d="M88 14 L88 110 Q88 117 81 117 L16 117" fill="none" stroke="#f1e2c4" stroke-width="4" stroke-linecap="round"/>`
    + `<path d="M10 104 L10 20 Q10 10 20 10 L74 10" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".95"/>`
    + inner + `</svg>`;
}

// ---------- 筒 (dots) ----------
function dot(cx, cy, r, col) {
  const [m, d, l] = PAL[col];
  return `<g>`
    + `<circle cx="${f(cx)}" cy="${f(cy)}" r="${f(r)}" fill="${m}" stroke="${INK}" stroke-width="${f(Math.max(2, r * 0.16))}"/>`
    + `<circle cx="${f(cx)}" cy="${f(cy)}" r="${f(r * 0.66)}" fill="${FACE}"/>`
    + `<circle cx="${f(cx)}" cy="${f(cy)}" r="${f(r * 0.42)}" fill="${d}"/>`
    + `<circle cx="${f(cx)}" cy="${f(cy)}" r="${f(r * 0.17)}" fill="${l}"/>`
    + `<path d="M${f(cx - r * 0.72)} ${f(cy - r * 0.18)} A${f(r * 0.78)} ${f(r * 0.78)} 0 0 1 ${f(cx - r * 0.12)} ${f(cy - r * 0.75)}" fill="none" stroke="#fff" stroke-opacity=".7" stroke-width="${f(r * 0.13)}" stroke-linecap="round"/>`
    + `</g>`;
}

function bigDot() {
  // d1: decorative flower circle
  let petals = '';
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const x = CX + Math.cos(a) * 30, y = CY + Math.sin(a) * 30;
    petals += `<circle cx="${f(x)}" cy="${f(y)}" r="7.2" fill="${i % 2 ? C.blue : C.green}" stroke="${INK}" stroke-width="2"/>`;
  }
  return `<circle cx="${CX}" cy="${CY}" r="38" fill="${C.greenL}" stroke="${INK}" stroke-width="3"/>`
    + petals
    + `<circle cx="${CX}" cy="${CY}" r="23" fill="${C.red}" stroke="${INK}" stroke-width="3"/>`
    + `<circle cx="${CX}" cy="${CY}" r="16" fill="${FACE}"/>`
    + `<circle cx="${CX}" cy="${CY}" r="11" fill="${C.blue}"/>`
    + `<circle cx="${CX}" cy="${CY}" r="5" fill="${C.blueL}"/>`
    + `<path d="M${CX - 17} ${CY - 6} A18 18 0 0 1 ${CX - 6} ${CY - 17}" fill="none" stroke="#fff" stroke-opacity=".75" stroke-width="3" stroke-linecap="round"/>`;
}

const DOTS = {
  2: [[50, 36, 21, 'green'], [50, 91, 21, 'blue']],
  3: [[27, 30, 15.5, 'blue'], [49, 63, 15.5, 'red'], [71, 96, 15.5, 'green']],
  4: [[28, 37, 17, 'blue'], [72, 37, 17, 'green'], [28, 90, 17, 'green'], [72, 90, 17, 'blue']],
  5: [[26, 30, 15, 'blue'], [74, 30, 15, 'green'], [50, 63, 15, 'red'], [26, 96, 15, 'green'], [74, 96, 15, 'blue']],
  6: [[30, 26, 13.5, 'green'], [70, 26, 13.5, 'green'], [30, 70, 13.5, 'red'], [70, 70, 13.5, 'red'], [30, 100, 13.5, 'red'], [70, 100, 13.5, 'red']],
  7: [[25, 24, 11.5, 'green'], [49, 36, 11.5, 'green'], [73, 48, 11.5, 'green'], [31, 74, 12, 'red'], [69, 74, 12, 'red'], [31, 102, 12, 'red'], [69, 102, 12, 'red']],
  8: [[30, 24, 11.5, 'blue'], [70, 24, 11.5, 'blue'], [30, 50, 11.5, 'blue'], [70, 50, 11.5, 'blue'], [30, 76, 11.5, 'blue'], [70, 76, 11.5, 'blue'], [30, 102, 11.5, 'blue'], [70, 102, 11.5, 'blue']],
  9: [[22, 30, 12, 'blue'], [50, 30, 12, 'blue'], [78, 30, 12, 'blue'], [22, 63, 12, 'red'], [50, 63, 12, 'red'], [78, 63, 12, 'red'], [22, 96, 12, 'green'], [50, 96, 12, 'green'], [78, 96, 12, 'green']],
};

function dotsArt(n) {
  if (n === 1) return bigDot();
  return DOTS[n].map(([x, y, r, c]) => dot(x, y, r, c)).join('');
}

// ---------- 條 (bamboo) ----------
function stick(cx, cy, len, w, col, rot = 0) {
  const [m, d, l] = PAL[col];
  const x = cx - w / 2, y = cy - len / 2;
  const j1 = y + len / 3, j2 = y + (2 * len) / 3;
  const sw = f(Math.max(2, w * 0.17));
  const node = (jy) =>
    `<rect x="${f(x - 2.2)}" y="${f(jy - Math.min(w * 0.15, 2.8))}" width="${f(w + 4.4)}" height="${f(Math.min(w * 0.3, 5.6))}" rx="${f(Math.min(w * 0.15, 2.8))}" fill="${d}" stroke="${INK}" stroke-width="${f(sw * 0.8)}"/>`;
  const tr = rot ? ` transform="rotate(${rot} ${f(cx)} ${f(cy)})"` : '';
  return `<g${tr}>`
    + `<rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(len)}" rx="${f(w / 2)}" fill="${m}" stroke="${INK}" stroke-width="${sw}"/>`
    + `<line x1="${f(x + w * 0.3)}" y1="${f(y + w * 0.55)}" x2="${f(x + w * 0.3)}" y2="${f(y + len - w * 0.55)}" stroke="${l}" stroke-width="${f(w * 0.2)}" stroke-linecap="round" opacity=".9"/>`
    + node(j1) + node(j2)
    + `</g>`;
}

function bird() {
  // b1: a cute round bird standing on a bamboo stick
  return ``
    // bamboo perch
    + `<rect x="14" y="99" width="72" height="11" rx="5.5" fill="${C.green}" stroke="${INK}" stroke-width="2.6"/>`
    + `<rect x="38" y="97" width="6" height="15" rx="3" fill="${C.greenD}" stroke="${INK}" stroke-width="2"/>`
    + `<path d="M70 99 q8 -10 16 -8 q-4 8 -16 8z" fill="${C.greenL}" stroke="${INK}" stroke-width="2"/>`
    // tail feathers
    + `<path d="M28 64 q-14 -10 -12 -26 q10 8 18 16z" fill="${C.red}" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round"/>`
    + `<path d="M28 74 q-16 -2 -17 -15 q11 2 21 8z" fill="${C.blue}" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round"/>`
    // body
    + `<ellipse cx="52" cy="66" rx="30" ry="29" fill="${C.green}" stroke="${INK}" stroke-width="3"/>`
    + `<ellipse cx="57" cy="76" rx="18" ry="16" fill="#fff1c9"/>`
    // crest
    + `<path d="M50 38 q-2 -14 8 -18 q-1 8 4 6 q-2 8 -6 13z" fill="${C.red}" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/>`
    // wing
    + `<path d="M34 62 q6 -14 22 -6 q-4 16 -22 6z" fill="${C.greenD}" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/>`
    // eye + cheek
    + `<circle cx="64" cy="54" r="6" fill="${INK}"/><circle cx="66" cy="52" r="2.2" fill="#fff"/>`
    + `<ellipse cx="70" cy="66" rx="5" ry="3.4" fill="#ff8fa0" opacity=".85"/>`
    // beak
    + `<path d="M78 56 l10 4 l-10 5 z" fill="${C.gold}" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/>`
    // feet
    + `<path d="M46 93 v6 M58 93 v6" stroke="#f08a1c" stroke-width="3.4" stroke-linecap="round"/>`;
}

const BAMBOO = {
  // [cx, cy, len, w, colour, rot]
  2: [[50, 37, 50, 23, 'blue'], [50, 91, 50, 23, 'green']],
  3: [[50, 37, 48, 20, 'red'], [27, 91, 48, 20, 'green'], [71, 91, 48, 20, 'green']],
  4: [[28, 37, 48, 18, 'blue'], [70, 37, 48, 18, 'green'], [28, 91, 48, 18, 'green'], [70, 91, 48, 18, 'blue']],
  5: [[23, 36, 46, 13, 'green'], [77, 36, 46, 13, 'blue'], [50, 63, 46, 13, 'red'], [23, 91, 46, 13, 'blue'], [77, 91, 46, 13, 'green']],
  6: [[22, 36, 46, 13, 'green'], [50, 36, 46, 13, 'green'], [78, 36, 46, 13, 'green'], [22, 91, 46, 13, 'blue'], [50, 91, 46, 13, 'blue'], [78, 91, 46, 13, 'blue']],
  7: [[50, 23, 30, 12, 'red'], [22, 62, 30, 12, 'green'], [50, 62, 30, 12, 'green'], [78, 62, 30, 12, 'green'], [22, 99, 30, 12, 'blue'], [50, 99, 30, 12, 'blue'], [78, 99, 30, 12, 'blue']],
  8: [[17, 37, 44, 11.5, 'green'], [39, 37, 44, 11.5, 'green', 18], [61, 37, 44, 11.5, 'green', -18], [83, 37, 44, 11.5, 'green'],
      [17, 91, 44, 11.5, 'blue'], [39, 91, 44, 11.5, 'blue', -18], [61, 91, 44, 11.5, 'blue', 18], [83, 91, 44, 11.5, 'blue']],
  9: [[22, 27, 30, 12, 'green'], [50, 27, 30, 12, 'red'], [78, 27, 30, 12, 'blue'], [22, 63, 30, 12, 'green'], [50, 63, 30, 12, 'red'], [78, 63, 30, 12, 'blue'], [22, 99, 30, 12, 'green'], [50, 99, 30, 12, 'red'], [78, 99, 30, 12, 'blue']],
};

function bambooArt(n) {
  if (n === 1) return bird();
  return BAMBOO[n].map(([x, y, l, w, c, r]) => stick(x, y, l, w, c, r || 0)).join('');
}

// ---------- characters ----------
function txt(x, y, s, size, fill, extra = '') {
  return `<text x="${x}" y="${y}" font-family="${FONT}" font-weight="900" font-size="${size}" fill="${fill}" text-anchor="middle" dominant-baseline="central"${extra}>${s}</text>`;
}
const NUM = '一二三四五六七八九';

function wanArt(n) {
  return txt(50, 38, NUM[n - 1], n === 1 ? 58 : 50, C.navy)
    + txt(50, 92, '萬', 50, C.red);
}

const HONOR = {
  wE: () => txt(49, 63, '東', 70, '#1d2733'),
  wS: () => txt(49, 63, '南', 70, '#1d2733'),
  wW: () => txt(49, 63, '西', 70, '#1d2733'),
  wN: () => txt(49, 63, '北', 70, '#1d2733'),
  rC: () => txt(49, 63, '中', 76, C.red),
  rF: () => txt(49, 63, '發', 70, C.green),
  rP: () => `<rect x="17" y="20" width="64" height="86" rx="8" fill="none" stroke="${C.blue}" stroke-width="7"/>`
    + `<rect x="27" y="30" width="44" height="66" rx="4" fill="none" stroke="${C.blueL}" stroke-width="3"/>`,
};

// Paint order: put a light halo under characters so they pop on cream
function haloText(svg) {
  return svg.replace(/<text /g, `<text stroke="${FACE}" stroke-width="5" paint-order="stroke" stroke-linejoin="round" `);
}

function hintBadge(n) {
  const col = HINT_COL[n];
  return `<g>`
    + `<circle cx="17" cy="17" r="12.5" fill="${col}" stroke="${INK}" stroke-width="2.6"/>`
    + `<text x="17" y="18" font-family="ui-rounded,'Arial Rounded MT Bold','Helvetica Neue',Arial,sans-serif" font-weight="900" font-size="17" fill="#fff" text-anchor="middle" dominant-baseline="central">${n}</text>`
    + `</g>`;
}

function art(code) {
  const s = code[0], n = +code[1];
  if (s === 'd') return dotsArt(n);
  if (s === 'b') return bambooArt(n);
  if (s === 'c') return haloText(wanArt(n));
  if (HONOR[code]) return HONOR[code]();
  return txt(49, 63, '?', 60, INK);
}

const cache = new Map();

export function tileSVG(code, opts = {}) {
  const hint = !!opts.hint && /^[dbc][1-9]$/.test(code);
  const key = code + (hint ? '#h' : '');
  let s = cache.get(key);
  if (s) return s;
  let inner = art(code);
  if (hint) {
    // shrink the pattern a touch toward bottom-right so the badge never covers it
    inner = `<g transform="translate(54.5 68) scale(0.88) translate(-50 -63)">${inner}</g>` + hintBadge(+code[1]);
  }
  s = body(inner);
  cache.set(key, s);
  return s;
}

let backCache = null;
export function tileBackSVG() {
  if (backCache) return backCache;
  let dots = '';
  for (let yy = 0; yy < 5; yy++) for (let xx = 0; xx < 4; xx++) {
    const x = 22 + xx * 18 + (yy % 2 ? 9 : 0), y = 24 + yy * 19;
    if (x > 80) continue;
    if (Math.hypot(x - 49, y - 62) < 22) continue;
    dots += `<circle cx="${x}" cy="${y}" r="3.2" fill="#7fd9a0"/>`;
  }
  backCache = `<svg viewBox="0 0 100 136" xmlns="http://www.w3.org/2000/svg">`
    + `<rect x="4" y="5" width="93" height="128" rx="14" fill="#1b7a45" stroke="${INK}" stroke-width="4.5"/>`
    + `<path d="M8 120 Q8 129 18 129 L84 129 Q93 129 93 120" fill="none" stroke="#125c33" stroke-width="3" stroke-linecap="round"/>`
    + `<rect x="4" y="4" width="90" height="119" rx="13" fill="#2fae66" stroke="${INK}" stroke-width="4.5"/>`
    + `<rect x="12" y="12" width="74" height="103" rx="9" fill="none" stroke="#8ee5ae" stroke-width="3"/>`
    + dots
    + `<circle cx="49" cy="63" r="18" fill="#fffaf0" stroke="${INK}" stroke-width="3"/>`
    + `<path d="M49 51 l3.6 7.4 8.1 1.2 -5.9 5.7 1.4 8.1 -7.2 -3.8 -7.2 3.8 1.4 -8.1 -5.9 -5.7 8.1 -1.2z" fill="${C.gold}" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>`
    + `<path d="M10 104 L10 20 Q10 10 20 10 L74 10" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".45"/>`
    + `</svg>`;
  return backCache;
}


// ---------------------------------------------------------------- canvas rendering (poke-park)
// The SVG is rasterised once per (code, size) straight at the target pixel size, so it is crisp without scaling.
const imgs = new Map();   // code -> Promise<Image|null>
const rasters = new Map(); // code:w:h -> canvas
function svgImage(code) {
  if (!imgs.has(code)) {
    imgs.set(code, new Promise((res) => {
      const im = new Image();
      const to = setTimeout(() => res(null), 4000);
      im.onload = () => { clearTimeout(to); res(im); };
      im.onerror = () => { clearTimeout(to); res(null); };
      im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(code === 'back' ? tileBackSVG() : tileSVG(code));
    }));
  }
  return imgs.get(code);
}
const loaded = new Map(); // code -> Image
export function prepareTiles(codes) {
  return Promise.all(codes.map((c) => svgImage(c).then((im) => { if (im) loaded.set(c, im); })));
}
// canvas of the tile at w x h (aspect 100:136), or null while loading
export function tileCanvas(code, w, h) {
  w = Math.max(4, Math.round(w)); h = Math.max(4, Math.round(h));
  const key = code + ':' + w + ':' + h;
  let c = rasters.get(key);
  if (c) return c;
  const im = loaded.get(code);
  if (!im) { svgImage(code).then((i) => { if (i) loaded.set(code, i); }); return null; }
  c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d');
  g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
  g.drawImage(im, 0, 0, w, h);
  if (rasters.size > 160) rasters.delete(rasters.keys().next().value);
  rasters.set(key, c);
  return c;
}
export const TILE_ASPECT = 100 / 136;
