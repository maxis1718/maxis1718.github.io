// Shared bits for both 泡泡 modes: level colours/buddies, celebration (Pokémon reveal + next arrow), helpers.
import { drawTile, drawIcon, drawStar, PAL } from '../../ui/kit.js';
import { pixelSprite, ROSTER, BY_ID } from '../../core/poke.js';
import { BCOL } from './art.js';

export const R = Math.round;
export const PER = 5;
export const BASE = ['yellow', 'blue', 'green', 'red', 'pink', 'purple'];
const CLASH = [['red', 'pink'], ['blue', 'purple'], ['pink', 'purple']];
export const BUDDY = { yellow: 25, green: 1, red: 4, blue: 7, pink: 39, purple: 94, white: 235 };
const FAV = [25, 1, 4, 7, 393, 235, 702];
export const FEAT = FAV.concat(ROSTER.filter((p) => BCOL[p.color] && p.color !== 'white' && !FAV.includes(p.id)).slice(0, 40).map((p) => p.id));
export const backOut = (p) => { const q = p - 1, k = 1.6; return 1 + (k + 1) * q * q * q + k * q * q; };
export function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; }

/** Featured Pokémon #i, its colour first, then n-1 well-separated others; faces per colour. */
export function pickLevel(i, n) {
  const feat = FEAT[i % FEAT.length];
  const fcol = BCOL[BY_ID[feat].color] ? BY_ID[feat].color : 'yellow';
  const pool = shuffle(BASE.filter((c) => c !== fcol));
  const colors = [fcol];
  const clash = (a, b) => CLASH.some(([x, y]) => (x === a && y === b) || (x === b && y === a));
  for (const c of pool) if (colors.length < n && !colors.some((o) => clash(o, c))) colors.push(c);
  for (const c of pool) if (colors.length < n && !colors.includes(c)) colors.push(c);
  const faces = {};
  for (const c of colors) faces[c] = c === fcol ? feat : BUDDY[c];
  return { feat, fcol, colors, faces };
}

