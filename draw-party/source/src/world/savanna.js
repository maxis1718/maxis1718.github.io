// Golden-hour savanna: acacias, baobab, bushes, tall grass, rocks, a waterhole. Same prop contract as sea.js.
import { rng, mk, lin, rad, ell, blob, light, sprite, brush, puff, ridge, cloud, TAU, grain } from './paint.js';

export function bark(g, w, h, r, hi, lo) { g.save(); g.globalCompositeOperation = 'source-atop'; g.lineCap = 'round'; for (let i = 0; i < 90; i++) { let x = r() * w, y = r() * h; g.strokeStyle = r() < 0.5 ? hi : lo; g.globalAlpha = 0.3; g.lineWidth = r.r(1.5, 5); g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + (r() - 0.5) * 14, y + 24, x + (r() - 0.5) * 10, y + r.r(30, 80)); g.stroke(); } g.restore(); }
export function limb(g, x0, y0, x1, y1, w0, w1, k, col) { const mx = (x0 + x1) / 2 + k, my = (y0 + y1) / 2, a = Math.atan2(y1 - y0, x1 - x0) + Math.PI / 2, c = Math.cos(a), s = Math.sin(a); g.fillStyle = col; g.beginPath(); g.moveTo(x0 - c * w0, y0 - s * w0); g.quadraticCurveTo(mx - c * (w0 + w1) / 2, my, x1 - c * w1, y1 - s * w1); g.lineTo(x1 + c * w1, y1 + s * w1); g.quadraticCurveTo(mx + c * (w0 + w1) / 2, my, x0 + c * w0, y0 + s * w0); g.fill(); }
export function leaves(g, x, y, rx, ry, n, r, cols, s = 9) { // dark first, light on top = volume
  for (let L = 0; L < 3; L++) for (let i = 0; i < n; i++) { const a = r() * TAU, k = Math.sqrt(r()), px = x + Math.cos(a) * rx * k - L * rx * 0.05, py = y + Math.sin(a) * ry * k - L * ry * 0.22; g.globalAlpha = 0.9; ell(g, px, py, s * r.r(0.7, 1.4), s * r.r(0.4, 0.75), cols[L], r.r(-0.7, 0.7)); } g.globalAlpha = 1;
}
function acacia(r) {
  const G = r.pick([['#456f38', '#73a04a', '#b4cf6e'], ['#557536', '#8aa648', '#cdd873']]);
  return light(sprite(1100, 1000, (g, w, h) => {
    const cx = w * 0.5, T = '#7a5038', lean = r.r(-60, 60);
    limb(g, cx, h, cx + lean, h * 0.5, 34, 20, lean * 0.4, T);
    const tops = [[0.2, 0.3], [0.4, 0.19], [0.62, 0.17], [0.82, 0.29]].map(([x, y]) => [w * x, h * (y + r() * 0.05)]);
    for (const [x, y] of tops) { limb(g, cx + lean, h * 0.53, x, y, 16, 7, (x - cx) * 0.12, T); for (let i = 0; i < 4; i++) limb(g, x, y + 30, x + r.r(-110, 110), y - r.r(0, 50), 5, 2, 0, T); }
    bark(g, w, h, r, '#b98960', '#4a2c22');
    for (const [x, y] of tops) { ell(g, x, y + 12, w * 0.17, h * 0.045, G[0]); leaves(g, x, y - 8, w * 0.16, h * 0.062, 200, r, G, 13); }
    leaves(g, w * 0.5, h * 0.18, w * 0.2, h * 0.06, 190, r, G, 13);
  }), { foot: 0.03, lo: 0.32, hi: 0.35, warm: '255,232,170', cool: '60,25,70' });
}
function baobab(r) {
  return light(sprite(900, 1000, (g, w, h) => {
    const T = '#a07a68', cx = w / 2; g.fillStyle = T; g.beginPath(); g.moveTo(w * 0.24, h); g.bezierCurveTo(w * 0.36, h * 0.85, w * 0.3, h * 0.55, w * 0.37, h * 0.36); g.lineTo(w * 0.64, h * 0.36); g.bezierCurveTo(w * 0.72, h * 0.55, w * 0.63, h * 0.85, w * 0.78, h); g.fill();
    const ends = []; for (let i = 0; i < 9; i++) { const k = i / 8 - 0.5, x = cx + k * w * 0.82, y = h * (0.1 + Math.abs(k) * 0.3 + r() * 0.06); limb(g, cx + k * w * 0.24, h * 0.42, x, y, 24, 7, k * 60, T); for (let j = 0; j < 3; j++) limb(g, x, y + 24, x + r.r(-70, 70), y - r.r(20, 70), 6, 2, 0, T); ends.push([x, y]); }
    bark(g, w, h, r, '#d2ab92', '#65433c'); bark(g, w, h, r, '#d2ab92', '#65433c');
    for (const [x, y] of ends) leaves(g, x, y - 22, 66, 34, 50, r, ['#5b7c3c', '#86a84c', '#c2d478'], 10);
  }), { foot: 0.04, lo: 0.4, warm: '255,232,175', cool: '60,25,70' });
}
function bush(r) { const G = r.pick([['#4c7436', '#7fa648', '#c3d670'], ['#7d7a32', '#b3a848', '#e6d57c'], ['#3f6c46', '#6c9c58', '#aacb78']]); return light(sprite(520, 340, (g, w, h) => { for (const [x, y, a] of [[0.27, 0.68, 0.23], [0.72, 0.7, 0.23], [0.5, 0.52, 0.28]]) { ell(g, w * x, h * y, w * a, h * 0.32, G[0]); leaves(g, w * x, h * y, w * a, h * 0.33, 230, r, G, 10); } if (r() < 0.6) for (let i = 0; i < 16; i++) { const x = w * r.r(0.15, 0.85), y = h * r.r(0.3, 0.8); ell(g, x, y, 7, 7, '#ff7d6b'); ell(g, x - 2, y - 2, 2.4, 2.4, '#ffe0c8'); } }), { foot: 0.12, lo: 0.42, warm: '255,236,170', cool: '50,30,70' }); }
function grass(r) { const C = r.pick([['#a97f2e', '#dcb24c', '#ffe79a'], ['#8d8a36', '#c9bf58', '#f4ec9c'], ['#b07030', '#e6a850', '#ffdf98']]); return light(sprite(430, 430, (g, w, h) => { g.lineCap = 'round'; for (let i = 0; i < 85; i++) { const x = w / 2 + (r() - 0.5) * w * 0.5, k = (r() - 0.5) * 2, l = h * r.r(0.35, 0.93), x1 = x + k * w * 0.24, y1 = h - l; g.strokeStyle = lin(g, 0, h, 0, y1, [[0, C[0]], [0.55, C[1]], [1, C[2]]]); g.lineWidth = r.r(2.5, 6); g.beginPath(); g.moveTo(x, h); g.quadraticCurveTo(x + k * 8, h - l * 0.65, x1, y1); g.stroke(); if (i % 4 === 0) for (let q = 0; q < 6; q++) ell(g, x1 - k * q * 2.5, y1 + q * 8, 4, 7, C[2], k * 0.6); } }), { foot: 0.08, lo: 0.12, hi: 0.2, gr: 0.3 }); }
function rock(r) { const P = r.pick([['#b08c78', '#e6c8ac', '#74554f'], ['#a8958c', '#dccabc', '#6c5b5c']]); return light(sprite(540, 320, (g, w, h) => { for (const [x, y, a, b] of [[0.68, 0.7, 0.26, 0.34], [0.38, 0.6, 0.32, 0.46], [0.17, 0.84, 0.14, 0.2]]) { blob(g, w * x, h * y, w * a, h * b, r, 9, 0.13); g.fillStyle = lin(g, 0, h * (y - b), 0, h, [[0, P[1]], [0.5, P[0]], [1, P[2]]]); g.fill(); } g.save(); g.globalCompositeOperation = 'source-atop'; for (let i = 0; i < 60; i++) { g.globalAlpha = r.r(0.1, 0.3); blob(g, r() * w, r() * h, w * r.r(0.02, 0.1), h * r.r(0.01, 0.06), r, 8, 0.3); g.fillStyle = r() < 0.5 ? P[1] : P[2]; g.fill(); } g.globalAlpha = 0.5; g.strokeStyle = P[2]; for (let i = 0; i < 6; i++) { let x = r() * w, y = r() * h; g.lineWidth = 3; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 5; k++) { x += r.r(-20, 20); y += r.r(6, 22); g.lineTo(x, y); } g.stroke(); } g.restore(); }), { foot: 0.14, lo: 0.45, warm: '255,236,190', cool: '60,25,70' }); }
function mound(r) { return light(sprite(330, 430, (g, w, h) => { for (const [x, a, t] of [[0.5, 0.24, 0.05], [0.28, 0.17, 0.4], [0.72, 0.17, 0.32]]) { g.fillStyle = '#c07a4c'; g.beginPath(); g.moveTo(w * (x - a), h); g.bezierCurveTo(w * (x - a * 0.7), h * 0.6, w * (x - a * 0.35), h * t, w * x, h * t); g.bezierCurveTo(w * (x + a * 0.4), h * t, w * (x + a * 0.7), h * 0.6, w * (x + a), h); g.fill(); } bark(g, w, h, r, '#eab183', '#7d4630'); }), { foot: 0.08, lo: 0.45, warm: '255,232,175', cool: '70,25,60' }); }

