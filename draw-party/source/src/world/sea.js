// The sea bed: rock arch cave, kelp forest, corals, anemones, sponges. Each prop = baked, lit sprite standing at (x, d).
import { rng, mk, lin, rad, ell, blob, light, rootIn, sprite, puff, ridge, TAU, clamp } from './paint.js';

const R = [['#8b93b8', '#b9bfdb', '#5d6288'], ['#9a8fb0', '#c8bdd8', '#675c80'], ['#7f9bb0', '#b2cad8', '#51697f']];
function rockTex(g, w, h, r, pal) {
  g.save(); g.globalCompositeOperation = 'source-atop';
  for (let i = 0; i < 70; i++) { const x = r() * w, y = r() * h; blob(g, x, y, w * r.r(0.02, 0.09), h * r.r(0.01, 0.05), r, 8, 0.3); g.fillStyle = r() < 0.5 ? pal[1] : pal[2]; g.globalAlpha = r.r(0.08, 0.3); g.fill(); }
  g.globalAlpha = 0.5; g.strokeStyle = pal[2]; g.lineWidth = w * 0.006; g.lineCap = 'round';
  for (let i = 0; i < 9; i++) { let x = r() * w, y = r() * h; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 5; k++) { x += (r() - 0.5) * w * 0.07; y += h * r.r(0.01, 0.05); g.lineTo(x, y); } g.stroke(); }
  // algae
  for (let i = 0; i < 26; i++) { g.globalAlpha = r.r(0.2, 0.5); ell(g, r() * w, h * r.r(0.02, 0.5), w * r.r(0.01, 0.04), h * r.r(0.006, 0.018), r.pick(['#7cc9a0', '#5fb58c', '#d98fb4'])); }
  g.restore();
}
function tuft(g, x, y, s, r, cols) { g.lineCap = 'round'; for (let i = 0; i < 9; i++) { const a = -Math.PI / 2 + (r() - 0.5) * 1.7, l = s * r.r(0.5, 1); g.strokeStyle = r.pick(cols); g.lineWidth = s * 0.09; g.beginPath(); g.moveTo(x + (r() - 0.5) * s * 0.4, y); g.quadraticCurveTo(x + Math.cos(a) * l * 0.3, y - l * 0.6, x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); } }
function rock(r) {
  const pal = r.pick(R), w = 520, h = 330;
  return light(sprite(w, h, (g) => {
    for (const [x, y, a, b] of [[0.66, 0.68, 0.28, 0.34], [0.36, 0.56, 0.32, 0.46], [0.2, 0.8, 0.18, 0.22]]) { blob(g, w * x, h * y, w * a, h * b, r, 10, 0.13); g.fillStyle = lin(g, 0, h * (y - b), 0, h, [[0, pal[1]], [0.45, pal[0]], [1, pal[2]]]); g.fill(); }
    rockTex(g, w, h, r, pal);
    for (let i = 0; i < 4; i++) tuft(g, w * r.r(0.15, 0.8), h * r.r(0.18, 0.4), h * 0.12, r, ['#4fae82', '#7fd0a0', '#e58bb4']);
  }), { lo: 0.45, foot: 0.14 });
}
/** cave = two sprites: the dark inside (behind) and the arch (in front). Swimmers pass between them. */
function cave(r) {
  const w = 1150, h = 800, pal = r.pick(R);
  const hole = (g, k = 1) => { g.beginPath(); g.moveTo(w * (0.5 - 0.23 * k), h * 1.05); g.bezierCurveTo(w * (0.5 - 0.3 * k), h * 0.42, w * 0.38, h * (0.5 - 0.22 * k), w * 0.52, h * (0.5 - 0.22 * k)); g.bezierCurveTo(w * 0.7, h * (0.52 - 0.22 * k), w * (0.5 + 0.29 * k), h * 0.6, w * (0.5 + 0.24 * k), h * 1.05); g.closePath(); };
  const inside = rootIn(sprite(w, h, (g) => {
    hole(g, 1.12); g.fillStyle = rad(g, w * 0.5, h * 0.72, w * 0.34, [[0, '#2f6f9c'], [0.45, '#1f4a73'], [1, '#14284a']]); g.fill();
    g.save(); g.globalCompositeOperation = 'source-atop'; for (let i = 0; i < 26; i++) { const x = w * r.r(0.25, 0.75), y = h * r.r(0.35, 1); g.globalAlpha = 0.25; blob(g, x, y, w * 0.05, h * 0.05, r, 8, 0.3); g.fillStyle = r() < 0.5 ? '#0e1e3a' : '#3d76a0'; g.fill(); }
    g.globalAlpha = 1; for (let i = 0; i < 22; i++) { const x = w * r.r(0.3, 0.72), y = h * r.r(0.42, 0.95), s = r.r(3, 8); g.fillStyle = rad(g, x, y, s * 4, [[0, 'rgba(150,255,235,.75)'], [1, 'rgba(150,255,235,0)']]); g.fillRect(x - s * 4, y - s * 4, s * 8, s * 8); ell(g, x, y, s * 0.5, s * 0.5, '#e8fffa'); }
    g.restore();
  }), 0.2);
  const arch = light(sprite(w, h, (g) => {
    const lumps = [[0.5, 0.42, 0.34, 0.36], [0.24, 0.66, 0.2, 0.4], [0.78, 0.66, 0.2, 0.42], [0.36, 0.34, 0.2, 0.24], [0.66, 0.36, 0.2, 0.25], [0.12, 0.88, 0.12, 0.2], [0.9, 0.86, 0.1, 0.24]];
    for (const [x, y, a, b] of lumps) { blob(g, w * x, h * y, w * a, h * b, r, 13, 0.1); g.fillStyle = lin(g, 0, h * (y - b), 0, h * (y + b), [[0, pal[1]], [0.4, pal[0]], [1, pal[2]]]); g.fill(); }
    rockTex(g, w, h, r, pal); rockTex(g, w, h, r, pal);
    g.save(); g.globalCompositeOperation = 'source-atop'; hole(g, 1.07); g.lineWidth = w * 0.05; g.strokeStyle = 'rgba(20,30,70,.28)'; g.stroke(); g.lineWidth = w * 0.022; g.strokeStyle = 'rgba(15,25,60,.4)'; g.stroke(); g.restore();
    g.globalCompositeOperation = 'destination-out'; hole(g); g.fill(); g.globalCompositeOperation = 'source-over';
    for (let i = 0; i < 11; i++) { const a = Math.PI * r.r(1.08, 1.92); tuft(g, w * (0.5 + Math.cos(a) * 0.36), h * (0.52 + Math.sin(a) * 0.38), h * r.r(0.05, 0.1), r, r.pick([['#4fae82', '#7fd0a0'], ['#f08bb0', '#ffb3cd'], ['#ffb25e', '#ffd08a']])); }
    for (let i = 0; i < 7; i++) { const x = w * r.r(0.4, 0.62), l = h * r.r(0.05, 0.16); g.strokeStyle = r.pick(['#4fae82', '#3f9a76', '#7fd0a0']); g.lineWidth = w * 0.007; g.lineCap = 'round'; g.beginPath(); g.moveTo(x, h * 0.25); g.quadraticCurveTo(x + 10, h * 0.25 + l * 0.6, x - 4, h * 0.27 + l); g.stroke(); }
  }), { lo: 0.42, foot: 0.08 });
  return { inside, arch };
}
function branchCoral(r) {
  const [a, b, t] = r.pick([['#f2668b', '#ff9db5', '#ffe0e8'], ['#f58a42', '#ffb777', '#fff0d8'], ['#a56be0', '#cba0f5', '#f2e4ff'], ['#e4536a', '#ff8f8f', '#ffe3d8'], ['#1fb8b0', '#7df0dc', '#e4fff8'], ['#f0b020', '#ffe06a', '#fffbe0'], ['#ff5ab0', '#ffa8dc', '#fff0fa']]);
  return light(sprite(600, 460, (g, w, h) => {
    w = 440; g.translate(80, 0);
    g.lineCap = 'round';
    const tips = [], br = (x, y, an, len, wd, d) => { const x1 = x + Math.cos(an) * len, y1 = y + Math.sin(an) * len; g.strokeStyle = lin(g, x - wd, 0, x + wd, 0, [[0, b], [1, a]]); g.lineWidth = wd; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo((x + x1) / 2 + (r() - 0.5) * len * 0.3, (y + y1) / 2, x1, y1); g.stroke(); if (!d) { tips.push([x1, y1, wd]); return; } const n = r() < 0.35 ? 3 : 2; for (let i = 0; i < n; i++) br(x1, y1, an + (i - (n - 1) / 2) * r.r(0.55, 0.85) + (r() - 0.5) * 0.2, len * r.r(0.68, 0.84), wd * 0.76, d - 1); };
    for (let i = -1; i <= 1; i++) br(w / 2 + i * w * 0.05, h * 0.98, -Math.PI / 2 + i * 0.5, h * 0.19, w * 0.08, 4);
    for (const [x, y, s] of tips) { ell(g, x, y, s * 0.72, s * 0.72, t); ell(g, x - s * 0.15, y - s * 0.2, s * 0.25, s * 0.25, '#fff'); }
    g.save(); g.globalCompositeOperation = 'source-atop'; for (let i = 0; i < 380; i++) { g.globalAlpha = 0.5; ell(g, r() * w, r() * h, 1.8, 1.8, t); } g.restore();
  }), { lo: 0.4 });
}
function fan(r) {
  const [a, b] = r.pick([['#8f5bd6', '#c79bff'], ['#e0559a', '#ff9dcb'], ['#e8a52e', '#ffd877']]);
  return light(sprite(460, 480, (g, w, h) => {
    g.lineCap = 'round'; g.strokeStyle = a;
    const br = (x, y, an, len, wd, d) => { const x1 = x + Math.cos(an) * len, y1 = y + Math.sin(an) * len; g.lineWidth = wd; g.strokeStyle = d > 3 ? a : b; g.beginPath(); g.moveTo(x, y); g.lineTo(x1, y1); g.stroke(); if (!d) return; br(x1, y1, an - r.r(0.14, 0.34), len * 0.86, wd * 0.74, d - 1); br(x1, y1, an + r.r(0.14, 0.34), len * 0.86, wd * 0.74, d - 1); };
    br(w / 2, h * 0.99, -Math.PI / 2, h * 0.15, w * 0.045, 7);
  }), { lo: 0.25 });
}
function brain(r) {
  const [a, b, c] = r.pick([['#f4a07e', '#ffd0b0', '#c96a58'], ['#8fd08a', '#c9f0b4', '#4c9a68'], ['#f3c25a', '#ffe9a6', '#c98f35']]);
  return light(sprite(420, 270, (g, w, h) => {
    blob(g, w / 2, h * 0.72, w * 0.46, h * 0.66, r, 14, 0.04); g.fillStyle = a; g.fill();
    g.save(); g.globalCompositeOperation = 'source-atop'; g.lineCap = 'round';
    for (let i = 0; i < 85; i++) { let x = r() * w, y = r() * h, an = r() * TAU; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 7; k++) { an += (r() - 0.5) * 1.9; x += Math.cos(an) * 13; y += Math.sin(an) * 9; g.lineTo(x, y); } g.strokeStyle = c; g.globalAlpha = 0.55; g.lineWidth = 6; g.stroke(); g.translate(-1.5, -2.5); g.strokeStyle = b; g.globalAlpha = 0.8; g.lineWidth = 2.6; g.stroke(); g.translate(1.5, 2.5); }
    g.restore();
  }), { hi: 0.4, lo: 0.5, foot: 0.14 });
}
function sponge(r) {
  const [a, b, c] = r.pick([['#ffb13d', '#ffdb85', '#b5651d'], ['#ec6fa8', '#ffb5d5', '#9c3468'], ['#5cc6c0', '#aef0e6', '#2a7f86']]);
  return light(sprite(360, 430, (g, w, h) => {
    for (let i = 0; i < 6; i++) { const x = w * (0.16 + i * 0.136), tw = w * r.r(0.075, 0.1), top = h * r.r(0.08, 0.5), bx = w / 2 + (x - w / 2) * 0.45;
      g.beginPath(); g.moveTo(bx - tw * 0.7, h * 0.99); g.quadraticCurveTo(x - tw * 1.2, h * 0.6, x - tw, top); g.lineTo(x + tw, top); g.quadraticCurveTo(x + tw * 1.1, h * 0.6, bx + tw * 0.7, h * 0.99); g.closePath(); g.fillStyle = lin(g, x - tw, 0, x + tw, 0, [[0, b], [0.5, a], [1, c]]); g.fill();
      for (let k = 0; k < 24; k++) ell(g, x + (r() - 0.5) * tw * 1.5, top + r() * (h * 0.9 - top), 3, 2.4, 'rgba(110,40,30,.22)');
      ell(g, x, top, tw, tw * 0.38, b); ell(g, x, top + 2, tw * 0.68, tw * 0.24, c); }
  }), { hi: 0.15, foot: 0.08 });
}
function anemone(r) {
  const [a, b] = r.pick([['#ff86b8', '#ffe1ef'], ['#8ee0a0', '#f0ffe0'], ['#ffa35c', '#fff0cf']]);
  return light(sprite(380, 260, (g, w, h) => {
    g.fillStyle = lin(g, 0, h * 0.5, 0, h, [[0, '#a05a86'], [1, '#6d3c66']]); g.beginPath(); g.ellipse(w / 2, h, w * 0.25, h * 0.42, 0, Math.PI, TAU); g.fill();
    g.lineCap = 'round';
    for (let i = 0; i < 64; i++) { const k = r() * 2 - 1, x = w / 2 + k * w * 0.2, y = h * r.r(0.55, 0.72), l = h * r.r(0.3, 0.5), x1 = x + k * w * 0.24 + (r() - 0.5) * 24, y1 = y - l * (1 - Math.abs(k) * 0.45); g.strokeStyle = lin(g, 0, y, 0, y1, [[0, a], [1, b]]); g.lineWidth = 10; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + k * 20, y - l * 0.6, x1, y1); g.stroke(); ell(g, x1, y1, 7, 7, b); }
  }), { lo: 0.25 });
}
/** straight kelp blade; the stage bends it every frame */
function kelp(r) {
  const [a, b, c] = r.pick([['#2f8f63', '#7ed49a', '#1b5f4c'], ['#4a9a4a', '#a8dc7c', '#2b6440'], ['#7b8f35', '#cfd873', '#4c6130'], ['#2b8c85', '#7edcc4', '#1a5a66']]);
  return light(sprite(230, 1150, (g, w, h) => {
    const cx = w / 2, o = r() * 6, sx = (y) => cx + Math.sin(y * 0.011 + o) * 9; let y = h * 0.97, s = r() < 0.5 ? 1 : -1;
    const leaf = (Y, S, l, up, fat) => { const x = sx(Y), tx = x + S * l, ty = Y - up, mx = x + S * l * 0.45, my = Y - up * 0.28;
      g.fillStyle = lin(g, x, Y, tx, ty, [[0, c], [0.45, a], [1, b]]); g.beginPath(); g.moveTo(x, Y); g.bezierCurveTo(mx, my + fat, tx - S * l * 0.1, ty + fat * 1.3, tx, ty); g.bezierCurveTo(tx - S * l * 0.35, ty + fat * 0.1, mx - S * l * 0.2, my - fat * 0.9, x, Y); g.fill();
      g.strokeStyle = 'rgba(235,255,190,.4)'; g.lineWidth = 1.8; g.beginPath(); g.moveTo(x, Y); g.quadraticCurveTo(mx, my + fat * 0.1, x + S * l * 0.94, ty + up * 0.05); g.stroke(); };
    while (y > h * 0.08) { const k = y / h; leaf(y, s, w * r.r(0.28, 0.47) * (0.62 + 0.42 * k), h * r.r(0.05, 0.11), r.r(17, 30)); if (r() < 0.25) { ell(g, sx(y) + s * 9, y - 6, 7, 9, b); ell(g, sx(y) + s * 9 - 2, y - 9, 2.4, 3, '#fff'); } s = -s; y -= h * r.r(0.018, 0.046); if (r() < 0.16) s = -s; }
    g.lineCap = 'round'; g.strokeStyle = lin(g, 0, 0, 0, h, [[0, b], [1, c]]); g.lineWidth = 9; g.beginPath(); g.moveTo(sx(h), h); for (let Y = h; Y > h * 0.05; Y -= 20) g.lineTo(sx(Y), Y); g.stroke();
    leaf(h * 0.09, 1, w * 0.14, h * 0.06, 14); leaf(h * 0.1, -1, w * 0.18, h * 0.05, 14);
  }), { hi: 0.3, lo: 0.18, gr: 0.3, foot: 0.02 });
}
function grassClump(r) {
  const cols = r.pick([['#3c9c6e', '#7fd59a', '#25705a'], ['#8fae3e', '#d3e07a', '#5d7a35'], ['#c25a8e', '#f29cc0', '#8b3a70']]);
  return light(sprite(330, 400, (g, w, h) => { g.lineCap = 'round'; for (let i = 0; i < 46; i++) { const x = w / 2 + (r() - 0.5) * w * 0.35, k = (r() - 0.5) * 2, l = h * r.r(0.45, 0.93); g.strokeStyle = lin(g, 0, h, 0, h - l, [[0, cols[2]], [0.5, cols[0]], [1, cols[1]]]); g.lineWidth = r.r(4, 9); g.beginPath(); g.moveTo(x, h); g.quadraticCurveTo(x + k * 10, h - l * 0.6, x + k * w * 0.26, h - l); g.stroke(); } }), { lo: 0.1, gr: 0.3 });
}

