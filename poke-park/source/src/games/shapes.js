// 七巧板 — shape silhouette puzzle (museum touch-screen style). A soft grey silhouette of something she knows (cat,
// car, rocket...) sits on a stage; flat pastel shapes wait beside it, already the right way round (no rotation).
// Drag a shape near a slot of the same shape & size -> magnetic pull, click, sparkle. Wrong / far -> floats home.
// Done -> the picture comes alive (cat meows & wags, car drives off, rocket launches...) + confetti, then flies into
// the collection corner (bottom-right). Tap the corner -> gallery of everything collected (tap = replay the show).
// Levels (core/progress Ladder, starts at L2, first round of a visit one easier):
//   L1 3 shapes, cut lines shown · L2 4–5 · L3 5–6 faint lines · L4 6–7 no lines · L5 7–9 + 1–2 odd shapes out ·
//   L6 7–9 + 2 look-alike odd shapes, tighter snap. Extra shapes of a picture are pre-placed (coloured) at low levels;
//   small pictures get a companion (sun, heart, star, apple) when a level needs more shapes.
import { drawIconButton, PAL } from '../ui/kit.js';
import { FX } from '../ui/fx.js';
import { drawText } from '../ui/text.js';
import { Ladder, LevelBadge, quality } from '../core/progress.js';
import { keyOf, pathOf, area, variant } from './shapes/pieces.js';
import { PICTURES, BY, COMPANIONS, SKY, bboxOf } from './shapes/pictures.js';
import { COL, drawBackdrop, softRect, rr, drawPiece, buildSilhouette, drawPicture, drawPictureFit, drawFinger } from './shapes/art.js';
import { ALIVE, CUES } from './shapes/alive.js';
import { shapeVoice } from './shapes/sounds.js';

