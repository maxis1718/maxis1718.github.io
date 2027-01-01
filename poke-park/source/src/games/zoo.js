// 畫動物 — colour an animal, release it, and it comes alive in its habitat (savanna / sea / sky / forest).
// Flow: habitat cards -> living diorama (tap animals: they react; + brush button) -> pick an animal -> colour it
// (same pots / fill / brush / eraser as 塗顏色) -> 「放進去」 any time after the first stroke -> it lifts off the page,
// shrinks and runs / swims / flies into the habitat; the others come to say hello. Drawings persist per habitat.
// The dioramas are painted smooth at device resolution on an overlay canvas that sits exactly over the game canvas
// (animals and UI stay crisp pixel art on it); the colouring page uses the normal game canvas.
import { drawBg, drawPanel, drawTile, roundRect, PAL, drawStar, drawIcon, drawIconButton } from '../ui/kit.js';
import { FX } from '../ui/fx.js';
import { drawPot, RAINBOW_P, hex } from './color/paint.js';
import { Ladder, LevelBadge } from '../core/progress.js';
import { ANIMALS, HABITATS, HAB_KEYS } from './zoo/animals.js';
import { getRig, newDrawing, encodeDrawing, decodeDrawing, finalPaints, bakeRig, bakeFrom, bakeBlank, demoDrawing,
  flatten, drawRig, makeBlink, comp, cellPaint, groupMembers, POTS, ERASE, K_PAGE, colAt } from './zoo/model.js';
import { isShade } from './zoo/shapes.js';
import { drawBack, drawFront, geo, HAB_COL } from './zoo/habitats.js';
import { spawn, update as agentUpdate, pose, isGround } from './zoo/motion.js';

const R = Math.round;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const ease = (k) => k * k * (3 - 2 * k);
const CAP = 12;
const TOOLS = ['fill', 'brush', 'brush_s', 'eraser'];
const HAB_SFX = { savanna: 'pop', sea: 'bubble', sky: 'twinkle', forest: 'pop' };
const FLYERS = ['fly', 'glide', 'flutter', 'buzz', 'swim', 'jet'];

