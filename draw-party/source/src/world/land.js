// Shared by the three newer lands (dino valley, snow land, farm): ground painting, standing things, sky traffic.
import { mk, lin, rad, ell, blob, puff, sprite, light, grain, TAU } from './paint.js';
import { put, mod } from './decor.js';
export const sheet = (W, H, st) => { const c = mk(W, H), g = c.getContext('2d'); g.fillStyle = lin(g, 0, 0, 0, H, st); g.fillRect(0, 0, W, H); return [c, g]; };
export const speckle = (g, W, H, a = 0.4) => { g.globalAlpha = a; g.fillStyle = g.createPattern(grain(), 'repeat'); g.fillRect(0, 0, W, H); g.globalAlpha = 1; };
/** big soft patches that shrink toward the horizon */
export const patches = (g, W, H, r, n, cols) => { for (let i = 0; i < n; i++) { const k = Math.pow(r(), 1.5), s = k + 0.04; ell(g, r() * W, k * H, W * 0.1 * s * r.r(0.4, 1), H * 0.026 * s, r.pick(cols)); } };
/** short strokes of turf, denser and smaller far away. skip(x, y) keeps water and paths clean */
export const tufts = (g, W, H, r, cols, skip, { n = 20, len = 1 } = {}) => { g.lineCap = 'round'; for (let d = 5.5; d > 0.98; d *= 0.965) { const y = H / d; for (let i = 0; i < n; i++) { const x = r() * W; if (skip && skip(x, y)) continue; const s = (r.r(10, 26) * len) / d; g.lineWidth = Math.max(0.7, 3 / d); for (let k = -2; k <= 2; k++) { g.strokeStyle = r.pick(cols); g.beginPath(); g.moveTo(x + k * s * 0.15, y); g.quadraticCurveTo(x + k * s * 0.18, y - s * 0.6, x + k * s * 0.42, y - s); g.stroke(); } } } };
/** drifts of little flowers */
export const drifts = (g, W, H, r, n, cols, skip) => { for (let i = 0; i < n; i++) { const k0 = r.r(0.14, 1), x0 = r() * W, [a, b] = r.pick(cols); for (let j = 0; j < 60; j++) { const q = Math.sqrt(r()), t = r() * TAU, x = x0 + Math.cos(t) * q * W * 0.1 * k0, y = k0 * H + Math.sin(t) * q * H * 0.045 * k0; if (y > H || (skip && skip(x, y))) continue; const s = (y / H) * r.r(4, 7.5); ell(g, x, y + s, s * 0.8, s * 0.5, 'rgba(40,90,40,.35)'); ell(g, x, y, s, s * 0.72, j % 5 ? a : b); ell(g, x, y, s * 0.38, s * 0.28, '#fff0a0'); } } };
export const haze = (g, W, H, rgb, k = 0.13) => { g.fillStyle = lin(g, 0, 0, 0, H * k, [[0, `rgba(${rgb},1)`], [0.25, `rgba(${rgb},.8)`], [1, `rgba(${rgb},0)`]]); g.fillRect(0, 0, W, H * k); };
/** where a spot of the ground canvas is in the world, and back */
export const toWorld = (P, X, Y) => { const d = P.gh / Y; return [((X - P.pad - P.w / 2) / P.U) * d, d]; };
/** a winding way from the horizon to our feet; returns its centre line [x, y, halfWidth] */
export const way = (W, H, r, { w0 = 0.004, w1 = 0.1, x = 0.5, bend = 0.2 } = {}) => { const px = W * x, b = bend * W, p = r() * 6; return (k) => [px + (Math.sin(k * 3.4 + p) - Math.sin(p)) * b * k, H * k, W * (w0 + w1 * k)]; };
export const wayOn = (g, H, f, col, grow = 1, k0 = 0, k1 = 1) => { g.fillStyle = col; g.beginPath(); for (let i = 0; i <= 60; i++) { const [x, y, w] = f(k0 + ((k1 - k0) * i) / 60); g.lineTo(x - w * grow, y); } for (let i = 60; i >= 0; i--) { const [x, y, w] = f(k0 + ((k1 - k0) * i) / 60); g.lineTo(x + w * grow, y); } g.fill(); };
/** put a sprite on the ground in perspective: h = height in world units, up = lifted, a = turn about its middle, lean = shear */
export function stand(g, P, img, x, d, h, { up = 0, fx = 1, a = 0, lean = 0, sh = 1, sy = 1, al = 1 } = {}) {
  const s = P.screen(x, d), k = (h * P.U) / d / img.height, w = img.width * k, H = h * P.U / d; if (s.x + w < 0 || s.x - w > P.w) return s;
  if (sh) { g.globalAlpha = 0.7; g.drawImage(P.shadow, s.x - w * 0.5 * sh, s.y - w * 0.09 * sh, w * sh, w * 0.18 * sh); } g.globalAlpha = al;
  const Y = s.y - (up * P.U) / d; if (a) { g.translate(s.x, Y - H / 2); g.rotate(a); g.scale(fx, 1); g.drawImage(img, -w / 2, -H / 2, w, H); } else { g.setTransform(fx, 0, -lean, sy, s.x, Y); g.drawImage(img, -w / 2, -H, w, H); } g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; return s;
}
/** birds (three wing pictures each): [frames, x, y, speed, size, phase] */
export const birds = (g, W, H, t, L) => { const u = Math.max(W, H) / 1000; for (const [f, x, y, v, z, p] of L) { const s = Math.sin(t * (z > 80 ? 0.1 : 0.19) + p), gl = Math.sin(t * 0.011 + p) > 0.45; put(g, f[gl ? 1 : s > 0.35 ? 2 : s < -0.35 ? 0 : 1], (mod(x + t * v) * 1.3 - 0.15) * W, (y + 0.02 * Math.sin(t * 0.012 + p)) * H - s * 2 * u, z * u * (v < 0 ? -1 : 1)); } };
export const balloons = (g, W, H, t, L) => { const u = Math.max(W, H) / 1000; for (const [im, x, y, w, p] of L) put(g, im, (mod(x + t * 0.00006) * 1.2 - 0.1) * W, y * H + w * 760 * u + Math.sin(t * 0.01 + p) * 10 * u, w * 1000 * u, 1, 0.05 * Math.sin(t * 0.014 + p)); };
export const flutter = (g, W, H, t, L, im) => { const u = Math.max(W, H) / 1000; for (const [x, y, s, p, c] of L) { const X = (mod(x + t * 0.00012 * s + 0.02 * Math.sin(t * 0.01 + p)) * 1.1 - 0.05) * W, Y = y * H + (Math.sin(t * 0.021 * s + p) * 36 + Math.sin(t * 0.07 + p) * 7) * u, k = 0.25 + 0.75 * Math.abs(Math.sin(t * 0.2 * s + p)), z = (19 * s * u) / 70; g.setTransform(z * k, 0.25 * z, -0.25 * z * k, z, X, Y); g.drawImage(im[c], -35, -30); } g.setTransform(1, 0, 0, 1, 0, 0); };
export const soft = (rgb, a = 0.8) => sprite(96, 96, (g) => { g.fillStyle = rad(g, 48, 48, 48, [[0, `rgba(${rgb},${a})`], [0.5, `rgba(${rgb},${a * 0.5})`], [1, `rgba(${rgb},0)`]]); g.fillRect(0, 0, 96, 96); });
/** pile of round stones, any colours */
export const stones = (r, [a, b, c]) => light(sprite(540, 300, (g, w, h) => { for (const [x, y, q, s] of [[0.68, 0.7, 0.25, 0.34], [0.38, 0.6, 0.31, 0.44], [0.15, 0.85, 0.13, 0.19]]) { blob(g, w * x, h * y, w * q, h * s, r, 9, 0.12); g.fillStyle = lin(g, 0, h * (y - s), 0, h, [[0, b], [0.5, a], [1, c]]); g.fill(); } g.save(); g.globalCompositeOperation = 'source-atop'; for (let i = 0; i < 40; i++) { g.globalAlpha = r.r(0.1, 0.3); blob(g, r() * w, r() * h, w * r.r(0.02, 0.1), h * r.r(0.01, 0.06), r, 8, 0.3); g.fillStyle = r() < 0.5 ? b : c; g.fill(); } g.restore(); }), { foot: 0.14, lo: 0.4 });
export { puff };