// The sfx engine transposes every effect by a seeded random step; these seeds make chains really climb.
function rng(seed) { let s = (seed >>> 0) || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
export let TSEED = 1;
export const BSEED = [];
(() => {
  for (let s = 1; s < 4000; s++) { const g = rng(s); const a = g(); if ((a * 8 | 0) < 2) { const d = g(); if (Math.abs(d - 0.5) < 0.1) { TSEED = s; break; } } }
  for (let k = 0; k < 8; k++) {
    const w = 0.02 + k * 0.13;
    let best = 1, bd = 9;
    for (let s = 1; s < 3000; s++) { const g = rng(s); g(); g(); const v = g(); if (Math.abs(v - w) < bd) { bd = Math.abs(v - w); best = s; } }
    BSEED.push(best);
  }
})();

/** Pokémon pops out of `from`, glides to the box centre, dances; big green next arrow; auto-next after idle. */
export class Celebration {
  constructor(app, fx, feat, from, box, N) {
    this.app = app; this.fx = fx; this.feat = feat; this.N = N;
    this.t = 0; this.idle = 0; this.hop = 0; this.jingle = false; this.press = 0;
    this.sx = from.x; this.sy = from.y; this.x = from.x; this.y = from.y;
    this.place(box);
    const col = BY_ID[feat] ? BY_ID[feat].color : 'yellow';
    fx.burst(from.x, from.y, 30, [PAL.white, PAL.yellow, (BCOL[col] || BCOL.yellow).base], 3);
    fx.ring(from.x, from.y, 40, PAL.white, 26);
    app.sfx('reveal');
  }
  static AUTO = 390;
  place(box) {
    this.box = box;
    this.tx = box.x + box.w / 2; this.ty = box.y + box.h * 0.4;
    const nb = Math.max(56, Math.min(84, R(Math.min(box.w, box.h) * 0.22)));
    this.next = { x: R(box.x + box.w / 2 - nb * 0.65), y: R(box.y + box.h - nb - 12), w: R(nb * 1.3), h: nb };
  }
  /** returns 'next' when the next arrow was pressed */
  tap(x, y) {
    this.idle = 0;
    const n = this.next;
    if (this.t > 40 && x >= n.x - 12 && x <= n.x + n.w + 12 && y >= n.y - 12 && y <= n.y + n.h + 12) { this.press = 1; return 'next'; }
    if (Math.hypot(x - this.x, y - this.y) < this.N * 0.6) { this.hop = 0; this.app.sfx('pop'); this.fx.hearts(this.x, this.y - this.N * 0.3, 4); }
    else { this.fx.sparkle(x, y, 3, 8); this.app.sfx('twinkle'); }
    return null;
  }
  /** returns true when it is time to auto-advance */
  update(dt) {
    this.t += dt; this.idle += dt; this.press = Math.max(0, this.press - dt / 8);
    const k = Math.min(1, this.t / 34), e = 1 - (1 - k) ** 3;
    this.x = this.sx + (this.tx - this.sx) * e; this.y = this.sy + (this.ty - this.sy) * e;
    if (this.t > 30) { this.hop += dt / 34; if (this.hop >= 1) { this.hop = 0; if (Math.random() < 0.5) this.fx.sparkle(this.x, this.y - this.N * 0.3, 2, this.N * 0.4); } }
    if (!this.jingle && this.t > 8) { this.jingle = true; this.app.sfx('done'); this.fx.confetti(this.app.W, 80); this.fx.stars(this.x, this.y, 10, 2.6); }
    if (this.t > 120 && ((this.t / 70) | 0) !== (((this.t - dt) / 70) | 0) && Math.random() < 0.6) this.fx.stars(this.x, this.y - this.N * 0.2, 5, 1.6);
    return this.idle > Celebration.AUTO;
  }
  draw(ctx) {
    const N = this.N, t = this.t;
    const appear = backOut(Math.min(1, t / 26));
    const hp = t > 30 ? Math.sin(this.hop * Math.PI) : 0;
    const gr = R(N * 0.55 * appear);
    if (gr > 2) { ctx.fillStyle = 'rgba(255,255,255,0.55)'; for (let y = -gr; y <= gr; y++) { const w = R(Math.sqrt(gr * gr - y * y)); ctx.fillRect(R(this.x) - w, R(this.y) + y, w * 2 + 1, 1); } }
    const shw = R(N * 0.32 * appear * (1 - hp * 0.3));
    ctx.fillStyle = 'rgba(74,44,42,0.18)';
    ctx.fillRect(R(this.x) - shw, R(this.y + N * 0.46), shw * 2, 3);
    const lift = hp * N * 0.16;
    const sqx = 1 + (t > 30 ? (hp < 0.15 && this.hop > 0.8 ? 0.08 : -hp * 0.04) : 0), sqy = 2 - sqx;
    const spr = pixelSprite(this.feat, N);
    if (spr) {
      const w = R(spr.w * appear * sqx), h = R(spr.h * appear * sqy);
      const sway = t > 30 ? Math.sin(t * 0.07) * N * 0.04 : 0;
      if (w > 1 && h > 1) ctx.drawImage(spr.img, R(this.x - w / 2 + sway), R(this.y + N * 0.46 - h - lift), w, h);
    } else drawStar(ctx, R(this.x), R(this.y - lift), Math.max(1, R((N / 20) * appear)), PAL.yellow);
    if (t > 40) {
      const n = this.next, k = backOut(Math.min(1, (t - 40) / 20)), bob = R(Math.sin(t * 0.12) * 2);
      const w = R(n.w * k), h = R(n.h * k);
      if (w > 8 && h > 8) {
        const x = R(n.x + (n.w - w) / 2), y = R(n.y + (n.h - h) / 2) + bob;
        const ir = drawTile(ctx, x, y, w, h, { color: PAL.green, press: this.press, hl: this.idle > 150 && ((t / 20) | 0) % 2 === 0 });
        drawIcon(ctx, 'arrow_right', R(ir.x + ir.w / 2), R(ir.y + ir.h / 2), PAL.white, Math.max(1, Math.floor(Math.min(ir.w, ir.h) / 11)));
        ctx.fillStyle = 'rgba(255,255,255,0.7)';
        ctx.fillRect(x + 8, y + h - 9, R((w - 16) * Math.min(1, this.idle / Celebration.AUTO)), 2);
      }
    }
  }
}