const pickN = (f, r, n) => Array.from({ length: n }, () => f(r));
const clam = (r) => { const [a, b] = r.pick([['#ff8fc0', '#a04fd0'], ['#5fc8f0', '#5f5fe0'], ['#ffb45c', '#f0608a']]); return light(sprite(420, 320, (g, w, h) => {
  const shell = (y, s, c0, c1) => { g.fillStyle = lin(g, 0, y - 130 * s, 0, y + 40, [[0, c0], [1, c1]]); g.beginPath(); g.moveTo(30, y); for (let i = 0; i < 7; i++) { const x0 = 30 + i * 51, k = Math.sin(((i + 0.5) / 7) * Math.PI); g.quadraticCurveTo(x0 + 26, y - s * (70 + 130 * k), x0 + 51, y - s * (18 + 60 * Math.sin(((i + 1) / 7) * Math.PI))); } g.lineTo(390, y); g.quadraticCurveTo(w / 2, y + 90 * Math.sign(s), 30, y); g.fill(); };
  shell(190, 1, '#fff2f8', a); g.strokeStyle = 'rgba(120,50,140,.3)'; g.lineWidth = 5; for (let i = 1; i < 7; i++) { g.beginPath(); g.moveTo(w / 2, 210); g.lineTo(30 + i * 51, 190 - 60 * Math.sin((i / 7) * Math.PI) - 20); g.stroke(); } ell(g, w / 2, 205, 168, 38, b); for (let i = 0; i < 26; i++) ell(g, w / 2 + r.r(-150, 150), 205 + r.r(-18, 18), 5, 3, '#8ffcff'); g.fillStyle = rad(g, w / 2, 190, 80, [[0, 'rgba(255,255,255,.9)'], [1, 'rgba(255,240,255,0)']]); g.fillRect(w / 2 - 80, 110, 160, 160); ell(g, w / 2, 190, 30, 30, '#fffaf4'); ell(g, w / 2 - 9, 180, 10, 8, '#fff');
  g.fillStyle = lin(g, 0, 210, 0, h, [[0, '#fff0f6'], [0.4, a], [1, b]]); g.beginPath(); g.moveTo(26, 212); for (let i = 0; i < 7; i++) g.quadraticCurveTo(52 + i * 52, 250, 78 + i * 52, 214); g.quadraticCurveTo(360, h, w / 2, h); g.quadraticCurveTo(60, h, 26, 212); g.fill(); }), { foot: 0.08 }); };
