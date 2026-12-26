// 拼圖 — toddler jigsaw. A framed board shows a faint ghost of the picture; pieces wait around it. Drag a piece near
// its spot -> magnetic pull + snap (click, sparkle). Wrong spot -> it floats back home. Done -> the Pokémon comes to
// life (hops off the picture), confetti, big next arrow (auto-next after ~7 s idle). Sound effects only, no voice.
// Ramp (推薦 mode, remembered via core/progress.js; first picture of a visit one size smaller): 2 halves -> 3 strips ->
// 2x2 -> 3x2 -> 3x3 (tabs from 4 pieces on) -> 4x3 on tablets.
// Child path: no size menu — every visit starts straight at the saved/recommended level. The size picker is a parent
// thing: a small faded grid button beside the badge that must be HELD 3 s (dot ring fills). A size above the
// recommended one is played for this visit only, never remembered.
import { drawBg, drawPanel, drawIcon, drawStar, drawBall, PAL, shade, tint } from '../ui/kit.js';
import { FX } from '../ui/fx.js';
import { prepare, pixelSprite, BY_ID } from '../core/poke.js';
import { PicturePicker } from './puzzle/pick.js';
import { SizeMenu, drawMenuButton, GRID } from './puzzle/menu.js';
import { Ladder, LevelBadge, quality } from '../core/progress.js';
import { sceneFor, buildPicture, cutBoard, buildPieces, buildGhost, drawSprite, spriteN } from './puzzle/art.js';

const R = Math.round;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const LEVELS = [
  { n: 2, cols: 2, rows: 1, tabs: false },
  { n: 3, cols: 3, rows: 1, tabs: false },
  { n: 4, cols: 2, rows: 2, tabs: true },
  { n: 6, cols: 3, rows: 2, tabs: true },
  { n: 9, cols: 3, rows: 3, tabs: true },
  { n: 12, cols: 4, rows: 3, tabs: true }, // tablets only
];
const PER_LEVEL = 5;
// fixed sizes in the picker (parents' choice); 12 = 4x3, 16 = 4x4 (phones stop at 12 so pieces stay big)
const SIZES = [2, 4, 6, 9, 12, 16];
const sizeCfg = (n) => { const [cols, rows] = GRID[n]; return { n, cols, rows, tabs: n >= 4 }; };
const isPhone = () => (typeof window !== 'undefined' ? Math.min(window.innerWidth, window.innerHeight) < 600 : false);
const SHOW = 64;          // frames the finished picture is shown before it breaks apart
const ARROW_AT = 80;      // win frames before the next arrow pops in
const AUTO_NEXT = 420;    // idle frames with the arrow up -> next picture
const HINT_IDLE = 420;    // idle frames in play -> gentle hint
const easeOut = (k) => 1 - (1 - k) ** 3;
const easeIO = (k) => (k < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2);
const backOut = (p) => { const q = p - 1, k = 1.7; return 1 + (k + 1) * q * q * q + k * q * q; };

export class PuzzleGame {
  constructor(app) {
    this.app = app; this.fx = new FX(); this.picker = new PicturePicker();
    this.t = 0; this.count = 0; this.r = null; this.drag = null; this.seed = (Math.random() * 1000) | 0;
    this.sceneK = 0; this.lastLv = 0; this.bump = 0; this.meterPop = 0;
    this.lastSprite = new Map();
    this.menu = new SizeMenu(); this.menuOpen = false; this.streak = 0; this.btnPress = null;
    this.ladder = new Ladder(app, 'puzzle', { max: isPhone() ? LEVELS.length - 1 : LEVELS.length, per: 3 });
    const m = app.store.get('puzzle.mode');
    this.mode = m && m !== 'auto' && SIZES.includes(+m) && +m <= this.recN() ? +m : 'auto';
    if (m && m !== String(this.mode)) app.store.set('puzzle.mode', String(this.mode));
    this.btnHold = 0;
    this.badge = new LevelBadge(app, this.ladder);
  }
  enter() { this.app.bgm('paint'); this.lastLv = this.lv; this.r = this.makeRound(); }
  recN() { return LEVELS[Math.min(this.ladder.max, this.ladder.level) - 1].n; }
  exit() { this.drag = null; }