export class ZooGame {
  constructor(app, opts = {}) {
    this.app = app; this.opts = opts; this.fx = new FX(); this.wfx = new FX(); this.t = 0;
    this.ladder = new Ladder(app, 'zoo', { max: 4, per: 2, demote: 0, legacy: () => 3 });
    this.badge = new LevelBadge(app, this.ladder);
    this.state = 'menu'; this.hab = null; this.press = {}; this.ptr = null;
    this.saved = {}; for (const h of HAB_KEYS) this.saved[h] = this.load(h);
    this.sel = Math.max(0, POTS.findIndex((p) => p.name === 'c_yellow'));
    this.potHop = POTS.map(() => 0); this.potLift = POTS.map(() => 0); this.toolHop = {};
    this.tool = TOOLS.includes(app.store.get('color.tool')) ? app.store.get('color.tool') : 'fill';
    this.cam = { z: 1, x: 0, y: 0 };
  }
  // ---------- persistence ----------
  load(h) { try { const a = JSON.parse(this.app.store.get('zoo.' + h) || '[]'); return Array.isArray(a) ? a.filter((o) => o && ANIMALS[o.a] && ANIMALS[o.a].hab === h) : []; } catch (e) { return []; } }
  save(h) { try { this.app.store.set('zoo.' + h, JSON.stringify(this.saved[h])); } catch (e) { console.warn(e); } }
  // ---------- lifecycle ----------
  enter() {
    const a = this.app;
    a.bgm('paint');
    if (document.getElementById('c') && !this.ov) {
      const c = document.createElement('canvas');
      c.style.cssText = 'position:fixed;left:0;top:0;pointer-events:none;z-index:2;display:none';
      document.body.appendChild(c); this.ov = c; this.octx = c.getContext('2d');
    }
    // leaving the scene: hide the overlay at once so the shell's circle wipe shows
    this.go0 = a.go; a.go = (n, o) => { this.hideOv = true; if (this.ov) this.ov.style.display = 'none'; this.go0.call(a, n, o); };
    this.layout();
    if (this.opts.hab) this.openHab(this.opts.hab);
  }
  exit() {
    this.dead = true;
    if (this.go0) this.app.go = this.go0;
    if (this.ov) { try { this.ov.remove(); } catch (e) {} this.ov = null; }
  }
  resize() { this.layout(); if (this.hab && this.agents) this.rebuildAgents(); }
  syncOv() {
    const c = this.ov; if (!c) return false;
    const main = document.getElementById('c'); if (!main) return false;
    const r = main.getBoundingClientRect(), S = this.app.S, W = this.app.W * S, H = this.app.H * S;
    if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
    const st = c.style, L = r.left + 'px', T = r.top + 'px', Wc = r.width + 'px', Hc = r.height + 'px';
    if (st.left !== L) st.left = L; if (st.top !== T) st.top = T; if (st.width !== Wc) st.width = Wc; if (st.height !== Hc) st.height = Hc;
    return true;
  }
  useOv() { return !this.hideOv && (this.state === 'menu' || this.state === 'hab' || (this.state === 'alive' && this.aliveT >= 40)); }
  // ---------- layout ----------
  layout() {
    const a = this.app, W = a.W, H = a.H, land = W > H * 1.05, top = a.safeTop + 4;
    const L = { land, top };
    {
      const gap = 10, x0 = land ? R(W * 0.07) : a.x0 + 8, w0 = land ? W - x0 * 2 : a.CW - 16, y0 = top + 4, h0 = H - y0 - 12;
      const cw = R((w0 - gap) / 2), ch = R((h0 - gap) / 2);
      L.cards = HAB_KEYS.map((hb, i) => ({ hab: hb, x: x0 + (i % 2) * (cw + gap), y: y0 + ((i / 2) | 0) * (ch + gap), w: cw, h: ch }));
    }
    {
      const cols = land ? 3 : 2, rows = land ? 2 : 3, gap = 10;
      const x0 = land ? R(W * 0.1) : a.x0 + 8, w0 = land ? W - x0 * 2 : a.CW - 16, y0 = top + 6, h0 = H - y0 - 12;
      const cw = R((w0 - gap * (cols - 1)) / cols), ch = R((h0 - gap * (rows - 1)) / rows);
      L.picks = []; for (let i = 0; i < 6; i++) L.picks.push({ x: x0 + (i % cols) * (cw + gap), y: y0 + ((i / cols) | 0) * (ch + gap), w: cw, h: ch });
    }
    L.back = { x: 36, y: 4, w: 26, h: 26 };
    const bs = clamp(R(Math.min(W, H) * 0.15), 50, 66);
    L.add = { x: W - bs - 12, y: H - bs - 12, w: bs, h: bs };
    const NP = 12;
    if (!land) {
      const x0 = a.x0, CW = a.CW, tb = CW >= 270 ? 38 : 34, tg = 3;
      L.tools = TOOLS.map((t, i) => ({ t, x: x0 + 4 + i * (tb + tg), y: top, w: tb, h: tb }));
      L.thumb = { x: x0 + CW - 46, y: top - 1, w: 40, h: 40 };
      const slot = Math.floor((CW - 8) / 6), pw = Math.min(44, slot - 3), rowH = R(pw * 0.86) + 10;
      const trayH = rowH * 2 + 12, trayY = H - trayH - Math.max(6, R(H * 0.02));
      L.tray = { x: x0 + 2, y: trayY, w: CW - 4, h: trayH };
      L.pots = [];
      for (let i = 0; i < NP; i++) { const c = i % 6, r = (i / 6) | 0, sx = x0 + 4 + c * slot + R((CW - 8 - slot * 6) / 2), py = trayY + 9 + r * rowH;
        L.pots.push({ x: sx + R((slot - pw) / 2), y: py, w: pw, hit: { x: sx, y: py - (r ? 2 : 12), w: slot, h: rowH + (r ? 10 : 12) } }); }
      L.area = { x: x0 + 4, y: top + tb + 6, w: CW - 8, h: trayY - 6 - (top + tb + 6) };
      const nb = 56; L.next = { x: x0 + CW - nb - 6, y: trayY - nb - 8, w: nb, h: nb };
    } else {
      const LW = Math.min(W, R(H * 1.9)), lx = R((W - LW) / 2);
      const rowH = Math.min(58, Math.floor((H - top - 16) / 6)), pw = Math.min(44, Math.floor((rowH - 9) / 0.86));
      const trayW = pw * 2 + 20, trayH = rowH * 6 + 10, trayY = Math.max(top, R((H - trayH) / 2) + 6);
      L.tray = { x: lx + 4, y: trayY, w: trayW, h: trayH };
      L.pots = [];
      for (let i = 0; i < NP; i++) { const c = i % 2, r = (i / 2) | 0, px = L.tray.x + 7 + c * (pw + 6), py = trayY + 8 + r * rowH; L.pots.push({ x: px, y: py, w: pw, hit: { x: px - 3, y: py - 3, w: pw + 6, h: rowH } }); }
      const tb = Math.min(46, Math.floor((H - top - 40 - 70) / 4) - 6), colW = Math.max(tb, 56) + 12, cx = lx + LW - colW - 4;
      L.thumb = { x: cx + R((colW - 40) / 2), y: top - 1, w: 40, h: 40 };
      L.tools = TOOLS.map((t, i) => ({ t, x: cx + R((colW - tb) / 2), y: top + 48 + i * (tb + 6), w: tb, h: tb }));
      const nb = 60; L.next = { x: cx + R((colW - nb) / 2), y: Math.min(H - nb - 8, top + 48 + 4 * (tb + 6) + 8), w: nb, h: nb };
      const ax = L.tray.x + trayW + 8; L.area = { x: ax, y: top, w: cx - 8 - ax, h: H - top - 8 };
    }
    this.L = L;
    if (this.rig) this.placePage();
  }
  placePage() {
    const L = this.L, A = L.area, b = this.rig.box;
    const z = clamp(Math.floor(Math.min(A.w / b.w, A.h / b.h)), 1, 6);
    L.z = z; L.pw = b.w * z; L.ph = b.h * z; L.px = A.x + R((A.w - L.pw) / 2); L.py = A.y + R((A.h - L.ph) / 2);
  }
  // ---------- habitats ----------
  worldK(def, depth = 1) {
    // foreground animals ~18-25% of the scene height: sizes are compressed so small ones stay big enough to see
    const a = this.app, base = Math.min(a.H, a.W * 1.6) * 0.0022;
    return Math.max(0.3, R(base * (0.75 + 0.35 * def.size) * depth * 20) / 20);
  }
  depthOf(ag) { if (!ag.ground) return 1; const b = this.G.band; return 0.75 + 0.35 * clamp((ag.y - b[0]) / (b[1] - b[0]), 0, 1); }
  makeAgent(o, entry) {
    const def = ANIMALS[o.a]; if (!def) return null;
    const d = clamp(o.d | 0, 0, 3), hi = getRig(o.a, K_PAGE, d), dr = decodeDrawing(hi, o), dom = finalPaints(hi, dr);
    const ag = { key: o.a, def, id: o.id, o, hi, dr, dom, ground: isGround(def, this.hab), u: this.G.u };
    spawn(ag, this.G, entry);
    this.skin(ag);
    return ag;
  }
  skin(ag) {
    const k = this.worldK(ag.def, this.depthOf(ag));
    if (ag.k === k) return;
    ag.k = k; ag.rig = getRig(ag.key, k, ag.hi.d); ag.halfW = ag.rig.box.w / 2 + 4; ag.halfH = ag.rig.box.h / 2; ag.canv = bakeFrom(ag.rig, ag.hi, ag.dr, ag.dom); makeBlink(ag.rig, ag.canv);
  }
  setGeo(h) { const a = this.app; this.G = geo(h, a.W, a.H); this.G.u = Math.min(a.W, a.H) / 400; }
  openHab(h) {
    this.hab = h; this.state = 'hab'; this.cam = { z: 1, x: this.app.W / 2, y: this.app.H / 2 }; this.camT = null; this.newAg = null;
    this.setGeo(h);
    this.agents = this.saved[h].map((o) => this.makeAgent(o)).filter(Boolean); this.agentsHab = h;
    this.wfx.clear();
  }
  rebuildAgents() {
    const a = this.app; this.setGeo(this.hab);
    for (const ag of this.agents) {
      ag.u = this.G.u; ag.x = clamp(ag.x, 10, a.W - 10);
      if (ag.ground) ag.y = clamp(ag.y, this.G.band[0], this.G.band[1]);
      if (['climb', 'swing', 'perch'].includes(ag.def.move) || !ag.ground) spawn(ag, this.G);
      ag.k = null; this.skin(ag);
    }
  }
  // ---------- pick ----------
  openPick() {
    this.state = 'pick'; this.pickT = 0; this.ptr = null;
    const d = this.level();
    this.pickArt = HABITATS[this.hab].map((key) => { const rig = getRig(key, 0.5, Math.min(d, 1)); return { key, c: flatten(rig, bakeBlank(rig)) }; });
  }
  level() { return clamp(this.ladder.play - 1, 0, 3); }
  // ---------- paint ----------
  openPaint(key) {
    const d = this.level();
    this.key = key; this.rig = getRig(key, K_PAGE, d); this.C = comp(this.rig);
    this.dr = newDrawing(this.rig); this.touched = false;
    this.canv = bakeRig(this.rig, () => null, 2);
    this.shade = this.rig.parts.map((p) => { const a = new Uint8Array(p.P.lbl.length); for (let i = 0; i < a.length; i++) if (p.P.lbl[i] >= 0) a[i] = isShade(p.P, i, 2) ? 1 : 0; return a; });
    this.anims = []; this.dirty = new Set(); this.state = 'paint'; this.slide = 1; this.idle = 0; this.ptr = null;
    this.placePage();
  }
  put(pi, i, rgb) { const o = this.canv[pi]; o.px[i] = 0xff000000 | (R(rgb[2]) << 16) | (R(rgb[1]) << 8) | R(rgb[0]); this.dirty.add(pi); }
  cellRgb(pi, i, paint) { const P = this.rig.parts[pi].P; return colAt(paint, P.gx0 + (i % P.gw), P.gy0 + ((i / P.gw) | 0), this.shade[pi][i]); }
  shownPaint(pi, ri, i) { const rid = this.rig.parts[pi].rid[ri], b = this.dr.brush[pi][i]; return b === ERASE ? null : b || this.dr.fills[rid]; }
  paintRegion(rid, an) {
    const r = this.rig.regions[rid], P = this.rig.parts[r.pi].P;
    for (const i of P.regs[r.ri].cells) {
      if (an) {
        const gx = P.gx0 + (i % P.gw), gy = P.gy0 + ((i / P.gw) | 0), d = Math.hypot(gx - an.ox, gy - an.oy);
        if (d <= an.r - 1.5) this.put(r.pi, i, this.cellRgb(r.pi, i, an.to));
        else if (d <= an.r) this.put(r.pi, i, (an.to.rainbow ? RAINBOW_P[((gx + gy + 600) / 4 | 0) % 6] : an.to).light);
        else { const b = this.dr.brush[r.pi][i]; this.put(r.pi, i, this.cellRgb(r.pi, i, b === ERASE ? null : b || an.from)); }
      } else this.put(r.pi, i, this.cellRgb(r.pi, i, this.shownPaint(r.pi, r.ri, i)));
    }
  }
  pageCell(x, y) { const L = this.L; return { fx: (x - L.px - this.offX()) / L.z + this.C.x, fy: (y - L.py) / L.z + this.C.y }; }
  hitCell(x, y, rad) {
    const C = this.C, { fx, fy } = this.pageCell(x, y), gx = Math.floor(fx), gy = Math.floor(fy);
    const at = (X, Y) => { const lx = X - C.x, ly = Y - C.y; if (lx < 0 || ly < 0 || lx >= C.w || ly >= C.h) return null; const j = ly * C.w + lx; if (C.R[j] < 0) return null; const rid = this.rig.parts[C.P[j]].rid[C.R[j]]; return rid != null && !this.rig.regions[rid].fixed ? j : null; };
    const j0 = at(gx, gy); let best = j0 != null ? [j0, gx, gy] : null;
    if (!best) { const rr = Math.ceil(rad / this.L.z); let bd = 1e9; for (let dy = -rr; dy <= rr; dy++) for (let dx = -rr; dx <= rr; dx++) { const q = at(gx + dx, gy + dy), d = dx * dx + dy * dy; if (q != null && d < bd && d <= rr * rr) { bd = d; best = [q, gx + dx, gy + dy]; } } }
    if (!best) return null;
    const [jj, X, Y] = best, pi = C.P[jj], ri = C.R[jj];
    return { pi, ri, rid: this.rig.parts[pi].rid[ri], i: C.L[jj], gx: X, gy: Y };
  }
  fillAt(x, y, rad, stroke) {
    const h = this.hitCell(x, y, rad); if (!h) return false;
    if (stroke.has(h.rid)) return true;
    const to = POTS[this.sel];
    for (const rid of groupMembers(this.rig, h.rid)) {
      stroke.add(rid);
      const r = this.rig.regions[rid], P = this.rig.parts[r.pi].P, from = this.dr.fills[rid];
      const hasBrush = P.regs[r.ri].cells.some((i) => this.dr.brush[r.pi][i]);
      if (from === to && !hasBrush) continue;
      let maxD = 0; for (const i of P.regs[r.ri].cells) { const d = Math.hypot(P.gx0 + (i % P.gw) - h.gx, P.gy0 + ((i / P.gw) | 0) - h.gy); if (d > maxD) maxD = d; }
      this.anims = this.anims.filter((an) => an.rid !== rid);
      this.anims.push({ rid, ox: h.gx, oy: h.gy, r: 0, t: 0, dur: clamp(6 + maxD / 6, 8, 14), maxD: maxD + 2, from, to });
      this.dr.fills[rid] = to;
    }
    this.mark();
    if (this.t - (this.lastPaintSfx || -99) > 4) { this.app.sfx('paint'); this.lastPaintSfx = this.t; }
    this.fx.burst(x, y, 8, to.rainbow ? RAINBOW_P.map((q) => q.hex) : [to.hex, hex(to.light), PAL.white], 1.3);
    this.fx.sparkle(x, y, 3, 8);
    return true;
  }
  brushRad() { const z = this.L.z || 3; return this.tool === 'brush_s' ? Math.max(1.6, 5 / z) : Math.max(2.4, 10 / z); }
  brushAt(x, y, stroke) {
    const C = this.C, { fx, fy } = this.pageCell(x, y), r = this.brushRad(), r2 = (r + 0.25) ** 2;
    const erase = this.tool === 'eraser', paint = erase ? ERASE : POTS[this.sel];
    if (!erase && stroke.rid == null) { const h = this.hitCell(x, y, 4); if (!h) return false; stroke.rid = h.rid; }
    let changed = false;
    for (let gy = Math.floor(fy - r); gy <= Math.ceil(fy + r); gy++) for (let gx = Math.floor(fx - r); gx <= Math.ceil(fx + r); gx++) {
      const dx = gx + 0.5 - fx, dy = gy + 0.5 - fy; if (dx * dx + dy * dy > r2) continue;
      const lx = gx - C.x, ly = gy - C.y; if (lx < 0 || ly < 0 || lx >= C.w || ly >= C.h) continue;
      const j = ly * C.w + lx, ri = C.R[j]; if (ri < 0) continue;
      const pi = C.P[j], rid = this.rig.parts[pi].rid[ri]; if (rid == null || this.rig.regions[rid].fixed) continue;
      if (!erase && rid !== stroke.rid) continue;
      if (this.anims.some((an) => an.rid === rid)) continue;
      const i = C.L[j], cur = this.dr.brush[pi][i];
      const nv = erase ? (this.dr.fills[rid] ? ERASE : null) : paint;
      if (cur === nv) continue;
      this.dr.brush[pi][i] = nv;
      this.put(pi, i, this.cellRgb(pi, i, this.shownPaint(pi, ri, i)));
      changed = true;
    }
    if (changed && !erase) this.mark();
    return changed;
  }
  mark() { if (!this.touched) { this.touched = true; this.nextPop = 1; this.app.sfx('twinkle'); } }
  pickPot(i) {
    this.sel = i; this.potHop[i] = 1; if (this.tool === 'eraser') this.setTool(this.lastPaintTool || 'fill', true);
    this.app.sfx('brush'); const P = this.L.pots[i]; this.fx.sparkle(P.x + P.w / 2, P.y + 4, 4, 10);
    if (POTS[i].rainbow) this.fx.burst(P.x + P.w / 2, P.y + 6, 14, RAINBOW_P.map((q) => q.hex), 1.6);
    this.idle = 0;
  }
  setTool(t, quiet) {
    if (t !== 'eraser') this.lastPaintTool = t;
    this.tool = t; this.toolHop[t] = 1; this.app.store.set('color.tool', t);
    if (!quiet) { this.app.sfx(t === 'fill' ? 'pop' : 'brush'); const r = this.L.tools.find((q) => q.t === t); if (r) this.fx.sparkle(r.x + r.w / 2, r.y + r.h / 2, 4, 10); }
  }
  /** test helper: colour with the animal's own colours (frac < 1 leaves some regions white) */
  autoColour(frac = 1) {
    if (this.state !== 'paint') return;
    const demo = demoDrawing(this.rig);
    this.dr.fills = demo.fills.map((f, i) => (i / demo.fills.length < frac ? f : null));
    this.rig.regions.forEach((r, rid) => { if (!r.fixed) this.paintRegion(rid, null); });
    this.touched = true;
  }
  // ---------- release: come alive ----------
  release() {
    const a = this.app;
    this.ladder.finish('ok');
    const o = encodeDrawing(this.rig, this.dr);
    const list = this.saved[this.hab];
    list.push(o);
    this.leavingId = list.length > CAP ? list.shift().id : null;
    this.save(this.hab);
    const dom = finalPaints(this.rig, this.dr);
    this.finalCanv = bakeRig(this.rig, (pi, ri, i) => cellPaint(this.rig, this.dr, dom, pi, ri, i), 2);
    this.state = 'alive'; this.aliveT = 0; this.ptr = null; this.newO = o; this.agentsReady = false;
    a.sfx('reveal');
    const L = this.L; this.fx.stars(L.px + L.pw / 2, L.py + L.ph / 2, 12, 3); this.fx.ring(L.px + L.pw / 2, L.py + L.ph / 2, L.pw * 0.7, '#fff7c2', 26);
  }
  startWorld() {
    const a = this.app, h = this.hab;
    this.setGeo(h);
    if (!(this.agents && this.agentsHab === h)) this.agents = this.saved[h].filter((o) => o !== this.newO).map((o) => this.makeAgent(o)).filter(Boolean);
    this.agentsHab = h;
    const def = ANIMALS[this.key], G = this.G;
    let ey = G.band ? (G.band[0] + G.band[1]) / 2 : a.H / 2;
    if (def.move === 'crawl' && G.floor) ey = (G.floor[0] + G.floor[1]) / 2;
    const ag = this.makeAgent(this.newO, { x: a.W / 2, y: ey }); ag.isNew = true;
    this.agents.push(ag); this.newAg = ag;
    if (this.leavingId) { const old = this.agents.find((q) => q.id === this.leavingId); if (old) old.state = 'leave'; }
    this.cam = { z: 2.2, x: ag.x, y: ag.y - 20 }; this.camT = 0; this.greetT = 0;
  }
  // ---------- update ----------
  update(dt, events) {
    const a = this.app;
    this.t += dt;
    this.badge.hidden = this.state !== 'paint';
    if (this.state === 'paint') events = this.badge.input(events);
    this.badge.update(dt);
    for (const e of events) this.onEvent(e);
    for (const k in this.press) this.press[k] = Math.max(0, this.press[k] - 0.1 * dt);
    if (this.state === 'alive') {
      this.aliveT += dt;
      if (this.aliveT >= 40 && !this.agentsReady) { this.agentsReady = true; this.startWorld(); }
      if (this.aliveT >= 84) { this.state = 'hab'; this.greetT = 60; a.sfx('whoosh'); }
    }
    if (this.state === 'hab' || (this.state === 'alive' && this.agentsReady)) this.updateWorld(dt);
    if (this.state === 'paint' || this.state === 'alive') this.updatePaint(dt);
    if (this.state === 'pick') this.pickT += dt;
    this.fx.update(dt); this.wfx.update(dt);
  }
  updatePaint(dt) {
    if (this.anims.length) {
      for (const an of this.anims) {
        an.t += dt; const k = Math.min(1, an.t / an.dur); an.r = an.maxD * (1 - (1 - k) ** 2);
        this.paintRegion(an.rid, an);
        if (k >= 1) { an.end = true; const r = this.rig.regions[an.rid]; for (const i of this.rig.parts[r.pi].P.regs[r.ri].cells) this.dr.brush[r.pi][i] = null; this.paintRegion(an.rid, null); }
      }
      this.anims = this.anims.filter((an) => !an.end);
    }
    if (this.dirty.size) { for (const pi of this.dirty) { const o = this.canv[pi]; o.g.putImageData(o.img, 0, 0); } this.dirty.clear(); }
    for (let i = 0; i < this.potHop.length; i++) { this.potHop[i] = Math.max(0, this.potHop[i] - 0.07 * dt); this.potLift[i] += ((i === this.sel ? 6 : 0) - this.potLift[i]) * Math.min(1, 0.3 * dt); }
    for (const k in this.toolHop) this.toolHop[k] = Math.max(0, this.toolHop[k] - 0.08 * dt);
    if (this.slide > 0) this.slide = Math.max(0, this.slide - 0.06 * dt);
    if (this.nextPop > 0) this.nextPop = Math.max(0, this.nextPop - dt / 24);
    this.idle += dt;
    if (this.state === 'paint' && this.idle > 300 && ((this.t | 0) % 50) < dt) {
      const blank = this.rig.regions.map((r, i) => i).filter((i) => !this.rig.regions[i].fixed && !this.dr.fills[i] && this.C.visN[i] > 6);
      if (blank.length) {
        const r = this.rig.regions[blank[(Math.random() * blank.length) | 0]], P = this.rig.parts[r.pi].P, cells = P.regs[r.ri].cells.filter((i) => this.C.vis[r.pi][i]);
        const i = cells[(cells.length / 2) | 0], L = this.L;
        if (i != null) this.fx.sparkle(L.px + (P.gx0 + (i % P.gw) - this.C.x + 0.5) * L.z, L.py + (P.gy0 + ((i / P.gw) | 0) - this.C.y + 0.5) * L.z, 3, 5);
      }
    }
  }
  updateWorld(dt) {
    const a = this.app, G = this.G; if (!this.agents) return;
    for (const ag of this.agents) {
      ag.gt = this.t;
      agentUpdate(ag, dt, G, this.agents);
      if (ag.hello) { ag.hello = 0; const p = this.w2s(ag.x, ag.y - this.agH(ag)); this.wfx.hearts(p.x, p.y, 2); if (Math.random() < 0.5) a.sfx('giggle', { high: Math.random() < 0.5 }); }
      if (ag.ground && ag.moving && ((this.t | 0) % 30) < dt) this.skin(ag);
    }
    if (this.agents.some((q) => q.gone)) this.agents = this.agents.filter((q) => !q.gone);
    if (this.newAg && this.camT != null) {
      // arrival camera: zoomed on the newcomer, easing back out to the whole habitat
      this.camT += dt; const k = ease(Math.min(1, this.camT / 140)), ag = this.newAg;
      this.cam.z = 2.2 + (1 - 2.2) * k;
      this.cam.x = ag.x + (a.W / 2 - ag.x) * k; this.cam.y = ag.y - 20 + (a.H / 2 - ag.y + 20) * k;
      if (this.state === 'hab' && this.greetT > 0) {
        this.greetT -= dt;
        if (this.greetT <= 0) {
          for (const o of this.agents) if (o !== ag && o.state !== 'leave') { o.greet = 90; o.greetX = ag.x; const p = this.w2s(o.x, o.y - this.agH(o)); this.wfx.hearts(p.x, p.y, 2); }
          ag.happy = 50; a.sfx('cheer'); const p = this.w2s(ag.x, ag.y - this.agH(ag)); this.wfx.stars(p.x, p.y, 10, 2.4);
        }
      }
      if (this.camT >= 140) { this.camT = null; this.newAg = null; this.cam = { z: 1, x: a.W / 2, y: a.H / 2 }; }
    }
  }
  agH(ag) { return ag.rig ? ag.rig.box.h * 0.6 : 20; }
  w2s(x, y) { const a = this.app, c = this.cam; if (c.z === 1) return { x, y }; return { x: (x - this.camCx()) * c.z + a.W / 2, y: (y - this.camCy()) * c.z + a.H / 2 }; }
  s2w(x, y) { const a = this.app, c = this.cam; if (c.z === 1) return { x, y }; return { x: (x - a.W / 2) / c.z + this.camCx(), y: (y - a.H / 2) / c.z + this.camCy() }; }
  camCx() { const a = this.app, h = a.W / (2 * this.cam.z); return clamp(this.cam.x, h, a.W - h); }
  camCy() { const a = this.app, h = a.H / (2 * this.cam.z); return clamp(this.cam.y, h, a.H - h); }
  hit(r, x, y, pad = 0) { return r && x >= r.x - pad && x <= r.x + r.w + pad && y >= r.y - pad && y <= r.y + r.h + pad; }
  onEvent(e) {
    const a = this.app, L = this.L;
    if (e.t === 'key' || e.t === 'hover') return;
    if (e.t === 'down') {
      this.ptr = null;
      if (this.state === 'menu') {
        const i = L.cards.findIndex((c) => this.hit(c, e.x, e.y)); if (i >= 0) { this.ptr = { id: e.id, kind: 'card', i }; this.press['c' + i] = 1; a.sfx('tap'); }
      } else if (this.state === 'hab') {
        if (this.hit(L.back, e.x, e.y, 6)) { this.ptr = { id: e.id, kind: 'back' }; this.press.back = 1; return; }
        if (this.hit(L.add, e.x, e.y, 8)) { this.ptr = { id: e.id, kind: 'add' }; this.press.add = 1; a.sfx('tap'); return; }
        this.tapWorld(e.x, e.y);
      } else if (this.state === 'pick') {
        if (this.hit(L.back, e.x, e.y, 6)) { this.ptr = { id: e.id, kind: 'back' }; this.press.back = 1; return; }
        const i = L.picks.findIndex((c) => this.hit(c, e.x, e.y)); if (i >= 0) { this.ptr = { id: e.id, kind: 'pick', i }; this.press['p' + i] = 1; a.sfx('tap'); }
      } else if (this.state === 'paint') {
        this.idle = 0;
        if (this.touched && this.hit(L.next, e.x, e.y, 6)) { this.ptr = { id: e.id, kind: 'next' }; this.press.next = 1; return; }
        if (this.hit(L.thumb, e.x, e.y, 4)) { this.ptr = { id: e.id, kind: 'toPick' }; this.press.thumb = 1; a.sfx('tap'); return; }
        const ti = L.tools.findIndex((q) => this.hit(q, e.x, e.y, 3)); if (ti >= 0) { this.ptr = { id: e.id, kind: 'tool' }; this.setTool(TOOLS[ti]); return; }
        const pi = L.pots.findIndex((p) => this.hit(p.hit, e.x, e.y)); if (pi >= 0) { this.ptr = { id: e.id, kind: 'pot' }; this.pickPot(pi); return; }
        if (this.slide < 0.6) {
          const st = new Set(), brush = this.tool !== 'fill';
          this.ptr = { id: e.id, kind: brush ? 'brush' : 'pic', x: e.x, y: e.y, stroke: st };
          if (brush) { if (this.brushAt(e.x, e.y, st)) this.brushFx(e.x, e.y, true); else this.fx.sparkle(e.x, e.y, 1, 4); }
          else if (!this.fillAt(e.x, e.y, 9, st)) this.fx.sparkle(e.x, e.y, 2, 5);
        }
      }
      return;
    }
    const P = this.ptr; if (!P || e.id !== P.id) return;
    if (e.t === 'move') {
      if (P.kind === 'pic') { const dx = e.x - P.x, dy = e.y - P.y, n = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 1.5)); for (let i = 1; i <= n; i++) this.fillAt(P.x + (dx * i) / n, P.y + (dy * i) / n, 3, P.stroke); P.x = e.x; P.y = e.y; this.idle = 0; }
      else if (P.kind === 'brush') { const dx = e.x - P.x, dy = e.y - P.y, n = Math.max(1, Math.ceil(Math.hypot(dx, dy) / Math.max(1, this.brushRad() * (L.z || 3) * 0.4))); let any = false; for (let i = 1; i <= n; i++) any = this.brushAt(P.x + (dx * i) / n, P.y + (dy * i) / n, P.stroke) || any; if (any) this.brushFx(e.x, e.y, false); P.x = e.x; P.y = e.y; this.idle = 0; }
      else if (P.kind === 'pot') { const pi = L.pots.findIndex((p) => this.hit(p.hit, e.x, e.y)); if (pi >= 0 && pi !== this.sel) this.pickPot(pi); }
      return;
    }
    if (e.t === 'up' || e.t === 'cancel') {
      const up = e.t === 'up';
      if (P.kind === 'card' && up && this.hit(L.cards[P.i], e.x, e.y, 8)) { a.sfx('select'); this.openHab(HAB_KEYS[P.i]); }
      if (P.kind === 'back' && up && this.hit(L.back, e.x, e.y, 10)) { a.sfx('tap'); this.state = this.state === 'pick' ? 'hab' : 'menu'; }
      if (P.kind === 'add' && up && this.hit(L.add, e.x, e.y, 12)) { a.sfx('select'); this.openPick(); }
      if (P.kind === 'pick' && up && this.hit(L.picks[P.i], e.x, e.y, 8)) { a.sfx('select'); this.openPaint(HABITATS[this.hab][P.i]); }
      if (P.kind === 'toPick' && up && this.hit(L.thumb, e.x, e.y, 10)) this.openPick();
      if (P.kind === 'next' && up && this.hit(L.next, e.x, e.y, 12) && this.state === 'paint') this.release();
      this.ptr = null;
    }
  }
  tapWorld(sx, sy) {
    const a = this.app, w = this.s2w(sx, sy);
    let best = null, bd = 1e9;
    for (const ag of this.agents || []) {
      if (ag.state === 'leave' || !ag.rig) continue;
      const c = this.agCentre(ag), rad = Math.max(ag.rig.box.w, ag.rig.box.h) * 0.55 + 10, d = Math.hypot(c.x - w.x, c.y - w.y);
      if (d < rad && d < bd) { bd = d; best = ag; }
    }
    if (best) {
      best.happy = 50; if (FLYERS.includes(best.def.move)) best.spin = 1;
      const c = this.agCentre(best), p = this.w2s(c.x, c.y - best.rig.box.h * 0.4);
      this.wfx.hearts(p.x, p.y, 4); this.wfx.sparkle(p.x, p.y, 4, 12);
      a.sfx('critter', { v: best.def.voice });
      return;
    }
    this.wfx.ring(sx, sy, 22, '#ffffff', 20); this.wfx.sparkle(sx, sy, 3, 8);
    a.sfx(HAB_SFX[this.hab] || 'pop');
    for (const ag of this.agents || []) { const d = Math.hypot(ag.x - w.x, ag.y - w.y); if (d < 70 * this.G.u && !['climb', 'swing', 'perch'].includes(ag.def.move)) { ag.flee = 30; ag.fleeDir = ag.x >= w.x ? 1 : -1; } }
  }
  agCentre(ag) { const b = ag.rig.box, an = this.anchor(ag); return { x: ag.x + (b.x + b.w / 2 - an.ax), y: ag.y + (b.y + b.h / 2 - an.ay) }; }
  anchor(ag) {
    const rig = ag.rig, b = rig.box, k = rig.k, mv = ag.def.move;
    if (ag.ground || mv === 'crawl') return { ax: b.x + b.w / 2, ay: 100 * k };
    if (mv === 'climb') return { ax: 50 * k, ay: 30 * k };
    if (mv === 'swing') return { ax: 30 * k, ay: 18 * k };
    if (mv === 'perch') return { ax: 44 * k, ay: 80 * k };
    return { ax: b.x + b.w / 2, ay: b.y + b.h / 2 };
  }
  brushFx(x, y, first) {
    if (this.t - (this.lastBrushSfx || -99) > 9 || first) { this.app.sfx('brush'); this.lastBrushSfx = this.t; }
    const q = this.tool === 'eraser' ? null : POTS[this.sel];
    if (Math.random() < (first ? 1 : 0.35)) { if (q) this.fx.burst(x, y, first ? 5 : 2, q.rainbow ? RAINBOW_P.map((c) => c.hex) : [q.hex, hex(q.light)], 0.8); else this.fx.sparkle(x, y, 1, 4); }
  }
  offX() { return R(this.slide * this.slide * this.app.W * 0.8); }
  // ---------- draw ----------
  draw(ctx) {
    const a = this.app, W = a.W, H = a.H;
    const ovOn = this.useOv() && this.syncOv();
    if (this.ov) { const want = ovOn ? 'block' : 'none'; if (this.ov.style.display !== want) this.ov.style.display = want; }
    if (this.state === 'paint' || this.state === 'alive' || this.state === 'pick') drawBg(ctx, W, H, a.t, 'paint');
    else { ctx.fillStyle = this.state === 'hab' && this.hab ? HAB_COL[this.hab] : PAL.paper; ctx.fillRect(0, 0, W, H); }
    if (this.state === 'pick') this.drawPick(ctx);
    if (this.state === 'paint' || this.state === 'alive') this.drawPaint(ctx);
    this.fx.draw(ctx);
    if (this.state === 'paint') this.badge.draw(ctx);
    if (ovOn) this.drawOv();
  }
  drawOv() {
    const a = this.app, S = a.S, g = this.octx, W = a.W, H = a.H;
    g.setTransform(1, 0, 0, 1, 0, 0); g.imageSmoothingEnabled = true;
    if (this.state === 'menu') this.drawMenu(g);
    else if (this.state === 'alive') {
      // circle reveal of the habitat around the lifted animal; outside it the page (game canvas) shows through
      g.clearRect(0, 0, W * S, H * S);
      const k = ease(clamp((this.aliveT - 40) / 36, 0, 1)), L = this.L, cx = (L.px + L.pw / 2) * S, cy = (L.py + L.ph / 2) * S;
      g.save(); g.beginPath(); g.arc(cx, cy, Math.hypot(W, H) * S * k + 1, 0, Math.PI * 2); g.clip();
      this.drawWorld(g); g.restore();
      this.drawLifted(g, true);
    } else this.drawWorld(g);
    // the shell's HOME / SOUND (the real ones are under this canvas)
    g.setTransform(S, 0, 0, S, 0, 0); g.imageSmoothingEnabled = false;
    drawIconButton(g, a.chrome.home.x, a.chrome.home.y, 26, 'home', {});
    drawIconButton(g, a.chrome.mute.x, a.chrome.mute.y, 26, a.audio && a.audio.muted ? 'sound_off' : 'sound_on', {});
    g.setTransform(1, 0, 0, 1, 0, 0);
  }
  drawWorld(g) {
    const a = this.app, S = a.S, W = a.W, H = a.H, z = this.cam.z, cx = this.camCx(), cy = this.camCy();
    const ox = (W / 2 - cx * z) * S, oy = (H / 2 - cy * z) * S;
    g.setTransform(z, 0, 0, z, ox, oy); g.imageSmoothingEnabled = true;
    drawBack(g, this.hab, W * S, H * S, this.t);
    const all = this.agents || [], list = all.filter((q) => q.ground).sort((p, q) => p.y - q.y).concat(all.filter((q) => !q.ground));
    for (const ag of list) this.drawShadow(g, ag, z, ox, oy, S);
    g.imageSmoothingEnabled = false;
    for (const ag of list) this.drawAgent(g, ag, z, ox, oy, S);
    g.setTransform(z, 0, 0, z, ox, oy); g.imageSmoothingEnabled = true;
    drawFront(g, this.hab, W * S, H * S, this.t);
    g.setTransform(S, 0, 0, S, 0, 0); g.imageSmoothingEnabled = false;
    this.wfx.draw(g);
    if (this.state === 'hab') { this.drawBackBtn(g); this.drawAddBtn(g); }
  }
  drawShadow(g, ag, z, ox, oy, S) {
    if (!ag.rig) return;
    const mv = ag.def.move, w = ag.rig.box.w * 0.42;
    let y = ag.y + 1, al = 0.24;
    if (ag.ground || mv === 'crawl') { if (mv === 'hop' && ag.jump > 0) al *= 1 - Math.sin(ag.jump * Math.PI) * 0.5; }
    else if (mv === 'perch') { y = ag.y + 2; al = 0.15; }
    else if (this.hab === 'sea') { y = this.G.bed + 8; al = 0.1; }
    else return;
    g.setTransform(z * S, 0, 0, z * S, ox, oy);
    const grd = g.createRadialGradient(ag.x, y, 0, ag.x, y, w);
    grd.addColorStop(0, `rgba(60,40,30,${al})`); grd.addColorStop(1, 'rgba(60,40,30,0)');
    g.fillStyle = grd; g.save(); g.translate(ag.x, y); g.scale(1, 0.24); g.translate(-ag.x, -y); g.beginPath(); g.arc(ag.x, y, w, 0, Math.PI * 2); g.fill(); g.restore();
  }
  drawAgent(g, ag, z, ox, oy, S) {
    if (!ag.rig || (ag.hidden && this.state === 'alive')) return;
    const { P, base } = pose(ag, ag.rig), an = this.anchor(ag);
    g.setTransform(z * S, 0, 0, z * S, ox, oy);
    const flip = !ag.def.front && ag.face < 0;
    drawRig(g, ag.rig, ag.canv, P, { x: ag.x, y: ag.y + (base.dy || 0), s: 1, flip, rot: (base.rot || 0) * (flip ? -1 : 1), sy: base.sy, ax: an.ax, ay: an.ay, blink: ag.blink < 0, m0: [z * S, 0, 0, z * S, ox, oy] });
  }
  drawBackBtn(g) {
    const r = this.L.back, p = this.press.back || 0;
    drawIconButton(g, r.x, r.y, r.w, 'star', { press: p, color: PAL.lemon });
    // cover the star with a little 2x2 map of the habitats
    const cx = r.x + 13, cy = r.y + 11 + R(p * 2), cols = ['#ffd8a8', '#a5d8ff', '#e7f5ff', '#b2f2bb'];
    roundRect(g, cx - 9, cy - 8, 19, 17, 3, PAL.lemon);
    for (let i = 0; i < 4; i++) { g.fillStyle = PAL.ink; g.fillRect(cx - 8 + (i % 2) * 9, cy - 7 + ((i / 2) | 0) * 8, 8, 7); g.fillStyle = cols[i]; g.fillRect(cx - 7 + (i % 2) * 9, cy - 6 + ((i / 2) | 0) * 8, 6, 5); }
  }
  drawAddBtn(g) {
    const r = this.L.add, p = this.press.add || 0, empty = !this.agents || !this.agents.length;
    const pul = empty ? R(Math.abs(Math.sin(this.t * 0.08)) * 3) : 0, s = r.w + pul * 2, x = r.x - pul, y = r.y - pul + R(p * 3);
    roundRect(g, x, y + 4, s, s, R(s / 2), 'rgba(74,44,42,0.3)');
    roundRect(g, x, y, s, s, R(s / 2), PAL.ink);
    roundRect(g, x + 3, y + 3, s - 6, s - 6, R(s / 2) - 3, PAL.orange);
    roundRect(g, x + 7, y + 5, s - 14, R(s * 0.28), R(s * 0.14), 'rgba(255,255,255,0.35)');
    drawIcon(g, 'brush', x + R(s / 2) - 1, y + R(s / 2) + 1, PAL.white, 3);
    const bx = x + s - 16, by = y - 3;
    roundRect(g, bx, by, 20, 20, 10, PAL.ink); roundRect(g, bx + 2, by + 2, 16, 16, 8, PAL.green);
    g.fillStyle = PAL.white; g.fillRect(bx + 9, by + 5, 2, 10); g.fillRect(bx + 5, by + 9, 10, 2);
    if (empty && ((this.t / 20) | 0) % 2) drawStar(g, x - 6, y + 6, 0.8);
  }
  drawMenu(g) {
    const a = this.app, S = a.S, L = this.L;
    g.setTransform(S, 0, 0, S, 0, 0); g.imageSmoothingEnabled = false;
    drawBg(g, a.W, a.H, a.t, 'park');
    L.cards.forEach((c, i) => {
      const p = this.press['c' + i] || 0, bob = p ? 0 : R(Math.sin(this.t / 40 + i * 1.7) * 1.2);
      g.setTransform(S, 0, 0, S, 0, 0); g.imageSmoothingEnabled = false;
      const inn = drawTile(g, c.x, c.y + bob, c.w, c.h, { color: HAB_COL[c.hab], press: p });
      const ix = inn.x - 2, iy = inn.y - 2, iw = inn.w + 4, ih = inn.h + 4;
      g.setTransform(1, 0, 0, 1, ix * S, iy * S); g.imageSmoothingEnabled = true;
      g.save(); g.beginPath(); if (g.roundRect) g.roundRect(0, 0, iw * S, ih * S, 6 * S); else g.rect(0, 0, iw * S, ih * S); g.clip();
      drawBack(g, c.hab, iw * S, ih * S, this.t, true);
      g.restore();
      // her animals living there: little icons along the bottom
      g.setTransform(S, 0, 0, S, 0, 0); g.imageSmoothingEnabled = false;
      const icons = this.saved[c.hab].length ? this.iconsFor(c.hab) : [];
      if (icons.length) {
        const size = clamp(R(Math.min(iw / 6.5, ih * 0.34)), 14, 40);
        const maxShow = Math.max(1, Math.floor((iw - 12) / (size * 0.82))), show = icons.slice(-maxShow);
        const totalW = (show.length - 1) * size * 0.82 + size;
        let x = ix + R((iw - totalW) / 2); const yb = iy + ih - 5;
        g.globalAlpha = 0.55; roundRect(g, ix + 5, yb - size - 4, iw - 10, size + 6, 7, '#ffffff'); g.globalAlpha = 1;
        show.forEach((ic, j) => {
          const sc = Math.min(size / ic.width, size / ic.height), w = R(ic.width * sc), h = R(ic.height * sc);
          const hop = R(Math.max(0, Math.sin(this.t / 18 + j * 1.3)) * 2);
          g.drawImage(ic, R(x + (size - w) / 2), yb - h - hop, w, h); x += size * 0.82;
        });
      } else if (((this.t / 24 + i) | 0) % 2) drawStar(g, ix + iw - 12, iy + 12, 0.8);
    });
  }
  iconsFor(h) {
    this.icons = this.icons || {};
    const list = this.saved[h], key = list.map((o) => o.id).join(',');
    if (this.icons[h] && this.icons[h].key === key) return this.icons[h].c;
    const out = list.map((o) => {
      const d = clamp(o.d | 0, 0, 3), hi = getRig(o.a, K_PAGE, d), dr = decodeDrawing(hi, o), dom = finalPaints(hi, dr);
      const lo = getRig(o.a, 0.32, d); return flatten(lo, bakeFrom(lo, hi, dr, dom));
    });
    this.icons[h] = { key, c: out };
    return out;
  }
  drawPick(ctx) {
    const L = this.L;
    this.drawBackBtn(ctx);
    L.picks.forEach((c, i) => {
      const art = this.pickArt[i]; if (!art) return;
      const p = this.press['p' + i] || 0, appear = clamp((this.pickT - i * 4) / 14, 0, 1);
      if (appear <= 0) return;
      const bob = R(Math.sin(this.t / 30 + i * 1.3) * 1.5), yy = c.y + R((1 - ease(appear)) * 30);
      const inn = drawTile(ctx, c.x, yy, c.w, c.h, { color: PAL.white, press: p });
      const sc = Math.max(1, Math.floor(Math.min((inn.w - 4) / art.c.width, (inn.h - 4) / art.c.height)));
      const w = art.c.width * sc, h = art.c.height * sc;
      ctx.drawImage(art.c, inn.x + R((inn.w - w) / 2), inn.y + R((inn.h - h) / 2) + bob, w, h);
    });
  }
  drawPaint(ctx) {
    const L = this.L, T = this.state === 'alive' ? this.aliveT : 0, out = this.state === 'alive' ? ease(clamp(T / 30, 0, 1)) : 0;
    if (this.state === 'paint') {
      const ox = L.px + this.offX();
      ctx.globalAlpha = 0.16; roundRect(ctx, ox + R(L.pw * 0.15), L.py + L.ph - L.z * 2, R(L.pw * 0.7), Math.max(4, L.z * 2), L.z, PAL.ink); ctx.globalAlpha = 1;
      for (const pi of this.rig.zOrder) { const P = this.rig.parts[pi].P; ctx.drawImage(this.canv[pi].c, ox + (P.gx0 - this.C.x) * L.z, L.py + (P.gy0 - this.C.y) * L.z, P.gw * L.z, P.gh * L.z); }
    } else this.drawLifted(ctx, false);
    // the UI slides away when she releases the animal
    ctx.save(); ctx.translate(-R(out * 170), 0); this.drawTray(ctx); ctx.restore();
    ctx.save(); ctx.translate(R(out * 170), 0); this.drawTools(ctx); this.drawThumb(ctx); if (this.touched) this.drawNext(ctx); ctx.restore();
  }
  /** the coloured animal lifting off the page; on the overlay (dev) it shrinks into its spot in the habitat */
  drawLifted(g, dev) {
    const a = this.app, L = this.L, T = this.aliveT, S = dev ? a.S : 1;
    if (dev ? T < 40 : T >= 40) return;
    const k1 = ease(clamp(T / 36, 0, 1)), k2 = ease(clamp((T - 40) / 40, 0, 1));
    const rig = this.rig, b = rig.box;
    let x = L.px + L.pw / 2, y = L.py + L.ph / 2 - k1 * 12, s = L.z * (1 + k1 * 0.08);
    if (dev && this.newAg) {
      const ag = this.newAg, c = this.agCentre(ag), pc = this.w2s(c.x, c.y), ws = this.cam.z * (ag.rig.k / rig.k);
      x += (pc.x - x) * k2; y += (pc.y - y) * k2; s += (ws - s) * k2;
      if (k2 >= 0.999) return;
      ag.hidden = true;
    }
    const P = rig.parts.map((p) => { const r = p.pd.role; return { rot: /^(leg|tail|wing|fluke|tent|fin|arm)/.test(r) ? Math.sin(T * 0.35 + p.pi) * 0.3 * k1 : 0 }; });
    g.setTransform(S, 0, 0, S, 0, 0); g.imageSmoothingEnabled = false;
    if (!dev) { g.globalAlpha = 0.18; g.fillStyle = PAL.ink; g.beginPath(); g.ellipse(L.px + L.pw / 2, L.py + L.ph - L.z * 2, L.pw * 0.32 * (1 - k1 * 0.25), L.z * 2, 0, 0, Math.PI * 2); g.fill(); g.globalAlpha = 1; }
    drawRig(g, rig, this.finalCanv, P, { x, y, s, rot: Math.sin(T * 0.3) * 0.04 * k1, ax: b.x + b.w / 2, ay: b.y + b.h / 2, m0: [S, 0, 0, S, 0, 0] });
    g.setTransform(1, 0, 0, 1, 0, 0);
    if (!dev && ((T | 0) % 4) === 0 && T > 4) this.fx.sparkle(x + (Math.random() - 0.5) * L.pw * 0.8, y + (Math.random() - 0.5) * L.ph * 0.8, 1, 6);
  }
  drawThumb(ctx) {
    const r = this.L.thumb, p = this.press.thumb || 0, y = r.y + R(p * 2);
    drawPanel(ctx, r.x, y, r.w, r.h, { color: PAL.white });
    const cx = r.x + R(r.w / 2) - 2, cy = y + R(r.h / 2) - 1, k = 2;
    ctx.fillStyle = PAL.ink;
    ctx.fillRect(cx, cy - k, 6 * k, 3 * k);
    for (let i = 0; i < 5; i++) ctx.fillRect(cx - i * k, cy - (5 - i) * k + k / 2, k, (10 - 2 * i) * k);
  }
  drawTray(ctx) {
    const L = this.L, T = L.tray;
    drawPanel(ctx, T.x, T.y, T.w, T.h, { color: PAL.peach });
    for (let i = 0; i < L.pots.length; i++) {
      const P = L.pots[i], sel = i === this.sel, hop = this.potHop[i] > 0 ? Math.sin(this.potHop[i] * Math.PI) * 8 : 0;
      const lift = this.potLift[i] + hop + (sel ? R(Math.sin(this.t * 0.1)) : 0);
      if (sel && this.tool !== 'eraser') roundRect(ctx, P.x - 3, P.y - 3 - R(lift), P.w + 6, R(P.w * 0.86) + 8, 9, PAL.white);
      drawPot(ctx, P.x, P.y, P.w, POTS[i], { lift, t: this.t });
    }
  }
  drawTools(ctx) {
    const L = this.L, cur = POTS[this.sel];
    for (const b of L.tools) {
      const on = b.t === this.tool, hop = this.toolHop[b.t] ? R(Math.sin(this.toolHop[b.t] * Math.PI) * 4) : 0, y = b.y - (on ? 2 : 0) - hop;
      roundRect(ctx, b.x, b.y + 3, b.w, b.h, 8, 'rgba(74,44,42,0.25)');
      roundRect(ctx, b.x, y, b.w, b.h, 8, PAL.ink);
      roundRect(ctx, b.x + 2, y + 2, b.w - 4, b.h - 4, 6, on ? PAL.lemon : PAL.white);
      if (on) { ctx.fillStyle = PAL.yellow; ctx.fillRect(b.x + 3, y + b.h - 5, b.w - 6, 2); }
      const cx = b.x + R(b.w / 2), cy = y + R(b.h / 2);
      if (b.t === 'fill') drawIcon(ctx, 'paint_bucket', cx, cy, PAL.ink, 2);
      else if (b.t === 'eraser') {
        const f = (x, yy, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(cx + x * 2, cy + yy * 2, w * 2, h * 2); };
        for (let i = 0; i < 6; i++) f(-6 + i, 2 - i, 6, 4, PAL.ink);
        for (let i = 0; i < 6; i++) f(-1 + i, -3 - i, 6, 4, PAL.ink);
        for (let i = 0; i < 5; i++) { f(-5 + i, 2 - i, 4, 3, '#ffffff'); f(0 + i, -3 - i, 4, 3, '#ff8fb8'); }
      } else {
        drawIcon(ctx, 'brush', cx - 2, cy - 2, PAL.ink, b.t === 'brush' ? 2 : 1);
        const d = b.t === 'brush' ? 7 : 4, dx = b.x + b.w - d - 5, dy = y + b.h - d - 6;
        roundRect(ctx, dx - 1, dy - 1, d + 2, d + 2, R(d / 2) + 1, PAL.ink);
        roundRect(ctx, dx, dy, d, d, R(d / 2), cur && !cur.rainbow ? cur.hex : '#ff8a8a');
      }
    }
  }
  drawNext(ctx) {
    // 「放進去」: green button = a little habitat window with an arrow going in. Always there after the 1st stroke.
    const r = this.L.next, pop = this.nextPop > 0 ? Math.sin(this.nextPop * Math.PI) : 0, p = this.press.next || 0;
    const pul = R(Math.sin(this.t * 0.12) * 1.5) - R(p * 2), s = R(r.w * (1 + pop * 0.25)) + pul * 2, x = r.x + R((r.w - s) / 2), y = r.y + R((r.h - s) / 2);
    roundRect(ctx, x, y + 4, s, s, R(s / 2), 'rgba(74,44,42,0.3)');
    roundRect(ctx, x, y, s, s, R(s / 2), PAL.ink);
    roundRect(ctx, x + 3, y + 3, s - 6, s - 6, R(s / 2) - 3, PAL.green);
    roundRect(ctx, x + 7, y + 5, s - 14, R(s * 0.26), R(s * 0.13), 'rgba(255,255,255,0.35)');
    const hw = R(s * 0.42), hx = x + R(s * 0.46), hy = y + R((s - hw) / 2);
    roundRect(ctx, hx - 2, hy - 2, hw + 4, hw + 4, 6, PAL.ink);
    roundRect(ctx, hx, hy, hw, hw, 4, { savanna: '#ffe0c0', sea: '#a6e0fa', sky: '#bfe6ff', forest: '#e3f6cf' }[this.hab] || PAL.sky);
    ctx.fillStyle = { savanna: '#f0cf7a', sea: '#f7e3b2', sky: '#ffffff', forest: '#8fd06a' }[this.hab] || PAL.green;
    ctx.fillRect(hx, hy + R(hw * 0.64), hw, hw - R(hw * 0.64));
    const ax = x + R(s * 0.36), ay = y + R(s / 2), k = Math.max(1, R(s / 26));
    ctx.fillStyle = PAL.white;
    ctx.fillRect(ax - 7 * k, ay - k, 6 * k, 2 * k);
    for (let i = 0; i < 5; i++) ctx.fillRect(ax - 2 * k + i * k, ay - (5 - i) * k, k, (10 - 2 * i) * k);
    if (pop > 0 || ((this.t / 16) | 0) % 5 === 0) drawStar(ctx, x + s - 4, y + 6, 0.7);
  }
}
