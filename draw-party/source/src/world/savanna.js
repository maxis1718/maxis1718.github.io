// Golden-hour savanna: acacias, baobab, bushes, tall grass, rocks, a waterhole. Same prop contract as sea.js.
import { rng, mk, lin, rad, ell, blob, light, inkify, sprite, brush, puff, ridge, mottle, TAU, INK } from './paint.js';

export function bark(g, w, h, r, hi, lo) { g.save(); g.globalCompositeOperation = 'source-atop'; g.lineCap = 'round'; for (let i = 0; i < 90; i++) { let x = r() * w, y = r() * h; g.strokeStyle = r() < 0.5 ? hi : lo; g.globalAlpha = 0.3; g.lineWidth = r.r(1.5, 5); g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + (r() - 0.5) * 14, y + 24, x + (r() - 0.5) * 10, y + r.r(30, 80)); g.stroke(); } g.restore(); }
export function limb(g, x0, y0, x1, y1, w0, w1, k, col) { const mx = (x0 + x1) / 2 + k, my = (y0 + y1) / 2, a = Math.atan2(y1 - y0, x1 - x0) + Math.PI / 2, c = Math.cos(a), s = Math.sin(a); g.fillStyle = col; g.beginPath(); g.moveTo(x0 - c * w0, y0 - s * w0); g.quadraticCurveTo(mx - c * (w0 + w1) / 2, my, x1 - c * w1, y1 - s * w1); g.lineTo(x1 + c * w1, y1 + s * w1); g.quadraticCurveTo(mx + c * (w0 + w1) / 2, my, x0 + c * w0, y0 + s * w0); g.fill(); }
/** foliage the ink way: a wet wash, then dotted leaves, dark below and light on top */
export function leaves(g, x, y, rx, ry, n, r, cols, s = 9) {
  for (let i = 0; i < 9; i++) { const a = r() * TAU, k = Math.sqrt(r()) * 0.75; g.globalAlpha = 0.5; blob(g, x + Math.cos(a) * rx * k, y + Math.sin(a) * ry * k, rx * 0.42, ry * 0.55, r, 9, 0.25); g.fillStyle = cols[i % 2]; g.fill(); }
  for (let L = 0; L < 4; L++) for (let i = 0; i < n * [0.55, 0.7, 0.7, 0.35][L]; i++) { const a = r() * TAU, k = Math.sqrt(r()), px = x + Math.cos(a) * rx * k * 1.05 - L * rx * 0.03, py = y + Math.sin(a) * ry * k + [0.3, 0.06, -0.12, -0.34][L] * ry, q = s * r.r(0.45, 1.25); g.globalAlpha = r.r(0.5, 0.95); ell(g, px, py, q, q * r.r(0.35, 0.6), [`rgb(${INK})`, cols[0], cols[1], cols[2]][L], r.r(-0.9, 0.9)); } g.globalAlpha = 1;
}
function acacia(r) {
  const G = r.pick([['#2f6152', '#5c9a74', '#bcd39a'], ['#45673f', '#85a05a', '#dcd88f']]);
  return light(sprite(1100, 1000, (g, w, h) => {
    const cx = w * 0.5, T = '#6b5146', lean = r.r(-60, 60);
    limb(g, cx, h, cx + lean, h * 0.5, 34, 20, lean * 0.4, T);
    const tops = [[0.2, 0.3], [0.4, 0.19], [0.62, 0.17], [0.82, 0.29]].map(([x, y]) => [w * x, h * (y + r() * 0.05)]);
    for (const [x, y] of tops) { limb(g, cx + lean, h * 0.53, x, y, 16, 7, (x - cx) * 0.12, T); for (let i = 0; i < 4; i++) limb(g, x, y + 30, x + r.r(-110, 110), y - r.r(0, 50), 5, 2, 0, T); }
    bark(g, w, h, r, '#a98a70', '#2b2830');
    for (const [x, y] of tops) {  leaves(g, x, y - 8, w * 0.15, h * 0.062, 190, r, G, 13); }
    leaves(g, w * 0.5, h * 0.18, w * 0.2, h * 0.06, 190, r, G, 13);
  }), { line: 0.75, foot: 0.05 });
}
function baobab(r) {
  return light(sprite(900, 1000, (g, w, h) => {
    const T = '#9a8070', cx = w / 2; g.fillStyle = T; g.beginPath(); g.moveTo(w * 0.24, h); g.bezierCurveTo(w * 0.36, h * 0.85, w * 0.3, h * 0.55, w * 0.37, h * 0.36); g.lineTo(w * 0.64, h * 0.36); g.bezierCurveTo(w * 0.72, h * 0.55, w * 0.63, h * 0.85, w * 0.78, h); g.fill();
    const ends = []; for (let i = 0; i < 9; i++) { const k = i / 8 - 0.5, x = cx + k * w * 0.82, y = h * (0.1 + Math.abs(k) * 0.3 + r() * 0.06); limb(g, cx + k * w * 0.24, h * 0.42, x, y, 24, 7, k * 60, T); for (let j = 0; j < 3; j++) limb(g, x, y + 24, x + r.r(-70, 70), y - r.r(20, 70), 6, 2, 0, T); ends.push([x, y]); }
    bark(g, w, h, r, '#cdb39a', '#3a3238'); bark(g, w, h, r, '#cdb39a', '#3a3238');
    for (const [x, y] of ends) leaves(g, x, y - 22, 66, 34, 50, r, ['#2f6152', '#6a9a6c', '#c9d694'], 10);
  }), { foot: 0.07 });
}
function bush(r) { const G = r.pick([['#2f6152', '#5f9c78', '#bcd39a'], ['#77713a', '#b5a04e', '#ecd995'], ['#2f5a66', '#5a95a0', '#b3d2bd']]); return light(sprite(520, 340, (g, w, h) => { for (const [x, y, a] of [[0.27, 0.68, 0.23], [0.72, 0.7, 0.23], [0.5, 0.52, 0.28]]) { leaves(g, w * x, h * y, w * a, h * 0.33, 230, r, G, 10); } if (r() < 0.6) for (let i = 0; i < 16; i++) { const x = w * r.r(0.15, 0.85), y = h * r.r(0.3, 0.8); ell(g, x, y, 7, 7, '#c8402f'); } }), { lo: 0.3, foot: 0.14 }); }
function grass(r) { const C = r.pick([['#8a6a34', '#cfa552', '#f3dfa4'], ['#6f7442', '#b3ab5e', '#ece3a8'], ['#94603a', '#d39a56', '#f4d9a0']]); return light(sprite(430, 430, (g, w, h) => { g.lineCap = 'round'; for (let i = 0; i < 85; i++) { const x = w / 2 + (r() - 0.5) * w * 0.5, k = (r() - 0.5) * 2, l = h * r.r(0.35, 0.93), x1 = x + k * w * 0.24, y1 = h - l; g.strokeStyle = lin(g, 0, h, 0, y1, [[0, C[0]], [0.55, C[1]], [1, C[2]]]); if (i % 6 === 1) g.strokeStyle = `rgba(${INK},.6)`; g.lineWidth = r.r(2, 7); g.beginPath(); g.moveTo(x, h); g.quadraticCurveTo(x + k * 8, h - l * 0.65, x1, y1); g.stroke(); if (i % 4 === 0) for (let q = 0; q < 6; q++) ell(g, x1 - k * q * 2.5, y1 + q * 8, 4, 7, C[2], k * 0.6); } }), { lo: 0.1, hi: 0.1, line: 0.35, R: 5, foot: 0.1 }); }
function rock(r) { const P = r.pick([['#a8917c', '#ecdcc0', '#57505a'], ['#93a09a', '#e4e0cc', '#465361']]); return light(sprite(540, 320, (g, w, h) => { for (const [x, y, a, b] of [[0.68, 0.7, 0.26, 0.34], [0.38, 0.6, 0.32, 0.46], [0.17, 0.84, 0.14, 0.2]]) { blob(g, w * x, h * y, w * a, h * b, r, 9, 0.13); g.fillStyle = lin(g, 0, h * (y - b), 0, h, [[0, P[1]], [0.5, P[0]], [1, P[2]]]); g.fill(); } g.save(); g.globalCompositeOperation = 'source-atop'; for (let i = 0; i < 60; i++) { g.globalAlpha = r.r(0.1, 0.3); blob(g, r() * w, r() * h, w * r.r(0.02, 0.1), h * r.r(0.01, 0.06), r, 8, 0.3); g.fillStyle = r() < 0.5 ? P[1] : P[2]; g.fill(); } for (let i = 0; i < 60; i++) { const x = r() * w, y = h * r.r(0.1, 0.95), l = h * r.r(0.06, 0.2), q = x < w / 2 ? -1 : 1, p = []; for (let k = 0; k < 4; k++) p.push([x + q * l * 0.3 * k * r.r(0.6, 1.3), y + l * 0.33 * k]); g.globalAlpha = r.r(0.15, 0.55); brush(g, p, w * r.r(0.006, 0.02), `rgb(${INK})`, r); } g.restore(); }), { lo: 0.38, foot: 0.16 }); }
function mound(r) { return light(sprite(330, 430, (g, w, h) => { for (const [x, a, t] of [[0.5, 0.24, 0.05], [0.28, 0.17, 0.4], [0.72, 0.17, 0.32]]) { g.fillStyle = '#b9714c'; g.beginPath(); g.moveTo(w * (x - a), h); g.bezierCurveTo(w * (x - a * 0.7), h * 0.6, w * (x - a * 0.35), h * t, w * x, h * t); g.bezierCurveTo(w * (x + a * 0.4), h * t, w * (x + a * 0.7), h * 0.6, w * (x + a), h); g.fill(); } bark(g, w, h, r, '#e5b48c', '#4a3434'); }), { lo: 0.35, foot: 0.1 }); }