const HAZE = '255,222,172';
function back(W, H, hz, r) {
  const c = mk(W, H), g = c.getContext('2d'), m = Math.max(W, H), sx = W * r.r(0.25, 0.75), sy = hz - H * r.r(0.13, 0.19);
  g.fillStyle = lin(g, 0, 0, 0, hz, [[0, '#4ba3dc'], [0.34, '#9fd3e6'], [0.64, '#ffe3ae'], [1, '#ffc37f']]); g.fillRect(0, 0, W, H);
  // the sun: a hot core inside three widening halos, no edge
  g.fillStyle = rad(g, sx, sy, m * 0.55, [[0, 'rgba(255,244,190,.95)'], [0.1, 'rgba(255,228,140,.62)'], [0.3, 'rgba(255,196,110,.3)'], [1, 'rgba(255,180,110,0)']]); g.fillRect(0, 0, W, H);
  g.fillStyle = rad(g, sx, sy, m * 0.062, [[0, '#ffffff'], [0.52, '#fffbe0'], [0.66, 'rgba(255,240,170,.85)'], [1, 'rgba(255,226,130,0)']]); g.fillRect(sx - m * 0.07, sy - m * 0.07, m * 0.14, m * 0.14);
  // the great mountain: violet slopes lit by the sun, snow running down the gullies
  const mx = W * (sx > W / 2 ? r.r(0.16, 0.34) : r.r(0.66, 0.84)), mw = m * 0.3, mh = H * 0.17, top = mh * 0.97, Y = (k) => hz - mh * (Math.abs(k) < 0.13 ? 0.97 + 0.03 * Math.cos(k * 24) : Math.pow(Math.max(0, 1 - Math.abs(k)) / 0.87, 1.55) * 0.97);
  g.save(); g.beginPath(); g.moveTo(mx - mw, hz + 2); for (let i = -50; i <= 50; i++) g.lineTo(mx + (mw * i) / 50, Y(i / 50)); g.lineTo(mx + mw, hz + 2); g.closePath(); g.fillStyle = lin(g, 0, hz - mh, 0, hz, [[0, '#8f8cc0'], [0.55, '#b9a0c0'], [1, `rgb(${HAZE})`]]); g.fill(); g.clip();
  for (let i = 0; i < 46; i++) { const k = r.r(-0.34, 0.34), x = mx + mw * k, y = Y(k), l = mh * r.r(0.12, 0.42) * (1 - Math.abs(k) * 1.7), e = Math.sign(k || 1) * l * 0.55; g.fillStyle = lin(g, 0, y, 0, y + l, [[0, 'rgba(255,255,255,.95)'], [0.6, 'rgba(250,250,255,.75)'], [1, 'rgba(240,240,255,0)']]); g.beginPath(); g.moveTo(x - mw * 0.035, y - 4); g.quadraticCurveTo(x + e * 0.3, y + l * 0.5, x + e, y + l); g.quadraticCurveTo(x + e * 0.6, y + l * 0.3, x + mw * 0.035, y - 4); g.fill(); }
  puff(g, mx + mw * 0.3, hz - mh * 0.35, mw * 0.5, mh * 0.5, '92,76,140', 0.22, r, 5); puff(g, mx - mw * 0.25, hz - mh * 0.45, mw * 0.3, mh * 0.5, '255,232,200', 0.22, r, 4); g.restore();
  ridge(g, W, r, { base: hz, amp: H * 0.085, n: 5, top: '170,140,178', mid: '222,168,164', haze: HAZE, w0: 0.05, w1: 0.11, a: 0.85 }); ridge(g, W, r, { base: hz, amp: H * 0.042, n: 7, top: '176,160,112', mid: '214,184,120', haze: HAZE, w0: 0.04, w1: 0.1 });
  for (let i = 0; i < 22; i++) { const x = r() * W, s = H * r.r(0.014, 0.034); g.globalAlpha = 0.8; g.strokeStyle = '#a07a5c'; g.lineWidth = s * 0.1; g.beginPath(); g.moveTo(x, hz + 2); g.lineTo(x, hz - s); g.stroke(); ell(g, x, hz - s, s * 0.8, s * 0.2, '#8f9450'); ell(g, x - s * 0.1, hz - s * 1.12, s * 0.5, s * 0.12, '#bab564'); } g.globalAlpha = 1;
  g.fillStyle = lin(g, 0, hz - H * 0.05, 0, hz, [[0, `rgba(${HAZE},0)`], [1, `rgba(${HAZE},.95)`]]); g.fillRect(0, hz - H * 0.05, W, H * 0.05 + 2);
  g.globalAlpha = 0.25; g.fillStyle = g.createPattern(grain(), 'repeat'); g.fillRect(0, 0, W, H); return c;
}
function ground(W, Hg, _, r) {
  const c = mk(W, Hg), g = c.getContext('2d');
  g.fillStyle = lin(g, 0, 0, 0, Hg, [[0, `rgb(${HAZE})`], [0.15, '#ecc674'], [0.45, '#dfae55'], [1, '#c68f42']]); g.fillRect(0, 0, W, Hg);
  for (let i = 0; i < 420; i++) { const k = Math.pow(r(), 1.5), s = k + 0.04; ell(g, r() * W, k * Hg, W * 0.09 * s * r.r(0.4, 1), Hg * 0.024 * s, r.pick(['rgba(255,232,160,.15)', 'rgba(140,86,40,.1)', 'rgba(150,160,70,.16)', 'rgba(200,120,60,.1)'])); }
  // a path winding to the horizon
  const px = W * r.r(0.3, 0.7), b = r.r(-0.25, 0.25) * W; for (let i = 0; i <= 90; i++) { const k = i / 90, y = Hg * k, x = px + Math.sin(k * 3.4) * b * k, w = W * (0.004 + 0.1 * k); g.fillStyle = `rgba(246,214,160,${0.1 + 0.07 * k})`; g.beginPath(); g.ellipse(x, y, w, Hg * (0.008 + 0.026 * k), 0, 0, TAU); g.fill(); }
  const wx = W * (px > W / 2 ? r.r(0.14, 0.3) : r.r(0.68, 0.85)), wy = Hg * r.r(0.22, 0.32), ww = W * 0.13, wh = Hg * 0.055; // waterhole
  ell(g, wx, wy + 3, ww * 1.13, wh * 1.3, 'rgba(120,80,45,.45)'); g.fillStyle = lin(g, 0, wy - wh, 0, wy + wh, [[0, '#ffe2b0'], [0.45, '#8fcbd8'], [1, '#4d9dbb']]); g.beginPath(); g.ellipse(wx, wy, ww, wh, 0, 0, TAU); g.fill(); for (let i = 0; i < 14; i++) { g.strokeStyle = 'rgba(255,255,240,.5)'; g.lineWidth = 1.5; const x = wx + r.r(-0.7, 0.7) * ww, y = wy + r.r(-0.6, 0.6) * wh; g.beginPath(); g.moveTo(x - 12, y); g.lineTo(x + 12, y); g.stroke(); }
  g.lineCap = 'round'; // short turf everywhere, denser and smaller far away
  for (let d = 5.5; d > 0.98; d *= 0.965) { const y = Hg / d; for (let i = 0; i < 20; i++) { const x = r() * W; if (((x - wx) / ww) ** 2 + ((y - wy) / wh) ** 2 < 1.5) continue; const s = r.r(10, 26) / d; g.lineWidth = Math.max(0.7, 3 / d); for (let k = -2; k <= 2; k++) { g.strokeStyle = r.pick(['rgba(150,112,44,.55)', 'rgba(238,200,104,.7)', 'rgba(158,158,66,.6)']); g.beginPath(); g.moveTo(x + k * s * 0.15, y); g.quadraticCurveTo(x + k * s * 0.18, y - s * 0.6, x + k * s * 0.42, y - s); g.stroke(); } } }
  for (let i = 0; i < 70; i++) { const y = Hg * r.r(0.15, 1), s = (y / Hg) * r.r(3, 9), x = r() * W; ell(g, x + 2, y + s * 0.5, s * 1.3, s * 0.5, 'rgba(80,45,25,.3)'); ell(g, x, y, s * 1.1, s * 0.7, r.pick(['#d8bda4', '#a88872', '#f0dcc0'])); }
  for (let i = 0; i < 60; i++) { const y = Hg * r.r(0.25, 1), s = (y / Hg) * 5, x = r() * W, col = r.pick(['#ff8f70', '#fff3c8', '#f7a8c4']); for (let k = 0; k < 5; k++) ell(g, x + Math.cos(k * 1.26) * s, y + Math.sin(k * 1.26) * s * 0.6, s * 0.7, s * 0.5, col); ell(g, x, y, s * 0.45, s * 0.35, '#ffd24a'); }
  g.globalAlpha = 0.45; g.fillStyle = g.createPattern(grain(), 'repeat'); g.fillRect(0, 0, W, Hg); return c;
}
/** the wind: a breeze that is always there and gusts that come and go; wave fronts run to the right and toward us */
export const gust = (t) => Math.pow(Math.max(0, Math.sin(t * 0.0075)), 1.5);
export const wind = (x, d, t) => { const k = Math.sin(x * 2.1 + d * 0.9 - t * 0.055), G = gust(t); return 0.25 + 0.3 * k + G * (0.75 + 1.15 * Math.max(0, k) ** 2 + 0.25 * Math.sin(x * 7 - t * 0.19)); };
/** three cloud layers, slow and small far away, fast and large above us. c = {s, x, y, v, w, a} */
export const sky = (r, ...c) => { const s = [cloud(r, ...c), cloud(r, ...c), cloud(r, ...c)]; return [[3, 0.2, 0.000045, 0.16, 0.55], [3, 0.1, 0.00009, 0.27, 0.8], [2, 0.01, 0.00016, 0.44, 0.95]].flatMap(([n, y, v, w, a]) => Array.from({ length: n }, (_, i) => ({ s: r.pick(s), x: (i + r.r(0.1, 0.8)) / n, y: y + r.r(-0.02, 0.05), v: v * r.r(0.85, 1.2), w: w * r.r(0.85, 1.15), a }))); };
export const drawSky = (g, W, H, t, C) => { const m = Math.max(W, H * 0.9); for (const c of C) { const w = c.w * m, x = ((c.x + t * c.v) % 1) * (W + w) - w; g.globalAlpha = c.a; g.drawImage(c.s, x, c.y * H, w, (w * 320) / 720); } g.globalAlpha = 1; };
/** the same wind shows in shadows sliding over the plain: [x, distance, size] */
export const shade = (r, c0 = '92,50,70') => { const c = mk(256, 128), g = c.getContext('2d'); g.setTransform(1, 0, 0, 0.5, 0, 0); for (let i = 0; i < 7; i++) { const x = r.r(80, 176), y = r.r(90, 166), q = r.r(50, 78); g.fillStyle = rad(g, x, y, q, [[0, `rgba(${c0},.13)`], [0.6, `rgba(${c0},.08)`], [1, `rgba(${c0},0)`]]); g.fillRect(0, 0, 256, 256); } return c; };
export const drawShade = (g, P, A) => { for (const [x, d, s] of A.sh) { const w = ((s * P.U) / d) * 2, X = ((((x + P.t * 0.00042) % 1) + 1) % 1) * (P.w + w) - w, h = Math.min(w * 0.22, (P.gh / d) * 0.5); g.drawImage(A.shade, X - ((P.cam || 0) * P.U) / d, P.groundY(d) - h / 2, w, h); } };
export const savanna = {
  hz: 0.42, fog: '255,214,160', fogA: 0.12, far: 5, vig: ['90,35,30', 0.3], wind, onGround: drawShade, bgm: 'park', enter: 'whoosh', back, ground,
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
    const leaf = ['#7fb24a', '#ffc247', '#f0803c', '#c9a03c'].map((c) => sprite(48, 24, (g) => { g.fillStyle = c; g.beginPath(); g.moveTo(2, 14); g.quadraticCurveTo(20, -4, 46, 10); g.quadraticCurveTo(24, 26, 2, 14); g.fill(); g.strokeStyle = 'rgba(255,255,220,.7)'; g.lineWidth = 2; g.beginPath(); g.moveTo(4, 14); g.quadraticCurveTo(22, 9, 44, 10); g.stroke(); }));
    const line = [0, 1, 2].map((k) => sprite(520, 130, (g) => { const p = []; for (let i = 0; i <= 26; i++) { const u = i / 26; if (k === 1 && u > 0.72) { const a = (u - 0.72) * 19; p.push([380 + Math.sin(a) * 34 * (1.3 - u), 62 - 30 + Math.cos(a) * 30 * (1.3 - u) + 8]); } else p.push([10 + u * 500, 70 + Math.sin(u * 5 + k) * 20]); } brush(g, p, 9, 'rgba(255,253,242,.95)', r); }));
    return { mote, leaf, line, shade: shade(r), sh: [[0.1, 1.35, 0.9], [0.55, 1.9, 1], [0.85, 2.8, 1.2], [0.35, 3.9, 1.3]], p: Array.from({ length: 22 }, () => [r(), r(), r.r(0.5, 1.6), r() * 6]), l: Array.from({ length: 16 }, (_, i) => [r(), r.r(0.25, 0.95), r.r(0.6, 1.5), r() * 6, i % 4]), w: Array.from({ length: 6 }, (_, i) => [r(), r.r(0.22, 0.85), r.r(0.7, 1.3), i % 3]), c: sky(r, '226,170,178', '255,240,220'), b: [r(), r.r(0.12, 0.24)] };
  },
  behind(g, W, H, t, A) {
    const u = Math.max(W, H) / 1000; drawSky(g, W, H, t, A.c);
    const X = ((A.b[0] + t * 0.00022) % 1.2 - 0.1) * W; g.strokeStyle = 'rgba(90,60,80,.65)'; g.lineWidth = 2 * u; g.lineCap = 'round'; for (let i = 0; i < 7; i++) { const x = X + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 17 * u - Math.ceil(i / 2) * 12 * u, y = A.b[1] * H + Math.ceil(i / 2) * 8 * u, f = Math.sin(t * 0.16 + i) * 5 * u; g.beginPath(); g.moveTo(x - 8 * u, y - f); g.quadraticCurveTo(x - 3 * u, y - 2 * u, x, y); g.quadraticCurveTo(x + 3 * u, y - 2 * u, x + 8 * u, y - f); g.stroke(); }
  },
  front(g, W, H, t, A) {
    const u = Math.max(W, H) / 1000, G = gust(t); for (const [a, b, s, p] of A.p) { const x = ((a + t * 0.00022 * s) % 1) * W, y = H * (0.35 + b * 0.65) + Math.sin(t * 0.014 + p) * 16 * u, R0 = s * 6 * u; g.globalAlpha = 0.5 + 0.35 * Math.sin(t * 0.03 + p); g.drawImage(A.mote, x - R0, y - R0, R0 * 2, R0 * 2); }
    // leaves ride the gust, wind lines are one pale brush stroke each
    for (const [a, b, s, p, k] of A.l) { const q = (a + t * 0.0021 * s) % 1, x = q * (W + 80 * u) - 40 * u, y = b * H + Math.sin(t * 0.045 * s + p) * 34 * u - q * 50 * u, an = t * 0.07 * s + p, z = 0.42 * s * u; g.globalAlpha = Math.min(1, G * 1.6 + 0.12); g.setTransform(Math.cos(an) * z, Math.sin(an) * z, -Math.sin(an) * z * Math.cos(an * 1.7), Math.cos(an) * z * Math.cos(an * 1.7), x, y); g.drawImage(A.leaf[k], -24, -12); }
    g.setTransform(1, 0, 0, 1, 0, 0); for (const [a, b, s, k] of A.w) { const q = (a + t * 0.0034 * s) % 1, w = 290 * s * u; g.globalAlpha = Math.max(0, G * 1.15 - 0.15) * Math.sin(q * Math.PI) * 0.9; if (g.globalAlpha > 0.02) g.drawImage(A.line[k], q * (W + w) - w, b * H, w, w / 4); } g.globalAlpha = 1;
  },
};
