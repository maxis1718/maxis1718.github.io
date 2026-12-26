// Shared progress memory for the park's games (parents: "she quits because every visit restarts at the easiest").
//   loadProgress / saveProgress : JSON in app.store under 'prog.<gameKey>' (try/catch, never throws).
//   Ladder      : { level, pts } — a round is worth 2 pts when quick & clean ('fast'), 1 when normal ('ok'), 0 when she
//                 struggled ('slow'). `per` pts promote (5 -> five normal wins or three fast ones). Three slow rounds in
//                 a row step down once, never below this visit's warm-up level. The FIRST round of every visit is one
//                 level easier (warm-up, earns nothing), then play jumps back to the saved level. Saved after every round.
//   LevelBadge  : small medal + progress stars at the top centre. Level up -> medal pops, sfx('levelup'), confetti.
//                 Hidden parent reset: hold the badge 3 s -> progress back to level 1 (little poof).
import { drawPanel, drawStar, roundRect, PAL, shade, tint } from '../ui/kit.js';
import { drawText } from '../ui/text.js';
import { FX } from '../ui/fx.js';

const R = Math.round;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const PREFIX = 'prog.';

export function loadProgress(app, gameKey) {
  try { const s = app.store.get(PREFIX + gameKey); if (!s) return null; const d = JSON.parse(s); return d && typeof d === 'object' ? d : null; } catch (e) { return null; }
}
export function saveProgress(app, gameKey, data) {
  try { app.store.set(PREFIX + gameKey, data == null ? '' : JSON.stringify(data)); } catch (e) {}
}

/** Round quality from simple counters: fast if every `good` test passes, slow if any `bad` test passes. */
export function quality(good, bad) { return bad ? 'slow' : good ? 'fast' : 'ok'; }

export class Ladder {
  /**
   * opts: max (top level), min=1, per=5 (pts to promote), fast=2 (pts for a quick clean round), demote=3 (slow rounds
   * in a row before stepping down; 0 = never), legacy: () => level (used once when nothing is saved yet).
   */
  constructor(app, key, opts = {}) {
    this.app = app; this.key = key;
    this.min = opts.min || 1; this.max = Math.max(this.min, opts.max || 5);
    this.per = opts.per || 5; this.fastPts = opts.fast || 2; this.demoteAfter = opts.demote == null ? 3 : opts.demote;
    const d = loadProgress(app, key);
    let lv = d && Number.isFinite(+d.level) ? +d.level : null;
    if (lv == null && opts.legacy) { try { lv = +opts.legacy() || null; } catch (e) { lv = null; } }
    this.level = clamp(R(lv || this.min), this.min, this.max);
    this.pts = clamp((d && +d.pts) || 0, 0, this.per);
    this.rounds = (d && +d.rounds) || 0;
    this.data = (d && d.data && typeof d.data === 'object') ? d.data : {};
    this.slow = 0;
    this.floor = Math.max(this.min, this.level - 1);   // never step down below this visit's warm-up
    this.warm = this.level > this.min;                 // first round of the visit = one level easier
    this.last = null;
  }
  /** Level to build the next round at (warm-up aware). */
  get play() { return this.warm ? Math.max(this.min, this.level - 1) : this.level; }
  get atMax() { return this.level >= this.max; }
  save() { saveProgress(this.app, this.key, { level: this.level, pts: this.pts, rounds: this.rounds, data: this.data }); }
  /** A round was completed. q: 'fast' | 'ok' | 'slow'. Returns { warm, promoted, demoted, gained, level }. */
  finish(q = 'ok') {
    this.rounds++;
    const res = { warm: false, promoted: false, demoted: false, gained: 0, level: this.level, q };
    if (this.warm) { this.warm = false; res.warm = true; this.save(); this.last = res; return res; }
    const gain = q === 'fast' ? this.fastPts : q === 'slow' ? 0 : 1;
    this.slow = q === 'slow' ? this.slow + 1 : 0;
    res.gained = gain;
    if (this.level < this.max) {
      this.pts += gain;
      if (this.pts >= this.per) { this.level++; this.pts = 0; this.slow = 0; res.promoted = true; }
    } else this.pts = Math.min(this.per, this.pts + gain);
    if (!res.promoted && this.demoteAfter && this.slow >= this.demoteAfter && this.level > this.floor) {
      this.level--; this.pts = 0; this.slow = 0; res.demoted = true;
    }
    res.level = this.level;
    this.save(); this.last = res;
    return res;
  }
  reset() {
    this.level = this.min; this.pts = 0; this.rounds = 0; this.slow = 0; this.warm = false; this.floor = this.min; this.data = {};
    this.save();
  }
}

