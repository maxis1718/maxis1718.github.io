// 好朋友 — a gentle Tamagotchi-style pet for a (clever) 3-year-old. Pick an egg with a hint pattern, hatch it, look
// after it in real time (needs drift slowly while away, never below 25 — no sickness, no crying, no death), and grow it
// through 3 forms. The heart of the game is the pet's WISHES: a big picture thought-cloud (tap it -> the right
// activity opens) that gets cleverer with a progress Ladder: counts, two things, choose the right tool for a problem,
// colour+shape look-alikes, find the dropped toy, picture recipes, sequences, and finally memory (cloud hides).
// Real clock: morning curtains + breakfast, evening bath -> pyjamas -> blanket -> lights (晚安星星), night = asleep.
// Persistence: prog.care2 (care/state.js). Test: ?careNow=<ISO | +hours>, ?careLv=<1..6>, window.__care helpers.
import { PAL, drawTile, drawPanel, roundRect, shade, tint, mix, drawStar } from '../ui/kit.js';
import { FX } from '../ui/fx.js';
import { prepare, pixelSprite } from '../core/poke.js';
import { Ladder, LevelBadge, quality, saveProgress } from '../core/progress.js';
import { drawIconButton } from '../ui/kit.js';
import { drawText } from '../ui/text.js';
import { FRIENDS, LINES, LINE_KEYS } from './care/friends.js';
import {
  FOODS, ACCS, drawMap, mapCanvas, drawGlasses, drawScarf, drawModeIcon, drawLamp, roomBg, drawWindow, disc, ellipse,
} from './care/art.js';
import { eggCanvas, drawCloud, drawJar, drawBed, drawBlanket, drawRug, drawFrame, whiteSil, toyKind } from './care/room.js';
import {
  now, dayKey, partOfDay, loadState, saveState, tick, rollDay, markPlayed, checkUnlocks, nextUnlock, has, newEgg, formOf,
  eggReady, freeLines, canEvolve, evoProgress, EVO, MAX_PETS, DAILY_WISHES, clamp100, setClock, shiftClock,
} from './care/state.js';
import { genWish, genEggWish, trayFor, STEP_MODE, PROBLEM_ICON } from './care/wishes.js';
import { readGallery, thumb } from './care/gallery.js';

const R = Math.round;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const INK = PAL.ink;
const MODES = ['feed', 'bath', 'dress', 'sleep', 'play'];
const MODE_COL = { feed: '#ffd8a8', bath: '#d0ebff', dress: '#ffdeeb', sleep: '#e5dbff', play: '#d3f9d8' };
const LULLABY = [4, 2, 0, 2, 4, 4, 4, -1, 3, 3, 3, -1, 4, 6, 6, -1, 4, 2, 0, 2, 4, 4, 4, 4, 3, 3, 4, 3, 2, -1, -1, -1];
const TUMMY_MAX = 5;
const STAGE_K = [0.72, 0.86, 1];
const RITUAL = ['bath', 'nightcap', 'blanket', 'lamp'];
const FOOD_COL = Object.fromEntries(FOODS.map((f) => [f.kind, f.col]));
const QMARK = ['.www.', 'w...w', '....w', '...w.', '..w..', '.....', '..w..'];
function mk(w, h) { const c = document.createElement('canvas'); c.width = Math.max(1, w | 0); c.height = Math.max(1, h | 0); return c; }
let qCanvas = null;
function qmark() { if (qCanvas) return qCanvas; const k = 2, c = mk(7 * k, 9 * k), g = c.getContext('2d'); const on = (x, y) => y >= 0 && y < 7 && x >= 0 && x < 5 && QMARK[y][x] === 'w'; for (let y = -1; y <= 7; y++) for (let x = -1; x <= 5; x++) { const col = on(x, y) ? '#ff8fab' : on(x - 1, y) || on(x + 1, y) || on(x, y - 1) || on(x, y + 1) ? INK : null; if (col) { g.fillStyle = col; g.fillRect((x + 1) * k, (y + 1) * k, k, k); } } return (qCanvas = c); }

export class CareGame {
  constructor(app) {
    this.app = app; this.t = 0; this.fx = new FX(); this.parts = [];
    this.S = loadState(app);
    this.ladder = new Ladder(app, 'care', { max: 6, per: 5 });
    try { const lv = +new URLSearchParams(location.search).get('careLv'); if (lv >= 1 && lv <= 6) { this.ladder.level = lv; this.ladder.warm = false; } } catch (e) {}
    this.badge = new LevelBadge(app, this.ladder);
    this.mode = 'feed'; this.special = null;
    this.press = { mode: -1, item: -1 }; this.modeAnim = MODES.map(() => 0); this.itemPop = 0;
    this.ptr = null; this.drag = null; this.look = null; this.pet = null;
    this.flying = []; this.eatQ = []; this.eat = null; this.tummy = 0; this.tummyT = 0; this.fullT = 0;
    this.sq = 0; this.sqV = 0; this.wig = 0; this.hop = 0; this.hopV = 0; this.lean = 0; this.spin = -1; this.tilt = 0; this.shake = 0; this.bulge = 0; this.hug = 0;
    this.blink = 0; this.blinkNext = 120; this.face = null; this.faceT = 0; this.mouth = null; this.mouthT = 0; this.giggleT = 0; this.rub = 0;
    this.px = 0; this.walkTo = null; this.facing = 1;
    this.mud = null; this.mudLeft = 0; this.mud0 = 1; this.foam = []; this.foamed = 0; this.tool = 'sponge'; this.bathDone = false; this.mudCheck = 0;
    this.dark = 0; this.lightsOff = false; this.sleepPh = null; this.sleepT = 0; this.asleepFor = 0; this.lull = -1; this.lullT = 0; this.sway = 0; this.tucked = false;
    this.photo = null; this.flash = 0; this.lastPhoto = null;
    this.wish = null; this.wishClock = 0; this.bubWob = 0; this.tomorrow = 0; this.lastEggNeed = null;
    this.cond = { wet: 0, cold: 0, dark: 0 }; this.toolAnim = null; this.held = null;
    this.hearts = []; this.jarPop = 0; this.ev = null; this.queue = [];
    this.covers = null; this.ball = null; this.pot = null; this.floorAcc = null; this.gift = null; this.ritual = null; this.morning = null;
    this.idleT = 0; this.idleNext = 900 + Math.random() * 600; this.puddle = null;
    this.comp = null; this.sol = null; this.solId = ''; this.swap = null; this.choose = null; this.thumbs = []; this.zoom = null;
    this.clockT = 0; this.curtain = 0;
    try { window.__care = this; window.__careClock = { setClock, shiftClock, now, partOfDay }; } catch (e) {}
  }
  // ---------------------------------------------------------------- state helpers
  get P() { return this.S.active ? this.S.pets[this.S.active] : null; }
  get isPet() { const p = this.P; return !!(p && p.stage >= 0); }
  get isEgg() { const p = this.P; return !!(p && p.stage < 0); }
  get cur() { return formOf(this.P); }
  get F() { return FRIENDS[this.cur] || FRIENDS[25]; }
  get line() { const p = this.P; return p ? LINES[p.line] : LINES.pichu; }
  get Nf() { const p = this.P; return Math.max(24, R(this.N * STAGE_K[p && p.stage >= 0 ? Math.min(2, p.stage) : 0])) & ~1; }
  get footX() { return R(this.baseX + this.px); }
  get part() { return partOfDay(); }
  get night() { return this.part === 'night'; }
  save() { if (this.noSave || !this.S) return; this.S.last = now(); saveState(this.app, this.S); }
  /** frame-based timer (ms at 60 fps) — keeps sequences in step with the game clock (and headless tests) */
  later(fn, ms) { (this.timers || (this.timers = [])).push({ f: (ms || 0) / 16.67, fn }); }
  outfit() { const p = this.P; if (!p) return {}; p.outfit = p.outfit || {}; return p.outfit; }
  prepAll() {
    const sizes = [this.chipN];
    for (const k of this.S.order) { const p = this.S.pets[k]; const ln = LINES[p.line]; ln.forms.forEach((id, i) => prepare(id, i === Math.max(0, p.stage) || i === p.stage + 1 ? [R(this.N * STAGE_K[i]) & ~1, this.chipN, 30] : [this.chipN, 30])); }
    void sizes;
  }

  enter() {
    const a = this.app, S = this.S;
    a.bgm('memory');
    tick(S);
    const away = now() - (+S.last || now());
    const newDay = rollDay(S);
    // she cares for all her favourites at once: every line gets an egg (existing pets kept)
    const fresh = !S.order.length;
    for (const k of LINE_KEYS) if (!S.pets[k]) { S.pets[k] = newEgg(k, now()); S.order.push(k); }
    if (fresh) { S.active = S.order[0]; if (S.legacy && !S.legacyUsed) { const p = S.pets[S.active]; p.hearts = S.legacy.hearts; S.totalHearts += S.legacy.hearts; S.legacyUsed = 1; checkUnlocks(S); } this.save(); }
    this.prepAll();
    if (!S.active) S.active = S.order[0];
    this.applyTime(true);
    // missed you (away 6 h+)
    if (away >= 6 * 3.6e6 && this.isPet && !this.night && !this.morning) this.ev = { k: 'greet', t: 0 };
    if (newDay || !S.today.gift) this.gift = S.today.gift ? null : { t: 0, open: -1 };
    // returning pets: dirty if they got grubby while away
    for (const p of Object.values(S.pets)) if (p.stage >= 0 && p.s.cln < 45) p.dirty = true;
    this.checkEvolve();
    this.wishClock = 240;
    this.thumbs = []; this.loadThumbs();
    this.save();
  }
  exit() { this.ptr = null; this.drag = null; this.save(); }

  /** morning / evening / night set-up from the clock */
  applyTime(first) {
    const S = this.S, part = this.part;
    this.morning = null; this.ritual = null;
    if (!this.isPet) { this.lightsOff = false; this.sleepPh = null; this.curtain = 0; return; }
    if (part === 'night') { this.goSleep(true); this.mode = 'sleep'; }
    else if (part === 'morning' && !S.today.ritual.am) { this.morning = { ph: 'closed', t: 0 }; this.curtain = 1; this.goSleep(true); }
    else if (part === 'evening' && !S.today.ritual.pm) { this.ritual = { idx: 0, t: 0 }; this.lightsOff = false; this.sleepPh = null; if (first && !this.P.bathedEve) this.P.dirty = true; }
    else if (part === 'evening' && S.today.ritual.pm) { this.goSleep(true); this.mode = 'sleep'; }
    else { if (this.lightsOff) this.lamp(false, true); this.curtain = 0; }
    this.layoutItems();
  }
  goSleep(instant) {
    this.lightsOff = true; this.sleepPh = 'asleep'; this.asleepFor = 0; this.dark = instant ? 1 : this.dark;
    if (has(this.S, 'bed')) this.px = this.bedX() - this.baseX;
  }

  // ---------------------------------------------------------------- layout
  resize(W, H) {
    const a = this.app;
    const portrait = H > W * 1.15;
    this.portrait = portrait;
    const chip = clamp(R(Math.min(W, H) * 0.09), 30, 40);
    this.chip = chip; this.chipN = (chip - 8) & ~1;
    const top = a.safeTop + 2;
    this.rosterY = top;
    if (portrait) {
      const mb = clamp(R((W - 12 - 5 * 5) / 5), 44, 64);
      const my = H - mb - 6, gap = R((W - mb * 5) / 6);
      this.modeR = MODES.map((m, i) => ({ x: gap + i * (mb + gap), y: my, w: mb, h: mb }));
      this.cellMax = clamp(R((W - 30) / 4.3), 44, 62);
      const trayH = this.cellMax * 2 + 8;
      this.trayA = { x: 6, y: my - 8 - trayH, w: W - 12, h: trayH };
      this.stage = { x: 0, y: top, w: W, h: this.trayA.y - top - 2 };
    } else {
      const mb = clamp(R((H - top - 8) / 5.5), 44, 64);
      const gap = R(clamp((H - top - mb * 5) / 6, 3, 14));
      const y0 = R(top + (H - top - (mb * 5 + gap * 4)) / 2);
      this.modeR = MODES.map((m, i) => ({ x: 8, y: y0 + i * (mb + gap), w: mb, h: mb }));
      this.cellMax = clamp(R((H - top - 12) / 4.6), 44, 62);
      const trayW = this.cellMax * 2 + 10;
      this.trayA = { x: W - trayW - 8, y: top, w: trayW, h: H - top - 6 };
      const sx = 8 + mb + 6;
      this.stage = { x: sx, y: top, w: this.trayA.x - sx - 4, h: H - top - 4 };
    }
    const s = this.stage;
    const N = clamp(Math.floor(Math.min(s.w * (portrait ? 0.62 : 0.52), s.h * 0.5) / 2), 32, 120) & ~1;
    if (N !== this.N) { this.N = N; this.mud = null; this.foam = []; this.comp = null; this.sol = null; }
    this.baseX = R(s.x + s.w / 2); this.footY = R(s.y + s.h * 0.88);
    this.floorY = R(this.footY - Math.min(s.h * 0.15, N * 0.55));
    this.prepAll();
    this.layoutItems();
    if (this.choose) this.layoutChooser();
  }
  bedX() { const s = this.stage, w = this.bedW(); return R(s.x + w / 2 + 8); }
  bedW() { return R(clamp(this.N * (this.portrait ? 1.15 : 1.5), 70, 170)); }
  items() {
    if (this.special) return this.special;
    const S = this.S;
    if (this.night || (this.ritual && this.ritual.done)) return [{ kind: 'blanket' }, { kind: 'musicbox' }];
    if (this.isEgg) return [{ kind: 'blanket' }, { kind: 'sponge', tool2: 1 }, { kind: 'musicbox' }];
    if (this.mode === 'feed') return FOODS.map((f) => ({ kind: f.kind, food: f }));
    if (this.mode === 'bath') return [{ kind: 'mud' }, { kind: 'sponge', tool: 1 }, { kind: 'shower', tool: 1 }];
    if (this.mode === 'dress') return ACCS.filter((x) => this.wearable(x.kind)).map((x) => ({ kind: x.kind, acc: x })).concat([{ kind: 'camera' }]);
    if (this.mode === 'sleep') return [{ kind: 'blanket' }, { kind: 'musicbox' }];
    if (this.mode === 'play') return [{ kind: 'ball' }, { kind: 'cushion', peek: 1 }];
    void S;
    return [];
  }
  wearable(kind) {
    const S = this.S;
    if (kind === 'hat') return has(S, 'hats');
    if (kind === 'crown') return has(S, 'crown');
    if (kind === 'shades') return has(S, 'shades');
    return true;
  }
  layoutItems() {
    if (!this.trayA) return;
    const its = this.items(), A = this.trayA, g = 8;
    let cols, rows, c = this.cellMax;
    if (this.portrait) { cols = its.length <= 4 ? its.length : Math.ceil(its.length / 2); c = Math.min(c, Math.floor((A.w - (cols - 1) * g) / Math.max(1, cols))); }
    else { cols = its.length <= 4 ? 1 : 2; rows = Math.ceil(its.length / cols); c = Math.min(c, Math.floor((A.h - (rows - 1) * g) / Math.max(1, rows))); if (cols === 1 && its.length === 4) c = Math.min(c, Math.floor((A.h - 3 * g) / 4)); }
    rows = Math.ceil(its.length / Math.max(1, cols));
    this.cell = c;
    const gw = cols * c + (cols - 1) * g, gh = rows * c + (rows - 1) * g;
    const x0 = R(A.x + (A.w - gw) / 2), y0 = R(A.y + (A.h - gh) / 2);
    this.itemR = its.map((it, i) => {
      const row = Math.floor(i / cols), inRow = Math.min(cols, its.length - row * cols);
      const rx = R(x0 + (gw - (inRow * c + (inRow - 1) * g)) / 2);
      return { ...it, x: rx + (i % cols) * (c + g), y: y0 + row * (c + g), w: c, h: c };
    });
  }