const jar = (r) => { const [a, b, c] = r.pick([['#3f8ff0', '#ffe28a', '#ff7f9f'], ['#e0604a', '#ffe6b0', '#4fd0c8'], ['#8f5ce0', '#ffd0f0', '#ffd84a'], ['#1fa89a', '#fff0b0', '#ff8f5c']]); return light(sprite(260, 320, (g, w, h) => {
  const body = () => { g.beginPath(); g.moveTo(96, 62); g.bezierCurveTo(90, 100, 14, 110, 18, 196); g.bezierCurveTo(22, 270, 80, 316, 130, 316); g.bezierCurveTo(180, 316, 238, 270, 242, 196); g.bezierCurveTo(246, 110, 170, 100, 164, 62); g.closePath(); }; body(); g.fillStyle = a; g.fill(); g.save(); g.clip(); g.fillStyle = b; g.fillRect(0, 128, w, 12); g.fillRect(0, 232, w, 12); for (let i = 0; i < 8; i++) { const x = 16 + i * 33; g.fillStyle = c; g.beginPath(); g.moveTo(x, 186); g.lineTo(x + 16, 160); g.lineTo(x + 32, 186); g.lineTo(x + 16, 212); g.fill(); ell(g, x + 16, 186, 6, 6, '#fff'); ell(g, x, 262, 8, 8, b); } g.restore();
  g.strokeStyle = b; g.lineWidth = 12; for (const s of [-1, 1]) { g.beginPath(); g.arc(130 + s * 62, 84, 26, 0, TAU); g.stroke(); } ell(g, 130, 60, 48, 15, b); ell(g, 130, 58, 34, 9, '#4a2a5a'); }), { foot: 0.07, lo: 0.45 }); };
