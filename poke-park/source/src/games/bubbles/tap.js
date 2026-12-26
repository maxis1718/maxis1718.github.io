// 泡泡 — gentle colour-group popping (SameGame / collapse style). Tap a bubble: its whole same-colour group (2+)
// pops in a rising chain, bubbles above fall with a bouncy squash, empty columns slide together (towards the middle).
// A lone bubble just wobbles. No moves, no timer, no game over: when no group is left the leftovers pop themselves.
// Cleared board -> the level's Pokémon pops out of the last bubble and dances, then the next board.
// Progression (remembered, core/progress.js; warm-up board one size smaller each visit): 2c 4x4 -> 3c 5x5 -> 3c 6x6 -> 4c 6x7.
import { drawBg, drawPanel, drawTile, drawIcon, drawStar, PAL } from '../../ui/kit.js';
import { FX } from '../../ui/fx.js';
import { prepare, pixelSprite, ROSTER, BY_ID } from '../../core/poke.js';
import { BCOL, bubbleArt, faceN, dotArt } from './art.js';
import { Ladder, LevelBadge, quality } from '../../core/progress.js';

const R = Math.round;
const STAGES = [{ n: 2, c: 4, r: 4 }, { n: 3, c: 5, r: 5 }, { n: 3, c: 6, r: 6 }, { n: 4, c: 6, r: 7 }];
const PER = 5;
const BASE = ['yellow', 'blue', 'green', 'red', 'pink', 'purple'];
const CLASH = [['red', 'pink'], ['blue', 'purple'], ['pink', 'purple']];
const BUDDY = { yellow: 25, green: 1, red: 4, blue: 7, pink: 39, purple: 94, white: 235 };
const FAV = [25, 1, 4, 7, 393, 235, 702];
const FEAT = FAV.concat(ROSTER.filter((p) => BCOL[p.color] && p.color !== 'white' && !FAV.includes(p.id)).slice(0, 40).map((p) => p.id));
const HINT_AFTER = 480, AUTO_NEXT = 360;
const backOut = (p) => { const q = p - 1, k = 1.6; return 1 + (k + 1) * q * q * q + k * q * q; };

// The sfx engine transposes every effect by a seeded random step; pick seeds so the chain really climbs.
function rng(seed) { let s = (seed >>> 0) || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
let TSEED = 1;
const BSEED = [];
(() => {
  for (let s = 1; s < 4000; s++) { const g = rng(s); const a = g(); if ((a * 8 | 0) < 2) { const d = g(); if (Math.abs(d - 0.5) < 0.1) { TSEED = s; break; } } }
  const want = [0.02, 0.15, 0.28, 0.41, 0.54, 0.67, 0.8, 0.93];
  for (const w of want) {
    let best = 1, bd = 9;
    for (let s = 1; s < 3000; s++) { const g = rng(s); g(); g(); const v = g(); if (Math.abs(v - w) < bd) { bd = Math.abs(v - w); best = s; } }
    BSEED.push(best);
  }
})();

function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; }

export class TapMode {
  constructor(app) {
    this.app = app; this.fx = new FX();
    this.t = 0; this.wins = 0; this.lv = 0;
    this.cols = []; this.chains = []; this.cel = null; this.idle = 0; this.stuck = 0;
    this.hint = new Set(); this.L = null; this.press = 0; this.dotPop = 0;
    this.featI = 0;
    this.ladder = new Ladder(app, 'bubbles.tap', { max: STAGES.length, per: 5 });
    this.badge = new LevelBadge(app, this.ladder);
  }
  enter() {
    this.app.bgm('balls');
    this.newLevel();
  }
  exit() { this.chains.length = 0; this.fx.clear(); }

  get stage() { return STAGES[Math.min(STAGES.length, this.ladder.play) - 1]; }

