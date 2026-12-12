// 塗顏色 — colouring game. A Pokémon colouring page is made at runtime from the official artwork (see color/segment.js):
// a few big regions with 1px ink lines. Tap a paint pot, then tap / drag across the picture: the paint spreads from
// the finger. Any colour is fine (purple Pikachu!). All regions painted -> party, name, big "next" arrow, auto-next.
import { drawBg, drawPanel, roundRect, PAL, drawStar } from '../ui/kit.js';
import { FX } from '../ui/fx.js';
import { loadImage, prepare, pixelSprite, BY_ID, resetFailed } from '../core/poke.js';
import { segment } from './color/segment.js';
import { potsFor, drawPot, makePaint, RAINBOW_P, cleanColour, fromHex, hex } from './color/paint.js';

const R = Math.round;
const FAVS = [25, 1, 4, 7, 393, 702, 235];
// clear shapes, kid-friendly, colour well (checked with tools: /tmp/color contact sheets)
const OTHERS = [133, 39, 172, 152, 255, 252, 387, 390, 501, 656, 722, 728, 810, 816, 183, 311, 312,
  417, 151, 120, 174, 173, 403, 742, 761, 906, 113, 300, 498, 778, 136, 135, 471, 196, 147, 194, 700, 725, 650, 446];
// difficulty: [max fillable regions, min region size as a fraction of the body]
const LEVELS = [[4, 0.06], [5, 0.05], [5, 0.045], [6, 0.04], [6, 0.035], [7, 0.03], [8, 0.027], [8, 0.024], [9, 0.021], [10, 0.019]];
const BLANK = fromHex('#ffffff'), BLANK_SH = fromHex('#ece6f0'), BLANK_DOT = fromHex('#e2dcef');
const INK = fromHex(PAL.ink);

// per-Pokémon segmentation tweaks (busy artwork: fewer, stronger lines)
const TUNE = { 235: { weakFrac: 0.28, speck: 6, inkFrac: 0.46, more: 2 } };
const pageCache = new Map(); // `${id}:${long}:${lvl}` -> Promise<page|null>

function buildPage(id, long, lvl) {
  const key = id + ':' + long + ':' + lvl;
  if (!pageCache.has(key)) {
    pageCache.set(key, loadImage(id).then((im) => new Promise((res) => {
      if (!im) return res(null);
      setTimeout(() => { // yield a frame so the loading sparkle keeps moving
        try {
          const [maxRegions, minFrac] = LEVELS[lvl];
          const p = segment(im, long, Object.assign({ minFrac, weakFrac: 0.2 }, TUNE[id], { maxRegions: maxRegions + ((TUNE[id] || {}).more || 0) }));
          if (p.regions.filter((r) => !r.fixed).length < 2 && lvl > 0) { res(null); return; }
          p.id = id; p.long = long; p.lvl = lvl;
          p.pots = potsFor(p);
          res(p);
        } catch (e) { console.warn(e); res(null); }
      }, 16);
    })));
    if (pageCache.size > 24) pageCache.delete(pageCache.keys().next().value);
  }
  return pageCache.get(key);
}

