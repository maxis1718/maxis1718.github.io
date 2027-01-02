// The sea bed: rock arch cave, kelp forest, corals, anemones, sponges. Each prop = baked, lit sprite standing at (x, d).
import { rng, mk, lin, rad, ell, blob, light, inkify, sprite, brush, puff, ridge, mottle, TAU, clamp, INK } from './paint.js';

const R = [['#7fa3a6', '#dfe0cc', '#3f5c6b'], ['#8f9a9c', '#e6dfca', '#4a5364'], ['#6f9f97', '#d9dfc6', '#35596a']];
function rockTex(g, w, h, r, pal) {
  g.save(); g.globalCompositeOperation = 'source-atop';
  for (let i = 0; i < 70; i++) { const x = r() * w, y = r() * h; blob(g, x, y, w * r.r(0.02, 0.09), h * r.r(0.01, 0.05), r, 8, 0.3); g.fillStyle = r() < 0.5 ? pal[1] : pal[2]; g.globalAlpha = r.r(0.08, 0.3); g.fill(); }
  // axe-cut strokes: short slanted brush marks that follow the face of the rock
  for (let i = 0; i < 75; i++) { const x = r() * w, y = h * r.r(0.05, 0.95), l = h * r.r(0.05, 0.16), s = x < w / 2 ? -1 : 1, p = []; for (let k = 0; k < 4; k++) p.push([x + s * l * 0.3 * k * r.r(0.6, 1.3), y + l * 0.33 * k]); g.globalAlpha = r.r(0.15, 0.55); brush(g, p, w * r.r(0.006, 0.02), `rgb(${INK})`, r); }
  // algae
  for (let i = 0; i < 26; i++) { g.globalAlpha = r.r(0.2, 0.5); ell(g, r() * w, h * r.r(0.02, 0.5), w * r.r(0.01, 0.04), h * r.r(0.006, 0.018), r.pick(['#4f9f86', '#3f8f9c', '#c9737f'])); }
  g.restore();
}
function tuft(g, x, y, s, r, cols) { g.lineCap = 'round'; for (let i = 0; i < 9; i++) { const a = -Math.PI / 2 + (r() - 0.5) * 1.7, l = s * r.r(0.5, 1); g.strokeStyle = r.pick(cols); g.lineWidth = s * 0.09; g.beginPath(); g.moveTo(x + (r() - 0.5) * s * 0.4, y); g.quadraticCurveTo(x + Math.cos(a) * l * 0.3, y - l * 0.6, x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); } }
function rock(r) {
  const pal = r.pick(R), w = 520, h = 330;
  return light(sprite(w, h, (g) => {
    for (const [x, y, a, b] of [[0.66, 0.68, 0.28, 0.34], [0.36, 0.56, 0.32, 0.46], [0.2, 0.8, 0.18, 0.22]]) { blob(g, w * x, h * y, w * a, h * b, r, 10, 0.13); g.fillStyle = lin(g, 0, h * (y - b), 0, h, [[0, pal[1]], [0.45, pal[0]], [1, pal[2]]]); g.fill(); }
    rockTex(g, w, h, r, pal);
    for (let i = 0; i < 4; i++) tuft(g, w * r.r(0.15, 0.8), h * r.r(0.18, 0.4), h * 0.12, r, ['#3f8f78', '#79b795', '#e58bb4']);
  }), { lo: 0.4, foot: 0.16 });
}
/** cave = two sprites: the dark inside (behind) and the arch (in front). Swimmers pass between them. */
function cave(r) {
  const w = 1150, h = 800, pal = r.pick(R);
  const hole = (g, k = 1) => { g.beginPath(); g.moveTo(w * (0.5 - 0.23 * k), h * 1.05); g.bezierCurveTo(w * (0.5 - 0.3 * k), h * 0.42, w * 0.38, h * (0.5 - 0.22 * k), w * 0.52, h * (0.5 - 0.22 * k)); g.bezierCurveTo(w * 0.7, h * (0.52 - 0.22 * k), w * (0.5 + 0.29 * k), h * 0.6, w * (0.5 + 0.24 * k), h * 1.05); g.closePath(); };
  const inside = inkify(sprite(w, h, (g) => {
    hole(g, 1.14); g.fillStyle = rad(g, w * 0.5, h * 0.66, w * 0.36, [[0, '#8fb9b5'], [0.35, '#4f8590'], [0.75, '#2b5566'], [1, '#22394c']]); g.fill();
    g.save(); g.globalCompositeOperation = 'source-atop'; for (let i = 0; i < 9; i++) puff(g, w * r.r(0.3, 0.7), h * r.r(0.35, 0.9), w * 0.12, h * 0.1, r() < 0.5 ? '24,44,62' : '170,205,190', 0.25, r, 3);
    for (let i = 0; i < 16; i++) { const x = w * r.r(0.32, 0.68), y = h * r.r(0.4, 0.85), s = r.r(3, 7); g.fillStyle = rad(g, x, y, s * 4, [[0, 'rgba(255,236,170,.8)'], [1, 'rgba(255,236,170,0)']]); g.fillRect(x - s * 4, y - s * 4, s * 8, s * 8); ell(g, x, y, s * 0.5, s * 0.5, '#fffbe6'); }
    g.restore();
  }), { line: 0, foot: 0.2, pool: 0 });
  const arch = light(sprite(w, h, (g) => {
    const lumps = [[0.5, 0.42, 0.34, 0.36], [0.24, 0.66, 0.2, 0.4], [0.78, 0.66, 0.2, 0.42], [0.36, 0.34, 0.2, 0.24], [0.66, 0.36, 0.2, 0.25], [0.12, 0.88, 0.12, 0.2], [0.9, 0.86, 0.1, 0.24]];
    for (const [x, y, a, b] of lumps) { blob(g, w * x, h * y, w * a, h * b, r, 13, 0.1); g.fillStyle = lin(g, 0, h * (y - b), 0, h * (y + b), [[0, pal[1]], [0.4, pal[0]], [1, pal[2]]]); g.fill(); }
    rockTex(g, w, h, r, pal); rockTex(g, w, h, r, pal);
    g.save(); g.globalCompositeOperation = 'source-atop'; hole(g, 1.07); g.lineWidth = w * 0.05; g.strokeStyle = 'rgba(38,44,56,.25)'; g.stroke();  g.restore();
    g.globalCompositeOperation = 'destination-out'; hole(g); g.fill(); g.globalCompositeOperation = 'source-over';
    for (let i = 0; i < 11; i++) { const a = Math.PI * r.r(1.08, 1.92); tuft(g, w * (0.5 + Math.cos(a) * 0.36), h * (0.52 + Math.sin(a) * 0.38), h * r.r(0.05, 0.1), r, r.pick([['#3f8f78', '#79b795'], ['#c9566a', '#e59a98'], ['#d9963f', '#eec27a']])); }
    for (let i = 0; i < 7; i++) { const x = w * r.r(0.4, 0.62), l = h * r.r(0.05, 0.16); g.strokeStyle = r.pick(['#4fae82', '#3f9a76', '#7fd0a0']); g.lineWidth = w * 0.007; g.lineCap = 'round'; g.beginPath(); g.moveTo(x, h * 0.25); g.quadraticCurveTo(x + 10, h * 0.25 + l * 0.6, x - 4, h * 0.27 + l); g.stroke(); }
  }), { lo: 0.38, foot: 0.09 });
  return { inside, arch };
}
function branchCoral(r) {
  const [a, b, t] = r.pick([['#c43d3a', '#ea7c64', '#f7c9ae'], ['#d9702f', '#f2a661', '#fae0b4'], ['#8d6bb0', '#bda0d0', '#e8d8e4'], ['#c8486a', '#ec8b98', '#f9d5cc']]);
  return light(sprite(440, 460, (g, w, h) => {
    g.lineCap = 'round';
    const tips = [], br = (x, y, an, len, wd, d) => { const x1 = x + Math.cos(an) * len, y1 = y + Math.sin(an) * len; g.strokeStyle = lin(g, x - wd, 0, x + wd, 0, [[0, b], [1, a]]); g.lineWidth = wd; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo((x + x1) / 2 + (r() - 0.5) * len * 0.3, (y + y1) / 2, x1, y1); g.stroke(); if (!d) { tips.push([x1, y1, wd]); return; } const n = r() < 0.35 ? 3 : 2; for (let i = 0; i < n; i++) br(x1, y1, an + (i - (n - 1) / 2) * r.r(0.55, 0.85) + (r() - 0.5) * 0.2, len * r.r(0.68, 0.84), wd * 0.76, d - 1); };
    for (let i = -1; i <= 1; i++) br(w / 2 + i * w * 0.05, h * 0.98, -Math.PI / 2 + i * 0.5, h * 0.215, w * 0.085, 4);
    for (const [x, y, s] of tips) { ell(g, x, y, s * 0.72, s * 0.72, t);  }
    g.save(); g.globalCompositeOperation = 'source-atop'; for (let i = 0; i < 380; i++) { g.globalAlpha = 0.5; ell(g, r() * w, r() * h, 1.8, 1.8, t); } g.restore();
  }), { lo: 0.32, line: 0.7, R: 5 });
}
function fan(r) {
  const [a, b] = r.pick([['#7d5aa8', '#b593cc'], ['#bf4467', '#e78fa0'], ['#c8862a', '#edc069']]);
  return light(sprite(460, 480, (g, w, h) => {
    g.lineCap = 'round'; g.strokeStyle = a;
    const br = (x, y, an, len, wd, d) => { const x1 = x + Math.cos(an) * len, y1 = y + Math.sin(an) * len; g.lineWidth = wd; g.strokeStyle = d > 3 ? a : b; g.beginPath(); g.moveTo(x, y); g.lineTo(x1, y1); g.stroke(); if (!d) return; br(x1, y1, an - r.r(0.14, 0.34), len * 0.86, wd * 0.74, d - 1); br(x1, y1, an + r.r(0.14, 0.34), len * 0.86, wd * 0.74, d - 1); };
    br(w / 2, h * 0.99, -Math.PI / 2, h * 0.15, w * 0.045, 7);
  }), { lo: 0.2, line: 0.5, R: 5 });
}
function brain(r) {
  const [a, b, c] = r.pick([['#d98468', '#f6d2b2', '#a04a40'], ['#7db08a', '#dbe8bd', '#3f7a66'], ['#dcae55', '#f8e6ae', '#a3702f']]);
  return light(sprite(420, 270, (g, w, h) => {
    blob(g, w / 2, h * 0.72, w * 0.46, h * 0.66, r, 14, 0.04); g.fillStyle = a; g.fill();
    g.save(); g.globalCompositeOperation = 'source-atop'; g.lineCap = 'round';
    for (let i = 0; i < 85; i++) { let x = r() * w, y = r() * h, an = r() * TAU; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 7; k++) { an += (r() - 0.5) * 1.9; x += Math.cos(an) * 13; y += Math.sin(an) * 9; g.lineTo(x, y); } g.strokeStyle = c; g.globalAlpha = 0.55; g.lineWidth = 6; g.stroke(); g.translate(-1.5, -2.5); g.strokeStyle = b; g.globalAlpha = 0.8; g.lineWidth = 2.6; g.stroke(); g.translate(1.5, 2.5); }
    g.restore();
  }), { hi: 0.3, lo: 0.42, foot: 0.16 });
}
function sponge(r) {
  const [a, b, c] = r.pick([['#dd9a3c', '#f6d78f', '#96561f'], ['#cf6480', '#f3b9b4', '#863652'], ['#55a5a5', '#c2e0cc', '#2a6673']]);
  return light(sprite(360, 430, (g, w, h) => {
    for (let i = 0; i < 6; i++) { const x = w * (0.16 + i * 0.136), tw = w * r.r(0.075, 0.1), top = h * r.r(0.08, 0.5), bx = w / 2 + (x - w / 2) * 0.45;
      g.beginPath(); g.moveTo(bx - tw * 0.7, h * 0.99); g.quadraticCurveTo(x - tw * 1.2, h * 0.6, x - tw, top); g.lineTo(x + tw, top); g.quadraticCurveTo(x + tw * 1.1, h * 0.6, bx + tw * 0.7, h * 0.99); g.closePath(); g.fillStyle = lin(g, x - tw, 0, x + tw, 0, [[0, b], [0.5, a], [1, c]]); g.fill();
      for (let k = 0; k < 24; k++) ell(g, x + (r() - 0.5) * tw * 1.5, top + r() * (h * 0.9 - top), 3, 2.4, 'rgba(110,40,30,.22)');
      ell(g, x, top, tw, tw * 0.38, b); ell(g, x, top + 2, tw * 0.68, tw * 0.24, c); }
  }), { hi: 0.15, foot: 0.1 });
}
function anemone(r) {
  const [a, b] = r.pick([['#ff86b8', '#ffe1ef'], ['#8ee0a0', '#f0ffe0'], ['#ffa35c', '#fff0cf']]);
  return light(sprite(380, 260, (g, w, h) => {
    g.fillStyle = lin(g, 0, h * 0.5, 0, h, [[0, '#a05a86'], [1, '#6d3c66']]); g.beginPath(); g.ellipse(w / 2, h, w * 0.25, h * 0.42, 0, Math.PI, TAU); g.fill();
    g.lineCap = 'round';
    for (let i = 0; i < 64; i++) { const k = r() * 2 - 1, x = w / 2 + k * w * 0.2, y = h * r.r(0.55, 0.72), l = h * r.r(0.3, 0.5), x1 = x + k * w * 0.24 + (r() - 0.5) * 24, y1 = y - l * (1 - Math.abs(k) * 0.45); g.strokeStyle = lin(g, 0, y, 0, y1, [[0, a], [1, b]]); g.lineWidth = 10; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + k * 20, y - l * 0.6, x1, y1); g.stroke(); ell(g, x1, y1, 7, 7, b); }
  }), { lo: 0.2, line: 0.5, R: 5, foot: 0.1 });
}
/** straight kelp blade; the stage bends it every frame */
function kelp(r) {
  const [a, b, c] = r.pick([['#3f8f78', '#a9cf9f', '#22524f'], ['#5f9455', '#c9d68c', '#32553a'], ['#2f7f8c', '#96c8b8', '#234a5c'], ['#8a8f3f', '#d9cf85', '#4b5230']]);
  return inkify(sprite(230, 1150, (g, w, h) => {
    const cx = w / 2, o = r() * 6, sx = (y) => cx + Math.sin(y * 0.011 + o) * 9; let y = h * 0.97, s = r() < 0.5 ? 1 : -1;
    const leaf = (Y, S, l, up, fat) => { // one pressed-and-lifted brush leaf: dark root, pale wet tip, one ink vein
      const x = sx(Y), tx = x + S * l, ty = Y - up, mx = x + S * l * 0.45, my = Y - up * 0.28; g.globalAlpha = 0.93; g.fillStyle = lin(g, x, Y, tx, ty, [[0, c], [0.45, a], [1, b]]); g.beginPath(); g.moveTo(x, Y); g.bezierCurveTo(mx, my + fat, tx - S * l * 0.1, ty + fat * 1.3, tx, ty); g.bezierCurveTo(tx - S * l * 0.35, ty + fat * 0.1, mx - S * l * 0.2, my - fat * 0.7, x, Y); g.fill();
      g.globalAlpha = 0.5; brush(g, [[x, Y], [mx, my + fat * 0.12], [tx, ty]], 3.2, `rgb(${INK})`, r, { t0: 0.8, t1: 0 }); g.globalAlpha = 1; };
    while (y > h * 0.07) { const k = y / h, n = r() < 0.3 ? 2 : 1; for (let i = 0; i < n; i++) { leaf(y, s, w * r.r(0.26, 0.46) * (0.6 + 0.45 * k), h * r.r(0.05, 0.12), r.r(12, 24)); s = -s; } y -= h * r.r(0.022, 0.058); if (r() < 0.2) s = -s; }
    const st = []; for (let i = 0; i <= 14; i++) st.push([sx(h * (1 - i * 0.069)), h * (1 - i * 0.069)]); brush(g, st, 13, c, r, { t0: 1, t1: 0.15 });
    leaf(h * 0.09, 1, w * 0.12, h * 0.07, 12); leaf(h * 0.1, -1, w * 0.16, h * 0.05, 12);
  }), { line: 0.55, R: 5, mot: 0.6, foot: 0.03, pool: 0.25 });
}
function grassClump(r) {
  const cols = r.pick([['#4a947c', '#a9cf9f', '#285a56'], ['#8f9f48', '#dcd88c', '#525f34'], ['#a8506c', '#e2a19c', '#64324f']]);
  return light(sprite(330, 400, (g, w, h) => { g.lineCap = 'round'; for (let i = 0; i < 46; i++) { const x = w / 2 + (r() - 0.5) * w * 0.35, k = (r() - 0.5) * 2, l = h * r.r(0.45, 0.93); g.strokeStyle = lin(g, 0, h, 0, h - l, [[0, cols[2]], [0.5, cols[0]], [1, cols[1]]]); g.lineWidth = r.r(4, 9); g.beginPath(); g.moveTo(x, h); g.quadraticCurveTo(x + k * 10, h - l * 0.6, x + k * w * 0.26, h - l); g.stroke(); } }), { lo: 0.1, line: 0.4, R: 5, foot: 0.08 });
}