  // ------------------------------------------------------------------ size picker
  menuKeys() { const max = isPhone() ? 12 : 16; return ['auto'].concat(SIZES.filter((n) => n <= max)); }
  openMenu() {
    if (this.r && this.drag) this.release(this.r, true);
    const keys = this.menuKeys();
    if (this.mode !== 'auto' && !keys.includes(this.mode)) this.mode = keys[keys.length - 1];
    this.menu.setup(keys, LEVELS[Math.min(this.ladder.max, this.ladder.level) - 1].n, this.mode);
    this.menu.layout(this.app.W, this.app.H, this.app.safeTop);
    this.menuOpen = true;
    this.app.sfx('whoosh');
  }
  choose(key) {
    const a = this.app;
    a.sfx('select');
    const q = this.menu.rects.find((x) => x.key === key);
    if (q) this.fx.stars(q.x + q.w / 2, q.y + q.h / 2, 10, 2.4);
    if (key !== this.mode) this.streak = 0;
    this.mode = key;
    a.store.set('puzzle.mode', key === 'auto' || key <= this.recN() ? String(key) : 'auto'); // never remember a size above recommended
    this.menuOpen = false; this.drag = null;
    this.lastLv = this.lv;
    this.r = this.makeRound();
  }
  btnRect() { const a = this.app; return { x: this.mode === 'auto' ? this.badge.rect().x + this.badge.rect().w + 10 : R(a.W / 2 + 19 * 2 + 18), y: 7, s: 20 }; }

  get lv() { return Math.min(this.ladder.max, this.ladder.play) - 1; }

  // ------------------------------------------------------------------ rounds
  makeRound() {
    const auto = this.mode === 'auto';
    const lv = auto ? this.lv : 0, cfg = auto ? LEVELS[lv] : sizeCfg(this.mode);
    const id = this.picker.next();
    const p = BY_ID[id] || { color: 'yellow' };
    const r = {
      id, lv, cfg, scene: sceneFor(p.color, this.sceneK++), seed: ++this.seed,
      phase: 'load', pt: 0, pieces: [], pic: null, B: 0, idle: 0, hint: null, arrow: 0, arrowPress: 0,
      nopes: 0, hints: 0, time: 0, hop: -1, hops: 0, won: false, waitT: 0,
    };
    if (auto) this.lastLv = lv;
    this.layout(r);
    return r;
  }

  layout(r) {
    const a = this.app, W = a.W, H = a.H;
    const land = W > H * 1.05;
    const top = a.safeTop + 6, P = 6;
    let B, bx, by, areas;
    if (land) {
      B = Math.min(H - top - 12 - P * 2, R(W * 0.5) - P * 2);
      bx = R((W - B) / 2); by = top + P + Math.max(0, R((H - top - 12 - P * 2 - B) / 2));
      const sw = bx - P - 14;
      areas = [{ x: 8, y: top, w: sw, h: H - top - 8 }, { x: bx + B + P + 6, y: top, w: sw, h: H - top - 8 }];
    } else {
      B = Math.min(W - 2 * (P + 8), R((H - top - 12) * 0.5) - P * 2);
      bx = R((W - B) / 2); by = top + P;
      const ty = by + B + P + 8;
      areas = [{ x: 6, y: ty, w: W - 12, h: H - ty - 6 }];
    }
    B = Math.max(40, B & ~1);
    r.board = { x: bx, y: by, B, P };
    r.land = land; r.areas = areas;
    if (r.B !== B) { r.B = B; this.build(r); }
    this.place(r);
  }

  // (re)build art for the current board size. Uses the best sprite available; loads the exact size async.
  build(r) {
    const B = r.B, N = spriteN(B);
    const sp = pixelSprite(r.id, N);
    if (sp) { this.assemble(r, sp); return; }
    const tok = (r.loadTok = (r.loadTok || 0) + 1);
    const done = (ok) => {
      if (r.loadTok !== tok || r.B !== B) return;
      const s2 = ok ? pixelSprite(r.id, N) : null;
      if (s2 || !r.pic) this.assemble(r, s2);
    };
    prepare(r.id, [N]).then(done, () => done(false));
    const fb = this.lastSprite.get(r.id);
    if (fb || r.pic) this.assemble(r, fb || null); // wrong-size sprite (scaled) until the exact one is ready
  }