  // ---------------------------------------------------------------- friend geometry (sprite px <-> screen)
  spr() { const id = this.cur; return id ? pixelSprite(id, this.Nf) : null; }
  fx2(fx, s) { return 1 + fx * (s.w - 2); }
  fy2(fy, s) { return 1 + fy * (s.h - 2); }
  pads() { const N = this.Nf; return { px: R(N * 0.34), pt: R(N * 0.55), pb: R(N * 0.25) }; }
  xf() {
    const asleep = this.sleepPh === 'asleep';
    const breathe = asleep ? Math.sin(this.t / 50) * 0.035 : Math.sin(this.t / 34) * 0.02;
    let sy = 1 + this.sq + breathe, sx = 1 - this.sq * 0.6 - breathe * 0.5;
    if (this.swap) { const k = this.swap.t < 14 ? 1 - this.swap.t / 14 : Math.min(1, (this.swap.t - 14) / 12); const o = this.swap.t >= 14 ? Math.sin(Math.min(1, (this.swap.t - 14) / 16) * Math.PI) * 0.15 : 0; sx *= k + o; sy *= k + o; }
    if (this.spin >= 0) sx *= Math.cos((this.spin / 50) * Math.PI * 2);
    if (this.bulge > 0) { sx *= 1 + 0.14 * this.bulge; sy *= 1 - 0.04 * this.bulge; }
    if (this.hug > 0) { sx *= 1 + 0.3 * this.hug; sy *= 1 + 0.3 * this.hug; }
    const k = -this.lean * 0.22 + Math.sin(this.t * 0.7) * this.wig * 0.35 + Math.sin(this.t / 30) * this.sway * 0.12 + this.tilt * 0.3;
    const shx = this.shake > 0 ? Math.sin(this.t * 1.3) * this.shake * 5 : 0;
    const walk = this.walkTo != null ? Math.abs(Math.sin(this.t / 5)) * 4 : 0;
    return { sx: sx * 2 * this.facing, sy: sy * 2, k, fx: this.footX + shx, fy: this.footY - this.hop - walk + (this.inBed() ? this.bedLift() : 0) };
  }
  inBed() { return this.sleepPh === 'asleep' && has(this.S, 'bed') && Math.abs(this.footX - this.bedX()) < 4; }
  bedLift() { return -R(this.bedW() * 0.34 * 0.55); }
  toScreen(px, py) {
    const s = this.spr(); if (!s) return { x: this.footX, y: this.footY - this.Nf };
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
    const key = this.cur + ':' + this.Nf;
    if (this.solId === key && this.sol) return this.sol;
    const g = s.sil.getContext('2d', { willReadFrequently: true });
    let d; try { d = g.getImageData(0, 0, s.w, s.h).data; } catch (e) { return null; }
    const m = new Uint8Array(s.w * s.h); for (let i = 0; i < m.length; i++) m[i] = d[i * 4 + 3] > 0 ? 1 : 0;
    const skins = [];
    try {
      const im = s.img.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, s.w, s.h).data;
      const er = Math.max(2, this.F.er * (s.w - 2));
      for (const [ex, ey] of this.eyes(s)) {
        const cnt = new Map();
        for (let rr = er * 1.5; rr <= er * 2.3; rr += 1) for (let a = 0; a < 6.283; a += 0.2) {
          const x = R(ex + Math.cos(a) * rr), y = R(ey + Math.sin(a) * rr); if (x < 0 || y < 0 || x >= s.w || y >= s.h) continue;
          const i = (y * s.w + x) * 4; if (im[i + 3] < 200) continue;
          const l = im[i] * 0.3 + im[i + 1] * 0.55 + im[i + 2] * 0.15; if (l < 40) continue;
          const k = ((im[i] >> 3) << 10) | ((im[i + 1] >> 3) << 5) | (im[i + 2] >> 3); cnt.set(k, (cnt.get(k) || 0) + 1);
        }
        let best = -1, bn = 0; for (const [k, n] of cnt) if (n > bn) { bn = n; best = k; }
        skins.push(best < 0 ? this.F.skin : 'rgb(' + (((best >> 10) & 31) * 8 + 4) + ',' + (((best >> 5) & 31) * 8 + 4) + ',' + ((best & 31) * 8 + 4) + ')');
      }
    } catch (e) {}
    this.sol = { m, w: s.w, h: s.h, skins }; this.solId = key;
    return this.sol;
  }
  onFriend(x, y, pad = 6) {
    if (this.isEgg) { const r = this.eggRect(); return this.hitR(r, x, y, pad); }
    const p = this.toSprite(x, y), so = this.solid();
    if (!p || !so) return false;
    if (p.x < -pad || p.y < -pad - this.Nf * 0.3 || p.x > so.w + pad || p.y > so.h + pad) return false;
    for (let dy = -pad; dy <= pad; dy += 3) for (let dx = -pad; dx <= pad; dx += 3) {
      const xx = R(p.x + dx), yy = R(p.y + dy);
      if (xx >= 0 && yy >= 0 && xx < so.w && yy < so.h && so.m[yy * so.w + xx]) return true;
    }
    const o = this.outfit(); if (o.head) { const r = this.slotRect('head'); if (r && p.x >= r.x - 4 && p.x <= r.x + r.w + 4 && p.y >= r.y - 4 && p.y <= r.y + r.h + 4) return true; }
    return false;
  }
  eyes(s = this.spr()) { const F = this.F; return s ? F.eyes.map(([x, y]) => [this.fx2(x, s), this.fy2(y, s)]) : []; }
  mouthPt(s = this.spr()) { return s ? [this.fx2(this.F.mouth[0], s), this.fy2(this.F.mouth[1], s)] : [0, 0]; }
  mouthScreen() { const s = this.spr(); if (!s) { const r = this.eggRect(); return { x: r.x + r.w / 2, y: r.y + r.h * 0.4 }; } const m = this.mouthPt(s); return this.toScreen(m[0], m[1]); }
  centerScreen() { const s = this.spr(); if (!s) { const r = this.eggRect(); return { x: r.x + r.w / 2, y: r.y + r.h / 2 }; } return this.toScreen(s.w / 2, s.h * 0.45); }
  headScreen() { const s = this.spr(); if (!s) { const r = this.eggRect(); return { x: r.x + r.w / 2, y: r.y }; } return this.toScreen(s.w / 2, s.h * 0.05); }
  slotRect(slot, kind) {
    const s = this.spr(), F = this.F; if (!s) return null;
    kind = kind || this.outfit()[slot]; if (!kind) return null;
    const hw = F.head[2] * (s.w - 2);
    if (slot === 'head' || slot === 'ear') {
      const acc = ACCS.find((a) => a.kind === kind); if (!acc) return null;
      const c1 = mapCanvas(kind, 1), mw = c1.mw, mh = c1.mh;
      const k = Math.max(1, R((acc.fit * hw) / mw)), w = mw * k, h = mh * k;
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
  eggRect() { const h = R(this.N * STAGE_K[0] * 1.6), w = R(h * 0.78); const rk = this.eggRock || 0; return { x: this.footX - (w >> 1) + R(rk * 3), y: this.footY - h - this.hop, w, h }; }

  // ---------------------------------------------------------------- modes
  enterMode(m, keepSpecial) {
    const was = this.mode;
    if (!keepSpecial) this.special = null;
    this.mode = m; this.itemPop = 0; this.drag = null;
    if (was === 'sleep' && m !== 'sleep' && this.lightsOff && !this.night && !(this.ritual && this.ritual.done)) this.lamp(false, true);
    if (this.covers && !(m === 'find' && !this.covers.peek) && !(m === 'play' && this.covers.peek)) { this.covers = null; this.hiding = null; if (!this.sleepPh) this.walkTo = 0; }
    if (m !== 'cook') this.pot = null;
    if (m === 'cook' && !this.pot) this.pot = { added: [], stir: 0, t: 0, dish: null };
    this.layoutItems();
  }
  /** open the activity for the current wish step */
  openStep() {
    const w = this.wish; if (!w) return;
    const st = w.steps[w.idx]; if (!st) return;
    w.open = true;
    const m = STEP_MODE[st.k];
    const tr = trayFor(st, { egg: w.egg });
    if (st.k === 'find') this.spawnCovers(false, st.toy);
    this.enterMode(m === 'tools' || m === 'toys' || m === 'cook' || m === 'find' ? m : m, false);
    if (tr) { this.special = tr; this.layoutItems(); }
    if (m === 'find') { this.special = []; this.layoutItems(); }
    const mi = MODES.indexOf(m); if (mi >= 0) this.modeAnim[mi] = 1;
  }
  lamp(off, quiet) {
    const a = this.app;
    if (off === this.lightsOff) return;
    this.lightsOff = off;
    if (off) {
      a.sfx('tap'); a.bgm(null);
      this.sleepPh = 'yawn'; this.sleepT = 0; this.asleepFor = 0;
      this.mouth = 'yawn'; this.mouthT = 70; this.face = 'closed'; this.faceT = 70; this.kick(-0.12);
      this.later(() => { if (this.lightsOff) a.sfx('yawn'); }, 120);
      if (has(this.S, 'bed') && this.isPet) this.walkTo = this.bedX() - this.baseX;
      if (this.ritualStep() === 'lamp') this.ritualNext();
      if (this.cond.dark > 0) this.cond.dark = 0;
    } else {
      if (!quiet) a.sfx('chime');
      a.bgm('memory');
      const slept = this.asleepFor;
      this.sleepPh = 'wake'; this.sleepT = 0; this.lull = -1; this.sway = 0; this.tucked = false;
      this.mouth = 'yawn'; this.mouthT = 30; this.face = 'happy'; this.faceT = 60; this.kick(0.22);
      this.walkTo = 0;
      const c = this.centerScreen(); this.fx.sparkle(c.x, c.y, 8, this.Nf * 0.6);
      if (slept > 100 && this.isPet) { this.P.s.fun = clamp100(this.P.s.fun + 10); }
    }
  }
  // ---------------------------------------------------------------- reactions
  kick(v) { this.sqV += v; }
  happy(n = 3, high) {
    const p = this.headScreen();
    this.fx.hearts(p.x, p.y + 6, n);
    this.face = 'happy'; this.faceT = 50;
    if (this.giggleT <= 0) { this.app.sfx('giggle', { high }); this.giggleT = 40; }
  }
  puzzled() {
    this.tilt = 1; this.face = null; this.app.sfx('nomatch'); this.bubWob = 1;
    const p = this.headScreen(); this.parts.push({ k: 'q', x: p.x + 10, y: p.y - 4, vx: 0.2, vy: -0.6, g: 0, life: 0, max: 60 });
  }
  wrong() { if (this.wish) { this.wish.wrong++; } this.puzzled(); }
  /** hearts fly from the pet to the jar, then count */
  giveHearts(n, from) {
    const p = from || this.headScreen(), j = this.jarRect();
    for (let i = 0; i < n; i++) this.hearts.push({ x0: p.x + (i - (n - 1) / 2) * 12, y0: p.y, x1: j.x + j.w / 2, y1: j.y + j.h * 0.6, t: -i * 10, done: false, pet: this.S.active });
  }
  heartArrived(h) {
    const S = this.S, p = S.pets[h.pet]; if (!p) return;
    p.hearts = (p.hearts || 0) + 1; S.totalHearts++;
    this.jarPop = 1; this.app.sfx('twinkle', { note: (S.totalHearts % 6) });
    this.fx.sparkle(h.x1, h.y1, 3, 8);
    for (const u of checkUnlocks(S)) this.queue.push({ k: 'unlock', u, t: 0 });
    this.save();
    if (!this.hearts.some((x) => !x.done && x !== h)) this.checkEvolve();
  }
  checkEvolve() {
    const p = this.P;
    if (!p || p.stage < 0 || this.ev || this.night) return;
    const to = canEvolve(p);
    if (to) { const id = LINES[p.line].forms[to]; prepare(id, [R(this.N * STAGE_K[to]) & ~1, this.chipN, 30]); this.queue.push({ k: 'evolve', to, t: 0 }); }
  }

  // ---------------------------------------------------------------- wishes
  canWish() {
    if (this.ev || this.choose || this.wish || this.swap || this.night || this.lightsOff || this.ritual || this.queue.length) return false;
    if (this.morning && this.morning.ph !== 'done') return false;
    const p = this.P; if (!p) return false;
    if (p.stage < 0) return !eggReady(this.S, p);
    return this.S.today.wishes < DAILY_WISHES;
  }
  spawnWish(force) {
    const p = this.P, a = this.app; if (!p) return;
    let w;
    if (p.stage < 0) { w = genEggWish(Math.random, this.lastEggNeed); this.lastEggNeed = w.steps[0].need; }
    else if (force && force.breakfast) {
      const f2 = ['strawberry', 'apple', 'banana', 'peach', 'oran'].filter((k) => k !== this.line.bad);
      const fruit = Math.random() < 0.5 ? this.line.fav : f2[(Math.random() * f2.length) | 0];
      w = { steps: [{ k: 'food', need: { milk: 1, [fruit === 'milk' ? 'apple' : fruit]: 1 }, got: {} }], idx: 0, mem: false, lv: 0, wrong: 0, t: 0, breakfast: true };
    } else {
      const lv = force && force.lv ? force.lv : this.ladder.play;
      const wear = ACCS.filter((x) => this.wearable(x.kind)).map((x) => x.kind);
      w = genWish(lv, { line: this.line, wear, pot: has(this.S, 'pot'), s: p.s });
      if (force && force.steps) { w.steps = force.steps; w.mem = !!force.mem; }
      if (force && force.mem != null) w.mem = force.mem;
    }
    w.vis = 0; w.memT = 0;
    this.wish = w;
    this.startStep();
    a.sfx('question'); this.kick(0.15); this.hopV = 3;
  }
  /** visual set-up for the current step (problem shown on the pet) */
  startStep() {
    const w = this.wish, st = w && w.steps[w.idx]; if (!st) return;
    if (st.k === 'tool') {
      if (st.need === 'dirty') { if (this.isPet) { this.P.dirty = true; this.mud = null; } else this.cond.eggDirty = 1; }
      if (st.need === 'wet') this.cond.wet = 1;
      if (st.need === 'cold') this.cond.cold = 1;
      if (st.need === 'dark') this.cond.dark = 1;
    }
    if (st.k === 'food') { this.tummy = 0; this.fullT = 0; }
    if (st.k === 'bath' && this.isPet) { this.P.dirty = true; this.bathDone = false; }
    w.t = 0;
  }
  curStep() { const w = this.wish; return w ? w.steps[w.idx] : null; }
  stepDone() {
    const w = this.wish, a = this.app; if (!w) return;
    w.idx++;
    a.sfx('match');
    const b = this.bubbleBox(); if (b) this.fx.stars(b.x + b.w / 2, b.y + b.h / 2, 6, 1.8);
    if (w.idx >= w.steps.length) { this.wishDone(); return; }
    this.startStep();
    if (w.open) this.later(() => { if (this.wish === w) this.openStep(); }, 500);
  }
  wishDone() {
    const w = this.wish, a = this.app, S = this.S, p = this.P; if (!w || !p) { this.wish = null; return; }
    this.wish = null; this.special = null; this.wishClock = 0;
    const secs = w.t / 60;
    const q = quality(secs <= 20 && w.wrong === 0, w.wrong >= 3 || secs > 60);
    a.sfx('cheer'); this.hopV = 5; this.kick(0.25);
    const c = this.centerScreen(); this.fx.stars(c.x, c.y - this.Nf * 0.4, 10, 2.4);
    if (w.egg) {
      p.ew = (p.ew || 0) + 1;
      this.giveHearts(1);
      if (eggReady(S, p)) this.later(() => { this.app.sfx('reveal'); this.eggRock = 1; }, 900);
    } else if (w.breakfast) {
      S.today.ritual.am = true; this.morning = null; this.giveHearts(2); markPlayed(p);
    } else {
      const res = this.ladder.finish(q); this.badge.result(res, 90);
      S.today.wishes++;
      markPlayed(p);
      let n = q === 'fast' ? 2 : 1;
      if (w.steps.some((st) => st.k === 'food' && st.need[this.line.fav])) n++;
      this.giveHearts(n);
      p.s.fun = clamp100(p.s.fun + 15);
      if (S.today.wishes >= DAILY_WISHES) this.tomorrow = 1;
    }
    this.layoutItems();
    if (['tools', 'toys', 'cook', 'find'].includes(this.mode)) this.later(() => { if (!this.wish && ['tools', 'toys', 'cook', 'find'].includes(this.mode)) this.enterMode(this.isEgg ? 'sleep' : 'play'); }, 1600);
    this.save();
  }
  /** is item kind the right answer for the current step? (for the after-2-wrongs glow) */
  isRight(it) {
    const st = this.curStep(); if (!st || !this.wish || this.wish.wrong < 2) return false;
    if (st.k === 'food') return it.food && (st.need[it.kind] || 0) > (st.got[it.kind] || 0);
    if (st.k === 'wear') return it.acc && it.kind === st.item;
    if (st.k === 'tool') return st.ok.includes(it.kind);
    if (st.k === 'toy') return it.toy && it.toy.shape === st.toy.shape && it.toy.col === st.toy.col;
    if (st.k === 'cook') return it.ingr && this.pot && it.kind === st.ingr[this.pot.added.length];
    if (st.k === 'ball') return it.kind === 'ball';
    return false;
  }
  // ---------------------------------------------------------------- evening ritual
  ritualStep() { const r = this.ritual; return r && !r.done ? RITUAL[r.idx] : null; }
  ritualNext() {
    const r = this.ritual; if (!r || r.done) return;
    r.idx++; this.app.sfx('match'); r.pop = 1;
    if (r.idx >= RITUAL.length) {
      r.done = true; this.S.today.ritual.pm = true;
      this.queue.push({ k: 'stars', t: 0 });
      this.save();
    }
  }

  // ---------------------------------------------------------------- feeding
  sendItem(it, x, y) {
    // throw an item from the tray / finger to its target (pet, pot)
    const a = this.app;
    this.flying.push({ kind: it.kind, it, x0: x, y0: y, t: 0, dur: it.ingr ? 20 : 24 });
    a.sfx('whoosh');
  }
  arrive(f) {
    const it = f.it;
    if (f.toPet) { this.held = { toy: it.toy, t: 0 }; this.happy(4); this.hopV = 4; const st = this.curStep(); if (st && st.k === 'find') this.later(() => { if (this.curStep() === st) this.stepDone(); }, 500); return; }
    if (it.food) this.acceptFood(it.kind, f);
    else if (it.acc) this.wear(it.acc);
    else if (it.kind === 'mud') this.splat();
    else if (it.ingr) this.addIngr(it.kind);
    else if (it.toy) this.giveToy(it.toy, f);
    else if (it.tool2 || this.mode === 'tools' || ['musicbox', 'sponge', 'towel', 'lamp'].includes(it.kind)) this.useTool(it.kind);
    else if (it.kind === 'blanket') this.tuck();
    else if (it.kind === 'dish') { this.eatQ.push({ kind: it.dish, dish: 1 }); }
  }
  bounceBack(kind, from) {
    const it = this.itemR.find((r) => r.kind === kind && (!r.toy || true));
    const p = from || this.mouthScreen();
    if (it) this.parts.push({ k: 'back', kind, toy: it.toy, x: p.x, y: p.y, tx: it.x + it.w / 2, ty: it.y + it.h / 2, life: 0, max: 22 });
  }
  acceptFood(kind, f) {
    const st = this.curStep();
    if (this.isEgg) { this.puzzled(); this.bounceBack(kind); return; }
    if (this.sleepPh === 'asleep') { this.bounceBack(kind); return; }
    if (st && st.k === 'food') {
      const need = st.need[kind] || 0, got = st.got[kind] || 0;
      if (!need) { this.wrong(); this.bounceBack(kind); return; }
      if (got >= need) { this.wrong(); this.full(); this.bounceBack(kind); return; }
      st.got[kind] = got + 1;
      this.eatQ.push({ kind, step: st });
      if (this.wish) this.wish.open = true;
      return;
    }
    if (this.fullT > 0 || this.tummy >= TUMMY_MAX) { this.full(); this.bounceBack(kind); return; }
    this.eatQ.push({ kind });
    void f;
  }
  full() { this.shake = 1; this.bulge = 1; this.face = 'closed'; this.faceT = 30; this.app.sfx('nomatch'); }
  startEat(e) { this.eat = { ...e, t: 0 }; this.mouth = 'munch'; this.mouthT = 64; }
  ate(e) {
    const a = this.app, p = this.P, ln = this.line;
    this.tummy = Math.min(TUMMY_MAX, this.tummy + 1); this.tummyT = 0;
    if (p) p.s.hun = clamp100(p.s.hun + 15);
    if (e.kind === ln.bad) { this.face = 'sour'; this.faceT = 70; this.mouth = 'pucker'; this.mouthT = 70; this.wig = 1; a.sfx('nomatch'); this.later(() => this.happy(1, true), 1100); }
    else if (e.kind === ln.fav) {
      this.happy(5); this.spin = 0; this.hopV = 5; a.sfx('giggle', { high: 1 });
      if (p && p.favDay !== dayKey() && !e.step) { p.favDay = dayKey(); this.giveHearts(1); }
    } else this.happy(3);
    if (e.step) {
      const st = e.step, all = Object.keys(st.need).every((k) => (st.got[k] || 0) >= st.need[k]);
      if (all && this.curStep() === st && !this.eatQ.some((q) => q.step === st)) { this.fullT = 600; this.later(() => { if (this.curStep() === st) this.stepDone(); }, 300); }
    } else if (e.dish) { if (this.curStep() && this.curStep().k === 'cook') this.stepDone(); }
    else if (this.tummy >= TUMMY_MAX) { this.fullT = 900; a.sfx('cheer'); this.hopV = 4; markPlayed(p); }
  }
  // ---------------------------------------------------------------- dress-up
  wear(acc) {
    const o = this.outfit(), a = this.app;
    if (!this.isPet) return;
    const st = this.curStep();
    if (st && st.k === 'wear' && acc.kind !== st.item) { this.wrong(); this.bounceBack(acc.kind, this.headScreen()); return; }
    const old = o[acc.slot];
    if (old === acc.kind) { this.kick(0.12); if (st && st.k === 'wear') this.stepDone(); return; }
    if (old) this.popOff(acc.slot, true);
    o[acc.slot] = acc.kind; this.save();
    a.sfx('snap'); this.kick(0.2);
    const r = this.slotRect(acc.slot); if (r) { const p = this.toScreen(r.x + r.w / 2, r.y + r.h / 2); this.fx.sparkle(p.x, p.y, 6, 14); this.fx.stars(p.x, p.y, 5, 1.6); }
    this.later(() => this.happy(2), 200);
    if (st && st.k === 'wear') this.later(() => { if (this.curStep() === st) this.stepDone(); }, 350);
    if (acc.kind === 'nightcap' && this.ritualStep() === 'nightcap') this.ritualNext();
    if (acc.kind === 'scarf' && this.cond.cold) { this.cond.cold = 0; }
  }
  popOff(slot, quiet, toFloor) {
    const o = this.outfit(), kind = o[slot]; if (!kind) return;
    const r = this.slotRect(slot);
    if (r) {
      const p = this.toScreen(r.x + r.w / 2, r.y + r.h / 2);
      if (toFloor) this.floorAcc = { kind, slot, x: p.x, y: p.y, vx: (this.footX < this.baseX ? 1 : -1) * 2.2, vy: -4, land: false };
      else this.parts.push({ k: 'acc', kind, x: p.x, y: p.y, vx: (Math.random() < 0.5 ? -1 : 1) * (1.5 + Math.random()), vy: -4, g: 0.25, life: 0, max: 70 });
    }
    delete o[slot]; this.save();
    if (!quiet) { this.app.sfx('pop'); this.kick(0.15); }
  }
  takePhoto() { if (this.spin >= 0 || this.photo) return; this.spin = 0; this.photoQ = true; this.app.sfx('whoosh'); }
  // ---------------------------------------------------------------- tools (problem -> right tool)
  useTool(kind) {
    const st = this.curStep(), a = this.app;
    if (st && st.k === 'tool') {
      if (!st.ok.includes(kind)) { this.wrong(); this.bounceBack(kind, this.centerScreen()); return; }
      this.toolAnim = { kind, t: 0, step: st };
      a.sfx(kind === 'musicbox' ? 'chime' : kind === 'lamp' ? 'chime' : 'brush');
      if (kind === 'musicbox') this.playBox();
      return;
    }
    // free use
    if (kind === 'sponge' && this.isEgg) { this.toolAnim = { kind, t: 0 }; return; }
    if (kind === 'musicbox') this.playBox();
    else this.toolAnim = { kind, t: 0 };
  }
  toolFinished(T) {
    const a = this.app;
    if (T.kind === 'sponge') { this.mud = null; this.mudLeft = 0; this.foam = []; this.cond.eggDirty = 0; if (this.isPet) { this.P.dirty = false; this.P.s.cln = 100; } }
    if (T.kind === 'towel') this.cond.wet = 0;
    if (T.kind === 'scarf') { this.cond.cold = 0; if (this.isPet) { this.outfit().neck = 'scarf'; } }
    if (T.kind === 'blanket') this.cond.cold = 0;
    if (T.kind === 'lamp') this.cond.dark = 0;
    a.sfx('twinkle'); this.happy(3); this.eggRock = 1;
    if (T.step && this.curStep() === T.step) this.stepDone();
  }
  tuck() {
    if (this.ritualStep() === 'blanket' || this.night || this.lightsOff || (this.ritual && this.ritual.done)) {
      if (!this.tucked) { this.tucked = true; this.app.sfx('snap'); const c = this.centerScreen(); this.fx.hearts(c.x, c.y, 3); this.fx.sparkle(c.x, c.y + 10, 6, 20); }
      if (this.ritualStep() === 'blanket') this.ritualNext();
      if (this.cond.cold) this.cond.cold = 0;
      return;
    }
    // daytime: blanket = a cosy cuddle (and fixes "cold")
    const st = this.curStep();
    if (st && st.k === 'tool') { this.useTool('blanket'); return; }
    this.toolAnim = { kind: 'blanket', t: 0 };
  }
  // ---------------------------------------------------------------- toys
  giveToy(toy, f) {
    const st = this.curStep();
    if (st && st.k === 'toy') {
      if (toy.shape !== st.toy.shape || toy.col !== st.toy.col) { this.wrong(); this.parts.push({ k: 'back', kind: 'toy', toy, x: f.x || this.footX, y: this.centerScreen().y, tx: this.trayA.x + this.trayA.w / 2, ty: this.trayA.y + this.trayA.h / 2, life: 0, max: 22 }); return; }
      this.held = { toy, t: 0 }; this.happy(4); this.spin = 0;
      this.later(() => { if (this.curStep() === st) this.stepDone(); }, 600);
      return;
    }
    this.held = { toy, t: 0 }; this.happy(3);
  }
  // ---------------------------------------------------------------- covers (find the toy / peekaboo)
  spawnCovers(peek, toy) {
    const s = this.stage, kinds = ['cushion', 'box', 'plant', 'cushion'];
    const n = peek ? 3 : (this.wish && this.wish.lv >= 6 ? 4 : 3);
    const xs = []; for (let i = 0; i < n; i++) xs.push(s.x + s.w * (0.3 + (0.62 * (i + 0.5)) / n));
    const hide = (Math.random() * n) | 0;
    const ch = R(Math.min(clamp(this.N * (peek ? 0.95 : 0.7), 34, 110), (s.w * 0.62 / n) * 0.85 / 1.15));
    this.covers = { peek, toy, t: 0, list: xs.map((x, i) => ({ x: R(x), kind: kinds[i % kinds.length], h: ch, lift: 0, liftV: 0, has: i === hide, open: false, glow: 0 })), found: false };
    this.walkTo = -(s.w * 0.32);
    if (peek) { this.hiding = { at: hide, ph: 'go', t: 0 }; }
  }
  coverRect(c) { const w = R(c.h * 1.15); return { x: c.x - (w >> 1), y: this.footY - c.h - R(c.lift), w, h: c.h }; }
  liftCover(c) {
    const C = this.covers, a = this.app; if (!C || C.found || c.openT > 0) return;
    c.openT = 60; a.sfx('pop');
    if (c.has) {
      C.found = true;
      if (C.peek) { this.hiding = null; this.walkTo = c.x - this.baseX; this.px = c.x - this.baseX; this.hopV = 6; this.happy(5, true); a.sfx('giggle', { high: 1 }); if (this.P) this.P.s.fun = clamp100(this.P.s.fun + 20); markPlayed(this.P); this.later(() => { this.covers = null; this.walkTo = 0; }, 1500); const st = this.curStep(); if (st && st.k === 'ball') { /* no */ } }
      else {
        const r = this.coverRect(c);
        this.flying.push({ kind: 'toy', it: { kind: 'toy', toy: C.toy }, x0: r.x + r.w / 2, y0: this.footY - 10, t: 0, dur: 30, toPet: 1 });
        this.later(() => { this.covers = null; this.walkTo = 0; }, 1400);
      }
    } else { if (!C.peek) this.wrong(); else a.sfx('nomatch'); }
  }
  // ---------------------------------------------------------------- cooking
  addIngr(kind) {
    const st = this.curStep(), P = this.pot, a = this.app; if (!P) return;
    const pr = this.potRect();
    if (P.dish || P.added.length >= 3) return;
    if (st && st.k === 'cook') {
      if (kind !== st.ingr[P.added.length]) { this.wrong(); this.bounceBack(kind, { x: pr.x + pr.w / 2, y: pr.y }); return; }
    }
    P.added.push(kind); a.sfx('bubble'); P.pop = 1;
    this.fx.sparkle(pr.x + pr.w / 2, pr.y + 4, 4, 10);
    for (let i = 0; i < 5; i++) this.parts.push({ k: 'pop', x: pr.x + pr.w * (0.2 + Math.random() * 0.6), y: pr.y + 2, life: 0, max: 12, c: FOOD_COL[kind] || '#ffffff' });
    if (P.added.length >= 3) { P.stirNeed = 3; a.sfx('twinkle'); }
  }
  stirPot() {
    const P = this.pot, a = this.app; if (!P || P.added.length < 3 || P.dish) return;
    P.stir++; P.spin = 1; a.sfx('brush'); a.sfx('bubble');
    const pr = this.potRect(); this.fx.sparkle(pr.x + pr.w / 2, pr.y, 5, 14);
    if (P.stir >= 3) {
      const st = this.curStep();
      const dish = st && st.k === 'cook' ? st.dish : (P.added.includes('flour') ? 'pancake' : P.added.includes('milk') ? 'juice' : 'salad');
      P.dish = dish; a.sfx('reveal');
      this.fx.stars(pr.x + pr.w / 2, pr.y - 10, 10, 2.4);
      this.later(() => { this.flying.push({ kind: dish, it: { kind: 'dish', dish }, x0: pr.x + pr.w / 2, y0: pr.y - 10, t: 0, dur: 30 }); this.pot = { added: [], stir: 0, t: 0, dish: null }; }, 700);
    }
  }
  potRect() { const s = this.stage, w = R(clamp(this.N * 0.9, 46, 100)), h = R(w * 0.6); const cx = R(s.x + s.w * 0.8); return { x: cx - (w >> 1), y: this.footY - h, w, h }; }
  // ---------------------------------------------------------------- ball fetch
  throwBall(x, y) {
    if (this.ball || !this.isPet || this.sleepPh) return;
    const s = this.stage, side = x < this.footX ? -1 : 1;
    const tx = clamp(this.footX + side * s.w * (0.28 + Math.random() * 0.12), s.x + 20, s.x + s.w - 20);
    this.ball = { x, y, vx: (tx - x) / 40, vy: -6, ph: 'fly', t: 0, tx, bounces: 0 };
    this.app.sfx('whoosh');
  }
  // ---------------------------------------------------------------- mud / bath
  makeMud() {
    const s = this.spr(), so = this.solid(); if (!s || !so) return;
    if (!this.mud || this.mud.width !== s.w || this.mud.height !== s.h) this.mud = mk(s.w, s.h);
    const g = this.mud.getContext('2d', { willReadFrequently: true });
    g.clearRect(0, 0, s.w, s.h);
    const n = 6 + ((Math.random() * 3) | 0), cols = ['#9c6b3c', '#8a5a2e', '#a87545'];
    let tries = 0, made = 0;
    while (made < n && tries++ < 400) {
      const x = R(Math.random() * s.w), y = R(s.h * 0.15 + Math.random() * s.h * 0.85);
      if (!so.m[y * s.w + x]) continue;
      const r = R(this.Nf * (0.05 + Math.random() * 0.05)), c = cols[made % cols.length];
      ellipse(g, x, y, r, R(r * 0.8), c);
      for (let j = 0; j < 4; j++) disc(g, x + R((Math.random() - 0.5) * r * 2.2), y + R((Math.random() - 0.5) * r * 1.6), R(r * (0.3 + Math.random() * 0.3)), c);
      g.fillStyle = '#6b4423'; for (let j = 0; j < 5; j++) g.fillRect(x + R((Math.random() - 0.5) * r * 1.4), y + R((Math.random() - 0.5) * r), 2, 1);
      g.fillStyle = c; g.fillRect(x + R(r * 0.3), y + R(r * 0.6), 2, R(r * 0.8)); disc(g, x + R(r * 0.3) + 1, y + R(r * 1.4), 1, c);
      made++;
    }
    g.globalCompositeOperation = 'destination-in'; g.drawImage(s.sil, 0, 0); g.globalCompositeOperation = 'source-over';
    this.mud0 = Math.max(1, this.countMud()); this.mudLeft = 1; this.bathDone = false; this.tool = 'sponge'; this.mudKey = this.cur + ':' + this.Nf;
  }
  countMud() {
    if (!this.mud) return 0;
    try { const d = this.mud.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, this.mud.width, this.mud.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 20) n++; return n; } catch (e) { return 0; }
  }
  splat() {
    const a = this.app; if (!this.isPet) return;
    a.sfx('splash'); this.kick(-0.25); this.wig = Math.max(this.wig, 0.4);
    if (!this.mud || this.mudLeft <= 0) { this.P.dirty = true; this.makeMud(); } else this.addMudBlob();
    const c = this.centerScreen();
    for (let i = 0; i < 16; i++) this.parts.push({ k: 'mud', x: c.x + (Math.random() - 0.5) * 30, y: c.y + 10, vx: (Math.random() - 0.5) * 4, vy: -1.5 - Math.random() * 3, g: 0.18, life: 0, max: 40, c: Math.random() < 0.5 ? '#9c6b3c' : '#7a4f28' });
    this.face = 'sour'; this.faceT = 26;
    this.later(() => this.happy(2), 450);
  }
  addMudBlob() {
    const s = this.spr(), so = this.solid(); if (!s || !so || !this.mud) return;
    const g = this.mud.getContext('2d');
    for (let tries = 0; tries < 100; tries++) {
      const x = R(Math.random() * s.w), y = R(s.h * 0.2 + Math.random() * s.h * 0.8);
      if (!so.m[y * s.w + x]) continue;
      const r = R(this.Nf * 0.1);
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
      if (this.mud && this.mudLeft > 0) { const g = this.mud.getContext('2d'); g.globalCompositeOperation = 'destination-out'; disc(g, p.x, p.y, R(this.Nf * 0.11), '#000'); g.globalCompositeOperation = 'source-over'; this.mudCheck++; }
      if (this.onFriend(x, y, 2) && this.foam.length < 46 && Math.random() < 0.5) {
        this.foam.push({ x: p.x + (Math.random() - 0.5) * this.Nf * 0.12, y: p.y + (Math.random() - 0.5) * this.Nf * 0.1, r: 2 + ((Math.random() * 3) | 0), ph: Math.random() * 6 });
        this.foamed++; this.bathDone = false;
        if (Math.random() < 0.35) a.sfx('bubble');
      }
      if (((this.t / 6) | 0) !== this.lastBrush) { this.lastBrush = (this.t / 6) | 0; a.sfx('brush'); }
      if (Math.random() < 0.08) this.happy(1);
    } else if (tool === 'shower') {
      if (this.mud && this.mudLeft > 0) { const g = this.mud.getContext('2d'); g.globalCompositeOperation = 'destination-out'; g.globalAlpha = 0.35; disc(g, p.x, p.y + this.Nf * 0.15, R(this.Nf * 0.13), '#000'); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; this.mudCheck++; }
    }
  }
  finishBath() {
    const a = this.app, p = this.P;
    this.bathDone = true; this.mud = null; this.mudLeft = 0; this.foam = []; this.foamed = 0;
    if (p) { p.dirty = false; p.s.cln = 100; if (this.ritual) p.bathedEve = dayKey(); markPlayed(p); }
    a.sfx('chime'); this.wig = 1.2; this.kick(0.25);
    const c = this.centerScreen();
    this.fx.sparkle(c.x, c.y, 14, this.Nf * 0.8); this.fx.stars(c.x, c.y - this.Nf * 0.3, 8, 2.2);
    for (let i = 0; i < 20; i++) this.parts.push({ k: 'drop', x: c.x, y: c.y, vx: (Math.random() - 0.5) * 7, vy: -2 - Math.random() * 3, g: 0.2, life: 0, max: 50, floor: this.footY });
    this.later(() => this.happy(4), 400);
    const st = this.curStep(); if (st && st.k === 'bath') this.later(() => { if (this.curStep() === st) this.stepDone(); }, 500);
    if (this.ritualStep() === 'bath') this.ritualNext();
  }
  playBox() { this.lull = 0; this.lullT = 0; this.lullStop = this.lightsOff ? LULLABY.length * 3 : 16; this.app.sfx('tap'); }
  lampR() { const s = this.stage, h = R(clamp(this.N * 1.3, 50, 120)); const x = R(s.x + s.w - Math.max(18, h * 0.3) - 6); return { x: x - R(h * 0.35), y: this.floorY + 6 - h, w: R(h * 0.7), h, cx: x, foot: this.floorY + 6 }; }
  showLamp() { return (this.mode === 'sleep' && this.isPet) || this.lightsOff || this.cond.dark > 0 || this.ritual || this.night || (this.toolAnim && this.toolAnim.kind === 'lamp'); }

  // ---------------------------------------------------------------- egg chooser / hatching / evolution
  openChooser(lines) { this.choose = { lines: lines.slice(0, 4), t: 0, sel: -1, selT: 0 }; this.wish = null; this.layoutChooser(); this.app.sfx('reveal'); }
  layoutChooser() {
    const C = this.choose, s = this.stage; if (!C || !s) return;
    const n = C.lines.length, slot = s.w / n;
    const eh = R(Math.min(s.h * 0.36, (slot * 0.82) / 0.78, 120));
    C.eh = eh;
    C.rects = C.lines.map((ln, i) => { const cx = R(s.x + slot * (i + 0.5)), ew = R(eh * 0.78); return { x: cx - (ew >> 1), y: R(s.y + s.h * 0.62) - eh, w: ew, h: eh, line: ln }; });
  }
  pickEgg(i) {
    const C = this.choose; if (!C || C.sel >= 0) return;
    C.sel = i; C.selT = 0; this.app.sfx('select');
    const r = C.rects[i]; this.fx.stars(r.x + r.w / 2, r.y + r.h / 2, 10, 2.4);
  }
  finishChoose() {
    const C = this.choose, S = this.S; if (!C) return;
    const line = C.lines[C.sel];
    const egg = newEgg(line, now());
    if (S.legacy && !S.legacyUsed) { egg.hearts = S.legacy.hearts; S.totalHearts += S.legacy.hearts; S.legacyUsed = 1; for (const u of checkUnlocks(S)) this.queue.push({ k: 'unlock', u, t: 0 }); }
    S.pets[line] = egg; S.order.push(line); S.active = line;
    this.choose = null; this.px = 0; this.wishClock = 120; this.special = null;
    this.mode = 'sleep'; this.layoutItems();
    this.app.sfx('snap'); this.fx.confetti(this.app.W, 40);
    this.prepAll(); this.save();
  }
  crackEgg() {
    const a = this.app, p = this.P; if (!p || p.stage >= 0) return;
    this.crack = (this.crack || 0) + 1; this.eggRock = 1.4; this.kick(-0.2);
    a.sfx('crack');
    const r = this.eggRect();
    for (let i = 0; i < 6; i++) this.parts.push({ k: 'shell', x: r.x + r.w / 2 + (Math.random() - 0.5) * r.w * 0.6, y: r.y + r.h * 0.3, vx: (Math.random() - 0.5) * 4, vy: -2 - Math.random() * 2, g: 0.2, life: 0, max: 40, c: this.line.egg.base });
    if (this.crack >= 3) {
      this.crack = 0;
      const ln = LINES[p.line], id = ln.forms[0];
      prepare(id, [R(this.N * STAGE_K[0]) & ~1, this.chipN, 30]).then(() => {});
      this.ev = { k: 'hatch', t: 0 };
    }
  }
  hatchNow() {
    const p = this.P, S = this.S, a = this.app; if (!p) return;
    p.stage = 0; p.hatchDay = dayKey(); p.t = now(); p.s = { hun: 70, cln: 100, fun: 80 };
    const L = S.legacy && S.legacy.outfits; if (L) { for (const id of LINES[p.line].forms) if (L[id] && typeof L[id] === 'object') { p.outfit = { ...L[id] }; break; } if (!Object.keys(p.outfit).length && L[25] && typeof L[25] === 'object') p.outfit = { ...L[25] }; }
    markPlayed(p);
    a.sfx('hatch'); this.fx.confetti(a.W, 90);
    const r = this.eggRect();
    for (let i = 0; i < 18; i++) this.parts.push({ k: 'shell', x: r.x + r.w / 2, y: r.y + r.h * 0.5, vx: (Math.random() - 0.5) * 7, vy: -2 - Math.random() * 4, g: 0.22, life: 0, max: 50, c: i % 2 ? this.line.egg.base : this.line.egg.dark });
    this.fx.stars(r.x + r.w / 2, r.y + r.h / 2, 14, 3);
    this.swap = { t: 14, to: null }; this.comp = null; this.sol = null; this.mud = null;
    this.mode = 'feed'; this.special = null; this.wish = null; this.wishClock = 0; this.layoutItems();
    this.later(() => this.happy(5, true), 400);
    this.save();
  }
  // ---------------------------------------------------------------- roster (my pets)
  rosterLayout() {
    const list = this.S.order.slice(), c = this.chip, g = 6, s = this.stage;
    const ghost = list.length < MAX_PETS && freeLines(this.S).length > 0;
    const n = list.length + (ghost ? 1 : 0);
    const x0 = this.portrait ? 8 : R(s.x + 4);
    const chips = list.map((k, i) => ({ k, x: x0 + i * (c + g), y: this.rosterY, w: c, h: c }));
    if (ghost) chips.push({ k: null, ghost: true, x: x0 + list.length * (c + g), y: this.rosterY, w: c, h: c });
    void n;
    return chips;
  }
  switchTo(k) {
    if (k === this.S.active || this.swap || this.ev) return;
    this.app.sfx('whoosh');
    this.swap = { t: 0, to: k };
    this.eat = null; this.eatQ = []; this.flying = []; this.wish = null; this.special = null; this.covers = null; this.ball = null; this.held = null; this.toolAnim = null;
    this.cond = { wet: 0, cold: 0, dark: 0 };
  }
  jarRect() { const s = this.stage, w = R(this.chip * 0.8), h = R(this.chip * 1.05); return { x: R(s.x + s.w - 8 - this.chip - 4 - w), y: this.rosterY, w, h }; }
  nextFormRect() { const j = this.jarRect(); return { x: j.x + j.w + 4, y: j.y, w: this.chip, h: this.chip }; }

  // ---------------------------------------------------------------- input
  hitR(r, x, y, pad = 4) { return r && x >= r.x - pad && x <= r.x + r.w + pad && y >= r.y - pad && y <= r.y + r.h + pad; }
  modesHidden() { return this.night || this.isEgg || !!this.choose || (this.ritual && this.ritual.done) || (this.morning && this.morning.ph === 'closed'); }
  onDown(e) {
    const a = this.app, x = e.x, y = e.y;
    this.look = { x, y, t: 90 }; this.idleT = 0;
    // overlays
    if (this.zoom) { this.zoom = null; a.sfx('tap'); return; }
    if (this.ev && this.ev.k === 'unlock') { if (this.ev.t > 30) this.ev.t = Math.max(this.ev.t, 150); return; }
    if (this.ev && (this.ev.k === 'evolve' || this.ev.k === 'hatch')) return;
    if (this.choose) { const C = this.choose; C.rects.forEach((r, i) => { if (this.hitR(r, x, y, 10)) this.pickEgg(i); }); return; }
    // thought bubble -> open the activity
    const b = this.bubbleBox();
    if (b && this.hitR(b, x, y, 10)) { a.sfx('select'); this.openStep(); this.bubWob = 0.5; return; }
    // ritual strip
    const rs = this.ritualRects();
    if (rs) for (let i = 0; i < rs.length; i++) if (this.hitR(rs[i], x, y, 3)) { const st = RITUAL[i]; a.sfx('select'); this.enterMode(st === 'bath' ? 'bath' : st === 'nightcap' ? 'dress' : 'sleep'); return; }
    // mode buttons
    if (!this.modesHidden()) for (let i = 0; i < MODES.length; i++) if (this.hitR(this.modeR[i], x, y, 5)) { this.press.mode = i; a.sfx('pick'); return; }
    // my pets
    for (const c of this.rosterLayout()) if (this.hitR(c, x, y, 3)) {
      if (c.ghost) { this.chipWig = 1; a.sfx('nomatch'); }
      else if (c.k !== this.S.active) { a.sfx('pick'); this.switchTo(c.k); }
      else { this.kick(0.2); this.happy(2); }
      return;
    }
    // tray
    for (let i = 0; i < this.itemR.length; i++) if (this.hitR(this.itemR[i], x, y, 4)) {
      const it = this.itemR[i];
      if (it.kind === 'ball' && this.ball) { this.chipWig = 1; return; }
      this.press.item = i;
      this.drag = { it, i, x, y, x0: x, y0: y, moved: false, id: e.id };
      a.sfx('pick');
      if (it.tool) this.tool = it.kind;
      return;
    }
    // gift
    if (this.gift && this.gift.open < 0 && this.hitR(this.giftRect(), x, y, 8)) { this.openGift(); return; }
    // morning window
    if (this.morning && this.morning.ph === 'closed' && (this.hitR(this.windowRect(), x, y, 12) || this.onFriend(x, y, 10))) { this.openCurtains(); return; }
    // picture wall
    if (has(this.S, 'wall')) { const fr = this.frameRects(); for (let i = 0; i < fr.length; i++) if (this.thumbs[i] && this.hitR(fr[i], x, y, 3)) { this.zoom = { img: this.thumbs[i], t: 0 }; a.sfx('reveal'); return; } }
    // lamp prop
    if (this.showLamp() && this.hitR(this.lampR(), x, y, 8) && this.isPet) {
      if (this.night || (this.ritual && this.ritual.done)) { this.kick(-0.06); a.sfx('tap'); return; }
      const st = this.curStep();
      if (st && st.k === 'tool' && this.cond.dark) { this.useTool('lamp'); return; }
      this.lamp(!this.lightsOff); return;
    }
    // covers
    if (this.covers) for (const c of this.covers.list) if (this.hitR(this.coverRect(c), x, y, 6)) { this.liftCover(c); return; }
    // pot
    if (this.pot && this.hitR(this.potRect(), x, y, 10)) { if (this.pot.added.length >= 3) this.stirPot(); else { this.pot.pop = 1; a.sfx('tap'); } return; }
    // knocked-off hat on the floor
    if (this.floorAcc && this.floorAcc.land && Math.hypot(x - this.floorAcc.x, y - this.floorAcc.y) < this.cell * 0.6) { const f = this.floorAcc; this.floorAcc = null; const acc = ACCS.find((q) => q.kind === f.kind); if (acc) this.flying.push({ kind: f.kind, it: { kind: f.kind, acc }, x0: f.x, y0: f.y, t: 0, dur: 22 }); a.sfx('whoosh'); return; }
    // ball on the floor
    if (this.ball && this.ball.ph === 'rest' && Math.hypot(x - this.ball.x, y - this.ball.y) < 20) { this.ball.vy = -4; this.ball.ph = 'fly'; return; }
    if (this.lastPhoto && this.hitR(this.lastPhoto.r, x, y, 4)) { this.lastPhoto.wig = 1; a.sfx('tap'); return; }
    if (this.swap || this.spin >= 0) return;
    // the egg
    if (this.isEgg) {
      if (this.onFriend(x, y, 10)) {
        if (eggReady(this.S, this.P)) this.crackEgg();
        else { this.eggRock = 1; this.kick(-0.1); a.sfx('tap'); const r = this.eggRect(); this.fx.hearts(x, r.y + 4, 1); }
      }
      return;
    }
    // the pet
    if (this.onFriend(x, y, 8)) {
      if (this.hiding) return;
      if (this.mode === 'dress') {
        const p = this.toSprite(x, y);
        for (const sl of ['face', 'head', 'ear', 'neck']) { const r = this.slotRect(sl); if (r && p && p.x >= r.x - 3 && p.x <= r.x + r.w + 3 && p.y >= r.y - 3 && p.y <= r.y + r.h + 3) { this.popOff(sl); return; } }
      }
      if (this.mode === 'bath' && (this.mud && this.mudLeft > 0 || this.foam.length)) { this.drag = { it: { kind: this.tool, tool: 1 }, x, y, x0: x, y0: y, moved: true, id: e.id, onBody: true }; this.scrub(x, y, this.tool); return; }
      if (this.sleepPh === 'asleep') { this.kick(-0.06); const c = this.headScreen(); this.parts.push({ k: 'zz', x: c.x + 10, y: c.y, vx: 0.3, vy: -0.6, g: 0, life: 0, max: 70 }); this.fx.hearts(x, y - 6, 1); return; }
      this.pet = { x, y, d: 0 };
      const p = this.toSprite(x, y), s = this.spr();
      const headY = s ? this.fy2(Math.max(...this.F.eyes.map((q) => q[1])), s) + s.h * 0.08 : 0;
      if (p && p.y < headY) { this.kick(-0.2); this.happy(3); } else { this.wig = 1; this.kick(0.08); this.happy(2, true); }
      if (this.P) this.P.s.fun = clamp100(this.P.s.fun + 2);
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
      if (d.moved && d.it.tool && this.isPet) { if (this.onFriend(x, y, 10) || (d.it.kind === 'shower' && this.underShower(x, y))) this.scrub(x, y, d.it.kind); }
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
      if (this.hitR(this.modeR[i], x, y, 10)) {
        this.modeAnim[i] = 1;
        if (MODES[i] !== this.mode || this.special) { a.sfx('select'); this.enterMode(MODES[i]); } else a.sfx('tap');
        if (MODES[i] === 'play' && this.covers && !this.covers.peek) this.covers = null;
      }
      return;
    }
    this.pet = null;
    const d = this.drag; this.drag = null; this.press.item = -1;
    if (!d || e.t === 'cancel' || d.onBody) return;
    const it = d.it;
    if (!d.moved) { this.tapItem(it, d.x0, d.y0); return; }
    const near = this.isEgg ? this.onFriend(x, y, 24) : (this.onFriend(x, y, 16) || this.nearMouth(x, y));
    if (it.kind === 'ball') { this.throwBall(x, y); return; }
    if (it.ingr) { if (this.pot && this.hitR(this.potRect(), x, y, 24)) this.flying.push({ kind: it.kind, it, x0: x, y0: y, t: 0, dur: 8 }); else this.bounceBack(it.kind, { x, y }); return; }
    if (it.food || it.acc || it.toy || it.tool2 || it.kind === 'blanket') { if (near) this.flying.push({ kind: it.kind, it, x0: x, y0: y, t: 0, dur: 6 }); else this.parts.push({ k: 'back', kind: it.kind, toy: it.toy, x, y, tx: it.x + it.w / 2, ty: it.y + it.h / 2, life: 0, max: 18 }); return; }
    if (it.kind === 'mud') { if (near) this.splat(); return; }
    this.tapItem(it, x, y);
  }
  nearMouth(x, y) { if (!this.spr()) return false; const p = this.mouthScreen(); return Math.hypot(x - p.x, y - p.y) < this.Nf * 0.5; }
  tapItem(it, x, y) {
    const a = this.app;
    if (it.kind === 'ball') { this.throwBall(x, y - 10); return; }
    if (it.peek) { if (!this.covers && this.isPet && !this.sleepPh) { this.spawnCovers(true); a.sfx('whoosh'); } return; }
    if (it.kind === 'camera') { this.takePhoto(); return; }
    if (it.kind === 'musicbox' && !this.curStep()) { this.playBox(); if (this.isEgg) { this.eggRock = 1; } return; }
    if (it.tool) { this.tool = it.kind; this.toolBounce = 1; a.sfx('tap'); return; }
    if (it.kind === 'mud') { this.flying.push({ kind: 'mud', it, x0: x, y0: y, t: 0, dur: 22 }); a.sfx('whoosh'); return; }
    this.sendItem(it, x, y);
  }
  openGift() {
    const g = this.gift, a = this.app; g.open = 0; a.sfx('reveal');
    const r = this.giftRect(); this.fx.confetti(a.W, 30); this.fx.stars(r.x + r.w / 2, r.y, 8, 2);
    this.S.today.gift = true;
    this.later(() => this.giveHearts(1, { x: r.x + r.w / 2, y: r.y }), 400);
    this.save();
  }
  giftRect() { const s = this.stage, w = R(clamp(this.N * 0.55, 30, 60)); return { x: R(s.x + s.w * 0.82) - (w >> 1), y: this.footY - w, w, h: w }; }
  windowRect() { const st = this.stage, ww = clamp(R(st.w * 0.22), 36, 80), wh = R(ww * 0.8); const wy = Math.max(st.y + this.chip + 18, this.floorY - R(st.h * 0.72)); return { x: st.x + 14 + R(ww * 0.1), y: wy, w: ww, h: wh }; }
  openCurtains() {
    const m = this.morning, a = this.app; if (!m || m.ph !== 'closed') return;
    m.ph = 'opening'; m.t = 0; a.sfx('whoosh'); this.later(() => a.sfx('chime'), 300);
    const w = this.windowRect(); this.fx.sparkle(w.x + w.w / 2, w.y + w.h / 2, 10, w.w * 0.6);
  }
  frameRects() {
    const s = this.stage, n = 4, fw = R(clamp(this.N * 0.42, 24, 44)), fh = R(fw * 1.15), g = 6;
    const wr = this.windowRect();
    const total = n * fw + (n - 1) * g;
    let x0 = R(s.x + s.w - total - 10);
    if (x0 < wr.x + wr.w + 14) x0 = wr.x + wr.w + 14;
    const y = wr.y + 4;
    const out = []; for (let i = 0; i < n; i++) out.push({ x: x0 + i * (fw + g), y: y + (i % 2) * 4, w: fw, h: fh });
    if (x0 + total > s.x + s.w - 4) return out.slice(0, Math.max(1, Math.floor((s.x + s.w - 4 - x0 + g) / (fw + g))));
    return out;
  }
  loadThumbs() {
    if (!has(this.S, 'wall')) return;
    const g = readGallery(this.app, 4);
    g.forEach((e, i) => thumb(e).then((c) => { if (c) this.thumbs[i] = c; }));
  }
  ritualRects() {
    const r = this.ritual; if (!r || r.done) return null;
    const sz = R(clamp(this.chip * 0.9, 28, 38)), g = 4, n = RITUAL.length, w = n * sz + (n - 1) * g;
    const x0 = R(this.stage.x + this.stage.w / 2 - w / 2), y = this.rosterY + this.chip + 6;
    return RITUAL.map((k, i) => ({ k, x: x0 + i * (sz + g), y, w: sz, h: sz }));
  }

  // ---------------------------------------------------------------- update
  update(dt, events) {
    const a = this.app, S = this.S;
    this.t += dt;
    events = this.resetInput(events);
    events = this.badge.input(events);
    for (const e of events) {
      if (e.t === 'hover') { this.look = { x: e.x, y: e.y, t: 40 }; continue; }
      if (e.t === 'down') {
        if (this.ptr !== null && this.ptr !== e.id) { this.drag = null; this.pet = null; this.press.mode = -1; this.press.item = -1; }
        this.ptr = e.id ?? 'x'; this.onDown(e);
      } else if (e.t === 'move' && (e.id ?? 'x') === this.ptr) this.onMove(e);
      else if ((e.t === 'up' || e.t === 'cancel') && (e.id ?? 'x') === this.ptr) { this.onUp(e); this.ptr = null; }
    }
    this.badge.update(dt);
    if (this.timers && this.timers.length) { const due = []; for (const q of this.timers) { q.f -= dt; if (q.f <= 0) due.push(q); } if (due.length) { this.timers = this.timers.filter((q) => q.f > 0); for (const q of due) { try { q.fn(); } catch (e) { console.error(e); } } } }
    // real-time clock: needs + day roll + part of day changes, once a minute
    this.clockT += dt;
    if (this.clockT >= 3600) {
      this.clockT = 0; tick(S);
      const was = this.partWas; const nd = rollDay(S);
      if (nd || (was && was !== this.part)) { if (!this.wish) this.applyTime(false); if (nd) this.gift = { t: 0, open: -1 }; }
      this.save();
    }
    this.partWas = this.part;
    if (this.choose) {
      const C = this.choose; C.t += dt;
      if (C.sel >= 0) { C.selT += dt; if (C.selT > 70) this.finishChoose(); }
      this.fx.update(dt); this.stepParts(dt);
      return;
    }
    const s = this.spr();
    // springs & timers
    this.sqV += (-this.sq * 0.18 - this.sqV * 0.22) * dt; this.sq += this.sqV * dt; this.sq = clamp(this.sq, -0.35, 0.35);
    this.wig = Math.max(0, this.wig - dt / 40); this.tilt = Math.max(0, this.tilt - dt / 50); this.shake = Math.max(0, this.shake - dt / 45); this.bulge = Math.max(0, this.bulge - dt / 70);
    this.bubWob = Math.max(0, this.bubWob - dt / 30); this.jarPop = Math.max(0, this.jarPop - dt / 16); this.eggRock = Math.max(0, (this.eggRock || 0) - dt / 40);
    this.giggleT -= dt; this.toolBounce = Math.max(0, (this.toolBounce || 0) - dt / 20); this.chipWig = Math.max(0, (this.chipWig || 0) - dt / 24);
    this.fullT = Math.max(0, this.fullT - dt);
    this.tummyT += dt; if (this.tummy > 0 && this.tummyT > 1500) { this.tummy--; this.tummyT = 0; }
    if (this.hopV || this.hop > 0) { this.hopV -= 0.45 * dt; this.hop += this.hopV * dt; if (this.hop <= 0) { this.hop = 0; this.hopV = 0; } }
    let tl = 0;
    if (this.look && this.look.t > 0) { this.look.t -= dt; tl = clamp((this.look.x - this.footX) / Math.max(80, this.Nf * 2), -1, 1); }
    if (this.sleepPh === 'asleep') tl = 0;
    this.lean += (tl - this.lean) * Math.min(1, 0.08 * dt);
    this.blinkNext -= dt;
    if (this.blinkNext <= 0) { this.blink = 7; this.blinkNext = 120 + Math.random() * 180; if (Math.random() < 0.2) this.blinkNext = 14; }
    this.blink = Math.max(0, this.blink - dt);
    this.faceT -= dt; if (this.faceT <= 0) this.face = null;
    this.mouthT -= dt; if (this.mouthT <= 0) this.mouth = null;
    for (let i = 0; i < MODES.length; i++) this.modeAnim[i] = Math.max(0, this.modeAnim[i] - dt / 16);
    this.itemPop = Math.min(1, this.itemPop + dt / 14);
    // walking
    if (this.walkTo != null) {
      const d = this.walkTo - this.px, sp = (this.ev && this.ev.k === 'greet' ? 4 : 2.2) * dt;
      if (Math.abs(d) <= sp) { this.px = this.walkTo; this.walkTo = null; this.facing = 1; }
      else { this.px += Math.sign(d) * sp; this.facing = d > 0 ? -1 : 1; }
    }
    // swap pets
    if (this.swap) {
      this.swap.t += dt;
      if (this.swap.t >= 14 && !this.swap.done) {
        if (this.swap.to) {
          const np = S.pets[this.swap.to], id = formOf(np);
          if (!id || pixelSprite(id, R(this.N * STAGE_K[Math.max(0, np.stage)]) & ~1)) {
            this.swap.done = true; S.active = this.swap.to; this.save();
            this.mud = null; this.foam = []; this.mudLeft = 0; this.bathDone = false; this.comp = null; this.sol = null; this.px = 0; this.tucked = false;
            a.sfx('pop'); this.fx.stars(this.footX, this.footY - this.N, 8, 2);
            this.applyTime(false); this.wishClock = 200;
            if (this.isEgg) this.mode = 'sleep';
            else if (this.mode === 'sleep' && !this.night) this.mode = 'feed';
            this.layoutItems();
          } else this.swap.t = 14;
        } else this.swap.done = true;
      }
      if (this.swap.t >= 30) this.swap = null;
    }
    // dirty pets carry mud
    if (this.isPet && this.P.dirty && s && (!this.mud || this.mudKey !== this.cur + ':' + this.Nf) && !this.swap) this.makeMud();
    // events (one at a time)
    if (!this.ev && this.queue.length && !this.hearts.length) { this.ev = this.queue.shift(); this.ev.t = 0; if (this.ev.k === 'unlock') { a.sfx('levelup'); this.fx.confetti(a.W, 70); } if (this.ev.k === 'evolve') { a.sfx('evolve'); this.wish = null; this.special = null; } if (this.ev.k === 'stars') { a.sfx('done'); this.goSleep(false); this.lightsOff = true; this.sleepPh = 'yawn'; this.sleepT = 0; } }
    this.updateEvent(dt);
    // flying items
    for (const f of this.flying) f.t += dt;
    for (const f of this.flying.filter((q) => q.t >= q.dur)) { f.x = f.x0; this.arrive(f); }
    this.flying = this.flying.filter((f) => f.t < f.dur);
    // eating
    if (!this.eat && this.eatQ.length && this.isPet) this.startEat(this.eatQ.shift());
    if (this.eat && s) {
      const E = this.eat, t0 = E.t; E.t += dt;
      const mp = this.mouthScreen();
      for (const ct of [2, 20, 38]) if (t0 < ct && E.t >= ct) {
        a.sfx('munch'); this.kick(ct === 2 ? -0.2 : -0.12);
        for (let i = 0; i < 6; i++) this.parts.push({ k: 'crumb', x: mp.x, y: mp.y, vx: (Math.random() - 0.5) * 3, vy: -1 - Math.random() * 2, g: 0.2, life: 0, max: 30, c: Math.random() < 0.7 ? (FOOD_COL[E.kind] || '#ffd8a8') : '#ffffff' });
      }
      if (t0 < 58 && E.t >= 58) this.ate(E);
      if (E.t >= 64) this.eat = null;
    }
    // bath progress
    if (this.mud && this.mudCheck > 0 && ((this.t / 8) | 0) !== this.lastMudT) {
      this.lastMudT = (this.t / 8) | 0; this.mudCheck = 0;
      const n = this.countMud(); this.mudLeft = n / this.mud0;
      if (this.mudLeft < 0.06 && n > 0) { this.mud.getContext('2d').clearRect(0, 0, this.mud.width, this.mud.height); this.mudLeft = 0; }
      if (this.mudLeft <= 0 && this.tool === 'sponge' && this.foam.length) { this.tool = 'shower'; this.toolBounce = 1; a.sfx('twinkle'); }
    }
    if (this.mode === 'bath' && this.foam.length && (!this.mud || this.mudLeft <= 0) && this.tool === 'sponge' && this.foamed > 14) { this.tool = 'shower'; this.toolBounce = 1; a.sfx('twinkle'); this.foamed = 0; }
    const showering = this.drag && this.drag.it.kind === 'shower' && this.drag.moved;
    if (showering && s) {
      const d = this.drag;
      if (Math.random() < 0.8 * dt) for (let i = 0; i < 2; i++) this.parts.push({ k: 'drop', x: d.x + (Math.random() - 0.5) * 22, y: d.y + 10, vx: (Math.random() - 0.5) * 0.4, vy: 3 + Math.random() * 2, g: 0.15, life: 0, max: 60, floor: this.footY });
      if (((this.t / 14) | 0) !== this.lastShowerSnd) { this.lastShowerSnd = (this.t / 14) | 0; a.sfx('brush'); }
      for (const f of this.foam) { const p = this.toScreen(f.x, f.y); if (Math.abs(p.x - d.x) < 26 && p.y > d.y) f.pop = true; }
      const before = this.foam.length;
      for (const f of this.foam) if (f.pop) { const p = this.toScreen(f.x, f.y); this.parts.push({ k: 'pop', x: p.x, y: p.y, life: 0, max: 10 }); }
      this.foam = this.foam.filter((f) => !f.pop);
      if (this.foam.length < before && Math.random() < 0.5) a.sfx('bubble');
      if (this.foam.length === 0 && (!this.mud || this.mudLeft <= 0) && !this.bathDone && this.washed) this.finishBath();
    }
    if (this.foam.length) this.washed = true;
    if (this.mud && this.mudLeft <= 0 && this.foam.length === 0 && !this.bathDone && s) this.finishBath();
    if (this.bathDone) this.washed = false;
    // tool animation
    if (this.toolAnim) { const T = this.toolAnim; T.t += dt; if (T.kind === 'sponge' && this.mud && this.mudLeft > 0 && ((T.t / 4) | 0) % 2) { const g = this.mud.getContext('2d'); const sw = this.spr(); if (sw) { g.globalCompositeOperation = 'destination-out'; disc(g, sw.w * (0.5 + Math.sin(T.t / 5) * 0.3), sw.h * (0.2 + (T.t / 70) * 0.8), R(this.Nf * 0.18), '#000'); g.globalCompositeOperation = 'source-over'; } } if (T.t >= 70) { this.toolAnim = null; this.toolFinished(T); } }
    // conditions
    if (this.cond.wet && Math.random() < 0.15 * dt) { const c = this.centerScreen(); this.parts.push({ k: 'drop', x: c.x + (Math.random() - 0.5) * this.Nf, y: c.y + (Math.random() - 0.3) * this.Nf * 0.8, vx: 0, vy: 1, g: 0.12, life: 0, max: 50, floor: this.footY }); }
    if (this.cond.cold) { this.wig = Math.max(this.wig, 0.25); if (Math.random() < 0.06 * dt) { const c = this.headScreen(); this.parts.push({ k: 'snow', x: c.x + (Math.random() - 0.5) * this.Nf * 1.6, y: this.stage.y + 30, vx: (Math.random() - 0.5) * 0.3, vy: 0.6, g: 0, life: 0, max: 120 }); } }
    // sleep
    const wantDark = this.lightsOff ? 1 : this.cond.dark ? 0.62 : this.morning && this.morning.ph === 'closed' ? 0.55 : 0;
    this.dark += (wantDark - this.dark) * Math.min(1, 0.06 * dt);
    if (this.sleepPh) {
      this.sleepT += dt;
      if (this.sleepPh === 'yawn' && this.sleepT > 70) { this.sleepPh = 'asleep'; this.sleepT = 0; this.lull = 0; this.lullT = 0; this.lullStop = LULLABY.length * 2; }
      if (this.sleepPh === 'asleep') {
        this.asleepFor += dt; this.face = 'closed'; this.faceT = 5;
        if (((this.t / 56) | 0) !== this.lastZ && s) { this.lastZ = (this.t / 56) | 0; const c = this.headScreen(); this.parts.push({ k: 'zz', x: c.x + 12, y: c.y, vx: 0.35, vy: -0.5, g: 0, life: 0, max: 90 }); }
      }
      if (this.sleepPh === 'wake' && this.sleepT > 40) this.sleepPh = null;
    }
    // morning curtains
    if (this.morning) {
      const m = this.morning; m.t += dt;
      if (m.ph === 'opening') { this.curtain = Math.max(0, 1 - m.t / 40); if (m.t >= 40) { m.ph = 'wake'; m.t = 0; this.lightsOff = true; this.lamp(false, true); a.sfx('yawn'); } }
      else if (m.ph === 'wake' && m.t > 70) { m.ph = 'done'; this.spawnWish({ breakfast: true }); }
    } else this.curtain = Math.max(0, this.curtain - dt / 30);
    // music box
    if (this.lull >= 0) {
      this.lullT -= dt; this.sway = Math.min(1, this.sway + dt / 30);
      if (this.lullT <= 0) {
        const n = LULLABY[this.lull % LULLABY.length];
        if (n >= 0) { a.sfx('chime', { note: n + 2 }); const c = this.headScreen(); this.parts.push({ k: 'note', x: c.x + (Math.random() - 0.5) * 30, y: c.y, vx: (Math.random() - 0.5) * 0.8, vy: -0.7, g: 0, life: 0, max: 80, ph: Math.random() * 6 }); }
        this.lull++; this.lullT = 24;
        if (this.lull >= this.lullStop) this.lull = -1;
      }
    } else this.sway = Math.max(0, this.sway - dt / 40);
    // photo
    if (this.spin >= 0) {
      this.spin += dt;
      if (this.spin >= 50) { this.spin = -1; if (this.photoQ) { this.photoQ = false; this.flash = 1; a.sfx('snap'); this.photo = { t: 0, img: this.snapshot() }; this.happy(3); } }
    }
    this.flash = Math.max(0, this.flash - dt / 18);
    if (this.photo) { this.photo.t += dt; if (this.photo.t > 110) { this.lastPhoto = { img: this.photo.img, wig: 0 }; this.photo = null; } }
    if (this.lastPhoto) this.lastPhoto.wig = Math.max(0, this.lastPhoto.wig - dt / 20);
    if (this.held) { this.held.t += dt; if (this.held.t > 360) this.held = null; }
    // ball fetch
    this.updateBall(dt);
    // covers
    if (this.covers) {
      const C = this.covers; C.t += dt;
      for (const c of C.list) { c.openT = Math.max(0, (c.openT || 0) - dt); const want = c.openT > 0 || (C.found && c.has) ? c.h * 0.75 : 0; c.lift += (want - c.lift) * Math.min(1, (want > c.lift ? 0.25 : 0.12) * dt); if (c.lift < 0.5) c.lift = 0; c.glow = this.wish && this.wish.wrong >= 2 && c.has ? 1 : 0; }
      if (this.hiding) { const H = this.hiding; H.t += dt; if (H.ph === 'go' && H.t > 10) { H.ph = 'hidden'; this.app.sfx('whoosh'); } }
    }
    // gift / hearts
    if (this.gift) { this.gift.t += dt; if (this.gift.open >= 0) { this.gift.open += dt; if (this.gift.open > 80) this.gift = null; } }
    for (const h of this.hearts) { h.t += dt; if (!h.done && h.t >= 40) { h.done = true; this.heartArrived(h); } }
    this.hearts = this.hearts.filter((h) => h.t < 46);
    if (this.floorAcc && !this.floorAcc.land) { const f = this.floorAcc; f.vy += 0.3 * dt; f.x += f.vx * dt; f.y += f.vy * dt; if (f.y >= this.footY - 6) { f.y = this.footY - 6; f.land = true; a.sfx('drop'); } }
    // wishes
    if (this.wish) {
      const w = this.wish; w.vis = Math.min(1, w.vis + dt / 20); w.t += dt; if (w.mem) w.memT += dt;
    } else if (this.canWish()) {
      this.wishClock += dt;
      if (this.wishClock > 420) { this.wishClock = 0; this.spawnWish(); }
    }
    this.tomorrow = Math.max(0, this.tomorrow - dt / 400);
    if (this.tomorrow > 0 && this.tomorrow < 0.98 && !this.yawned) { this.yawned = true; this.mouth = 'yawn'; this.mouthT = 60; this.face = 'closed'; this.faceT = 60; a.sfx('yawn'); }
    // idle life (incl. the mud puddle game: the pet gets itself dirty for her to clean)
    if (this.puddle) { this.puddle.t += dt; if (this.puddleGo && this.walkTo == null) { this.puddleGo = false; this.hopV = 5; this.later(() => { if (!this.isPet) return; this.splat(); this.P.s.cln = Math.min(this.P.s.cln, 40); this.bathCall = 1; this.later(() => { this.walkTo = 0; this.puddle = null; }, 1200); }, 350); } }
    if (this.bathCall && (!this.isPet || !this.P.dirty)) this.bathCall = 0;
    this.updateIdle(dt);
    this.stepParts(dt);
    for (const f of this.foam) f.ph += dt * 0.05;
    this.fx.update(dt);
  }
  stepParts(dt) {
    for (const p of this.parts) {
      p.life += dt;
      if (p.k === 'back') continue;
      p.vy += (p.g || 0) * dt; p.x += (p.vx || 0) * dt; p.y += (p.vy || 0) * dt;
      if (p.k === 'note' || p.k === 'zz' || p.k === 'snow') p.x += Math.sin(p.life / 10 + (p.ph || 0)) * 0.3 * dt;
      if (p.floor && p.y >= p.floor) { p.life = p.max; this.parts.push({ k: 'pop', x: p.x, y: p.floor, life: 0, max: 8, c: '#a5d8ff' }); }
    }
    this.parts = this.parts.filter((p) => p.life < p.max);
    if (this.parts.length > 220) this.parts.splice(0, this.parts.length - 220);
  }
  updateEvent(dt) {
    const E = this.ev, a = this.app; if (!E) return;
    const t0 = E.t; E.t += dt;
    if (E.k === 'greet') {
      if (t0 === 0) { this.px = -(this.stage.w / 2 + this.Nf * 1.5); this.walkTo = 0; }
      if (this.walkTo == null && !E.hugT) { E.hugT = E.t; a.sfx('giggle', { high: 1 }); this.hopV = 6; }
      if (E.hugT) { const k = (E.t - E.hugT) / 60; this.hug = k < 1 ? Math.sin(k * Math.PI) : 0; if (k > 0.3 && !E.h) { E.h = 1; const c = this.centerScreen(); this.fx.hearts(c.x, c.y, 10); this.fx.ring(c.x, c.y, 40, PAL.pink, 24); a.sfx('cheer'); } if (k >= 1) { this.hug = 0; this.ev = null; } }
      if (E.t > 400) { this.hug = 0; this.ev = null; this.walkTo = 0; }
    } else if (E.k === 'unlock') {
      if (E.t > 200) { this.ev = null; this.afterUnlock(E.u); }
    } else if (E.k === 'evolve') {
      if (t0 < 160 && E.t >= 160) {
        const p = this.P; p.stage = E.to; this.comp = null; this.sol = null; this.mud = null; this.save();
        this.flash = 1; a.sfx('cheer'); this.fx.confetti(a.W, 100); const c = this.centerScreen(); this.fx.stars(c.x, c.y, 16, 3); this.hopV = 6;
      }
      if (E.t > 240) { this.ev = null; this.happy(6, true); this.checkEvolve(); }
    } else if (E.k === 'hatch') {
      if (t0 < 40 && E.t >= 40) this.hatchNow();
      if (E.t > 100) this.ev = null;
    } else if (E.k === 'stars') {
      if (Math.random() < 0.4 * dt) { const w = this.windowRect(); this.fx.stars(w.x + Math.random() * w.w, w.y + Math.random() * w.h, 2, 1.4); }
      if (t0 < 60 && E.t >= 60) { this.giveHearts(3); a.sfx('chime'); }
      if (E.t > 220) this.ev = null;
    }
  }
  afterUnlock(u) {
    const S = this.S;
    if (u.k === 'egg' && S.order.length < MAX_PETS && freeLines(S).length) this.openChooser(freeLines(S));
    if (u.k === 'wall') this.loadThumbs();
    this.layoutItems();
  }
  updateBall(dt) {
    const B = this.ball, a = this.app; if (!B) return;
    B.t += dt;
    const fl = this.footY - 6;
    if (B.ph === 'fly' || B.ph === 'rest') {
      B.vy += 0.35 * dt; B.x += B.vx * dt; B.y += B.vy * dt;
      if (B.y >= fl) { B.y = fl; if (Math.abs(B.vy) > 1.5) { B.vy = -B.vy * 0.5; B.vx *= 0.7; a.sfx('bounce', { v: Math.min(1, Math.abs(B.vy) / 5), size: 0.4 }); } else { B.vy = 0; B.vx *= 0.9; } }
      const s = this.stage; if (B.x < s.x + 10) { B.x = s.x + 10; B.vx = Math.abs(B.vx); } if (B.x > s.x + s.w - 10) { B.x = s.x + s.w - 10; B.vx = -Math.abs(B.vx); }
      if (B.y >= fl && Math.abs(B.vx) < 0.3 && B.ph === 'fly') { B.ph = 'rest'; if (!B.auto || true) this.walkTo = B.x - this.baseX + (B.x > this.footX ? -this.Nf * 0.5 : this.Nf * 0.5); }
      if (B.ph === 'rest' && this.walkTo == null && Math.abs(this.footX - B.x) < this.Nf * 0.9) { B.ph = 'carry'; this.happy(2); a.sfx('pick'); this.walkTo = 0; }
      if (B.ph === 'rest' && this.walkTo == null) this.walkTo = B.x - this.baseX + (B.x > this.footX ? -this.Nf * 0.5 : this.Nf * 0.5);
    } else if (B.ph === 'carry') {
      const m = this.mouthScreen(); B.x = m.x; B.y = m.y + 4;
      if (this.walkTo == null) {
        B.ph = 'done'; this.ball = null; this.happy(4); this.hopV = 4; a.sfx('cheer');
        if (this.P) { this.P.s.fun = clamp100(this.P.s.fun + 20); markPlayed(this.P); }
        const st = this.curStep(); if (st && st.k === 'ball') this.stepDone();
        const it = this.itemR.find((r) => r.kind === 'ball'); if (it && !B.auto) this.parts.push({ k: 'back', kind: 'ball', x: m.x, y: m.y, tx: it.x + it.w / 2, ty: it.y + it.h / 2, life: 0, max: 22 });
      }
    }
    if (B.t > 1200) { this.ball = null; this.walkTo = 0; }
  }
  updateIdle(dt) {
    const busy = this.drag || this.ptr !== null || this.ev || this.wish && this.wish.open || this.sleepPh || this.lightsOff || !this.isPet || this.ball || this.covers || this.toolAnim || this.swap || this.eat || this.flying.length || this.mode === 'bath' || this.night || this.ritual || this.morning || this.pot;
    if (busy) { this.idleT = 0; return; }
    this.idleT += dt;
    if (this.idleT < this.idleNext) return;
    this.idleT = 0; this.idleNext = 900 + Math.random() * 600;
    const opts = ['walk', 'walk', 'toy', 'dance'];
    if (!this.P.dirty && !(this.S.today.ritual.pm)) opts.push('mud');
    if (this.outfit().head) opts.push('hat', 'hat');
    const k = opts[(Math.random() * opts.length) | 0], a = this.app, s = this.stage;
    if (k === 'walk') { this.walkTo = (Math.random() - 0.5) * s.w * 0.5; this.later(() => { if (this.walkTo == null && !this.sleepPh) this.walkTo = 0; }, 3500); }
    else if (k === 'toy') { const x = this.footX + (Math.random() < 0.5 ? -1 : 1) * 30; this.ball = { x, y: this.footY - 10, vx: (x < this.footX ? -1 : 1) * 3, vy: -3, ph: 'fly', t: 0, auto: true }; a.sfx('bounce', { v: 0.4 }); }
    else if (k === 'dance') { this.spin = 0; this.hopV = 5; this.lull = 0; this.lullT = 0; this.lullStop = 8; }
    else if (k === 'mud') { this.puddle = { x: R(s.x + s.w * (Math.random() < 0.5 ? 0.25 : 0.75)), t: 0 }; this.walkTo = this.puddle.x - this.baseX; this.puddleGo = true; }
    else if (k === 'hat') { this.hopV = 6; this.later(() => { if (this.outfit().head) this.popOff('head', false, true); }, 250); }
  }

  // ---------------------------------------------------------------- render helpers
  iconSize() { return clamp(R(this.N * 0.5), 30, 52); }
  drawItemIcon(ctx, kind, cx, cy, size, t, toy) {
    if (kind === 'toy' && toy) { drawMap(ctx, toyKind(toy), cx, cy, size); return; }
    if (kind === 'glasses' || kind === 'shades') { const r = R(size * 0.17); drawGlasses(ctx, [[cx - r - 2, cy], [cx + r + 2, cy]], r, kind === 'shades'); return; }
    if (kind === 'scarf') { drawScarf(ctx, cx, cy - R(size * 0.15), R(size * 0.8)); return; }
    if (kind === 'lamp') { drawLamp(ctx, cx, R(cy + size * 0.45), R(size * 0.9), !this.lightsOff, t); return; }
    if (kind === 'egg') { const c = eggCanvas(this.line.egg, size * 0.9); ctx.drawImage(c, R(cx - c.width / 2), R(cy - c.height / 2)); return; }
    if (kind === 'sun') { disc(ctx, cx, cy, R(size * 0.32) + 1, INK); disc(ctx, cx, cy, R(size * 0.32), '#ffd43b'); for (let i = 0; i < 8; i++) { const an = (i / 8) * 6.283; ctx.fillStyle = '#fcc419'; ctx.fillRect(R(cx + Math.cos(an) * size * 0.44) - 1, R(cy + Math.sin(an) * size * 0.44) - 1, 3, 3); } return; }
    if (kind === 'qmark') { const q = qmark(), k = Math.max(1, Math.floor(size / 18)); ctx.drawImage(q, R(cx - (q.width * k) / 2), R(cy - (q.height * k) / 2), q.width * k, q.height * k); return; }
    drawMap(ctx, kind, cx, cy, size);
  }
  /** layout of the thought-cloud content */
  wishLayout() {
    const w = this.wish; if (!w) return null;
    const ic = this.iconSize(), sm = R(ic * 0.8), arrow = 10, gap = 6;
    const hidden = w.mem && w.memT > 200;
    if (hidden) return { w: ic, h: ic, items: [{ k: 'icon', kind: 'qmark', x: 0, y: 0, s: ic }] };
    const items = []; let x = 0, h = ic;
    w.steps.forEach((st, si) => {
      const done = si < w.idx, curr = si === w.idx, x0 = x;
      const push = (o) => items.push(Object.assign({ done, curr, si }, o));
      if (st.k === 'food') {
        Object.keys(st.need).forEach((kind, j) => {
          if (j) { push({ k: 'plus', x: x + 1, y: R(ic / 2) }); x += 9; }
          const n = st.need[kind], dw = Math.max(ic, n * 13);
          push({ k: 'icon', kind, x: x + R((dw - ic) / 2), y: 0, s: ic });
          if (n > 1 || w.steps.length === 1) { push({ k: 'dots', n, got: st.got[kind] || 0, x: x + R((dw - n * 13) / 2), y: ic + 3 }); h = Math.max(h, ic + 15); }
          x += dw;
        });
      } else if (st.k === 'cook') {
        st.ingr.forEach((ing, j) => { push({ k: 'icon', kind: ing, x, y: R((ic - sm) / 2), s: sm, n: j + 1, cookIdx: j }); x += sm; push({ k: 'arrow', x: x + 1, y: R(ic / 2), small: j < 2 }); x += arrow - (j < 2 ? 4 : 0); });
        push({ k: 'icon', kind: st.dish, x, y: 0, s: ic }); x += ic;
      } else {
        let kind = st.k === 'wear' ? st.item : st.k === 'tool' ? PROBLEM_ICON[st.need] : st.k === 'bath' ? 'bubbleicon' : st.k === 'ball' ? 'ball' : 'toy';
        push({ k: 'icon', kind, toy: st.toy, x, y: 0, s: ic });
        if (st.k === 'find') push({ k: 'icon', kind: 'cushion', x: x + R(ic * 0.45), y: R(ic * 0.5), s: R(ic * 0.55) });
        x += ic;
      }
      if (curr && w.steps.length > 1) items.unshift({ k: 'hl', x: x0 - 3, y: -3, w: x - x0 + 6, h: ic + 6 });
      if (si < w.steps.length - 1) { push({ k: 'arrow', x: x + 3, y: R(ic / 2) }); x += arrow + gap; }
    });
    return { w: x, h, items };
  }
  bubbleBox() {
    const w = this.wish; if (!w || w.vis < 0.5 || this.ev) return null;
    const L = this.wishLayout(); if (!L) return null;
    const pad = 12, bw = L.w + pad * 2, bh = L.h + pad * 2, s = this.stage, hd = this.headScreen();
    let cx = hd.x + bw / 2 + this.Nf * 0.3, cy = hd.y - bh / 2 - 8;
    const top = this.rosterY + this.chip + 10;
    const m = Math.min(16, R(bh * 0.32)) + 8; cx = clamp(cx, s.x + bw / 2 + m, s.x + s.w - bw / 2 - m);
    cy = clamp(cy, top + bh / 2, this.footY - bh / 2 - 10);
    return { x: R(cx - bw / 2), y: R(cy - bh / 2), w: bw, h: bh, L, pad, tx: hd.x, ty: hd.y };
  }
  drawBubble(ctx) {
    const b = this.bubbleBox(); if (!b) return;
    const w = this.wish, t = this.t, vis = w.vis < 1 ? Math.sin(w.vis * Math.PI * 0.5) : 1;
    const wob = this.bubWob > 0 ? R(Math.sin(this.bubWob * 18) * 4 * this.bubWob) : 0;
    const bob = R(Math.sin(t / 22) * 2);
    const x = b.x + wob, y = b.y + bob;
    const glow = !w.open && ((t / 20) | 0) % 2 ? '#fff3bf' : null;
    if (vis < 1) ctx.globalAlpha = vis;
    drawCloud(ctx, x + b.w / 2, y + b.h / 2, b.w, b.h, b.tx, b.ty, { glow });
    const ox = x + b.pad, oy = y + b.pad;
    for (const it of b.L.items) {
      const fade = it.done;
      if (it.k === 'hl') { roundRect(ctx, ox + it.x, oy + it.y, it.w, it.h, 6, '#fff3bf'); continue; }
      if (fade) ctx.globalAlpha = 0.35 * vis;
      if (it.k === 'icon') {
        let cx = ox + it.x + it.s / 2, cy = oy + it.y + it.s / 2;
        if (it.curr && w.steps.length > 1) cy += R(Math.sin(t / 8) * 1.5);
        this.drawItemIcon(ctx, it.kind, R(cx), R(cy), it.s, t, it.toy);
        if (it.cookIdx != null && this.pot && it.cookIdx < this.pot.added.length && it.curr) { ctx.globalAlpha = vis; drawMap(ctx, 'heart', R(cx + it.s * 0.35), R(cy - it.s * 0.35), 8); }
      } else if (it.k === 'dots') {
        for (let i = 0; i < it.n; i++) { const dx = ox + it.x + i * 13 + 6, dy = oy + it.y + 5; disc(ctx, dx, dy, 6, INK); disc(ctx, dx, dy, 5, i < it.got ? '#ff6b6b' : '#ffe3e3'); if (i < it.got) { ctx.fillStyle = '#ffffff'; ctx.fillRect(dx - 1, dy - 2, 1, 1); } }
      } else if (it.k === 'arrow') {
        const ax = ox + it.x, ay = oy + it.y, sz = it.small ? 2 : 4;
        ctx.fillStyle = '#c9b8a8'; for (let i = 0; i <= sz; i++) ctx.fillRect(ax + i, ay - sz + i, 1, (sz - i) * 2 + 1);
      } else if (it.k === 'plus') { ctx.fillStyle = '#c9b8a8'; ctx.fillRect(ox + it.x, oy + it.y - 1, 7, 2); ctx.fillRect(ox + it.x + 3, oy + it.y - 4, 2, 8); }
      if (fade) { ctx.globalAlpha = vis; if (it.k === 'icon') { const cx = ox + it.x + it.s / 2, cy = oy + it.y + it.s / 2; drawMap(ctx, 'check', R(cx + it.s * 0.3), R(cy + it.s * 0.3), 12); } }
      ctx.globalAlpha = vis;
    }
    ctx.globalAlpha = 1;
    // finger hint on a not-yet-opened cloud
    if (!w.open && w.vis >= 1 && ((t / 30) | 0) % 3 === 0) { drawStar(ctx, x + b.w - 4, y + 4, 0.6); }
  }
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
    this.compose(g, 5, 5 + ch - 6 - (s.h + P.pt), true);
    g.fillStyle = INK; g.fillRect(5, 5, cw, 1); g.fillRect(5, 5 + ch, cw, 1); g.fillRect(4, 5, 1, ch + 1); g.fillRect(5 + cw, 5, 1, ch + 1);
    drawMap(g, 'heart', pw - 12, ph - 10, 7); drawMap(g, 'heart', 12, ph - 10, 7);
    return c;
  }
  compose(g, ox, oy, still) {
    const s = this.spr(); if (!s) return;
    const P = this.pads(), F = this.F, sx0 = ox + P.px, sy0 = oy + P.pt;
    const o = this.outfit();
    g.drawImage(s.img, sx0, sy0);
    if (this.mud && this.mudLeft > 0 && this.mud.width === s.w) g.drawImage(this.mud, sx0, sy0);
    let eyes = still ? 'happy' : this.face || (this.blink > 0 ? 'closed' : null);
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
    const mo = still ? null : this.mouth;
    if (mo) {
      const [mx0, my0] = this.mouthPt(s), mx = R(sx0 + mx0), my = R(sy0 + my0);
      const mr = Math.max(2, R(er * 1.1));
      if (mo === 'yawn') { ellipse(g, mx, my + 1, mr + 1, R(mr * 1.5) + 1, INK); ellipse(g, mx, my + 1, mr, R(mr * 1.5), '#a61e4d'); ellipse(g, mx, my + R(mr * 0.9), R(mr * 0.6), R(mr * 0.4), '#ff8fab'); }
      else if (mo === 'munch' && ((this.t / 9) | 0) % 2 === 0) { ellipse(g, mx, my, R(mr * 0.9) + 1, R(mr * 0.6) + 1, INK); ellipse(g, mx, my, R(mr * 0.9), R(mr * 0.6), '#c92a2a'); }
      else if (mo === 'pucker') { disc(g, mx, my, Math.max(2, R(mr * 0.6)) + 1, INK); disc(g, mx, my, Math.max(1, R(mr * 0.6)), '#ff8fab'); g.fillStyle = '#74c0fc'; g.fillRect(mx + R(er * 3), my - R(er * 4), 2, 3); g.fillRect(mx + R(er * 3) - 1, my - R(er * 4) + 1, 1, 1); }
    }
    // cold: rosy blue cheeks
    if (this.cond.cold && !still) for (const [ex, ey] of this.eyes(s)) { g.fillStyle = '#74c0fc'; g.fillRect(R(sx0 + ex) - 2, R(sy0 + ey + er * 2.2), 4, 2); }
    for (const f of this.foam) { const x = R(sx0 + f.x), y = R(sy0 + f.y); disc(g, x, y, f.r + 1, '#74c0fc'); disc(g, x, y, f.r, '#ffffff'); g.fillStyle = '#d0ebff'; g.fillRect(x - 1, y + R(f.r * 0.4), 2, 1); }
    if (o.neck) { const r = this.slotRect('neck'); if (r) drawScarf(g, sx0 + r.cx, sy0 + r.cy, r.nw); }
    if (o.face) { const e = this.eyes(s).map(([x, y]) => [sx0 + x, sy0 + y]); drawGlasses(g, e, Math.max(3, Math.min(R(er * 1.7), R(s.w * 0.075))), o.face === 'shades'); }
    for (const sl of ['ear', 'head']) if (o[sl]) { const r = this.slotRect(sl); if (r) g.drawImage(mapCanvas(o[sl], r.k), sx0 + r.x, sy0 + r.y); }
  }
  drawFriend(ctx) {
    if (this.isEgg) { this.drawEgg(ctx); return; }
    if (this.hiding && this.hiding.ph === 'hidden') return;
    const s = this.spr(); if (!s) { this.drawLoading(ctx); return; }
    if (this.ev && this.ev.k === 'evolve' && this.ev.t < 160) { this.drawEvolve(ctx); return; }
    const P = this.pads(), cw = s.w + P.px * 2, chh = s.h + P.pt + P.pb;
    if (!this.comp || this.comp.width !== cw || this.comp.height !== chh) this.comp = mk(cw, chh);
    const g = this.comp.getContext('2d'); g.imageSmoothingEnabled = false;
    g.clearRect(0, 0, cw, chh);
    this.compose(g, 0, 0);
    const T = this.xf();
    const shw = R(s.w * 0.75 * (1 - this.hop / 120));
    ellipse(ctx, this.footX, T.fy + this.hop + 1, shw, Math.max(3, R(this.Nf * 0.07)), this.dark > 0.5 ? 'rgba(20,10,40,0.25)' : 'rgba(122,78,62,0.18)');
    ctx.save();
    ctx.translate(R(T.fx), R(T.fy));
    ctx.transform(1, 0, T.k, 1, 0, 0);
    ctx.scale(T.sx, T.sy);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(this.comp, -(P.px + s.w / 2), -(P.pt + s.h));
    ctx.restore();
    // tucked blanket
    if (this.tucked) { const c = this.centerScreen(), bw = R(Math.abs(s.w * T.sx) * 1.05), bh = R(s.h * T.sy * 0.42); drawBlanket(ctx, c.x - (bw >> 1), T.fy - bh + 4, bw, bh, this.dark > 0.5); }
    // tool animations over the pet
    if (this.toolAnim) {
      const A = this.toolAnim, c = this.centerScreen(), k = A.t / 70;
      if (A.kind === 'blanket') { const bw = R(Math.abs(s.w * T.sx) * 1.1), bh = R(s.h * T.sy * 0.7 * Math.min(1, k * 3)); drawBlanket(ctx, c.x - (bw >> 1), T.fy - bh + 2, bw, bh, false); }
      else if (A.kind === 'lamp') { const L = this.lampR(); this.fx.sparkle(L.cx, L.y + 10, 1, 10); }
      else this.drawItemIcon(ctx, A.kind, R(c.x + Math.sin(A.t / 5) * this.Nf * 0.6), R(c.y - this.Nf * 0.6 + k * this.Nf * 1.2), R(this.cell * 0.8), this.t);
    }
    // held toy
    if (this.held && this.held.toy) { const c = this.toScreen(s.w * 0.5, s.h * 0.78); drawMap(ctx, toyKind(this.held.toy), R(c.x + Math.sin(this.t / 12) * 3), R(c.y), R(this.iconSize() * 0.8)); }
  }
  drawEgg(ctx) {
    const p = this.P, r = this.eggRect(), ready = eggReady(this.S, p), t = this.t;
    const crack = (this.crack || 0) + (this.ev && this.ev.k === 'hatch' ? 3 : 0);
    let rock = Math.sin(t / 6) * (this.eggRock || 0) * 0.12;
    if (ready && ((t / 90) | 0) % 2 === 0) rock += Math.sin(t / 3) * 0.06;
    if (this.ev && this.ev.k === 'hatch') rock = Math.sin(t / 2) * 0.15;
    if (this.cond.cold) rock += Math.sin(t * 1.1) * 0.03;
    const c = eggCanvas(this.line.egg, r.h, Math.min(3, crack));
    ellipse(ctx, r.x + (r.w >> 1), this.footY + 1, R(r.w * 0.55), 3, 'rgba(122,78,62,0.2)');
    // nest
    ellipse(ctx, r.x + (r.w >> 1), this.footY - 2, R(r.w * 0.7) + 1, R(r.h * 0.12) + 1, INK); ellipse(ctx, r.x + (r.w >> 1), this.footY - 2, R(r.w * 0.7), R(r.h * 0.12), '#e0a96d');
    if (ready) { ctx.globalAlpha = 0.35 + 0.2 * Math.sin(t / 10); ellipse(ctx, r.x + (r.w >> 1), r.y + (r.h >> 1), R(r.w * 0.8), R(r.h * 0.62), '#fff3bf'); ctx.globalAlpha = 1; }
    ctx.save(); ctx.translate(r.x + (r.w >> 1), this.footY - 2); ctx.transform(1, 0, rock, 1, 0, 0);
    ctx.drawImage(c, -(c.width >> 1), -c.height + 4);
    ctx.restore();
    if (this.cond.eggDirty) { for (let i = 0; i < 5; i++) disc(ctx, r.x + r.w * (0.25 + ((i * 37) % 50) / 100), r.y + r.h * (0.3 + ((i * 23) % 50) / 100), 3, '#9c6b3c'); }
    if (this.tucked || (this.toolAnim && this.toolAnim.kind === 'blanket')) drawBlanket(ctx, r.x - 6, r.y + R(r.h * 0.45), r.w + 12, R(r.h * 0.5), false);
    if (this.toolAnim && this.toolAnim.kind !== 'blanket') { const A = this.toolAnim; this.drawItemIcon(ctx, A.kind, R(r.x + r.w / 2 + Math.sin(A.t / 5) * r.w * 0.5), R(r.y + r.h * 0.2 + (A.t / 70) * r.h * 0.6), R(this.cell * 0.7), t); }
    // hatch hint: tap marks
    if (ready && !this.ev && ((t / 24) | 0) % 2) { drawStar(ctx, r.x - 4, r.y + 8, 0.6); drawStar(ctx, r.x + r.w + 4, r.y + 20, 0.6, '#ffc9de'); }
  }
  drawEvolve(ctx) {
    const E = this.ev, p = this.P, ln = LINES[p.line];
    const a = pixelSprite(ln.forms[E.to - 1], R(this.N * STAGE_K[E.to - 1]) & ~1), b = pixelSprite(ln.forms[E.to], R(this.N * STAGE_K[E.to]) & ~1);
    const t = E.t;
    const period = Math.max(4, 30 - t * 0.17);
    const showB = t > 30 && ((t / period) | 0) % 2 === 1;
    const sp = showB && b ? b : a; if (!sp) return;
    const W2 = sp.w * 2, H2 = sp.h * 2, x = this.footX - (W2 >> 1), y = this.footY - H2;
    ctx.globalAlpha = 0.35; disc(ctx, this.footX, this.footY - H2 / 2, R(Math.max(W2, H2) * 0.6 + Math.sin(t / 6) * 4), '#fff3bf'); ctx.globalAlpha = 1;
    if (t < 30) { ctx.drawImage(sp.img, x, y, W2, H2); ctx.globalAlpha = t / 30; ctx.drawImage(whiteSil(sp), x, y, W2, H2); ctx.globalAlpha = 1; }
    else ctx.drawImage(whiteSil(sp), x, y, W2, H2);
    if (((t / 5) | 0) % 2) this.fx.sparkle(this.footX + (Math.random() - 0.5) * W2, y + Math.random() * H2, 1, 4);
  }
  drawLoading(ctx) { const t = this.t; for (let i = 0; i < 3; i++) disc(ctx, this.footX - 14 + i * 14, this.footY - 40 - R(Math.max(0, Math.sin(t / 8 - i)) * 6), 4, [PAL.pink, PAL.yellow, PAL.blue][i]); }
  drawPart(ctx, p) {
    const x = R(p.x), y = R(p.y), k = p.life / p.max;
    switch (p.k) {
      case 'crumb': case 'mud': case 'shell': ctx.fillStyle = INK; ctx.fillRect(x - 1, y - 1, 4, 4); ctx.fillStyle = p.c; ctx.fillRect(x, y, 2, 2); break;
      case 'drop': ctx.fillStyle = '#1c7ed6'; ctx.fillRect(x, y - 1, 2, 4); ctx.fillStyle = '#a5d8ff'; ctx.fillRect(x, y, 1, 2); break;
      case 'pop': { const r = 2 + R(k * 5); ctx.fillStyle = p.c || '#ffffff'; ctx.fillRect(x - r, y, 2, 1); ctx.fillRect(x + r - 1, y, 2, 1); ctx.fillRect(x, y - r, 1, 2); ctx.fillRect(x, y + r - 1, 1, 2); break; }
      case 'zz': { const sc = k < 0.5 ? 2 : 1; ctx.globalAlpha = k > 0.7 ? (1 - k) / 0.3 : 1; ctx.drawImage(mapCanvas('zz', sc), x, y); ctx.globalAlpha = 1; break; }
      case 'note': { ctx.globalAlpha = k > 0.7 ? (1 - k) / 0.3 : 1; ctx.drawImage(mapCanvas('note', 2), x - 7, y - 8); ctx.globalAlpha = 1; break; }
      case 'snow': { ctx.globalAlpha = k > 0.8 ? (1 - k) / 0.2 : 1; ctx.drawImage(mapCanvas('snow', 1), x - 5, y - 5); ctx.globalAlpha = 1; break; }
      case 'q': { ctx.globalAlpha = k > 0.7 ? (1 - k) / 0.3 : 1; ctx.drawImage(qmark(), x - 7, y - 9); ctx.globalAlpha = 1; break; }
      case 'acc': this.drawItemIcon(ctx, p.kind, x, y, R(this.cell * 0.55), this.t); break;
      case 'back': { const e = Math.min(1, k); this.drawItemIcon(ctx, p.kind, R(p.x + (p.tx - p.x) * e), R(p.y + (p.ty - p.y) * e), R(this.cell * 0.6), this.t, p.toy); break; }
    }
  }
  drawTummy(ctx) {
    if (!this.spr() || (this.wish && this.curStep() && this.curStep().k === 'food')) return;
    const n = TUMMY_MAX, hs = 11, g = 3, w = n * hs + (n - 1) * g + 10, h = hs + 8;
    const x = R(this.footX - w / 2), y = Math.min(this.stage.y + this.stage.h - h - 2, this.footY + 4);
    drawPanel(ctx, x, y, w, h, { color: '#fff9ee', r: 6, shadow: false });
    for (let i = 0; i < n; i++) {
      const on = i < this.tummy, cx = x + 5 + i * (hs + g) + (hs >> 1), cy = y + (h >> 1);
      const c = mapCanvas('heart', 2, on ? null : '#e9d8c8');
      ctx.drawImage(c, cx - (c.width >> 1), cy - (c.height >> 1));
    }
  }
  drawPhotos(ctx) {
    const st = this.stage;
    if (this.photo && this.photo.img) {
      const p = this.photo, img = p.img;
      const big = Math.max(1, Math.floor(Math.min(st.w * 0.8 / img.width, st.h * 0.8 / img.height)));
      const corner = this.photoCorner(img);
      if (p.t < 70) { const k = big, x = R(st.x + st.w / 2 - (img.width * k) / 2), y = R(st.y + st.h / 2 - (img.height * k) / 2 + (p.t < 12 ? (12 - p.t) * 3 : 0)); roundRect(ctx, x + 3, y + 4, img.width * k, img.height * k, 2, 'rgba(74,44,42,0.25)'); ctx.drawImage(img, x, y, img.width * k, img.height * k); }
      else { const e = Math.min(1, (p.t - 70) / 40), q = e * e * (3 - 2 * e), w0 = img.width * big, ww = w0 + (corner.w - w0) * q, hh = (ww / img.width) * img.height; const sx = st.x + st.w / 2 - w0 / 2, sy = st.y + st.h / 2 - (img.height * big) / 2; ctx.drawImage(img, R(sx + (corner.x - sx) * q), R(sy + (corner.y - sy) * q), R(ww), R(hh)); }
    }
    if (this.lastPhoto && this.lastPhoto.img) {
      const img = this.lastPhoto.img, r = this.photoCorner(img); this.lastPhoto.r = r;
      const wg = this.lastPhoto.wig > 0 ? R(Math.sin(this.lastPhoto.wig * 12) * 2) : 0;
      roundRect(ctx, r.x + 2, r.y + 3, r.w, r.h, 2, 'rgba(74,44,42,0.22)');
      ctx.drawImage(img, r.x + wg, r.y - (wg ? 2 : 0), r.w, r.h);
    }
  }
  photoCorner(img) { const st = this.stage, w = clamp(R(st.w * 0.14), 28, 52), h = R((w / img.width) * img.height); return { x: st.x + 6, y: R(this.footY - h + 4), w, h }; }

  // ---------------------------------------------------------------- draw
  draw(ctx) {
    const a = this.app, W = a.W, H = a.H, t = this.t, st = this.stage, S = this.S;
    ctx.drawImage(roomBg(W, H, this.floorY, false), 0, 0);
    if (this.dark > 0.02) { ctx.globalAlpha = Math.min(1, this.dark); ctx.drawImage(roomBg(W, H, this.floorY, true), 0, 0); ctx.globalAlpha = 1; }
    const nightSky = this.dark > 0.5 && !(this.morning && this.morning.ph === 'closed');
    const wr = this.windowRect();
    if (this.floorY - wr.y > wr.h + 24) {
      if (this.morning && this.morning.ph === 'closed' && ((t / 20) | 0) % 2) roundRect(ctx, wr.x - 8, wr.y - 8, wr.w + 16, wr.h + 16, 8, '#fff3bf');
      drawWindow(ctx, wr.x, wr.y, wr.w, wr.h, nightSky, t, this.curtain);
      if (this.morning && this.morning.ph === 'opening') { ctx.globalAlpha = 0.25 * (1 - this.curtain); ctx.fillStyle = '#fff3bf'; ctx.beginPath(); ctx.moveTo(wr.x, wr.y + wr.h); ctx.lineTo(wr.x + wr.w, wr.y + wr.h); ctx.lineTo(wr.x + wr.w + 60, this.footY); ctx.lineTo(wr.x + 20, this.footY); ctx.fill(); ctx.globalAlpha = 1; }
    }
    if (this.choose) { this.drawChooser(ctx); this.drawTop(ctx); this.fx.draw(ctx); return; }
    // picture wall
    if (has(S, 'wall')) { const fr = this.frameRects(); fr.forEach((r, i) => { if (this.thumbs[i] || i === 0) { drawFrame(ctx, r.x, r.y, r.w, r.h, this.thumbs[i] || null, ['#c08a52', '#ff8fab', '#74c0fc', '#69db7c'][i % 4]); if (!this.thumbs[i]) drawMap(ctx, 'heart', r.x + (r.w >> 1), r.y + (r.h >> 1), 10); } }); }
    // furniture
    const night = this.dark > 0.5;
    if (has(S, 'bed')) drawBed(ctx, this.bedX(), this.footY + 2, this.bedW(), night);
    if (has(S, 'rug') && !this.inBed()) drawRug(ctx, this.footX, this.footY + 2, R(this.Nf * 0.95), R(this.Nf * 0.18), night);
    if (has(S, 'plant')) drawMap(ctx, 'plant', R(st.x + st.w * 0.9), this.floorY - R(this.N * 0.12), R(this.N * 0.55));
    if (has(S, 'toybox')) drawMap(ctx, 'box', R(st.x + st.w * 0.7), this.floorY - 2, R(this.N * 0.45));
    if (this.showLamp()) { const L = this.lampR(); const on = !this.lightsOff && !(this.cond.dark && !(this.toolAnim && this.toolAnim.kind === 'lamp')); if (this.cond.dark && ((t / 15) | 0) % 2) roundRect(ctx, L.x - 4, L.y - 4, L.w + 8, L.h + 8, 6, 'rgba(255,243,191,0.6)'); drawLamp(ctx, L.cx, L.foot, L.h, on, t); }
    if (this.puddle) { const pw = R(this.N * 0.7); ellipse(ctx, this.puddle.x, this.footY + 2, pw + 1, R(pw * 0.22) + 1, INK); ellipse(ctx, this.puddle.x, this.footY + 2, pw, R(pw * 0.22), '#9c6b3c'); ellipse(ctx, this.puddle.x - 4, this.footY + 1, R(pw * 0.5), R(pw * 0.08), '#c08a52'); }
    if (this.pot) this.drawPot(ctx);
    if (this.gift) this.drawGift(ctx);
    // covers behind / pet / covers in front
    this.drawFriend(ctx);
    if (this.covers) this.drawCovers(ctx);
    if (this.floorAcc) { const f = this.floorAcc, bob = f.land ? R(Math.sin(t / 10) * 1) : 0; this.drawItemIcon(ctx, f.kind, R(f.x), R(f.y) + bob, R(this.cell * 0.6), t); if (f.land && ((t / 20) | 0) % 2) drawStar(ctx, R(f.x + this.cell * 0.3), R(f.y - 10), 0.6); }
    if (this.ball) { const B = this.ball; const sp = B.ph === 'rest' ? 0 : R(B.x / 6) % 2; drawMap(ctx, 'ball', R(B.x), R(B.y) - sp, R(this.iconSize() * 0.55)); }
    if (this.mode === 'feed' && this.isPet && !this.sleepPh) this.drawTummy(ctx);
    // flying things
    for (const f of this.flying) {
      const k = Math.min(1, f.t / f.dur);
      let tg;
      if (f.toPet || f.it.toy || f.it.tool2 || f.it.kind === 'blanket') tg = this.centerScreen();
      else if (f.it.ingr) { const pr = this.potRect(); tg = { x: pr.x + pr.w / 2, y: pr.y }; }
      else if (f.it.acc && this.spr()) { const r = this.slotRect(f.it.acc.slot, f.kind) || { x: 0, y: 0, w: 0, h: 0 }; tg = this.toScreen(r.x + r.w / 2, r.y + r.h / 2); }
      else if (f.it.kind === 'mud') tg = this.centerScreen();
      else tg = this.mouthScreen();
      const x = f.x0 + (tg.x - f.x0) * k, y = f.y0 + (tg.y - f.y0) * k - Math.sin(k * Math.PI) * 40;
      this.drawItemIcon(ctx, f.it.kind === 'dish' ? f.it.dish : f.kind, R(x), R(y), R(this.cell * (0.62 - 0.2 * k)), t, f.it.toy);
    }
    for (const p of this.parts) this.drawPart(ctx, p);
    if (this.dark > 0.02) {
      ctx.globalAlpha = this.dark * 0.26; ctx.fillStyle = '#1b1040'; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1;
      for (const p of this.parts) if (p.k === 'zz' || p.k === 'note') this.drawPart(ctx, p);
      if (this.showLamp() && this.cond.dark) { const L = this.lampR(); drawLamp(ctx, L.cx, L.foot, L.h, false, t); }
    }
    this.drawBubble(ctx);
    if (this.tomorrow > 0) this.drawTomorrow(ctx);
    this.drawPhotos(ctx);
    this.drawRitual(ctx);
    this.drawTop(ctx);
    if (!this.modesHidden()) this.drawModes(ctx);
    this.drawTray(ctx);
    const d = this.drag;
    if (d && d.moved && !d.onBody) this.drawItemIcon(ctx, d.it.kind, R(d.x), R(d.y - (d.it.tool ? 0 : 10)), R(this.cell * (d.it.tool ? 0.9 : 0.7)), t, d.it.toy);
    else if (d && d.onBody) this.drawItemIcon(ctx, d.it.kind, R(d.x), R(d.y), R(this.cell * 0.8), t);
    for (const h of this.hearts) { if (h.t < 0) continue; const k = Math.min(1, h.t / 40), e = k * k * (3 - 2 * k); ctx.drawImage(mapCanvas('heart', 2), R(h.x0 + (h.x1 - h.x0) * e) - 7, R(h.y0 + (h.y1 - h.y0) * e - Math.sin(k * Math.PI) * 40) - 6); }
    this.fx.draw(ctx);
    if (this.flash > 0) { ctx.globalAlpha = this.flash; ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; }
    if (this.ev && this.ev.k === 'unlock') this.drawUnlock(ctx);
    if (this.zoom) this.drawZoom(ctx);
    this.badge.draw(ctx);
    this.drawReset(ctx);
  }
  drawTop(ctx) {
    const t = this.t, S = this.S;
    // my pets
    for (const c of this.rosterLayout()) {
      const sel = !!c.k && c.k === S.active;
      const wg = c.ghost && this.chipWig > 0 ? R(Math.sin(this.chipWig * 20) * 2) : 0;
      const bob = sel ? R(Math.sin(t / 14) * 1) : 0, x = c.x + wg, y = c.y + bob;
      if (sel) roundRect(ctx, x - 3, y - 3, c.w + 6, c.h + 6, 9, '#ffd43b');
      drawPanel(ctx, x, y, c.w, c.h, { color: c.ghost ? '#efe3d3' : sel ? '#fff9db' : '#ffffff', r: 7, shadow: !sel });
      if (c.ghost) {
        const nu = nextUnlock(S); let k = 0; if (nu) { k = clamp((S.totalHearts - (nu.at - 10)) / 10, 0, 1); }
        ctx.globalAlpha = 0.35; const eg = eggCanvas({ base: '#ffffff', dark: '#dee2e6', pat: 'spots', pc: '#ced4da' }, c.h - 12); ctx.drawImage(eg, R(x + (c.w - eg.width) / 2), R(y + (c.h - eg.height) / 2)); ctx.globalAlpha = 1;
        ctx.drawImage(qmark(), R(x + c.w / 2 - 7), R(y + c.h / 2 - 9));
        void k;
        continue;
      }
      const p = S.pets[c.k];
      if (p.stage < 0) { const eg = eggCanvas(LINES[p.line].egg, c.h - 10, 0); ctx.drawImage(eg, R(x + (c.w - eg.width) / 2), R(y + (c.h - eg.height) / 2)); if (eggReady(S, p) && ((t / 12) | 0) % 2) drawStar(ctx, x + c.w - 4, y + 4, 0.6); }
      else { const sp = pixelSprite(formOf(p), this.chipN); if (sp) ctx.drawImage(sp.img, R(x + (c.w - sp.w) / 2), R(y + (c.h - sp.h) / 2 - 1)); else prepare(formOf(p), [this.chipN]); }
    }
    if (this.choose) return;
    // heart jar + next form
    const p = this.P; if (!p) return;
    const j = this.jarRect(), pop = this.jarPop > 0 ? R(Math.sin(this.jarPop * Math.PI) * 2) : 0;
    const k = evoProgress(p), stage = p.stage;
    const evo = stage >= 0 && stage < 2 ? EVO[stage] : null;
    const fullH = evo && p.hearts >= evo.hearts;
    drawJar(ctx, j.x - pop, j.y - pop, j.w + pop * 2, j.h + pop * 2, k, t, fullH || (stage < 0 && eggReady(S, p)));
    const nr = this.nextFormRect();
    drawPanel(ctx, nr.x, nr.y, nr.w, nr.h, { color: '#fff9ee', r: 7, shadow: false });
    const nid = stage < 0 ? LINES[p.line].forms[0] : stage < 2 ? LINES[p.line].forms[stage + 1] : formOf(p);
    const nsp = pixelSprite(nid, this.chipN);
    if (nsp) ctx.drawImage(stage >= 2 ? nsp.img : nsp.sil, R(nr.x + (nr.w - nsp.w) / 2), R(nr.y + (nr.h - nsp.h) / 2 - 1)); else prepare(nid, [this.chipN]);
    if (stage >= 2) drawMap(ctx, 'crown', nr.x + nr.w - 6, nr.y + 4, 12);
    // play-days dots under the jar (evolution also needs N different days)
    if (evo) {
      const n = evo.days, got = Math.min(n, p.pd || 0), dw = 5, tw = n * dw + (n - 1) * 2, dx0 = R(j.x + j.w / 2 + nr.w / 2 + 2 - tw / 2), dy = j.y + j.h + 4;
      for (let i = 0; i < n; i++) { ctx.fillStyle = INK; ctx.fillRect(dx0 + i * (dw + 2) - 1, dy - 1, dw + 2, dw + 2); ctx.fillStyle = i < got ? '#ffd43b' : '#ffffff'; ctx.fillRect(dx0 + i * (dw + 2), dy, dw, dw); }
    }
  }
  drawModes(ctx) {
    const t = this.t;
    MODES.forEach((m, i) => {
      const r = this.modeR[i], on = m === this.mode && !this.special;
      const col = MODE_COL[m];
      const press = this.press.mode === i ? 1 : on ? 0.55 : 0;
      const pop = this.modeAnim[i] > 0 ? R(Math.sin(this.modeAnim[i] * Math.PI) * 3) : 0;
      const st = this.curStep(), wishHere = st && !this.wish.open && STEP_MODE[st.k] === m && !on;
      const rit = this.ritualStep(), ritHere = rit && ((rit === 'bath' && m === 'bath') || (rit === 'nightcap' && m === 'dress') || ((rit === 'blanket' || rit === 'lamp') && m === 'sleep')) && !on;
      const call = wishHere || ritHere || (this.bathCall && m === 'bath' && !on) ? R(Math.abs(Math.sin(t / 10)) * 3) : 0;
      const inner = drawTile(ctx, r.x - pop, r.y - pop - call, r.w + pop * 2, r.h + pop, { color: on ? col : tint(col, 0.35), press, hl: on || !!call });
      drawModeIcon(ctx, m, R(inner.x + inner.w / 2), R(inner.y + inner.h / 2), R(Math.min(inner.w, inner.h) * 0.92), t);
    });
  }
  drawTray(ctx) {
    const t = this.t, k = this.itemPop, e = k < 1 ? Math.sin(k * Math.PI * 0.5) * (1 + 0.15 * Math.sin(k * Math.PI)) : 1;
    const o = this.mode === 'dress' && !this.special ? this.outfit() : null;
    this.itemR.forEach((it, i) => {
      if (k < 1 && k * 1.6 < i * 0.12) return;
      const press = this.press.item === i ? 1 : 0;
      const sel = it.tool && this.tool === it.kind;
      const worn = o && it.acc && o[it.acc.slot] === it.kind;
      const right = this.isRight(it) && ((t / 10) | 0) % 2 === 0;
      const dragging = this.drag && this.drag.i === i && this.drag.moved && !it.tool;
      const bob = (sel && this.toolBounce > 0 ? R(Math.sin(this.toolBounce * Math.PI * 3) * 4) : 0) + (right ? 2 : 0);
      const sc = Math.max(0.3, e);
      const w = R(it.w * sc), h = R(it.h * sc), x = R(it.x + (it.w - w) / 2), y = R(it.y + (it.h - h) / 2) - bob;
      const inner = drawTile(ctx, x, y, w, h, { color: right ? '#fff3bf' : sel ? '#fff3bf' : worn ? '#d3f9d8' : '#ffffff', press, hl: sel || right });
      if (dragging || (it.kind === 'ball' && this.ball)) ctx.globalAlpha = 0.3;
      this.drawItemIcon(ctx, it.peek ? 'cushion' : it.kind, R(inner.x + inner.w / 2), R(inner.y + inner.h / 2 + (it.kind === 'lamp' ? 2 : 0)), R(Math.min(inner.w, inner.h) * 0.92), t, it.toy);
      if (it.peek) { ctx.drawImage(qmark(), R(inner.x + inner.w - 12), R(inner.y)); }
      ctx.globalAlpha = 1;
      if (worn) { const c = mapCanvas('heart', 1); ctx.drawImage(c, x + w - c.width - 4, y + 4); }
    });
  }
  drawCovers(ctx) {
    const C = this.covers, t = this.t;
    for (const c of C.list) {
      const r = this.coverRect(c), base = this.footY;
      // what's underneath (seen when lifted)
      if (c.lift > 2) { if (c.has && !C.peek && !C.found) drawMap(ctx, toyKind(C.toy), r.x + (r.w >> 1), base - R(this.iconSize() * 0.3), R(this.iconSize() * 0.6)); else if (!c.has) { ctx.fillStyle = 'rgba(122,78,62,0.18)'; ellipse(ctx, r.x + (r.w >> 1), base, R(r.w * 0.4), 2, ctx.fillStyle); } }
      if (c.glow && ((t / 10) | 0) % 2) roundRect(ctx, r.x - 4, r.y - 4, r.w + 8, r.h + 8, 8, '#fff3bf');
      const wob = C.peek && this.hiding && this.hiding.ph === 'hidden' && c.has && ((t / 50) | 0) % 3 === 0 ? R(Math.sin(t / 2) * 1.5) : 0;
      drawMap(ctx, c.kind, r.x + (r.w >> 1) + wob, r.y + (r.h >> 1), r.w);
      if (C.peek && c.has && this.hiding && this.hiding.ph === 'hidden' && ((t / 70) | 0) % 2) { const sp = this.spr(); if (sp) { ctx.drawImage(sp.img, 0, 0, sp.w, R(sp.h * 0.3), r.x + (r.w >> 1) - sp.w * 0.5, r.y - R(sp.h * 0.3) + 6, sp.w, R(sp.h * 0.3)); } }
    }
  }
  drawPot(ctx) {
    const P = this.pot, r = this.potRect(), t = this.t;
    const pop = P.pop > 0 ? R(Math.sin(P.pop * Math.PI) * 3) : 0; P.pop = Math.max(0, (P.pop || 0) - 0.06);
    // stove flame
    for (let i = 0; i < 3; i++) { const fx = r.x + R(r.w * (0.3 + i * 0.2)), fh = 4 + ((t / 4 + i) | 0) % 3; ctx.fillStyle = '#ff922b'; ctx.fillRect(fx, r.y + r.h - 1, 3, fh); ctx.fillStyle = '#ffd43b'; ctx.fillRect(fx + 1, r.y + r.h, 1, fh - 2); }
    drawMap(ctx, 'pot', r.x + (r.w >> 1), r.y + (r.h >> 1) - pop, r.w);
    // contents
    const n = P.added.length;
    if (n) { const cols = P.added.map((k) => FOOD_COL[k] || (k === 'flour' ? '#fff9ee' : k === 'eggf' ? '#ffe066' : '#ffffff')); ctx.fillStyle = cols[n - 1]; ctx.fillRect(r.x + R(r.w * 0.15), r.y + R(r.h * 0.2) - pop, R(r.w * 0.7), 3); for (let i = 0; i < 4; i++) if (((t / 9 + i) | 0) % 3 === 0) disc(ctx, r.x + R(r.w * (0.25 + i * 0.17)), r.y + R(r.h * 0.12) - pop, 2, '#ffffff'); }
    // spoon (stir hint)
    if (n >= 3 && !P.dish) { const an = (P.stir || 0) * 2 + t / 10; drawMap(ctx, 'spoon', R(r.x + r.w / 2 + Math.cos(an) * r.w * 0.2), R(r.y - 6 + Math.sin(an) * 3), 16); if (((t / 15) | 0) % 2) drawStar(ctx, r.x + r.w + 4, r.y - 4, 0.6); }
    // added ingredients shown as little icons above
    P.added.forEach((k, i) => this.drawItemIcon(ctx, k, r.x + 8 + i * 16, r.y - 18, 14, t));
  }
  drawGift(ctx) {
    const g = this.gift, r = this.giftRect(), t = this.t;
    if (g.open >= 0) { const k = g.open / 80; ctx.globalAlpha = Math.max(0, 1 - k); drawMap(ctx, 'gift', r.x + (r.w >> 1), R(r.y + r.h / 2 - k * 30), r.w); ctx.globalAlpha = 1; return; }
    const bob = ((t / 40) | 0) % 3 === 0 ? R(Math.abs(Math.sin(t / 4)) * 4) : 0;
    drawMap(ctx, 'gift', r.x + (r.w >> 1), r.y + (r.h >> 1) - bob, r.w);
    if (((t / 16) | 0) % 2) drawStar(ctx, r.x + r.w, r.y, 0.6);
  }
  drawRitual(ctx) {
    const rs = this.ritualRects(); if (!rs) return;
    const r = this.ritual, t = this.t;
    const x0 = rs[0].x - 6, w = rs[rs.length - 1].x + rs[0].w - rs[0].x + 12;
    drawPanel(ctx, x0, rs[0].y - 5, w, rs[0].h + 10, { color: '#fff9ee', r: 9, shadow: false });
    rs.forEach((q, i) => {
      const done = i < r.idx, cur = i === r.idx;
      const kind = q.k === 'bath' ? 'bubbleicon' : q.k === 'nightcap' ? 'nightcap' : q.k === 'blanket' ? 'blanket' : 'lamp';
      if (cur) roundRect(ctx, q.x - 2, q.y - 2 - R(Math.abs(Math.sin(t / 10)) * 2), q.w + 4, q.h + 4, 6, '#ffd43b');
      if (done) ctx.globalAlpha = 0.45;
      this.drawItemIcon(ctx, kind, q.x + (q.w >> 1), q.y + (q.h >> 1) - (cur ? R(Math.abs(Math.sin(t / 10)) * 2) : 0), R(q.w * 0.85), t);
      ctx.globalAlpha = 1;
      if (done) drawMap(ctx, 'check', q.x + q.w - 4, q.y + q.h - 4, 12);
    });
    drawMap(ctx, 'moon', x0 + w + 10, rs[0].y + (rs[0].h >> 1), 16);
  }
  drawTomorrow(ctx) {
    const hd = this.headScreen(), k = this.tomorrow, w = 70, h = 34;
    ctx.globalAlpha = Math.min(1, k * 4);
    const cx = clamp(hd.x + 40, this.stage.x + w / 2 + 8, this.stage.x + this.stage.w - w / 2 - 8), cy = Math.max(this.rosterY + this.chip + 30, hd.y - 30);
    drawCloud(ctx, cx, cy, w, h, hd.x, hd.y, {});
    drawMap(ctx, 'moon', R(cx - 18), R(cy), 22); ctx.fillStyle = '#c9b8a8'; for (let i = 0; i <= 3; i++) ctx.fillRect(R(cx) - 2 + i, R(cy) - 3 + i, 1, (3 - i) * 2 + 1);
    this.drawItemIcon(ctx, 'sun', R(cx + 18), R(cy), 26, this.t);
    ctx.globalAlpha = 1;
  }
  drawUnlock(ctx) {
    const E = this.ev, a = this.app, W = a.W, H = a.H, t = E.t;
    const k = Math.min(1, t / 20);
    ctx.globalAlpha = 0.45 * k; ctx.fillStyle = '#2b1d3a'; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1;
    const sz = R(Math.min(W, H) * 0.42), x = R(W / 2 - sz / 2), y = R(H / 2 - sz / 2 + (1 - k) * 40);
    // rays
    for (let i = 0; i < 12; i++) { const an = (i / 12) * 6.283 + t / 60; ctx.fillStyle = i % 2 ? '#fff3bf' : '#ffe066'; for (let r = sz * 0.55; r < sz * 0.85; r += 3) ctx.fillRect(R(W / 2 + Math.cos(an) * r), R(H / 2 + Math.sin(an) * r), 3, 3); }
    drawPanel(ctx, x, y, sz, sz, { color: '#fff9ee', r: 14 });
    const cx = W / 2, cy = y + sz / 2, isz = R(sz * 0.62), u = E.u.k, bob = R(Math.sin(t / 10) * 3);
    if (u === 'bed') drawBed(ctx, cx, cy + isz * 0.25 + bob, isz, false);
    else if (u === 'rug') drawRug(ctx, cx, cy + bob, R(isz * 0.45), R(isz * 0.2), false);
    else if (u === 'wall') drawFrame(ctx, cx - isz * 0.35, cy - isz * 0.4 + bob, isz * 0.7, isz * 0.8, this.thumbs[0] || null, '#ff8fab');
    else if (u === 'egg') { const fl = freeLines(this.S); const eg = eggCanvas(fl.length ? LINES[fl[0]].egg : this.line.egg, isz); ctx.drawImage(eg, R(cx - eg.width / 2), R(cy - eg.height / 2) + bob); }
    else { const kind = u === 'hats' ? 'hat' : u === 'toybox' ? 'box' : u; this.drawItemIcon(ctx, kind, R(cx), R(cy) + bob, isz, t); }
    if (((t / 8) | 0) % 2) { drawStar(ctx, x + 10, y + 10, 0.6); drawStar(ctx, x + sz - 10, y + sz - 12, 0.6, '#ffc9de'); }
  }
  drawZoom(ctx) {
    const a = this.app, W = a.W, H = a.H, img = this.zoom.img;
    ctx.globalAlpha = 0.5; ctx.fillStyle = '#2b1d3a'; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1;
    const k = Math.max(1, Math.floor(Math.min((W * 0.7) / img.width, (H * 0.7) / img.height))), w = img.width * k + 20, h = img.height * k + 20;
    drawFrame(ctx, W / 2 - w / 2, H / 2 - h / 2, w, h, null, '#c08a52');
    ctx.drawImage(img, R(W / 2 - (img.width * k) / 2), R(H / 2 - (img.height * k) / 2), img.width * k, img.height * k);
  }
  drawChooser(ctx) {
    const C = this.choose, t = this.t, s = this.stage;
    // cushion
    const cy = C.rects[0].y + C.eh;
    roundRect(ctx, s.x + 10, cy - 8, s.w - 20, 22, 10, INK); roundRect(ctx, s.x + 11, cy - 7, s.w - 22, 20, 9, '#ffa8c5'); ctx.fillStyle = '#ffc9de'; ctx.fillRect(s.x + 20, cy - 5, s.w - 40, 2);
    C.rects.forEach((r, i) => {
      const sel = C.sel === i, other = C.sel >= 0 && !sel;
      const bob = R(Math.sin(t / 14 + i * 1.3) * 2), rk = Math.sin(t / 7 + i) * (sel ? 0.12 : 0.03);
      let y = r.y + bob, x = r.x;
      if (sel) { const k = Math.min(1, C.selT / 50); y -= R(Math.sin(k * Math.PI) * 30); }
      if (other) ctx.globalAlpha = Math.max(0, 1 - C.selT / 30);
      if (sel && ((t / 6) | 0) % 2) roundRect(ctx, x - 6, y - 6, r.w + 12, r.h + 12, 12, '#fff3bf');
      const eg = eggCanvas(LINES[r.line].egg, r.h);
      ctx.save(); ctx.translate(x + (r.w >> 1), y + r.h); ctx.transform(1, 0, rk, 1, 0, 0); ctx.drawImage(eg, -(eg.width >> 1), -eg.height + 2); ctx.restore();
      ctx.globalAlpha = 1;
    });
    if (C.sel < 0 && ((t / 30) | 0) % 2) { const r = C.rects[((t / 60) | 0) % C.rects.length]; drawStar(ctx, r.x + r.w, r.y, 0.6); }
  }

  // ---------- parent reset (button right of HOME, two-step confirm) ----------
  resetRect() { const h = this.app.chrome.home; return { x: h.x + h.w + 6, y: h.y, w: 26, h: 26 }; }
  resetDlg() {
    const W = this.app.W, H = this.app.H, pw = Math.min(W - 20, 200), ph = 116;
    const x = Math.round((W - pw) / 2), y = Math.round((H - ph) / 2), b = 40;
    return { x, y, w: pw, h: ph, no: { x: x + 24, y: y + ph - b - 12, w: b, h: b }, yes: { x: x + pw - 24 - b, y: y + ph - b - 12, w: b, h: b } };
  }
  resetInput(events) {
    const inR = (r, e, p = 0) => e.x >= r.x - p && e.x <= r.x + r.w + p && e.y >= r.y - p && e.y <= r.y + r.h + p;
    const out = [];
    for (const e of events) {
      if (this.confirmReset) {
        if (e.t === 'down') this.rsDown = e;
        if (e.t === 'up' && this.rsDown) {
          const d = this.resetDlg();
          if (inR(d.yes, e, 6) && inR(d.yes, this.rsDown, 6)) { this.doReset(); return []; }
          if (inR(d.no, e, 6) || !inR(d, e)) { this.confirmReset = false; this.app.sfx('tap'); }
          this.rsDown = null;
        }
        continue; // modal: swallow everything
      }
      if (e.t === 'down' && inR(this.resetRect(), e, 2)) { this.rsPress = e.id ?? 'x'; continue; }
      if ((e.t === 'up' || e.t === 'cancel') && this.rsPress !== undefined && this.rsPress !== null && (e.id ?? 'x') === this.rsPress) {
        this.rsPress = null;
        if (e.t === 'up' && inR(this.resetRect(), e, 8)) { this.confirmReset = true; this.rsDown = null; this.app.sfx('tap'); }
        continue;
      }
      if (e.t === 'move' && this.rsPress != null && (e.id ?? 'x') === this.rsPress) continue;
      out.push(e);
    }
    return this.confirmReset ? [] : out;
  }
  doReset() {
    const a = this.app;
    saveProgress(a, 'care2', null); saveProgress(a, 'care', null);
    this.confirmReset = false; this.noSave = true;
    a.sfx('pop');
    a.go('care');
  }
  drawReset(ctx) {
    const r = this.resetRect();
    drawIconButton(ctx, r.x, r.y, r.w, 'replay', { press: this.rsPress != null ? 1 : 0 });
    if (!this.confirmReset) return;
    const d = this.resetDlg(), W = this.app.W, H = this.app.H;
    ctx.fillStyle = 'rgba(40,30,50,0.55)'; ctx.fillRect(0, 0, W, H);
    drawPanel(ctx, d.x, d.y, d.w, d.h, { color: '#fff8f0' });
    drawText(ctx, '重新開始？', d.x + d.w / 2, d.y + 14, { align: 'center', color: '#5c3b2e', scale: 2 });
    drawText(ctx, '蛋和寵物都會消失', d.x + d.w / 2, d.y + 46, { align: 'center', color: '#8a6a5a' });
    drawIconButton(ctx, d.no.x, d.no.y, d.no.w, 'home', { color: '#ffd6e0' });
    // draw an X over the "no" button face
    ctx.fillStyle = '#ffd6e0'; ctx.fillRect(d.no.x + 6, d.no.y + 6, d.no.w - 12, d.no.h - 14);
    ctx.fillStyle = '#c2255c';
    for (let i = 0; i < 18; i++) { const o = i - 9; ctx.fillRect(d.no.x + 20 + o - 1, d.no.y + 17 + o - 1, 3, 3); ctx.fillRect(d.no.x + 20 + o - 1, d.no.y + 17 - o - 1, 3, 3); }
    drawIconButton(ctx, d.yes.x, d.yes.y, d.yes.w, 'check', { color: '#b2f2bb' });
  }

}
void shade; void mix;