const chest = (r) => light(sprite(420, 340, (g, w, h) => {
  g.fillStyle = rad(g, w / 2, 150, 200, [[0, 'rgba(255,226,110,.75)'], [1, 'rgba(255,200,80,0)']]); g.fillRect(0, 0, w, h); g.save(); g.translate(0, -4); g.fillStyle = '#8a4a2c'; g.beginPath(); g.moveTo(46, 150); g.quadraticCurveTo(52, 30, 120, 28); g.lineTo(300, 28); g.quadraticCurveTo(368, 30, 374, 150); g.fill(); g.fillStyle = '#4a2030'; g.beginPath(); g.ellipse(210, 150, 158, 34, 0, 0, TAU); g.fill(); g.strokeStyle = '#ffc94a'; g.lineWidth = 12; for (const x of [110, 210, 310]) { g.beginPath(); g.moveTo(x, 30); g.lineTo(x - (210 - x) * 0.2, 132); g.stroke(); } g.restore();
  for (let i = 0; i < 90; i++) { const x = r.r(66, 354), k = 1 - Math.abs(x - 210) / 190, y = 172 - r() * 62 * k; ell(g, x, y + 3, 15, 8, '#c87a1c'); ell(g, x, y, 15, 8, r.pick(['#ffd84a', '#ffe98a', '#ffc02e'])); } for (const [x, y, c] of [[130, 138, '#ff4f7a'], [250, 120, '#4fe0ff'], [300, 146, '#7cff8a'], [190, 112, '#c77cff']]) { g.fillStyle = c; g.beginPath(); g.moveTo(x - 15, y); g.lineTo(x, y - 17); g.lineTo(x + 15, y); g.lineTo(x, y + 15); g.fill(); ell(g, x - 4, y - 5, 4, 3, '#fff'); }
  g.fillStyle = lin(g, 0, 168, 0, h, [[0, '#c87840'], [1, '#8a4828']]); g.fillRect(44, 168, 332, 168); g.strokeStyle = 'rgba(80,30,30,.35)'; g.lineWidth = 4; for (const y of [210, 252, 294]) { g.beginPath(); g.moveTo(44, y); g.lineTo(376, y); g.stroke(); } g.fillStyle = '#ffc94a'; for (const x of [44, 198, 356]) g.fillRect(x, 168, 22, 168); g.fillRect(44, 166, 332, 15); ell(g, 209, 214, 27, 30, '#ffe08a'); ell(g, 209, 210, 7, 8, '#5a2a2a'); g.fillRect(206, 212, 6, 18); }), { foot: 0.07, lo: 0.4 });
const wreck = (r) => light(sprite(900, 640, (g, w, h) => { g.save(); g.translate(w / 2, h * 0.62); g.rotate(-0.16); g.fillStyle = '#9a6a48'; g.fillRect(-60, -330, 22, 320); g.fillRect(150, -210, 18, 200); g.fillStyle = 'rgba(255,240,214,.85)'; g.beginPath(); g.moveTo(-36, -320); g.quadraticCurveTo(110, -260, 120, -150); g.quadraticCurveTo(70, -170, 40, -120); g.quadraticCurveTo(10, -160, -36, -130); g.fill(); g.fillStyle = '#ff6f7a'; g.beginPath(); g.moveTo(-58, -330); g.lineTo(-130, -306); g.lineTo(-58, -280); g.fill();
  g.beginPath(); g.moveTo(-390, -60); g.quadraticCurveTo(-300, 10, -60, 10); g.lineTo(240, 0); g.quadraticCurveTo(360, -10, 400, -90); g.quadraticCurveTo(380, 130, 250, 190); g.lineTo(-240, 190); g.quadraticCurveTo(-370, 110, -390, -60); g.fillStyle = lin(g, 0, -80, 0, 190, [[0, '#d08a58'], [1, '#7a4248']]); g.fill(); g.save(); g.clip(); for (let i = 0; i < 8; i++) { g.strokeStyle = 'rgba(80,36,50,.35)'; g.lineWidth = 5; g.beginPath(); g.moveTo(-400, -30 + i * 32); g.quadraticCurveTo(0, 50 + i * 32, 400, -40 + i * 32); g.stroke(); } g.restore(); for (let i = 0; i < 5; i++) { const x = -230 + i * 108; ell(g, x, 78, 31, 31, '#ffcf6a'); ell(g, x, 78, 22, 22, i % 2 ? '#ffe98a' : '#274a8a'); } g.strokeStyle = '#ffd88a'; g.lineWidth = 12; g.beginPath(); g.moveTo(-390, -60); g.quadraticCurveTo(-300, 10, -60, 10); g.lineTo(240, 0); g.quadraticCurveTo(360, -10, 400, -90); g.stroke(); g.restore(); }), { foot: 0.2, lo: 0.4 });
