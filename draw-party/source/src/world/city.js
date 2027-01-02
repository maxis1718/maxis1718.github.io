// A little town in ink wash: three streets one behind another, an avenue that joins them, white-walled houses, mid-rises, a building site.
import { rng, mk, lin, rad, ell, blob, light, sprite, brush, rule, puff, ridge, mottle, TAU } from './paint.js';
import { leaves, limb, bark, sky, drawSky, shade, drawShade } from './savanna.js';

const INK = '84,70,96', MIST = '206,234,240', LANES = [1.45, 2.5, 4], HALF = 0.115; // street = lane distance +- HALF
const avenue = (seed) => rng(seed ^ 77).r(-0.5, 0.5), AV = 0.26;
const LIT = ['#ffe08a', '#ffd166', '#fff0b8'], DIM = ['#7cc4ee', '#5fb0e2', '#9ad6f5'];
const wash = (g, x, y, w, h, col, r) => { g.fillStyle = col; g.fillRect(x, y, w, h); g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); for (let i = 0; i < 4; i++) puff(g, x + r() * w, y + r() * h, w * 0.4, h * 0.22, r.pick(['120,90,130', '255,252,236', '255,240,210']), 0.12, r, 3); g.restore(); };
const frame = (g, x, y, w, h, t, r, a = 0.4) => { const k = `rgba(${INK},${a})`; rule(g, x, y, x + w, y, t, k, r); rule(g, x, y + h, x + w, y + h, t, k, r); rule(g, x, y, x, y + h, t, k, r); rule(g, x + w, y, x + w, y + h, t, k, r); };
function windowAt(g, x, y, w, h, r, lit = r() < 0.3) { g.fillStyle = lit ? r.pick(LIT) : r.pick(DIM); g.fillRect(x, y, w, h); if (lit) { g.fillStyle = rad(g, x + w / 2, y + h / 2, w * 1.3, [[0, 'rgba(255,222,130,.5)'], [1, 'rgba(255,222,130,0)']]); g.fillRect(x - w, y - h, w * 3, h * 3); } rule(g, x + w / 2, y, x + w / 2, y + h, 2, `rgba(${INK},.45)`, r, 0.6); rule(g, x, y + h * 0.5, x + w, y + h * 0.5, 2, `rgba(${INK},.5)`, r, 0.6); g.fillStyle = 'rgba(255,255,255,.4)'; g.beginPath(); g.moveTo(x + w * 0.1, y + h * 0.75); g.lineTo(x + w * 0.1, y + h * 0.35); g.lineTo(x + w * 0.5, y + h * 0.08); g.lineTo(x + w * 0.8, y + h * 0.08); g.fill(); g.strokeStyle = 'rgba(255,252,240,.95)'; g.lineWidth = 5; g.strokeRect(x, y, w, h); g.fillStyle = 'rgba(60,40,80,.25)'; g.fillRect(x - 4, y + h + 3, w + 8, 5); }
/** dark tile roof with swept-up eaves */
function roof(g, x0, x1, y, h, r, col = '#e2694a') {
  const w = x1 - x0, o = w * 0.07, edge = (k) => y + h - Math.pow(Math.abs(k * 2 - 1), 3) * h * 0.22; // k 0..1 along the eave
  g.beginPath(); g.moveTo(x0 + w * 0.13, y); g.quadraticCurveTo(x0 + w * 0.07, y + h * 0.7, x0 - o, edge(0) - h * 0.08); for (let i = 1; i <= 12; i++) g.lineTo(x0 - o + ((w + 2 * o) * i) / 12, edge(i / 12)); g.quadraticCurveTo(x1 - w * 0.07, y + h * 0.7, x1 - w * 0.13, y); g.closePath(); g.fillStyle = lin(g, 0, y, 0, y + h, [[0, col], [1, col]]); g.fill(); g.fillStyle = lin(g, 0, y, 0, y + h, [[0, 'rgba(255,250,220,.4)'], [0.5, 'rgba(255,250,220,0)'], [1, 'rgba(70,20,60,.3)']]); g.fill();
  g.save(); g.clip(); for (let i = 0; i <= w / 13; i++) { const k = i / (w / 13); brush(g, [[x0 + w * 0.13 + w * 0.74 * k, y], [x0 + w * (0.07 + 0.86 * k), y + h * 0.55], [x0 - o + (w + 2 * o) * k, y + h]], 4, `rgba(90,30,50,${r.r(0.18, 0.34)})`, r, { t0: 0.6, t1: 0.6 }); } g.restore();
  rule(g, x0 + w * 0.11, y, x1 - w * 0.11, y, 10, '#fff1d6', r, 0.6); const p = []; for (let i = 0; i <= 12; i++) p.push([x0 - o + ((w + 2 * o) * i) / 12, edge(i / 12)]); brush(g, p, 8, 'rgba(110,40,50,.6)', r, { t0: 0.9, t1: 0.9 });
}
function lantern(g, x, y, s, r) { rule(g, x, y - s * 1.9, x, y - s, 2.5, `rgba(${INK},.8)`, r, 0.5); g.fillStyle = rad(g, x, y, s * 3, [[0, 'rgba(255,170,90,.55)'], [1, 'rgba(255,170,90,0)']]); g.fillRect(x - s * 3, y - s * 3, s * 6, s * 6); g.fillStyle = rad(g, x - s * 0.2, y, s * 1.1, [[0, '#ffb07a'], [1, '#f0503c']]); g.beginPath(); g.ellipse(x, y, s, s * 0.85, 0, 0, TAU); g.fill(); g.fillStyle = `rgb(${INK})`; g.fillRect(x - s * 0.45, y - s * 1.02, s * 0.9, s * 0.22); g.fillRect(x - s * 0.45, y + s * 0.8, s * 0.9, s * 0.2); rule(g, x, y + s, x, y + s * 1.8, 3, '#c23326', r, 0.5); }
function house(r, i) {
  const col = r.pick(['#fff3d8', '#ffe2b4', '#d8f0e6', '#ffd9cc']), up = r() < 0.55;
  return light(sprite(700, 620, (g, w, h) => {
    const x0 = 70, x1 = w - 70, mid = h * 0.5; if (up) { wash(g, x0 + 90, h * 0.2, x1 - x0 - 180, h * 0.35, col, r); for (let i = 0; i < 4; i++) windowAt(g, x0 + 130 + i * 86, h * 0.27, 50, 66, r); roof(g, x0 + 70, x1 - 70, h * 0.05, h * 0.15, r, ['#ea6a4c', '#4f97d8', '#f08a3c', '#3fae9a'][i % 4]); }
    wash(g, x0, mid, x1 - x0, h - mid, col, r); frame(g, x0, mid, x1 - x0, h - mid, 5, r, 0.7);
    for (const x of [x0 + 34, x1 - 34 - 92]) windowAt(g, x, h * 0.7, 92, 84, r, true);
    const dx = w / 2; g.fillStyle = '#c8603c'; g.fillRect(dx - 58, h * 0.69, 116, h * 0.31); rule(g, dx, h * 0.69, dx, h, 4, `rgb(${INK})`, r); frame(g, dx - 58, h * 0.69, 116, h * 0.32, 7, r); for (const s of [-1, 1]) ell(g, dx + s * 12, h * 0.85, 5, 5, '#f0c05c');
    if (!up) { g.fillStyle = '#d98a66'; g.fillRect(w * 0.68, h * 0.27, 44, h * 0.15); frame(g, w * 0.68, h * 0.27, 44, h * 0.15, 4, r); }
    roof(g, x0, x1, h * (up ? 0.44 : 0.4), h * 0.19, r, ['#ea6a4c', '#4f97d8', '#f08a3c', '#3fae9a'][i % 4]); for (const x of [0.33, 0.67]) lantern(g, w * x, h * 0.72, 21, r);
  }), { foot: 0.05 });
}
function midrise(r, i) {
  const col = ['#ffd98f', '#ffb394', '#a8e2cf', '#f7c6d8', '#a9d6f5'][i % 5], rows = 4 + ((r() * 3) | 0), cols = 3, aw = ['#ff5f5f', '#3f9fe0', '#ff9a3c', '#3fb878'][i % 4];
  return light(sprite(480, 820, (g, w, h) => {
    const x0 = 44, x1 = 344, x2 = 430, top = h * (0.5 - rows * 0.065), sk = 46; wash(g, x0, top, x1 - x0, h - top, col, r);
    g.save(); g.beginPath(); g.moveTo(x1, top); g.lineTo(x2, top + sk); g.lineTo(x2, h); g.lineTo(x1, h); g.closePath(); g.clip(); wash(g, x1, top, x2 - x1, h - top, col, r); g.fillStyle = 'rgba(80,50,120,.28)'; g.fillRect(x1, top, x2 - x1, h - top); g.restore();
    const fh = (h * 0.8 - top - 30) / rows; for (let j = 0; j < rows; j++) { for (let i = 0; i < cols; i++) windowAt(g, x0 + 30 + i * 88, top + 40 + j * fh, 56, fh * 0.56, r); g.fillStyle = r() < 0.5 ? '#ffe08a' : '#6ab4e0'; g.beginPath(); const y = top + 50 + sk * 0.5 + j * fh * 0.97; g.moveTo(x1 + 24, y); g.lineTo(x1 + 60, y + 15); g.lineTo(x1 + 60, y + 15 + fh * 0.5); g.lineTo(x1 + 24, y + fh * 0.5); g.fill(); rule(g, x0, top + 30 + (j + 0.86) * fh, x1, top + 30 + (j + 0.86) * fh, 2.5, `rgba(${INK},.3)`, r); }
    rule(g, x0, top, x0, h, 6, `rgba(${INK},.4)`, r); rule(g, x1, top, x1, h, 5, `rgba(${INK},.3)`, r); rule(g, x0 - 10, top, x1 + 6, top, 15, '#fffaf0', r, 0.6); brush(g, [[x1, top], [x1 + 45, top + sk * 0.5], [x2 + 6, top + sk]], 13, '#d8cfe0', r, { t0: 0.9, t1: 0.9 });
    if (r() < 0.6) { g.fillStyle = '#9a7a62'; g.fillRect(x0 + 60, top - 62, 74, 48); frame(g, x0 + 60, top - 62, 74, 48, 5, r); rule(g, x0 + 70, top - 14, x0 + 70, top, 5, `rgb(${INK})`, r); rule(g, x0 + 124, top - 14, x0 + 124, top, 5, `rgb(${INK})`, r); } else leaves(g, x0 + 110, top - 22, 70, 22, 60, r, ['#3c8a46', '#68bb58', '#bfe67a'], 9);
    const y = h * 0.82; g.fillStyle = '#6a7fa0'; g.fillRect(x0 + 20, y, x1 - x0 - 40, h - y); windowAt(g, x0 + 36, y + 32, 96, 72, r, true); g.fillStyle = '#c8603c'; g.fillRect(x0 + 180, y + 26, 74, h - y); frame(g, x0 + 180, y + 26, 74, h - y, 5, r);
    for (let i = 0; i < 9; i++) { g.fillStyle = i % 2 ? '#f5ead2' : aw; const a = x0 - 8 + (i * (x1 - x0 + 16)) / 9, q = (x1 - x0 + 16) / 9; g.beginPath(); g.moveTo(a + 5, y - 22); g.lineTo(a + q + 5, y - 22); g.lineTo(a + q, y + 22); g.arc(a + q / 2, y + 22, q / 2, 0, Math.PI); g.closePath(); g.fill(); } rule(g, x0 - 4, y - 22, x1 + 14, y - 22, 6, 'rgba(110,40,60,.5)', r);
  }), { foot: 0.02 });
}
function site(r) {
  return light(sprite(900, 1000, (g, w, h) => {
    const Y = '#ffb92e', K = 'rgba(120,64,30,.75)', cx = w * 0.3, lat = (x0, y0, x1, y1, t, n) => { const dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy), nx = (-dy / l) * t, ny = (dx / l) * t; g.strokeStyle = Y; g.lineWidth = 9; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(x0 + nx * s, y0 + ny * s); g.lineTo(x1 + nx * s, y1 + ny * s); g.stroke(); rule(g, x0 + nx * s, y0 + ny * s, x1 + nx * s, y1 + ny * s, 4, K, r); } for (let i = 0; i < n; i++) { const s = i % 2 ? 1 : -1, a = i / n, b = (i + 1) / n; rule(g, x0 + dx * a + nx * s, y0 + dy * a + ny * s, x0 + dx * b - nx * s, y0 + dy * b - ny * s, 6, r() < 0.5 ? '#d98a1c' : K, r); } };
    lat(cx, h, cx, h * 0.17, 20, 16); lat(cx - 190, h * 0.19, w * 0.97, h * 0.19, 15, 22); rule(g, cx, h * 0.07, cx - 180, h * 0.18, 5, K, r); rule(g, cx, h * 0.07, w * 0.8, h * 0.18, 5, K, r); lat(cx, h * 0.18, cx, h * 0.07, 12, 3); g.fillStyle = '#7d8488'; g.fillRect(cx - 190, h * 0.2, 66, 62); frame(g, cx - 190, h * 0.2, 66, 62, 5, r); g.fillStyle = '#ff6a4a'; g.fillRect(cx + 14, h * 0.215, 56, 58); frame(g, cx + 14, h * 0.215, 56, 58, 5, r);
    const hx = w * 0.78; rule(g, hx, h * 0.2, hx, h * 0.38, 4, K, r); g.fillStyle = '#8c5a3a'; g.fillRect(hx - 62, h * 0.4, 124, 20); frame(g, hx - 62, h * 0.4, 124, 20, 4, r); rule(g, hx, h * 0.38, hx - 56, h * 0.4, 3, K, r); rule(g, hx, h * 0.38, hx + 56, h * 0.4, 3, K, r);
    const X0 = w * 0.42, X1 = w * 0.93; for (let j = 0; j < 4; j++) { const y = h * (0.56 + j * 0.12); wash(g, X0, y, X1 - X0, 24, '#e6ddd2', r); frame(g, X0, y, X1 - X0, 24, 5, r); for (let i = 0; i < 5; i++) { const x = X0 + 12 + (i * (X1 - X0 - 36)) / 4; g.fillStyle = '#cfc6c0'; g.fillRect(x, y + 24, 16, h * 0.1); rule(g, x, y + 24, x, y + h * 0.12, 4, K, r); rule(g, x + 16, y + 24, x + 16, y + h * 0.12, 3, K, r); } if (j < 2) for (let i = 0; i < 6; i++) rule(g, X0 + 20 + i * 80, y, X0 + 20 + i * 80, y - 34, 4, '#a5522e', r); }
    blob(g, w * 0.2, h * 1.02, w * 0.2, h * 0.14, r, 12, 0.12); g.fillStyle = '#d9a066'; g.fill(); for (let i = 0; i < 24; i++) { const x = w * r.r(0.05, 0.36), y = h * r.r(0.91, 0.99); brush(g, [[x, y], [x + 12, y + 10], [x + 18, y + 24]], 6, 'rgba(70,44,34,.45)', r); }
    for (let i = 0; i < 6; i++) { g.fillStyle = i % 2 ? '#f5ead2' : '#c8442f'; g.fillRect(w * (0.42 + i * 0.09), h * 0.935, w * 0.09, 26); } frame(g, w * 0.42, h * 0.935, w * 0.54, 26, 5, r); for (let i = 0; i < 4; i++) rule(g, w * (0.45 + i * 0.16), h * 0.93, w * (0.45 + i * 0.16), h, 7, K, r);
  }), { foot: 0.03 });
}
function tree(r) {
  const G = r.pick([['#3c8a46', '#68bb58', '#bfe67a'], ['#4f9440', '#8cc84e', '#dcf08a'], ['#e0709a', '#ffa3c4', '#ffe0ec'], ['#3c8f6a', '#5fc08a', '#b4ecae']]);
  return light(sprite(560, 760, (g, w, h) => { const cx = w / 2, T = '#6b5146', l = r.r(-40, 40); limb(g, cx, h, cx + l, h * 0.5, 22, 13, l * 0.5, T); const tops = [[0.28, 0.34], [0.5, 0.2], [0.73, 0.32], [0.45, 0.42], [0.62, 0.45]].map(([x, y]) => [w * x + r.r(-20, 20), h * y]); for (const [x, y] of tops) limb(g, cx + l, h * 0.56, x, y, 10, 4, 0, T); bark(g, w, h, r, '#a98a70', '#2b2830'); for (const [x, y] of tops) leaves(g, x, y, w * 0.21, h * 0.13, 120, r, G, 12); }), { foot: 0.05 });
}
function shrub(r) { const G = r.pick([['#3c8a46', '#68bb58', '#bfe67a'], ['#4f9440', '#8cc84e', '#dcf08a']]), f = r.pick(['#ff6f6f', '#ffffff', '#ffd043']); return light(sprite(560, 260, (g, w, h) => { for (const x of [0.2, 0.42, 0.62, 0.82]) leaves(g, w * x, h * 0.66, w * 0.16, h * 0.3, 90, r, G, 10); for (let i = 0; i < 16; i++) ell(g, w * r.r(0.1, 0.9), h * r.r(0.35, 0.8), 8, 7, f); }), { foot: 0.16 }); }
function lamp(r) { return light(sprite(220, 760, (g, w, h) => { const K = '#5a6a88'; brush(g, [[w * 0.3, h], [w * 0.3, h * 0.6], [w * 0.3, h * 0.12], [w * 0.45, h * 0.05], [w * 0.68, h * 0.08]], 17, K, r, { t0: 1, t1: 0.6 }); g.fillStyle = K; g.fillRect(w * 0.3 - 16, h * 0.9, 32, h * 0.1); lantern(g, w * 0.68, h * 0.19, 34, r); }), { foot: 0.03 }); }
function signal(r) { return light(sprite(190, 700, (g, w, h) => { const cx = w / 2; rule(g, cx, h, cx, h * 0.3, 17, '#5a6a88', r); g.fillStyle = '#46546e'; g.fillRect(cx - 44, h * 0.03, 88, 228); ['#ff5340', '#ffc83c', '#4fd07a'].forEach((c, i) => { const y = h * 0.03 + 44 + i * 70; ell(g, cx, y, 27, 27, c); ell(g, cx - 8, y - 9, 8, 6, 'rgba(255,252,236,.75)'); }); }), { foot: 0.03 }); }

