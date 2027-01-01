// 畫動物 — the four living dioramas, painted smooth at DEVICE resolution (the animals stay crisp pixel art on top).
// Static depth layers (atmospheric perspective, soft gradients, paper grain) are cached per size; ambient life
// (clouds, grass, kelp, god rays, bubbles, fireflies, leaves) is drawn per frame. drawBack() before the animals,
// drawFront() after them (foreground grass / ferns / kelp for depth). geo(): where animals live, in BUFFER px.
const R = Math.round;
const TAU = Math.PI * 2;
function mk(w, h) { const c = document.createElement('canvas'); c.width = Math.max(1, w | 0); c.height = Math.max(1, h | 0); return c; }
function rnd(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
const cache = new Map();
function cached(key, fn) { let c = cache.get(key); if (!c) { c = fn(); cache.set(key, c); if (cache.size > 20) cache.delete(cache.keys().next().value); } return c; }

export function geo(hab, W, H) {
  const g = { W, H, hab };
  if (hab === 'savanna') { g.horizon = R(H * 0.47); g.band = [R(H * 0.6), R(H * 0.93)]; }
  if (hab === 'sea') { g.bed = R(H * 0.84); g.band = [R(H * 0.2), R(H * 0.74)]; g.floor = [R(H * 0.89), R(H * 0.94)]; }
  if (hab === 'sky') { g.band = [R(H * 0.18), R(H * 0.72)]; }
  if (hab === 'forest') {
    g.canopy = R(H * 0.14);
    const n = W > H ? 4 : 3;
    g.vines = []; for (let i = 0; i < n; i++) g.vines.push({ x: R(W * (0.17 + (0.66 * i) / (n - 1))), top: g.canopy - 4, bot: R(H * (0.6 + (i % 2) * 0.07)), ph: i * 1.7 });
    g.branches = [{ x0: 0, x1: R(W * 0.27), y: R(H * 0.45) }, { x0: R(W * 0.72), x1: W, y: R(H * 0.39) }];
    g.ground = R(H * 0.85); g.band = [R(H * 0.87), R(H * 0.95)];
  }
  return g;
}
/** Vine sway offset (works in any unit: pass the vine from geo at the same scale). */
export function vineX(v, y, t, u = 1) { const k = Math.max(0, Math.min(1, (y - v.top) / Math.max(1, v.bot - v.top))); return v.x + Math.sin(t * 0.018 + v.ph) * 5 * u * k * k; }

// ---------- helpers ----------
function lin(g, x0, y0, x1, y1, stops) { const gr = g.createLinearGradient(x0, y0, x1, y1); for (const [k, c] of stops) gr.addColorStop(k, c); return gr; }
function rad(g, x, y, r, stops) { const gr = g.createRadialGradient(x, y, 0, x, y, Math.max(1, r)); for (const [k, c] of stops) gr.addColorStop(k, c); return gr; }
function ell(g, x, y, rx, ry, col, rot = 0) { g.fillStyle = col; g.beginPath(); g.ellipse(x, y, Math.max(0.5, rx), Math.max(0.5, ry), rot, 0, TAU); g.fill(); }
function ridge(g, W, y, amp, fill, seed, n, bottom, sharp = 0) {
  const r = rnd(seed); g.fillStyle = fill; g.beginPath(); g.moveTo(0, bottom);
  const pts = []; for (let i = 0; i <= n; i++) pts.push([(W * i) / n, y - r() * amp]);
  g.lineTo(0, pts[0][1]);
  for (let i = 0; i < n; i++) { const a = pts[i], b = pts[i + 1]; g.quadraticCurveTo((a[0] + b[0]) / 2, Math.min(a[1], b[1]) - amp * (0.6 + sharp * r()), b[0], b[1]); }
  g.lineTo(W, bottom); g.closePath(); g.fill();
}
let grainC = null;
function grain() {
  if (grainC) return grainC;
  grainC = mk(192, 192); const g = grainC.getContext('2d'), im = g.createImageData(192, 192), d = im.data, r = rnd(77);
  for (let i = 0; i < d.length; i += 4) { const v = r() < 0.5 ? 0 : 255; d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = R(r() * 26); }
  g.putImageData(im, 0, 0); return grainC;
}
function finish(g, W, H, warm, atop) {
  // paper grain + soft vignette
  g.save(); if (atop) g.globalCompositeOperation = 'source-atop'; g.globalAlpha = 0.5; g.fillStyle = g.createPattern(grain(), 'repeat'); g.fillRect(0, 0, W, H); g.restore();
  g.save(); if (atop) g.globalCompositeOperation = 'source-atop'; g.fillStyle = rad(g, W / 2, H * 0.45, Math.hypot(W, H) * 0.62, [[0.55, 'rgba(0,0,0,0)'], [1, warm || 'rgba(60,40,60,0.22)']]); g.fillRect(0, 0, W, H); g.restore();
}
/** Soft cloud: overlapping puffs, lit from the top. */
export function cloud(g, x, y, s, tint = '#ffffff', shadow = 'rgba(170,180,220,0.55)', alpha = 1) {
  g.save(); g.globalAlpha = alpha;
  const puffs = [[-0.5, 0.05, 0.36], [-0.15, -0.14, 0.46], [0.25, -0.08, 0.42], [0.58, 0.06, 0.3], [0.05, 0.1, 0.44]];
  for (const [dx, dy, r] of puffs) ell(g, x + dx * s, y + dy * s + s * 0.1, r * s, r * s * 0.9, shadow);
  for (const [dx, dy, r] of puffs) { g.fillStyle = rad(g, x + dx * s - r * s * 0.3, y + dy * s - r * s * 0.4, r * s * 1.3, [[0, '#ffffff'], [0.6, tint], [1, tint]]); g.beginPath(); g.arc(x + dx * s, y + dy * s, r * s, 0, TAU); g.fill(); }
  g.restore();
}
function acacia(g, x, y, s, trunk, leaf, leafHi, leafLo) {
  g.strokeStyle = trunk; g.lineCap = 'round';
  g.lineWidth = s * 0.07; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x - s * 0.04, y - s * 0.45, x - s * 0.24, y - s * 0.74); g.stroke();
  g.lineWidth = s * 0.05; g.beginPath(); g.moveTo(x - s * 0.02, y - s * 0.38); g.quadraticCurveTo(x + s * 0.18, y - s * 0.56, x + s * 0.3, y - s * 0.78); g.stroke();
  g.lineWidth = s * 0.035; g.beginPath(); g.moveTo(x - s * 0.1, y - s * 0.55); g.quadraticCurveTo(x - s * 0.02, y - s * 0.7, x + s * 0.02, y - s * 0.8); g.stroke();
  ell(g, x + s * 0.02, y - s * 0.76, s * 0.62, s * 0.11, leafLo);
  for (let i = 0; i < 7; i++) ell(g, x - s * 0.45 + i * s * 0.15, y - s * 0.84 - Math.sin(i * 1.3) * s * 0.03, s * 0.16, s * 0.08, leaf);
  for (let i = 0; i < 4; i++) ell(g, x - s * 0.3 + i * s * 0.18, y - s * 0.88, s * 0.1, s * 0.04, leafHi);
}