// medal colours per level (candy, then gold for the top)
const MEDAL = ['#ffa94d', '#69db7c', '#4dabf7', '#b197fc', '#f783ac', '#38d9a9', '#ff6b6b', '#ffd43b', '#74c0fc', '#ffc078'];
const HOLD = 180; // 3 s

export class LevelBadge {
  /** opts: onReset(), y (top of the badge, default 4) */
  constructor(app, ladder, opts = {}) {
    this.app = app; this.L = ladder; this.opts = opts; this.fx = new FX();
    this.t = 0; this.pop = 0; this.popI = -1; this.medalPop = 0; this.fullT = 0; this.celT = -1; this.shownLevel = ladder.level;
    this.hold = null; this.holdT = 0; this.poofT = 0; this.flash = 0; this.hidden = false;
  }
  rect() {
    const a = this.app, n = this.L.per, gap = 18;
    const w = 26 + n * gap + 6, h = 26, y = this.opts.y != null ? this.opts.y : 4;
    return { x: R(a.W / 2 - w / 2), y, w, h, gap };
  }
  starPos(i) { const q = this.rect(); return { x: q.x + 30 + i * q.gap + 6, y: q.y + 13 }; }
  medalPos() { const q = this.rect(); return { x: q.x + 14, y: q.y + 13 }; }
  /** Call with the result of ladder.finish(). Stars pop now; a promotion celebrates after `delay` frames. */
  result(res, delay = 70) {
    if (!res) return;
    if (res.warm) { this.flash = 1; return; }
    if (res.gained > 0) {
      const before = res.promoted ? this.L.per - res.gained : this.L.pts - res.gained;
      this.popI = clamp(before + res.gained - 1, 0, this.L.per - 1); this.pop = 1;
      for (let i = Math.max(0, before); i < Math.min(this.L.per, before + res.gained); i++) { const p = this.starPos(i); this.fx.stars(p.x, p.y, 4, 1.2); }
      this.app.sfx('twinkle');
    }
    if (res.promoted) { this.fullT = delay + 40; this.celT = delay; this.shownLevel = res.level - 1; }
    else this.shownLevel = this.L.level;
  }
  celebrate() {
    const a = this.app, m = this.medalPos();
    this.shownLevel = this.L.level; this.medalPop = 1;
    a.sfx('levelup');
    this.fx.confetti(a.W, 90);
    this.fx.stars(m.x, m.y, 12, 2.4);
    this.fx.ring(m.x, m.y, 24, PAL.yellow, 26);
  }
  /** Filters events: touches on the badge are kept here (long-press reset). */
  input(events) {
    if (this.hidden) return events;
    const q = this.rect(), out = [];
    for (const e of events) {
      const id = e.id ?? 'x';
      if (e.t === 'down' && e.x >= q.x - 4 && e.x <= q.x + q.w + 4 && e.y >= q.y - 4 && e.y <= q.y + q.h + 4) { this.hold = id; this.holdT = 0; continue; }
      if (this.hold !== null && id === this.hold) {
        if (e.t === 'up' || e.t === 'cancel') { if (this.holdT < 20) { this.pop = 1; this.popI = -1; this.app.sfx('tap'); } this.hold = null; this.holdT = 0; }
        else if (e.t === 'move' && !(e.x >= q.x - 16 && e.x <= q.x + q.w + 16 && e.y <= q.y + q.h + 16)) { this.hold = null; this.holdT = 0; }
        continue;
      }
      out.push(e);
    }
    return out;
  }
  update(dt) {
    this.t += dt;
    this.pop = Math.max(0, this.pop - dt / 18);
    this.medalPop = Math.max(0, this.medalPop - dt / 40);
    this.flash = Math.max(0, this.flash - dt / 30);
    this.poofT = Math.max(0, this.poofT - dt);
    if (this.celT >= 0) { this.celT -= dt; if (this.celT < 0) this.celebrate(); }
    if (this.fullT > 0) { this.fullT -= dt; if (((this.t / 7) | 0) !== (((this.t - dt) / 7) | 0)) { const p = this.starPos((Math.random() * this.L.per) | 0); this.fx.sparkle(p.x, p.y, 1, 5); } }
    if (this.hold !== null) {
      this.holdT += dt;
      if (this.holdT >= HOLD) {
        this.hold = null; this.holdT = 0;
        this.L.reset(); this.shownLevel = this.L.level; this.fullT = 0; this.celT = -1; this.poofT = 30;
        const q = this.rect();
        this.fx.burst(q.x + q.w / 2, q.y + q.h / 2, 26, ['#ffffff', '#f1e6d8', '#d9cbbb'], 1.6);
        this.fx.ring(q.x + q.w / 2, q.y + q.h / 2, 30, '#ffffff', 22);
        this.app.sfx('pop');
        try { this.opts.onReset && this.opts.onReset(); } catch (e) { console.error(e); }
      }
    }
    this.fx.update(dt);
  }
  draw(ctx) {
    if (this.hidden) { this.fx.draw(ctx); return; }
    const q = this.rect(), L = this.L, poof = this.poofT > 0 ? this.poofT / 30 : 0;
    const sq = poof ? R(Math.sin(poof * Math.PI) * 2) : 0;
    drawPanel(ctx, q.x - sq, q.y + sq, q.w + sq * 2, q.h - sq, { color: PAL.paper, r: 9, shadow: false });
    // stars: filled = progress toward the next medal (all lit while a promotion is being celebrated / at the top)
    const lit = this.fullT > 0 ? L.per : L.pts;
    for (let i = 0; i < L.per; i++) {
      const p = this.starPos(i), on = i < lit;
      const hop = on && (i === this.popI || this.popI < 0) && this.pop > 0 ? R(Math.sin(this.pop * Math.PI) * 4) : 0;
      const tw = this.fullT > 0 && ((this.t / 6 + i) | 0) % 3 === 0 ? -1 : 0;
      drawStar(ctx, p.x, p.y - hop + tw - 1, 1, on ? PAL.yellow : '#eadbc6');
    }
    // medal with the level number, ribbon tails
    const m = this.medalPos(), lv = this.shownLevel;
    const col = MEDAL[(lv - 1) % MEDAL.length];
    const mp = this.medalPop > 0 ? Math.sin(this.medalPop * Math.PI) : 0;
    const rad = 10 + R(mp * 3), bob = R(mp * -3);
    ctx.fillStyle = shade(PAL.red, 0.15); ctx.fillRect(m.x - 6, m.y + 4 + bob, 4, 9); ctx.fillStyle = PAL.blue; ctx.fillRect(m.x + 2, m.y + 4 + bob, 4, 9);
    ctx.fillStyle = PAL.ink; ctx.fillRect(m.x - 7, m.y + 4 + bob, 1, 9); ctx.fillRect(m.x + 6, m.y + 4 + bob, 1, 9); ctx.fillRect(m.x - 6, m.y + 13 + bob, 4, 1); ctx.fillRect(m.x + 2, m.y + 13 + bob, 4, 1);
    disc(ctx, m.x, m.y + bob, rad, PAL.ink);
    disc(ctx, m.x, m.y + bob, rad - 1, shade(col, 0.18));
    disc(ctx, m.x, m.y - 1 + bob, rad - 2, col);
    ctx.fillStyle = tint(col, 0.6); ctx.fillRect(m.x - rad + 3, m.y - 4 + bob, 2, 2);
    drawText(ctx, String(lv), m.x + 1, m.y - 7 + bob, { align: 'center', color: '#ffffff', outline: shade(col, 0.45) });
    if (this.flash > 0) { ctx.globalAlpha = this.flash * 0.6; disc(ctx, m.x, m.y + bob, rad, '#ffffff'); ctx.globalAlpha = 1; }
    // parent long-press progress: a ring of dots filling around the badge
    if (this.hold !== null && this.holdT > 25) {
      const k = Math.min(1, (this.holdT - 25) / (HOLD - 25)), n = 40;
      for (let i = 0; i < n; i++) {
        const ang = -Math.PI / 2 + (i / n) * Math.PI * 2;
        ctx.fillStyle = i / n < k ? PAL.inkSoft : 'rgba(122,78,62,0.18)';
        ctx.fillRect(R(m.x + Math.cos(ang) * (rad + 3)), R(m.y + Math.sin(ang) * (rad + 3)), 2, 2);
      }
    }
    this.fx.draw(ctx);
  }
}

function disc(ctx, cx, cy, r, col) {
  ctx.fillStyle = col;
  for (let y = -r; y <= r; y++) { const w = R(Math.sqrt(Math.max(0, r * r - y * y))); ctx.fillRect(R(cx) - w, R(cy) + y, w * 2 + 1, 1); }
}
void roundRect;
