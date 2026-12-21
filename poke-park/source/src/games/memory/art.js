// Card art for 翻翻卡: cached card faces (pastel patterned back with a little ball emblem, white front with a soft
// coloured "stage"), plus pixel helpers. Faces are cached per size; the ink outline is drawn per frame so it stays
// crisp while a card is squashed mid-flip.
import { PAL } from '../../ui/kit.js';
import { pixelSprite } from '../../core/poke.js';

const R = Math.round;
export const THEMES = [
  { base: '#b2f2e4', dot: '#e6fcf5', mid: '#8ce0cb', accent: '#38d9a9' },   // mint
  { base: '#c5e3ff', dot: '#eef7ff', mid: '#a5d1fb', accent: '#4dabf7' },   // sky
  { base: '#e2d6ff', dot: '#f5f1ff', mid: '#cbb8fb', accent: '#9b7ff5' },   // lavender
  { base: '#ffd3e4', dot: '#fff2f7', mid: '#fbb3cd', accent: '#f783ac' },   // rose
  { base: '#ffdcb3', dot: '#fff5e8', mid: '#fcc48a', accent: '#ff922b' },   // peach
];
export const TINT = {
  yellow: '#fff1a8', green: '#c9f5d0', red: '#ffd6d6', blue: '#d3ebff', white: '#e9eef3', brown: '#f6dfc2',
  pink: '#ffdcea', black: '#e4e0ef', purple: '#e8ddff', gray: '#e6e9ec',
};

function mk(w, h) { const c = document.createElement('canvas'); c.width = Math.max(1, w); c.height = Math.max(1, h); return c; }

// pixel rounded rect (safe for any size)
export function rr(ctx, x, y, w, h, r, col) {
  x = R(x); y = R(y); w = R(w); h = R(h);
  if (w <= 0 || h <= 0) return;
  r = Math.max(0, Math.min(r, w >> 1, h >> 1));
  ctx.fillStyle = col;
  if (r === 0) { ctx.fillRect(x, y, w, h); return; }
  for (let i = 0; i < r; i++) {
    const k = r - R(Math.sqrt(r * r - (r - i - 0.5) ** 2));
    ctx.fillRect(x + k, y + i, w - 2 * k, 1); ctx.fillRect(x + k, y + h - 1 - i, w - 2 * k, 1);
  }
  ctx.fillRect(x, y + r, w, h - 2 * r);
}
export function disk(ctx, cx, cy, r, col) {
  ctx.fillStyle = col;
  for (let y = -r; y <= r; y++) { const w = R(Math.sqrt(Math.max(0, r * r - y * y))); ctx.fillRect(R(cx) - w, R(cy) + y, w * 2 + 1, 1); }
}

const cache = new Map();
function cached(key, fn) {
  let c = cache.get(key);
  if (!c) { c = fn(); if (cache.size > 120) cache.delete(cache.keys().next().value); cache.set(key, c); }
  return c;
}

// inner (without the 2px ink border) back face, size w x h
export function backFace(w, h, th) {
  return cached('b' + w + 'x' + h + th.base, () => {
    const c = mk(w, h), g = c.getContext('2d');
    rr(g, 0, 0, w, h, 4, PAL.white);
    const ix = 2, iy = 2, iw = w - 4, ih = h - 4;
    rr(g, ix, iy, iw, ih, 3, th.base);
    // diagonal gingham: soft stripes both ways
    g.save(); g.beginPath(); g.rect(ix + 1, iy + 1, iw - 2, ih - 2); g.clip();
    for (let y = iy; y < iy + ih; y++) for (let x = ix; x < ix + iw; x++) {
      const a = ((x + y) & 7) < 2, b = ((x - y + 256) & 7) < 2;
      if (a && b) { g.fillStyle = th.dot; g.fillRect(x, y, 1, 1); }
      else if (a || b) { g.fillStyle = th.mid; g.fillRect(x, y, 1, 1); }
    }
    g.restore();
    // small sparkles in the corners
    const sp = (x, y) => { g.fillStyle = PAL.white; g.fillRect(x - 1, y, 3, 1); g.fillRect(x, y - 1, 1, 3); };
    if (iw > 30 && ih > 40) { sp(ix + 5, iy + 5); sp(ix + iw - 6, iy + ih - 6); sp(ix + iw - 6, iy + 5); sp(ix + 5, iy + ih - 6); }
    // emblem: generic ball on a white halo
    const cx = w >> 1, cy = h >> 1;
    const r = Math.max(5, Math.min(16, R(Math.min(w, h) * 0.19)));
    disk(g, cx, cy, r + 3, th.dot);
    disk(g, cx, cy + 1, r + 1, 'rgba(74,44,42,0.25)');
    disk(g, cx, cy, r + 1, PAL.ink);
    disk(g, cx, cy, r, PAL.white);
    g.save(); g.beginPath(); g.rect(cx - r - 1, cy - r - 1, 2 * r + 3, r + 1); g.clip(); disk(g, cx, cy, r, th.accent); g.restore();
    g.fillStyle = PAL.ink; g.fillRect(cx - r, cy - 1, 2 * r + 1, 2);
    const br = Math.max(2, R(r * 0.36));
    disk(g, cx, cy, br + 1, PAL.ink); disk(g, cx, cy, br, PAL.white);
    g.fillStyle = PAL.white; g.fillRect(cx - R(r * 0.55), cy - R(r * 0.6), 2, 2);
    // bottom inner shade for thickness
    g.fillStyle = 'rgba(74,44,42,0.10)'; g.fillRect(ix + 2, iy + ih - 2, iw - 4, 1);
    return c;
  });
}

