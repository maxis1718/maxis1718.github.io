// 照顧 — look after a Pokémon friend. One big friend centre-stage who is always alive (breathes, blinks, leans toward
// her finger, giggles when petted). Four big mode buttons: 餵食 feed (drag/tap fruit to the mouth, tummy meter),
// 洗澡 bath (mud -> scrub with the sponge -> rinse with the shower -> sparkle), 換裝 dress-up (hats / bows / glasses /
// scarf snap on; camera = spin + photo), 睡覺 sleep (lamp off -> yawn, Zzz, lullaby; lamp on -> stretch).
// No fail states, no reading, no timers that punish. Every finished care action counts; every PER_UNLOCK actions a
// new friend joins the row at the top. Outfits are remembered per friend (progress.js 'care').
import { PAL, drawTile, drawPanel, roundRect, shade, tint, mix, drawStar } from '../ui/kit.js';
import { FX } from '../ui/fx.js';
import { prepare, pixelSprite } from '../core/poke.js';
import { loadProgress, saveProgress } from '../core/progress.js';
import { FRIENDS, START, UNLOCK, PER_UNLOCK } from './care/friends.js';
import {
  FOODS, ACCS, drawMap, mapSize, mapCanvas, drawGlasses, drawScarf, drawModeIcon, drawLamp, drawThought, roomBg, drawWindow,
  disc, ellipse,
} from './care/art.js';

const R = Math.round;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const INK = PAL.ink;
const MODES = ['feed', 'bath', 'dress', 'sleep'];
const MODE_COL = { feed: '#ffd8a8', bath: '#d0ebff', dress: '#ffdeeb', sleep: '#e5dbff' };
const LULLABY = [4, 2, 0, 2, 4, 4, 4, -1, 3, 3, 3, -1, 4, 6, 6, -1, 4, 2, 0, 2, 4, 4, 4, 4, 3, 3, 4, 3, 2, -1, -1, -1];
const NEED_EVERY = 900;   // frames (~15 s) between gentle wishes
const TUMMY_MAX = 4;
function mk(w, h) { const c = document.createElement('canvas'); c.width = Math.max(1, w | 0); c.height = Math.max(1, h | 0); return c; }

export class CareGame {
  constructor(app) {
    this.app = app; this.t = 0; this.fx = new FX(); this.parts = [];
    const d = loadProgress(app, 'care') || {};
    this.acts = +d.acts || 0;
    this.outfits = d.outfits && typeof d.outfits === 'object' ? d.outfits : {};
    this.cur = FRIENDS[+d.cur] && this.unlocked().includes(+d.cur) ? +d.cur : 25;
    this.mode = MODES.includes(d.mode) ? d.mode : 'feed';
    this.press = { mode: -1, item: -1 }; this.modeAnim = MODES.map(() => 0); this.itemPop = 0;
    this.ptr = null; this.drag = null; this.look = null;
    this.flying = []; this.eatQ = []; this.eat = null;
    this.mood = new Map(); // id -> {tummy}
    this.sq = 0; this.sqV = 0; this.wig = 0; this.hop = 0; this.hopV = 0; this.lean = 0; this.spin = -1;
    this.blink = 0; this.blinkNext = 120; this.face = null; this.faceT = 0; this.mouth = null; this.mouthT = 0;
    this.giggleT = 0; this.rub = 0; this.petT = 0;
    this.mud = null; this.mudLeft = 0; this.mud0 = 1; this.foam = []; this.tool = 'sponge'; this.bathDone = false; this.mudCheck = 0; this.splatQ = 0;
    this.dark = 0; this.lightsOff = false; this.sleepPh = null; this.sleepT = 0; this.asleepFor = 0; this.lull = -1; this.lullT = 0; this.sway = 0;
    this.photo = null; this.flash = 0; this.lastPhoto = null;
    this.need = null; this.needClock = 0; this.needIdx = 0;
    this.stars = []; this.newChip = null; this.chipWig = 0; this.swap = null; this.rosterOff = 0;
    this.comp = null; this.sol = null; this.solId = -1;
  }
  unlocked() { const n = Math.min(UNLOCK.length, Math.floor(this.acts / PER_UNLOCK)); return START.concat(UNLOCK.slice(0, n)); }
  get F() { return FRIENDS[this.cur]; }
  st(id = this.cur) { let m = this.mood.get(id); if (!m) { m = { tummy: 0, tummyT: 0 }; this.mood.set(id, m); } return m; }
  save() { saveProgress(this.app, 'care', { acts: this.acts, outfits: this.outfits, cur: this.cur, mode: this.mode }); }
  outfit(id = this.cur) { let o = this.outfits[id]; if (!o || typeof o !== 'object') { o = {}; this.outfits[id] = o; } return o; }

  enter() {
    this.app.bgm('memory');
    for (const id of this.unlocked()) prepare(id, [this.N, this.chipN]);
    const nxt = this.nextLocked(); if (nxt) prepare(nxt, [this.chipN]);
    this.enterMode(this.mode, true);
  }
  exit() { this.ptr = null; this.drag = null; }

  // ---------------------------------------------------------------- layout
  resize(W, H) {
    const a = this.app;
    const portrait = H > W * 1.15;
    this.portrait = portrait;
    const chip = clamp(R(Math.min(W, H) * 0.095), 30, 42);
    this.chip = chip; this.chipN = (chip - 8) & ~1;
    const rosterY = a.safeTop + 2;
    this.rosterY = rosterY;
    const top = rosterY + chip + 6;
    if (portrait) {
      const mb = clamp(R((W - 30) / 4), 52, 72);
      const my = H - mb - 8;
      const gap = R((W - mb * 4) / 5);
      this.modeR = MODES.map((m, i) => ({ x: gap + i * (mb + gap), y: my, w: mb, h: mb }));
      const cell = clamp(R((W - 30) / 4.3), 48, 66);
      this.cell = cell;
      const trayH = cell * 2 + 8;
      this.trayA = { x: 6, y: my - 10 - trayH, w: W - 12, h: trayH };
      this.stage = { x: 0, y: top, w: W, h: this.trayA.y - top - 4 };
    } else {
      const mb = clamp(R((H - top - 8) / 4.6), 52, 72);
      const gap = R(clamp((H - top - mb * 4) / 5, 4, 16));
      const y0 = R(top + (H - top - (mb * 4 + gap * 3)) / 2);
      this.modeR = MODES.map((m, i) => ({ x: 8, y: y0 + i * (mb + gap), w: mb, h: mb }));
      const cell = clamp(R((H - top - 12) / 4.5), 48, 66);
      this.cell = cell;
      const trayW = cell * 2 + 10;
      this.trayA = { x: W - trayW - 8, y: top, w: trayW, h: H - top - 6 };
      const sx = 8 + mb + 6;
      this.stage = { x: sx, y: top, w: this.trayA.x - sx - 4, h: H - top - 4 };
    }
    const s = this.stage;
    const N = clamp(Math.floor(Math.min(s.w * 0.74, s.h * 0.66) / 2), 36, 150) & ~1;
    if (N !== this.N) { this.N = N; this.mud = null; this.foam = []; this.comp = null; }
    this.footX = R(s.x + s.w / 2); this.footY = R(s.y + s.h * 0.9);
    this.floorY = R(this.footY - Math.min(s.h * 0.16, N * 0.5));
    for (const id of this.unlocked()) prepare(id, [this.N, this.chipN]);
    this.layoutItems();
  }
  items() {
    if (this.mode === 'feed') return FOODS.map((f) => ({ kind: f.kind, food: f }));
    if (this.mode === 'bath') return [{ kind: 'mud' }, { kind: 'sponge', tool: 1 }, { kind: 'shower', tool: 1 }];
    if (this.mode === 'dress') return ACCS.map((x) => ({ kind: x.kind, acc: x })).concat([{ kind: 'camera' }]);
    return [{ kind: 'lamp' }, { kind: 'musicbox' }];
  }
  layoutItems() {
    const its = this.items(), A = this.trayA, c = this.cell, g = 8;
    let cols, rows;
    if (this.portrait) { cols = Math.min(its.length, Math.max(1, Math.floor((A.w + g) / (c + g)))); if (its.length > cols && its.length <= cols * 2) cols = Math.ceil(its.length / 2); }
    else cols = its.length <= 3 ? 1 : 2;
    rows = Math.ceil(its.length / cols);
    const gw = cols * c + (cols - 1) * g, gh = rows * c + (rows - 1) * g;
    const x0 = R(A.x + (A.w - gw) / 2), y0 = R(A.y + (A.h - gh) / 2);
    this.itemR = its.map((it, i) => {
      const row = Math.floor(i / cols), inRow = Math.min(cols, its.length - row * cols);
      const rx = R(x0 + (gw - (inRow * c + (inRow - 1) * g)) / 2);
      return { ...it, x: rx + (i % cols) * (c + g), y: y0 + row * (c + g), w: c, h: c };
    });
  }