export class ColorGame {
  constructor(app, opts = {}) {
    this.app = app; this.opts = opts;
    this.fx = new FX();
    this.t = 0;
    this.n = +(app.store.get('color.n') || 0) || 0; // pictures finished ever (for variety)
    this.round = 0;
    this.order = opts.ids ? opts.ids.slice() : this.makeOrder();
    this.state = 'loading';
    this.page = null; this.sel = 0; this.potHop = [];
    this.ptr = null; // active finger {id, kind:'pic'|'pot'|'thumb'|'next', lastX, lastY, painted:Set}
    this.idle = 0; this.doneT = 0; this.hop = 0; this.slide = 0; this.thumbWig = 0; this.nextPress = 0;
    this.lastPaintSfx = -99; this.loadT = 0; this.anims = []; this.fills = [];
  }
  makeOrder() {
    const sh = OTHERS.filter((id) => BY_ID[id]).sort(() => Math.random() - 0.5);
    const out = FAVS.slice();
    // after the favourites: mostly new friends, with a favourite again every 4th picture
    let f = 0;
    for (let i = 0; i < sh.length; i++) { out.push(sh[i]); if (i % 3 === 2) out.push(FAVS[f++ % FAVS.length]); }
    if (this.n >= 7) { // she has seen the favourites already: start with Pikachu, then mix
      return [25].concat(out.slice(7).filter((x) => x !== 25));
    }
    return out;
  }
  enter() {
    const a = this.app;
    a.bgm('paint');
    a.preload(['wow', 'great', 'yay', 'c_red', 'c_orange', 'c_yellow', 'c_green', 'c_blue', 'c_purple', 'c_pink', 'c_brown', 'c_black', 'c_white', 'c_gray']);
    this.startRound();
  }
  exit() { this.dead = true; clearTimeout(this.retryT); clearTimeout(this.warmT); }
  level() { if (this.opts.level != null) return this.opts.level; return Math.min(LEVELS.length - 1, this.round + (this.n >= 12 ? 1 : 0)); }
  startRound() {
    const id = this.order[this.round % this.order.length];
    this.curId = id;
    this.state = 'loading'; this.loadT = 0; this.page = null; this.doneT = 0;
    const token = (this.token = (this.token || 0) + 1);
    const lvl = this.level();
    this.app.preload(['p:' + id]);
    prepare(id, [this.L ? this.L.thumbN : 30]);
    buildPage(id, this.long, lvl).then((p) => {
      if (this.dead || token !== this.token) return;
      if (!p) {
        // never loop synchronously: drop the cached failure, move on a bit later; after a few misses in a row
        // (offline) keep the loading sparkle up and retry the same picture every 1.5 s
        pageCache.delete(id + ':' + this.long + ':' + lvl);
        this.fails = (this.fails || 0) + 1;
        if (this.fails >= 3) { this.retryT = setTimeout(() => { if (!this.dead && token === this.token) { resetFailed(); this.startRound(); } }, 1500); }
        else this.retryT = setTimeout(() => { if (!this.dead && token === this.token) { this.round++; this.startRound(); } }, 50);
        return;
      }
      this.fails = 0;
      this.setPage(p);
    });
  }
  warmNext() { // build the next picture while the party plays (nobody notices a short hitch then)
    const nid = this.order[(this.round + 1) % this.order.length];
    const lvl = Math.min(LEVELS.length - 1, this.level() + 1);
    this.warmT = setTimeout(() => { if (!this.dead) { buildPage(nid, this.long, lvl); prepare(nid, [this.L.thumbN]); } }, 900);
  }
  setPage(p) {
    const W = p.gw + 2, H = p.gh + 2;
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d');
    const img = g.createImageData(W, H);
    this.page = p; this.pc = c; this.pg = g; this.pimg = img; this.px32 = new Uint32Array(img.data.buffer);
    this.fills = p.regions.map((r) => (r.fixed ? makePaint(cleanColour(r.rgb), { fixed: true }) : null));
    this.anims = [];
    this.todo = p.regions.filter((r) => !r.fixed).length;
    // outline mask (outside cells touching the body) + shadow canvas
    const body = (x, y) => x >= 0 && y >= 0 && x < p.gw && y < p.gh && p.lbl[y * p.gw + x] !== -1;
    this.outline = new Uint8Array(W * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const gx = x - 1, gy = y - 1;
      if (body(gx, gy)) continue;
      if (body(gx - 1, gy) || body(gx + 1, gy) || body(gx, gy - 1) || body(gx, gy + 1)) this.outline[y * W + x] = 1;
    }
    const sc = document.createElement('canvas'); sc.width = W; sc.height = H;
    const sg = sc.getContext('2d'), sd = sg.createImageData(W, H), s32 = new Uint32Array(sd.data.buffer);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (this.outline[y * W + x] || body(x - 1, y - 1)) s32[y * W + x] = 0xff000000 | (0x2a << 16) | (0x2c << 8) | 0x4a;
    sg.putImageData(sd, 0, 0);
    this.shadowC = sc;
    this.paintAll();
    this.pots = p.pots;
    this.potHop = this.pots.map(() => 0); this.potLift = this.pots.map(() => 0);
    if (this.sel >= this.pots.length) this.sel = 0;
    // pick a starting pot: the Pokémon's own main colour is selected (so the first tap already looks right)
    this.sel = Math.max(0, this.pots.findIndex((q) => q.real));
    this.state = 'play'; this.slide = 1; this.idle = 0; this.hop = 0;
    this.layout();
  }
  // ---------- layout ----------
  resize(W, H) { this.layout(); }
  layout() {
    const a = this.app, W = a.W, H = a.H;
    const land = W > H * 1.05;
    const L = { land };
    const top = a.safeTop + 4;
    if (!land) {
      const x0 = a.x0, CW = a.CW;
      const slot = Math.floor((CW - 8) / 6), pw = Math.min(46, slot - 2);
      const potH = R(pw * 0.86);
      const trayH = potH + 18, trayY = H - trayH - Math.max(6, R(H * 0.02));
      L.tray = { x: x0 + 2, y: trayY, w: CW - 4, h: trayH };
      L.pots = [];
      for (let i = 0; i < 6; i++) { const sx = x0 + 4 + i * slot + R((CW - 8 - slot * 6) / 2); L.pots.push({ x: sx + R((slot - pw) / 2), y: trayY + 10, w: pw, hit: { x: sx, y: trayY - 14, w: slot, h: trayH + 20 } }); }
      L.thumbN = 30;
      const tw = 40;
      L.thumb = { x: x0 + CW - tw - 6, y: top, w: tw, h: tw };
      L.area = { x: x0 + 4, y: top, w: CW - 8, h: trayY - 8 - top };
    } else {
      const LW = Math.min(W, R(H * 1.75)), lx = R((W - LW) / 2);
      const pw = 44, colW = pw * 2 + 16;
      const cx = lx + LW - colW - 6;
      const tw = 40;
      L.thumbN = 30;
      L.thumb = { x: cx + R((colW - tw) / 2), y: top, w: tw, h: tw };
      const potH = R(pw * 0.86), rowH = potH + 12;
      const trayH = rowH * 3 + 12, trayY = Math.min(H - trayH - 6, Math.max(top + tw + 8, R((H - trayH) / 2) + 20));
      L.tray = { x: cx, y: trayY, w: colW, h: trayH };
      L.pots = [];
      for (let i = 0; i < 6; i++) { const c = i % 2, r = (i / 2) | 0; const px = cx + 6 + c * (pw + 4), py = trayY + 8 + r * rowH; L.pots.push({ x: px, y: py, w: pw, hit: { x: px - 2, y: py - 4, w: pw + 4, h: rowH } }); }
      L.area = { x: lx + 6, y: top, w: cx - lx - 14, h: H - top - 6 };
    }
    // grid size for new pages: biggest integer zoom that still gives a 72..110 px picture
    const ar = L.area;
    let s = 2, long = 72;
    for (let k = 6; k >= 2; k--) { const lg = Math.floor(Math.min(ar.w, ar.h) / k) - 2; if (lg >= 72) { s = k; long = Math.min(110, lg); break; } if (k === 2) { s = 2; long = Math.max(56, Math.min(110, lg)); } }
    if (!this.long) this.long = long; else if (this.state !== 'play') this.long = long;
    this.nextLong = long;
    // current picture placement
    const p = this.page;
    if (p) {
      const pw = p.gw + 2, ph = p.gh + 2;
      let z = Math.max(1, Math.min(6, Math.floor(Math.min(ar.w / pw, ar.h / ph))));
      L.z = z; L.pw = pw * z; L.ph = ph * z;
      L.px = ar.x + R((ar.w - L.pw) / 2);
      L.py = ar.y + R((ar.h - L.ph) / 2);
      // keep clear of the hint thumbnail when there is room
      const th = L.thumb;
      if (!land && L.px + L.pw > th.x && L.py < th.y + th.h + 4) {
        const need = th.y + th.h + 4 - L.py, room = ar.y + ar.h - (L.py + L.ph);
        L.py += Math.max(0, Math.min(need, room));
      }
      const nb = 50;
      L.next = land ? { x: L.tray.x + R((L.tray.w - nb) / 2), y: L.tray.y + R((L.tray.h - nb) / 2), w: nb, h: nb }
        : { x: a.x0 + R((a.CW - nb) / 2), y: L.tray.y + R((L.tray.h - nb) / 2) - 2, w: nb, h: nb };
    }
    this.L = L;
  }
  // ---------- picture pixels ----------
  colAt(paint, x, y, sh) {
    if (!paint) return (x & 1) === 0 && (y & 1) === 0 && ((x + y) & 3) === 0 ? BLANK_DOT : sh ? BLANK_SH : BLANK;
    if (paint.rainbow) { const q = RAINBOW_P[(((x + y + 600) / 4) | 0) % RAINBOW_P.length]; return sh ? q.shade : q.base; }
    return sh ? paint.shade : paint.base;
  }
  put(i, c) { this.px32[i] = 0xff000000 | (R(c[2]) << 16) | (R(c[1]) << 8) | R(c[0]); }
  paintAll() {
    const p = this.page, W = p.gw + 2, H = p.gh + 2;
    this.px32.fill(0);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x;
      if (this.outline[i]) { this.put(i, INK); continue; }
      const gx = x - 1, gy = y - 1;
      if (gx < 0 || gy < 0 || gx >= p.gw || gy >= p.gh) continue;
      const c = gy * p.gw + gx, l = p.lbl[c];
      if (l === -2) this.put(i, INK);
      else if (l >= 0) this.put(i, this.colAt(this.fills[l], gx, gy, p.shade[c]));
    }
    this.pg.putImageData(this.pimg, 0, 0);
  }
  paintRegion(ri, anim) {
    const p = this.page, W = p.gw + 2, r = p.regions[ri];
    for (const c of r.cells) {
      const gx = c % p.gw, gy = (c / p.gw) | 0, i = (gy + 1) * W + gx + 1, sh = p.shade[c];
      if (anim) {
        const d = Math.hypot(gx - anim.ox, gy - anim.oy);
        if (d <= anim.r - 1.5) this.put(i, this.colAt(anim.to, gx, gy, sh));
        else if (d <= anim.r) { const q = anim.to.rainbow ? RAINBOW_P[(((gx + gy + 600) / 4) | 0) % 6] : anim.to; this.put(i, q.light); }
        else this.put(i, this.colAt(anim.from, gx, gy, sh));
      } else this.put(i, this.colAt(this.fills[ri], gx, gy, sh));
    }
  }
  // ---------- input ----------
  cellAt(x, y, rad) {
    const L = this.L, p = this.page; if (!p || !L.z) return -1;
    const ox = L.px + R(this.offX()), oy = L.py + R(this.offY());
    const gx = Math.floor((x - ox) / L.z) - 1, gy = Math.floor((y - oy) / L.z) - 1;
    const at = (X, Y) => (X >= 0 && Y >= 0 && X < p.gw && Y < p.gh ? p.lbl[Y * p.gw + X] : -1);
    const l = at(gx, gy); if (l >= 0) return { ri: l, gx, gy };
    const rr = Math.ceil(rad / L.z);
    let best = null, bd = 1e9;
    for (let dy = -rr; dy <= rr; dy++) for (let dx = -rr; dx <= rr; dx++) {
      const q = at(gx + dx, gy + dy), d = dx * dx + dy * dy;
      if (q >= 0 && d < bd && d <= rr * rr) { bd = d; best = { ri: q, gx: gx + dx, gy: gy + dy }; }
    }
    return best || -1;
  }
  hitR(r, x, y, pad = 0) { return r && x >= r.x - pad && x <= r.x + r.w + pad && y >= r.y - pad && y <= r.y + r.h + pad; }
  potAt(x, y) { if (!this.L.pots) return -1; return this.L.pots.findIndex((p) => this.hitR(p.hit, x, y)); }
  pickPot(i) {
    const a = this.app;
    if (!this.pots || !this.pots[i]) return;
    this.sel = i; this.potHop[i] = 1;
    a.sfx('brush');
    const pt = this.pots[i];
    a.say(pt.rainbow ? 'yay' : pt.name);
    const P = this.L.pots[i];
    this.fx.sparkle(P.x + P.w / 2, P.y + 4, 4, 10);
    if (pt.rainbow) this.fx.burst(P.x + P.w / 2, P.y + 6, 14, RAINBOW_P.map((q) => q.hex), 1.6);
    this.idle = 0;
  }
  paintAt(x, y, rad, stroke) {
    const hit = this.cellAt(x, y, rad);
    if (hit === -1) return false;
    const { ri, gx, gy } = hit;
    if (stroke.has(ri)) return true;
    stroke.add(ri);
    const to = this.pots[this.sel];
    const from = this.fills[ri];
    const same = from && (from === to || (from.hex === to.hex && !from.fixed));
    if (same) { this.fx.sparkle(x, y, 2, 6); return true; }
    const r = this.page.regions[ri];
    let maxD = 0; for (const c of r.cells) { const d = Math.hypot((c % this.page.gw) - gx, ((c / this.page.gw) | 0) - gy); if (d > maxD) maxD = d; }
    this.anims = this.anims.filter((an) => an.ri !== ri);
    const dur = Math.max(8, Math.min(13, 6 + maxD / 6));
    this.anims.push({ ri, ox: gx, oy: gy, r: 0, t: 0, dur, maxD: maxD + 2, from, to });
    this.fills[ri] = to;
    if (this.t - this.lastPaintSfx > 4) { this.app.sfx('paint'); this.lastPaintSfx = this.t; }
    const cols = to.rainbow ? RAINBOW_P.map((q) => q.hex) : [to.hex, hex(to.light), PAL.white];
    this.fx.burst(x, y, 8, cols, 1.3);
    this.fx.sparkle(x, y, 3, 8);
    return true;
  }
  update(dt, events) {
    const a = this.app;
    this.t += dt; this.idle += dt;
    if (!this.L) this.layout();
    for (const e of events) {
      if (e.t === 'key') {
        if (this.state === 'play' && /^[1-6]$/.test(e.key)) this.pickPot(+e.key - 1);
        if (this.state === 'done' && (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowRight')) this.goNext();
        continue;
      }
      if (e.t === 'hover') continue;
      if (e.t === 'down') {
        // the newest finger always wins; a resting palm never blocks
        this.ptr = null;
        this.idle = 0;
        if (this.state === 'loading') { this.fx.sparkle(e.x, e.y, 3, 8); a.sfx('bubble'); continue; }
        if (this.state === 'done' && this.hitR(this.L.next, e.x, e.y, 8)) { this.ptr = { id: e.id, kind: 'next' }; this.nextPress = 1; continue; }
        if (this.page && this.hitR(this.L.thumb, e.x, e.y, 4)) { this.ptr = { id: e.id, kind: 'thumb' }; this.thumbWig = 1; a.sfx('pop'); a.say('p:' + this.curId); continue; }
        const pi = this.potAt(e.x, e.y);
        if (pi >= 0 && this.state !== 'loading') { this.ptr = { id: e.id, kind: 'pot' }; this.pickPot(pi); continue; }
        if (this.page && this.slide < 0.6 && this.state !== "leaving") {
          const st = new Set();
          this.ptr = { id: e.id, kind: 'pic', x: e.x, y: e.y, stroke: st };
          if (!this.paintAt(e.x, e.y, 9, st)) this.fx.sparkle(e.x, e.y, 2, 5);
          if (this.state === 'done') this.doneT = Math.min(this.doneT, 60); // still playing: postpone auto-next
        }
        continue;
      }
      if (!this.ptr || e.id !== this.ptr.id) continue;
      if (e.t === 'move' && this.ptr.kind === 'pic') {
        const P = this.ptr, dx = e.x - P.x, dy = e.y - P.y, d = Math.hypot(dx, dy);
        const n = Math.max(1, Math.ceil(d / 1.5));
        for (let i = 1; i <= n; i++) this.paintAt(P.x + (dx * i) / n, P.y + (dy * i) / n, 3, P.stroke);
        if (d > 3 && Math.random() < 0.5) this.fx.sparkle(e.x, e.y, 1, 4);
        P.x = e.x; P.y = e.y; this.idle = 0;
        if (this.state === 'done') this.doneT = Math.min(this.doneT, 60);
      }
      if (e.t === 'move' && this.ptr.kind === 'pot') {
        // sliding along the tray picks pots too (feels like a xylophone)
        const pi = this.potAt(e.x, e.y); if (pi >= 0 && pi !== this.sel) this.pickPot(pi);
      }
      if (e.t === 'up' || e.t === 'cancel') {
        if (this.ptr.kind === 'next' && e.t === 'up' && this.hitR(this.L.next, e.x, e.y, 12)) this.goNext();
        this.nextPress = 0;
        this.ptr = null;
      }
    }
    // waves
    if (this.anims.length) {
      for (const an of this.anims) { an.t += dt; const k = Math.min(1, an.t / an.dur); an.r = an.maxD * (1 - (1 - k) * (1 - k)); this.paintRegion(an.ri, an); if (k >= 1) { an.end = true; this.paintRegion(an.ri, null); } }
      this.anims = this.anims.filter((an) => !an.end);
      this.pg.putImageData(this.pimg, 0, 0);
    }
    if (this.state === 'play' && this.page && !this.anims.length && this.fills.every((f) => f)) this.celebrate();
    if (this.state === 'done') {
      this.doneT += dt;
      if (this.doneT > 60 * 7.5 && !this.ptr) this.goNext();
    }
    // gentle hint: after a while, sparkle on a still-blank region
    if (this.state === 'play' && this.idle > 300 && ((this.t | 0) % 50) < dt && this.page) {
      const blank = this.page.regions.filter((r, i) => !this.fills[i]);
      if (blank.length) { const r = blank[(Math.random() * blank.length) | 0]; const P = this.gridToBuf(r.spot[0], r.spot[1]); this.fx.sparkle(P.x, P.y, 3, 5); }
    }
    for (let i = 0; i < this.potHop.length; i++) {
      this.potHop[i] = Math.max(0, this.potHop[i] - 0.07 * dt);
      const target = i === this.sel ? 6 : 0;
      this.potLift[i] += (target - this.potLift[i]) * Math.min(1, 0.3 * dt);
    }
    this.thumbWig = Math.max(0, this.thumbWig - 0.04 * dt);
    this.hop = Math.max(0, this.hop - dt);
    if (this.slide > 0) this.slide = Math.max(0, this.slide - 0.06 * dt);
    if (this.state === 'loading') { this.loadT += dt; if (((this.t | 0) % 10) < dt) { const A = this.L.area; this.fx.sparkle(A.x + A.w / 2 + (Math.random() - 0.5) * 50, A.y + A.h / 2 + (Math.random() - 0.5) * 40, 1, 6); } }
    if (this.state === 'leaving') { this.leaveT += dt; if (this.leaveT > 16) { this.round++; this.startRound(); } }
    this.fx.update(dt);
  }
  gridToBuf(gx, gy) { const L = this.L; return { x: L.px + (gx + 1.5) * L.z, y: L.py + (gy + 1.5) * L.z }; }
  celebrate() {
    const a = this.app, L = this.L;
    this.state = 'done'; this.doneT = 0; this.hop = 70;
    this.warmNext();
    this.fx.confetti(a.W, 80);
    this.fx.stars(L.px + L.pw / 2, L.py + L.ph / 2, 10, 3);
    a.sfx('done');
    a.say('wow', () => { if (!this.dead && this.page && this.state !== 'loading') a.say('p:' + this.curId); });
    this.n++; a.store.set('color.n', this.n);
    try {
      const g = JSON.parse(a.store.get('color.gallery') || '[]');
      g.unshift({ id: this.curId, l: this.page.long, v: this.page.lvl, f: this.fills.map((f) => (f.fixed ? 0 : f.hex)) });
      a.store.set('color.gallery', JSON.stringify(g.slice(0, 24)));
    } catch (e) {}
  }
  goNext() {
    if (this.state !== 'done') return;
    this.app.sfx('whoosh');
    this.state = 'leaving'; this.leaveT = 0; this.ptr = null;
  }
  offX() { if (this.state === 'leaving') return -((this.leaveT / 16) ** 2) * (this.app.W); return R(this.slide * this.slide * this.app.W * 0.8); }
  offY() {
    if (this.hop <= 0) return 0;
    const k = 70 - this.hop; // three hops, getting smaller
    if (k < 54) { const ph = (k % 18) / 18, amp = [10, 7, 4][(k / 18) | 0]; return -R(Math.sin(ph * Math.PI) * amp); }
    return 0;
  }
  // ---------- draw ----------
  draw(ctx) {
    const a = this.app, L = this.L, W = a.W, H = a.H;
    drawBg(ctx, W, H, a.t, 'paint');
    if (!L) return;
    // picture
    if (this.page && this.state !== 'loading') {
      const ox = L.px + R(this.offX()), oy = L.py + this.offY();
      const wig = this.state === 'done' && this.hop > 0 && this.hop < 16 ? ((((this.hop / 3) | 0) % 2) ? 1 : -1) * L.z : 0;
      // soft shadow on the "table"
      ctx.globalAlpha = 0.16;
      const sy = L.py + L.ph - L.z;
      const sw = R(L.pw * (0.7 + (this.offY() / 60))), sx = L.px + R(this.offX()) + R((L.pw - sw) / 2);
      roundRect(ctx, sx, sy, sw, Math.max(4, L.z * 2), Math.max(2, L.z), PAL.ink);
      ctx.drawImage(this.shadowC, ox + L.z, oy + L.z * 2, L.pw, L.ph);
      ctx.globalAlpha = 1;
      ctx.drawImage(this.pc, ox + wig, oy, L.pw, L.ph);
    }
    if (this.state === 'loading') this.drawLoading(ctx);
    // hint thumbnail
    if (this.page || this.state === 'loading') this.drawThumb(ctx);
    // tray + pots
    this.drawTray(ctx);
    if (this.state === 'done') this.drawNext(ctx);
    this.fx.draw(ctx);
  }
  drawLoading(ctx) {
    const A = this.L.area, cx = A.x + R(A.w / 2), cy = A.y + R(A.h / 2), t = this.loadT;
    // a paint brush dancing over three paint dots
    for (let i = 0; i < 3; i++) {
      const c = RAINBOW_P[(i * 2 + ((t / 20) | 0)) % 6];
      const dy = R(Math.abs(Math.sin(t * 0.12 + i * 1.1)) * -8);
      roundRect(ctx, cx - 22 + i * 16, cy + dy, 12, 12, 5, PAL.ink);
      roundRect(ctx, cx - 21 + i * 16, cy + dy + 1, 10, 10, 4, c.hex);
      ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.fillRect(cx - 19 + i * 16, cy + dy + 3, 2, 2);
    }
    drawStar(ctx, cx + R(Math.cos(t * 0.07) * 30), cy - 16 + R(Math.sin(t * 0.07) * 10), 1, PAL.yellow);
  }
  drawThumb(ctx) {
    const r = this.L.thumb, wig = this.thumbWig > 0 ? R(Math.sin(this.thumbWig * 20) * 2 * this.thumbWig) : 0;
    drawPanel(ctx, r.x + wig, r.y, r.w, r.h, { color: PAL.white });
    const sp = pixelSprite(this.curId, this.L.thumbN);
    if (sp) ctx.drawImage(sp.img, r.x + wig + R((r.w - sp.w) / 2), r.y + R((r.h - sp.h) / 2));
    else drawStar(ctx, r.x + r.w / 2, r.y + r.h / 2, 1, PAL.yellow);
  }
  drawTray(ctx) {
    const L = this.L, T = L.tray;
    drawPanel(ctx, T.x, T.y, T.w, T.h, { color: PAL.peach });
    if (!this.pots) { // placeholder pots while the very first page loads
      return;
    }
    const done = this.state === 'done';
    for (let i = 0; i < 6 && i < this.pots.length; i++) {
      const P = L.pots[i], sel = i === this.sel;
      const hop = this.potHop[i] > 0 ? Math.sin(this.potHop[i] * Math.PI) * 8 : 0;
      const lift = this.potLift[i] + hop + (sel ? R(Math.sin(this.t * 0.1)) : 0);
      if (done) ctx.globalAlpha = 0.35;
      if (sel) { // glow behind the chosen pot
        const gh = R(P.w * 0.86) + 8;
        roundRect(ctx, P.x - 3, P.y - 3 - R(lift), P.w + 6, gh, 9, PAL.white);
      }
      drawPot(ctx, P.x, P.y, P.w, this.pots[i], { lift, t: this.t });
      if (sel && !done) { // little bouncing arrow under it
        const ax = P.x + R(P.w / 2), ay = P.y + R(P.w * 0.86) + 2 + R(Math.abs(Math.sin(this.t * 0.1)) * 1);
        ctx.fillStyle = PAL.ink; ctx.fillRect(ax - 3, ay + 2, 7, 1); ctx.fillRect(ax - 2, ay + 1, 5, 1); ctx.fillRect(ax - 1, ay, 3, 1);
      }
      ctx.globalAlpha = 1;
    }
  }
  drawNext(ctx) {
    const r = this.L.next, pul = R(Math.sin(this.t * 0.15) * 2) + (this.nextPress ? -2 : 0);
    const appear = Math.min(1, this.doneT / 20);
    if (appear <= 0) return;
    const s = R(r.w * (0.5 + 0.5 * appear)) + pul * 2, x = r.x + R((r.w - s) / 2), y = r.y + R((r.h - s) / 2);
    roundRect(ctx, x, y + 4, s, s, R(s / 2), 'rgba(74,44,42,0.3)');
    roundRect(ctx, x, y, s, s, R(s / 2), PAL.ink);
    roundRect(ctx, x + 3, y + 3, s - 6, s - 6, R(s / 2) - 3, PAL.green);
    roundRect(ctx, x + 6, y + 5, s - 12, R(s * 0.3), R(s * 0.15), 'rgba(255,255,255,0.35)');
    // arrow
    const cx = x + R(s / 2), cy = y + R(s / 2), k = Math.max(1, R(s / 24));
    const arrow = (col, oy) => {
      ctx.fillStyle = col;
      ctx.fillRect(cx - 6 * k, cy - 2 * k + oy, 6 * k, 4 * k);
      for (let i = 0; i < 6; i++) ctx.fillRect(cx + i * k, cy - (6 - i) * k + oy, k, (12 - 2 * i) * k);
    };
    arrow('rgba(74,44,42,0.35)', k); arrow(PAL.white, 0);
  }
}