/** ink-wash cloud: billows of open paper, a wet grey belly, a few loose curls of the brush. Box 720x300 */
export function cloud(r, rose = '214,150,118') {
  return sprite(720, 300, (g) => {
    const n = 6 + ((r() * 3) | 0), B = []; for (let i = 0; i < n; i++) { const k = (i + 0.5) / n, e = Math.sin(k * Math.PI); B.push([90 + k * 540, 205 - e * r.r(30, 85), 46 + e * r.r(22, 52)]); }
    for (const [x, y, q] of B) puff(g, x + 10, y + q * 0.75, q * 1.5, q * 0.6, '74,92,108', 0.15, r, 4);
    for (const [x, y, q] of B) puff(g, x, y + q * 0.95, q * 1.1, q * 0.4, rose, 0.16, r, 2);
    for (const [x, y, q] of B) { g.fillStyle = rad(g, x - q * 0.2, y - q * 0.2, q * 1.15, [[0, 'rgba(255,253,244,.98)'], [0.6, 'rgba(255,251,238,.8)'], [1, 'rgba(255,250,236,0)']]); g.beginPath(); g.arc(x, y, q * 1.2, 0, TAU); g.fill(); }
    for (const [x, y, q] of B) { const a0 = r.r(3.1, 3.7), l = r.r(1.5, 2.5), p = []; for (let i = 0; i <= 12; i++) { const k = i / 12, R = q * (k > 0.7 ? 1 - (k - 0.7) * 1.5 : 1); p.push([x + Math.cos(a0 + l * k) * R, y + Math.sin(a0 + l * k) * R]); } brush(g, p, 6, `rgba(${INK},${r.r(0.28, 0.5)})`, r); }
    for (let i = 0; i < 3; i++) { const x = r.r(60, 380), y = 236 + i * 14; brush(g, [[x, y], [x + 90, y - 6], [x + 180, y + 3], [x + 260, y - 2]], 6, `rgba(${INK},.16)`, r); }
  });
}
let SUN = null;
const MIST = '246,234,206';
function back(W, H, hz, r) {
  const c = mk(W, H), g = c.getContext('2d'), m = Math.max(W, H), sx = W * r.r(0.22, 0.78), sy = hz - H * r.r(0.19, 0.25), sr = m * 0.048;
  g.fillStyle = lin(g, 0, 0, 0, hz, [[0, '#9cc8c8'], [0.3, '#d3dfca'], [0.62, '#f7e3b8'], [1, `rgb(${MIST})`]]); g.fillRect(0, 0, W, H);
  for (let i = 0; i < 9; i++) puff(g, r() * W, hz * r.r(0, 0.4), m * r.r(0.1, 0.24), m * r.r(0.03, 0.07), r.pick(['58,128,142', '84,148,148', '226,150,104']), r.r(0.12, 0.26), r, 5);
  puff(g, sx, sy + sr, m * 0.2, m * 0.1, '236,138,84', 0.3, r, 6);
  // the vermilion sun: one loaded brush, pressed once. A sprite, so it can also glow through a passing cloud
  const sun = mk(sr * 2.4, sr * 2.4); { const g = sun.getContext('2d'), X = sr * 1.2, Y = X; blob(g, X, Y, sr, sr, r, 16, 0.018); g.fillStyle = rad(g, X - sr * 0.3, Y - sr * 0.35, sr * 1.5, [[0, '#e8644a'], [0.6, '#d8402c'], [1, '#b92f26']]); g.fill();
    const p = []; for (let i = 0; i <= 14; i++) { const a = 0.4 + i * 0.3; p.push([X + Math.cos(a) * sr, Y + Math.sin(a) * sr]); } brush(g, p, sr * 0.09, 'rgba(140,30,26,.5)', r); }
  g.drawImage(sun, sx - sr * 1.2, sy - sr * 1.2); SUN = { img: sun, x: sx, y: (sy - sr * 1.2) / H, r: sr * 1.2, W };
  ridge(g, W, r, { base: hz, amp: H * 0.21, n: 4, top: '70,122,140', mid: '150,178,166', a: 0.5, paper: '240,232,208', ink: 0.3, w0: 0.06, w1: 0.13 });
  puff(g, sx, hz - H * 0.07, W * 0.5, H * 0.03, '252,242,216', 0.45, r, 6);
  ridge(g, W, r, { base: hz, amp: H * 0.13, n: 5, top: '58,110,116', mid: '134,164,120', a: 0.7, paper: MIST, ink: 0.5, w0: 0.04, w1: 0.1 });
  ridge(g, W, r, { base: hz + 2, amp: H * 0.05, n: 7, top: '120,104,72', mid: '196,164,96', a: 0.7, paper: MIST, ink: 0.55, w0: 0.03, w1: 0.1 });
  for (let i = 0; i < 20; i++) { const x = r() * W, s = H * r.r(0.016, 0.036), y = hz - r.r(0, 0.008) * H; g.globalAlpha = 0.65; brush(g, [[x, y], [x + s * 0.05, y - s * 0.5], [x, y - s]], s * 0.16, `rgb(${INK})`, r, { t0: 1, t1: 1 }); for (let k = 0; k < 9; k++) ell(g, x + r.r(-0.8, 0.8) * s, y - s * r.r(0.9, 1.2), s * r.r(0.15, 0.35), s * 0.1, r.pick(['#3f5f50', '#5f7f5c', '#2e3a3c'])); } g.globalAlpha = 1;
  mottle(g, W, H, 0.75, 4);
  for (let i = 0; i < 7; i++) puff(g, r() * W, hz - H * r.r(0, 0.03), W * r.r(0.15, 0.3), H * 0.022, MIST, 0.5, r, 4);
  g.fillStyle = lin(g, 0, hz - H * 0.045, 0, hz, [[0, `rgba(${MIST},0)`], [1, `rgba(${MIST},1)`]]); g.fillRect(0, hz - H * 0.045, W, H * 0.045 + 2);
  return c;
}
function ground(W, Hg, P, r) {
  const c = mk(W, Hg), g = c.getContext('2d');
  g.fillStyle = lin(g, 0, 0, 0, Hg, [[0, `rgb(${MIST})`], [0.15, '#eed9a2'], [0.45, '#e5c582'], [1, '#d2a566']]); g.fillRect(0, 0, W, Hg);
  for (let i = 0; i < 80; i++) { const k = 0.05 + 0.95 * r(), y = k * Hg; puff(g, r() * W, y, W * 0.17 * k, Hg * 0.055 * k, r.pick(['104,140,92', '196,118,64', '255,244,208', '128,150,90', '150,104,66']), 0.17, r, 3); }
  // a path winding to the horizon, left as open paper
  const px = W * r.r(0.3, 0.7), b = r.r(-0.25, 0.25) * W, cen = (k) => px + Math.sin(k * 3.4) * b * k, hw = (k) => W * (0.004 + 0.085 * k); g.globalAlpha = 0.55; g.fillStyle = '#f6e8c6'; g.beginPath(); for (let i = 0; i <= 40; i++) g.lineTo(cen(i / 40) - hw(i / 40), (Hg * i) / 40); for (let i = 40; i >= 0; i--) g.lineTo(cen(i / 40) + hw(i / 40), (Hg * i) / 40); g.fill(); g.globalAlpha = 1;
  for (const s of [-1, 1]) for (let i = 3; i < 38; i += 2 + ((r() * 3) | 0)) { const p = []; for (let j = 0; j < 4; j++) { const k = (i + j * 0.8) / 40; p.push([cen(k) + s * hw(k) + r.r(-3, 3), Hg * k]); } brush(g, p, 1 + i * 0.16, 'rgba(120,80,50,.4)', r); }
  const wx = W * (px > W / 2 ? r.r(0.18, 0.3) : r.r(0.68, 0.82)), wy = Hg * r.r(0.24, 0.33), ww = W * 0.13, wh = Hg * 0.055; // waterhole: azurite pooled at the rim
  puff(g, wx, wy, ww * 1.5, wh * 2.2, '110,96,70', 0.35, r, 6); blob(g, wx, wy, ww, wh, r, 15, 0.06); g.save(); g.fillStyle = lin(g, 0, wy - wh, 0, wy + wh, [[0, '#dfe6d2'], [0.4, '#86bcc0'], [1, '#34809a']]); g.fill(); g.lineWidth = 7; g.strokeStyle = 'rgba(32,84,108,.5)'; g.stroke(); g.lineWidth = 2.5; g.strokeStyle = `rgba(${INK},.7)`; g.stroke(); g.clip(); for (let i = 0; i < 16; i++) { const x = wx + r.r(-0.8, 0.8) * ww, y = wy + r.r(-0.7, 0.8) * wh, l = ww * r.r(0.05, 0.16); brush(g, [[x, y], [x + l * 0.5, y - 2], [x + l, y]], 3, i % 2 ? 'rgba(255,252,236,.8)' : 'rgba(30,74,96,.45)', r); } g.restore();
  g.lineCap = 'round'; // turf: little orchid-leaf strokes, denser and smaller far away
  for (let d = 5; d > 0.98; d *= 0.95) for (let i = 0; i < 13; i++) { const y = Hg / d, x = r() * W; if (((x - wx) / ww) ** 2 + ((y - wy) / wh) ** 2 < 1.6 || (Math.abs(x - cen(1 / d)) < hw(1 / d) && r() < 0.85)) continue; const s = r.r(12, 34) / d; for (let k = -2; k <= 2; k++) { if (r() < 0.25) continue; g.lineWidth = Math.max(0.7, r.r(1.4, 4) / d); g.strokeStyle = r.pick([`rgba(${INK},.45)`, 'rgba(92,104,58,.7)', 'rgba(150,104,52,.6)', 'rgba(120,140,74,.7)']); g.beginPath(); g.moveTo(x + k * s * 0.12, y); g.quadraticCurveTo(x + k * s * 0.16, y - s * 0.65, x + k * s * 0.5, y - s * r.r(0.7, 1)); g.stroke(); } }
  for (let i = 0; i < 45; i++) { const y = Hg * r.r(0.15, 1), s = (y / Hg) * r.r(4, 11), x = r() * W; ell(g, x + 2, y + s * 0.5, s * 1.3, s * 0.5, `rgba(${INK},.25)`); ell(g, x, y, s * 1.1, s * 0.7, r.pick(['#dccbb0', '#a9a195', '#f0e2c6'])); brush(g, [[x - s, y + s * 0.1], [x - s * 0.5, y - s * 0.55], [x + s * 0.4, y - s * 0.6], [x + s * 1.1, y]], s * 0.28, `rgba(${INK},.55)`, r); }
  for (let i = 0; i < 44; i++) { const y = Hg * r.r(0.25, 1), s = (y / Hg) * 5.5, x = r() * W, col = r.pick(['#cf4a3a', '#f8efd6', '#d98a94']); for (let k = 0; k < 5; k++) ell(g, x + Math.cos(k * 1.26) * s, y + Math.sin(k * 1.26) * s * 0.6, s * 0.75, s * 0.5, col); ell(g, x, y, s * 0.4, s * 0.3, '#a8702a'); }
  mottle(g, W, Hg, 0.75, 4); g.fillStyle = lin(g, 0, 0, 0, Hg * 0.1, [[0, `rgba(${MIST},1)`], [1, `rgba(${MIST},0)`]]); g.fillRect(0, 0, W, Hg * 0.1); return c;
}
/** the wind: a breeze that is always there and gusts that come and go; wave fronts run to the right and toward us */
export const gust = (t) => Math.pow(Math.max(0, Math.sin(t * 0.0075)), 1.5);
export const wind = (x, d, t) => { const k = Math.sin(x * 2.1 + d * 0.9 - t * 0.055), G = gust(t); return 0.25 + 0.3 * k + G * (0.75 + 1.15 * Math.max(0, k) ** 2 + 0.25 * Math.sin(x * 7 - t * 0.19)); };
/** three cloud layers, slow and small far away, fast and large above us. c = {s, x, y, v, w, a} */
export const sky = (r, rose) => { const s = [cloud(r, rose), cloud(r, rose), cloud(r, rose)]; return [[3, 0.2, 0.000045, 0.16, 0.55], [3, 0.1, 0.00009, 0.27, 0.8], [2, 0.01, 0.00016, 0.44, 0.95]].flatMap(([n, y, v, w, a]) => Array.from({ length: n }, (_, i) => ({ s: r.pick(s), x: (i + r.r(0.1, 0.8)) / n, y: y + r.r(-0.02, 0.05), v: v * r.r(0.85, 1.2), w: w * r.r(0.85, 1.15), a }))); };
export const drawSky = (g, W, H, t, C) => { const m = Math.max(W, H * 0.9); for (const c of C) { const w = c.w * m, x = ((c.x + t * c.v) % 1) * (W + w) - w; g.globalAlpha = c.a; g.drawImage(c.s, x, c.y * H, w, (w * 300) / 720); } g.globalAlpha = 1; };
/** the same wind shows in shadows sliding over the plain: [x, distance, size] */
export const shade = (r) => { const c = mk(256, 128), g = c.getContext('2d'); g.setTransform(1, 0, 0, 0.5, 0, 0); for (let i = 0; i < 7; i++) { const x = r.r(80, 176), y = r.r(90, 166), q = r.r(50, 78); g.fillStyle = rad(g, x, y, q, [[0, 'rgba(66,84,92,.1)'], [0.6, 'rgba(66,84,92,.06)'], [1, 'rgba(50,70,84,0)']]); g.fillRect(0, 0, 256, 256); } return c; };
export const drawShade = (g, P, A) => { for (const [x, d, s] of A.sh) { const w = ((s * P.U) / d) * 2, X = ((((x + P.t * 0.00042) % 1) + 1) % 1) * (P.w + w) - w, h = Math.min(w * 0.22, (P.gh / d) * 0.5); g.drawImage(A.shade, X - ((P.cam || 0) * P.U) / d, P.groundY(d) - h / 2, w, h); } };
export const savanna = {
  hz: 0.42, fog: MIST, fogA: 0.14, far: 5, bgm: 'park', enter: 'whoosh', wind, back, ground,
  build(seed, P) {
    const r = rng(seed), S = { tree: [acacia(r), acacia(r), baobab(r)], bush: [bush(r), bush(r), bush(r)], grass: [grass(r), grass(r), grass(r)], rock: [rock(r), rock(r)], mound: [mound(r)] }, out = [], V = P.vis, side = r() < 0.5 ? -1 : 1, hard = [];
    const tree = (i, x, d, h) => { out.push({ img: S.tree[i], x, d, h: h * P.fit, sway: 0.022, ph: r() * 6, flip: r() < 0.5, shade: 1 }); hard.push([x, d, 0.3]); for (let k = 0; k < 3; k++) out.push({ img: r.pick(S.grass), x: x + r.r(-0.16, 0.16), d: d - r.r(0.02, 0.1), h: 0.13 * P.fit, sway: 0.17, ph: r() * 6 }); };
    tree(0, side * V(2) * r.r(0.5, 0.72), 2, 1.25); tree(1, -side * V(3.1) * r.r(0.35, 0.7), 3.1, 1.3); tree(2, side * V(4) * r.r(0.05, 0.4), 4, 1.45); tree(r() < 0.5 ? 0 : 1, -side * V(4.8) * r.r(0.3, 0.9), 4.8, 1.3); tree(1, side * V(5) * r.r(0.55, 0.95), 5, 1.2);
    const spots = P.scatter(r, 26, 1.25, 5, hard), kinds = ['bush', 'grass', 'rock', 'grass', 'bush', 'mound', 'grass', 'rock', 'bush', 'grass'], hh = { bush: 0.27, grass: 0.3, rock: 0.2, mound: 0.28 };
    spots.forEach((s, i) => { const k = kinds[i % kinds.length], n = k === 'grass' ? 3 : 1; for (let j = 0; j < n; j++) out.push({ img: r.pick(S[k]), x: s.x + (j ? r.r(-0.16, 0.16) : 0), d: s.d + (j ? r.r(-0.08, 0.08) : 0), h: hh[k] * P.fit * r.r(0.75, 1.25) * (s.d < 1.5 ? 0.75 : 1), sway: { grass: 0.19, bush: 0.045 }[k] || 0, ph: r() * 6, flip: r() < 0.5 }); });
    for (let i = 0; i < 9; i++) { const x = (i % 2 ? 1 : -1) * r.r(0.55, 1.05) * V(1); out.push({ img: r.pick(S.grass), x, d: r.r(0.95, 1.03), h: 0.34 * P.fit * r.r(0.7, 1.2), sway: 0.2, ph: r() * 6 }); }
    return { props: out, gate: null };
  },
  init(W, H, r) {
    const mote = mk(48, 48), q = mote.getContext('2d'); q.fillStyle = rad(q, 24, 24, 24, [[0, 'rgba(255,240,180,.95)'], [0.3, 'rgba(255,214,120,.5)'], [1, 'rgba(255,214,120,0)']]); q.fillRect(0, 0, 48, 48);
    const leaf = ['#5f8f5c', '#c9923c', '#b8553a', '#8a7a3c'].map((c) => sprite(48, 24, (g) => { g.fillStyle = c; g.beginPath(); g.moveTo(2, 14); g.quadraticCurveTo(20, -4, 46, 10); g.quadraticCurveTo(24, 26, 2, 14); g.fill(); brush(g, [[2, 14], [22, 11], [46, 10]], 3, `rgba(${INK},.8)`, r); }));
    const line = [0, 1, 2].map((k) => sprite(520, 130, (g) => { const p = []; for (let i = 0; i <= 26; i++) { const u = i / 26; if (k === 1 && u > 0.72) { const a = (u - 0.72) * 19; p.push([380 + Math.sin(a) * 34 * (1.3 - u), 62 - 30 + Math.cos(a) * 30 * (1.3 - u) + 8]); } else p.push([10 + u * 500, 70 + Math.sin(u * 5 + k) * 20]); } brush(g, p, 9, 'rgba(255,253,242,.95)', r); brush(g, p.map(([x, y]) => [x + 2, y + 5]), 3.4, `rgba(${INK},.4)`, r); }));
    return { mote, leaf, line, shade: shade(r), sh: [[0.1, 1.35, 0.9], [0.55, 1.9, 1], [0.85, 2.8, 1.2], [0.35, 3.9, 1.3]], p: Array.from({ length: 22 }, () => [r(), r(), r.r(0.5, 1.6), r() * 6]), l: Array.from({ length: 16 }, (_, i) => [r(), r.r(0.25, 0.95), r.r(0.6, 1.5), r() * 6, i % 4]), w: Array.from({ length: 6 }, (_, i) => [r(), r.r(0.22, 0.85), r.r(0.7, 1.3), i % 3]), c: sky(r), b: [r(), r.r(0.12, 0.24)] };
  },
  behind(g, W, H, t, A) {
    const u = Math.max(W, H) / 1000; drawSky(g, W, H, t, A.c); if (SUN) { g.globalAlpha = 0.62; g.drawImage(SUN.img, SUN.x - SUN.r - (SUN.W - W) / 2, SUN.y * H); g.globalAlpha = 1; }
    const X = ((A.b[0] + t * 0.00022) % 1.2 - 0.1) * W; g.strokeStyle = 'rgba(38,40,48,.7)'; g.lineWidth = 2 * u; g.lineCap = 'round'; for (let i = 0; i < 7; i++) { const x = X + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 17 * u - Math.ceil(i / 2) * 12 * u, y = A.b[1] * H + Math.ceil(i / 2) * 8 * u, f = Math.sin(t * 0.16 + i) * 5 * u; g.beginPath(); g.moveTo(x - 8 * u, y - f); g.quadraticCurveTo(x - 3 * u, y - 2 * u, x, y); g.quadraticCurveTo(x + 3 * u, y - 2 * u, x + 8 * u, y - f); g.stroke(); }
  },
  onGround: drawShade,
  front(g, W, H, t, A) {
    const u = Math.max(W, H) / 1000, G = gust(t); for (const [a, b, s, p] of A.p) { const x = ((a + t * 0.00022 * s) % 1) * W, y = H * (0.35 + b * 0.65) + Math.sin(t * 0.014 + p) * 16 * u, R0 = s * 6 * u; g.globalAlpha = 0.5 + 0.35 * Math.sin(t * 0.03 + p); g.drawImage(A.mote, x - R0, y - R0, R0 * 2, R0 * 2); }
    // leaves ride the gust, wind lines are one pale brush stroke each
    for (const [a, b, s, p, k] of A.l) { const q = (a + t * 0.0021 * s) % 1, x = q * (W + 80 * u) - 40 * u, y = b * H + Math.sin(t * 0.045 * s + p) * 34 * u - q * 50 * u, an = t * 0.07 * s + p, z = 0.42 * s * u; g.globalAlpha = Math.min(1, G * 1.6 + 0.12); g.setTransform(Math.cos(an) * z, Math.sin(an) * z, -Math.sin(an) * z * Math.cos(an * 1.7), Math.cos(an) * z * Math.cos(an * 1.7), x, y); g.drawImage(A.leaf[k], -24, -12); }
    g.setTransform(1, 0, 0, 1, 0, 0); for (const [a, b, s, k] of A.w) { const q = (a + t * 0.0034 * s) % 1, w = 290 * s * u; g.globalAlpha = Math.max(0, G * 1.15 - 0.15) * Math.sin(q * Math.PI) * 0.9; if (g.globalAlpha > 0.02) g.drawImage(A.line[k], q * (W + w) - w, b * H, w, w / 4); } g.globalAlpha = 1;
  },
};