  assemble(r, sp) {
    const cfg = r.cfg;
    if (sp) this.lastSprite.set(r.id, sp);
    r.pic = buildPicture(r.B, r.scene, sp, r.seed);
    r.cut = cutBoard(r.B, cfg.cols, cfg.rows, cfg.tabs, r.seed);
    const arts = buildPieces(r.pic, r.cut);
    r.ghost = buildGhost(r.pic, r.cut);
    if (!r.pieces.length) {
      r.pieces = arts.map((art, i) => ({ i, art, cell: r.cut.cells[i], placed: false, cx: 0, cy: 0, s: 1, home: null, anim: null, wig: -1, flash: 0, slot: i }));
      // shuffle slots so the order on the tray never matches the picture
      const n = r.pieces.length, perm = r.pieces.map((_, i) => i);
      for (let k = 0; k < 8; k++) {
        for (let i = n - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [perm[i], perm[j]] = [perm[j], perm[i]]; }
        if (perm.some((v, i) => v !== i)) break;
      }
      if (n === 2) { perm[0] = 1; perm[1] = 0; }
      r.pieces.forEach((p, i) => { p.slot = perm[i]; p.jx = R((Math.random() - 0.5) * 6); p.jy = R((Math.random() - 0.5) * 6); });
      r.z = r.pieces.slice();
    } else {
      r.pieces.forEach((p, i) => { p.art = arts[i]; p.cell = r.cut.cells[i]; });
    }
    if (r.phase === 'load') { r.phase = 'show'; r.pt = 0; this.onShow(r); }
    this.place(r);
  }

  // home slots on the tray(s) + snap all resting pieces to their places
  place(r) {
    if (!r.pieces.length) return;
    const cfg = r.cfg, n = r.pieces.length;
    const cw = r.B / cfg.cols, ch = r.B / cfg.rows, PK = cfg.tabs ? 1.32 : 1.08;
    const split = r.areas.length === 2 ? [Math.ceil(n / 2), Math.floor(n / 2)] : [n];
    let s = 1;
    const fits = r.areas.map((ar, k) => {
      const m = split[k]; let best = null;
      if (!m) return { m: 0 };
      for (let cols = 1; cols <= m; cols++) {
        const rows = Math.ceil(m / cols);
        if (cols * rows - m >= cols) continue;
        const sc = Math.min(1, ar.w / cols / (cw * PK), ar.h / rows / (ch * PK));
        if (!best || sc > best.sc + 0.001) best = { cols, rows, sc };
      }
      return { m, ...best };
    });
    for (const f of fits) if (f.m) s = Math.min(s, f.sc);
    // never shrink waiting pieces below ~62 css px (small phones): a little overlap on the tray is fine
    const css = (this.app.S || 1) / ((typeof window !== 'undefined' && window.devicePixelRatio) || 1);
    s = Math.max(s, Math.min(1, 62 / (Math.min(cw, ch) * css)));
    if (s > 0.9) s = 1;
    const slots = [];
    r.areas.forEach((ar, k) => {
      const f = fits[k]; if (!f.m) return;
      const sx = Math.min(ar.w / f.cols, cw * s * PK + 16), sy = Math.min(ar.h / f.rows, ch * s * PK + 16);
      const gy = ar.y + (ar.h - sy * f.rows) / 2;
      for (let i = 0; i < f.m; i++) {
        const rr = Math.floor(i / f.cols), cc = i % f.cols;
        const inRow = rr === f.rows - 1 ? f.m - rr * f.cols : f.cols;
        const gx = ar.x + (ar.w - sx * inRow) / 2;
        slots.push({ cx: R(gx + sx * (cc + 0.5)), cy: R(gy + sy * (rr + 0.5)) });
      }
    });
    r.slotS = s;
    for (const p of r.pieces) {
      const sl = slots[p.slot];
      // keep the whole piece (tabs included) on screen
      const ar = p.art, ccx = p.cell.x + p.cell.w / 2, ccy = p.cell.y + p.cell.h / 2;
      const l = (ccx - ar.bx) * s, rgt = (ar.bx + ar.bw - ccx) * s, tp = (ccy - ar.by) * s, bt = (ar.by + ar.bh - ccy) * s;
      const W = this.app.W, H = this.app.H, a0 = this.app.safeTop;
      const hx = clamp(sl.cx + p.jx, l + 3, W - rgt - 3), hy = clamp(sl.cy + p.jy, Math.max(a0, tp + 3), H - bt - 3);
      p.home = { cx: R(hx), cy: R(hy), s };
      const t = this.target(r, p);
      p.tx = t.x; p.ty = t.y;
      if (this.drag && this.drag.p === p) continue;
      if (p.placed) { p.cx = t.x; p.cy = t.y; p.s = 1; p.anim = null; }
      else if (r.phase === 'show' || r.phase === 'load') { p.cx = t.x; p.cy = t.y; p.s = 1; }
      else if (!p.anim || p.anim.type !== 'snap') { p.cx = p.home.cx; p.cy = p.home.cy; p.s = s; p.anim = null; }
      else { p.anim.tx = t.x; p.anim.ty = t.y; }
    }
  }
  target(r, p) { return { x: r.board.x + p.cell.x + p.cell.w / 2, y: r.board.y + p.cell.y + p.cell.h / 2 }; }
  minCell(r) { return Math.min(r.B / r.cfg.cols, r.B / r.cfg.rows); }

