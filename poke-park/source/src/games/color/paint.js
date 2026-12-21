// Colour helpers + paint pots for the colouring game.
import { PAL, roundRect } from '../../ui/kit.js';
import { lab } from './segment.js';

const R = Math.round;
export const hex = (c) => '#' + c.map((v) => Math.max(0, Math.min(255, R(v))).toString(16).padStart(2, '0')).join('');
export const fromHex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
export function rgb2hsl([r, g, b]) {
  r /= 255; g /= 255; b /= 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2;
  if (mx === mn) return [0, 0, l];
  const d = mx - mn, s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
  let h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, s, l];
}
export function hsl2rgb([h, s, l]) {
  h = ((h % 360) + 360) % 360 / 360;
  if (!s) return [l * 255, l * 255, l * 255];
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
  const f = (t) => { t = (t + 1) % 1; return t < 1 / 6 ? p + (q - p) * 6 * t : t < 0.5 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p; };
  return [f(h + 1 / 3) * 255, f(h) * 255, f(h - 1 / 3) * 255];
}
// nearest spoken colour name
export function colourName(c) {
  const [h, s, l] = rgb2hsl(c);
  if (s < 0.16) return l > 0.72 ? 'c_white' : l < 0.28 ? 'c_black' : 'c_gray';
  if (l > 0.94) return 'c_white';
  if (h >= 15 && h < 75 && l > 0.76 && s < 0.8) return 'c_white'; // cream / ivory / beige
  if (l < 0.17) return 'c_black';
  if (h >= 12 && h < 48 && (l < 0.5 || s < 0.45) && !(s > 0.75 && l > 0.42)) return 'c_brown';
  if (h < 12 || h >= 342) return l > 0.72 ? 'c_pink' : 'c_red';
  if (h < 40) return 'c_orange';
  if (h < 68) return 'c_yellow';
  if (h < 165) return 'c_green';
  if (h < 250) return 'c_blue';
  if (h < 292) return 'c_purple';
  return 'c_pink';
}
// Paint colour object: base, shade (cel shadow), light (wave edge)
export function makePaint(base, extra = {}) {
  const [h, s, l] = rgb2hsl(base);
  const shade = hsl2rgb([h + (h > 60 && h < 250 ? 8 : -8), Math.min(1, s * 1.05), Math.max(0.08, l - (l > 0.85 ? 0.12 : 0.14))]);
  const light = hsl2rgb([h, s, Math.min(0.97, l + (1 - l) * 0.6)]);
  return Object.assign({ base, shade, light, hex: hex(base), name: colourName(base) }, extra);
}
export const RAINBOW = ['#ff8a8a', '#ffb56b', '#ffe066', '#8fe388', '#74c6ff', '#b79cff'].map(fromHex);
export const RAINBOW_P = RAINBOW.map((c) => makePaint(c));
export function rainbowPaint() { return { rainbow: true, hex: 'rb', name: null, base: RAINBOW[0] }; }
const FUN = ['#ff6fae', '#a77cff', '#4fb8ff', '#5ad16b', '#ff9a3c', '#ff5f5f', '#ffd43b', '#3fd5c0'].map(fromHex);

// Pots for a page: the Pokémon's own main colours (so the 'real' look is possible) + fun ones + the rainbow pot.
export function potsFor(page) {
  const groups = [];
  const regs = page.regions.slice().sort((a, b) => b.area - a.area);
  for (const r of regs) {
    const c = clean(r.rgb), L = lab(c[0], c[1], c[2]);
    if (L[0] < 18) continue; // near-black: that's ink
    const g = groups.find((g) => Math.hypot(g.L[0] - L[0], g.L[1] - L[1], g.L[2] - L[2]) < 20);
    if (g) g.area += r.area; else groups.push({ c, L, area: r.area });
  }
  groups.sort((a, b) => b.area - a.area);
  // every pot gets its own spoken name: the bigger colour of a name wins
  const used = new Set(), pots = [];
  for (const g of groups) {
    if (pots.length >= 4 || g.area < page.body * 0.03) break;
    const p = makePaint(g.c, { real: true });
    if (used.has(p.name)) continue;
    used.add(p.name); pots.push(p);
  }
  if (!pots.length && groups.length) { const p = makePaint(groups[0].c, { real: true }); pots.push(p); used.add(p.name); }
  // fun colours: as different as possible from what we have, never a name we already have
  const have = pots.map((p) => lab(...p.base));
  while (pots.length < 5) {
    let best = null, bd = -1;
    for (const f of FUN) {
      if (used.has(colourName(f))) continue;
      const L = lab(...f); let m = 1e9;
      for (const h of have) m = Math.min(m, Math.hypot(h[0] - L[0], h[1] - L[1], h[2] - L[2]));
      if (m > bd) { bd = m; best = f; }
    }
    if (!best) break;
    const p = makePaint(best); pots.push(p); have.push(lab(...best)); used.add(p.name);
  }
  // rainbow order looks neat in the tray (low-saturation colours at the end)
  const key = (p) => { const [h, s, l] = rgb2hsl(p.base); return s < 0.18 || l > 0.9 ? 1000 + (1 - l) : (h + 15) % 360; };
  pots.sort((a, b) => key(a) - key(b));
  pots.push(rainbowPaint());
  return pots;
}
function clean(c) {
  let [h, s, l] = rgb2hsl(c);
  if (s > 0.12) s = Math.min(1, s * 1.18 + 0.04);
  l = Math.max(0.24, Math.min(0.93, l));
  return hsl2rgb([h, s, l]).map(R);
}
export const cleanColour = clean;