  // ------------------------------------------------------------------ level setup
  newLevel() {
    const st = this.stage;
    this.st = st; this.lone = 0; this.moves = 0; this.hints = 0; this.time = 0;
    const feat = FEAT[this.featI++ % FEAT.length];
    const fcol = BCOL[BY_ID[feat].color] ? BY_ID[feat].color : 'yellow';
    const pool = shuffle(BASE.filter((c) => c !== fcol));
    const colors = [fcol];
    const clash = (a, b) => CLASH.some(([x, y]) => (x === a && y === b) || (x === b && y === a));
    for (const c of pool) if (colors.length < st.n && !colors.some((o) => clash(o, c))) colors.push(c);
    for (const c of pool) if (colors.length < st.n && !colors.includes(c)) colors.push(c);
    this.colors = colors;
    this.feat = feat;
    this.faces = {};
    for (const c of colors) this.faces[c] = c === fcol ? feat : BUDDY[c];
    // board: clumpy random, every colour present, at least one group
    let g;
    for (let tries = 0; tries < 80; tries++) {
      g = [];
      for (let c = 0; c < st.c; c++) {
        const col = [];
        for (let r = 0; r < st.r; r++) {
          let k = colors[(Math.random() * colors.length) | 0];
          const nb = [];
          if (r > 0) nb.push(col[r - 1]);
          if (c > 0) nb.push(g[c - 1][r]);
          if (nb.length && Math.random() < 0.42) k = nb[(Math.random() * nb.length) | 0];
          col.push(k);
        }
        g.push(col);
      }
      const used = new Set(g.flat());
      if (used.size === colors.length) break;
    }
    this.cols = g.map((col) => col.map((k) => ({ k, x: 0, y: 0, vy: 0, sq: 0, sqv: 0, wob: 0, dying: 0, popped: false, land: 0 })));
    this.chains = []; this.cel = null; this.idle = 0; this.stuck = 0; this.hint.clear(); this.lastPos = null;
    this.layout(true);
    this.app.sfx('whoosh');
  }

  layout(spawn) {
    const a = this.app, W = a.W, H = a.H, st = this.st;
    if (!st) return;
    const top = a.safeTop + 4, bot = H - 8;
    const land = W > H * 1.05;
    const aw = land ? Math.min(W - 16, R(H * 1.5)) : W - 14, ah = bot - top;
    const pad = 6;
    const cell = Math.max(20, Math.floor(Math.min((aw - pad * 2) / st.c, (ah - pad * 2) / st.r, 86)));
    const bw = cell * st.c + pad * 2, bh = cell * st.r + pad * 2;
    let bx = R((W - bw) / 2);
    const by = top + R((ah - bh) / 2);
    // landscape with room beside the tub: shift it right so peek bubble + tub are centred as a pair
    if (by - a.safeTop < 64 && bx >= 74) { const pw = Math.min(124, bx - 10); bx = Math.min(W - bw - 8, R((W - bw + pw) / 2)); }
    const rad = Math.max(8, Math.floor(cell * 0.47));
    const N = Math.min(150, R(Math.min(bw, bh) * 0.55)) & ~1;
    this.L = { cell, bx, by, bw, bh, pad, rad, N, gx: bx + pad, gy: by + pad };
    // next button
    const nb = Math.max(56, Math.min(84, R(cell * 1.2)));
    this.L.next = { x: R(W / 2 - nb * 0.65), y: by + bh - nb - 12, w: R(nb * 1.3), h: nb };
    // peek bubble: who is hiding in this tub (silhouette) — above the tub (portrait) or beside it (landscape)
    const spT = by - a.safeTop, spL = bx;
    this.L.peek = null;
    if (spT >= 64) { const pr = Math.min(52, Math.floor((spT - 10) / 2)); this.L.peek = { x: R(W / 2), y: R(a.safeTop + spT / 2 + 2), r: pr }; }
    else if (spL >= 74) { const pr = Math.min(56, Math.floor((spL - 14) / 2)); this.L.peek = { x: R(bx - 8 - pr - Math.max(0, (spL - 16 - pr * 2) / 2)), y: R(by + bh / 2), r: pr }; }
    if (this.L.peek) this.L.peek.N = Math.round(this.L.peek.r * 1.3) & ~1;
    // load faces + featured sprite
    const fn = faceN(rad);
    for (const c of this.colors) prepare(this.faces[c], [fn]).catch(() => {});
    prepare(this.feat, this.L.peek ? [N, this.L.peek.N] : [N]).catch(() => {});
    // positions
    this.cols.forEach((col, ci) => col.forEach((b, ri) => {
      const [tx, ty] = this.target(ci, ri);
      if (spawn) { b.x = tx; b.y = ty - (st.r * cell + 60) - ci * 9 - ri * 14 - Math.random() * 10; b.vy = 0; }
      else { b.x = tx; b.y = ty; b.vy = 0; }
    }));
    if (this.cel) { this.cel.tx = bx + bw / 2; this.cel.ty = by + bh * 0.4; }
  }
  target(ci, ri) {
    const L = this.L, n = this.cols.length;
    return [L.gx + ((this.st.c - n) * L.cell) / 2 + ci * L.cell + L.cell / 2, L.gy + this.st.r * L.cell - ri * L.cell - L.cell / 2];
  }
  resize() { if (this.L) this.layout(false); }