  resize() { if (this.r) this.layout(this.r); if (this.menuOpen) this.menu.layout(this.app.W, this.app.H, this.app.safeTop); }

  // ------------------------------------------------------------------ phases
  onShow(r) {
    r.hop = 0;
    if (r.levelUp) {
      this.app.sfx('levelup');
      const b = r.board; this.fx.stars(b.x + b.B / 2, b.y + b.B / 2, 14, 2.8);
    } else this.app.sfx('reveal');
  }
  scatter(r) {
    r.phase = 'play'; r.pt = 0; r.idle = 0;
    r.z.forEach((p, k) => {
      p.anim = { type: 'home', t: 0, delay: k * 6, dur: 24, fx: p.cx, fy: p.cy, fs: 1, arc: 14, pop: true };
    });
    this.app.sfx('whoosh');
  }
  win(r) {
    r.phase = 'win'; r.pt = 0; r.won = true; r.waitT = 0; r.hop = -1;
    if (this.mode === 'auto') {
      this.count++;
      // few wrong drops, no hint, quick -> 2 stars; many wrong drops / hints -> no star
      const n = r.cfg.n;
      this.badge.result(this.ladder.finish(quality(r.nopes <= 1 && r.hints === 0 && r.time < n * 240, r.nopes >= n + 1 || r.hints >= 2)), 110);
    }
    this.streak++; this.meterPop = 1;
    this.drag = null;
  }
  next() {
    this.app.sfx('select');
    this.fx.clear();
    this.r = this.makeRound();
  }

  // ------------------------------------------------------------------ input
  hitPiece(r, x, y) {
    for (let k = r.z.length - 1; k >= 0; k--) {
      const p = r.z[k];
      if (p.placed || (p.anim && p.anim.type === 'snap')) continue;
      const pad = 8, hw = (p.cell.w / 2) * p.s + pad, hh = (p.cell.h / 2) * p.s + pad;
      if (Math.abs(x - p.cx) <= hw && Math.abs(y - p.cy) <= hh) return p;
    }
    return null;
  }
  arrowRect(r) {
    const a = this.app, rad = clamp(R(Math.min(a.W, a.H) * 0.1), 24, 40);
    let cx, cy;
    if (r.land) { const ar = r.areas[1]; cx = ar.x + ar.w / 2; cy = r.board.y + r.board.B / 2; }
    else { const ar = r.areas[0]; cx = a.W / 2; cy = ar.y + ar.h / 2; }
    return { cx: R(cx), cy: R(cy), r: rad };
  }