// ---------- savanna: golden-hour plain ----------
function buildSavannaSky(W, H) {
  const c = mk(W, H), g = c.getContext('2d'), m = Math.min(W, H), hz = H * 0.47;
  g.fillStyle = lin(g, 0, 0, 0, hz, [[0, '#ffc9b4'], [0.45, '#ffe0c0'], [1, '#fff4d8']]); g.fillRect(0, 0, W, hz + 2);
  const sx = W * 0.72, sy = H * 0.24;
  g.fillStyle = rad(g, sx, sy, m * 0.55, [[0, 'rgba(255,246,200,0.95)'], [0.25, 'rgba(255,236,170,0.5)'], [1, 'rgba(255,220,170,0)']]); g.fillRect(0, 0, W, hz);
  ell(g, sx, sy, m * 0.075, m * 0.075, '#fff6cf');
  g.save(); g.globalAlpha = 0.5; g.fillStyle = g.createPattern(grain(), 'repeat'); g.fillRect(0, 0, W, hz + 2); g.restore();
  return c;
}
function buildSavanna(W, H) {
  const c = mk(W, H), g = c.getContext('2d'), m = Math.min(W, H), hz = H * 0.47;
  // far mountains (hazy), distant savanna, far trees
  ridge(g, W, hz - m * 0.05, m * 0.07, 'rgba(226,190,214,0.75)', 11, 5, hz + 4, 0.5);
  ridge(g, W, hz - m * 0.015, m * 0.04, 'rgba(236,206,200,0.9)', 5, 4, hz + 4);
  g.fillStyle = lin(g, 0, hz - m * 0.06, 0, hz, [[0, 'rgba(255,240,215,0)'], [1, 'rgba(255,240,215,0.7)']]); g.fillRect(0, hz - m * 0.06, W, m * 0.06);
  g.fillStyle = lin(g, 0, hz, 0, H, [[0, '#f5e0a0'], [0.25, '#f0d088'], [1, '#e2b862']]); g.fillRect(0, hz, W, H - hz);
  const r = rnd(7);
  for (let i = 0; i < 4; i++) acacia(g, r() * W, hz + m * 0.01, m * (0.06 + r() * 0.04), '#d9b3a0', '#d7c39e', '#e4d3b0', '#cbb690');
  // ground texture: soft patches + streaks, getting warmer / bigger toward the front
  for (let i = 0; i < 60; i++) { const k = r(), y = hz + 6 + k * k * (H - hz); ell(g, r() * W, y, m * (0.03 + k * 0.12), m * (0.004 + k * 0.016), r() < 0.5 ? 'rgba(206,160,80,0.13)' : 'rgba(255,240,190,0.18)'); }
  // path
  g.fillStyle = 'rgba(255,236,200,0.45)'; g.beginPath(); g.moveTo(W * 0.42, hz + 2); g.quadraticCurveTo(W * 0.3, H * 0.7, W * 0.55, H); g.lineTo(W * 0.78, H); g.quadraticCurveTo(W * 0.42, H * 0.7, W * 0.46, hz + 2); g.fill();
  acacia(g, W * 0.1, hz + m * 0.09, m * 0.42, '#8a5a3c', '#7fae5a', '#a9d07e', '#5f8f45');
  acacia(g, W * 0.9, hz + m * 0.05, m * 0.3, '#8a5a3c', '#86b462', '#aed482', '#669a4c');
  // rocks with shading
  for (const [x, y, s] of [[0.3, 0.62, 1], [0.66, 0.78, 1.4], [0.85, 0.66, 0.8]]) {
    const X = W * x, Y = H * y, S = m * 0.035 * s;
    ell(g, X + S * 0.2, Y + S * 0.35, S * 1.3, S * 0.3, 'rgba(120,80,40,0.25)');
    ell(g, X, Y, S * 1.2, S * 0.75, '#c9ab95'); ell(g, X - S * 0.3, Y - S * 0.25, S * 0.7, S * 0.4, '#e0c9b6');
  }
  g.save(); g.globalCompositeOperation = 'destination-over'; g.restore();
  finish(g, W, H, 'rgba(150,70,40,0.2)', true);
  return c;
}
// ---------- sea: sunlit reef ----------
function coralBranch(g, x, y, s, col, hi, seed) {
  const r = rnd(seed); g.lineCap = 'round';
  const br = (x0, y0, a, len, w, d) => {
    const x1 = x0 + Math.cos(a) * len, y1 = y0 + Math.sin(a) * len;
    g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
    if (d <= 0) { ell(g, x1, y1, w * 0.7, w * 0.7, hi); return; }
    br(x1, y1, a - 0.35 - r() * 0.3, len * 0.72, w * 0.75, d - 1); br(x1, y1, a + 0.35 + r() * 0.3, len * 0.72, w * 0.75, d - 1);
  };
  br(x, y, -Math.PI / 2, s * 0.35, s * 0.09, 3);
}
function fanCoral(g, x, y, s, col) {
  g.fillStyle = col; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x - s * 0.7, y - s * 0.3, x - s * 0.45, y - s * 0.85); g.quadraticCurveTo(x, y - s * 1.1, x + s * 0.45, y - s * 0.85); g.quadraticCurveTo(x + s * 0.7, y - s * 0.3, x, y); g.fill();
  g.strokeStyle = 'rgba(255,255,255,0.35)'; g.lineWidth = Math.max(1, s * 0.02);
  for (let i = -3; i <= 3; i++) { g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + i * s * 0.08, y - s * 0.5, x + i * s * 0.14, y - s * 0.9); g.stroke(); }
}
function buildSea(W, H) {
  const c = mk(W, H), g = c.getContext('2d'), m = Math.min(W, H), bed = H * 0.84;
  g.fillStyle = lin(g, 0, 0, 0, H, [[0, '#c9f4ff'], [0.12, '#8fdcf6'], [0.55, '#4fb0e0'], [1, '#2e80c0']]); g.fillRect(0, 0, W, H);
  g.fillStyle = rad(g, W * 0.4, -H * 0.1, H * 0.9, [[0, 'rgba(255,255,230,0.55)'], [1, 'rgba(255,255,230,0)']]); g.fillRect(0, 0, W, H);
  // far reef silhouettes (atmospheric blue)
  ridge(g, W, bed - m * 0.12, m * 0.1, 'rgba(110,175,220,0.55)', 3, 6, H, 1);
  ridge(g, W, bed - m * 0.05, m * 0.07, 'rgba(90,160,210,0.7)', 8, 5, H, 1);
  const r = rnd(3);
  for (let i = 0; i < 5; i++) coralBranch(g, r() * W, bed - m * 0.02, m * (0.12 + r() * 0.08), 'rgba(120,170,215,0.8)', 'rgba(140,190,230,0.8)', i + 10);
  // sand
  g.fillStyle = lin(g, 0, bed - m * 0.04, 0, H, [[0, '#fbe9bf'], [1, '#e9c98e']]);
  g.beginPath(); g.moveTo(0, bed); for (let i = 0; i <= 8; i++) g.quadraticCurveTo(W * (i - 0.5) / 8, bed - m * 0.035 * (i % 2 ? 1 : 0.2), W * i / 8, bed - m * 0.01 * (i % 3)); g.lineTo(W, H); g.lineTo(0, H); g.fill();
  g.strokeStyle = 'rgba(210,170,110,0.4)'; g.lineWidth = Math.max(1, m * 0.004);
  for (let i = 0; i < 14; i++) { const y = bed + 6 + r() * (H - bed - 6), x = r() * W, w = m * (0.05 + r() * 0.08); g.beginPath(); g.moveTo(x - w, y); g.quadraticCurveTo(x, y - m * 0.01, x + w, y); g.stroke(); }
  // rocks, corals, shells
  const rock = (x, s) => { ell(g, x + s * 0.1, bed + s * 0.15, s * 1.2, s * 0.25, 'rgba(60,90,120,0.25)'); ell(g, x, bed - s * 0.1, s, s * 0.6, '#8ea3bd'); ell(g, x - s * 0.25, bed - s * 0.3, s * 0.55, s * 0.3, '#b4c4d8'); ell(g, x + s * 0.4, bed - s * 0.05, s * 0.2, s * 0.15, '#6fc7a0'); };
  rock(W * 0.24, m * 0.06); rock(W * 0.78, m * 0.08);
  fanCoral(g, W * 0.9, bed + m * 0.02, m * 0.2, '#c99cff');
  coralBranch(g, W * 0.07, bed + m * 0.02, m * 0.3, '#ff8fab', '#ffc2d1', 4);
  coralBranch(g, W * 0.62, bed + m * 0.015, m * 0.18, '#ffa94d', '#ffd8a8', 6);
  // brain coral + anemone
  ell(g, W * 0.4, bed + m * 0.01, m * 0.05, m * 0.035, '#f4a3a3'); g.strokeStyle = 'rgba(200,90,100,0.5)'; g.lineWidth = Math.max(1, m * 0.004);
  for (let i = 0; i < 4; i++) { g.beginPath(); g.ellipse(W * 0.4, bed + m * 0.01, m * 0.04 - i * m * 0.009, m * 0.026 - i * m * 0.006, 0, Math.PI, TAU); g.stroke(); }
  const star = (x, y, s, col) => { g.fillStyle = col; g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? s * 0.42 : s; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } g.fill(); ell(g, x, y, s * 0.2, s * 0.2, 'rgba(255,255,255,0.5)'); };
  star(W * 0.5, H * 0.93, m * 0.025, '#ff9f5a'); star(W * 0.16, H * 0.95, m * 0.018, '#ff7aa8');
  for (let i = 0; i < 6; i++) { const x = r() * W, y = bed + m * 0.03 + r() * (H - bed - m * 0.04); ell(g, x, y, m * 0.008, m * 0.006, '#fff5e6'); }
  finish(g, W, H, 'rgba(10,50,110,0.28)');
  return c;
}
// ---------- sky: above the clouds ----------
function buildSky(W, H) {
  const c = mk(W, H), g = c.getContext('2d'), m = Math.min(W, H);
  g.fillStyle = lin(g, 0, 0, 0, H, [[0, '#7cc4f4'], [0.45, '#bfe6ff'], [0.8, '#ffe4ee'], [1, '#ffd8c8']]); g.fillRect(0, 0, W, H);
  const sx = W * 0.2, sy = H * 0.18;
  g.fillStyle = rad(g, sx, sy, m * 0.6, [[0, 'rgba(255,250,215,0.95)'], [0.2, 'rgba(255,245,200,0.45)'], [1, 'rgba(255,245,200,0)']]); g.fillRect(0, 0, W, H);
  ell(g, sx, sy, m * 0.07, m * 0.07, '#fffbe6');
  const cols = ['#ffb3b3', '#ffd8a8', '#fff3a8', '#c3f0c0', '#bfe3ff', '#dccbff'], lw = m * 0.022;
  g.save(); g.globalAlpha = 0.32; g.lineWidth = lw;
  cols.forEach((col, i) => { g.strokeStyle = col; g.beginPath(); g.arc(W * 0.7, H * 0.95, m * 0.62 - i * lw, Math.PI, TAU); g.stroke(); });
  g.restore();
  // far floating island
  const ix = W * 0.82, iy = H * 0.42, s = m * 0.09;
  g.fillStyle = 'rgba(190,170,200,0.7)'; g.beginPath(); g.moveTo(ix - s, iy); g.quadraticCurveTo(ix, iy + s * 1.6, ix + s, iy); g.fill();
  ell(g, ix, iy, s, s * 0.22, 'rgba(170,210,170,0.8)'); ell(g, ix - s * 0.3, iy - s * 0.35, s * 0.22, s * 0.3, 'rgba(150,200,160,0.8)'); ell(g, ix + s * 0.25, iy - s * 0.25, s * 0.16, s * 0.22, 'rgba(160,205,165,0.8)');
  const r = rnd(5);
  for (let i = 0; i < 6; i++) cloud(g, r() * W, H * (0.55 + r() * 0.1), m * (0.08 + r() * 0.05), '#f4f0fb', 'rgba(200,190,225,0.35)', 0.6);
  for (let i = 0; i < 9; i++) cloud(g, (i / 8) * W + (r() - 0.5) * m * 0.1, H * (0.86 + r() * 0.06), m * (0.2 + r() * 0.08), '#fff8fb', 'rgba(230,190,215,0.6)');
  g.fillStyle = lin(g, 0, H * 0.9, 0, H, [[0, 'rgba(255,248,252,0)'], [0.4, '#fff8fb'], [1, '#fff0f6']]); g.fillRect(0, H * 0.9, W, H * 0.1);
  finish(g, W, H, 'rgba(90,90,160,0.16)');
  return c;
}
// ---------- forest: jungle glade ----------
function leafBunch(g, x, y, s, col, hi, seed) {
  const r = rnd(seed);
  for (let i = 0; i < 7; i++) { const a = -Math.PI / 2 + (r() - 0.5) * 2.6; ell(g, x + Math.cos(a) * s * 0.5, y + Math.sin(a) * s * 0.45, s * 0.34, s * 0.16, i % 3 ? col : hi, a); }
}
function trunk(g, x, top, bot, w, col, hi, lo) {
  g.fillStyle = lin(g, x - w / 2, 0, x + w / 2, 0, [[0, lo], [0.35, col], [0.6, hi], [1, lo]]); g.fillRect(x - w / 2, top, w, bot - top);
  g.strokeStyle = 'rgba(70,40,25,0.3)'; g.lineWidth = Math.max(1, w * 0.05);
  for (let i = 0; i < 10; i++) { const y = top + ((bot - top) * (i + 0.3)) / 10; g.beginPath(); g.moveTo(x - w * 0.3, y); g.quadraticCurveTo(x, y + w * 0.15, x + w * 0.2, y - w * 0.1); g.stroke(); }
  g.fillStyle = 'rgba(120,190,90,0.5)'; for (let i = 0; i < 5; i++) ell(g, x - w * 0.4, top + (bot - top) * (0.2 + i * 0.15), w * 0.14, w * 0.3, 'rgba(120,190,90,0.55)');
}
function buildForest(W, H) {
  const c = mk(W, H), g = c.getContext('2d'), m = Math.min(W, H), G = geo('forest', W, H), gr = G.ground;
  g.fillStyle = lin(g, 0, 0, 0, H, [[0, '#f1fbdc'], [0.5, '#d4efb8'], [1, '#a9d98c']]); g.fillRect(0, 0, W, H);
  g.fillStyle = rad(g, W * 0.55, H * 0.15, m * 0.9, [[0, 'rgba(255,255,220,0.8)'], [1, 'rgba(255,255,220,0)']]); g.fillRect(0, 0, W, H);
  const r = rnd(9);
  // three hazy tree layers: far = pale & bluish
  [['rgba(190,225,200,0.8)', 'rgba(200,232,205,0.8)', 0.05], ['rgba(160,210,160,0.9)', 'rgba(175,220,170,0.9)', 0.07], ['#8fc585', '#a2d196', 0.09]].forEach(([tc, lc, w], L) => {
    for (let i = 0; i < 5 + L; i++) {
      const x = ((i + r() * 0.6) / (5 + L)) * W, tw = m * w * (0.5 + r() * 0.4);
      g.fillStyle = tc; g.fillRect(x - tw / 2, 0, tw, gr);
      leafBunch(g, x, H * (0.2 + r() * 0.15), m * (0.18 + L * 0.03), lc, tc, i * 7 + L);
    }
    g.fillStyle = lin(g, 0, gr - m * 0.2, 0, gr, [[0, 'rgba(230,245,215,0)'], [1, 'rgba(230,245,215,0.55)']]); g.fillRect(0, gr - m * 0.2, W, m * 0.2);
  });
  // near trunks
  trunk(g, W * 0.035, 0, gr + m * 0.03, m * 0.11, '#9c6b4a', '#c08f66', '#6e4631');
  trunk(g, W * 0.965, 0, gr + m * 0.03, m * 0.13, '#9c6b4a', '#c08f66', '#6e4631');
  // branches with moss + leaves
  for (const b of G.branches) {
    g.lineCap = 'round';
    g.strokeStyle = '#7a4f35'; g.lineWidth = m * 0.034; g.beginPath(); g.moveTo(b.x0, b.y + m * 0.012); g.lineTo(b.x1, b.y + m * 0.012); g.stroke();
    g.strokeStyle = '#a87650'; g.lineWidth = m * 0.012; g.beginPath(); g.moveTo(b.x0, b.y + m * 0.004); g.lineTo(b.x1 - m * 0.01, b.y + m * 0.004); g.stroke();
    g.strokeStyle = '#7dc262'; g.lineWidth = m * 0.008; g.beginPath(); g.moveTo(b.x0 + m * 0.02, b.y - m * 0.002); g.lineTo(b.x1 - m * 0.03, b.y - m * 0.002); g.stroke();
    leafBunch(g, b.x0 < 5 ? b.x1 - m * 0.02 : b.x0 + m * 0.02, b.y - m * 0.02, m * 0.07, '#5fae55', '#86cc6c', b.y | 0);
  }
  // ground
  g.fillStyle = lin(g, 0, gr - m * 0.02, 0, H, [[0, '#9bd678'], [1, '#6bb34c']]);
  g.beginPath(); g.moveTo(0, gr); for (let i = 0; i <= 6; i++) g.quadraticCurveTo(W * (i - 0.5) / 6, gr - m * 0.03, W * i / 6, gr); g.lineTo(W, H); g.lineTo(0, H); g.fill();
  for (let i = 0; i < 30; i++) { const x = r() * W, y = gr + r() * (H - gr); ell(g, x, y, m * 0.04, m * 0.008, r() < 0.5 ? 'rgba(60,130,50,0.25)' : 'rgba(210,255,180,0.3)'); }
  const mush = (x, s) => { ell(g, x + s * 0.1, gr + s * 0.6, s * 0.5, s * 0.1, 'rgba(40,80,30,0.3)'); g.fillStyle = '#fff3df'; g.fillRect(x - s * 0.13, gr, s * 0.26, s * 0.55); ell(g, x, gr, s * 0.45, s * 0.3, '#ff6b6b'); ell(g, x - s * 0.12, gr - s * 0.12, s * 0.2, s * 0.08, 'rgba(255,255,255,0.5)'); ell(g, x - s * 0.18, gr - s * 0.02, s * 0.07, s * 0.06, '#fff'); ell(g, x + s * 0.17, gr + s * 0.02, s * 0.06, s * 0.05, '#fff'); };
  mush(W * 0.22, m * 0.06); mush(W * 0.26, m * 0.035); mush(W * 0.74, m * 0.045);
  for (let i = 0; i < 14; i++) { const x = r() * W, y = gr + m * 0.02 + r() * (H - gr - m * 0.03), s = m * 0.007; for (let k = 0; k < 5; k++) ell(g, x + Math.cos(k * 1.26) * s, y + Math.sin(k * 1.26) * s, s * 0.8, s * 0.8, ['#fff3a8', '#ffc9de', '#ffffff', '#d0bfff'][i % 4]); ell(g, x, y, s * 0.6, s * 0.6, '#ffd43b'); }
  // canopy
  g.fillStyle = lin(g, 0, 0, 0, G.canopy, [[0, '#2f7a3e'], [1, '#4f9a52']]); g.fillRect(0, 0, W, G.canopy - m * 0.02);
  for (let i = 0; i < 16; i++) leafBunch(g, (i / 15) * W, G.canopy - m * 0.03, m * 0.09, i % 2 ? '#4f9a52' : '#5aa85a', '#79c167', 50 + i);
  finish(g, W, H, 'rgba(20,70,40,0.25)');
  return c;
}
const BUILD = { savanna: buildSavanna, sea: buildSea, sky: buildSky, forest: buildForest };
export const HAB_COL = { savanna: '#ffe3b0', sea: '#bfe8ff', sky: '#dcefff', forest: '#d2f0bf' };

