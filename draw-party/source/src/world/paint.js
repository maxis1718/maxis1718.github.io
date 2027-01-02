// Painterly helpers: seeded random, gradients, grain, lit sprites. Everything static is painted once into sprites.
export const TAU = Math.PI * 2;
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, k) => a + (b - a) * k;
export function rng(seed) { let s = seed >>> 0 || 1; const f = () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; f.r = (a, b) => a + f() * (b - a); f.pick = (a) => a[(f() * a.length) | 0]; return f; }
export function mk(w, h) { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; }
export function lin(g, x0, y0, x1, y1, st) { const q = g.createLinearGradient(x0, y0, x1, y1); for (const [k, c] of st) q.addColorStop(k, c); return q; }
export function rad(g, x, y, r, st) { const q = g.createRadialGradient(x, y, 0, x, y, Math.max(1, r)); for (const [k, c] of st) q.addColorStop(k, c); return q; }
export function ell(g, x, y, rx, ry, col, rot = 0) { g.fillStyle = col; g.beginPath(); g.ellipse(x, y, Math.max(0.3, rx), Math.max(0.3, ry), rot, 0, TAU); g.fill(); }
/** irregular closed blob */
export function blob(g, x, y, rx, ry, r, n = 11, rough = 0.16) {
  const p = []; for (let i = 0; i < n; i++) { const a = (i / n) * TAU, k = 1 - rough + r() * rough * 2; p.push([x + Math.cos(a) * rx * k, y + Math.sin(a) * ry * k]); }
  g.beginPath(); for (let i = 0; i <= n; i++) { const a = p[i % n], b = p[(i + 1) % n], mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2; if (!i) g.moveTo(mx, my); else g.quadraticCurveTo(a[0], a[1], mx, my); } g.closePath();
}
let GR = null;
export function grain() {
  if (GR) return GR; GR = mk(256, 256); const g = GR.getContext('2d'), im = g.createImageData(256, 256), d = im.data, r = rng(77);
  for (let i = 0; i < d.length; i += 4) { const v = r() < 0.5 ? 0 : 255; d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = (r() * 30) | 0; }
  g.putImageData(im, 0, 0); return GR;
}
let NZ = null;
/** periodic 256x256 fractal noise, 0..1 */
export function noise() {
  if (NZ) return NZ; const r = rng(4242), a = new Float32Array(65536); let amp = 1;
  for (const n of [4, 8, 16, 32, 64]) { const v = Float32Array.from({ length: n * n }, () => r()), c = 256 / n; for (let y = 0; y < 256; y++) { const fy = y / c, y0 = fy | 0, ky = fy - y0, sy = ky * ky * (3 - 2 * ky), A = y0 * n, B = ((y0 + 1) % n) * n; for (let x = 0; x < 256; x++) { const fx = x / c, x0 = fx | 0, kx = fx - x0, sx = kx * kx * (3 - 2 * kx), x1 = (x0 + 1) % n; a[y * 256 + x] += amp * lerp(lerp(v[A + x0], v[A + x1], sx), lerp(v[B + x0], v[B + x1], sx), sy); } } amp *= 0.55; }
  let lo = 9, hi = -9; for (const v of a) { lo = Math.min(lo, v); hi = Math.max(hi, v); } for (let i = 0; i < 65536; i++) a[i] = (a[i] - lo) / (hi - lo); return (NZ = a);
}
const tiles = {};
/** noise as a repeating alpha tile: mottle() for washes, brushMask() for a line that swells and breaks */
function tile(key, rgb, f) { if (tiles[key]) return tiles[key]; const c = mk(256, 256), g = c.getContext('2d'), im = g.createImageData(256, 256), d = im.data, N = noise(); for (let i = 0; i < 65536; i++) { d[i * 4] = rgb[0]; d[i * 4 + 1] = rgb[1]; d[i * 4 + 2] = rgb[2]; d[i * 4 + 3] = clamp(f(N[i], i), 0, 1) * 255; } g.putImageData(im, 0, 0); return (tiles[key] = c); }
export const brushMask = () => tile('mask', [0, 0, 0], (n) => (n - 0.34) * 5);
/** big soft light and dark patches, so a large plain area never looks flat */
export function mottle(g, w, h, k = 1, s = 3.2) {
  g.save(); for (const [t, a, q] of [[tile('dk', [60, 62, 72], (n) => (n - 0.52) * 1.5), 0.34, s], [tile('lt', [255, 250, 234], (n) => (0.46 - n) * 1.9), 0.55, s * 0.72]]) { g.setTransform(q, 0, 0, q, 0, 0); g.globalAlpha = a * k; g.fillStyle = g.createPattern(t, 'repeat'); g.fillRect(0, 0, w / q + 1, h / q + 1); } g.restore();
}
/** one brush stroke through points: swells, tapers */
export function brush(g, pts, w, col, r, { t0 = 0.25, t1 = 0.1 } = {}) {
  const n = pts.length, L = [], Q = []; for (let i = 0; i < n; i++) { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, k = i / (n - 1), e = Math.min(1, t0 + k * 5, t1 + (1 - k) * 2.2) * (0.65 + r() * 0.6) * w * 0.5; L.push([pts[i][0] - (dy / l) * e, pts[i][1] + (dx / l) * e]); Q.unshift([pts[i][0] + (dy / l) * e, pts[i][1] - (dx / l) * e]); }
  const p = L.concat(Q); g.fillStyle = col; g.beginPath(); g.moveTo(p[0][0], p[0][1]); for (let i = 1; i < p.length; i++) { const a = p[i], b = p[Math.min(p.length - 1, i + 1)]; g.quadraticCurveTo(a[0], a[1], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); } g.closePath(); g.fill();
}
/** hand-drawn straight-ish line */
export function rule(g, x0, y0, x1, y1, w, col, r, j = 1.5) { const n = 5, p = []; for (let i = 0; i <= n; i++) p.push([lerp(x0, x1, i / n) + r.r(-j, j), lerp(y0, y1, i / n) + r.r(-j, j)]); brush(g, p, w, col, r, { t0: 0.7, t1: 0.5 }); }
/** soft cloud of wash / mist */
export function puff(g, x, y, rx, ry, rgb, a, r, n = 7) { for (let i = 0; i < n; i++) { const k = r.r(-1, 1), q = r.r(0.45, 0.8), X = x + k * rx * 0.6, Y = y + r.r(-0.35, 0.35) * ry; g.save(); g.translate(X, Y); g.scale(rx * q, ry * q); g.fillStyle = rad(g, 0, 0, 1, [[0, `rgba(${rgb},${a})`], [0.5, `rgba(${rgb},${a * 0.55})`], [1, `rgba(${rgb},0)`]]); g.beginPath(); g.arc(0, 0, 1, 0, TAU); g.fill(); g.restore(); } }
/** a far range: lit from the left, its foot melts into the haze */
export function ridge(g, W, r, { base, amp, n = 6, top, mid, haze, w0 = 0.05, w1 = 0.13, a = 1 }) {
  const P = Array.from({ length: n }, (_, i) => [((i + r.r(0.1, 0.9)) / n) * W, r.r(0.45, 1), r.r(w0, w1) * W]).flatMap(([x, h, w]) => [[x, h, w], [x + w * r.r(0.6, 1.1), h * r.r(0.5, 0.82), w * r.r(0.4, 0.8)], [x - w * r.r(0.6, 1.2), h * r.r(0.4, 0.8), w * r.r(0.4, 0.8)]]), N = noise(), o = (r() * 200) | 0;
  const f = (x) => { let m = 0.08; for (const [px, h, w] of P) m = Math.max(m, h * Math.exp(-Math.pow(Math.abs(x - px) / w, 1.8))); return m * (0.9 + 0.2 * N[(o << 8) + (((x / W) * 500) & 255)]); }, Y = (x) => base - amp * f(x), st = W / 300;
  g.save(); g.globalAlpha = a; g.beginPath(); g.moveTo(-5, base + 2); for (let x = -5; x <= W + st; x += st) g.lineTo(x, Y(x)); g.lineTo(W + 5, base + 2); g.closePath(); g.clip();
  g.fillStyle = lin(g, 0, base - amp, 0, base, [[0, `rgb(${top})`], [0.5, `rgb(${mid})`], [1, `rgb(${haze})`]]); g.fillRect(0, base - amp * 1.3, W, amp * 1.3 + 3);
  for (const [px, h, w] of P) { puff(g, px - w * 0.5, base - amp * h * 0.62, w * 0.6, amp * h * 0.42, '255,255,240', 0.13, r, 3); puff(g, px + w * 0.5, base - amp * h * 0.5, w * 0.6, amp * h * 0.42, top, 0.3, r, 3); }
  g.restore();
}
/** clouds with real volume: shaded belly, body, bright sunny tops. Box 720x320 */
export function cloud(r, belly = '150,178,212', glow = '255,255,255') {
  return sprite(720, 320, (g) => {
    const n = 7 + ((r() * 3) | 0), B = []; for (let i = 0; i < n; i++) { const k = (i + 0.5) / n, e = Math.sin(k * Math.PI); B.push([95 + k * 530, 225 - e * r.r(20, 60), 44 + e * r.r(24, 44)]); if (e > 0.55) B.push([95 + k * 530 + r.r(-30, 30), 165 - e * r.r(20, 55), 40 + r.r(0, 24)]); }
    const dot = (x, y, q, c, a) => { g.fillStyle = rad(g, x, y, q, [[0, `rgba(${c},${a})`], [0.62, `rgba(${c},${a * 0.86})`], [1, `rgba(${c},0)`]]); g.beginPath(); g.arc(x, y, q, 0, TAU); g.fill(); };
    for (const [x, y, q] of B) dot(x + 5, y + 14, q * 1.12, belly, 0.8); for (const [x, y, q] of B) for (let j = 0; j < 3; j++) dot(x + r.r(-0.3, 0.2) * q, y - r.r(0, 0.25) * q, q * r.r(0.75, 0.95), glow, 0.55); for (const [x, y, q] of B) for (let j = 0; j < 4; j++) dot(x + r.r(-0.6, 0.3) * q, y - r.r(0.2, 0.65) * q, q * r.r(0.3, 0.5), '255,255,252', 0.75);
    g.globalCompositeOperation = 'destination-out'; g.fillStyle = lin(g, 0, 236, 0, 316, [[0, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,1)']]); g.fillRect(0, 236, 720, 90);
  });
}
/** ends of a prop melt into the ground instead of being cut off flat */
export function rootIn(c, k) { if (!k) return c; const g = c.getContext('2d'), h = c.height; g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'destination-out'; g.fillStyle = lin(g, 0, h * (1 - k), 0, h, [[0, 'rgba(0,0,0,0)'], [0.75, 'rgba(0,0,0,.75)'], [1, 'rgba(0,0,0,1)']]); g.fillRect(0, h * (1 - k), c.width, h * k + 1); g.restore(); return c; }
/** volume for a finished sprite: light from upper left, dark lower right, rim light, grain. */
export function light(c, { hi = 0.3, lo = 0.34, rim = 0.35, warm = '255,250,225', cool = '30,30,80', gr = 0.4, foot = 0 } = {}) {
  const g = c.getContext('2d'), w = c.width, h = c.height;
  const sil = mk(w, h), s = sil.getContext('2d'); s.drawImage(c, 0, 0); s.globalCompositeOperation = 'source-in'; s.fillStyle = `rgb(${warm})`; s.fillRect(0, 0, w, h);
  const o = Math.max(1, Math.min(w, h) * 0.018); s.globalCompositeOperation = 'destination-out'; s.drawImage(c, o, o * 1.4);
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-atop';
  g.fillStyle = lin(g, w * 0.2, 0, w * 0.75, h, [[0, `rgba(${warm},${hi})`], [0.45, `rgba(${warm},0)`], [0.55, `rgba(${cool},0)`], [1, `rgba(${cool},${lo})`]]); g.fillRect(0, 0, w, h);
  g.globalAlpha = rim; g.drawImage(sil, 0, 0); g.globalAlpha = gr; g.fillStyle = g.createPattern(grain(), 'repeat'); g.fillRect(0, 0, w, h); g.restore();
  return rootIn(c, foot);
}
/** sprite: paint in a w*h box whose foot (bottom centre) is the anchor. u = world height */
export function sprite(w, h, paint) { const c = mk(w, h), g = c.getContext('2d'); paint(g, w, h); return c; }