  input(e) {
    const r = this.r, a = this.app;
    if (this.menuOpen) {
      const res = this.menu.input(e);
      if (res && res.pick != null) this.choose(res.pick);
      else if (res && res.outside && r) { this.menuOpen = false; a.sfx('tap'); } // tap beside the tiles = back to the puzzle
      return;
    }
    if (!r) return;
    // small picker button (top, beside the stars)
    const bt = this.btnRect();
    // parent-only: hold 3 s to open the size picker (a quick tap does nothing but a tiny wiggle)
    if (e.t === 'down' && e.x >= bt.x - 4 && e.x <= bt.x + bt.s + 4 && e.y >= 0 && e.y <= bt.y + bt.s + 4) { this.btnPress = e.id; this.btnHold = 0; return; }
    if (this.btnPress != null && e.id === this.btnPress && (e.t === 'up' || e.t === 'cancel')) { this.btnPress = null; this.btnHold = 0; return; }
    if (this.btnPress != null && e.id === this.btnPress && e.t === 'move' && !(e.x >= bt.x - 16 && e.x <= bt.x + bt.s + 16 && e.y <= bt.y + bt.s + 16)) { this.btnPress = null; this.btnHold = 0; return; }
    if (this.btnPress != null && e.id === this.btnPress) return;
    if (e.t === 'key') { if (r.phase === 'win' && r.pt >= ARROW_AT && (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowRight')) this.next(); return; }
    if (e.t === 'down') {
      r.idle = 0;
      if (this.drag && this.drag.id !== e.id) this.release(r, true); // newest finger wins
      if (r.phase === 'show') { if (r.pt > 12) this.scatter(r); return; }
      if (r.phase === 'win') {
        r.waitT = 0;
        const ar = this.arrowRect(r);
        if (r.pt >= ARROW_AT && Math.hypot(e.x - ar.cx, e.y - ar.cy) < ar.r + 14) { r.arrowPress = 1; r.arrowId = e.id; return; }
        const b = r.board;
        if (e.x >= b.x && e.x < b.x + b.B && e.y >= b.y && e.y < b.y + b.B && r.hop < 0) { r.hop = 0; a.sfx('pop'); this.fx.hearts(e.x, e.y, 4); }
        return;
      }
      if (r.phase !== 'play') return;
      const p = this.hitPiece(r, e.x, e.y);
      if (p) {
        p.anim = null; p.wig = -1;
        r.z.splice(r.z.indexOf(p), 1); r.z.push(p);
        this.drag = { id: e.id, p, ox: (p.cx - e.x) / p.s, oy: (p.cy - e.y) / p.s, x: e.x, y: e.y, hover: false };
        a.sfx('pick');
        if (r.hint) r.hint = null;
      } else {
        this.fx.sparkle(e.x, e.y, 2, 6);
        a.sfx('tap');
      }
      return;
    }
    if (e.t === 'move') { if (this.drag && this.drag.id === e.id) { this.drag.x = e.x; this.drag.y = e.y; } return; }
    if (e.t === 'up' || e.t === 'cancel') {
      if (r.phase === 'win' && r.arrowId === e.id && r.arrowPress) {
        r.arrowPress = 0; r.arrowId = null;
        const ar = this.arrowRect(r);
        if (e.t === 'up' && Math.hypot(e.x - ar.cx, e.y - ar.cy) < ar.r + 22) this.next();
        return;
      }
      if (this.drag && this.drag.id === e.id) { this.drag.x = e.x; this.drag.y = e.y; this.release(r, false); }
    }
  }

  // where the dragged piece wants to be (finger + offset, magnet pull near its spot)
  dragPos(r, d) {
    const p = d.p, a = this.app;
    let x = d.x + d.ox * p.s, y = d.y + d.oy * p.s;
    x = clamp(x, 4, a.W - 4); y = clamp(y, a.safeTop, a.H - 4);
    const dist = Math.hypot(x - p.tx, y - p.ty), M = this.minCell(r) * 0.8;
    let k = 0;
    if (dist < M) { k = (1 - dist / M) ** 1.4 * 0.55; x += (p.tx - x) * k; y += (p.ty - y) * k; }
    return { x, y, raw: dist, k };
  }

  release(r, interrupted) {
    const d = this.drag; this.drag = null;
    if (!d) return;
    const p = d.p, a = this.app;
    const pos = this.dragPos(r, d);
    p.cx = pos.x; p.cy = pos.y;
    const snapR = this.minCell(r) * 0.5 + 8;
    if (pos.raw < snapR) {
      p.anim = { type: 'snap', t: 0, delay: 0, dur: 7, fx: p.cx, fy: p.cy, fs: p.s, tx: p.tx, ty: p.ty };
      return;
    }
    const b = r.board;
    const onBoard = p.cx > b.x && p.cx < b.x + b.B && p.cy > b.y && p.cy < b.y + b.B;
    p.anim = { type: 'home', t: 0, delay: 0, dur: onBoard ? 26 : 18, fx: p.cx, fy: p.cy, fs: p.s, arc: onBoard ? 10 : 4, wig: onBoard };
    if (!interrupted) a.sfx(onBoard ? 'nope' : 'drop');
    if (onBoard && !interrupted) r.nopes++;
  }

  onSnap(r, p) {
    const a = this.app;
    p.placed = true; p.anim = null; p.cx = p.tx; p.cy = p.ty; p.s = 1; p.flash = 1;
    a.sfx('snap');
    a.sfx('twinkle');
    const mc = this.minCell(r);
    this.fx.sparkle(p.cx, p.cy, 7, R(mc * 0.45));
    this.fx.ring(p.cx, p.cy, R(mc * 0.55), PAL.white, 18);
    this.bump = 1;
    r.idle = 0;
    if (r.pieces.every((q) => q.placed)) this.win(r);
  }

  // ------------------------------------------------------------------ update
  update(dt, events) {
    this.t += dt;
    if (this.menuOpen || !this.r) {
      for (const e of events) this.input(e);
      this.menu.update(dt); this.fx.update(dt);
      return;
    }
    const r = this.r;
    r.pt += dt;
    if (r.phase === 'play') r.time += dt;
    if (this.mode === 'auto') events = this.badge.input(events);
    this.badge.update(dt);
    for (const e of events) { this.input(e); if (this.menuOpen) break; }
    if (this.btnPress != null && !this.menuOpen) { this.btnHold += dt; if (this.btnHold >= 180) { this.btnPress = null; this.btnHold = 0; this.openMenu(); } }
    if (this.menuOpen || this.r !== r) { this.fx.update(dt); return; }
    const a = this.app;
    this.bump = Math.max(0, this.bump - dt / 6);
    this.meterPop = Math.max(0, this.meterPop - dt / 24);

    if (r.phase === 'load') {
      // keep trying (network hiccup): if nothing after ~4 s, assemble with the fallback ball picture
      if (r.pt > 240 && !r.pic) this.assemble(r, null);
    }
    if (r.phase === 'show') {
      if (r.hop >= 0) { r.hop += dt / 30; if (r.hop >= 1) r.hop = -1; }
      if (r.pt >= SHOW) this.scatter(r);
    }
    // piece animations
    for (const p of r.pieces) {
      p.flash = Math.max(0, p.flash - dt / 22);
      if (p.wig >= 0) { p.wig += dt / 30; if (p.wig >= 1) p.wig = -1; }
      const an = p.anim; if (!an) continue;
      if (an.delay > 0) { an.delay -= dt; continue; }
      if (an.pop) { an.pop = false; a.sfx('pop', { pitch: 1 + p.slot * 0.06 }); }
      an.t += dt / an.dur;
      const k = Math.min(1, an.t);
      if (an.type === 'snap') {
        const e = easeOut(k);
        p.cx = an.fx + (an.tx - an.fx) * e; p.cy = an.fy + (an.ty - an.fy) * e; p.s = an.fs + (1 - an.fs) * e;
        if (k >= 1) this.onSnap(r, p);
      } else {
        const e = easeIO(k), h = p.home;
        p.cx = an.fx + (h.cx - an.fx) * e; p.cy = an.fy + (h.cy - an.fy) * e - Math.sin(k * Math.PI) * an.arc;
        p.s = an.fs + (h.s - an.fs) * e;
        if (k >= 1) { p.anim = null; p.cx = h.cx; p.cy = h.cy; p.s = h.s; if (an.wig) p.wig = 0; }
      }
    }
    // dragging
    const d = this.drag;
    if (d) {
      const p = d.p;
      p.s += (1 - p.s) * Math.min(1, 0.3 * dt);
      if (p.s > 0.985) p.s = 1;
      const pos = this.dragPos(r, d);
      p.cx = pos.x; p.cy = pos.y;
      const hov = pos.raw < this.minCell(r) * 0.5 + 8;
      if (hov && !d.hover) { a.sfx('tap'); this.fx.sparkle(p.tx, p.ty, 2, R(this.minCell(r) * 0.3)); }
      d.hover = hov;
    }
    if (r.phase === 'play') {
      if (!d) r.idle += dt;
      if (r.idle > HINT_IDLE && !r.hint) {
        const left = r.pieces.filter((p) => !p.placed && !p.anim);
        if (left.length) { const p = left[(Math.random() * left.length) | 0]; r.hint = { p, t: 0 }; r.hints++; p.wig = 0; a.sfx('twinkle'); }
        r.idle = 0;
      }
      if (r.hint) {
        r.hint.t += dt;
        const h = r.hint, p = h.p;
        // sparkles travel from the piece to its spot
        if (((h.t / 6) | 0) !== (((h.t - dt) / 6) | 0) && h.t < 60) {
          const k = h.t / 60; this.fx.sparkle(p.cx + (p.tx - p.cx) * k, p.cy + (p.ty - p.cy) * k, 1, 3);
        }
        if (h.t > 110 || p.placed) r.hint = null;
      }
    }
    if (r.phase === 'win') {
      const b = r.board, spr = r.pic.spr;
      const scx = b.x + spr.x + spr.w / 2, scy = b.y + spr.y + spr.h / 2;
      if (r.pt >= 18 && r.pt - dt < 18) {
        a.sfx('done'); this.fx.confetti(a.W, 80); this.fx.stars(scx, scy, 12, 2.6);
        r.hop = 0; r.hops = 0;
      }
      if (r.pt >= 18) {
        if (r.hop >= 0) {
          r.hop += dt / 30;
          if (r.hop >= 1) { r.hop = -1; r.hops++; if (r.hops < 4) { r.hop = 0; a.sfx('bounce', { v: 0.35, size: 0.6 }); } }
        }
        if (r.hop < 0 && ((r.pt / 120) | 0) !== (((r.pt - dt) / 120) | 0)) r.hop = 0;
        if (((r.pt / 9) | 0) !== (((r.pt - dt) / 9) | 0) && r.pt < 200) this.fx.sparkle(b.x + 8 + Math.random() * (b.B - 16), b.y + 8 + Math.random() * (b.B * 0.7), 1, 3);
      }
      if (r.pt >= ARROW_AT) {
        if (r.pt - dt < ARROW_AT) a.sfx('pop');
        r.arrow = Math.min(1, r.arrow + dt / 14);
        if (!r.arrowPress) r.waitT += dt;
        if (r.waitT > AUTO_NEXT) { this.next(); return; }
      }
    }
    this.fx.update(dt);
  }

  // ------------------------------------------------------------------ draw
  draw(ctx) {
    const a = this.app, r = this.r, W = a.W, H = a.H;
    ctx.imageSmoothingEnabled = false;
    drawBg(ctx, W, H, a.t, 'paper');
    if (this.menuOpen || !r) {
      if (r) { ctx.fillStyle = 'rgba(255,243,223,0.78)'; ctx.fillRect(0, 0, W, H); }
      this.menu.draw(ctx); this.fx.draw(ctx); return;
    }
    const bt = this.btnRect();
    ctx.globalAlpha = 0.45; drawMenuButton(ctx, bt.x, bt.y, bt.s, false, 4); ctx.globalAlpha = 1;
    if (this.btnPress != null && this.btnHold > 20) {
      const k = Math.min(1, (this.btnHold - 20) / 160), n = 32, cx = bt.x + bt.s / 2, cy = bt.y + bt.s / 2, rr = bt.s / 2 + 4;
      for (let i = 0; i < n; i++) { const an = -Math.PI / 2 + (i / n) * Math.PI * 2; ctx.fillStyle = i / n < k ? PAL.inkSoft : 'rgba(122,78,62,0.18)'; ctx.fillRect(R(cx + Math.cos(an) * rr), R(cy + Math.sin(an) * rr), 2, 2); }
    }
    if (this.mode === 'auto') this.badge.draw(ctx); else this.drawMeter(ctx, r);
    const b = r.board, P = b.P;
    const bump = R(this.bump * 1.4);
    // board frame
    drawPanel(ctx, b.x - P, b.y - P + bump, b.B + P * 2, b.B + P * 2, { color: '#ffd8a8', r: 8 });
    const ox = b.x, oy = b.y + bump;
    if (!r.pic) {
      ctx.fillStyle = '#fbf1e1'; ctx.fillRect(ox, oy, b.B, b.B);
      const k = Math.sin(this.t / 8);
      drawBall(ctx, R(ox + b.B / 2), R(oy + b.B / 2 + k * 4), Math.max(8, R(b.B * 0.09)), PAL.red, 1 - Math.abs(k) * 0.05);
      return;
    }
    if (r.phase === 'show') {
      ctx.drawImage(r.pic.bg, ox, oy);
      const hp = r.hop >= 0 ? r.hop : -1;
      this.drawHopSprite(ctx, r, ox, oy, hp, 0.5);
      // sparkly frame glint while showing
      if (r.pt < 20) { ctx.globalAlpha = 1 - r.pt / 20; ctx.fillStyle = '#ffffff'; ctx.fillRect(ox, oy, b.B, b.B); ctx.globalAlpha = 1; }
    } else if (r.phase === 'win') {
      const k = clamp(r.pt / 18, 0, 1);
      if (k < 1) {
        ctx.drawImage(r.pic.full, ox, oy);
        ctx.globalAlpha = 1 - k;
        for (const p of r.pieces) this.drawPiece(ctx, r, p, 0, bump);
        ctx.globalAlpha = 1;
      } else {
        ctx.drawImage(r.pic.bg, ox, oy);
        this.drawHopSprite(ctx, r, ox, oy, r.hop, 1);
      }
    } else {
      ctx.drawImage(r.ghost, ox, oy);
      // target glow (hover while dragging / hint)
      const d = this.drag;
      if (d && d.hover) this.drawGlow(ctx, r, d.p, ox, oy, 1);
      if (r.hint && !r.hint.p.placed) this.drawGlow(ctx, r, r.hint.p, ox, oy, 0.5 + 0.5 * Math.sin(r.hint.t / 5));
      for (const p of r.pieces) if (p.placed) this.drawPiece(ctx, r, p, 0, bump);
      for (const p of r.z) if (!p.placed && p !== (d && d.p)) this.drawPiece(ctx, r, p, 1, 0);
      if (d) this.drawPiece(ctx, r, d.p, 2, 0);
    }
    if (r.phase === 'win' && r.arrow > 0) this.drawArrow(ctx, r);
    this.fx.draw(ctx);
  }

  drawHopSprite(ctx, r, ox, oy, hop, amp) {
    const spr = r.pic.spr, B = r.B;
    let dy = 0, sx = 1, sy = 1;
    if (hop >= 0) {
      if (hop < 0.15) { const q = hop / 0.15; sx = 1 + 0.08 * q; sy = 1 - 0.1 * q; }
      else if (hop < 0.85) { const q = (hop - 0.15) / 0.7; dy = -Math.sin(q * Math.PI) * B * 0.12 * amp; sx = 0.96; sy = 1.05; }
      else { const q = (hop - 0.85) / 0.15; sx = 1 + 0.08 * (1 - q); sy = 1 - 0.1 * (1 - q); }
    }
    // shadow shrinks while in the air
    const k = 1 + dy / (B * 0.12 + 1) * 0.5;
    if (dy < 0) {
      ctx.fillStyle = 'rgba(74,44,42,0.10)';
      const w = R(spr.w * 0.38 * k), cy = R(oy + spr.y + spr.h - 1);
      ctx.fillRect(R(ox + spr.x + spr.w / 2) - w, cy - 1, w * 2, 3);
    }
    drawSprite(ctx, spr, R(dy), sx, sy, ox, oy);
  }

  drawGlow(ctx, r, p, ox, oy, alpha) {
    const ar = p.art;
    ctx.globalAlpha = clamp(alpha, 0, 1);
    ctx.drawImage(ar.glow, ox + ar.bx - ar.gp, oy + ar.by - ar.gp);
    ctx.globalAlpha = 1;
  }

  // mode: 0 placed, 1 resting/animating, 2 dragged (lifted with a shadow)
  drawPiece(ctx, r, p, mode, bumpY) {
    const ar = p.art, s = p.s;
    const ccx = p.cell.x + p.cell.w / 2, ccy = p.cell.y + p.cell.h / 2;
    let wx = 0;
    if (p.wig >= 0) wx = R(Math.sin(p.wig * Math.PI * 6) * 4 * (1 - p.wig));
    const x = R(p.cx + (ar.bx - ccx) * s) + wx, y = R(p.cy + (ar.by - ccy) * s) + (mode === 0 ? bumpY : 0);
    const w = R(ar.bw * s), h = R(ar.bh * s);
    const lift = mode === 2 ? 4 : mode === 1 ? 2 : 0;
    if (lift) {
      ctx.globalAlpha = mode === 2 ? 0.22 : 0.16;
      ctx.drawImage(ar.sil, x + lift - 1, y + lift + 1, w, h);
      ctx.globalAlpha = 1;
    }
    ctx.drawImage(ar.cv, x, y - (mode === 2 ? 2 : 0), w, h);
    if (p.flash > 0) {
      ctx.globalAlpha = p.flash;
      ctx.drawImage(ar.glow, x - ar.gp, y - ar.gp);
      ctx.globalAlpha = 1;
    }
  }

  drawArrow(ctx, r) {
    const ar = this.arrowRect(r);
    const k = backOut(clamp(r.arrow, 0, 1));
    const bob = R(Math.sin(this.t / 12) * 3);
    const rad = Math.max(2, R(ar.r * k)), press = r.arrowPress ? 2 : 0;
    const cx = ar.cx, cy = ar.cy + bob + press;
    disk(ctx, cx + 1, cy + 4 - press, rad + 2, 'rgba(74,44,42,0.16)');
    disk(ctx, cx, cy, rad + 2, PAL.ink);
    disk(ctx, cx, cy, rad, shade(PAL.green, 0.2));
    disk(ctx, cx, cy - 2, rad - 1, PAL.green);
    disk(ctx, cx - R(rad * 0.35), cy - R(rad * 0.45), Math.max(1, R(rad * 0.18)), tint(PAL.green, 0.6));
    if (k > 0.6) {
      const sc = Math.max(1, R(rad / 11));
      drawIcon(ctx, 'arrow_right', cx + 2, cy, shade(PAL.green, 0.35), sc);
      drawIcon(ctx, 'arrow_right', cx + 1, cy - 2, PAL.white, sc);
    }
  }

  // 5 stars at the top centre: how many pictures done at this size
  drawMeter(ctx, r) {
    const a = this.app;
    let filled = (this.mode === 'auto' ? this.count : this.streak) % PER_LEVEL;
    if (r.won && filled === 0) filled = PER_LEVEL;
    const gap = 19, x0 = R(a.W / 2 - gap * 2), y = 17;
    for (let i = 0; i < PER_LEVEL; i++) {
      const on = i < filled;
      const pop = on && i === filled - 1 && r.won ? R(this.meterPop * 3) : 0;
      drawStar(ctx, x0 + i * gap, y - pop, 1, on ? PAL.yellow : '#f0e0c8');
    }
  }
}

function disk(ctx, cx, cy, r, col) {
  ctx.fillStyle = col;
  for (let y = -r; y <= r; y++) { const w = R(Math.sqrt(Math.max(0, r * r - y * y))); ctx.fillRect(R(cx) - w, R(cy) + y, w * 2 + 1, 1); }
}