// ---- pot drawing (centre-bottom anchored at x, y = top of pot; w = width) ----
export function drawPot(ctx, x, y, w, paint, o = {}) {
  x = R(x); y = R(y); w = R(w);
  const h = R(w * 0.86);
  const ink = PAL.ink;
  const col = paint.rainbow ? null : paint.hex;
  // shadow
  roundRect(ctx, x + 2, y + h - 4 + (o.lift ? R(o.lift) : 0), w - 4, 6, 3, 'rgba(74,44,42,0.22)');
  y -= R(o.lift || 0);
  // body (jar)
  const bx = x + 2, by = y + R(h * 0.22), bw = w - 4, bh = h - R(h * 0.22);
  roundRect(ctx, bx, by, bw, bh, 7, ink);
  roundRect(ctx, bx + 2, by + 2, bw - 4, bh - 4, 5, '#fffaf2');
  // paint inside (lower 70% of jar)
  const pTop = by + 2 + R((bh - 4) * 0.22);
  ctx.save(); ctx.beginPath(); ctx.rect(bx + 2, pTop, bw - 4, by + bh - 2 - pTop); ctx.clip();
  if (col) roundRect(ctx, bx + 2, by + 2, bw - 4, bh - 4, 5, col);
  else { const n = RAINBOW.length, sw = (bw - 4) / n; for (let i = 0; i < n; i++) { ctx.fillStyle = hex(RAINBOW[i]); ctx.fillRect(R(bx + 2 + i * sw), by + 2, R(sw + 1), bh - 4); } }
  ctx.fillStyle = 'rgba(0,0,0,0.12)'; ctx.fillRect(bx + 2, by + bh - 6, bw - 4, 4);
  ctx.restore();
  // glass shine
  ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.fillRect(bx + 4, pTop + 2, 2, R(bh * 0.4));
  ctx.fillRect(bx + 4, by + 3, 2, 2);
  // rim / lid with paint blob on top
  const rx = x, ry = y + R(h * 0.14), rw = w, rh = R(h * 0.16) + 2;
  roundRect(ctx, rx, ry, rw, rh, 4, ink);
  roundRect(ctx, rx + 2, ry + 2, rw - 4, rh - 4, 2, paint.rainbow ? '#fff3bf' : hex(paint.light));
  // blob of paint bulging over the rim + a drip
  const blob = col || hex(RAINBOW[(((o.t || 0) / 8) | 0) % RAINBOW.length]);
  const cx = x + R(w / 2);
  roundRect(ctx, cx - R(w * 0.3), y, R(w * 0.6), R(h * 0.26), 5, ink);
  roundRect(ctx, cx - R(w * 0.3) + 2, y + 2, R(w * 0.6) - 4, R(h * 0.26) - 4, 3, blob);
  ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.fillRect(cx - R(w * 0.18), y + 3, 3, 2);
  ctx.fillStyle = ink; ctx.fillRect(cx + R(w * 0.12), ry + rh - 2, 5, 6);
  ctx.fillStyle = blob; ctx.fillRect(cx + R(w * 0.12) + 1, ry + rh - 3, 3, 6);
  return h;
}

// Big palette (12 swatches): one per spoken colour name + rainbow. Where the Pokémon has its own colour of that
// name, that exact colour takes the slot, so the 'real' look is always possible.
const COMMON = [['c_red', '#ff5f5f'], ['c_orange', '#ff9a3c'], ['c_yellow', '#ffd43b'], ['c_green', '#5ad16b'],
  ['c_blue', '#4fb8ff'], ['c_purple', '#a77cff'], ['c_pink', '#ff8fc8'], ['c_brown', '#a86b43'],
  ['c_white', '#fdfbf6'], ['c_gray', '#a9adb8'], ['c_black', '#3d3a48']];
export function paletteFor(page) {
  const real = new Map();
  for (const p of potsFor(page)) if (p.real && !real.has(p.name)) real.set(p.name, p);
  const out = COMMON.map(([name, h]) => real.get(name) || makePaint(fromHex(h), { name }));
  out.push(rainbowPaint());
  return out;
}
export const ERASE = { erase: true, hex: 'erase', name: null };