const LV = [
  { n: [3, 3], outline: 1, dis: [0, 0], tol: 1 },
  { n: [4, 5], outline: 1, dis: [0, 0], tol: 1 },
  { n: [5, 6], outline: 0.5, dis: [0, 0], tol: 1 },
  { n: [6, 7], outline: 0, dis: [0, 0], tol: 0.9 },
  { n: [7, 9], outline: 0, dis: [1, 2], tol: 0.85 },
  { n: [7, 9], outline: 0, dis: [2, 2], tol: 0.55, similar: true },
];
const HINT_IDLE = 480;  // 8 s
const SHINE = 34, FLY = 46, NEXT = 24;
const R = Math.round;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const ease = (k) => (k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k));
const rnd = Math.random;
const pick = (a) => a[(rnd() * a.length) | 0];
const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = (rnd() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
const hitCtx = (() => { try { return document.createElement('canvas').getContext('2d'); } catch (e) { return null; } })();

export class ShapesGame {
  constructor(app) {
    this.app = app; this.fx = new FX(); this.t = 0;
    this.ladder = new Ladder(app, 'shapes', { max: LV.length, per: 4, legacy: () => 2 });
    this.badge = new LevelBadge(app, this.ladder, { onReset: () => { this.r = this.makeRound(); } });
    this.col = this.loadCol(); this.recent = [];
    this.view = 'play'; this.show = null; this.btnPop = 0; this.btnPress = 0;
    this.r = null; this.drag = null;
  }
  enter() { this.app.bgm('memory'); this.r = this.makeRound(); }
  exit() { this.drag = null; }

  // ---------------------------------------------------------------- collection (persisted)
  loadCol() {
    try { const d = JSON.parse(this.app.store.get('shapes.col') || 'null'); if (d && d.ids) return d; } catch (e) {}
    return { ids: {}, last: null };
  }
  saveCol() { try { this.app.store.set('shapes.col', JSON.stringify(this.col)); } catch (e) {} }
  addCol(id) { this.col.ids[id] = (this.col.ids[id] || 0) + 1; this.col.last = id; this.saveCol(); }

  // ---------------------------------------------------------------- rounds
  get lvIdx() { return clamp(this.ladder.play, 1, LV.length) - 1; }
  pickPicture(minPieces) {
    let pool = PICTURES.filter((p) => !this.recent.includes(p.id));
    const big = pool.filter((p) => p.pieces.length >= minPieces);
    if (big.length >= 4) pool = big;
    const fresh = pool.filter((p) => !this.col.ids[p.id]);
    const pic = fresh.length && rnd() < 0.7 ? pick(fresh) : pick(pool);
    this.recent.push(pic.id); if (this.recent.length > 6) this.recent.shift();
    return pic;
  }
  makeRound(forceId) {
    const lv = this.lvIdx, cfg = LV[lv];
    const n = cfg.n[0] + ((rnd() * (cfg.n[1] - cfg.n[0] + 1)) | 0);
    const pic = forceId ? BY[forceId] : this.pickPicture(Math.min(n, 6));
    const items = [{ pic, gx: 0, gy: 0 }];
    if (pic.pieces.length < n) {
      const comps = COMPANIONS.filter((c) => c !== pic.id && pic.pieces.length + BY[c].pieces.length >= n);
      const cid = pick(comps.length ? comps : COMPANIONS.filter((c) => c !== pic.id));
      items.push({ pic: BY[cid], gx: 0, gy: 0, comp: true });
    }
    const r = { lv, cfg, items, phase: 'play', pt: 0, idle: 0, hint: null, hints: 0, nopes: 0, time: 0, slots: [], pieces: [], arrange: null, u: 0 };
    // slots (grid coords relative to each item; item offsets are set in layout)
    items.forEach((it, ii) => {
      const bb = bboxOf(it.pic);
      it.pic.pieces.forEach((p, pi) => r.slots.push({ p, key: keyOf(p), item: ii, lx: p.x - bb.x, ly: p.y - bb.y, pre: false, filled: null }));
    });
    // pre-place extras so she has exactly n to place (companion shapes are pre-placed first)
    const extra = Math.max(0, r.slots.length - n);
    const order = shuffle(r.slots.slice()).sort((a, b) => (b.item - a.item) * 0.5 + (rnd() - 0.5) * 0.2);
    let k = 0;
    for (const s of order) { if (k >= extra) break; s.pre = true; k++; }
    // pieces to place
    for (const s of r.slots) if (!s.pre) r.pieces.push(this.mkPiece(s.p, false));
    const nd = cfg.dis[0] + ((rnd() * (cfg.dis[1] - cfg.dis[0] + 1)) | 0);
    const keys = new Set(r.slots.map((s) => s.key));
    const palette = ['#ffc9de', '#c3fae8', '#d0bfff', '#ffe066', '#a5d8ff', '#ffd8a8', '#b2f2bb'];
    for (let d = 0, tries = 0; d < nd && tries < 30; tries++) {
      const src = pick(r.slots.filter((s) => !s.pre)).p;
      const v = variant(src, !!cfg.similar, rnd);
      if (v.w < 0.8 || v.h < 0.6) continue;
      const kk = keyOf(v); if (keys.has(kk)) continue;
      keys.add(kk); v.c = pick(palette); r.pieces.push(this.mkPiece(v, true)); d++;
    }
    shuffle(r.pieces);
    this.layout(r);
    return r;
  }
  mkPiece(p, odd) { return { p, key: keyOf(p), odd, x: 0, y: 0, hx: 0, hy: 0, tx: 0, ty: 0, slot: null, lift: 0, wig: 0, snapT: 0, gone: 0, s: 1 }; }

  // ---------------------------------------------------------------- layout
  layout(r) {
    const a = this.app, W = a.W, H = a.H, top = a.safeTop + 4;
    const land = W > H * 1.05;
    const cb = this.btnRect();
    let board, tray;
    if (land) {
      const bw = R(W * 0.55);
      board = { x: 10, y: top, w: bw - 14, h: H - top - 10 };
      tray = { x: bw + 4, y: top, w: W - bw - 10, h: H - top - 8 };
    } else {
      const bh = R((H - top) * 0.5);
      board = { x: 8, y: top, w: W - 16, h: bh };
      tray = { x: 6, y: top + bh + 8, w: W - 12, h: H - top - bh - 14 };
    }
    r.board = board; r.tray = tray; r.land = land;
    // arrange companion beside (or below) the main picture, whichever gives bigger shapes
    const main = bboxOf(r.items[0].pic);
    let gw = main.w, gh = main.h;
    if (r.items[1]) {
      const c = bboxOf(r.items[1].pic), sky = SKY[r.items[1].pic.id], gap = 1.2;
      const hw = main.w + gap + c.w, hh = Math.max(main.h, c.h);
      const vw = Math.max(main.w, c.w), vh = main.h + gap + c.h;
      const pad = 20, uh = Math.min((board.w - pad) / hw, (board.h - pad) / hh), uv = Math.min((board.w - pad) / vw, (board.h - pad) / vh);
      const it0 = r.items[0], it1 = r.items[1];
      if (uh >= uv) {
        gw = hw; gh = hh; it0.gx = 0; it0.gy = hh - main.h; it1.gx = main.w + gap; it1.gy = sky ? 0 : hh - c.h;
      } else {
        gw = vw; gh = vh;
        if (sky) { it1.gx = vw - c.w; it1.gy = 0; it0.gx = (vw - main.w) / 2; it0.gy = c.h + gap; }
        else { it0.gx = (vw - main.w) / 2; it0.gy = 0; it1.gx = vw - c.w; it1.gy = main.h + gap; }
      }
    }
    r.gw = gw; r.gh = gh;
    let u = Math.min((board.w - 24) / gw, (board.h - 24) / gh, 46);
    const obst = [{ x: cb.x - 4, y: cb.y - 4, w: cb.s + 8, h: cb.s + 8 }];
    const live = r.pieces.filter((p) => !p.slot && !p.gone);
    let packed = null;
    for (let i = 0; i < 40; i++) { packed = this.pack(live, u, tray, obst); if (packed) break; u *= 0.95; }
    if (!packed) packed = live.map(() => ({ x: tray.x + 4, y: tray.y + 4 }));
    r.u = u;
    r.ox = board.x + (board.w - gw * u) / 2; r.oy = board.y + (board.h - gh * u) / 2;
    for (const s of r.slots) { const it = r.items[s.item]; s.X = r.ox + (it.gx + s.lx) * u; s.Y = r.oy + (it.gy + s.ly) * u; }
    live.forEach((p, i) => { p.hx = packed[i].x; p.hy = packed[i].y; p.tx = p.hx; p.ty = p.hy; if (!r.laid) { p.x = p.hx; p.y = p.hy + 40; } else { p.x = p.hx; p.y = p.hy; } });
    for (const p of r.pieces) if (p.slot) { p.x = p.tx = p.slot.X; p.y = p.ty = p.slot.Y; }
    r.laid = true;
    r.sil = buildSilhouette(r.slots, u, W, H, r.cfg.outline);
    if (this.drag) this.drag = null;
  }
  // shelf packing of pieces (same unit as the board) into the tray; null if they don't fit
  pack(pieces, u, rect, obst) {
    const gap = Math.max(8, u * 0.45);
    const order = pieces.map((p, i) => ({ i, w: p.p.w * u, h: p.p.h * u })).sort((a, b) => b.h - a.h);
    const rows = []; let row = null, y = rect.y + gap * 0.5;
    const hits = (x, yy, w, h) => obst.some((o) => x < o.x + o.w && x + w > o.x && yy < o.y + o.h && yy + h > o.y);
    for (const it of order) {
      if (it.w > rect.w - gap || it.h > rect.h - gap) return null;
      let placed = false;
      while (!placed) {
        if (!row) { row = { y, h: it.h, items: [], x: rect.x + gap * 0.5 }; rows.push(row); }
        let x = row.x;
        while (hits(x, row.y, it.w, Math.max(row.h, it.h))) { const o = obst.find((q) => x < q.x + q.w && x + it.w > q.x); x = o ? o.x + o.w + 2 : x + 4; if (x > rect.x + rect.w) break; }
        if (x + it.w <= rect.x + rect.w - gap * 0.5 && it.h <= row.h + 0.01) { it.x = x; it.y = row.y; row.items.push(it); row.x = x + it.w + gap; placed = true; }
        else if (row.items.length === 0 && it.h > row.h) { row.h = it.h; }
        else { y = row.y + row.h + gap; row = null; if (y > rect.y + rect.h) return null; }
        if (row && row.y + row.h > rect.y + rect.h - gap * 0.3) return null;
      }
    }
    // spread rows vertically and centre each row (if that stays clear of the corner button)
    const used = rows.length ? rows[rows.length - 1].y + rows[rows.length - 1].h - rows[0].y : 0;
    const spare = Math.max(0, rect.h - used - gap), step = spare / (rows.length + 1);
    rows.forEach((rw, ri) => {
      const dy = step * (ri + 1) - gap * 0.5 * 0 + (ri === 0 ? 0 : 0);
      const minX = Math.min(...rw.items.map((q) => q.x)), maxX = Math.max(...rw.items.map((q) => q.x + q.w));
      const dx = rect.x + (rect.w - (maxX - minX)) / 2 - minX;
      const ok = !rw.items.some((q) => hits(q.x + dx, q.y + dy, q.w, q.h));
      const ok2 = !rw.items.some((q) => hits(q.x, q.y + dy, q.w, q.h));
      for (const q of rw.items) { if (ok) q.x += dx; if (ok || ok2) q.y += dy; q.x += (rnd() - 0.5) * 4; q.y += (rw.h - q.h) / 2; }
    });
    const out = []; for (const it of order) out[it.i] = { x: it.x, y: it.y };
    return out;
  }
  resize() { if (this.r) this.layout(this.r); if (this.view === 'gallery') this.layoutGallery(); }

  btnRect() { const a = this.app, s = 44; return { x: a.W - s - 8, y: a.H - s - 8, s }; }
  inBtn(x, y) { const b = this.btnRect(); return x >= b.x - 6 && x <= b.x + b.s + 6 && y >= b.y - 6 && y <= b.y + b.s + 6; }

  // ---------------------------------------------------------------- input / update
  update(dt, events) {
    this.t += dt; const a = this.app;
    this.btnPop = Math.max(0, this.btnPop - dt / 24);
    if (this.view === 'gallery') { this.updateGallery(dt, events); this.fx.update(dt); this.badge.update(dt); return; }
    events = this.badge.input(events);
    const r = this.r; if (!r) return;
    for (const e of events) {
      if (e.t === 'key') continue;
      if (r.phase !== 'play') {
        if (e.t === 'down' && this.inBtn(e.x, e.y) && r.phase !== 'fly') { this.btnPress = 1; }
        else if (e.t === 'down') { this.fx.sparkle(e.x, e.y, 3, 8); }
        if (e.t === 'up' && this.btnPress) { this.btnPress = 0; }
        continue;
      }
      if (e.t === 'down') {
        r.idle = 0; if (r.hint) r.hint = null;
        if (this.drag && this.drag.id !== e.id) this.release(r, true);
        const p = this.hitPiece(r, e.x, e.y);
        if (p) {
          this.drag = { id: e.id, p, ox: e.x - p.x, oy: e.y - p.y, mx: e.x, my: e.y };
          r.pieces.splice(r.pieces.indexOf(p), 1); r.pieces.push(p); // on top
          a.sfx('pick'); this.fx.sparkle(e.x, e.y, 2, 6);
        } else if (this.inBtn(e.x, e.y)) { this.btnPress = 1; }
        else this.fx.sparkle(e.x, e.y, 2, 8);
      } else if (e.t === 'move') {
        if (this.drag && this.drag.id === e.id) { this.drag.mx = e.x; this.drag.my = e.y; r.idle = 0; }
      } else if (e.t === 'up' || e.t === 'cancel') {
        if (this.drag && this.drag.id === e.id) { this.drag.mx = e.x; this.drag.my = e.y; this.release(r, e.t === 'cancel'); }
        else if (this.btnPress) { this.btnPress = 0; if (e.t === 'up' && this.inBtn(e.x, e.y)) this.openGallery(); }
      }
    }
    if (this.drag) this.dragTo(r, dt);
    this.step(r, dt);
    this.fx.update(dt); this.badge.update(dt);
  }
  hitPiece(r, x, y) {
    let best = null, bestScore = 1e9;
    for (let i = r.pieces.length - 1; i >= 0; i--) {
      const p = r.pieces[i]; if (p.slot || p.gone) continue;
      const w = p.p.w * r.u, h = p.p.h * r.u, pad = Math.max(8, r.u * 0.3);
      if (x < p.x - pad || x > p.x + w + pad || y < p.y - pad || y > p.y + h + pad) continue;
      let inside = false;
      try { inside = hitCtx && hitCtx.isPointInPath(pathOf(p.p, r.u), x - p.x, y - p.y); } catch (e) {}
      const score = (inside ? 0 : 1e5) + w * h * 0.01 + (r.pieces.length - i) * 0.001;
      if (score < bestScore) { bestScore = score; best = p; }
    }
    return best;
  }
  tol(r) { return r.cfg.tol * Math.max(r.u * 1.5, 26); }
  nearestSlot(r, p, anyKey) {
    const cx = p.x + p.p.w * r.u / 2, cy = p.y + p.p.h * r.u / 2;
    let best = null, bd = 1e9;
    for (const s of r.slots) {
      if (s.pre || s.filled) continue; if (!anyKey && s.key !== p.key) continue;
      const d = Math.hypot(s.X + s.p.w * r.u / 2 - cx, s.Y + s.p.h * r.u / 2 - cy);
      if (d < bd) { bd = d; best = s; }
    }
    return best ? { s: best, d: bd } : null;
  }
  dragTo(r, dt) {
    const d = this.drag, p = d.p;
    let x = d.mx - d.ox, y = d.my - d.oy;
    // keep a little of the piece on screen
    x = clamp(x, -p.p.w * r.u * 0.5, this.app.W - p.p.w * r.u * 0.5); y = clamp(y, -p.p.h * r.u * 0.3, this.app.H - p.p.h * r.u * 0.5);
    p.x = x; p.y = y;
    const n = this.nearestSlot(r, p, false), T = this.tol(r) * 1.35;
    if (n && n.d < T) { const k = (1 - n.d / T) * 0.55; p.x += (n.s.X - p.x) * k; p.y += (n.s.Y - p.y) * k; if (!d.near) { d.near = true; this.app.sfx('tap'); } }
    else d.near = false;
    p.lift += (1 - p.lift) * Math.min(1, 0.35 * dt);
  }
  release(r, interrupted) {
    const d = this.drag; this.drag = null; if (!d) return;
    const p = d.p, a = this.app;
    const n = this.nearestSlot(r, p, false);
    if (!interrupted && n && n.d < this.tol(r)) {
      n.s.filled = p; p.slot = n.s; p.tx = n.s.X; p.ty = n.s.Y; p.snapT = 1;
      a.sfx('snap'); a.sfx('twinkle');
      const cx = n.s.X + n.s.p.w * r.u / 2, cy = n.s.Y + n.s.p.h * r.u / 2;
      this.fx.sparkle(cx, cy, 6, Math.max(8, r.u)); this.fx.ring(cx, cy, Math.max(n.s.p.w, n.s.p.h) * r.u * 0.7, '#ffffff', 20);
      if (r.pieces.every((q) => q.slot || q.odd)) this.win(r);
      return;
    }
    // wrong shape on an empty slot? gentle "nope" wiggle; otherwise just float home
    const any = this.nearestSlot(r, p, true);
    if (!interrupted && any && any.d < this.tol(r) * 0.9 && any.s.key !== p.key) { r.nopes++; p.wig = 1; a.sfx('nope'); }
    else a.sfx('drop');
    p.tx = p.hx; p.ty = p.hy;
  }
  step(r, dt) {
    const a = this.app;
    r.pt += dt;
    for (const p of r.pieces) {
      if (this.drag && this.drag.p === p) continue;
      const k = Math.min(1, (p.slot ? 0.35 : 0.14) * dt);
      p.x += (p.tx - p.x) * k; p.y += (p.ty - p.y) * k;
      p.lift += (0 - p.lift) * Math.min(1, 0.2 * dt);
      p.wig = Math.max(0, p.wig - dt / 40); p.snapT = Math.max(0, p.snapT - dt / 14);
      if (p.gone) p.gone = Math.min(1, p.gone + dt / 20);
    }
    if (r.phase === 'play') {
      r.time += dt;
      if (!this.drag) r.idle += dt;
      if (r.idle > HINT_IDLE && !r.hint) {
        const left = r.pieces.filter((p) => !p.slot && !p.odd);
        const p = left[(rnd() * left.length) | 0];
        const s = p && r.slots.find((q) => !q.pre && !q.filled && q.key === p.key);
        if (p && s) { r.hint = { p, s, t: 0, reps: 0 }; r.hints++; p.wig = 1; a.sfx('twinkle'); }
      }
      if (r.hint) {
        const h = r.hint; h.t += dt;
        if (h.t > 150) { h.reps++; h.t = 0; h.p.wig = 1; if (h.reps >= 2) { r.hint = null; r.idle = 0; } }
      }
    } else if (r.phase === 'shine') {
      if (r.pt >= SHINE) { r.phase = 'alive'; r.pt = 0; this.fx.confetti(a.W, 90); a.sfx('cheer'); }
    } else if (r.phase === 'alive') {
      this.cues(r.items, r.pt - dt, r.pt, (it) => this.itemRect(r, it));
      if (r.pt >= ALIVE) { r.phase = 'fly'; r.pt = 0; a.sfx('whoosh'); }
    } else if (r.phase === 'fly') {
      if (r.pt >= FLY) {
        r.phase = 'next'; r.pt = 0; this.btnPop = 1; a.sfx('plop');
        const b = this.btnRect(); this.fx.stars(b.x + b.s / 2, b.y + b.s / 2, 10, 2); this.fx.ring(b.x + b.s / 2, b.y + b.s / 2, 34, '#fff7c2', 22);
      }
    } else if (r.phase === 'next') {
      if (r.pt >= NEXT) { this.r = this.makeRound(); }
    }
  }
  win(r) {
    const a = this.app;
    r.phase = 'shine'; r.pt = 0; r.hint = null;
    for (const p of r.pieces) if (p.odd) { p.gone = 0.01; this.fx.burst(p.x + p.p.w * r.u / 2, p.y + p.p.h * r.u / 2, 10, ['#ffffff', '#e5dbff'], 1.4); }
    const n = r.pieces.filter((p) => !p.odd).length;
    const q = quality(r.nopes <= 1 && r.hints === 0 && r.time < n * 360, r.hints >= 2 || r.nopes >= n * 2);
    const res = this.ladder.finish(q); this.badge.result(res, 80);
    for (const it of r.items) this.addCol(it.pic.id);
    a.sfx('done');
  }
  itemRect(r, it) { const bb = bboxOf(it.pic); return { x: r.ox + it.gx * r.u, y: r.oy + it.gy * r.u, w: bb.w * r.u, h: bb.h * r.u }; }
  cues(items, f0, f1, rectOf) {
    const a = this.app;
    for (const it of items) {
      const list = CUES[it.pic.anim] || [];
      const q = rectOf(it);
      for (const [f, what] of list) {
        if (!(f > f0 && f <= f1)) continue;
        const [kind, name] = what.split(':');
        if (kind === 's') a.sfx(name);
        else if (kind === 'v') shapeVoice(a, name);
        else if (kind === 'fx') {
          const cx = q.x + q.w / 2, cy = q.y + q.h * 0.3;
          if (name === 'hearts') this.fx.hearts(cx, q.y, 5);
          else if (name === 'sparkle') this.fx.sparkle(cx, cy, 8, q.w * 0.5);
          else if (name === 'stars') this.fx.stars(cx, q.y + q.h / 2, 12, 2.4);
          else if (name === 'bubbles') this.fx.burst(q.x + q.w * 0.85, q.y + q.h * 0.3, 8, ['#d0ebff', '#ffffff', '#a5d8ff'], 0.9);
          else if (name === 'snow') for (let i = 0; i < 10; i++) this.fx.sparkle(q.x - 20 + rnd() * (q.w + 40), q.y - 10 + rnd() * q.h * 0.6, 1, 4);
        }
      }
    }
  }

  // ---------------------------------------------------------------- gallery
  openGallery() {
    if (this.drag) this.release(this.r, true);
    this.view = 'gallery'; this.show = null; this.badge.hidden = true; this.layoutGallery(); this.app.sfx('whoosh');
  }
  closeGallery() { this.view = 'play'; this.show = null; this.badge.hidden = false; this.app.sfx('select'); if (this.r) this.r.idle = 0; }
  layoutGallery() {
    const a = this.app, W = a.W, H = a.H, top = a.safeTop + 6, land = W > H * 1.05;
    const cols = land ? 6 : 4, rows = Math.ceil(PICTURES.length / cols);
    const area = { x: 10, y: top, w: W - 20, h: H - top - 60 };
    const gap = 6, cw = Math.floor((area.w - gap * (cols - 1)) / cols), ch = Math.floor((area.h - gap * (rows - 1)) / rows);
    const s = Math.min(cw, ch, 110), ox = R((W - (s * cols + gap * (cols - 1))) / 2), oy = R(top + (area.h - (s * rows + gap * (rows - 1))) / 2);
    this.cards = PICTURES.map((p, i) => ({ id: p.id, x: ox + (i % cols) * (s + gap), y: oy + ((i / cols) | 0) * (s + gap), s, press: 0 }));
  }
  updateGallery(dt, events) {
    const a = this.app;
    for (const e of events) {
      if (e.t !== 'down' && e.t !== 'up') continue;
      if (this.show) { if (e.t === 'down' && this.show.f > 20) { this.show = null; a.sfx('tap'); } continue; }
      if (e.t === 'down') {
        if (this.inBtn(e.x, e.y)) { this.btnPress = 1; continue; }
        const c = this.cards.find((q) => e.x >= q.x && e.x <= q.x + q.s && e.y >= q.y && e.y <= q.y + q.s);
        if (c && this.col.ids[c.id]) { c.press = 1; this.show = { id: c.id, f: 0 }; a.sfx('select'); this.fx.stars(c.x + c.s / 2, c.y + c.s / 2, 8, 2); }
        else if (c) { c.press = 1; a.sfx('tap'); }
        else this.fx.sparkle(e.x, e.y, 2, 6);
      } else if (e.t === 'up' && this.btnPress) { this.btnPress = 0; if (this.inBtn(e.x, e.y)) this.closeGallery(); }
    }
    for (const c of this.cards || []) c.press = Math.max(0, c.press - dt / 10);
    if (this.show) {
      const f0 = this.show.f; this.show.f += dt;
      const sr = this.showRect(), pic = BY[this.show.id];
      this.cues([{ pic }], f0, this.show.f, () => sr.pic);
      if (this.show.f > ALIVE + 30) this.show.f = 0.001;
    }
  }
  showRect() {
    const a = this.app, s = Math.min(a.W - 40, a.H - a.safeTop - 50, 320), x = R((a.W - s) / 2), y = R(a.safeTop + (a.H - a.safeTop - s) / 2);
    const bb = bboxOf(BY[this.show.id]), u = Math.min(s * 0.62 / bb.w, s * 0.62 / bb.h);
    return { x, y, s, u, pic: { x: x + (s - bb.w * u) / 2, y: y + (s - bb.h * u) / 2 + s * 0.04, w: bb.w * u, h: bb.h * u } };
  }

  // ---------------------------------------------------------------- draw
  draw(ctx) {
    const a = this.app;
    ctx.imageSmoothingEnabled = true;
    drawBackdrop(ctx, a.W, a.H, this.t);
    if (this.view === 'gallery') this.drawGallery(ctx);
    else if (this.r) this.drawPlay(ctx, this.r);
    this.drawButton(ctx);
    this.fx.draw(ctx);
    this.badge.draw(ctx);
    ctx.imageSmoothingEnabled = false;
  }
  drawPlay(ctx, r) {
    const b = r.board, u = r.u;
    softRect(ctx, b.x, b.y, b.w, b.h, 16, COL.stage);
    if (r.phase === 'play' || r.phase === 'shine') {
      ctx.drawImage(r.sil, 0, 0);
      for (const s of r.slots) if (s.pre) drawPiece(ctx, s.p, s.X, s.Y, u, { seam: 'rgba(255,255,255,0.6)' });
      const shine = r.phase === 'shine' ? r.pt / SHINE : 0;
      for (const p of r.pieces) if (p.slot) drawPiece(ctx, p.p, p.x, p.y, u, { seam: shine ? `rgba(255,255,255,${0.6 * (1 - shine)})` : 'rgba(255,255,255,0.6)', s: 1 + Math.sin(p.snapT * Math.PI) * 0.08 + (shine ? Math.sin(shine * Math.PI) * 0.03 : 0) });
      if (shine) {
        ctx.save(); ctx.globalAlpha = Math.sin(shine * Math.PI) * 0.5; ctx.globalCompositeOperation = 'lighter';
        ctx.drawImage(r.sil, 0, 0); ctx.restore();
      }
    } else {
      // alive / fly / next
      for (const it of r.items) {
        const q = this.itemRect(r, it);
        if (r.phase === 'alive') drawPicture(ctx, it.pic, q.x, q.y, u, r.pt);
        else if (r.phase === 'fly') {
          const k = ease(r.pt / FLY), bt = this.btnRect(), tu = (bt.s * 0.7) / Math.max(q.w / u, q.h / u);
          const uu = u + (tu - u) * k, bb = bboxOf(it.pic);
          const x = q.x + (bt.x + bt.s / 2 - bb.w * uu / 2 - q.x) * k, y = q.y + (bt.y + bt.s / 2 - bb.h * uu / 2 - q.y) * k - Math.sin(k * Math.PI) * 60;
          drawPicture(ctx, it.pic, x, y, uu, -1);
        }
      }
    }
    // tray pieces (dragged one last, lifted)
    for (const p of r.pieces) {
      if (p.slot) continue;
      if (p.gone >= 1) continue;
      const drag = this.drag && this.drag.p === p;
      if (drag) continue;
      const wig = p.wig > 0 ? Math.sin(p.wig * 24) * 0.12 * p.wig : 0;
      const hintWig = r.hint && r.hint.p === p && r.hint.t < 30 ? Math.sin(r.hint.t / 2) * 0.1 : 0;
      drawPiece(ctx, p.p, p.x, p.y, u, { shadow: p.lift, s: 1 + p.lift * 0.08 - (p.gone ? p.gone : 0), rot: wig + hintWig, alpha: p.gone ? 1 - p.gone : undefined });
    }
    if (this.drag) { const p = this.drag.p; drawPiece(ctx, p.p, p.x, p.y, u, { shadow: p.lift, s: 1 + p.lift * 0.1 }); }
    // hint: ghost finger drags a ghost copy toward its slot
    if (r.hint && r.phase === 'play') {
      const h = r.hint, p = h.p, k = ease((h.t - 30) / 80);
      if (h.t > 30) {
        const x = p.x + (h.s.X - p.x) * k, y = p.y + (h.s.Y - p.y) * k, al = h.t > 120 ? Math.max(0, 1 - (h.t - 120) / 30) : 1;
        drawPiece(ctx, p.p, x, y, u, { alpha: 0.45 * al, shadow: 0.5 });
        drawFinger(ctx, x + p.p.w * u / 2, y + p.p.h * u / 2, Math.max(18, u * 0.9), 0.85 * al);
      }
    }
  }
  drawButton(ctx) {
    const b = this.btnRect(), pop = Math.sin(this.btnPop * Math.PI) * 0.18, press = this.btnPress ? 2 : 0;
    const s = b.s * (1 + pop), x = b.x + (b.s - s) / 2, y = b.y + (b.s - s) / 2 + press;
    if (this.view === 'gallery') {
      drawIconButton(ctx, b.x + 5, b.y + 5 + press, b.s - 10, 'check', { color: '#d3f9d8' });
      return;
    }
    softRect(ctx, x, y, s, s, 11, '#ffffff');
    ctx.strokeStyle = '#d0bfff'; ctx.lineWidth = 2; rr(ctx, x + 1, y + 1, s - 2, s - 2, 10); ctx.stroke();
    const last = this.col.last;
    if (last) drawPictureFit(ctx, last, x + 4, y + 4, s - 8, s - 8, -1, { noDeco: false });
    else { ctx.globalAlpha = 0.5; drawPictureFit(ctx, 'star', x + 6, y + 6, s - 12, s - 12, -1, { sil: COL.sil }); ctx.globalAlpha = 1; }
    const n = Object.keys(this.col.ids).length;
    if (n) {
      const cx = x + s - 3, cy = y + 3;
      ctx.fillStyle = '#ff8fa3'; ctx.beginPath(); ctx.arc(cx, cy, 8, 0, 7); ctx.fill();
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.5; ctx.stroke();
      drawText(ctx, String(n), R(cx) + 1, R(cy) - 6, { align: 'center', color: '#ffffff' });
    }
  }
  drawGallery(ctx) {
    const a = this.app;
    for (const c of this.cards || []) {
      const got = this.col.ids[c.id], sq = c.press * 2;
      softRect(ctx, c.x + sq, c.y + sq, c.s - sq * 2, c.s - sq * 2, 12, got ? '#ffffff' : 'rgba(255,255,255,0.45)', !!got);
      if (got) drawPictureFit(ctx, c.id, c.x + 4, c.y + 4, c.s - 8, c.s - 8, -1, { fill: 0.8 });
      else drawPictureFit(ctx, c.id, c.x + 6, c.y + 6, c.s - 12, c.s - 12, -1, { sil: '#dcd5ef', fill: 0.75 });
      if (got > 1) for (let i = 0; i < Math.min(5, got - 1); i++) { ctx.fillStyle = '#ffd43b'; ctx.beginPath(); ctx.arc(c.x + c.s - 7 - i * 6, c.y + c.s - 7, 2.2, 0, 7); ctx.fill(); }
    }
    if (this.show) {
      const sr = this.showRect();
      ctx.fillStyle = 'rgba(93,74,126,0.35)'; ctx.fillRect(0, 0, a.W, a.H);
      softRect(ctx, sr.x, sr.y, sr.s, sr.s, 22, COL.stage);
      ctx.save(); rr(ctx, sr.x, sr.y, sr.s, sr.s, 22); ctx.clip();
      drawPicture(ctx, BY[this.show.id], sr.pic.x, sr.pic.y, sr.u, Math.min(this.show.f, ALIVE));
      ctx.restore();
    }
  }
}
void area; void PAL;
