// The drawing page on a phone: swipe to meet one friend at a time, then colour it. Reuses 畫動物's colouring page.
import { ZooGame } from '../../../poke-park/source/src/games/zoo.js';
import { getRig, encodeDrawing, decodeDrawing, finalPaints, bakeRig, bakeBlank, cellPaint, flatten, K_PAGE } from '../../../poke-park/source/src/games/zoo/model.js';
import { FRIENDS } from './world/beast.js';

const R = Math.round, clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
const TINT = { sea: ['#d3f1fb', '#a9dcf3'], savanna: ['#fff1cf', '#fbdba0'], dino: ['#e6f7c8', '#b6e3a0'], polar: ['#eef4ff', '#c4d8fb'], farm: ['#fff3c4', '#c9eb9a'], city: ['#dcefff', '#cdebc4'], space: ['#ded6ff', '#b9b4f2'] };
const NOBADGE = { hidden: true, input: (e) => e, update() {}, draw() {} };

export class PaintGame extends ZooGame {
  constructor(app, on) { super(app, {}); this.on = on; this.badge = NOBADGE; this.saved = {}; this.art = new Map(); this.slideX = 0; this.vx = 0; this.wip = new Map(); }
  enter() { this.layout(); }
  useOv() { return false; }
  load() { return []; }
  save() {}
  /** (re)start choosing in a place; the order is new every time and nobody repeats until all were seen */
  begin(hab) { if (this.hab !== hab) { this.hab = hab; this.deck = []; this.at = 0; } this.openPick(); }
  card(i) { while (this.deck.length <= i) { let s = shuffle(FRIENDS[this.hab]); if (this.deck.length && s[0] === this.deck.at(-1)) s.push(s.shift()); this.deck.push(...s); } return this.deck[i]; }
  level() { return this.fixD ?? super.level(); }
  /** the half-coloured friend: kept when a finger hits "choose another", and across a reload */
  keep() { if (this.state !== 'paint' || !this.touched) return null; const o = encodeDrawing(this.rig, this.dr); delete o.id; this.wip.set(this.key, { o, c: flatten(this.rig, this.canv) }); return o; }
  paintOn(key) {
    const w = this.wip.get(key); this.fixD = w ? w.o.d : null; this.openPaint(key); this.fixD = null; if (!w) return;
    this.dr = decodeDrawing(this.rig, w.o); this.canv = bakeRig(this.rig, (pi, ri, i) => (this.rig.parts[pi].rid && this.rig.parts[pi].rid[ri] != null ? this.shownPaint(pi, ri, i) : null) || null, 2); this.touched = true;
  }
  resume(o) { this.card(this.at); this.deck.splice(this.at, 0, o.a); this.wip.set(o.a, { o }); this.paintOn(o.a); this.on.state('paint'); }
  openPick() { this.keep(); this.state = 'pick'; this.ptr = null; this.card(this.at); this.slideX = 0; this.vx = 0; this.on.state('pick'); }
  // slideX = how far the row has been pulled to the left: finger left -> row goes left, the next friend comes in from the right
  move(n) { if (this.state !== 'pick' || (n < 0 && !this.at)) { this.vx = 0; return; } this.at += n; this.slideX -= n * this.app.W; this.app.sfx('flip'); }
  choose() { if (this.state !== 'pick') return; this.app.sfx('select'); this.paintOn(this.card(this.at)); this.on.state('paint'); }
  line(key) {
    const w = this.wip.get(key); if (w && w.c) return w.c;
    const d = Math.min(this.level(), 3), k = key + d; let c = this.art.get(k);
    if (!c) { const rig = getRig(key, K_PAGE, d); c = flatten(rig, bakeBlank(rig)); this.art.set(k, c); } return c;
  }
  onEvent(e) {
    if (this.state === 'paint') { super.onEvent(e); return; } // its "pick again" button calls openPick()
    if (this.state !== 'pick') return;
    if (e.t === 'down') this.ptr = { id: e.id, x: e.x, x0: e.x, s0: this.slideX };
    const P = this.ptr; if (!P || e.id !== P.id) return;
    if (e.t === 'move') { this.slideX = P.s0 + P.x0 - e.x; if (!this.at && this.slideX < 0) this.slideX *= 0.35; P.x = e.x; P.far = Math.max(P.far || 0, Math.abs(e.x - P.x0)); }
    if (e.t === 'up' || e.t === 'cancel') {
      const dx = P.x0 - P.x; this.ptr = null;
      if (e.t === 'up' && (P.far || 0) < 6 && e.y > this.app.safeTop) this.choose(); else if (Math.abs(dx) > this.app.W * 0.13) this.move(Math.sign(dx));
    }
  }
  release() {
    this.ladder.finish('ok'); this.wip.delete(this.key);
    const o = encodeDrawing(this.rig, this.dr), id = o.id + Math.random().toString(36).slice(2, 8); delete o.id;
    const dom = finalPaints(this.rig, this.dr);
    this.finalCanv = bakeRig(this.rig, (pi, ri, i) => cellPaint(this.rig, this.dr, dom, pi, ri, i), 2);
    this.state = 'alive'; this.aliveT = 0; this.ptr = null; this.app.sfx('reveal');
    const L = this.L; this.fx.stars(L.px + L.pw / 2, L.py + L.ph / 2, 12, 3); this.fx.ring(L.px + L.pw / 2, L.py + L.ph / 2, L.pw * 0.7, '#fff7c2', 26);
    this.at++; this.on.state('sent'); this.on.sent(id, o);
  }
  update(dt, events) {
    this.t += dt; for (const e of events) this.onEvent(e);
    for (const k in this.press) this.press[k] = Math.max(0, this.press[k] - 0.1 * dt);
    if (this.state === 'pick' && !this.ptr) this.slideX += -this.slideX * Math.min(1, 0.2 * dt);
    if (this.state === 'alive') { this.aliveT += dt; if (this.aliveT > 58) { this.state = 'gone'; this.on.flown(); } }
    if (this.state === 'paint' || this.state === 'alive') this.updatePaint(dt);
    this.fx.update(dt);
  }
  paper(ctx) { // calm page in the colours of the place
    const a = this.app, key = a.W + 'x' + a.H + this.hab;
    if (this.bgKey !== key) {
      this.bgKey = key; const c = (this.bg = document.createElement('canvas')); c.width = a.W; c.height = a.H; const g = c.getContext('2d'), [top, bot] = TINT[this.hab] || TINT.sea, q = g.createLinearGradient(0, 0, 0, a.H);
      q.addColorStop(0, top); q.addColorStop(1, bot); g.fillStyle = q; g.fillRect(0, 0, a.W, a.H); document.body.style.background = `linear-gradient(${top},${bot})`; const m = document.querySelector('meta[name=theme-color]'); if (m) m.content = top;
    }
    ctx.drawImage(this.bg, 0, 0);
  }
  draw(ctx) {
    const a = this.app, W = a.W, H = a.H; this.paper(ctx);
    if (this.state === 'pick') {
      const top = a.safeTop, bot = H - this.app.footer, h = bot - top;
      for (let k = -1; k <= 1; k++) {
        const i = this.at + k; if (i < 0) continue; const c = this.line(this.card(i)), z = clamp(Math.floor(Math.min((W * 0.94) / c.width, (h * 0.94) / c.height)), 1, 6), x = W / 2 + k * W - this.slideX, w = c.width * z, hh = c.height * z;
        if (x + w / 2 < 0 || x - w / 2 > W) continue; const y = top + h / 2;
        ctx.globalAlpha = 0.13; ctx.fillStyle = '#2b2622'; ctx.beginPath(); ctx.ellipse(x, y + hh / 2 + 5, w * 0.34, 5, 0, 0, 7); ctx.fill(); ctx.globalAlpha = 1;
        ctx.drawImage(c, R(x - w / 2), R(y - hh / 2), w, hh); // pixel art: stands still, whole pixels, never tilted (tilting makes lines crawl)
      }
    }
    if (this.state === 'paint') this.drawPaint(ctx);
    if (this.state === 'alive') { const k = clamp((this.aliveT - 22) / 34, 0, 1), L = this.L, y = L.py, T = this.aliveT; L.py -= k * k * (H + L.ph); this.aliveT = Math.min(T, 39); this.drawPaint(ctx); this.aliveT = T; L.py = y; }
    this.fx.draw(ctx);
  }
}
