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
// ---------- ink wash ----------
export const INK = '38,40,48', PAPER = '244,236,216';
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
/** water marks over a finished canvas: pigment gathers here, paper shows there */
export function mottle(g, w, h, k = 1, s = 3.2) {
  g.save(); for (const [t, a, q] of [[tile('dk', [60, 62, 72], (n) => (n - 0.52) * 1.5), 0.34, s], [tile('lt', [255, 250, 234], (n) => (0.46 - n) * 1.9), 0.55, s * 0.72]]) { g.setTransform(q, 0, 0, q, 0, 0); g.globalAlpha = a * k; g.fillStyle = g.createPattern(t, 'repeat'); g.fillRect(0, 0, w / q + 1, h / q + 1); } g.restore();
}
/** xuan paper: speckle + long fibres, for the glass in front of everything */
export function fibre(g, w, h) {
  const r = rng(9), c = mk(512, 512), q = c.getContext('2d'); q.lineCap = 'round'; for (let i = 0; i < 420; i++) { const x = r() * 512, y = r() * 512, a = (r() - 0.5) * 1.1 + (r() < 0.2 ? 1.4 : 0), l = r.r(8, 34); q.strokeStyle = r() < 0.55 ? 'rgba(96,78,52,.07)' : 'rgba(255,252,240,.14)'; q.lineWidth = r.r(0.5, 1.3); q.beginPath(); q.moveTo(x, y); q.quadraticCurveTo(x + Math.cos(a) * l, y + Math.sin(a) * l, x + Math.cos(a + 0.25) * l * 2, y + Math.sin(a + 0.25) * l * 2); q.stroke(); }
  g.fillStyle = g.createPattern(c, 'repeat'); g.fillRect(0, 0, w, h); g.globalAlpha = 0.3; g.fillStyle = g.createPattern(grain(), 'repeat'); g.fillRect(0, 0, w, h); g.globalAlpha = 1;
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
/** a misty mountain range: mineral colour on the peaks, ink texture strokes, the foot dissolves into paper */
export function ridge(g, W, r, { base, amp, n = 6, top, mid, a = 0.7, drop = 0, paper = PAPER, ink = 0.5, w0 = 0.05, w1 = 0.13 }) {
  const P = Array.from({ length: n }, (_, i) => [((i + r.r(0.1, 0.9)) / n) * W, r.r(0.35, 1), r.r(w0, w1) * W]).flatMap(([x, h, w]) => [[x, h, w], [x + w * r.r(0.6, 1.1), h * r.r(0.5, 0.82), w * r.r(0.4, 0.8)], [x - w * r.r(0.6, 1.2), h * r.r(0.4, 0.8), w * r.r(0.4, 0.8)]]), N = noise(), o = (r() * 200) | 0;
  const f = (x) => { let m = 0.06; for (const [px, h, w] of P) m = Math.max(m, h * Math.exp(-Math.pow(Math.abs(x - px) / w, 1.9))); return m * (0.82 + 0.36 * N[(o << 8) + (((x / W) * 700) & 255)]) + 0.05 * N[((o + 30) << 8) + (((x / W) * 2400) & 255)]; }, Y = (x) => base - amp * f(x), st = W / 420;
  const bot = base + drop; g.save(); g.beginPath(); g.moveTo(-5, bot); for (let x = -5; x <= W + st; x += st) g.lineTo(x, Y(x)); g.lineTo(W + 5, bot); g.closePath(); g.clip();
  g.fillStyle = lin(g, 0, base - amp, 0, bot, [[0, `rgba(${paper},.95)`], [0.75, `rgba(${paper},.8)`], [1, `rgba(${paper},0)`]]); g.fillRect(0, base - amp * 1.3, W, bot - base + amp * 1.3);
  g.fillStyle = lin(g, 0, base - amp, 0, bot, [[0, `rgba(${top},${a})`], [0.42, `rgba(${mid},${a * 0.72})`], [1, `rgba(${mid},0)`]]); g.fillRect(0, base - amp * 1.3, W, bot - base + amp * 1.3);
  for (const [px, h, w] of P) puff(g, px + w * 0.25, base - amp * h * 0.72, w * 0.75, amp * h * 0.4, top, a * 0.3, r, 4);
  for (let i = 0; i < n * 40; i++) { const q = r.pick(P), x = q[0] + r.r(-1, 1) * q[2], y = Y(x) + r() * amp * 0.35, s = x > q[0] ? 1 : -1, l = amp * r.r(0.06, 0.2), p = []; for (let k = 0; k < 4; k++) p.push([x + s * l * 0.28 * k * r.r(0.6, 1.2), y + l * 0.33 * k]); brush(g, p, W * r.r(0.0012, 0.0036), `rgba(${INK},${ink * r.r(0.1, 0.38)})`, r); }
  g.restore();
  for (let x = 0; x < W;) { const l = W * r.r(0.015, 0.06), p = []; for (let k = 0; k <= 8; k++) p.push([x + (l * k) / 8, Y(x + (l * k) / 8)]); brush(g, p, W * r.r(0.0015, 0.004), `rgba(${INK},${ink * r.r(0.35, 0.9)})`, r); x += l * r.r(0.85, 1.35); }
}
/** Turn a painted sprite into ink wash: pigment grade, water marks, pooled edges, a swelling / breaking ink contour, a foot that melts into the ground. */
export function inkify(c, { line = 0.8, R = 0, sat = 0.86, mot = 0.5, foot = 0.06, pool = 0.3 } = {}) {
  const w = c.width, h = c.height, g = c.getContext('2d'), N = noise(), q = R || clamp(Math.min(w, h) * 0.016, 4, 9), sm = mk(w / q, h / q), up = mk(w, h);
  sm.getContext('2d').drawImage(c, 0, 0, w / q, h / q); const ug = up.getContext('2d', { willReadFrequently: true }); ug.imageSmoothingQuality = 'high'; ug.drawImage(sm, 0, 0, w / q, h / q, 0, 0, w, h);
  const im = g.getImageData(0, 0, w, h), d = im.data, b = ug.getImageData(0, 0, w, h).data, o = (w * 7 + h * 3) & 255, fy = h * (1 - foot * 1.5), fh = h * foot;
  for (let y = 0, i = 0; y < h; y++) {
    const r1 = ((y * 0.42 + o) & 255) << 8, r2 = ((y * 1.25 + o * 2) & 255) << 8, r3 = ((y * 2.9) & 255) << 8;
    for (let x = 0; x < w; x++, i += 4) {
      let A = d[i + 3]; if (!A) continue;
      const n1 = N[r1 + ((x * 0.42) & 255)], n2 = N[r2 + ((x * 1.25 + o) & 255)], n3 = N[r3 + ((x * 2.9) & 255)], e = b[i + 3] / 255, L = 0.3 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2];
      const z = (L / 255) * 4.5 + n2 * 1.6, fr = z - (z | 0), dry = fr < 0.12 ? 0.9 : 1; // edge of a dried wash
      const k = (1 + (n1 - 0.48) * mot) * dry * (1 - pool * clamp(1.6 - e * 1.75, 0, 1) * 0.8);
      let ink = clamp((0.44 + n2 * 0.42 - e) * 5, 0, 1) * line; if (n3 > 0.62) ink *= 0.45;
      for (let j = 0; j < 3; j++) { const v = (L + (d[i + j] - L) * sat) * k * (j === 2 ? 0.94 : 1) + (j === 2 ? 4 : 5); d[i + j] = v + ((j === 2 ? 46 : 38) - v) * ink; }
      if (y > fy) A *= clamp((h - y) / fh + (n2 - 0.75) * 0.9, 0, 1);
      d[i + 3] = A;
    }
  }
  g.putImageData(im, 0, 0); return c;
}
/** finish a sprite: a little light from the upper left, then ink wash */
export function light(c, { hi = 0.22, lo = 0.3, warm = '255,250,232', cool = '44,52,70', ...ink } = {}) {
  const g = c.getContext('2d'), w = c.width, h = c.height; g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-atop';
  g.fillStyle = lin(g, w * 0.2, 0, w * 0.75, h, [[0, `rgba(${warm},${hi})`], [0.45, `rgba(${warm},0)`], [0.5, `rgba(${cool},0)`], [1, `rgba(${cool},${lo})`]]); g.fillRect(0, 0, w, h); g.restore();
  return inkify(c, ink);
}
/** sprite: paint in a w*h box whose foot (bottom centre) is the anchor. u = world height */
export function sprite(w, h, paint) { const c = mk(w, h), g = c.getContext('2d'); paint(g, w, h); return c; }