function back(W, H, hz, r) {
  const c = mk(W, H), g = c.getContext('2d'), m = Math.max(W, H);
  g.fillStyle = lin(g, 0, 0, 0, hz, [[0, '#3f9fe8'], [0.45, '#8fd0f6'], [0.85, '#d3effa'], [1, `rgb(${MIST})`]]); g.fillRect(0, 0, W, H);
  for (let i = 0; i < 9; i++) puff(g, r() * W, hz * r.r(0, 0.4), m * r.r(0.1, 0.24), m * r.r(0.03, 0.07), r.pick(['255,255,255', '60,150,226']), r.r(0.08, 0.16), r, 5);
  ridge(g, W, r, { base: hz, amp: H * 0.24, n: 4, top: '112,176,214', mid: '150,204,224', haze: MIST, w0: 0.06, w1: 0.12 });
  // skyline: one flat brush per tower, its foot lost in mist
  for (const [n, a, k] of [[17, 0.42, 0.25], [13, 0.66, 0.17]]) { for (let i = 0; i < n; i++) { const x = ((i + r.r(0, 0.6)) / n) * W, w = W * r.r(0.018, 0.042), h = H * k * r.r(0.4, 1), y = hz - h, col = r.pick(['104,158,212', '130,160,218', '150,150,214', '110,182,206']); g.fillStyle = lin(g, 0, y, 0, hz, [[0, `rgba(${MIST},.9)`], [0.7, `rgba(${MIST},.5)`], [1, `rgba(${MIST},0)`]]); g.fillRect(x, y, w, h); g.fillStyle = lin(g, 0, y, 0, hz, [[0, `rgba(${col},${a * 1.3})`], [0.6, `rgba(${col},${a * 0.6})`], [1, `rgba(${col},0)`]]); g.fillRect(x, y, w, h); g.fillRect(x + w * 0.68, y, w * 0.32, h);
    const t = r(); if (t < 0.3) brush(g, [[x + w / 2, y], [x + w / 2, y - h * 0.1], [x + w / 2, y - h * 0.2]], W * 0.003, `rgba(${INK},${a})`, r, { t0: 1, t1: 0 }); else if (t < 0.6) { g.fillStyle = `rgba(${col},${a})`; g.beginPath(); g.moveTo(x - w * 0.1, y); g.quadraticCurveTo(x + w * 0.4, y - h * 0.05, x + w / 2, y - h * 0.16); g.quadraticCurveTo(x + w * 0.6, y - h * 0.05, x + w * 1.1, y); g.fill(); }
     for (let j = 0; j < 7; j++) for (let q = 0; q < 3; q++) if (r() < 0.45) { g.fillStyle = r() < 0.4 ? `rgba(255,236,160,${Math.min(1, a * 1.6)})` : `rgba(255,255,255,${a * 0.8})`; g.fillRect(x + w * (0.14 + q * 0.27), y + h * (0.07 + j * 0.095), w * 0.13, h * 0.045); } }
    for (let i = 0; i < 6; i++) puff(g, r() * W, hz - H * r.r(0.01, 0.07), W * r.r(0.12, 0.26), H * 0.03, MIST, 0.45, r, 4); }
  ridge(g, W, r, { base: hz + 2, amp: H * 0.045, n: 8, top: '112,190,120', mid: '160,214,150', haze: MIST, w0: 0.03, w1: 0.09 });
  g.fillStyle = lin(g, 0, hz - H * 0.04, 0, hz, [[0, `rgba(${MIST},0)`], [1, `rgba(${MIST},1)`]]); g.fillRect(0, hz - H * 0.04, W, H * 0.04 + 2); return c;
}
function ground(W, Hg, P, r) {
  const c = mk(W, Hg), g = c.getContext('2d'), av = P.avenue, X = (x, d) => W / 2 + (x * P.U) / d, road = '#8d95a6';
  g.fillStyle = lin(g, 0, 0, 0, Hg, [[0, `rgb(${MIST})`], [0.14, '#b9e08e'], [0.4, '#9ad468'], [1, '#7cc052']]); g.fillRect(0, 0, W, Hg);
  for (let i = 0; i < 80; i++) { const k = 0.05 + 0.95 * r(), y = k * Hg; puff(g, r() * W, y, W * 0.15 * k, Hg * 0.05 * k, r.pick(['92,176,72', '190,232,110', '240,250,170']), 0.18, r, 3); }
  g.lineCap = 'round'; for (let d = 5; d > 0.98; d *= 0.95) for (let i = 0; i < 8; i++) { const y = Hg / d, x = r() * W, s = r.r(10, 24) / d; for (let k = -1; k <= 1; k++) { g.lineWidth = r.r(1.4, 3.4) / d; g.strokeStyle = r.pick(['rgba(70,140,60,.6)', 'rgba(200,236,120,.8)', 'rgba(90,160,70,.7)']); g.beginPath(); g.moveTo(x + k * s * 0.15, y); g.quadraticCurveTo(x + k * s * 0.2, y - s * 0.6, x + k * s * 0.6, y - s); g.stroke(); } }
  const quad = (pts, col) => { g.fillStyle = col; g.beginPath(); for (const [x, y] of pts) g.lineTo(x, y); g.fill(); }, band = (d, k) => [Hg / (d * (1 + k)), Hg / (d * (1 - k))];
  // pavement first (pale), then the streets in one grey wash
  for (const [k, col, e] of [[HALF + 0.035, '#f6ecd8', 0.06], [HALF, road, 0]]) { quad([[X(av - AV - e, 9), Hg / 9], [X(av + AV + e, 9), Hg / 9], [X(av + AV + e, 0.95), Hg / 0.95], [X(av - AV - e, 0.95), Hg / 0.95]], col); for (const d of LANES) { const [a, b] = band(d, k); g.fillStyle = col; g.fillRect(0, a, W, b - a); } }
  for (const d of LANES) {
    const [a, b] = band(d, HALF), xl = X(av - AV, d), xr = X(av + AV, d); for (const y of [a, b]) for (let x = -20; x < W; ) { const l = W * r.r(0.05, 0.15); if (x + l < xl || x > xr) rule(g, x, y, x + l, y, 7 / d, `rgba(${INK},.45)`, r, 1.6); x += l * r.r(0.95, 1.1); }
    for (let x = 0; x < W; x += 92 / d) if (x + 50 / d < xl || x > xr) rule(g, x, Hg / d, x + 46 / d, Hg / d, 9 / d, 'rgba(252,244,222,.9)', r, 1); for (let i = 0; i < 9; i++) puff(g, r() * W, Hg / d, W * 0.12, (b - a) * 0.4, r() < 0.5 ? '90,90,130' : '255,255,255', 0.08, r, 3);
    for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { const y = a + ((b - a) * (i + 0.5)) / 5, D = Hg / y, x0 = av + s * (AV + 0.05), x1 = av + s * (AV + 0.17); rule(g, X(x0, D), y, X(x1, D), y, ((b - a) / 5) * 0.55, 'rgba(252,244,222,.85)', r, 1); } // crossing stripes
  }
  for (const s of [-1, 1]) for (let d = 8; d > 1; d *= 0.9) { if (LANES.some((q) => Math.abs(d / q - 1) < HALF + 0.05)) continue; rule(g, X(av + s * AV, d), Hg / d, X(av + s * AV, d * 0.9), Hg / (d * 0.9), 6 / d, `rgba(${INK},.45)`, r, 1); }
  for (let d = 7; d > 1; d *= 0.9) rule(g, X(av, d), Hg / d, X(av, d * 0.95), Hg / (d * 0.95), 9 / d, 'rgba(252,244,222,.9)', r, 1);
  mottle(g, W, Hg, 0.25, 4); g.fillStyle = lin(g, 0, 0, 0, Hg * 0.24, [[0, `rgba(${MIST},1)`], [0.46, `rgba(${MIST},.97)`], [1, `rgba(${MIST},0)`]]); g.fillRect(0, 0, W, Hg * 0.24); return c;
}
export const city = {
  hz: 0.42, fog: MIST, fogA: 0.075, far: 4.6, vig: ['40,70,140', 0.2], bgm: 'balls', enter: 'whoosh', lanes: LANES, avenue, back, ground,
  build(seed, P) {
    const r = rng(seed), n0 = (r() * 20) | 0, S = { house: [house(r, n0), house(r, n0 + 1)], mid: [midrise(r, n0), midrise(r, n0 + 1), midrise(r, n0 + 2), midrise(r, n0 + 3)], tree: [tree(r), tree(r), tree(r)], shrub: [shrub(r), shrub(r)], lamp: lamp(r), sig: signal(r) }, st = site(r), out = [], V = P.vis, av = P.avenue, f = P.fit;
    const put = (img, x, d, h, o = {}) => out.push({ img, x, d, h: h * f, ph: r() * 6, flip: r() < 0.5, ...o }), W = (img, h) => ((h * f * img.width) / img.height) * 0.5;
    /** fill one block row from the avenue outwards; gaps get a tree */
    const row = (d, kinds, gap) => { for (const s of [-1, 1]) { let x = av + s * (AV + 0.1); const q = kinds[s < 0 ? 0 : 1].slice(); while (Math.abs(x) < V(d) * 1.05) { const k = q.length ? q.shift() : r.pick(['tree', 'mid', 'house', 'tree']); const [img, h] = k === 'site' ? [st, 1.15] : k === 'house' ? [r.pick(S.house), r.r(0.66, 0.78)] : k === 'mid' ? [r.pick(S.mid), r.r(1, 1.3)] : [r.pick(S.tree), r.r(0.5, 0.75)]; const w = W(img, h) * 0.9; x += s * w; put(img, x, d + r.r(-0.04, 0.04), h, k === 'tree' ? { sway: 0.012, shade: 1 } : k === 'site' ? { flip: s > 0 } : {}); x += s * (w + r.r(...gap)); } } };
    const a = r() < 0.5 ? [['tree', 'house', 'tree'], ['site']] : [['site'], ['tree', 'house', 'tree']];
    row(1.98, a, [0.25, 0.55]); row(3.2, [r() < 0.5 ? ['mid', 'house', 'mid'] : ['house', 'tree', 'mid'], ['mid', 'tree', 'house', 'mid']], [0.08, 0.3]); row(5, [['mid', 'mid', 'tree'], ['house', 'mid', 'mid']], [0.02, 0.2]);
    for (const [d, n] of [[1.75, 3], [2.95, 4], [4.7, 4]]) for (let i = 0; i < n; i++) { const x = (((i + 0.5) / n) * 2 - 1) * V(d) + r.r(-0.15, 0.15); if (Math.abs(x - av) > AV + 0.1) put(S.lamp, x, d, 0.5); }
    put(S.sig, av - AV - 0.1, 1.72, 0.44); put(S.sig, av + AV + 0.1, 2.12, 0.44); put(S.sig, av - AV - 0.1, 2.9, 0.44);
    for (let i = 0; i < 9; i++) { const d = r.pick([1.78, 2.95]), x = r.r(-1, 1) * V(d); if (Math.abs(x - av) > AV + 0.25) put(r.pick(S.shrub), x, d, 0.13); }
    const s = av > 0 ? -1 : 1; put(r.pick(S.tree), s * V(1.08) * 1.0, 1.08, 0.62, { sway: 0.012, shade: 1 }); put(r.pick(S.shrub), -s * V(1.05) * 0.85, 1.05, 0.17); put(r.pick(S.shrub), s * V(1.03) * 0.55, 1.03, 0.14);
    return { props: out, gate: null };
  },
  init(W, H, r) { return { c: sky(r, '150,186,226', '238,247,255'), shade: shade(r, '40,70,110'), sh: [[0.2, 1.4, 0.9], [0.7, 2.4, 1.1], [0.4, 3.6, 1.2]], p: Array.from({ length: 14 }, () => [r(), r(), r.r(0.6, 1.4), r() * 6]), b: [r(), r.r(0.08, 0.2)] }; },
  onGround: drawShade,
  behind(g, W, H, t, A) {
    const u = Math.max(W, H) / 1000; drawSky(g, W, H, t, A.c);
    const X = ((A.b[0] + t * 0.00022) % 1.2 - 0.1) * W; g.strokeStyle = 'rgba(70,80,120,.6)'; g.lineWidth = 2 * u; g.lineCap = 'round'; for (let i = 0; i < 5; i++) { const x = X - i * 19 * u, y = A.b[1] * H + (i % 3) * 9 * u, f = Math.sin(t * 0.16 + i) * 5 * u; g.beginPath(); g.moveTo(x - 8 * u, y - f); g.quadraticCurveTo(x - 3 * u, y - 2 * u, x, y); g.quadraticCurveTo(x + 3 * u, y - 2 * u, x + 8 * u, y - f); g.stroke(); }
  },
  front(g, W, H, t, A) { // petals on the wind
    const u = Math.max(W, H) / 1000; for (const [a, b, s, p] of A.p) { const x = ((a + t * 0.0004 * s) % 1) * W, y = ((b + t * 0.0005 * s) % 1) * H + Math.sin(t * 0.02 + p) * 14 * u; ell(g, x, y, 4.6 * s * u, 2.6 * s * u, 'rgba(255,170,200,.85)', t * 0.02 + p); }
  },
};