function back(W, H, hz, r) {
  const c = mk(W, H), g = c.getContext('2d'), m = Math.max(W, H);
  g.fillStyle = lin(g, 0, 0, 0, hz, [[0, '#eef0dc'], [0.16, '#b9dcd2'], [0.45, '#7dbcc2'], [0.75, '#8cc4c4'], [1, '#bedcd4']]); g.fillRect(0, 0, W, H);
  // wet washes of azurite and malachite running into each other, paper left open where the light falls
  for (let i = 0; i < 13; i++) puff(g, r() * W, hz * r.r(0.15, 0.72), m * r.r(0.12, 0.28), m * r.r(0.05, 0.12), r.pick(['38,112,140', '30,92,128', '74,150,140']), r.r(0.16, 0.32), r, 5);
  puff(g, W * r.r(0.3, 0.7), 0, m * 0.34, H * 0.2, '255,250,228', 0.6, r, 6);
  ridge(g, W, r, { base: hz, amp: H * 0.27, n: 4, top: '64,128,146', mid: '110,168,164', a: 0.55, paper: '190,220,212', ink: 0.25, w0: 0.05, w1: 0.1 });
  ridge(g, W, r, { base: hz, amp: H * 0.19, n: 6, top: '40,106,130', mid: '92,160,146', a: 0.75, paper: '205,226,214', ink: 0.45, w0: 0.03, w1: 0.08 });
  ridge(g, W, r, { base: hz + 2, amp: H * 0.09, n: 8, top: '44,92,110', mid: '96,150,132', a: 0.75, paper: '220,232,218', ink: 0.6, w0: 0.02, w1: 0.07 });
  mottle(g, W, H, 0.9, 4);
  for (let i = 0; i < 8; i++) puff(g, r() * W, hz - H * r.r(0, 0.05), W * r.r(0.15, 0.3), H * 0.03, '204,228,218', 0.45, r, 4);
  g.fillStyle = lin(g, 0, hz - H * 0.06, 0, hz, [[0, 'rgba(190,220,212,0)'], [1, 'rgba(190,220,212,1)']]); g.fillRect(0, hz - H * 0.06, W, H * 0.06 + 2);
  return c;
}
function ground(W, Hg, P, r) {
  const c = mk(W, Hg), g = c.getContext('2d');
  g.fillStyle = lin(g, 0, 0, 0, Hg, [[0, 'rgb(190,220,212)'], [0.12, '#bfd9cb'], [0.34, '#dfdcbd'], [0.65, '#ecdbb0'], [1, '#dfc691']]); g.fillRect(0, 0, W, Hg);
  for (let i = 0; i < 60; i++) { const k = lerpK(0.05, 1, r()), y = k * Hg; puff(g, r() * W, y, W * 0.16 * k, Hg * 0.06 * k, r.pick(['88,140,140', '176,128,72', '255,248,224', '120,150,130']), 0.16, r, 3); }
  for (let d = 1; d < 5; d *= 1.085) for (let i = 0; i < 9; i++) { if (r() < 0.45) continue; const y = Hg / d + r.r(-6, 6) / d, x = r() * W, l = (W * r.r(0.05, 0.16)) / d, h = r.r(4, 12) / d, p = []; for (let k = 0; k <= 6; k++) p.push([x + (l * k) / 6, y - Math.sin((k / 6) * Math.PI) * h]); brush(g, p, r.r(3, 7) / d, `rgba(122,86,52,${0.34 / Math.sqrt(d)})`, r); } // sand ripples, lifted brush
  for (let i = 0; i < 90; i++) { const y = Hg * lerpK(0.14, 1, r()), s = (y / Hg) * r.r(4, 11), x = r() * W; ell(g, x + 2, y + s * 0.4, s * 1.2, s * 0.45, `rgba(${INK},.22)`); ell(g, x, y, s, s * 0.6, r.pick(['#f3ead4', '#d9a48c', '#a9b5b0', '#cdbb95', '#8d9a9c'])); brush(g, [[x - s, y + s * 0.1], [x - s * 0.5, y - s * 0.5], [x + s * 0.4, y - s * 0.55], [x + s, y]], s * 0.28, `rgba(${INK},.55)`, r); }
  for (let i = 0; i < 5; i++) { const y = Hg * r.r(0.4, 0.95), s = (y / Hg) * r.r(18, 28), x = r() * W, col = r.pick(['#d96b3c', '#c8485a', '#dba03e']); g.save(); g.translate(x, y); g.scale(1, 0.5); g.rotate(r() * 6); g.lineJoin = 'round'; for (const [q, cc] of [[0.42, `rgba(${INK},.7)`], [0.28, col]]) { g.beginPath(); for (let k = 0; k < 10; k++) { const a = (k * Math.PI) / 5, z = k % 2 ? s * 0.42 : s; g.lineTo(Math.cos(a) * z, Math.sin(a) * z); } g.closePath(); g.lineWidth = s * q; g.strokeStyle = g.fillStyle = cc; g.stroke(); g.fill(); } for (let k = 0; k < 5; k++) for (let q = 1; q < 4; q++) ell(g, Math.cos(k * 1.257) * s * q * 0.24, Math.sin(k * 1.257) * s * q * 0.24, 2, 2, '#fbe6c4'); g.restore(); }
  mottle(g, W, Hg, 0.8, 4); g.fillStyle = lin(g, 0, 0, 0, Hg * 0.09, [[0, 'rgba(190,220,212,1)'], [1, 'rgba(190,220,212,0)']]); g.fillRect(0, 0, W, Hg * 0.09);
  return c;
}
const lerpK = (a, b, k) => a + (b - a) * k;