const seahorse = (a, b) => light(sprite(120, 220, (g) => { g.lineCap = 'round'; g.strokeStyle = a; g.lineWidth = 30; g.beginPath(); g.moveTo(58, 62); g.bezierCurveTo(96, 90, 74, 128, 62, 146); g.stroke(); g.lineWidth = 15; g.beginPath(); g.moveTo(62, 146); g.bezierCurveTo(48, 186, 88, 206, 88, 182); g.bezierCurveTo(88, 168, 70, 172, 72, 184); g.stroke(); ell(g, 52, 46, 25, 23, a); g.lineWidth = 13; g.beginPath(); g.moveTo(40, 52); g.lineTo(14, 62); g.stroke(); g.fillStyle = b; for (let i = 0; i < 5; i++) { g.beginPath(); g.arc(58 + i * 6, 24 + i * 11, 8, 0, TAU); g.fill(); } g.beginPath(); g.moveTo(88, 92); g.quadraticCurveTo(122, 96, 106, 128); g.quadraticCurveTo(92, 124, 84, 118); g.fill(); for (let i = 0; i < 5; i++) ell(g, 66 + Math.sin(i) * 5, 82 + i * 15, 11, 3.5, b); ell(g, 45, 42, 7, 8, '#fff'); ell(g, 43, 43, 4, 5, '#3b2a4a'); }), { rim: 0.2 });
const jellyBit = (c) => sprite(90, 130, (g) => { g.fillStyle = rad(g, 45, 44, 45, [[0, `rgba(${c},.5)`], [1, `rgba(${c},0)`]]); g.fillRect(0, 0, 90, 90); g.strokeStyle = `rgba(${c},.75)`; g.lineWidth = 4; g.lineCap = 'round'; for (let i = 0; i < 5; i++) { const x = 25 + i * 10; g.beginPath(); g.moveTo(x, 50); g.quadraticCurveTo(x + 8, 80, x - 3, 104 + (i % 2) * 16); g.stroke(); } g.fillStyle = lin(g, 0, 16, 0, 56, [[0, '#fff'], [1, `rgba(${c},.95)`]]); g.beginPath(); g.moveTo(16, 54); g.bezierCurveTo(14, 4, 76, 4, 74, 54); g.quadraticCurveTo(45, 64, 16, 54); g.fill(); });
/** a coral mountain: rock steps with dozens of corals growing on every ledge. Box 1150x820 */
function mountain(r, S, tint) {
  return rootIn(sprite(1150, 820, (g, w, h) => {
    const top = (x) => { const k = Math.abs(x / w - 0.5) * 2; return h * (0.2 + 0.62 * Math.pow(k, 1.5)); }, pal = r.pick([['#6f6fd0', '#a89cf0', '#3c3a90'], ['#8a5fc0', '#c79cec', '#4a2f86'], ['#4f86c8', '#9cccf0', '#2c4a90']]);
    for (const [x, y, a, b] of [[0.5, 0.62, 0.3, 0.38], [0.26, 0.8, 0.24, 0.28], [0.76, 0.78, 0.24, 0.3], [0.5, 0.95, 0.46, 0.2]]) { blob(g, w * x, h * y, w * a, h * b, r, 12, 0.1); g.fillStyle = lin(g, 0, h * (y - b), 0, h * (y + b), [[0, pal[1]], [0.45, pal[0]], [1, pal[2]]]); g.fill(); }
    const all = [S.coral, S.coral, S.coral, S.fan, S.brain, S.sponge, S.anem, S.grass]; const n = 78;
    for (let i = 0; i < n; i++) { const v = i / n, x = w * r.r(0.08, 0.92), y0 = top(x), y = Math.min(h * 0.985, y0 + (h - y0) * Math.pow(v, 0.85) + r.r(0, 30)), set = r.pick(all), im = r.pick(set), H = h * r.r(0.13, 0.24) * (set === S.brain ? 0.6 : set === S.anem ? 0.65 : 1), W = (H * im.width) / im.height; if (x - W / 2 < 4 || x + W / 2 > w - 4) continue;
      g.fillStyle = rad(g, x, y, W * 0.5, [[0, 'rgba(30,16,90,.34)'], [1, 'rgba(30,16,90,0)']]); g.save(); g.translate(0, y * 0.72); g.scale(1, 0.28); g.fillRect(x - W / 2, y - W / 2, W, W); g.restore(); g.drawImage(im, x - W / 2, y - H, W, H); }
    g.globalCompositeOperation = 'source-atop'; g.fillStyle = lin(g, 0, h * 0.1, 0, h, [[0, 'rgba(255,250,220,.12)'], [0.5, 'rgba(60,40,170,0)'], [1, 'rgba(40,24,140,.34)']]); g.fillRect(0, 0, w, h); if (tint) { g.fillStyle = tint; g.fillRect(0, 0, w, h); }
    g.globalCompositeOperation = 'lighter'; for (let i = 0; i < 16; i++) { const x = w * r.r(0.15, 0.85), y = top(x) + r.r(20, 260), q = r.r(14, 34); g.fillStyle = rad(g, x, y, q, [[0, `rgba(${r.pick(['120,255,230', '255,180,240', '255,240,150'])},.55)`], [1, 'rgba(0,0,0,0)']]); g.fillRect(x - q, y - q, q * 2, q * 2); }
  }), 0.05);
}
let KIT = null; // made by back(), which also uses it for the far reefs, then planted by build()
function kit(r) { const S = { rock: pickN(rock, r, 2), coral: pickN(branchCoral, r, 6), fan: pickN(fan, r, 4), brain: pickN(brain, r, 3), sponge: pickN(sponge, r, 3), anem: pickN(anemone, r, 3), kelp: pickN(kelp, r, 3), grass: pickN(grassClump, r, 2), clam: pickN(clam, r, 2), jar: pickN(jar, r, 2), chest: [chest(r)], wreck: wreck(r) }; S.mount = [mountain(r, S), mountain(r, S), mountain(r, S)]; return S; }

