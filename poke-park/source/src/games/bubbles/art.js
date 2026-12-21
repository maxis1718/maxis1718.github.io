// 泡泡 art: cached glossy bubbles (per colour, radius, buddy face), pop rings, pixel arrows.
import { PAL } from '../../ui/kit.js';
import { pixelSprite } from '../../core/poke.js';

// candy bubble colours: base, rim (dark ring), deep (outline-side shadow), light, glow
export const BCOL = {
  yellow: { base: '#ffd43b', rim: '#f5a91f', deep: '#c97a12', light: '#fff2a0', glow: '#fff9d6' },
  blue: { base: '#4dabf7', rim: '#2f7fdc', deep: '#22549f', light: '#a9dcff', glow: '#e1f3ff' },
  green: { base: '#5fd068', rim: '#2fa65b', deep: '#1f7646', light: '#b6f3a8', glow: '#e3fadc' },
  red: { base: '#ff5d5d', rim: '#dc3b4f', deep: '#a32a40', light: '#ffa79a', glow: '#ffe0da' },
  pink: { base: '#ff9ad0', rim: '#e9609f', deep: '#b03b78', light: '#ffd0e8', glow: '#ffeaf5' },
  purple: { base: '#a98bff', rim: '#7b58dc', deep: '#553ca8', light: '#d9cbff', glow: '#efe9ff' },
  white: { base: '#f3f0ff', rim: '#c9c0ea', deep: '#8f82bd', light: '#ffffff', glow: '#ffffff' },
};

function cnv(w, h) { const c = document.createElement('canvas'); c.width = Math.max(1, w); c.height = Math.max(1, h); return c; }

const cache = new Map();
/** Bubble canvas of size (2r+3)^2, centred at (r+1, r+1). face = Pokémon id or 0. Returns {c, hasFace}. */
export function bubbleArt(col, r, face) {
  const spr = face ? pixelSprite(face, faceN(r)) : null;
  const key = col + ':' + r + ':' + (spr ? face : 0);
  let o = cache.get(key);
  if (o) return o;
  if (cache.size > 400) cache.clear();
  const P = BCOL[col] || BCOL.white;
  const S = 2 * r + 3, c = cnv(S, S), g = c.getContext('2d');
  const C = r + 1; // centre pixel
  const put = (x, y, cc) => { g.fillStyle = cc; g.fillRect(x, y, 1, 1); };
  const rr = r + 0.5;
  const inside = (x, y, R0) => { const dx = x + 0.5 - (C + 0.5), dy = y + 0.5 - (C + 0.5); return dx * dx + dy * dy <= R0 * R0; };
  // body
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const dx = x + 0.5 - (C + 0.5), dy = y + 0.5 - (C + 0.5);
    const d = Math.sqrt(dx * dx + dy * dy) / rr;
    if (d > 1) continue;
    if (!inside(x, y, rr - 1)) { put(x, y, PAL.ink); continue; }
    const lx = -dx / rr, ly = -dy / rr; // light from top-left
    const lit = lx * 0.62 + ly * 0.78;
    let cc = P.base;
    if (d > 0.8) cc = lit > 0.15 ? P.base : P.rim;
    if (d > 0.8 && lit < -0.35) cc = P.deep;
    else if (d > 0.62 && lit < -0.45) cc = P.rim;
    if (d < 0.86 && d > 0.5 && lit > 0.55) cc = P.light;
    put(x, y, cc);
  }
  // face: buddy Pokémon floating inside, clipped to the inner disc
  if (spr) {
    g.save();
    g.beginPath(); g.arc(C + 0.5, C + 0.5, rr - 2.2, 0, Math.PI * 2); g.clip();
    // soft glow pad so the face reads on every colour
    const gr = Math.round(r * 0.62);
    for (let y = -gr; y <= gr; y++) { const w = Math.round(Math.sqrt(gr * gr - y * y)); g.fillStyle = P.glow; g.globalAlpha = 0.55; g.fillRect(C - w, C + 1 + y, w * 2 + 1, 1); }
    g.globalAlpha = 1;
    g.drawImage(spr.img, Math.round(C + 0.5 - spr.w / 2), Math.round(C + 1.5 - spr.h / 2));
    g.restore();
  }
  // gloss on top of everything (reads as "inside a bubble")
  const hs = Math.max(2, Math.round(r * 0.2));
  const hx = C - Math.round(r * 0.5), hy = C - Math.round(r * 0.55);
  g.fillStyle = 'rgba(255,255,255,0.9)';
  for (let y = 0; y < hs; y++) { const w = Math.round(hs * 1.1 * Math.sqrt(1 - ((y + 0.5 - hs / 2) / (hs / 2)) ** 2)); g.fillRect(hx - (w >> 1), hy + y, w, 1); }
  g.fillStyle = '#ffffff';
  g.fillRect(hx - 1, hy + 1, 2, 1);
  // small second glint
  const s2 = Math.max(1, Math.round(r * 0.08));
  g.fillStyle = 'rgba(255,255,255,0.85)';
  g.fillRect(hx + hs + Math.round(r * 0.12), hy - Math.round(r * 0.08), s2, s2);
  // bottom-right reflected light
  if (r >= 12) {
    g.fillStyle = 'rgba(255,255,255,0.45)';
    const bx = C + Math.round(r * 0.48), by = C + Math.round(r * 0.5), bl = Math.max(2, Math.round(r * 0.22));
    for (let i = 0; i < bl; i++) g.fillRect(bx - i, by + Math.round(i * 0.5), 1, 1);
  }
  o = { c, hasFace: !!spr, C };
  cache.set(key, o);
  return o;
}
export const faceN = (r) => Math.max(12, Math.round(r * 1.25) & ~1);

/** Little filled/empty bubble dot for the progress row. */
export function dotArt(r, on, col) {
  const key = 'dot' + r + on + col;
  let o = cache.get(key);
  if (o) return o;
  if (on) o = bubbleArt(col, r, 0).c;
  else {
    const S = 2 * r + 3, c = cnv(S, S), g = c.getContext('2d'), C = r + 1, rr = r + 0.5;
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const dx = x - C, dy = y - C, d = Math.sqrt(dx * dx + dy * dy);
      if (d > rr) continue;
      g.fillStyle = d > rr - 1 ? 'rgba(74,44,42,0.35)' : 'rgba(255,255,255,0.55)';
      g.fillRect(x, y, 1, 1);
    }
    o = c;
  }
  cache.set(key, o);
  return o;
}