export const sea = {
  hz: 0.5, fog: '188,219,212', fogA: 0.15, far: 4.8, bgm: 'paint', enter: 'splash',
  back, ground,
  /** place(kind, x, d, opts) */
  build(seed, P) {
    const r = rng(seed), S = { rock: [rock(r), rock(r)], coral: [branchCoral(r), branchCoral(r), branchCoral(r)], fan: [fan(r), fan(r)], brain: [brain(r), brain(r)], sponge: [sponge(r), sponge(r)], anem: [anemone(r), anemone(r)], kelp: [kelp(r), kelp(r), kelp(r)], grass: [grassClump(r), grassClump(r)] };
    const out = [], side = r() < 0.5 ? -1 : 1, V = P.vis; // V(d) = half-width of what the screen shows at depth d
    // the cave stands at middle depth, left or right
    const cv = cave(r), cd = r.r(2.3, 2.6), cx = side * V(cd) * r.r(0.36, 0.5), cu = 1.2 * P.fitA, q = (cd + 0.28) / (cd - 0.28);
    out.push({ img: cv.inside, x: cx * q, d: cd + 0.28, h: cu * q * 0.97, bare: 1 }, { img: cv.arch, x: cx, d: cd - 0.28, h: cu });
    const gate = { x: cx, d: cd, y: cu * 0.27, w: cu * 0.3 };
    // kelp forests: a big one opposite the cave, others anywhere, a few blades right in front of the glass
    const forest = (x, d, n, h) => { for (let i = 0; i < n; i++) out.push({ img: r.pick(S.kelp), x: x + r.r(-0.3, 0.3) * P.fit, d: clamp(d + r.r(-0.35, 0.35), 0.93, 5), h: h * r.r(0.7, 1.15), bend: 1, ph: r() * 6, amp: r.r(0.8, 1.3), flip: r() < 0.5 }); };
    forest(-side * V(2.2) * r.r(0.3, 0.6), 2.2, 9, 1.25 * P.fit); forest(r.r(-0.3, 0.3) * V(3.4), 3.5, 8, 1.35 * P.fit); forest(side * V(4.2) * r.r(0.5, 0.9), 4.2, 7, 1.4 * P.fit);
    forest(-side * V(1.35) * r.r(0.05, 0.4), 1.45, 4, 0.72 * P.fit); forest(-side * V(1) * r.r(0.9, 1), 1.02, 4, 0.95 * P.fit); forest(side * V(1) * r.r(0.92, 1.02), 1.02, 3, 0.7 * P.fit);
    const spots = P.scatter(r, 30, 1.15, 4.8, [[cx, cd, 0.75]]);
    const kinds = ['coral', 'fan', 'brain', 'grass', 'rock', 'sponge', 'coral', 'anem', 'grass', 'coral', 'brain', 'fan'], hh = { coral: 0.3, fan: 0.34, brain: 0.14, grass: 0.24, rock: 0.24, sponge: 0.28, anem: 0.15 };
    spots.forEach((s, i) => { const k = kinds[i % kinds.length], sway = { grass: 0.07, fan: 0.025, anem: 0.035 }[k] || 0; out.push({ img: r.pick(S[k]), x: s.x, d: s.d, h: hh[k] * P.fit * r.r(0.75, 1.3) * (s.d < 1.5 ? 0.8 : 1), sway, ph: r() * 6, flip: r() < 0.5 }); });
    return { props: out, gate };
  },
  init(W, H, r) {
    const bub = sprite(64, 64, (g) => { g.fillStyle = rad(g, 32, 32, 27, [[0, 'rgba(255,255,248,.05)'], [0.75, 'rgba(255,255,248,.22)'], [1, 'rgba(255,255,248,.5)']]); g.beginPath(); g.arc(32, 32, 27, 0, TAU); g.fill(); for (const [a, b, w, k] of [[2.6, 5.2, 4, 0.75], [5.5, 8.2, 2.6, 0.5]]) { const p = []; for (let i = 0; i <= 9; i++) { const q = a + ((b - a) * i) / 9; p.push([32 + Math.cos(q) * 27, 32 + Math.sin(q) * 27]); } brush(g, p, w, `rgba(44,84,100,${k})`, r); } ell(g, 23, 22, 5, 3.4, 'rgba(255,255,250,.95)', -0.7); });
    const ray = mk(128, 128), q = ray.getContext('2d'), im = q.createImageData(128, 128); for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) { const i = (y * 128 + x) * 4; im.data[i] = 255; im.data[i + 1] = 251; im.data[i + 2] = 226; im.data[i + 3] = 255 * Math.pow(Math.sin((x / 127) * Math.PI), 2) * Math.pow(1 - y / 127, 1.3) * (0.75 + 0.25 * Math.sin(x * 0.37)); } q.putImageData(im, 0, 0);
    return { bub, ray, b: Array.from({ length: 26 }, () => ({ x: r(), y: r(), s: r.r(0.4, 1.6), v: r.r(0.5, 1.2), p: r() * 6 })), m: Array.from({ length: 60 }, () => [r(), r(), r.r(0.5, 1.6)]), sch: [0, 1].map(() => ({ y: r.r(0.18, 0.42), v: r.r(0.00018, 0.0003) * (r() < 0.5 ? -1 : 1), o: r(), f: Array.from({ length: 16 }, () => [r.r(-1, 1), r.r(-1, 1), r() * 6]) })) };
  },
  behind(g, W, H, t, A) { // a distant school, before the fog
    const u = Math.max(W, H) / 1000;
    for (const s of A.sch) { const X = ((((s.o + t * s.v) % 1.3) + 1.3) % 1.3 - 0.15) * W, dir = Math.sign(s.v); g.fillStyle = 'rgba(36,66,84,.6)'; for (const [a, b, p] of s.f) { const x = X + a * 62 * u + Math.sin(t * 0.02 + p) * 6 * u, y = s.y * H + b * 22 * u + Math.sin(t * 0.03 + p * 2) * 5 * u, w = 8 * u; g.beginPath(); g.ellipse(x, y, w, w * 0.42, 0, 0, TAU); g.fill(); g.beginPath(); g.moveTo(x - dir * w * 0.7, y); g.lineTo(x - dir * w * 1.6, y - w * 0.5); g.lineTo(x - dir * w * 1.6, y + w * 0.5); g.fill(); } }
  },
  front(g, W, H, t, A, hz) {
    const u = Math.max(W, H) / 1000;
    for (let i = 0; i < 4; i++) { const x = W * (i * 0.27 - 0.02) + Math.sin(t * 0.005 + i * 2) * 50 * u, w = (130 + (i % 3) * 70) * u; g.globalAlpha = 0.24 + 0.12 * Math.sin(t * 0.011 + i * 1.9); g.setTransform(w / 128, 0, (0.3 * (H * 0.9)) / 128, (H * 0.9) / 128, x, -4); g.drawImage(A.ray, 0, 0); } g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalAlpha = 1; g.fillStyle = 'rgba(255,253,238,.55)'; for (const [a, b, s] of A.m) { const x = ((a + t * 0.00006 * s) % 1) * W, y = b * H + Math.sin(t * 0.012 + a * 40) * 12 * u; g.fillRect(x, y, s * 1.5 * u, s * 1.5 * u); }
    for (const b of A.b) { const y = (((b.y - t * 0.0011 * b.v) % 1) + 1) % 1, R0 = b.s * 7 * u * (1.2 - y * 0.4), x = ((Math.floor(b.x * 7) + 0.5) / 7) * W + Math.sin(t * 0.04 + b.p) * 9 * u + b.p * 6 * u; g.drawImage(A.bub, x - R0, y * H - R0, R0 * 2, R0 * 2); }
  },
};