const HAZE = '72,158,226'; // where water and sand meet
function back(W, H, hz, r) {
  const c = mk(W, H), g = c.getContext('2d'), m = Math.max(W, H);
  g.fillStyle = lin(g, 0, 0, 0, H, [[0, '#b8f6fa'], [0.1, '#6fdcf4'], [0.3, '#2fa8ec'], [0.55, '#2379dc'], [1, '#2a50b8']]); g.fillRect(0, 0, W, H);
  g.fillStyle = rad(g, W * r.r(0.3, 0.7), -H * 0.08, m * 0.62, [[0, 'rgba(255,255,225,.9)'], [0.25, 'rgba(225,255,240,.42)'], [1, 'rgba(200,250,255,0)']]); g.fillRect(0, 0, W, H);
  for (let i = 0; i < 10; i++) puff(g, r() * W, hz * r.r(0.2, 0.9), m * r.r(0.12, 0.25), m * r.r(0.05, 0.1), r.pick(['120,226,236', '20,104,168', '64,196,206']), r.r(0.08, 0.16), r, 5);
  // three far reefs fading into the blue, and no hard line where the sand begins
  ridge(g, W, r, { base: hz, amp: H * 0.2, n: 4, top: '66,140,232', mid: '84,160,236', haze: HAZE, w0: 0.05, w1: 0.1, a: 0.6 }); ridge(g, W, r, { base: hz, amp: H * 0.13, n: 6, top: '76,104,216', mid: '84,138,226', haze: HAZE, w0: 0.03, w1: 0.08, a: 0.75 }); ridge(g, W, r, { base: hz, amp: H * 0.065, n: 8, top: '96,86,200', mid: '88,122,216', haze: HAZE, w0: 0.02, w1: 0.06, a: 0.85 });
  KIT = kit(r); // far coral mountains, softened by the water
  { const c2 = mk(1150, 820), q = c2.getContext('2d'); for (let i = 0; i < 7; i++) { const im = KIT.mount[i % 3], k = r.r(0.16, 0.27) * H, w = (k * 1150) / 820, x = ((i + r.r(0.1, 0.9)) / 7) * W; q.globalCompositeOperation = 'copy'; q.drawImage(im, 0, 0); q.globalCompositeOperation = 'source-atop'; q.fillStyle = lin(q, 0, 0, 0, 820, [[0, 'rgba(56,120,226,.5)'], [1, `rgba(${HAZE},.85)`]]); q.fillRect(0, 0, 1150, 820); g.drawImage(c2, x - w / 2, hz - k * 0.9, w, k); } }
  g.fillStyle = lin(g, 0, hz - H * 0.07, 0, hz, [[0, `rgba(${HAZE},0)`], [1, `rgba(${HAZE},1)`]]); g.fillRect(0, hz - H * 0.07, W, H * 0.07 + 2);
  g.globalAlpha = 0.35; g.fillStyle = g.createPattern(grain0(), 'repeat'); g.fillRect(0, 0, W, H); g.globalAlpha = 1;
  return c;
}
import { put, mod, twinkle, glow, fish } from './decor.js';
import { grain as grain0 } from './paint.js';
function ground(W, Hg, depthAt, r) {
  const c = mk(W, Hg), g = c.getContext('2d');
  g.fillStyle = lin(g, 0, 0, 0, Hg, [[0, `rgb(${HAZE})`], [0.12, '#86bfe4'], [0.26, '#b9cfd8'], [0.45, '#ecdcc0'], [0.75, '#ffe2ae'], [1, '#f4c98c']]); g.fillRect(0, 0, W, Hg);
  for (let i = 0; i < 520; i++) { const k = Math.pow(r(), 1.5), y = k * Hg, s = k + 0.05; ell(g, r() * W, y, W * 0.07 * s * r.r(0.4, 1), Hg * 0.02 * s, r() < 0.5 ? 'rgba(255,246,205,.16)' : 'rgba(176,128,70,.1)'); }
  g.lineCap = 'round'; // sand ripples get closer together with distance
  for (let d = 1; d < 6; d *= 1.05) { const y = Hg / d, a = Math.min(1, 1.6 / d); for (let x = -40; x < W;) { const l = (W * r.r(0.05, 0.16)) / d; g.strokeStyle = `rgba(168,120,66,${0.2 * a})`; g.lineWidth = Math.max(0.7, 5 / d); g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + l / 2, y - 16 / d, x + l, y); g.stroke(); g.strokeStyle = `rgba(255,250,220,${0.32 * a})`; g.beginPath(); g.moveTo(x, y - 5 / d); g.quadraticCurveTo(x + l / 2, y - 21 / d, x + l, y - 5 / d); g.stroke(); x += l + (W * r.r(0.02, 0.1)) / d; } }
  for (let i = 0; i < 170; i++) { const k = Math.pow(r(), 0.8), y = Hg * lerpK(0.16, 1, k), s = (y / Hg) * r.r(3, 9); ell(g, r() * W + 2, y + s * 0.4, s * 1.2, s * 0.5, 'rgba(110,80,60,.25)'); ell(g, r() * W, y, s, s * 0.62, r.pick(['#fff6e6', '#f2b8a0', '#cdbfd8', '#e9d3a8', '#b7a58c'])); }
  for (let i = 0; i < 6; i++) { const y = Hg * r.r(0.35, 0.95), s = (y / Hg) * r.r(18, 30), x = r() * W, col = r.pick(['#ff8a4c', '#f2617f', '#b57be8']); g.save(); g.translate(x, y); g.scale(1, 0.5); g.rotate(r() * 6); for (const [o, cc] of [[5, 'rgba(90,60,50,.3)'], [0, col]]) { g.beginPath(); for (let k = 0; k < 10; k++) { const a = (k * Math.PI) / 5, q = k % 2 ? s * 0.45 : s; g.lineTo(Math.cos(a) * q, Math.sin(a) * q + o); } g.closePath(); g.lineJoin = 'round'; g.lineWidth = s * 0.3; g.strokeStyle = g.fillStyle = cc; g.stroke(); g.fill(); } for (let k = 0; k < 5; k++) for (let q = 1; q < 4; q++) ell(g, Math.cos(k * 1.257) * s * q * 0.24, Math.sin(k * 1.257) * s * q * 0.24, 2, 2, '#ffe9d0'); g.restore(); }
  g.globalAlpha = 0.45; g.fillStyle = g.createPattern(grain0(), 'repeat'); g.fillRect(0, 0, W, Hg); g.globalAlpha = 1; g.fillStyle = lin(g, 0, 0, 0, Hg * 0.16, [[0, `rgba(${HAZE},1)`], [1, `rgba(${HAZE},0)`]]); g.fillRect(0, 0, W, Hg * 0.16);
  return c;
}
const lerpK = (a, b, k) => a + (b - a) * k;

