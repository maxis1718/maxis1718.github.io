// The 3D stage. Real perspective: size = 1 / distance, ground rises to the horizon, near things slide more than far ones
// when the view drifts, and everything (props and animals) is drawn far to near so they hide each other.
import { rng, mk, rad, lin, clamp, lerp } from './paint.js';
import { sea } from './sea.js';
import { savanna } from './savanna.js';
import { city } from './city.js';
import { space } from './space.js';
import { dino } from './dino.js';
import { polar } from './polar.js';
import { farm } from './farm.js';
import { Beast, bake, valid } from './beast.js';

export const WORLDS = { sea, savanna, dino, polar, farm, city, space };
export const CAP = 10, ROOMY = 0.04, PACKED = 0.11;
const SLICES = [4.4, 3.3, 2.4, 1.7];

export class Stage {
  constructor(canvas, hab, seed, { maxPx = 2.3e6, sfx = () => {} } = {}) {
    this.c = canvas; this.g = canvas.getContext('2d', { alpha: false }); this.hab = hab; this.seed = seed; this.S = WORLDS[hab]; this.maxPx = maxPx; this.sfx = sfx;
    this.beasts = []; this.queue = []; this.known = new Set(); this.t = 0; this.cool = 0; this.far = this.S.far; this.alive = true; this.resize();
  }
  resize() {
    const r = this.c.getBoundingClientRect(), vw = Math.max(1, r.width), vh = Math.max(1, r.height), dpr = Math.min(window.devicePixelRatio || 1, Math.sqrt(this.maxPx / (vw * vh)));
    const w = Math.round(vw * dpr), h = Math.round(vh * dpr); if (w === this.w && h === this.h) return;
    const old = this.w ? this.w / (2 * this.U) : 0;
    this.c.width = w; this.c.height = h; this.w = w; this.h = h;
    this.fit = 1; this.U = Math.max(w, h * 0.92) * 0.5; if (w < h) this.fit = 0.86; this.fitA = w < h ? 1.12 : 1; // portrait: a bit smaller, same world
    this.hz = h * this.S.hz; this.gh = this.S.gh ? h * this.S.gh : h * 1.02 - this.hz; this.pan = this.S.side ? (this.S.side * w) / this.U : 0; // side-scroller: world units the town slides by per step
    this.pad = Math.ceil(this.U * 0.14);
    const sd = this.seed; this.avenue = this.S.avenue ? this.S.avenue(sd) : 0;
    this.back = this.S.back(w + this.pad, h, this.hz, rng(sd ^ 11)); this.ground = !this.S.ground ? null : this.S.ground(w + this.pad * 2, Math.ceil(this.gh), this, rng(sd ^ 22));
    const world = this.S.build(sd ^ 33, this); this.gate = world.gate; this.props = world.props.sort((a, b) => b.d - a.d); this.air = this.S.init(w, h, rng(sd ^ 44));
    this.shadow = mk(128, 64); { const g = this.shadow.getContext('2d'); g.setTransform(1, 0, 0, 0.5, 0, 0); g.fillStyle = rad(g, 64, 64, 64, [[0, 'rgba(40,20,50,.5)'], [0.5, 'rgba(40,20,50,.28)'], [1, 'rgba(40,20,50,0)']]); g.fillRect(0, 0, 128, 128); }
    this.vig = mk(w / 4, h / 4); { const g = this.vig.getContext('2d'), W = w / 4, H = h / 4, [c, a] = this.S.vig; g.fillStyle = rad(g, W / 2, H * 0.46, Math.hypot(W, H) * 0.6, [[0.58, `rgba(${c},0)`], [1, `rgba(${c},${a})`]]); g.fillRect(0, 0, W, H); }
    this.fogs = this.S.noGround || this.S.side ? [] : SLICES.map((d) => { const c = mk(4, h / 4), g = c.getContext('2d'), y = (this.hz + this.gh / d) / h, a = this.S.fogA; g.fillStyle = lin(g, 0, 0, 0, h / 4, [[0, `rgba(${this.S.fog},${a * 0.15})`], [Math.max(0.01, y - 0.34), `rgba(${this.S.fog},${a * 0.4})`], [Math.max(0.02, y - 0.06), `rgba(${this.S.fog},${a})`], [Math.min(1, y + 0.03), `rgba(${this.S.fog},0)`]]); g.fillRect(0, 0, 4, h / 4); return c; });
    if (old) { const k = this.w / (2 * this.U) / old; for (const b of this.beasts) { b.W = this; b.x *= k; b.size = this.sizeOf(b.def); b.wait = 0; b.then = null; if (!b.floor) b.y = clamp(b.y, 0, this.topY(b.d)); if (b.leaving) { b.leaving = 0; b.leave(); } else b.next(); } }
  }
  sizeOf(def) { return (0.55 + 0.45 * def.size) * (this.S.side ? 0.36 : 0.43) * this.fitA; }
  get vis() { return (d) => this.visAt(d); }
  get scatter() { return (...a) => this.scatterIn(...a); }
  visAt(d) { return (this.w / (2 * this.U)) * d; }
  groundY(d) { return this.S.noGround ? this.h * 0.97 : this.hz + this.gh / d; }
  topY(d) { return ((this.groundY(d) - this.h * 0.03) * d) / this.U; }
  screen(x, d, y = 0) { return { x: this.w / 2 + ((x - (this.cam || 0)) * this.U) / d, y: this.groundY(d) - (y * this.U) / d }; }
  scatterIn(r, n, d0, d1, avoid = []) {
    const out = []; for (let i = 0; i < n * 30 && out.length < n; i++) { const d = lerp(d0, d1, Math.pow(r(), 0.8)), x = r.r(-1.02, 1.02) * this.vis(d); if (d < 1.9 && Math.abs(x) < this.vis(d) * 0.3) continue;
      const a = { x: (x / d) * 1.3, y: 1 / d }; if (out.some((o) => Math.hypot((o.x / o.d) * 1.3 - a.x, (1 / o.d - a.y) * 1.8) < 0.24 / Math.sqrt(d)) || avoid.some(([X, D, q]) => Math.abs(X - x) < q && Math.abs(D - d) < 0.6)) continue; out.push({ x, d }); }
    return out;
  }
  // ---------- animals ----------
  /** drawings already in the room when this screen (re)opens: no parade, just be there */
  async restore(list) { for (const { id, o } of list.slice(-CAP)) { if (this.known.has(id) || !valid(this.hab, o)) continue; this.known.add(id); try { const b = await bake(o); if (this.alive) this.beasts.push(new Beast(o, b, this)); } catch (e) { console.warn('drawing skipped', e); } } }
  add(id, o) { if (this.known.has(id) || !valid(this.hab, o)) return; this.known.add(id); this.queue.push(o); }
  async admit() {
    this.busy = true; const o = this.queue.shift();
    try {
      const b = await bake(o); if (!this.alive) return;
      const here = this.beasts.filter((q) => !q.leaving); if (here.length >= CAP) here[0].leave();
      this.beasts.push(new Beast(o, b, this, true)); this.sfx(this.S.enter); setTimeout(() => this.sfx('critter', { v: b.rig.def.voice, k: o.a }), 500);
    } catch (e) { console.warn('drawing skipped', e); } finally { this.busy = false; this.cool = 110; }
  }
  tap(cx, cy) { const r = this.c.getBoundingClientRect(), x = ((cx - r.left) / r.width) * this.w, y = ((cy - r.top) / r.height) * this.h; let best = null; for (const b of this.beasts) if (b.at && Math.hypot(b.at.x - x, b.at.y - y) < b.at.r + 12 && (!best || b.d < best.d)) best = b; if (best) { best.poke(); this.sfx('critter', { v: best.def.voice, k: best.key }); } return best; }
  // ---------- frame ----------
  /** how much of the picture the friends cover, 0..1+ (big city cars and near friends count for more; eased, so nobody flickers in and out) */
  crowding(dt) { let a = 0; for (const b of this.beasts) if (!b.leaving) { const q = (b.size * this.U) / b.d; a += q * q * 0.6; } const c = a / (this.w * this.h); this.crowd = this.crowd == null ? c : this.crowd + (c - this.crowd) * Math.min(1, dt / 240); return this.crowd; }
  /** first in, first out: the fuller the picture, the sooner the oldest heads off (2.5 minutes when airy, 40 seconds when packed). A handful always stays. */
  recycle(dt) { const c = this.crowding(dt), here = this.beasts.filter((b) => !b.leaving); this.rest = (this.rest || 0) - dt; if (here.length <= 4 || this.rest > 0) return; const k = clamp((c - ROOMY) / (PACKED - ROOMY), 0, 1), stay = 60 * (150 - 110 * k); if (this.t - here[0].born > stay) { here[0].leave(); this.rest = 60 * 7; } }
  step(dt) {
    this.t += dt; this.cam = Math.sin(this.t * 0.0036) * 0.085 + Math.sin(this.t * 0.0013) * 0.035; if (this.S.side) this.cam = 0; this.cool -= dt;
    if (this.queue.length && !this.busy && this.cool <= 0) this.admit();
    this.recycle(dt); for (const b of this.beasts) b.update(dt); if (this.beasts.some((b) => b.gone)) this.beasts = this.beasts.filter((b) => !b.gone);
  }
  draw() {
    const g = this.g, { w, h, hz, gh, U, t } = this, cam = this.cam || 0; g.setTransform(1, 0, 0, 1, 0, 0); g.imageSmoothingEnabled = true;
    if (this.S.tick) this.S.tick(this, this.props, t); if (this.S.sky) this.S.sky(g, this); else g.drawImage(this.back, -this.pad / 2 - (cam * U) / 14, 0); this.S.behind(g, w, h, t, this.air, -this.pad / 2 - (cam * U) / 14, this); // last: how far the back canvas is shifted
   
    const N = this.ground ? 44 : 0; for (let i = 0; i < N; i++) { const y0 = Math.floor((gh * i * i) / (N * N)), y1 = Math.ceil((gh * (i + 1) * (i + 1)) / (N * N)); if (y1 <= y0) continue; const d = gh / ((y0 + y1) / 2); g.drawImage(this.ground, 0, y0, this.ground.width, y1 - y0, -this.pad - (cam * U) / d, hz + y0, this.ground.width, y1 - y0); }
    if (this.S.onGround) this.S.onGround(g, this, this.air);
    const list = this.beasts.slice().sort((a, b) => b.d - a.d); let p = 0, q = 0, f = 0; const P = this.props; if (this.S.tick) P.sort((a, b) => b.d - a.d);
    while (p < P.length || q < list.length) {
      const prop = q >= list.length || (p < P.length && P[p].d >= list[q].d), d = prop ? P[p].d : list[q].d;
      while (f < this.fogs.length && d < SLICES[f]) { g.drawImage(this.fogs[f], 0, 0, w, h); f++; }
      if (prop) this.prop(g, P[p++]); else { const b = list[q++]; this.shade(g, b); b.draw(g); }
    }
    this.S.front(g, w, h, t, this.air, hz); g.drawImage(this.vig, 0, 0, w, h);
  }
  shade(g, b) {
    if (this.S.noGround) { const s = this.screen(b.x, b.d, b.y), w = ((b.size * this.U) / b.d) * 1.8; g.drawImage(this.air.halo, s.x - w / 2, s.y - w / 2, w, w); return; } // a soft light instead of a shadow
    const s = this.screen(b.x, b.d, b.road ? b.y : 0), px = (b.size * U0(this)) / b.d, lift = b.floor ? (b.jump > 0 ? 0.6 : 1) : clamp(1 - b.y / 0.9, 0.12, 0.7), w = px * (b.floor ? 0.95 : 1.1); g.globalAlpha = lift; if (b.slope) { const a = b.slope * b.dir, c = Math.cos(a), n = Math.sin(a); g.setTransform(c, n, -n, c, s.x, s.y); g.drawImage(this.shadow, -w / 2, -w * 0.07, w, w * 0.14); g.setTransform(1, 0, 0, 1, 0, 0); } else if (b.road && b.y > 0) g.drawImage(this.shadow, s.x - w / 2, s.y - w * 0.06, w, w * 0.1); else g.drawImage(this.shadow, s.x - w / 2, s.y - w * 0.12, w, w * 0.24); g.globalAlpha = 1; }
  prop(g, o) {
    if (o.draw) { o.draw(g, this, o); return; }
    const s = this.screen(o.x, o.d), h = (o.h * this.U) / o.d, k = h / o.img.height, w = o.img.width * k, t = this.t; if (s.x + w * 0.6 < 0 || s.x - w * 0.6 > this.w) return;
    if (!o.bend && !o.bare) { const q = w * (o.shade ? 0.5 : 1.05); g.globalAlpha = 0.75; g.drawImage(this.shadow, s.x - q / 2, s.y - q * 0.1, q, q * 0.2); g.globalAlpha = 1; }
    const fx = o.flip ? -1 : 1;
    if (!o.bend) { const a = !o.sway ? 0 : this.S.wind ? o.sway * (this.S.wind(o.x, o.d, t) + 0.3 * Math.sin(t * 0.05 + o.ph)) : (Math.sin(t * 0.028 + o.ph + o.x * 2) + 0.4 * Math.sin(t * 0.067 + o.ph)) * o.sway; g.setTransform(fx, 0, -a, 1, s.x, s.y + h * 0.015); g.drawImage(o.img, -w / 2, -h, w, h); g.setTransform(1, 0, 0, 1, 0, 0); return; }
    // flowing blade: sheared segments joined end to end, the wave travels upward and grows toward the tip
    const n = 12, sh = h / n, src = o.img.height / n, at = (i) => { const q = i / n; return (Math.sin(t * 0.021 * o.amp + o.ph - q * 3.1) * 0.1 + Math.sin(t * 0.0085 + o.x * 1.7) * 0.07 + Math.sin(t * 0.047 + o.ph * 2 - q * 6) * 0.018) * h * Math.pow(q, 1.5); };
    for (let i = 0; i < n; i++) { const a = at(i), b = at(i + 1); g.setTransform(fx, 0, (a - b) / sh, 1, s.x + a, s.y - i * sh + h * 0.01); g.drawImage(o.img, 0, o.img.height - (i + 1) * src, o.img.width, src, -w / 2, -sh - 0.6, w, sh + 1.2); }
    g.setTransform(1, 0, 0, 1, 0, 0);
  }
  stop() { this.alive = false; }
}
const U0 = (s) => s.U;