/** Background + ambient life behind the animals. W, H, t in the ctx's own pixels (u = size unit). */
export function drawBack(ctx, hab, W, H, t, lite) {
  W = W | 0; H = H | 0;
  const m = Math.min(W, H), u = m / 400;
  if (hab === 'savanna') {
    ctx.drawImage(cached('ssky' + W + 'x' + H, () => buildSavannaSky(W, H)), 0, 0);
    for (let i = 0; i < 3; i++) { const s = m * (0.1 + i * 0.035), span = W + s * 3; cloud(ctx, ((i * 0.37 * span + t * u * (0.05 + i * 0.03)) % span) - s * 1.5, H * (0.08 + i * 0.09), s, '#fff1ea', 'rgba(240,180,170,0.4)', 0.9); }
  }
  ctx.drawImage(cached(hab + W + 'x' + H, () => BUILD[hab](W, H)), 0, 0);
  if (hab === 'savanna') {
    if (!lite) {
      // distant birds
      const bx = ((t * u * 0.25) % (W + 100 * u)) - 50 * u, by = H * 0.2;
      ctx.strokeStyle = 'rgba(140,100,110,0.6)'; ctx.lineWidth = Math.max(1, u * 1.2);
      for (const [dx, dy] of [[0, 0], [14, 6], [28, 2]]) { const f = Math.sin(t * 0.2 + dx) * 2 * u; ctx.beginPath(); ctx.moveTo(bx + dx * u - 4 * u, by + dy * u - f); ctx.quadraticCurveTo(bx + dx * u, by + dy * u + 2 * u, bx + dx * u + 4 * u, by + dy * u - f); ctx.stroke(); }
      // floating pollen
      for (let i = 0; i < 14; i++) { const x = (i * 97 + t * u * 0.2 * (1 + (i % 3))) % W, y = H * 0.35 + ((i * 53) % (H * 0.6)) + Math.sin(t * 0.02 + i) * 8 * u; ctx.fillStyle = 'rgba(255,250,210,' + (0.4 + 0.4 * Math.sin(t * 0.05 + i)) + ')'; ctx.beginPath(); ctx.arc(x, y, 1.6 * u, 0, TAU); ctx.fill(); }
      grassField(ctx, W, H, t, u, H * 0.52, H * 0.86, 40, 0.75);
    }
  } else if (hab === 'sea') {
    // god rays
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 5; i++) {
      const x = W * (0.1 + i * 0.2) + Math.sin(t * 0.006 + i * 2) * 30 * u, w = m * (0.05 + (i % 2) * 0.04), a = 0.08 + 0.05 * Math.sin(t * 0.01 + i);
      ctx.fillStyle = lin(ctx, 0, 0, 0, H * 0.9, [[0, 'rgba(255,255,230,' + a + ')'], [1, 'rgba(255,255,230,0)']]);
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + w, 0); ctx.lineTo(x + w * 2.5 + H * 0.15, H * 0.9); ctx.lineTo(x + H * 0.15, H * 0.9); ctx.fill();
    }
    // caustics on the sand
    for (let i = 0; i < 16; i++) { const x = ((i * 131) % W) + Math.sin(t * 0.02 + i) * 10 * u, y = H * 0.86 + ((i * 37) % (H * 0.12)); ell(ctx, x, y, (10 + 6 * Math.sin(t * 0.03 + i)) * u, 2.5 * u, 'rgba(255,255,220,0.12)'); }
    ctx.restore();
    // surface shimmer
    ctx.fillStyle = 'rgba(255,255,255,0.3)';
    for (let x = 0; x < W; x += 3 * u) { const y = H * 0.045 + Math.sin(x * 0.02 / u + t * 0.04) * 3 * u; ctx.fillRect(x, y, 3 * u, 2.5 * u); }
    if (!lite) kelp(ctx, W, H, t, u, 0.4, 5, 41, 'rgba(70,150,150,0.55)', 'rgba(90,170,160,0.55)');
    bubbles(ctx, W, H, t, u, lite ? 5 : 14);
    if (!lite) for (let i = 0; i < 24; i++) { const x = (i * 71 + t * u * 0.1) % W, y = (i * 113 + Math.sin(t * 0.01 + i) * 20 * u) % (H * 0.8) + H * 0.08; ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(x, y, 1.5 * u, 1.5 * u); }
  } else if (hab === 'sky') {
    // slowly turning sun rays
    ctx.save(); ctx.translate(W * 0.2, H * 0.18); ctx.rotate(t * 0.0015); ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 10; i++) { ctx.rotate(TAU / 10); ctx.fillStyle = lin(ctx, 0, 0, m * 0.5, 0, [[0, 'rgba(255,250,210,0.07)'], [1, 'rgba(255,250,210,0)']]); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(m * 0.5, -m * 0.04); ctx.lineTo(m * 0.5, m * 0.04); ctx.fill(); }
    ctx.restore();
    for (let L = 0; L < 2; L++) {
      const n = lite ? 2 : 3;
      for (let i = 0; i < n; i++) { const s = m * (L ? 0.15 : 0.08) * (1 + i * 0.2), span = W + s * 3, sp = (L ? 0.1 : 0.04) * u;
        cloud(ctx, ((i * 0.41 * span + t * sp) % span) - s * 1.5, H * (L ? 0.3 + i * 0.17 : 0.12 + i * 0.13), s, L ? '#ffffff' : '#f1f7ff', 'rgba(190,200,235,0.45)', L ? 0.95 : 0.7); }
    }
    if (!lite) for (let i = 0; i < 10; i++) { const k = Math.sin(t * 0.04 + i * 2.3); if (k > 0.3) { const x = W * ((i * 0.173 + 0.05) % 1), y = H * (0.08 + ((i * 0.31) % 0.7)), s = (k - 0.3) * 6 * u; ctx.fillStyle = 'rgba(255,255,255,0.9)'; ctx.fillRect(x - s, y - 0.5 * u, s * 2, u); ctx.fillRect(x - 0.5 * u, y - s, u, s * 2); } }
    if (!lite) { const span = W + 80 * u, bx = ((t * u * 0.07 + W * 0.3) % span) - 40 * u, by = H * 0.5 + Math.sin(t * 0.01) * 8 * u, s = m * 0.035;
      ctx.fillStyle = rad(ctx, bx - s * 0.3, by - s * 0.4, s * 1.4, [[0, '#ffd6e0'], [1, '#ff9fb8']]); ctx.beginPath(); ctx.ellipse(bx, by, s, s * 1.15, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = 'rgba(150,100,90,0.7)'; ctx.lineWidth = u; ctx.beginPath(); ctx.moveTo(bx - s * 0.6, by + s * 0.9); ctx.lineTo(bx - s * 0.25, by + s * 1.55); ctx.moveTo(bx + s * 0.6, by + s * 0.9); ctx.lineTo(bx + s * 0.25, by + s * 1.55); ctx.stroke();
      ctx.fillStyle = '#c08a5a'; ctx.fillRect(bx - s * 0.28, by + s * 1.5, s * 0.56, s * 0.4); }
  } else if (hab === 'forest') {
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 4; i++) {
      const x = W * (0.25 + i * 0.2), a = 0.07 + 0.05 * Math.sin(t * 0.008 + i * 1.7), w = m * 0.07;
      ctx.fillStyle = lin(ctx, 0, 0, 0, H * 0.85, [[0, 'rgba(255,250,200,' + a + ')'], [1, 'rgba(255,250,200,0)']]);
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + w, 0); ctx.lineTo(x - H * 0.25 + w * 2, H * 0.85); ctx.lineTo(x - H * 0.25, H * 0.85); ctx.fill();
    }
    ctx.restore();
    const G = geo('forest', W, H);
    for (const v of G.vines) {
      const segs = 14; ctx.strokeStyle = '#3f8a3e'; ctx.lineWidth = Math.max(2, 2.6 * u); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(v.x, v.top);
      for (let s = 1; s <= segs; s++) { const y = v.top + ((v.bot - v.top) * s) / segs; ctx.lineTo(vineX(v, y, t, u), y); }
      ctx.stroke();
      for (let s = 1; s < segs; s++) { const y = v.top + ((v.bot - v.top) * s) / segs, x = vineX(v, y, t, u), d = s % 2 ? 1 : -1; ell(ctx, x + d * 4 * u, y, 4.5 * u, 2.2 * u, s % 3 ? '#62b35a' : '#86cc6c', d * 0.5); }
      ell(ctx, vineX(v, v.bot, t, u), v.bot, 4 * u, 4 * u, '#62b35a');
    }
    if (!lite) grassField(ctx, W, H, t, u, G.ground + 4 * u, H * 0.9, 26, 0.6, ['#5fae4a', '#7cc45c']);
  }
}
/** Foreground (in front of the animals): tall grass, kelp, ferns, falling leaves, fireflies. */
export function drawFront(ctx, hab, W, H, t) {
  const m = Math.min(W, H), u = m / 400;
  if (hab === 'savanna') grassField(ctx, W, H, t, u, H * 0.95, H * 1.02, 22, 1.6, ['#c7a249', '#d9b75a', '#b38d3a']);
  else if (hab === 'sea') kelp(ctx, W, H, t, u, 0.62, 4, 17, '#3aa676', '#56c28d', true);
  else if (hab === 'forest') {
    for (const [x, s, f] of [[0, 1, 1], [W, 1.2, -1]]) {
      for (let i = 0; i < 5; i++) { const a = (f > 0 ? -0.2 : Math.PI + 0.2) - f * i * 0.32 + Math.sin(t * 0.02 + i) * 0.04; ctx.save(); ctx.translate(x, H); ctx.rotate(a); ell(ctx, m * 0.13 * s, 0, m * 0.14 * s, m * 0.035 * s, i % 2 ? '#3f8f45' : '#4fa552'); ctx.strokeStyle = 'rgba(200,255,180,0.4)'; ctx.lineWidth = u; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(m * 0.26 * s, 0); ctx.stroke(); ctx.restore(); }
    }
    for (let i = 0; i < 8; i++) {
      const span = H * 0.95, y = ((t * u * (0.25 + (i % 3) * 0.08) + i * 71 * u) % span) + H * 0.05, x = W * ((i * 0.23 + 0.05) % 1) + Math.sin(t * 0.03 + i * 2) * 14 * u;
      ctx.save(); ctx.translate(x, y); ctx.rotate(Math.sin(t * 0.05 + i) * 1.2); ell(ctx, 0, 0, 4 * u, 2 * u, i % 3 ? '#8bd06a' : '#ffcf5c'); ctx.restore();
    }
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 10; i++) { const x = W * ((i * 0.137 + 0.08) % 1) + Math.sin(t * 0.013 + i) * 30 * u, y = H * (0.45 + ((i * 0.071) % 0.4)) + Math.cos(t * 0.017 + i * 2) * 16 * u, a = 0.5 + 0.5 * Math.sin(t * 0.06 + i * 1.3);
      ctx.fillStyle = rad(ctx, x, y, 9 * u, [[0, 'rgba(255,255,170,' + 0.8 * a + ')'], [1, 'rgba(255,255,170,0)']]); ctx.fillRect(x - 9 * u, y - 9 * u, 18 * u, 18 * u); }
    ctx.restore();
  } else if (hab === 'sky') {
    for (let i = 0; i < 6; i++) { const y = ((t * u * 0.3 + i * 90 * u) % (H * 1.1)) - H * 0.05, x = W * ((i * 0.29 + 0.1) % 1) + Math.sin(t * 0.02 + i) * 20 * u; ctx.save(); ctx.translate(x, y); ctx.rotate(t * 0.03 + i); ell(ctx, 0, 0, 3 * u, 1.8 * u, i % 2 ? 'rgba(255,190,215,0.9)' : 'rgba(255,255,255,0.9)'); ctx.restore(); }
  }
}
function grassField(ctx, W, H, t, u, y0, y1, n, size, cols = ['#d9bf6a', '#c9ac55', '#e6cf7f']) {
  const r = rnd(((y0 | 0) * 7 + n) | 0 || 3);
  ctx.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const x = r() * W, y = y0 + r() * (y1 - y0), s = (8 + r() * 10) * u * size, ph = r() * 6;
    ctx.lineWidth = Math.max(1, 1.4 * u * size);
    for (let b = -2; b <= 2; b++) {
      const sw = Math.sin(t * 0.035 + ph + x * 0.01) * s * 0.3 + b * s * 0.18;
      ctx.strokeStyle = cols[(i + b + 3) % cols.length];
      ctx.beginPath(); ctx.moveTo(x + b * 1.5 * u, y); ctx.quadraticCurveTo(x + b * 2 * u, y - s * 0.6, x + sw, y - s * (1 - Math.abs(b) * 0.15)); ctx.stroke();
    }
  }
}
function kelp(ctx, W, H, t, u, hk, n, seed, c1, c2, front) {
  const r = rnd(seed), bed = front ? H * 1.02 : H * 0.86;
  for (let i = 0; i < n; i++) {
    const x = W * ((i + 0.2 + r() * 0.6) / n), hh = H * hk * (0.5 + r() * 0.5), segs = 12, w = (front ? 7 : 4) * u;
    if (front && x > W * 0.25 && x < W * 0.75) continue;
    ctx.strokeStyle = i % 2 ? c1 : c2; ctx.lineWidth = w; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x, bed);
    const pts = [];
    for (let s = 1; s <= segs; s++) { const k = s / segs, sx = x + Math.sin(t * 0.025 + i * 1.3 + k * 3) * hh * 0.1 * k; pts.push([sx, bed - k * hh]); ctx.lineTo(sx, bed - k * hh); }
    ctx.stroke();
    for (let s = 2; s < segs; s += 2) { const [px, py] = pts[s], d = s % 4 ? 1 : -1; ell(ctx, px + d * w * 1.2, py, w * 1.3, w * 0.55, i % 2 ? c1 : c2, d * 0.6); }
  }
}
function bubbles(ctx, W, H, t, u, n) {
  for (let i = 0; i < n; i++) {
    const sp = (0.35 + (i % 4) * 0.1) * u, span = H * 0.85, y = H * 0.88 - ((t * sp + i * 97 * u) % span), x = W * ((i * 0.131 + 0.07) % 1) + Math.sin(t * 0.05 + i) * 5 * u, rr = (2 + (i % 3) * 1.2) * u;
    ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = Math.max(1, 0.8 * u); ctx.beginPath(); ctx.arc(x, y, rr, 0, TAU); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.beginPath(); ctx.arc(x - rr * 0.35, y - rr * 0.35, rr * 0.3, 0, TAU); ctx.fill();
  }
}