  // ---------------------------------------------------------------- friend geometry
  spr(id = this.cur) { return pixelSprite(id, this.N); }
  // fraction -> sprite px
  fx2(fx, s) { return 1 + fx * (s.w - 2); }
  fy2(fy, s) { return 1 + fy * (s.h - 2); }
  pads() { const N = this.N; return { px: R(N * 0.32), pt: R(N * 0.5), pb: R(N * 0.25) }; }
  xf() {
    // current transform of the friend: scale (sx, sy) in screen px per sprite px, shear k, foot position
    const breathe = this.sleepPh === 'asleep' ? Math.sin(this.t / 50) * 0.035 : Math.sin(this.t / 34) * 0.02;
    let sy = 1 + this.sq + breathe, sx = 1 - this.sq * 0.6 - breathe * 0.5;
    if (this.swap) { const k = this.swap.t < 14 ? 1 - this.swap.t / 14 : Math.min(1, (this.swap.t - 14) / 12); const o = this.swap.t >= 14 ? Math.sin(Math.min(1, (this.swap.t - 14) / 16) * Math.PI) * 0.15 : 0; sx *= k + o; sy *= k + o; }
    if (this.spin >= 0) sx *= Math.cos((this.spin / 50) * Math.PI * 2);
    const k = -this.lean * 0.22 + Math.sin(this.t * 0.7) * this.wig * 0.35 + Math.sin(this.t / 30) * this.sway * 0.12;
    return { sx: sx * 2, sy: sy * 2, k, fx: this.footX, fy: this.footY - this.hop };
  }
  toScreen(px, py) { // sprite px -> screen
    const s = this.spr(); if (!s) return { x: this.footX, y: this.footY - 40 };
    const T = this.xf(), lx = px - s.w / 2, ly = py - s.h;
    return { x: T.fx + T.sx * lx + T.k * T.sy * ly, y: T.fy + T.sy * ly };
  }
  toSprite(x, y) {
    const s = this.spr(); if (!s) return null;
    const T = this.xf();
    const ly = (y - T.fy) / T.sy, lx = Math.abs(T.sx) < 0.3 ? 0 : (x - T.fx - T.k * T.sy * ly) / T.sx;
    return { x: lx + s.w / 2, y: ly + s.h };
  }
  solid() {
    const s = this.spr(); if (!s) return null;
    const key = this.cur + ':' + this.N;
    if (this.solId === key && this.sol) return this.sol;
    const g = s.sil.getContext('2d', { willReadFrequently: true });
    let d; try { d = g.getImageData(0, 0, s.w, s.h).data; } catch (e) { return null; }
    const m = new Uint8Array(s.w * s.h); for (let i = 0; i < m.length; i++) m[i] = d[i * 4 + 3] > 0 ? 1 : 0;
    // eyelid colours: most common bright-ish colour on a ring around each eye (matches the art's own shading)
    const skins = [];
    try {
      const im = s.img.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, s.w, s.h).data;
      const er = Math.max(2, this.F.er * (s.w - 2));
      for (const [ex, ey] of this.eyes(s)) {
        const cnt = new Map();
        for (let rr = er * 1.5; rr <= er * 2.3; rr += 1) for (let a = 0; a < 6.283; a += 0.2) {
          const x = R(ex + Math.cos(a) * rr), y = R(ey + Math.sin(a) * rr); if (x < 0 || y < 0 || x >= s.w || y >= s.h) continue;
          const i = (y * s.w + x) * 4; if (im[i + 3] < 200) continue;
          const l = im[i] * 0.3 + im[i + 1] * 0.55 + im[i + 2] * 0.15; if (l < 90) continue;
          const k = ((im[i] >> 3) << 10) | ((im[i + 1] >> 3) << 5) | (im[i + 2] >> 3); cnt.set(k, (cnt.get(k) || 0) + 1);
        }
        let best = -1, bn = 0; for (const [k, n] of cnt) if (n > bn) { bn = n; best = k; }
        skins.push(best < 0 ? this.F.skin : 'rgb(' + (((best >> 10) & 31) * 8 + 4) + ',' + (((best >> 5) & 31) * 8 + 4) + ',' + ((best & 31) * 8 + 4) + ')');
      }
    } catch (e) {}
    this.sol = { m, w: s.w, h: s.h, skins }; this.solId = key;
    return this.sol;
  }
  /** Is screen point on the friend (forgiving: within `pad` sprite px of a solid pixel)? */
  onFriend(x, y, pad = 6) {
    const p = this.toSprite(x, y), so = this.solid();
    if (!p || !so) return false;
    if (p.x < -pad || p.y < -pad - this.N * 0.3 || p.x > so.w + pad || p.y > so.h + pad) return false;
    for (let dy = -pad; dy <= pad; dy += 3) for (let dx = -pad; dx <= pad; dx += 3) {
      const xx = R(p.x + dx), yy = R(p.y + dy);
      if (xx >= 0 && yy >= 0 && xx < so.w && yy < so.h && so.m[yy * so.w + xx]) return true;
    }
    // hats sit above the head: count them too
    const o = this.outfit(); if (o.head) { const r = this.slotRect('head'); if (r && p.x >= r.x - 4 && p.x <= r.x + r.w + 4 && p.y >= r.y - 4 && p.y <= r.y + r.h + 4) return true; }
    return false;
  }
  eyes(s = this.spr()) { const F = this.F; return s ? F.eyes.map(([x, y]) => [this.fx2(x, s), this.fy2(y, s)]) : []; }
  mouthPt(s = this.spr()) { return s ? [this.fx2(this.F.mouth[0], s), this.fy2(this.F.mouth[1], s)] : [0, 0]; }
  /** Sprite-space rect for a worn accessory slot (also used for hit-testing). */
  slotRect(slot, kind) {
    const s = this.spr(), F = this.F; if (!s) return null;
    kind = kind || this.outfit()[slot]; if (!kind) return null;
    const hw = F.head[2] * (s.w - 2);
    if (slot === 'head' || slot === 'ear') {
      const acc = ACCS.find((a) => a.kind === kind); const ms = mapSize(kind);
      const k = Math.max(1, R((acc.fit * hw) / ms.w)), w = ms.w * k, h = ms.h * k;
      if (slot === 'head') { const cx = this.fx2(F.head[0], s), top = this.fy2(F.head[1], s); return { x: R(cx - w / 2), y: R(top - h + h * 0.28), w, h, k }; }
      const bx = this.fx2(F.bow[0], s), by = this.fy2(F.bow[1], s); return { x: R(bx - w / 2), y: R(by - h / 2), w, h, k };
    }
    if (slot === 'face') {
      const e = this.eyes(s), r = Math.max(3, Math.min(R(F.er * (s.w - 2) * 1.7), R(s.w * 0.075)));
      const xs = e.map((p) => p[0]), ys = e.map((p) => p[1]);
      return { x: R(Math.min(...xs) - r - 1), y: R(Math.min(...ys) - r - 1), w: R(Math.max(...xs) - Math.min(...xs) + r * 2 + 2), h: R(Math.max(...ys) - Math.min(...ys) + r * 2 + 2), r };
    }
    if (slot === 'neck') { const w = Math.max(14, R(F.neck[2] * (s.w - 2))); const x = this.fx2(F.neck[0], s), y = this.fy2(F.neck[1], s); return { x: R(x - w / 2), y: R(y - w * 0.1), w, h: R(w * 0.5), cx: x, cy: y, nw: w }; }
    return null;
  }

  // ---------------------------------------------------------------- modes
  enterMode(m, first) {
    const was = this.mode;
    this.mode = m; this.itemPop = 0; this.drag = null;
    if (was === 'sleep' && m !== 'sleep' && this.lightsOff) this.lamp(false, true);
    this.layoutItems();
    if (m === 'bath' && !this.mud && !this.swap) this.splatQ = first ? 30 : 16;
    if (this.need && this.need.kind === m) this.need = null;
    if (!first) this.save();
  }
  lamp(off, quiet) {
    const a = this.app;
    if (off === this.lightsOff) return;
    this.lightsOff = off;
    if (off) {
      a.sfx('tap'); a.bgm(null);
      this.sleepPh = 'yawn'; this.sleepT = 0; this.asleepFor = 0;
      this.mouth = 'yawn'; this.mouthT = 70; this.face = 'closed'; this.faceT = 70; this.kick(-0.12);
      setTimeout(() => { if (this.lightsOff) a.sfx('yawn'); }, 120);
    } else {
      if (!quiet) a.sfx('chime');
      a.bgm('memory');
      const slept = this.asleepFor;
      this.sleepPh = 'wake'; this.sleepT = 0; this.lull = -1; this.sway = 0;
      this.mouth = 'yawn'; this.mouthT = 30; this.face = 'happy'; this.faceT = 60; this.kick(0.22);
      const s = this.spr(); if (s) { const p = this.toScreen(s.w / 2, s.h * 0.3); this.fx.sparkle(p.x, p.y, 8, this.N * 0.6); }
      if (slept > 100) this.action('sleep');
    }
  }
  // ---------------------------------------------------------------- reactions
  kick(v) { this.sqV += v; }
  happy(n = 3, high) {
    const s = this.spr(); if (!s) return;
    const p = this.toScreen(s.w / 2, s.h * 0.15);
    this.fx.hearts(p.x, p.y, n);
    this.face = 'happy'; this.faceT = 50;
    if (this.giggleT <= 0) { this.app.sfx('giggle', { high }); this.giggleT = 40; }
  }
  action(kind) {
    this.acts++; this.save();
    if (this.need && this.need.kind === kind) this.need = null;
    this.needClock = 0;
    const s = this.spr(); const p = s ? this.toScreen(s.w / 2, s.h * 0.2) : { x: this.footX, y: this.footY - 60 };
    const nxt = this.nextLocked();
    if (nxt) {
      const c = this.chipPos(nxt);
      this.stars.push({ x0: p.x, y0: p.y, x1: c.x, y1: c.y, t: 0, unlock: this.acts % PER_UNLOCK === 0 ? nxt : 0 });
    }
  }
  nextLocked() { const n = Math.floor(this.acts / PER_UNLOCK); return n < UNLOCK.length ? UNLOCK[n] : 0; }
  // ---------------------------------------------------------------- roster (carousel)
  rosterList() { const u = this.unlocked(), nx = this.nextLocked(); return nx ? u.concat([nx]) : u; }
  rosterLayout() {
    const a = this.app, list = this.rosterList(), c = this.chip, g = 6;
    const avail = a.W - 16 - 2 * (c * 0.8 + 4);
    const K = Math.min(list.length, Math.max(3, Math.floor((avail + g) / (c + g))));
    const sel = Math.max(0, list.indexOf(this.cur));
    let start = clamp(sel - Math.floor(K / 2) + this.rosterOff, 0, list.length - K);
    const w = K * c + (K - 1) * g, x0 = R(a.W / 2 - w / 2);
    const chips = [];
    for (let i = 0; i < K; i++) chips.push({ id: list[start + i], x: x0 + i * (c + g), y: this.rosterY, w: c, h: c, locked: list[start + i] === this.nextLocked() });
    const arrows = list.length > K ? { l: { x: x0 - R(c * 0.8) - 6, y: this.rosterY, w: R(c * 0.8), h: c, on: start > 0 }, r: { x: x0 + w + 6, y: this.rosterY, w: R(c * 0.8), h: c, on: start + K < list.length } } : null;
    return { chips, arrows, start, K, n: list.length };
  }
  chipPos(id) {
    const L = this.rosterLayout(), ch = L.chips.find((c) => c.id === id);
    if (ch) return { x: ch.x + ch.w / 2, y: ch.y + ch.h / 2 };
    const ar = L.arrows && L.arrows.r; return ar ? { x: ar.x + ar.w / 2, y: ar.y + ar.h / 2 } : { x: this.app.W / 2, y: this.rosterY };
  }
  switchTo(id) {
    if (id === this.cur || this.swap) return;
    const a = this.app;
    a.sfx('whoosh');
    this.swap = { t: 0, to: id }; this.rosterOff = 0;
    prepare(id, [this.N, this.chipN]);
    this.eat = null; this.eatQ = []; this.flying = [];
  }

  // ---------------------------------------------------------------- mud / bath
  makeMud() {
    const s = this.spr(), so = this.solid(); if (!s || !so) return;
    if (!this.mud || this.mud.width !== s.w || this.mud.height !== s.h) this.mud = mk(s.w, s.h);
    const g = this.mud.getContext('2d', { willReadFrequently: true });
    g.globalCompositeOperation = 'source-over';
    const n = 6 + ((Math.random() * 3) | 0), cols = ['#9c6b3c', '#8a5a2e', '#a87545'];
    let tries = 0, made = 0;
    while (made < n && tries++ < 400) {
      const x = R(Math.random() * s.w), y = R(s.h * 0.15 + Math.random() * s.h * 0.85);
      if (!so.m[y * s.w + x]) continue;
      const r = R(this.N * (0.07 + Math.random() * 0.06));
      const c = cols[made % cols.length];
      ellipse(g, x, y, r, R(r * 0.8), c);
      for (let j = 0; j < 4; j++) disc(g, x + R((Math.random() - 0.5) * r * 2.2), y + R((Math.random() - 0.5) * r * 1.6), R(r * (0.3 + Math.random() * 0.3)), c);
      g.fillStyle = '#6b4423'; for (let j = 0; j < 5; j++) g.fillRect(x + R((Math.random() - 0.5) * r * 1.4), y + R((Math.random() - 0.5) * r), 2, 1);
      g.fillStyle = '#c08a52'; g.fillRect(x - R(r * 0.4), y - R(r * 0.5), 2, 1);
      // drip
      g.fillStyle = c; g.fillRect(x + R(r * 0.3), y + R(r * 0.6), 2, R(r * 0.8)); disc(g, x + R(r * 0.3) + 1, y + R(r * 1.4), 1, c);
      made++;
    }
    g.globalCompositeOperation = 'destination-in'; g.drawImage(s.sil, 0, 0); g.globalCompositeOperation = 'source-over';
    this.mud0 = Math.max(1, this.countMud()); this.mudLeft = 1; this.bathDone = false; this.tool = 'sponge';
  }
  countMud() {
    if (!this.mud) return 0;
    try { const d = this.mud.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, this.mud.width, this.mud.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 20) n++; return n; } catch (e) { return 0; }
  }
  splat() {
    // friend hops into a puddle (or catches a mud pie) -> muddy
    const a = this.app;
    a.sfx('splash'); this.kick(-0.25); this.wig = Math.max(this.wig, 0.4);
    const first = !this.mud || this.mudLeft <= 0;
    if (first) this.makeMud();
    else this.addMudBlob();
    const p = this.toScreen((this.spr() || { w: 0 }).w / 2, (this.spr() || { h: 0 }).h * 0.6);
    for (let i = 0; i < 16; i++) this.parts.push({ k: 'mud', x: p.x + (Math.random() - 0.5) * 30, y: p.y, vx: (Math.random() - 0.5) * 4, vy: -1.5 - Math.random() * 3, g: 0.18, life: 0, max: 40, c: Math.random() < 0.5 ? '#9c6b3c' : '#7a4f28' });
    this.face = 'sour'; this.faceT = 26;
    setTimeout(() => { if (this.mode === 'bath') this.happy(2); }, 450);
  }
  addMudBlob() {
    const s = this.spr(), so = this.solid(); if (!s || !so || !this.mud) return;
    const g = this.mud.getContext('2d');
    for (let tries = 0; tries < 100; tries++) {
      const x = R(Math.random() * s.w), y = R(s.h * 0.2 + Math.random() * s.h * 0.8);
      if (!so.m[y * s.w + x]) continue;
      const r = R(this.N * 0.1);
      ellipse(g, x, y, r, R(r * 0.8), '#9c6b3c'); for (let j = 0; j < 3; j++) disc(g, x + R((Math.random() - 0.5) * r * 2), y + R((Math.random() - 0.5) * r * 1.4), R(r * 0.45), '#8a5a2e');
      break;
    }
    g.globalCompositeOperation = 'destination-in'; g.drawImage(s.sil, 0, 0); g.globalCompositeOperation = 'source-over';
    const n = this.countMud(); this.mud0 = Math.max(this.mud0, n); this.mudLeft = n / this.mud0; this.bathDone = false;
  }
  scrub(x, y, tool) {
    const p = this.toSprite(x, y); if (!p) return;
    const a = this.app;
    if (tool === 'sponge') {
      if (this.mud && this.mudLeft > 0) {
        const g = this.mud.getContext('2d');
        g.globalCompositeOperation = 'destination-out'; disc(g, p.x, p.y, R(this.N * 0.11), '#000'); g.globalCompositeOperation = 'source-over';
        this.mudCheck++;
      }
      if (this.onFriend(x, y, 2) && this.foam.length < 46 && Math.random() < 0.5) {
        this.foam.push({ x: p.x + (Math.random() - 0.5) * this.N * 0.12, y: p.y + (Math.random() - 0.5) * this.N * 0.1, r: 2 + ((Math.random() * 3) | 0), ph: Math.random() * 6 });
        if (Math.random() < 0.35) a.sfx('bubble');
      }
      if (((this.t / 6) | 0) !== this.lastBrush) { this.lastBrush = (this.t / 6) | 0; a.sfx('brush'); }
      if (Math.random() < 0.08) this.happy(1);
    } else if (tool === 'shower') {
      if (this.mud && this.mudLeft > 0) {
        const g = this.mud.getContext('2d');
        g.globalCompositeOperation = 'destination-out'; g.globalAlpha = 0.35;
        disc(g, p.x, p.y + this.N * 0.15, R(this.N * 0.13), '#000');
        g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; this.mudCheck++;
      }
    }
  }
  // ---------------------------------------------------------------- feeding
  feed(item, x, y) {
    const s = this.spr(); if (!s) return;
    const m = this.mouthPt(s);
    this.flying.push({ kind: item.kind, food: item.food, x0: x, y0: y, t: 0, dur: 26 });
    this.app.sfx('whoosh');
    void m;
  }
  startEat(f) {
    this.eat = { kind: f.kind, food: f.food, t: 0 };
    this.mouth = 'munch'; this.mouthT = 64;
  }
  // ---------------------------------------------------------------- dress-up
  wear(acc) {
    const o = this.outfit(), a = this.app;
    const old = o[acc.slot];
    if (old === acc.kind) { this.kick(0.12); return; }
    if (old) this.popOff(acc.slot, true);
    o[acc.slot] = acc.kind; this.save();
    a.sfx('snap'); this.kick(0.2);
    const r = this.slotRect(acc.slot); if (r) { const p = this.toScreen(r.x + r.w / 2, r.y + r.h / 2); this.fx.sparkle(p.x, p.y, 6, 14); this.fx.stars(p.x, p.y, 5, 1.6); }
    setTimeout(() => this.happy(2), 200);
  }
  popOff(slot, quiet) {
    const o = this.outfit(), kind = o[slot]; if (!kind) return;
    const r = this.slotRect(slot);
    if (r) { const p = this.toScreen(r.x + r.w / 2, r.y + r.h / 2); this.parts.push({ k: 'acc', kind, slot, x: p.x, y: p.y, vx: (Math.random() < 0.5 ? -1 : 1) * (1.5 + Math.random()), vy: -4, g: 0.25, life: 0, max: 70, sc: r.k || 2 }); }
    delete o[slot]; this.save();
    if (!quiet) { this.app.sfx('pop'); this.kick(0.15); }
  }
  takePhoto() {
    if (this.spin >= 0 || this.photo) return;
    this.spin = 0; this.app.sfx('whoosh');
  }

  // ---------------------------------------------------------------- input
  hitR(r, x, y, pad = 4) { return r && x >= r.x - pad && x <= r.x + r.w + pad && y >= r.y - pad && y <= r.y + r.h + pad; }
  onDown(e) {
    const a = this.app, x = e.x, y = e.y;
    this.look = { x, y, t: 90 };
    // thought bubble
    if (this.need && this.need.vis > 0.6) { const b = this.bubblePos(); if (Math.hypot(x - b.x, y - b.y) < b.r * 1.5) { a.sfx('select'); const m = MODES.indexOf(this.need.kind); this.modeAnim[m] = 1; this.enterMode(this.need.kind); return; } }
    // mode buttons
    for (let i = 0; i < MODES.length; i++) if (this.hitR(this.modeR[i], x, y, 5)) { this.press.mode = i; a.sfx('pick'); return; }
    // roster
    const L = this.rosterLayout();
    if (L.arrows) {
      if (this.hitR(L.arrows.l, x, y, 4)) { if (L.arrows.l.on) { this.rosterOff--; a.sfx('tap'); } return; }
      if (this.hitR(L.arrows.r, x, y, 4)) { if (L.arrows.r.on) { this.rosterOff++; a.sfx('tap'); } return; }
    }
    for (const c of L.chips) if (this.hitR(c, x, y, 3)) {
      if (c.locked) { this.chipWig = 1; a.sfx('nomatch'); }
      else if (c.id !== this.cur) { a.sfx('pick'); this.switchTo(c.id); }
      else { this.kick(0.2); this.happy(2); }
      return;
    }
    // tray items
    for (let i = 0; i < this.itemR.length; i++) if (this.hitR(this.itemR[i], x, y, 4)) {
      const it = this.itemR[i];
      this.press.item = i;
      this.drag = { it, i, x, y, x0: x, y0: y, moved: false, id: e.id };
      a.sfx('pick');
      if (it.tool) this.tool = it.kind;
      return;
    }
    // lamp prop
    if (this.mode === 'sleep' && this.hitR(this.lampR(), x, y, 8)) { this.lamp(!this.lightsOff); return; }
    // photo in the corner wiggles
    if (this.lastPhoto && this.hitR(this.lastPhoto.r, x, y, 4)) { this.lastPhoto.wig = 1; a.sfx('tap'); return; }
    // the friend
    if (this.swap || this.spin >= 0) return;
    if (this.onFriend(x, y, 8)) {
      if (this.mode === 'dress') {
        const p = this.toSprite(x, y);
        for (const sl of ['face', 'head', 'ear', 'neck']) { const r = this.slotRect(sl); if (r && p && p.x >= r.x - 3 && p.x <= r.x + r.w + 3 && p.y >= r.y - 3 && p.y <= r.y + r.h + 3) { this.popOff(sl); return; } }
      }
      if (this.mode === 'bath' && this.mud && !this.bathDone) { this.drag = { it: { kind: this.tool, tool: 1 }, x, y, x0: x, y0: y, moved: true, id: e.id, onBody: true }; this.scrub(x, y, this.tool); return; }
      if (this.sleepPh === 'asleep') { this.kick(-0.06); const s = this.spr(); const p = this.toScreen(s.w * 0.6, s.h * 0.1); this.parts.push({ k: 'zz', x: p.x, y: p.y, vx: 0.3, vy: -0.6, g: 0, life: 0, max: 70 }); this.fx.hearts(x, y - 6, 1); return; }
      this.pet = { x, y, d: 0 };
      const p = this.toSprite(x, y), s = this.spr();
      const headY = this.fy2(Math.max(...this.F.eyes.map((q) => q[1])), s) + s.h * 0.08;
      if (p && p.y < headY) { this.kick(-0.2); this.happy(3); }
      else { this.wig = 1; this.kick(0.08); this.happy(2, true); }
      return;
    }
    this.fx.sparkle(x, y, 2, 6);
  }
  onMove(e) {
    const x = e.x, y = e.y;
    this.look = { x, y, t: 90 };
    const d = this.drag;
    if (d) {
      d.x = x; d.y = y;
      if (!d.moved && Math.hypot(x - d.x0, y - d.y0) > 9) { d.moved = true; this.press.item = -1; }
      if (d.moved && d.it.tool) {
        if (this.onFriend(x, y, 10) || (d.it.kind === 'shower' && this.underShower(x, y))) this.scrub(x, y, d.it.kind);
      }
      return;
    }
    if (this.pet) {
      const dd = Math.hypot(x - this.pet.x, y - this.pet.y); this.pet.d += dd; this.pet.x = x; this.pet.y = y;
      if (this.pet.d > 16 && this.onFriend(x, y, 10)) { this.pet.d = 0; this.kick(-0.06); this.fx.hearts(x, y - 4, 1); this.face = 'happy'; this.faceT = 40; if (this.giggleT <= 0) { this.app.sfx('giggle'); this.giggleT = 50; } this.rub += 1; if (this.rub % 12 === 0) this.happy(4); }
    }
  }
  underShower(x, y) { const s = this.spr(); if (!s) return false; const T = this.xf(); return Math.abs(x - T.fx) < s.w * 0.9 && y < T.fy; }
  onUp(e) {
    const a = this.app, x = e.x, y = e.y;
    if (this.press.mode >= 0) {
      const i = this.press.mode; this.press.mode = -1;
      if (this.hitR(this.modeR[i], x, y, 10)) { this.modeAnim[i] = 1; if (MODES[i] !== this.mode) { a.sfx('select'); this.enterMode(MODES[i]); } else a.sfx('tap'); }
      return;
    }
    this.pet = null;
    const d = this.drag; this.drag = null; this.press.item = -1;
    if (!d || e.t === 'cancel' || d.onBody) return;
    const it = d.it;
    if (!d.moved) { this.tapItem(it, d.x0, d.y0); return; }
    // dropped
    const near = this.onFriend(x, y, 16) || this.nearMouth(x, y);
    if (it.food) { if (near) this.feed(it, x, y); else this.parts.push({ k: 'back', kind: it.kind, x, y, tx: it.x + it.w / 2, ty: it.y + it.h / 2, life: 0, max: 18 }); }
    else if (it.acc) { if (near) this.wear(it.acc); else this.parts.push({ k: 'back', kind: it.kind, x, y, tx: it.x + it.w / 2, ty: it.y + it.h / 2, life: 0, max: 18 }); }
    else if (it.kind === 'mud') { if (near) this.splat(); }
    else if (it.kind === 'lamp') this.lamp(!this.lightsOff);
    else if (it.kind === 'musicbox') this.playBox();
    else if (it.kind === 'camera') this.takePhoto();
  }
  nearMouth(x, y) { const s = this.spr(); if (!s) return false; const m = this.mouthPt(s), p = this.toScreen(m[0], m[1]); return Math.hypot(x - p.x, y - p.y) < this.N * 0.5; }
  tapItem(it, x, y) {
    const a = this.app;
    if (it.food) this.feed(it, x, y);
    else if (it.acc) this.flying.push({ kind: it.kind, acc: it.acc, x0: x, y0: y, t: 0, dur: 22 }), a.sfx('whoosh');
    else if (it.kind === 'mud') { this.flying.push({ kind: 'mud', x0: x, y0: y, t: 0, dur: 22 }); a.sfx('whoosh'); }
    else if (it.tool) { this.tool = it.kind; this.toolBounce = 1; a.sfx('tap'); }
    else if (it.kind === 'lamp') this.lamp(!this.lightsOff);
    else if (it.kind === 'musicbox') this.playBox();
    else if (it.kind === 'camera') this.takePhoto();
  }
  playBox() { this.lull = 0; this.lullT = 0; this.lullStop = this.lightsOff ? LULLABY.length * 3 : 16; this.app.sfx('tap'); }
  lampR() { const s = this.stage, h = R(clamp(this.N * 1.2, 50, 120)); const x = R(s.x + s.w - Math.max(18, h * 0.3) - 4); return { x: x - R(h * 0.35), y: this.floorY + 6 - h, w: R(h * 0.7), h, cx: x, foot: this.floorY + 6 }; }
  bubblePos() { const s = this.spr(); const r = clamp(R(this.N * 0.22), 14, 30); if (!s) return { x: this.footX, y: this.stage.y + 30, r }; const p = this.toScreen(s.w * 0.85, s.h * 0.05); return { x: clamp(p.x + r, this.stage.x + r * 1.4, this.stage.x + this.stage.w - r * 1.4), y: Math.max(this.stage.y + r + 6, p.y - r * 0.6), r }; }

  // ---------------------------------------------------------------- update
  update(dt, events) {
    const a = this.app;
    this.t += dt;
    for (const e of events) {
      if (e.t === 'hover') { this.look = { x: e.x, y: e.y, t: 40 }; continue; }
      if (e.t === 'down') {
        // only the newest finger matters
        if (this.ptr !== null && this.ptr !== e.id) { if (this.drag && this.drag.it && (this.drag.it.food || this.drag.it.acc) && this.drag.moved) { const it = this.drag.it; this.parts.push({ k: 'back', kind: it.kind, x: this.drag.x, y: this.drag.y, tx: it.x + it.w / 2, ty: it.y + it.h / 2, life: 0, max: 18 }); } this.drag = null; this.pet = null; this.press.mode = -1; this.press.item = -1; }
        this.ptr = e.id ?? 'x'; this.onDown(e);
      } else if (e.t === 'move' && (e.id ?? 'x') === this.ptr) this.onMove(e);
      else if ((e.t === 'up' || e.t === 'cancel') && (e.id ?? 'x') === this.ptr) { this.onUp(e); this.ptr = null; }
    }
    const s = this.spr();
    // spring squash
    this.sqV += (-this.sq * 0.18 - this.sqV * 0.22) * dt; this.sq += this.sqV * dt; this.sq = clamp(this.sq, -0.35, 0.35);
    this.wig = Math.max(0, this.wig - dt / 40);
    this.giggleT -= dt; this.toolBounce = Math.max(0, (this.toolBounce || 0) - dt / 20);
    if (this.hopV || this.hop > 0) { this.hopV -= 0.45 * dt; this.hop += this.hopV * dt; if (this.hop <= 0) { this.hop = 0; this.hopV = 0; } }
    // look toward the finger
    let tl = 0;
    if (this.look && this.look.t > 0) { this.look.t -= dt; tl = clamp((this.look.x - this.footX) / Math.max(80, this.N * 2), -1, 1); }
    if (this.sleepPh === 'asleep') tl = 0;
    this.lean += (tl - this.lean) * Math.min(1, 0.08 * dt);
    // blink
    this.blinkNext -= dt;
    if (this.blinkNext <= 0) { this.blink = 7; this.blinkNext = 120 + Math.random() * 180; if (Math.random() < 0.2) this.blinkNext = 14; }
    this.blink = Math.max(0, this.blink - dt);
    this.faceT -= dt; if (this.faceT <= 0) this.face = null;
    this.mouthT -= dt; if (this.mouthT <= 0) this.mouth = null;
    for (let i = 0; i < 4; i++) this.modeAnim[i] = Math.max(0, this.modeAnim[i] - dt / 16);
    this.itemPop = Math.min(1, this.itemPop + dt / 14);
    this.chipWig = Math.max(0, this.chipWig - dt / 24);
    // swap friends
    if (this.swap) {
      this.swap.t += dt;
      if (this.swap.t >= 14 && !this.swap.done) {
        if (pixelSprite(this.swap.to, this.N)) {
          this.swap.done = true; this.cur = this.swap.to; this.save();
          this.mud = null; this.foam = []; this.mudLeft = 0; this.bathDone = false; this.comp = null;
          this.app.sfx('pop'); this.fx.stars(this.footX, this.footY - this.N, 8, 2);
          if (this.mode === 'bath') this.splatQ = 40;
        } else this.swap.t = 14;
      }
      if (this.swap.t >= 30) this.swap = null;
    }
    // queued splat (enter bath)
    if (this.splatQ > 0 && s) { this.splatQ -= dt; if (this.splatQ <= 0) { this.hopV = 6; this.splatPending = true; } }
    if (this.splatPending && this.hop === 0 && this.hopV === 0) { this.splatPending = false; if (this.mode === 'bath') this.splat(); }
    // flying items (food / accessories / mud pies)
    for (const f of this.flying) f.t += dt;
    for (const f of this.flying.filter((f) => f.t >= f.dur)) {
      if (f.food) { this.eatQ.push(f); }
      else if (f.acc) this.wear(f.acc);
      else if (f.kind === 'mud') this.splat();
    }
    this.flying = this.flying.filter((f) => f.t < f.dur);
    // eating
    if (!this.eat && this.eatQ.length) this.startEat(this.eatQ.shift());
    if (this.eat && s) {
      const E = this.eat, t0 = E.t; E.t += dt;
      const m = this.mouthPt(s), mp = this.toScreen(m[0], m[1]);
      for (const ct of [2, 20, 38]) if (t0 < ct && E.t >= ct) {
        a.sfx('munch'); this.kick(ct === 2 ? -0.2 : -0.12);
        for (let i = 0; i < 6; i++) this.parts.push({ k: 'crumb', x: mp.x, y: mp.y, vx: (Math.random() - 0.5) * 3, vy: -1 - Math.random() * 2, g: 0.2, life: 0, max: 30, c: Math.random() < 0.7 ? E.food.col : '#ffffff' });
      }
      if (t0 < 58 && E.t >= 58) {
        const st = this.st();
        st.tummy = Math.min(TUMMY_MAX, st.tummy + 1); st.tummyT = 0;
        if (E.food.sour) { this.face = 'sour'; this.faceT = 70; this.mouth = 'pucker'; this.mouthT = 70; this.wig = 1; a.sfx('nomatch'); setTimeout(() => this.happy(2, true), 1100); }
        else this.happy(4);
        if (st.tummy >= TUMMY_MAX && !st.full) { st.full = true; setTimeout(() => { a.sfx('cheer'); this.kick(0.25); this.hopV = 4; const p = this.toScreen((this.spr() || { w: 0 }).w / 2, 0); this.fx.stars(p.x, p.y + this.N * 0.6, 10, 2.4); this.action('feed'); }, E.food.sour ? 1300 : 350); }
      }
      if (E.t >= 64) this.eat = null;
    }
    // tummy slowly empties (never a penalty)
    for (const [, st] of this.mood) { st.tummyT += dt; if (st.tummy > 0 && st.tummyT > 1800) { st.tummy--; st.tummyT = 0; if (st.tummy < TUMMY_MAX) st.full = false; } }
    // bath progress
    if (this.mud && this.mudCheck > 0 && ((this.t / 8) | 0) !== this.lastMudT) {
      this.lastMudT = (this.t / 8) | 0; this.mudCheck = 0;
      const n = this.countMud(); this.mudLeft = n / this.mud0;
      if (this.mudLeft < 0.06 && n > 0) { this.mud.getContext('2d').clearRect(0, 0, this.mud.width, this.mud.height); this.mudLeft = 0; }
      if (this.mudLeft <= 0 && this.tool === 'sponge' && this.foam.length) { this.tool = 'shower'; this.toolBounce = 1; a.sfx('twinkle'); }
    }
    // shower: drops + rinse foam
    const showering = this.drag && this.drag.it.kind === 'shower' && this.drag.moved;
    if (showering && s) {
      const d = this.drag;
      if (Math.random() < 0.8 * dt) for (let i = 0; i < 2; i++) this.parts.push({ k: 'drop', x: d.x + (Math.random() - 0.5) * 22, y: d.y + 10, vx: (Math.random() - 0.5) * 0.4, vy: 3 + Math.random() * 2, g: 0.15, life: 0, max: 60, floor: this.footY });
      if (((this.t / 14) | 0) !== this.lastShowerSnd) { this.lastShowerSnd = (this.t / 14) | 0; a.sfx('brush'); }
      for (const f of this.foam) { const p = this.toScreen(f.x, f.y); if (Math.abs(p.x - d.x) < 26 && p.y > d.y) { f.pop = true; } }
      const before = this.foam.length;
      for (const f of this.foam) if (f.pop) { const p = this.toScreen(f.x, f.y); this.parts.push({ k: 'pop', x: p.x, y: p.y, life: 0, max: 10 }); }
      this.foam = this.foam.filter((f) => !f.pop);
      if (this.foam.length < before && Math.random() < 0.5) a.sfx('bubble');
    }
    if (this.mud && !this.bathDone && this.mudLeft <= 0 && this.foam.length === 0 && s) {
      this.bathDone = true;
      a.sfx('chime'); this.wig = 1.2; this.kick(0.25);
      const p = this.toScreen(s.w / 2, s.h / 2);
      this.fx.sparkle(p.x, p.y, 14, this.N * 0.8); this.fx.stars(p.x, p.y - this.N * 0.3, 8, 2.2);
      for (let i = 0; i < 20; i++) this.parts.push({ k: 'drop', x: p.x, y: p.y, vx: (Math.random() - 0.5) * 7, vy: -2 - Math.random() * 3, g: 0.2, life: 0, max: 50, floor: this.footY });
      setTimeout(() => this.happy(4), 400);
      this.action('bath');
    }
    // sleep
    this.dark += ((this.lightsOff ? 1 : 0) - this.dark) * Math.min(1, 0.06 * dt);
    if (this.sleepPh) {
      this.sleepT += dt;
      if (this.sleepPh === 'yawn' && this.sleepT > 70) { this.sleepPh = 'asleep'; this.sleepT = 0; this.lull = 0; this.lullT = 0; this.lullStop = LULLABY.length * 2; }
      if (this.sleepPh === 'asleep') {
        this.asleepFor += dt; this.face = 'closed'; this.faceT = 5;
        if (((this.t / 56) | 0) !== this.lastZ && s) { this.lastZ = (this.t / 56) | 0; const p = this.toScreen(s.w * 0.7, s.h * 0.05); this.parts.push({ k: 'zz', x: p.x, y: p.y, vx: 0.35, vy: -0.5, g: 0, life: 0, max: 90 }); }
      }
      if (this.sleepPh === 'wake' && this.sleepT > 40) this.sleepPh = null;
    }
    // music box / lullaby
    if (this.lull >= 0) {
      this.lullT -= dt; this.sway = Math.min(1, this.sway + dt / 30);
      if (this.lullT <= 0) {
        const n = LULLABY[this.lull % LULLABY.length];
        if (n >= 0) {
          a.sfx('chime', { note: n + 2 });
          const it = this.itemR.find((r) => r.kind === 'musicbox');
          const o = it && this.mode === 'sleep' ? { x: it.x + it.w / 2, y: it.y + 6 } : (s ? this.toScreen(s.w * 0.2, 0) : { x: this.footX, y: this.footY - 60 });
          this.parts.push({ k: 'note', x: o.x + (Math.random() - 0.5) * 10, y: o.y, vx: (Math.random() - 0.5) * 0.8 - (this.portrait ? 0 : 0.5), vy: -0.7, g: 0, life: 0, max: 80, ph: Math.random() * 6 });
        }
        this.lull++; this.lullT = 24;
        if (this.lull >= this.lullStop) this.lull = -1;
      }
    } else this.sway = Math.max(0, this.sway - dt / 40);
    // photo: spin -> flash -> polaroid
    if (this.spin >= 0) {
      this.spin += dt;
      if (this.spin >= 50) { this.spin = -1; this.flash = 1; a.sfx('snap'); this.photo = { t: 0, img: this.snapshot() }; this.happy(3); this.action('dress'); }
    }
    this.flash = Math.max(0, this.flash - dt / 18);
    if (this.photo) { this.photo.t += dt; if (this.photo.t > 110) { this.lastPhoto = { img: this.photo.img, wig: 0 }; this.photo = null; } }
    if (this.lastPhoto) this.lastPhoto.wig = Math.max(0, this.lastPhoto.wig - dt / 20);
    // gentle wishes
    if (this.need) this.need.vis = Math.min(1, this.need.vis + dt / 20);
    else if (!this.swap && !this.lightsOff) {
      this.needClock += dt;
      if (this.needClock > NEED_EVERY) {
        this.needClock = 0;
        const order = ['feed', 'bath', 'sleep'];
        for (let k = 0; k < 3; k++) {
          const kind = order[(this.needIdx + k) % 3];
          if (kind === this.mode) continue;
          if (kind === 'feed' && this.st().tummy >= TUMMY_MAX) continue;
          this.need = { kind, vis: 0 }; this.needIdx = (this.needIdx + k + 1) % 3; a.sfx('question'); this.kick(0.15); break;
        }
      }
    }
    // reward stars flying to the locked chip
    for (const st of this.stars) {
      const t0 = st.t; st.t += dt;
      if (t0 < 40 && st.t >= 40) {
        a.sfx('twinkle'); this.fx.sparkle(st.x1, st.y1, 4, 8); this.chipWig = 0.6;
        if (st.unlock) { a.sfx('levelup'); this.fx.confetti(a.W, 80); this.fx.stars(st.x1, st.y1, 12, 2.6); this.newChip = { id: st.unlock, t: 0 }; prepare(st.unlock, [this.N, this.chipN]); const nx = this.nextLocked(); if (nx) prepare(nx, [this.chipN]); }
      }
    }
    this.stars = this.stars.filter((s2) => s2.t < 40);
    if (this.newChip) { this.newChip.t += dt; if (this.newChip.t > 240) this.newChip = null; }
    // particles
    for (const p of this.parts) {
      p.life += dt;
      if (p.k === 'back') continue;
      p.vy += (p.g || 0) * dt; p.x += (p.vx || 0) * dt; p.y += (p.vy || 0) * dt;
      if (p.k === 'note' || p.k === 'zz') p.x += Math.sin(p.life / 10 + (p.ph || 0)) * 0.3 * dt;
      if (p.floor && p.y >= p.floor) { p.life = p.max; this.parts.push({ k: 'pop', x: p.x, y: p.floor, life: 0, max: 8, c: '#a5d8ff' }); }
    }
    this.parts = this.parts.filter((p) => p.life < p.max);
    if (this.parts.length > 220) this.parts.splice(0, this.parts.length - 220);
    for (const f of this.foam) f.ph += dt * 0.05;
    this.fx.update(dt);
  }

  // ---------------------------------------------------------------- render helpers
  snapshot() {
    const s = this.spr(); if (!s) return null;
    const P = this.pads(), cw = s.w + P.px * 2, ch = s.h + P.pt + 6;
    const pw = cw + 10, ph = ch + 24;
    const c = mk(pw, ph), g = c.getContext('2d');
    g.fillStyle = INK; g.fillRect(0, 0, pw, ph);
    g.fillStyle = '#ffffff'; g.fillRect(1, 1, pw - 2, ph - 2);
    g.fillStyle = '#ffe9d6'; g.fillRect(5, 5, cw, ch);
    g.fillStyle = '#ffdfc6'; for (let x = 5; x < 5 + cw; x += 12) g.fillRect(x, 5, 6, ch);
    g.fillStyle = '#f0c896'; g.fillRect(5, 5 + ch - 10, cw, 10);
    this.compose(g, 5 - 0, 5 + ch - 6 - (s.h + P.pt) , true);
    g.fillStyle = INK; g.strokeStyle = INK; g.fillRect(5, 5, cw, 1); g.fillRect(5, 5 + ch, cw, 1); g.fillRect(4, 5, 1, ch + 1); g.fillRect(5 + cw, 5, 1, ch + 1);
    drawMap(g, 'heart', pw - 12, ph - 10, 7); drawMap(g, 'heart', 12, ph - 10, 7);
    return c;
  }
  /** Draw the friend (sprite + mud + foam + face + outfit) into g at (ox, oy) in sprite px (unscaled). */
  compose(g, ox, oy, still) {
    const s = this.spr(); if (!s) return;
    const P = this.pads(), F = this.F, sx0 = ox + P.px, sy0 = oy + P.pt;
    const o = this.outfit();
    g.drawImage(s.img, sx0, sy0);
    if (this.mud && this.mudLeft > 0) g.drawImage(this.mud, sx0, sy0);
    // face overlays (eyes)
    let eyes = still ? 'happy' : this.face || (this.blink > 0 ? 'closed' : null);
    if (F.sleepy && !eyes) eyes = null;
    const er = Math.max(2, F.er * (s.w - 2));
    const so = eyes ? this.solid() : null;
    if (eyes) this.eyes(s).forEach(([ex, ey], ei) => {
      const x = R(sx0 + ex), y = R(sy0 + ey), r = R(er * 1.35) + 1;
      disc(g, x, y, r, (so && so.skins && so.skins[ei]) || F.skin);
      g.fillStyle = INK;
      const w = Math.max(2, R(er * 1.1));
      if (eyes === 'closed') { for (let i = -w; i <= w; i++) g.fillRect(x + i, y + R(Math.sqrt(Math.max(0, 1 - (i * i) / (w * w))) * w * 0.45), 1, 1); }
      else if (eyes === 'happy') { for (let i = -w; i <= w; i++) g.fillRect(x + i, y - R(Math.sqrt(Math.max(0, 1 - (i * i) / (w * w))) * w * 0.55), 1, 1); }
      else if (eyes === 'sour') { const left = ex < s.w * F.mouth[0]; for (let i = 0; i <= w; i++) { const dx = left ? i - w : w - i; g.fillRect(x + R(dx * 0.6) + (left ? R(w * 0.3) : -R(w * 0.3)), y - (w - i) * 0.5 | 0, 1, 1); g.fillRect(x + R(dx * 0.6) + (left ? R(w * 0.3) : -R(w * 0.3)), y + (w - i) * 0.5 | 0, 1, 1); } }
      if (eyes !== 'closed') { g.fillStyle = '#ff8fab'; g.fillRect(x - w, y + R(er) + 1, 2, 1); g.fillRect(x + w - 1, y + R(er) + 1, 2, 1); }
    });
    // mouth overlays
    const mo = still ? null : this.mouth;
    if (mo) {
      const [mx0, my0] = this.mouthPt(s), mx = R(sx0 + mx0), my = R(sy0 + my0);
      const mr = Math.max(2, R(er * 1.1));
      if (mo === 'yawn') { ellipse(g, mx, my + 1, mr + 1, R(mr * 1.5) + 1, INK); ellipse(g, mx, my + 1, mr, R(mr * 1.5), '#a61e4d'); ellipse(g, mx, my + R(mr * 0.9), R(mr * 0.6), R(mr * 0.4), '#ff8fab'); }
      else if (mo === 'munch' && ((this.t / 9) | 0) % 2 === 0) { ellipse(g, mx, my, R(mr * 0.9) + 1, R(mr * 0.6) + 1, INK); ellipse(g, mx, my, R(mr * 0.9), R(mr * 0.6), '#c92a2a'); }
      else if (mo === 'pucker') { disc(g, mx, my, Math.max(2, R(mr * 0.6)) + 1, INK); disc(g, mx, my, Math.max(1, R(mr * 0.6)) - 0, '#ff8fab'); g.fillStyle = '#74c0fc'; g.fillRect(mx + R(er * 3), my - R(er * 4), 2, 3); g.fillRect(mx + R(er * 3) - 1, my - R(er * 4) + 1, 1, 1); }
    }
    // foam
    for (const f of this.foam) { const x = R(sx0 + f.x), y = R(sy0 + f.y); disc(g, x, y, f.r + 1, '#74c0fc'); disc(g, x, y, f.r, '#ffffff'); g.fillStyle = '#d0ebff'; g.fillRect(x - 1, y + R(f.r * 0.4), 2, 1); }
    // outfit: neck, face, ear, head
    if (o.neck) { const r = this.slotRect('neck'); if (r) drawScarf(g, sx0 + r.cx, sy0 + r.cy, r.nw); }
    if (o.face) { const e = this.eyes(s).map(([x, y]) => [sx0 + x, sy0 + y]); drawGlasses(g, e, Math.max(3, Math.min(R(er * 1.7), R(s.w * 0.075))), o.face === 'shades'); }
    for (const sl of ['ear', 'head']) if (o[sl]) { const r = this.slotRect(sl); if (r) g.drawImage(mapCanvas(o[sl], r.k), sx0 + r.x, sy0 + r.y); }
  }
  drawFriend(ctx) {
    const s = this.spr(); if (!s) { this.drawLoading(ctx); return; }
    const P = this.pads(), cw = s.w + P.px * 2, chh = s.h + P.pt + P.pb;
    if (!this.comp || this.comp.width !== cw || this.comp.height !== chh) this.comp = mk(cw, chh);
    const g = this.comp.getContext('2d'); g.imageSmoothingEnabled = false;
    g.clearRect(0, 0, cw, chh);
    this.compose(g, 0, 0);
    const T = this.xf();
    // shadow
    const shw = R(s.w * 0.75 * (1 - this.hop / 120)), dk = this.dark;
    ctx.fillStyle = dk > 0.5 ? 'rgba(20,10,40,0.25)' : 'rgba(122,78,62,0.18)';
    ellipse(ctx, this.footX, this.footY + 1, shw, Math.max(3, R(this.N * 0.07)), ctx.fillStyle);
    ctx.save();
    ctx.translate(R(T.fx), R(T.fy));
    ctx.transform(1, 0, T.k, 1, 0, 0);
    ctx.scale(T.sx, T.sy);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(this.comp, -(P.px + s.w / 2), -(P.pt + s.h));
    ctx.restore();
  }
  drawLoading(ctx) {
    const t = this.t;
    for (let i = 0; i < 3; i++) disc(ctx, this.footX - 14 + i * 14, this.footY - 40 - R(Math.max(0, Math.sin(t / 8 - i)) * 6), 4, [PAL.pink, PAL.yellow, PAL.blue][i]);
  }
  drawItemIcon(ctx, kind, cx, cy, size, t) {
    if (kind === 'glasses' || kind === 'shades') { const r = R(size * 0.17); drawGlasses(ctx, [[cx - r - 2, cy], [cx + r + 2, cy]], r, kind === 'shades'); return; }
    if (kind === 'scarf') { drawScarf(ctx, cx, cy - R(size * 0.15), R(size * 0.8)); return; }
    if (kind === 'lamp') { drawLamp(ctx, cx, R(cy + size * 0.45), R(size * 0.9), !this.lightsOff, t); return; }
    drawMap(ctx, kind, cx, cy, size);
  }

  // ---------------------------------------------------------------- draw
  draw(ctx) {
    const a = this.app, W = a.W, H = a.H, t = this.t, st = this.stage;
    // room (day + night crossfade)
    ctx.drawImage(roomBg(W, H, this.floorY, false), 0, 0);
    if (this.dark > 0.02) { ctx.globalAlpha = this.dark; ctx.drawImage(roomBg(W, H, this.floorY, true), 0, 0); ctx.globalAlpha = 1; }
    const ww = clamp(R(st.w * 0.22), 36, 80), wh = R(ww * 0.8);
    const wy = Math.max(st.y + 10, this.floorY - R(st.h * 0.75));
    if (this.floorY - wy > wh + 30) drawWindow(ctx, st.x + 14 + R(ww * 0.1), wy, ww, wh, this.dark > 0.5, t);
    // rug
    ellipse(ctx, this.footX, this.footY + 2, R(this.N * 1.05) + 2, R(this.N * 0.2) + 2, INK);
    ellipse(ctx, this.footX, this.footY + 2, R(this.N * 1.05), R(this.N * 0.2), mix('#ff8fab', '#5a4f8a', this.dark * 0.5));
    ellipse(ctx, this.footX, this.footY + 2, R(this.N * 0.9), R(this.N * 0.15), mix('#ffc9de', '#5a4f8a', this.dark * 0.5));
    // lamp prop
    if (this.mode === 'sleep' || this.dark > 0.05) { const L = this.lampR(); drawLamp(ctx, L.cx, L.foot, L.h, !this.lightsOff, t); }
    this.drawFriend(ctx);
    // tummy meter (feed)
    if (this.mode === 'feed') this.drawTummy(ctx);
    // flying things
    const s = this.spr();
    for (const f of this.flying) {
      const k = Math.min(1, f.t / f.dur);
      let tx = this.footX, ty = this.footY - this.N;
      if (s) {
        if (f.food) { const m = this.mouthPt(s), p = this.toScreen(m[0], m[1]); tx = p.x; ty = p.y; }
        else if (f.acc) { const r = this.slotRect(f.acc.slot, f.kind) || { x: s.w / 2, y: 0, w: 0, h: 0 }; const p = this.toScreen(r.x + r.w / 2, r.y + r.h / 2); tx = p.x; ty = p.y; }
        else { const p = this.toScreen(s.w / 2, s.h * 0.5); tx = p.x; ty = p.y; }
      }
      const x = f.x0 + (tx - f.x0) * k, y = f.y0 + (ty - f.y0) * k - Math.sin(k * Math.PI) * 40;
      this.drawItemIcon(ctx, f.kind, R(x), R(y), R(this.cell * (0.62 - 0.2 * k)), t);
    }
    // particles under UI
    for (const p of this.parts) this.drawPart(ctx, p);
    if (this.dark > 0.02) { // night tint over the stage (friend stays readable)
      ctx.globalAlpha = this.dark * 0.28; ctx.fillStyle = '#1b1040'; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1;
      for (const p of this.parts) if (p.k === 'zz' || p.k === 'note') this.drawPart(ctx, p);
    }
    // thought bubble
    if (this.need) { const b = this.bubblePos(), v = this.need.vis; const r = R(b.r * (v < 1 ? Math.sin(v * Math.PI * 0.5) * 1.1 : 1)); if (r > 3) drawThought(ctx, b.x, b.y + R(Math.sin(t / 20) * 2), r, this.need.kind, t); }
    // photo
    this.drawPhotos(ctx);
    // UI: roster, mode buttons, tray
    this.drawRoster(ctx);
    this.drawModes(ctx);
    this.drawTray(ctx);
    // dragged item on top
    const d = this.drag;
    if (d && d.moved && !d.onBody) {
      const big = R(this.cell * (d.it.tool ? 0.9 : 0.7));
      this.drawItemIcon(ctx, d.it.kind, R(d.x), R(d.y - (d.it.tool ? 0 : 10)), big, t);
    } else if (d && d.onBody) this.drawItemIcon(ctx, d.it.kind, R(d.x), R(d.y), R(this.cell * 0.8), t);
    // reward stars
    for (const s2 of this.stars) { const k = s2.t / 40, e = k * k * (3 - 2 * k); drawStar(ctx, R(s2.x0 + (s2.x1 - s2.x0) * e), R(s2.y0 + (s2.y1 - s2.y0) * e - Math.sin(k * Math.PI) * 50), 1); }
    this.fx.draw(ctx);
    if (this.flash > 0) { ctx.globalAlpha = this.flash; ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; }
  }
  drawPart(ctx, p) {
    const x = R(p.x), y = R(p.y), k = p.life / p.max;
    switch (p.k) {
      case 'crumb': case 'mud': ctx.fillStyle = INK; ctx.fillRect(x - 1, y - 1, 4, 4); ctx.fillStyle = p.c; ctx.fillRect(x, y, 2, 2); break;
      case 'drop': ctx.fillStyle = '#1c7ed6'; ctx.fillRect(x, y - 1, 2, 4); ctx.fillStyle = '#a5d8ff'; ctx.fillRect(x, y, 1, 2); break;
      case 'pop': { const r = 2 + R(k * 5); ctx.fillStyle = p.c || '#ffffff'; ctx.fillRect(x - r, y, 2, 1); ctx.fillRect(x + r - 1, y, 2, 1); ctx.fillRect(x, y - r, 1, 2); ctx.fillRect(x, y + r - 1, 1, 2); break; }
      case 'zz': { const sc = k < 0.5 ? 2 : 1; ctx.globalAlpha = k > 0.7 ? (1 - k) / 0.3 : 1; ctx.drawImage(mapCanvas('zz', sc), x, y); ctx.globalAlpha = 1; break; }
      case 'note': { ctx.globalAlpha = k > 0.7 ? (1 - k) / 0.3 : 1; ctx.drawImage(mapCanvas('note', 2), x - 7, y - 8); ctx.globalAlpha = 1; break; }
      case 'acc': { const c = mapSize(p.kind); void c; this.drawItemIcon(ctx, p.kind, x, y, R(this.cell * 0.55), this.t); break; }
      case 'back': { const e = Math.min(1, k); this.drawItemIcon(ctx, p.kind, R(p.x + (p.tx - p.x) * e), R(p.y + (p.ty - p.y) * e), R(this.cell * 0.6), this.t); break; }
    }
  }
  drawTummy(ctx) {
    const s = this.spr(); if (!s) return;
    const st = this.st(), n = TUMMY_MAX;
    const hs = 11, g = 3, w = n * hs + (n - 1) * g + 10, h = hs + 8;
    const x = R(this.footX - w / 2), y = Math.min(this.app.H - h - 2, this.footY + R(this.N * 0.2) + 6);
    drawPanel(ctx, x, y, w, h, { color: '#fff9ee', r: 6, shadow: false });
    for (let i = 0; i < n; i++) {
      const on = i < st.tummy, cx = x + 5 + i * (hs + g) + (hs >> 1), cy = y + (h >> 1);
      const pop = on && i === st.tummy - 1 && st.tummyT < 20 ? R(Math.sin((st.tummyT / 20) * Math.PI) * 2) : 0;
      const c = mapCanvas('heart', 2, on ? null : '#e9d8c8');
      ctx.drawImage(c, cx - (c.width >> 1), cy - (c.height >> 1) - pop);
    }
  }
  drawPhotos(ctx) {
    const st = this.stage;
    if (this.photo && this.photo.img) {
      const p = this.photo, img = p.img;
      const big = Math.max(1, Math.floor(Math.min(st.w * 0.8 / img.width, st.h * 0.8 / img.height)));
      const corner = this.photoCorner(img);
      let k, x, y;
      if (p.t < 70) { k = big; x = R(st.x + st.w / 2 - (img.width * k) / 2); y = R(st.y + st.h / 2 - (img.height * k) / 2 + (p.t < 12 ? (12 - p.t) * 3 : 0)); }
      else { const e = Math.min(1, (p.t - 70) / 40); const q = e * e * (3 - 2 * e); const w0 = img.width * big, w1 = corner.w; const ww = w0 + (w1 - w0) * q; const hh = (ww / img.width) * img.height; x = R(st.x + st.w / 2 - w0 / 2 + (corner.x - (st.x + st.w / 2 - w0 / 2)) * q); y = R(st.y + st.h / 2 - (img.height * big) / 2 + (corner.y - (st.y + st.h / 2 - (img.height * big) / 2)) * q); ctx.drawImage(img, x, y, R(ww), R(hh)); return; }
      roundRect(ctx, x + 3, y + 4, img.width * k, img.height * k, 2, 'rgba(74,44,42,0.25)');
      ctx.drawImage(img, x, y, img.width * k, img.height * k);
    }
    if (this.lastPhoto && this.lastPhoto.img) {
      const img = this.lastPhoto.img, r = this.photoCorner(img); this.lastPhoto.r = r;
      const wg = this.lastPhoto.wig > 0 ? R(Math.sin(this.lastPhoto.wig * 12) * 2) : 0;
      roundRect(ctx, r.x + 2, r.y + 3, r.w, r.h, 2, 'rgba(74,44,42,0.22)');
      ctx.drawImage(img, r.x + wg, r.y - (wg ? 2 : 0), r.w, r.h);
    }
  }
  photoCorner(img) { const st = this.stage, w = clamp(R(st.w * 0.2), 34, 70), h = R((w / img.width) * img.height); return { x: st.x + 6, y: R(this.footY - h + 4), w, h }; }
  drawRoster(ctx) {
    const L = this.rosterLayout(), t = this.t;
    if (L.arrows) for (const [k, r] of Object.entries(L.arrows)) {
      if (!r.on) continue;
      const cx = r.x + (r.w >> 1), cy = r.y + (r.h >> 1), d = k === 'l' ? -1 : 1, bob = R(Math.sin(t / 12) * 1.5) * d;
      for (let i = 0; i < 7; i++) { const hh = 7 - i; ctx.fillStyle = INK; ctx.fillRect(cx + bob + d * (i - 3) - 1, cy - hh - 1, 3, hh * 2 + 3); }
      for (let i = 0; i < 6; i++) { const hh = 6 - i; ctx.fillStyle = '#ffd43b'; ctx.fillRect(cx + bob + d * (i - 3), cy - hh, 1, hh * 2 + 1); }
    }
    for (const c of L.chips) {
      const sel = c.id === this.cur, isNew = this.newChip && this.newChip.id === c.id;
      const wg = c.locked && this.chipWig > 0 ? R(Math.sin(this.chipWig * 20) * 2) : 0;
      const bob = sel ? R(Math.sin(t / 14) * 1) : isNew ? -R(Math.abs(Math.sin(this.newChip.t / 8)) * 4) : 0;
      const x = c.x + wg, y = c.y + bob;
      if (sel || isNew) roundRect(ctx, x - 3, y - 3, c.w + 6, c.h + 6, 9, isNew ? '#fff3bf' : '#ffd43b');
      drawPanel(ctx, x, y, c.w, c.h, { color: c.locked ? '#efe3d3' : sel ? '#fff9db' : '#ffffff', r: 7, shadow: !sel });
      const sp = pixelSprite(c.id, this.chipN);
      if (sp) ctx.drawImage(c.locked ? sp.sil : sp.img, R(x + (c.w - sp.w) / 2), R(y + (c.h - sp.h) / 2 - 1));
      if (c.locked) {
        // progress dots toward this friend
        const got = this.acts % PER_UNLOCK, n = PER_UNLOCK, dw = 4;
        const dx0 = R(x + c.w / 2 - (n * dw + (n - 1)) / 2);
        for (let i = 0; i < n; i++) { ctx.fillStyle = INK; ctx.fillRect(dx0 + i * (dw + 1) - 1, y + c.h - 7, dw + 2, 5); ctx.fillStyle = i < got ? '#ffd43b' : '#ffffff'; ctx.fillRect(dx0 + i * (dw + 1), y + c.h - 6, dw, 3); }
      }
      if (isNew && ((t / 6) | 0) % 2) { drawStar(ctx, x + c.w, y, 0.6); drawStar(ctx, x, y + c.h, 0.6, '#ffc9de'); }
    }
  }
  drawModes(ctx) {
    const t = this.t;
    MODES.forEach((m, i) => {
      const r = this.modeR[i], on = m === this.mode;
      const col = MODE_COL[m];
      const press = this.press.mode === i ? 1 : on ? 0.55 : 0;
      const pop = this.modeAnim[i] > 0 ? R(Math.sin(this.modeAnim[i] * Math.PI) * 3) : 0;
      const wish = this.need && this.need.kind === m && !on ? R(Math.abs(Math.sin(t / 10)) * 3) : 0;
      const inner = drawTile(ctx, r.x - pop, r.y - pop - wish, r.w + pop * 2, r.h + pop, { color: on ? col : tint(col, 0.35), press, hl: on });
      drawModeIcon(ctx, m, R(inner.x + inner.w / 2), R(inner.y + inner.h / 2), R(Math.min(inner.w, inner.h) * 0.92), t);
    });
  }
  drawTray(ctx) {
    const t = this.t, k = this.itemPop, e = k < 1 ? Math.sin(k * Math.PI * 0.5) * (1 + 0.15 * Math.sin(k * Math.PI)) : 1;
    const o = this.mode === 'dress' ? this.outfit() : null;
    this.itemR.forEach((it, i) => {
      if (k < 1 && k * 1.6 < i * 0.12) return;
      const press = this.press.item === i ? 1 : 0;
      const sel = it.tool && this.tool === it.kind;
      const worn = o && it.acc && o[it.acc.slot] === it.kind;
      const dragging = this.drag && this.drag.i === i && this.drag.moved && !it.tool;
      const bob = sel && this.toolBounce > 0 ? R(Math.sin(this.toolBounce * Math.PI * 3) * 4) : 0;
      const sc = Math.max(0.3, e);
      const w = R(it.w * sc), h = R(it.h * sc), x = R(it.x + (it.w - w) / 2), y = R(it.y + (it.h - h) / 2) - bob;
      const inner = drawTile(ctx, x, y, w, h, { color: sel ? '#fff3bf' : worn ? '#d3f9d8' : '#ffffff', press, hl: sel });
      if (dragging) { ctx.globalAlpha = 0.3; }
      this.drawItemIcon(ctx, it.kind, R(inner.x + inner.w / 2), R(inner.y + inner.h / 2 + (it.kind === 'lamp' ? 2 : 0)), R(Math.min(inner.w, inner.h) * 0.92), t);
      ctx.globalAlpha = 1;
      if (worn) { const c = mapCanvas('heart', 1); ctx.drawImage(c, x + w - c.width - 4, y + 4); }
      if (it.kind === 'lamp' && this.lightsOff) drawMap(ctx, 'moon', x + w - 10, y + 10, 10);
    });
  }
}
void shade;