  // ------------------------------------------------------------------ logic helpers
  group(ci, ri) {
    const b0 = this.cols[ci] && this.cols[ci][ri];
    if (!b0 || b0.dying) return [];
    const seen = new Set([ci + ',' + ri]), out = [], q = [[ci, ri]];
    while (q.length) {
      const [c, r] = q.shift();
      out.push([c, r]);
      for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const c2 = c + dc, r2 = r + dr, key = c2 + ',' + r2;
        const b = this.cols[c2] && this.cols[c2][r2];
        if (!b || seen.has(key) || b.dying || b.k !== b0.k) continue;
        seen.add(key); q.push([c2, r2]);
      }
    }
    return out;
  }
  biggest() {
    let best = [];
    const seen = new Set();
    this.cols.forEach((col, c) => col.forEach((b, r) => {
      if (seen.has(c + ',' + r)) return;
      const g = this.group(c, r);
      g.forEach(([x, y]) => seen.add(x + ',' + y));
      if (g.length > best.length) best = g;
    }));
    return best;
  }
  remaining() { let n = 0; for (const col of this.cols) n += col.length; return n; }
  settled() { for (const col of this.cols) for (const b of col) if (b.land < 1 || Math.abs(b.vy) > 0.01) return false; return true; }
  hit(x, y) {
    let best = null, bd = this.L.cell * 0.62;
    this.cols.forEach((col, c) => col.forEach((b, r) => {
      const d = Math.hypot(b.x - x, b.y - y);
      if (d < bd) { bd = d; best = [c, r]; }
    }));
    return best;
  }

  tap(x, y) {
    this.idle = 0;
    if (this.hint.size) this.hint.clear();
    if (this.cel) {
      const n = this.L.next;
      if (this.cel.t > 40 && x >= n.x - 10 && x <= n.x + n.w + 10 && y >= n.y - 10 && y <= n.y + n.h + 10) { this.press = 1; this.goNext(); return; }
      const c = this.cel;
      if (Math.hypot(x - c.x, y - c.y) < this.L.N * 0.6) { c.hop = 0; this.app.sfx('pop'); this.fx.hearts(c.x, c.y - this.L.N * 0.3, 4); }
      else { this.fx.sparkle(x, y, 3, 8); this.app.sfx('twinkle'); }
      return;
    }
    const pk = this.L.peek;
    if (pk && Math.hypot(x - pk.x, y - pk.y) < pk.r + 6) { this.peekWob = 1; this.app.sfx('bubble'); this.fx.sparkle(pk.x, pk.y, 3, pk.r * 0.6); return; }
    const h = this.hit(x, y);
    if (!h) return;
    const b = this.cols[h[0]][h[1]];
    if (b.dying) return;
    const g = this.group(h[0], h[1]);
    if (g.length < 2) { b.wob = 1; this.lone++; this.app.sfx('tap'); return; }
    this.moves++;
    const n = g.length, step = n <= 4 ? 6 : n <= 10 ? 4.5 : 3.4;
    const items = g.map(([c, r], i) => { const bb = this.cols[c][r]; bb.dying = 1; return { b: bb, at: 2 + i * step }; });
    this.chains.push({ t: 0, items, n, soft: false });
    this.app.sfx('pick');
  }

  popOne(b, i, chain) {
    b.popped = true;
    const P = BCOL[b.k], rad = this.L.rad;
    this.fx.burst(b.x, b.y, chain.soft ? 6 : 10, [P.base, P.light, '#ffffff'], 1.6 + rad / 30);
    this.fx.ring(b.x, b.y, rad + 5, P.light, 18);
    if (i % 2 === 0 || chain.n < 6) this.fx.sparkle(b.x, b.y, 2, rad * 0.6);
    const a = this.app;
    a.sfx('bubble', { seed: BSEED[Math.min(BSEED.length - 1, chain.soft ? 2 : i)] });
    if (!chain.soft) a.sfx('twinkle', { note: i % 6, seed: TSEED });
    this.lastPos = { x: b.x, y: b.y, k: b.k };
  }

  goNext() {
    this.wins++;
    this.app.sfx('select');
    this.fx.clear();
    this.newLevel();
  }

  // ------------------------------------------------------------------ update
  update(dt, events) {
    this.t += dt;
    const L = this.L;
    if (!L) return;
    events = this.badge.input(events);
    this.badge.update(dt);
    if (!this.cel) this.time += dt;
    for (const e of events) if (e.t === 'down') this.tap(e.x, e.y);
    this.press = Math.max(0, this.press - dt / 8);
    this.peekWob = Math.max(0, (this.peekWob || 0) - dt / 40);
    this.dotPop = Math.max(0, this.dotPop - dt / 20);

    // chains
    for (const ch of this.chains) {
      ch.t += dt;
      ch.items.forEach((it, i) => { if (!it.b.popped && it.at <= ch.t) this.popOne(it.b, i, ch); });
    }
    const done = this.chains.filter((ch) => ch.items.every((it) => it.b.popped));
    if (done.length) {
      this.chains = this.chains.filter((ch) => !done.includes(ch));
      for (const ch of done) if (ch.n >= 6 && !ch.soft) this.app.sfx('score');
      this.collapse();
    }

    // physics
    const g = 0.42 * dt;
    this.cols.forEach((col, ci) => col.forEach((b, ri) => {
      const [tx, ty] = this.target(ci, ri);
      b.x += (tx - b.x) * Math.min(1, 0.16 * dt);
      if (Math.abs(tx - b.x) < 0.3) b.x = tx;
      if (b.y < ty || b.vy < 0) {
        b.vy += g; b.y += b.vy * dt; b.land = 0;
        if (b.y >= ty) {
          const v = b.vy;
          b.y = ty;
          if (v > 1.2) { b.sqv -= Math.min(0.09, v * 0.012); b.vy = v > 3 ? -v * 0.22 : 0; if (v > 4 && Math.random() < 0.25) this.app.sfx('bounce', { v: 0.15, size: 0.3 }); }
          else b.vy = 0;
          if (b.vy === 0) b.land = 1;
        }
      } else { b.y = ty; b.vy = 0; b.land = 1; }
      b.sqv += -b.sq * 0.28 * dt; b.sqv *= Math.pow(0.8, dt); b.sq += b.sqv * dt;
      if (Math.abs(b.sq) < 0.002 && Math.abs(b.sqv) < 0.002) { b.sq = 0; b.sqv = 0; }
      if (b.wob > 0) b.wob = Math.max(0, b.wob - dt / 30);
      if (b.dying) b.dying = Math.min(2, b.dying + dt / 8);
    }));

    // stuck -> leftovers pop by themselves; empty -> celebrate
    const left = this.remaining();
    if (!this.cel && !this.chains.length) {
      if (left === 0) this.celebrate();
      else if (this.settled() && this.biggest().length < 2) {
        this.stuck += dt;
        if (this.stuck > 40) {
          const items = [];
          this.cols.forEach((col) => col.forEach((b) => { b.dying = 1; items.push({ b, at: 0 }); }));
          shuffle(items).forEach((it, i) => { it.at = 6 + i * 9; });
          this.chains.push({ t: 0, items, n: items.length, soft: true });
          this.stuck = 0;
        }
      } else this.stuck = 0;
    }

    // idle hint
    if (!this.cel) {
      this.idle += dt;
      if (this.idle > HINT_AFTER && !this.hint.size && !this.chains.length && this.settled()) {
        const bg = this.biggest();
        if (bg.length >= 2) { this.hints++; for (const [c, r] of bg) this.hint.add(this.cols[c][r]); }
      }
    }

    if (this.hint.size && ((this.t / 24) | 0) !== (((this.t - dt) / 24) | 0)) {
      const arr = [...this.hint], b = arr[(Math.random() * arr.length) | 0];
      this.fx.sparkle(b.x, b.y - L.rad * 0.3, 2, L.rad * 0.7);
    }
    // celebration
    const c = this.cel;
    if (c) {
      c.t += dt; c.idle += dt;
      const k = Math.min(1, c.t / 34);
      c.x = c.sx + (c.tx - c.sx) * (1 - (1 - k) ** 3);
      c.y = c.sy + (c.ty - c.sy) * (1 - (1 - k) ** 3);
      if (c.t > 30) { c.hop += dt / 34; if (c.hop >= 1) { c.hop = 0; if (Math.random() < 0.5) this.fx.sparkle(c.x, c.y - L.N * 0.3, 2, L.N * 0.4); } }
      if (!c.jingle && c.t > 8) { c.jingle = true; this.app.sfx('done'); this.fx.confetti(this.app.W, 80); this.fx.stars(c.x, c.y, 10, 2.6); this.dotPop = 1; }
      if (c.t > 120 && ((c.t / 70) | 0) !== (((c.t - dt) / 70) | 0) && Math.random() < 0.6) this.fx.stars(c.x, c.y - L.N * 0.2, 5, 1.6);
      if (c.idle > AUTO_NEXT + 30) this.goNext();
    }
    this.fx.update(dt);
  }

  collapse() {
    for (let c = 0; c < this.cols.length; c++) this.cols[c] = this.cols[c].filter((b) => !b.popped);
    this.cols = this.cols.filter((col) => col.length);
    this.idle = 0; this.hint.clear();
  }

  celebrate() {
    // few lone taps, no hint, quick -> 2 stars; lots of lone taps or hints -> no star
    const n = this.st.c * this.st.r;
    this.badge.result(this.ladder.finish(quality(this.lone <= 2 && this.hints === 0 && this.time < n * 45, this.lone >= 10 || this.hints >= 2)), 110);
    const L = this.L, p = this.lastPos || { x: L.bx + L.bw / 2, y: L.by + L.bh / 2 };
    this.cel = { t: 0, idle: 0, sx: p.x, sy: p.y, x: p.x, y: p.y, tx: L.bx + L.bw / 2, ty: L.by + L.bh * 0.4, hop: 0, jingle: false, col: BY_ID[this.feat] ? BY_ID[this.feat].color : 'yellow' };
    this.fx.burst(p.x, p.y, 30, [PAL.white, PAL.yellow, (BCOL[this.cel.col] || BCOL.yellow).base], 3);
    this.fx.ring(p.x, p.y, L.rad * 2.4, PAL.white, 26);
    this.app.sfx('reveal');
    const pk = L.peek;
    if (pk) { this.fx.burst(pk.x, pk.y, 24, ['#ffffff', '#d0ebff', '#ffd6f0'], 2.4); this.fx.ring(pk.x, pk.y, pk.r + 10, PAL.white, 22); }
  }

  // ------------------------------------------------------------------ draw
  draw(ctx) {
    const a = this.app, L = this.L, t = this.t;
    drawBg(ctx, a.W, a.H, a.t, 'paint');
    if (!L) return;
    // tub
    drawPanel(ctx, L.bx, L.by, L.bw, L.bh, { color: '#e7f5ff', r: 12 });
    // faint cell dimples
    ctx.fillStyle = 'rgba(77,171,247,0.10)';
    for (let c = 0; c < this.st.c; c++) for (let r = 0; r < this.st.r; r++) {
      const x = L.gx + c * L.cell + (L.cell >> 1), y = L.gy + r * L.cell + (L.cell >> 1), s = Math.max(2, L.cell >> 4);
      ctx.fillRect(x - s, y, s * 2 + 1, 1); ctx.fillRect(x, y - s, 1, s * 2 + 1);
    }
    // bubbles (clip to tub so the fall-in comes from the top edge)
    ctx.save();
    ctx.beginPath(); ctx.rect(L.bx + 2, L.by + 2, L.bw - 4, L.bh - 4); ctx.clip();
    for (const col of this.cols) for (const b of col) {
      if (b.popped) continue;
      const art = bubbleArt(b.k, L.rad, this.faces[b.k]);
      const S = art.c.width;
      let sc = 1;
      if (b.dying) sc = 1 + 0.14 * Math.min(1, b.dying);
      if (this.hint.has(b)) sc *= 1 + 0.1 * (0.5 + 0.5 * Math.sin(t * 0.14));
      const sx = 1 - b.sq, sy = 1 + b.sq; // sq<0 -> squashed (wider, shorter)
      const w = Math.max(4, R(S * sc * sx)), h = Math.max(4, R(S * sc * sy));
      const wob = b.wob > 0 ? Math.sin(b.wob * 22) * b.wob * L.rad * 0.18 : 0;
      const x = R(b.x - w / 2 + wob), y = b.dying ? R(b.y - h / 2) : R(b.y + S / 2 - h);
      if (b.dying) { ctx.globalAlpha = 0.5; ctx.fillStyle = '#ffffff'; ctx.fillRect(x - 1, y + (h >> 1), w + 2, 1); ctx.fillRect(x + (w >> 1), y - 1, 1, h + 2); ctx.globalAlpha = 1; }
      ctx.drawImage(art.c, x, y, w, h);
    }
    ctx.restore();
    this.badge.draw(ctx);
    if (L.peek && !this.cel) this.drawPeek(ctx);
    if (this.cel) this.drawCel(ctx);
    this.fx.draw(ctx);
  }

  drawPeek(ctx) {
    const pk = this.L.peek, t = this.t;
    const w0 = this.peekWob || 0;
    const r = pk.r, bob = R(Math.sin(t * 0.05) * 3);
    const sx = 1 + Math.sin(w0 * 18) * w0 * 0.12, sy = 2 - sx;
    const art = bubbleArt('white', r, 0), S = art.c.width;
    const w = R(S * sx), h = R(S * sy), x = R(pk.x - w / 2), y = R(pk.y + bob - h / 2);
    ctx.drawImage(art.c, x, y, w, h);
    const spr = pixelSprite(this.feat, pk.N);
    if (spr) {
      ctx.globalAlpha = 0.6;
      ctx.drawImage(spr.sil, R(pk.x - spr.w / 2), R(pk.y + bob - spr.h / 2 + 1));
      ctx.globalAlpha = 1;
    }
    // gloss over the silhouette so it looks inside
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    const hs = Math.max(3, R(r * 0.22));
    ctx.fillRect(x + R(w * 0.24), y + R(h * 0.2), hs, Math.max(2, hs >> 1));
    ctx.fillRect(x + R(w * 0.2), y + R(h * 0.2) + (hs >> 1), Math.max(2, hs >> 1), hs);
  }

  drawDots(ctx) {
    const a = this.app, r = 6, gap = 5, n = PER;
    const filled = this.wins >= PER * STAGES.length ? PER : (this.wins % PER) + (this.cel ? 1 : 0);
    const w = n * (r * 2 + 3) + (n - 1) * gap, x0 = R(a.W / 2 - w / 2), y = 10;
    drawPanel(ctx, x0 - 6, y - 4, w + 12, r * 2 + 11, { color: PAL.paper, r: 9, shadow: false });
    const col = (BCOL[BY_ID[this.feat] && BY_ID[this.feat].color] ? BY_ID[this.feat].color : 'yellow');
    for (let i = 0; i < n; i++) {
      const on = i < filled;
      const c = dotArt(r, on, on ? col : 'x');
      let dy = 0;
      if (on && i === filled - 1 && this.dotPop > 0) dy = -R(Math.sin(this.dotPop * Math.PI) * 5);
      ctx.drawImage(c, x0 + i * (r * 2 + 3 + gap), y + dy);
    }
  }

  drawCel(ctx) {
    const c = this.cel, L = this.L;
    const appear = backOut(Math.min(1, c.t / 26));
    const hp = c.t > 30 ? Math.sin(c.hop * Math.PI) : 0;
    const spr = pixelSprite(this.feat, L.N);
    const N = L.N;
    // glow disc
    const gr = R(N * 0.55 * appear);
    if (gr > 2) {
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      for (let y = -gr; y <= gr; y += 1) { const w = R(Math.sqrt(gr * gr - y * y)); ctx.fillRect(R(c.x) - w, R(c.y) + y, w * 2 + 1, 1); }
    }
    // shadow
    const shw = R(N * 0.32 * appear * (1 - hp * 0.3));
    ctx.fillStyle = 'rgba(74,44,42,0.18)';
    ctx.fillRect(R(c.x) - shw, R(c.y + N * 0.46), shw * 2, 3);
    const lift = hp * N * 0.16;
    const sqx = 1 + (c.t > 30 ? (hp < 0.15 && c.hop > 0.8 ? 0.08 : -hp * 0.04) : 0), sqy = 2 - sqx;
    if (spr) {
      const w = R(spr.w * appear * sqx), h = R(spr.h * appear * sqy);
      if (w > 1 && h > 1) {
        const sway = c.t > 30 ? Math.sin(c.t * 0.07) * N * 0.04 : 0;
        ctx.drawImage(spr.img, R(c.x - w / 2 + sway), R(c.y + N * 0.46 - h - lift), w, h);
      }
    } else drawStar(ctx, R(c.x), R(c.y - lift), Math.max(1, R(N / 20 * appear)), PAL.yellow);
    // next arrow
    if (c.t > 40) {
      const n = L.next, k = backOut(Math.min(1, (c.t - 40) / 20));
      const bob = R(Math.sin(c.t * 0.12) * 2);
      const w = R(n.w * k), h = R(n.h * k);
      if (w > 8 && h > 8) {
        const x = R(n.x + (n.w - w) / 2), y = R(n.y + (n.h - h) / 2) + bob;
        const ir = drawTile(ctx, x, y, w, h, { color: PAL.green, press: this.press, hl: c.idle > 150 && ((c.t / 20) | 0) % 2 === 0 });
        const sc = Math.max(1, Math.floor(Math.min(ir.w, ir.h) / 11));
        drawIcon(ctx, 'arrow_right', R(ir.x + ir.w / 2), R(ir.y + ir.h / 2), PAL.white, sc);
        // auto-next progress
        const p = Math.min(1, c.idle / (AUTO_NEXT + 30));
        ctx.fillStyle = 'rgba(255,255,255,0.7)';
        ctx.fillRect(x + 8, y + h - 9, R((w - 16) * p), 2);
      }
    }
  }
}