export function frontFace(w, h, tint, plain) {
  return cached('f' + w + 'x' + h + tint + (plain ? 'p' : ''), () => {
    const c = mk(w, h), g = c.getContext('2d');
    rr(g, 0, 0, w, h, 4, PAL.white);
    if (plain) { rr(g, 2, 2, w - 4, h - 4, 3, tint); rr(g, 2, h - 4, w - 4, 2, 1, '#d6ecdc'); return c; }
    // soft stage under the Pokémon
    const gy = R(h * 0.8), rx = R(w * 0.4), ry = Math.max(3, R(h * 0.075));
    g.fillStyle = tint;
    for (let y = -ry; y <= ry; y++) { const k = R(rx * Math.sqrt(1 - (y / ry) ** 2)); g.fillRect((w >> 1) - k, gy + y, k * 2 + 1, 1); }
    // faint glow behind
    g.globalAlpha = 0.5;
    const cr = R(Math.min(w, h * 0.8) * 0.36);
    disk(g, w >> 1, R(h * 0.46), cr, tint);
    g.globalAlpha = 1;
    // paper edge at the bottom
    rr(g, 2, h - 4, w - 4, 2, 1, '#f3e6d0');
    return c;
  });
}

// sprite box inside a card face of size w x h -> {N, cx, bottom}
export function spriteBox(w, h) {
  const N = Math.max(12, Math.min(w - 10, R(h * 0.82) - 8)) & ~1;
  return { N, cx: w / 2, bottom: R(h * 0.84) };
}

// draw a Pokémon sprite (or a placeholder) centred at cx with its feet at `bottom`, scaled (sx, sy)
export function drawPoke(ctx, sp, id, N, cx, bottom, sx = 1, sy = 1, color) {
  if (sp) {
    const k = sp.w > N || sp.h > N ? N / Math.max(sp.w, sp.h) : (Math.max(sp.w, sp.h) < N * 0.8 ? N / Math.max(sp.w, sp.h) : 1);
    const w = Math.max(1, R(sp.w * k * sx)), h = Math.max(1, R(sp.h * k * sy));
    ctx.drawImage(sp.img, R(cx - w / 2), R(bottom - h), w, h);
  } else {
    // still loading / offline: a soft coloured blob with a "?"
    const r = Math.max(4, R(N * 0.28));
    const w = Math.max(1, R(r * sx));
    ctx.fillStyle = PAL.ink;
    for (let y = -r; y <= r; y++) { const k = R(w * Math.sqrt(1 - (y / r) ** 2)); ctx.fillRect(R(cx) - k - 1, R(bottom - r * sy - 2) + y, k * 2 + 3, 1); }
    ctx.fillStyle = color || PAL.gray;
    for (let y = -r + 1; y <= r - 1; y++) { const k = R((w - 1) * Math.sqrt(1 - (y / r) ** 2)); ctx.fillRect(R(cx) - k, R(bottom - r * sy - 2) + y, k * 2 + 1, 1); }
  }
}

export { pixelSprite };

// pixel down-arrow (bouncing hint), centred at cx, tip at y; k = pixel size
const AROWS = [2, 2, 2, 2, 6, 5, 4, 3, 2, 1, 0];
export function arrow(ctx, cx, y, col = PAL.yellow, k = 1) {
  cx = R(cx); y = R(y);
  const n = AROWS.length, top = y - n * k;
  const row = (i, hw, c) => { ctx.fillStyle = c; ctx.fillRect(cx - hw * k - (k >> 1), top + i * k, (hw * 2 + 1) * k, k); };
  for (let i = 0; i < n; i++) { const hw = AROWS[i] + 1; ctx.fillStyle = PAL.ink; ctx.fillRect(cx - hw * k - (k >> 1), top + (i - 1) * k, (hw * 2 + 1) * k, 3 * k); }
  for (let i = 0; i < n; i++) row(i, AROWS[i], col);
  ctx.fillStyle = PAL.white; ctx.fillRect(cx - k - (k >> 1), top, k, 3 * k);
}