export const sea = {
  hz: 0.5, fog: '46,142,190', fogA: 0.14, far: 4.8, vig: ['6,30,78', 0.42], bgm: 'paint', enter: 'splash',
  back, ground,
  /** place(kind, x, d, opts) */
  build(seed, P) {
    const r = rng(seed), S = KIT;
    const out = [], side = r() < 0.5 ? -1 : 1, V = P.vis; // V(d) = half-width of what the screen shows at depth d
    // the cave stands at middle depth, left or right
    const cv = cave(r), cd = r.r(2.3, 2.6), cx = side * V(cd) * r.r(0.36, 0.5), cu = 1.2 * P.fitA, q = (cd + 0.28) / (cd - 0.28);
    out.push({ img: cv.inside, x: cx * q, d: cd + 0.28, h: cu * q * 0.97, bare: 1 }, { img: cv.arch, x: cx, d: cd - 0.28, h: cu });
    const gate = { x: cx, d: cd, y: cu * 0.27, w: cu * 0.3 };
    // kelp forests: a big one opposite the cave, others anywhere, a few blades right in front of the glass
    const forest = (x, d, n, h) => { for (let i = 0; i < n; i++) out.push({ img: r.pick(S.kelp), x: x + r.r(-0.3, 0.3) * P.fit, d: clamp(d + r.r(-0.35, 0.35), 0.93, 5), h: h * r.r(0.7, 1.15), bend: 1, ph: r() * 6, amp: r.r(0.8, 1.3), flip: r() < 0.5 }); };
    forest(-side * V(2.9) * r.r(0.1, 0.25), 2.9, 5, 1.2 * P.fit); forest(side * V(3.9) * r.r(0.05, 0.3), 3.9, 5, 1.3 * P.fit); forest(-side * V(1) * r.r(0.95, 1.02), 1.02, 3, 0.85 * P.fit); forest(side * V(1) * r.r(0.96, 1.04), 1.02, 2, 0.6 * P.fit);
    // coral mountains frame the picture left and right and close it behind the cave; the middle stays open water
    const mt = (i, x, d, h) => out.push({ img: S.mount[i % 3], x, d, h: h * P.fit, flip: r() < 0.5, shade: 1, ph: 0 });
    mt(0, -side * V(2) * r.r(0.84, 0.95), 2, 0.86); mt(1, side * V(1.75) * r.r(1, 1.1), 1.75, 0.66); mt(2, side * V(3.3) * r.r(0.75, 0.95), 3.3, 1.2); mt(1, -side * V(3.5) * r.r(0.5, 0.7), 3.5, 0.95); mt(0, r.r(-0.2, 0.2) * V(4.4), 4.4, 0.85);
    const one = (img, x, d, h, o = {}) => out.push({ img, x, d, h: h * P.fit, ph: r() * 6, flip: r() < 0.5, ...o });
    one(S.wreck, -side * V(2.7) * r.r(0.38, 0.5), 2.75, 0.62); const tx = -side * V(1.5) * r.r(0.42, 0.56), td = 1.5; one(S.chest[0], tx, td, 0.25); one(S.jar[0], tx + 0.24, td + 0.06, 0.2); one(S.jar[1], tx - 0.23, td + 0.1, 0.16); one(S.clam[0], side * V(1.35) * r.r(0.3, 0.5), 1.35, 0.17); one(S.clam[1], -side * V(3) * r.r(0.02, 0.2), 3, 0.24); one(S.jar[r() < 0.5 ? 0 : 1], side * V(2.05) * r.r(0.66, 0.75), 2.02, 0.2);
    const tw = twinkle(); out.push({ x: tx, d: td - 0.02, draw(g, P) { const s = P.screen(tx, td), k = (0.25 * P.fit * P.U) / td; for (let i = 0; i < 5; i++) { const a = Math.sin(P.t * 0.045 + i * 1.9); if (a < 0.1) continue; put(g, tw, s.x + Math.sin(i * 2.4) * k * 0.5, s.y - k * (0.5 + 0.3 * Math.cos(i * 1.7)), k * 0.42 * a, 1, P.t * 0.01); } } });
    const spots = P.scatter(r, 26, 1.15, 4.6, [[cx, cd, 0.75], [tx, td, 0.4]]), kinds = ['coral', 'fan', 'brain', 'coral', 'sponge', 'anem', 'coral', 'rock', 'fan', 'grass'], hh = { coral: 0.3, fan: 0.34, brain: 0.14, grass: 0.24, rock: 0.22, sponge: 0.28, anem: 0.16 };
    spots.forEach((s, i) => { const k = kinds[i % kinds.length], sway = { grass: 0.07, fan: 0.025, anem: 0.035 }[k] || 0, n = k === 'coral' || k === 'anem' ? 3 : 1; for (let j = 0; j < n; j++) one(r.pick(S[k]), s.x + (j ? r.r(-0.18, 0.18) : 0), s.d + (j ? r.r(-0.1, 0.1) : 0), hh[k] * r.r(0.7, 1.25) * (s.d < 1.5 ? 0.75 : 1), { sway }); });
    return { props: out, gate };
  },
  init(W, H, r) {
    const bub = sprite(64, 64, (g) => { g.fillStyle = rad(g, 32, 32, 28, [[0, 'rgba(240,255,255,.04)'], [0.72, 'rgba(240,255,255,.16)'], [0.92, 'rgba(240,255,255,.75)'], [1, 'rgba(240,255,255,0)']]); g.fillRect(0, 0, 64, 64); ell(g, 22, 21, 6.5, 4.4, 'rgba(255,255,255,.95)', -0.7); ell(g, 42, 44, 3, 2, 'rgba(255,255,255,.5)', -0.7); });
    const ray = mk(128, 128), q = ray.getContext('2d'), im = q.createImageData(128, 128); for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) { const i = (y * 128 + x) * 4; im.data[i] = 226; im.data[i + 1] = 255; im.data[i + 2] = 240; im.data[i + 3] = 255 * Math.pow(Math.sin((x / 127) * Math.PI), 1.6) * Math.pow(1 - y / 127, 1.25) * (0.8 + 0.2 * Math.sin(x * 0.37)); } q.putImageData(im, 0, 0);
    const F = [['#ffd23c', '#ff8a3c'], ['#ff6fa8', '#ffc2dc'], ['#5ff0e0', '#2f9cf0'], ['#ff8f4a', '#fff0d0'], ['#b48cff', '#ffe27a'], ['#8cf06a', '#2fb89a']].map(([a, b]) => fish(a, b));
    const amb = { F, H: [seahorse('#ffb03c', '#ff7a5c'), seahorse('#ff8fc8', '#a86cf0')], J: ['255,150,220', '140,220,255', '200,160,255'].map(jellyBit), gl: glow('150,255,240', 0.7), sc: Array.from({ length: 7 }, (_, i) => ({ f: i % 6, y: r.r(0.12, 0.5), v: r.r(0.00016, 0.00034) * (i % 2 ? 1 : -1), o: r(), w: r.r(13, 24), p: Array.from({ length: 9 }, () => [r.r(-1, 1), r.r(-1, 1), r() * 6]) })), h: Array.from({ length: 3 }, (_, i) => [r.r(0.06, 0.94), r.r(0.26, 0.5), i % 2, r() * 6]), j: Array.from({ length: 8 }, (_, i) => [r(), r(), i % 3, r.r(0.6, 1.3), r() * 6]), col: Array.from({ length: 3 }, (_, i) => (i + r.r(0.2, 0.8)) / 3), lum: Array.from({ length: 16 }, () => [r(), r.r(0.35, 1), r() * 6]) };
    return { amb, bub, ray, b: Array.from({ length: 30 }, () => ({ x: r(), y: r(), s: r.r(0.4, 1.6), v: r.r(0.5, 1.2), p: r() * 6 })), m: Array.from({ length: 60 }, () => [r(), r(), r.r(0.5, 1.6)]), sch: [0, 1].map(() => ({ y: r.r(0.18, 0.42), v: r.r(0.00018, 0.0003) * (r() < 0.5 ? -1 : 1), o: r(), f: Array.from({ length: 16 }, () => [r.r(-1, 1), r.r(-1, 1), r() * 6]) })) };
  },
  behind(g, W, H, t, A) { // life far away, before the reef
    const u = Math.max(W, H) / 1000, M = A.amb;
    for (const [x, y, c, s, p] of M.j) { const k = Math.sin(t * 0.03 + p), X = (mod(x + t * 0.00005 * s) * 1.1 - 0.05) * W, Y = mod(y - t * 0.00012 * s) * H * 0.62 + H * 0.02; g.globalAlpha = 0.8; put(g, M.J[c], X + Math.sin(t * 0.008 + p) * 16 * u, Y, 26 * s * u * (1 + 0.1 * k), 1, 0.12 * k, 1 - 0.1 * k); }
    g.globalAlpha = 0.9; for (const s of M.sc) { const X = (mod(s.o + t * s.v) * 1.3 - 0.15) * W, dir = Math.sign(s.v); for (const [a, b, p] of s.p) put(g, M.F[s.f], X + a * 4.2 * s.w * u + Math.sin(t * 0.02 + p) * 6 * u, s.y * H + b * 2.1 * s.w * u + Math.sin(t * 0.03 + p * 2) * 5 * u, s.w * u, dir, dir * 0.1 * Math.sin(t * 0.09 + p)); }
    for (const [x, y, k, p] of M.h) put(g, M.H[k], x * W + Math.sin(t * 0.006 + p) * 30 * u, y * H + Math.sin(t * 0.025 + p) * 9 * u, 24 * u, 1, 0.1 * Math.sin(t * 0.02 + p)); g.globalAlpha = 1;
  },
  front(g, W, H, t, A, hz) {
    g.save(); g.globalCompositeOperation = 'lighter'; const u = Math.max(W, H) / 1000;
    for (let i = 0; i < 4; i++) { const x = W * (i * 0.27 - 0.06) + Math.sin(t * 0.005 + i * 2) * 50 * u, w = (110 + (i % 3) * 70) * u; g.globalAlpha = 0.17 + 0.09 * Math.sin(t * 0.011 + i * 1.9); g.setTransform(w / 128, 0, (0.28 * H) / 128, H / 128, x, -4); g.drawImage(A.ray, 0, 0); } g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1;
    g.lineCap = 'round'; for (let i = 0; i < 18; i++) { const k = (i * 0.618) % 1, y = hz + (H - hz) * (0.1 + 0.9 * k), s = (0.25 + k) * 60 * u, x = ((i * 0.377) % 1) * W + Math.sin(t * 0.012 + i) * 14 * u, q = Math.sin(t * 0.03 + i * 1.7); g.strokeStyle = `rgba(255,255,215,${0.07 + 0.06 * q})`; g.lineWidth = (1.5 + 3 * k) * u; g.beginPath(); g.moveTo(x - s, y); g.quadraticCurveTo(x - s * 0.4, y - s * 0.16 * (1 + q * 0.4), x, y); g.quadraticCurveTo(x + s * 0.4, y + s * 0.16, x + s, y - s * 0.05); g.stroke(); }
    g.restore();
    for (const [a, b, s] of A.m) { g.fillStyle = 'rgba(255,255,240,.4)'; const x = ((a + t * 0.00006 * s) % 1) * W, y = b * H + Math.sin(t * 0.012 + a * 40) * 12 * u; g.fillRect(x, y, s * 1.5 * u, s * 1.5 * u); }
    for (const [x, y, p] of A.amb.lum) { const a = Math.sin(t * 0.03 + p); if (a < 0) continue; g.globalAlpha = a * 0.55; put(g, A.amb.gl, x * W + Math.sin(t * 0.01 + p) * 14 * u, y * H, 26 * u); } g.globalAlpha = 1;
    for (const c of A.amb.col) for (let i = 0; i < 9; i++) { const q = mod(i / 9 + t * 0.0013), R0 = (3 + ((i * 7) % 5) * 1.7) * u * (0.7 + q * 0.6); g.globalAlpha = Math.min(1, (1 - q) * 3); g.drawImage(A.bub, c * W + Math.sin(q * 14 + i) * 12 * u - R0, H * (0.92 - q * 0.95) - R0, R0 * 2, R0 * 2); } g.globalAlpha = 1;
  },
};
