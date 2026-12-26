// 找找看 — seek-and-find with real hiding. Pokémon hide behind / inside things (bushes, trees, rocks, flower beds,
// clouds, sand castles, waves, palm trees, buckets, toy chests, curtains, cushions, baskets...). Only a part peeks out
// (top of the head / ears from behind, a tail or hand from beside a trunk or curtain); some are completely inside and
// only come out when she taps their hiding spot (it rustles; empty spots just wiggle with a cute sound). The wanted
// card shows whom to find (colour; silhouette on the top level). Right one -> pops out with sparkles and flies into a
// slot on the card. Wrong one -> peeks up, wiggles, soft sound, no penalty. Idle 8 s (or a few misses) -> the target's
// hiding spot shakes + sparkles. Tapping the wanted card wiggles + lights it up (and nudges the target's spot).
// Every spot (and its peeking friend) stays inside a safe rect: below the top 44 px chrome/badge, never cut by edges. 3 finds = round -> the friends dance, confetti, next scene. Sound effects only.
// Ramp (core/progress.js Ladder: remembered between visits, warm-up round one level easier; 5 pts per level): half visible -> a third + 1 inside -> a quarter + 2 inside
// (a target may be inside) -> only ears/tail + look-alikes + silhouette card.
import { drawPanel, drawStar, roundRect, PAL } from '../ui/kit.js';
import { FX } from '../ui/fx.js';
import { prepare, pixelSprite } from '../core/poke.js';
import { Picker } from './seek/pick.js';
import { backdrop, prop, THEMES, SPOTS, SPOT, DECOR, rnd } from './seek/scenery.js';
import { Ladder, LevelBadge, quality } from '../core/progress.js';

const R = Math.round;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const STAGES = [
  { spots: 6, mons: 4, inside: 0, tIn: 0, f: 0.5, alike: false, sil: false },
  { spots: 8, mons: 5, inside: 1, tIn: 0, f: 0.36, alike: false, sil: false },
  { spots: 10, mons: 6, inside: 2, tIn: 1, f: 0.27, alike: false, sil: false },
  { spots: 12, mons: 7, inside: 2, tIn: 1, f: 0.19, alike: true, sil: true },
];
const PER = 5;
const HINT_AFTER = 480, HINT_EVERY = 120, AUTO_NEXT = 330, TAP_NEXT = 80, MIN_HIT = 44;
const backOut = (p) => { const q = p - 1, k = 1.7; return 1 + (k + 1) * q * q * q + k * q * q; };
const easeIO = (k) => (k < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2);
const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };

export class SeekGame {
  constructor(app) {
    this.app = app; this.fx = new FX(); this.picker = new Picker();
    this.t = 0; this.wins = 0; this.themeI = (Math.random() * THEMES.length) | 0; this.seed = (Math.random() * 1e4) | 0;
    this.r = null; this.L = null; this.last = new Map();
    this.ladder = new Ladder(app, 'seek', { max: STAGES.length, per: 5 });
    this.badge = new LevelBadge(app, this.ladder);
  }
  enter() { this.app.bgm('park'); this.newRound(); }
  exit() { this.fx.clear(); this.r = null; }
  get stage() { return STAGES[Math.min(STAGES.length, this.ladder.play) - 1]; }

  // ------------------------------------------------------------------ round setup
  newRound(tries = 0) {
    const st = this.stage;
    const { cast, targets } = this.picker.scene(st.mons, st.alike);
    const theme = THEMES[this.themeI++ % THEMES.length];
    const seed = ++this.seed;
    const nDecor = 2 + Math.min(2, this.ladder.play - 1);
    this.r = {
      st, theme, seed, targets, ti: -1, found: [], cardId: null, cardFlip: 1, cardWob: 0, cardPop: 0, reveal: 0,
      spots: [], decor: [], bugs: [], slots: shuffle([...Array(40).keys()]), phase: 'load', pt: 0, idle: 0, wrong: 0, hintT: 0,
      cel: null, tries, nDecor, wrongs: 0, hints: 0, time: 0,
    };
    this.makeSpots(cast);
    this.layout();
    this.load();
  }

  makeSpots(cast) {
    const r = this.r, st = r.st, kinds = SPOTS[r.theme];
    // kinds: varied, sky kinds (cloud / wave) at most one
    let sky = 0;
    for (let i = 0; i < st.spots; i++) {
      let kind;
      for (let g = 0; g < 10; g++) { kind = kinds[(Math.random() * kinds.length) | 0]; if (!(SPOT[kind].sky && sky >= 1)) break; }
      if (SPOT[kind].sky) { if (sky >= 1) kind = kinds[0]; else sky++; }
      r.spots.push({ i, kind, x: 0, feet: 0, w: 0, h: 0, rus: 0, wob: 0, appear: 0, delay: 0, side: Math.random() < 0.5 ? -1 : 1, off: (Math.random() - 0.5) * 0.34, seed: (Math.random() * 99) | 0, mon: null, amb: 200 + Math.random() * 400 });
    }
    // who hides where; the first target always peeks; inside spots hold distractors (or, later, one target)
    const free = shuffle(r.spots.slice());
    const ids = cast.slice();
    const tIn = new Set();
    if (st.tIn) { const cand = r.targets.slice(1); if (cand.length && Math.random() < 0.7) tIn.add(cand[(Math.random() * cand.length) | 0]); }
    let insideLeft = st.inside - tIn.size;
    for (const id of ids) {
      const sp = free.pop();
      if (!sp) break;
      let mode = 'peek';
      if (tIn.has(id)) mode = 'inside';
      else if (insideLeft > 0 && !r.targets.includes(id)) { mode = 'inside'; insideLeft--; }
      sp.mon = { id, mode, f: st.f * (0.9 + Math.random() * 0.2), ph: Math.random() * 6.28, hint: 0, hop: 0, pop: 0, fly: null, gone: false };
    }
    // a distractor-free level still gets its inside count from targets if needed (never the first one)
    if (insideLeft > 0) for (const sp of r.spots) if (insideLeft > 0 && sp.mon && sp.mon.mode === 'peek' && sp.mon.id !== r.targets[0] && !r.targets.slice(0, 1).includes(sp.mon.id)) { sp.mon.mode = 'inside'; insideLeft--; }
    // sky kinds must be on the back row: remember to place them first in the cell order (layout)
    for (let i = 0; i < r.nDecor; i++) r.decor.push({ kind: DECOR[r.theme][(i + r.seed) % DECOR[r.theme].length], x: 0, feet: 0, seed: i * 7 + r.seed });
    if (r.theme !== 'room') for (let i = 0; i < 2; i++) r.bugs.push({ ph: Math.random() * 6.28, sp: 0.6 + Math.random() * 0.5, col: ['#ffd43b', '#ff8fb1', '#b197fc'][(i + r.seed) % 3] });
  }

  get mons() { return this.r.spots.filter((s) => s.mon).map((s) => s.mon); }

  load() {
    const r = this.r;
    const sizes = this.sizes();
    const occ = r.spots.filter((s) => s.mon);
    Promise.all(occ.map((s) => prepare(s.mon.id, sizes).then((ok) => { if (ok) this.keep(s.mon.id, sizes[0]); return ok; }).catch(() => false))).then((oks) => {
      if (this.r !== r) return;
      occ.forEach((s, i) => { if (!oks[i]) { this.picker.markBad(s.mon.id); s.mon = null; } });
      r.targets = r.targets.filter((id) => r.spots.some((s) => s.mon && s.mon.id === id));
      for (const s of shuffle(r.spots.slice())) if (s.mon && r.targets.length < 3 && !r.targets.includes(s.mon.id)) r.targets.push(s.mon.id);
      if (r.targets.length < 2 && r.tries < 3) { setTimeout(() => { if (this.r === r) this.newRound(r.tries + 1); }, 600); return; }
      r.phase = 'intro'; r.pt = 0;
      r.spots.forEach((s, i) => { s.delay = 4 + i * 4; });
      this.app.sfx('whoosh');
    });
  }
  sizes() { const L = this.L; return [L.N, L.cardN, L.slotN, L.celN]; }
  keep(id, N) { const s = pixelSprite(id, N); if (s) this.last.set(id, s); }
  spr(id, N) { return pixelSprite(id, N) || this.last.get(id) || null; }

  // ------------------------------------------------------------------ layout
  layout() {
    const a = this.app, W = a.W, H = a.H, r = this.r;
    const land = W > H * 1.05;
    const L = { land };
    let cw, cx, cy;
    if (land) { cw = clamp(R(W * 0.21), 96, 150); cx = 8; }
    else { cw = clamp(R(W * 0.44), 100, 150); cx = R((W - cw) / 2); }
    const win = cw - 14, winH = R(win * (land ? 0.92 : 0.72));
    const rs = clamp(R(cw / 11), 8, 12);
    const ch = 7 + winH + 5 + rs * 2 + 9;
    if (land) cy = clamp(R((H - ch) / 2 - 10), a.safeTop + 6, H - ch - 6); else cy = a.safeTop + 2; // top centre belongs to the level badge
    L.card = { x: cx, y: cy, w: cw, h: ch, win: { x: cx + 7, y: cy + 7, w: win, h: winH }, rs };
    L.cardN = (Math.min(win, winH) - 6) & ~1;
    L.slotN = (rs * 2 + 4) & ~1;
    L.slots = [0, 1, 2].map((i) => ({ x: R(cx + cw / 2 + (i - 1) * (rs * 2 + 8)), y: cy + 7 + winH + 5 + rs }));
    const P = land ? { x: cx + cw + 10, y: a.safeTop + 6, w: W - (cx + cw + 10) - 6, h: H - a.safeTop - 10 }
      : { x: 4, y: cy + ch + 10, w: W - 8, h: H - (cy + ch + 10) - 6 };
    L.P = P;
    const n = r ? r.spots.length + r.decor.length : 8;
    let best = null;
    for (let cols = 2; cols <= 6; cols++) for (let rows = 2; rows <= 6; rows++) {
      if (cols * rows < n || cols * rows > n + Math.max(2, cols - 1)) continue;
      const cwid = P.w / cols, chei = P.h / rows;
      const sz = Math.min(cwid * 0.86, chei * 1.15);
      const score = sz - Math.abs(cwid / chei - 1.05) * 8;
      if (!best || score > best.score) best = { cols, rows, sz, score };
    }
    if (!best) best = { cols: 4, rows: 4, sz: Math.min(P.w / 4, P.h / 4) };
    L.cols = best.cols; L.rows = best.rows; L.cw = P.w / best.cols; L.chh = P.h / best.rows;
    L.coverW = clamp(R(Math.min(L.cw * 0.86, L.chh * 1.15)), 44, 150);
    L.N = clamp(R(L.coverW * 0.7), 30, 110) & ~1;
    L.hz = clamp(R(P.y + L.chh * 0.42), R(H * 0.15), R(H * 0.6));
    L.celN = clamp(R(Math.min(P.w / 3.4, P.h * 0.42, 140)), 40, 160) & ~1;
    this.L = L;
    if (!r) return;
    // cell order: back row first for sky spots, the rest shuffled (stable per round)
    const cells = L.cols * L.rows;
    const order = r.slots.filter((s) => s < cells);
    const back = order.filter((c) => c < L.cols), rest = order.filter((c) => c >= L.cols);
    const skyS = r.spots.filter((s) => SPOT[s.kind].sky), normal = r.spots.filter((s) => !SPOT[s.kind].sky);
    const seq = [];
    for (const s of skyS) seq.push([s, back.shift() ?? rest.shift()]);
    const pool = back.concat(rest);
    // keep the order of the remaining cells randomised but deterministic per round
    for (const s of normal) seq.push([s, pool.shift()]);
    for (const d of r.decor) seq.push([d, pool.shift()]);
    for (const [o, cell] of seq) {
      if (cell == null) { o.hidden = true; continue; }
      o.hidden = false;
      const c = cell % L.cols, row = Math.floor(cell / L.cols);
      const jr = rnd(r.seed * 13 + cell * 7 + 3);
      const isSpot = 'kind' in o && SPOT[o.kind];
      const conf = isSpot ? SPOT[o.kind] : null;
      if (conf) {
        if (conf.cell) { o.h = R(L.chh * conf.cell); o.w = R(L.coverW * (o.kind === 'curtain' ? 0.82 : 1.0)); }
        else { o.w = L.coverW; o.h = R(L.coverW * conf.h); }
      }
      const w = conf ? o.w : R(L.coverW * 0.5);
      const slackX = Math.max(0, L.cw - w);
      o.x = R(P.x + (c + 0.5) * L.cw + (jr() - 0.5) * slackX * 0.6 + (row % 2 ? 1 : -1) * slackX * 0.15);
      o.feet = R(P.y + (row + 1) * L.chh - 3 - jr() * Math.max(0, L.chh * 0.08));
      if (conf && o.kind === 'cloud') o.feet = R(Math.min(o.feet, L.hz + o.h * 0.2));
      if (conf && o.kind === 'wave') o.feet = R(Math.max(L.hz + o.h * 0.55, Math.min(o.feet, L.hz + o.h * 0.9)));
      this.keepSafe(o, conf, w);
    }
    if (r.cel) this.celLayout();
    if (r.phase !== 'load') { const sz = this.sizes(); for (const m of this.mons) prepare(m.id, sz).then(() => this.keep(m.id, sz[0])).catch(() => {}); }
  }
  resize() { if (this.r) this.layout(); }
  // Safe rect: top 44 px belong to HOME / SOUND / level badge; nothing may be cut by the screen edges. Pushes a spot
  // (cover + the friend peeking out of it, with room for the hint lift) back inside.
  safeRect() {
    const a = this.app, L = this.L, cd = L && L.card;
    // portrait: the wanted card sits at the top centre -> nothing may peek up behind it either
    const y0 = cd && !L.land ? Math.max(44, cd.y + cd.h + 4) : 44;
    return { x0: 6, y0, x1: a.W - 6, y1: a.H - 4 };
  }
  keepSafe(o, conf, w) {
    const S = this.safeRect(), L = this.L, N = L.N;
    let eL = w / 2, eR = w / 2, top;
    if (conf && conf.side) {
      const half = R((w * conf.side) / 2) + R(N * 0.9);
      if (o.side > 0) eR = Math.max(eR, half); else eL = Math.max(eL, half);
      top = Math.min(o.feet - o.h, o.feet - N - 8);
    } else if (conf) {
      const reach = Math.abs(o.off || 0) * w + N / 2 + 2;
      eL = Math.max(eL, reach); eR = Math.max(eR, reach);
      top = Math.min(o.feet - o.h, R(o.feet - o.h + o.h * conf.edge) - R(N * 0.8));
    } else top = o.feet - R(L.coverW * 0.6);
    if (o.x - eL < S.x0) o.x = R(S.x0 + eL);
    if (o.x + eR > S.x1) o.x = R(S.x1 - eR);
    if (top < S.y0) o.feet = R(Math.min(S.y1, o.feet + (S.y0 - top)));
    if (o.feet > S.y1) o.feet = S.y1;
  }

  // ------------------------------------------------------------------ geometry
  get target() { const r = this.r; return r && r.ti >= 0 ? r.targets[r.ti] : null; }
  targetSpot() { const id = this.target; return id == null ? null : this.r.spots.find((s) => s.mon && s.mon.id === id && !s.mon.gone && !s.mon.fly); }
  targetMon() { const s = this.targetSpot(); return s ? s.mon : null; }
  coverRect(s) { return { x: s.x - s.w / 2, y: s.feet - s.h, w: s.w, h: s.h }; }
  /** visible fraction now */
  frac(s) {
    const m = s.mon;
    if (!m || m.gone || m.fly) return 0;
    let f = m.mode === 'inside' ? 0 : m.f + Math.max(0, Math.sin(this.t * 0.025 + m.ph * 3)) ** 3 * 0.07;
    f += m.hint * 0.24;
    if (m.pop > 0) f = Math.max(f, Math.sin(Math.min(1, m.pop) * Math.PI * 0.5) * 1.02 * (m.pop < 1.6 ? 1 : 0) + (m.pop >= 1.6 ? m.f : 0));
    if (m.hop > 0) f += Math.sin(m.hop * Math.PI) * 0.14;
    return clamp(f, 0, 1.05);
  }
  /** where the sprite is drawn and how it is clipped: {x, y, w, h, clip:{x,y,w,h}} or null */
  monGeo(s) {
    const m = s.mon, L = this.L, conf = SPOT[s.kind];
    const f = this.frac(s);
    if (f <= 0.001) return null;
    const sp = this.spr(m.id, L.N);
    if (!sp) return null;
    const W = this.app.W;
    if (conf.side) {
      const half = R((s.w * conf.side) / 2), edge = s.x + s.side * half;
      const vw = R(sp.w * Math.min(1.05, f + 0.1));
      const x = s.side > 0 ? edge + vw - sp.w : edge - vw;
      const y = s.feet - 2 - sp.h - (m.hint > 0 ? R(m.hint * 3) : 0);
      const clip = s.side > 0 ? { x: edge, y: 0, w: W, h: this.app.H } : { x: 0, y: 0, w: edge, h: this.app.H };
      return { x: R(x), y: R(y), w: sp.w, h: sp.h, sp, clip, vis: s.side > 0 ? { x: edge, y, w: vw, h: sp.h } : { x: edge - vw, y, w: vw, h: sp.h } };
    }
    const edgeY = R(s.feet - s.h + s.h * conf.edge);
    const vh = R(sp.h * f);
    const x = R(s.x + m.ph / 6.28 * 0 + s.off * s.w - sp.w / 2), y = edgeY - vh;
    return { x, y, w: sp.w, h: sp.h, sp, clip: { x: 0, y: 0, w: W, h: edgeY }, vis: { x, y, w: sp.w, h: Math.min(vh, sp.h) } };
  }
  hitRect(s) {
    const c = this.coverRect(s);
    let x0 = c.x, y0 = c.y, x1 = c.x + c.w, y1 = c.y + c.h;
    const g = s.mon ? this.monGeo(s) : null;
    if (g && g.vis.h > 0) { x0 = Math.min(x0, g.vis.x); y0 = Math.min(y0, g.vis.y); x1 = Math.max(x1, g.vis.x + g.vis.w); y1 = Math.max(y1, g.vis.y + g.vis.h); }
    if (x1 - x0 < MIN_HIT) { const d = (MIN_HIT - (x1 - x0)) / 2; x0 -= d; x1 += d; }
    if (y1 - y0 < MIN_HIT) { const d = (MIN_HIT - (y1 - y0)) / 2; y0 -= d; y1 += d; }
    return { x: x0 - 3, y: y0 - 3, w: x1 - x0 + 6, h: y1 - y0 + 6 };
  }
  hit(x, y) {
    let best = null;
    for (const s of this.r.spots) {
      if (s.hidden || s.appear < 0.5) continue;
      const q = this.hitRect(s);
      if (x < q.x || x > q.x + q.w || y < q.y || y > q.y + q.h) continue;
      if (!best || s.feet > best.feet + 6 || (Math.abs(s.feet - best.feet) <= 6 && Math.abs(s.x - x) < Math.abs(best.x - x))) best = s;
    }
    return best;
  }

  // ------------------------------------------------------------------ input
  rustle(s, k = 1, burst = true) {
    s.rus = Math.max(s.rus, k);
    if (burst) {
      const c = SPOT[s.kind].leaf;
      this.fx.burst(s.x, s.feet - s.h * 0.7, 7, [c, c, '#ffffff'], 1.4);
    }
  }
  tap(x, y) {
    const r = this.r, L = this.L;
    if (!r || !L) return;
    r.idle = 0;
    if (r.cel) {
      const c = r.cel;
      const d = c.dancers.find((d) => Math.hypot(d.x - x, d.y - L.celN * 0.45 - y) < L.celN * 0.6);
      if (d) { d.hop = 0.001; this.app.sfx('pop'); this.fx.hearts(d.x, d.y - L.celN * 0.8, 4); return; }
      if (c.t > TAP_NEXT) { this.next(); return; }
      this.fx.sparkle(x, y, 3, 8);
      return;
    }
    const cd = L.card;
    if (x >= cd.x - 4 && x <= cd.x + cd.w + 4 && y >= cd.y - 4 && y <= cd.y + cd.h + 4) {
      r.cardWob = 1; r.cardHl = 1; r.cardPop = 1; this.app.sfx('twinkle');
      this.fx.sparkle(cd.x + cd.w / 2, cd.y + cd.h * 0.4, 5, cd.w * 0.45);
      const ts = this.targetSpot();
      if (ts && r.phase === 'play') { this.rustle(ts, 0.8); if (ts.mon.mode === 'peek') ts.mon.hint = 0.8; }
      return;
    }
    const s = this.hit(x, y);
    if (!s) { this.fx.sparkle(x, y, 2, 6); this.app.sfx('tap'); return; }
    const m = s.mon && !s.mon.gone && !s.mon.fly ? s.mon : null;
    if (r.phase !== 'play') { this.rustle(s, 0.6); this.app.sfx('brush'); return; }
    if (m && m.id === this.target) { this.found(s); return; }
    this.rustle(s, 1);
    if (m && m.mode === 'inside') {
      // a friend was hiding inside: out it pops and waves, then keeps peeking
      m.mode = 'peek'; m.pop = 0.001; m.f = Math.max(m.f, 0.42);
      this.app.sfx('pop'); this.app.sfx('flip');
      this.fx.stars(s.x, s.feet - s.h, 4, 1.6);
    } else if (m) {
      m.hop = 0.001; this.app.sfx('nomatch');
    } else {
      // empty: wiggle + a cute surprise
      s.wob = 1; this.app.sfx('flip'); this.app.sfx('bubble', { seed: 5 + (s.i % 7) * 3 });
      if (Math.random() < 0.5) this.fx.hearts(s.x, s.feet - s.h, 2); else this.fx.sparkle(s.x, s.feet - s.h, 3, s.w * 0.3);
    }
    r.wrong++; r.wrongs++;
    if (r.wrong >= 3) r.idle = HINT_AFTER - 20; // a few misses -> help comes quickly
  }

  found(s) {
    const r = this.r, L = this.L, m = s.mon;
    const g = this.monGeo(s);
    const sp = this.spr(m.id, L.N);
    const h = sp ? sp.h : L.N;
    const sx = g ? g.x + g.w / 2 : s.x, sy = g ? g.y + h / 2 : s.feet - s.h;
    m.fly = { t: 0, sx, sy, x: sx, y: sy, sc: 1 };
    r.wrong = 0; r.idle = 0; r.reveal = 1; r.cardPop = 1;
    for (const o of this.mons) o.hint = 0;
    this.rustle(s, 1);
    this.app.sfx('match');
    this.fx.burst(sx, s.feet - s.h, 22, [PAL.yellow, PAL.white, PAL.pink, PAL.sky], 2.6);
    this.fx.ring(sx, s.feet - s.h * 0.6, L.N * 0.6, PAL.white, 22);
    this.fx.stars(sx, s.feet - s.h, 6, 2.2);
    r.phase = 'fly';
  }

  landed(m) {
    const r = this.r, L = this.L;
    m.gone = true; m.fly = null;
    r.found.push(m.id);
    const sl = L.slots[r.found.length - 1];
    this.app.sfx('twinkle', { note: r.found.length });
    this.fx.burst(sl.x, sl.y, 12, [PAL.yellow, PAL.white], 1.6);
    this.fx.sparkle(sl.x, sl.y, 3, 10);
    r.cardPop = 1;
    if (r.found.length >= Math.min(3, r.targets.length)) this.celebrate();
    else { r.phase = 'play'; this.flipTo(r.ti + 1); }
  }

  flipTo(i) {
    const r = this.r;
    r.ti = i; r.cardFlip = 0; r.reveal = 0; r.idle = 0; r.hintT = 0;
    this.app.sfx('flip');
  }

  celebrate() {
    const r = this.r;
    r.phase = 'cel';
    // found fast with few misses -> 2 stars; many misses or help needed often -> no star
    this.badge.result(this.ladder.finish(quality(r.wrongs <= 1 && r.hints === 0 && r.time < 1500, r.wrongs >= 7 || r.hints >= 3)), 110);
    r.cel = { t: 0, dancers: r.found.map((id, i) => ({ id, i, x: 0, y: 0, sx: this.L.slots[i].x, sy: this.L.slots[i].y, hop: 0 })) };
    this.celLayout();
    const sz = this.sizes();
    for (const id of r.found) prepare(id, sz).catch(() => {});
  }
  celLayout() {
    const P = this.L.P, c = this.r.cel, n = c.dancers.length, gap = Math.min(P.w / n, this.L.celN * 1.25);
    c.dancers.forEach((d, i) => { d.x = R(P.x + P.w / 2 + (i - (n - 1) / 2) * gap); d.y = R(P.y + P.h * 0.5 + this.L.celN * 0.5); });
  }
  next() {
    this.wins++;
    this.fx.clear();
    this.app.sfx('select');
    this.newRound();
  }

  // ------------------------------------------------------------------ update
  update(dt, events) {
    this.t += dt;
    const r = this.r, L = this.L;
    if (!r || !L) return;
    events = this.badge.input(events);
    this.badge.update(dt);
    for (const e of events) if (e.t === 'down') this.tap(e.x, e.y);
    r.pt += dt;
    if (r.phase === 'play' || r.phase === 'fly') r.time += dt;
    r.cardWob = Math.max(0, r.cardWob - dt / 30);
    r.cardPop = Math.max(0, r.cardPop - dt / 18);
    r.cardHl = Math.max(0, (r.cardHl || 0) - dt / 50);
    if (r.cardFlip < 1) r.cardFlip = Math.min(1, r.cardFlip + dt / 18);

    if (r.phase === 'intro') {
      let all = true;
      for (const s of r.spots) {
        const was = s.appear;
        if (r.pt >= s.delay) s.appear = Math.min(1, s.appear + dt / 12);
        if (was === 0 && s.appear > 0 && s.i < 6 && s.i % 2 === 0) this.app.sfx('bubble', { seed: 3 + s.i * 5 });
        if (s.appear < 1) all = false;
      }
      if (all) { r.phase = 'play'; this.flipTo(0); }
    }

    for (const s of r.spots) {
      if (s.rus > 0) s.rus = Math.max(0, s.rus - dt / 30);
      if (s.wob > 0) s.wob = Math.max(0, s.wob - dt / 30);
      const m = s.mon;
      if (m) {
        if (m.hint > 0) m.hint = Math.max(0, m.hint - dt / 70);
        if (m.hop > 0) { m.hop += dt / 30; if (m.hop >= 1) m.hop = 0; }
        if (m.pop > 0) { m.pop += dt / 22; if (m.pop >= 1.6 && m.pop < 1.6 + dt / 22) this.fx.sparkle(s.x, s.feet - s.h, 2, 8); if (m.pop >= 2.6) m.pop = 0; }
        // something wiggles inside now and then (a gentle clue)
        if (m.mode === 'inside' && !m.gone && r.phase === 'play') {
          s.amb -= dt;
          if (s.amb <= 0) { s.amb = 360 + Math.random() * 360; this.rustle(s, 0.45, false); this.app.sfx('brush'); }
        }
        if (m.fly) this.updFly(s, m, dt);
      }
    }

    // idle hint: the target's hiding spot rustles
    if (r.phase === 'play') {
      r.idle += dt;
      if (r.idle > HINT_AFTER) {
        const hs = this.targetSpot();
        if (hs && ((r.idle / 18) | 0) !== (((r.idle - dt) / 18) | 0)) { this.fx.sparkle(hs.x + (Math.random() - 0.5) * hs.w * 0.6, hs.feet - hs.h * (0.3 + Math.random() * 0.6), 1, 4); hs.rus = Math.max(hs.rus, 0.35); }
        r.hintT -= dt;
        if (r.hintT <= 0) {
          r.hintT = HINT_EVERY;
          const ts = this.targetSpot();
          if (ts) {
            r.hints++;
            this.rustle(ts, 1); ts.mon.hint = 1; r.cardWob = 0.6;
            this.fx.sparkle(ts.x, ts.feet - ts.h - 4, 3, ts.w * 0.35);
            this.app.sfx('brush'); this.app.sfx('twinkle', { note: 0 });
          }
        }
      }
    }

    const c = r.cel;
    if (c) {
      c.t += dt;
      if (c.t > 6 && !c.jingle) { c.jingle = true; this.app.sfx('done'); this.fx.confetti(this.app.W, 80); }
      c.dancers.forEach((d) => {
        if (c.t > 40 + d.i * 10 && d.hop === 0 && ((c.t + d.i * 13) % 48) < dt) d.hop = 0.001;
        if (d.hop > 0) { d.hop += dt / 28; if (d.hop >= 1) d.hop = 0; }
      });
      if (c.t > 60 && ((c.t / 60) | 0) !== (((c.t - dt) / 60) | 0)) { const d = c.dancers[(Math.random() * c.dancers.length) | 0]; this.fx.stars(d.x, d.y - L.celN * 0.6, 4, 1.6); }
      if (c.t > AUTO_NEXT) this.next();
    }
    this.fx.update(dt);
  }
  updFly(s, m, dt) {
    const L = this.L, r = this.r, f = m.fly;
    f.t += dt;
    if (f.t < 26) {
      const k = f.t / 26;
      f.x = f.sx; f.y = f.sy - Math.sin(k * Math.PI * 0.5) * L.N * 0.6; f.sc = 1 + 0.25 * Math.sin(k * Math.PI * 0.5);
      if (((f.t / 6) | 0) !== (((f.t - dt) / 6) | 0)) this.fx.sparkle(f.x, f.y, 2, L.N * 0.35);
    } else {
      const sl = L.slots[r.found.length] || L.slots[2];
      const k = easeIO(Math.min(1, (f.t - 26) / 30));
      const x0 = f.sx, y0 = f.sy - L.N * 0.6;
      f.x = x0 + (sl.x - x0) * k; f.y = y0 + (sl.y - y0) * k - Math.sin(k * Math.PI) * L.N * 0.3;
      f.sc = 1.25 + (L.slotN / L.N - 1.25) * k;
      if (((f.t / 4) | 0) !== (((f.t - dt) / 4) | 0)) this.fx.sparkle(f.x, f.y, 1, 4);
      if (f.t >= 56) this.landed(m);
    }
  }

  // ------------------------------------------------------------------ draw
  draw(ctx) {
    const a = this.app, r = this.r, L = this.L;
    if (!r || !L) { ctx.fillStyle = PAL.paper; ctx.fillRect(0, 0, a.W, a.H); return; }
    ctx.drawImage(backdrop(r.theme, a.W, a.H, L.hz, r.seed % 5, L.card), 0, 0);
    const items = [];
    for (const d of r.decor) if (!d.hidden) items.push({ y: d.feet, f: () => this.drawDecor(ctx, d) });
    for (const s of r.spots) if (!s.hidden) items.push({ y: s.feet + (SPOT[s.kind].sky ? -1000 : 0), f: () => this.drawSpot(ctx, s) });
    items.sort((p, q) => p.y - q.y);
    for (const it of items) it.f();
    this.drawBugs(ctx);
    if (r.cel) this.drawCelBack(ctx);
    this.drawCard(ctx);
    for (const s of r.spots) if (s.mon && s.mon.fly) this.drawFly(ctx, s.mon);
    if (r.cel) this.drawCel(ctx);
    this.fx.draw(ctx);
    this.badge.draw(ctx);
  }

  drawDecor(ctx, d) {
    const L = this.L, k = Math.min(1, this.r.pt / 12);
    if (k <= 0) return;
    const c = prop(d.kind, L.coverW * 0.46, L.coverW * 0.34, d.seed);
    ctx.drawImage(c, R(d.x - c.width / 2), R(d.feet - c.height + 2));
  }

  drawSpot(ctx, s) {
    const ap = s.appear;
    if (ap <= 0) return;
    const m = s.mon;
    // the hiding Pokémon (clipped to what peeks out)
    if (m && !m.gone && !m.fly) {
      const g = this.monGeo(s);
      if (g) {
        ctx.save();
        ctx.beginPath(); ctx.rect(g.clip.x, g.clip.y, g.clip.w, g.clip.h); ctx.clip();
        const wob = m.hop > 0 ? R(Math.sin(m.hop * 20) * (1 - m.hop) * 3) : 0;
        const k = backOut(Math.min(1, ap));
        const h = R(g.h * k);
        if (m.hint > 0.3) { ctx.globalAlpha = 0.6 * m.hint; ctx.drawImage(g.sp.rim, g.x - 1 + wob, g.y - 1 + (g.h - h), g.w + 2, h + 2); ctx.globalAlpha = 1; }
        ctx.drawImage(g.sp.img, g.x + wob, g.y + (g.h - h), g.w, h);
        ctx.restore();
      }
    }
    // the hiding object, rustling / wiggling
    const c = prop(s.kind, s.w, s.h, s.seed);
    const k = backOut(Math.min(1, ap));
    const rus = s.rus, wob = s.wob;
    const dx = R(Math.sin(this.t * 0.9) * rus * 2.2 + Math.sin(wob * 22) * wob * 3);
    const sq = Math.sin(rus * Math.PI) * 0.05 + (wob > 0 ? Math.sin(wob * 14) * wob * 0.05 : 0);
    const w = R(c.width * (1 + sq)), h = R(c.height * (1 - sq) * k);
    if (h < 1) return;
    const fl = SPOT[s.kind].sky ? 0 : 1;
    if (fl && !SPOT[s.kind].side) { ctx.fillStyle = 'rgba(74,44,42,0.14)'; ctx.fillRect(R(s.x - w * 0.42), s.feet - 1, R(w * 0.84), 3); }
    const bob = s.kind === 'cloud' ? R(Math.sin(this.t * 0.03 + s.seed) * 2) : s.kind === 'wave' ? R(Math.sin(this.t * 0.06 + s.seed) * 1.5) : 0;
    ctx.drawImage(c, R(s.x - w / 2) + dx, R(s.feet - h + 1) + bob, w, h);
  }

  drawBugs(ctx) {
    const r = this.r, P = this.L.P, t = this.t;
    for (const b of r.bugs) {
      const x = R(P.x + P.w * (0.5 + 0.45 * Math.sin(t * 0.004 * b.sp + b.ph))), y = R(P.y + P.h * (0.35 + 0.3 * Math.sin(t * 0.007 * b.sp + b.ph * 2)) + Math.sin(t * 0.15 + b.ph) * 3);
      const fl = ((t / 6) | 0) % 2;
      ctx.fillStyle = PAL.ink; ctx.fillRect(x, y - 1, 1, 4);
      ctx.fillStyle = b.col;
      if (fl) { ctx.fillRect(x - 3, y - 2, 3, 3); ctx.fillRect(x + 1, y - 2, 3, 3); ctx.fillRect(x - 2, y + 1, 2, 2); ctx.fillRect(x + 1, y + 1, 2, 2); }
      else { ctx.fillRect(x - 1, y - 3, 1, 4); ctx.fillRect(x + 1, y - 3, 1, 4); }
    }
  }

  drawFly(ctx, m) {
    const L = this.L, f = m.fly;
    const s = this.spr(m.id, L.N);
    if (!s) return;
    const w = Math.max(2, R(s.w * f.sc)), h = Math.max(2, R(s.h * f.sc));
    const x = R(f.x - w / 2), y = R(f.y - h / 2);
    if (f.t < 30) { ctx.globalAlpha = 0.8; ctx.drawImage(s.rim, x - 1, y - 1, w + 2, h + 2); ctx.globalAlpha = 1; }
    ctx.drawImage(s.img, x, y, w, h);
  }

  drawCard(ctx) {
    const r = this.r, L = this.L, cd = L.card, t = this.t;
    const pop = r.cardPop > 0 ? Math.sin(r.cardPop * Math.PI) * 3 : 0;
    const wob = r.cardWob > 0 ? R(Math.sin(r.cardWob * 20) * r.cardWob * 5) : 0;
    const bob = r.phase === 'cel' ? 0 : R(Math.sin(t * 0.05) * 1.5);
    const x = cd.x + wob, y = cd.y + bob - R(pop);
    if (r.cardHl > 0) { // glow ring when she taps the card
      ctx.globalAlpha = Math.min(1, r.cardHl * 1.4);
      roundRect(ctx, x - 4, y - 4, cd.w + 8, cd.h + 8, 13, ((t / 5) | 0) % 2 ? '#fff3a6' : '#ffd43b');
      ctx.globalAlpha = 1;
    }
    drawPanel(ctx, x, y, cd.w, cd.h, { color: '#fffdf6', r: 10 });
    // window: sunburst behind the target
    const wn = cd.win, wx = x + 7, wy = y + 7;
    roundRect(ctx, wx - 1, wy - 1, wn.w + 2, wn.h + 2, 7, PAL.ink);
    const hinting = r.idle > HINT_AFTER && r.phase === 'play';
    const bgc = r.st.sil ? '#ffe8a3' : '#d7efff';
    roundRect(ctx, wx, wy, wn.w, wn.h, 6, bgc);
    ctx.save(); ctx.beginPath(); ctx.rect(wx + 1, wy + 1, wn.w - 2, wn.h - 2); ctx.clip();
    const cx = R(wx + wn.w / 2), cy = R(wy + wn.h / 2);
    ctx.fillStyle = r.st.sil ? '#fff3c4' : '#ecf7ff';
    const ang = t * 0.004;
    for (let i = 0; i < 8; i++) {
      const a0 = ang + (i * Math.PI) / 4;
      ctx.beginPath(); ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(a0) * wn.w, cy + Math.sin(a0) * wn.w);
      ctx.lineTo(cx + Math.cos(a0 + 0.35) * wn.w, cy + Math.sin(a0 + 0.35) * wn.w);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    { const ry = R(wn.h * 0.3), rx = R(wn.w * 0.4), oy = R(cy + wn.h * 0.12);
      for (let yy = -ry; yy <= ry; yy++) { const ww = R(rx * Math.sqrt(Math.max(0, 1 - (yy * yy) / (ry * ry)))); ctx.fillRect(cx - ww, oy + yy, ww * 2, 1); } }
    // target sprite (flip anim)
    const id = r.cardFlip < 0.5 && r.found.length && r.ti > 0 ? r.targets[r.ti - 1] : this.target;
    const fk = r.cardFlip < 1 ? Math.abs(Math.cos(r.cardFlip * Math.PI)) : 1;
    if (r.phase === 'cel') {
      const k = backOut(Math.min(1, r.cel.t / 24));
      if (k > 0.1) drawStar(ctx, cx, R(cy - Math.abs(Math.sin(t * 0.08)) * 4), Math.max(1, R((Math.min(wn.w, wn.h) / 16) * k)), PAL.yellow);
    } else if (id != null && r.phase !== 'load' && r.phase !== 'intro') {
      const s = this.spr(id, L.cardN);
      if (s) {
        const hop = hinting ? Math.abs(Math.sin(t * 0.1)) * 3 : 0;
        const w = Math.max(1, R(s.w * fk)), h = s.h;
        const sx = R(cx - w / 2), sy = R(cy - h / 2 + 2 - hop);
        const showSil = r.st.sil && !(r.reveal > 0 && id === this.target) && !(r.cardFlip < 0.5 && r.ti > 0);
        ctx.drawImage(showSil ? s.sil : s.img, sx, sy, w, h);
        if (showSil) { ctx.globalAlpha = 0.35; ctx.drawImage(s.rim, sx - 1, sy - 1, w + 2, h + 2); ctx.globalAlpha = 1; }
      }
    } else {
      // loading: a little bouncing ball
      const by = R(cy - Math.abs(Math.sin(t * 0.12)) * 8);
      this.ball(ctx, cx, by, 7);
    }
    ctx.restore();
    // magnifier badge (top-left corner of the card)
    this.magnifier(ctx, x - 5, y - 4, cd.rs, hinting ? (((t / 15) | 0) % 2) : 0);
    // slots
    for (let i = 0; i < 3; i++) {
      const sl = L.slots[i], sx = sl.x + wob, sy = sl.y + bob - R(pop), rs = cd.rs;
      this.disc(ctx, sx, sy + 1, rs + 1, PAL.ink);
      this.disc(ctx, sx, sy, rs, i < r.found.length ? '#fff3bf' : '#f1e6d6');
      if (i < r.found.length) {
        const s = this.spr(r.found[i], L.slotN);
        if (s) ctx.drawImage(s.img, R(sx - s.w / 2), R(sy - s.h / 2));
      } else if (i === r.found.length && r.phase !== 'cel') {
        ctx.fillStyle = PAL.inkSoft; const k = ((t / 20) | 0) % 2;
        ctx.fillRect(sx - 1 - k, sy, 1, 1); ctx.fillRect(sx + 1 + k, sy, 1, 1); ctx.fillRect(sx, sy - 1 - k, 1, 1); ctx.fillRect(sx, sy + 1 + k, 1, 1);
      } else { ctx.fillStyle = '#e0d1bc'; ctx.fillRect(sx - 1, sy - 1, 3, 3); }
    }
  }

  magnifier(ctx, x, y, s, blink) {
    const rr = Math.max(5, R(s * 0.75));
    const cx = x + rr + 1, cy = y + rr + 1;
    // handle
    ctx.fillStyle = PAL.ink;
    for (let i = 0; i < rr; i++) ctx.fillRect(cx + rr - 2 + i, cy + rr - 2 + i, 4, 3);
    ctx.fillStyle = '#c97b4a';
    for (let i = 1; i < rr - 1; i++) ctx.fillRect(cx + rr - 1 + i, cy + rr - 1 + i, 2, 1);
    this.disc(ctx, cx, cy, rr + 1, PAL.ink);
    this.disc(ctx, cx, cy, rr - 1, blink ? '#fff3a6' : '#d0ebff');
    ctx.fillStyle = '#ffffff'; ctx.fillRect(cx - R(rr * 0.5), cy - R(rr * 0.5), 2, 2);
  }
  disc(ctx, cx, cy, r, col) {
    ctx.fillStyle = col; cx = R(cx); cy = R(cy);
    for (let y = -r; y <= r; y++) { const w = R(Math.sqrt(Math.max(0, r * r - y * y))); ctx.fillRect(cx - w, cy + y, w * 2 + 1, 1); }
  }
  ball(ctx, cx, cy, rr) {
    this.disc(ctx, cx, cy, rr + 1, PAL.ink); this.disc(ctx, cx, cy, rr, '#ffffff');
    ctx.save(); ctx.beginPath(); ctx.rect(cx - rr - 1, cy - rr - 1, rr * 2 + 3, rr + 1); ctx.clip(); this.disc(ctx, cx, cy, rr, PAL.red); ctx.restore();
    ctx.fillStyle = PAL.ink; ctx.fillRect(cx - rr, cy, rr * 2 + 1, 1); this.disc(ctx, cx, cy, 2, PAL.ink); ctx.fillStyle = '#fff'; ctx.fillRect(cx, cy, 1, 1);
  }

  drawCelBack(ctx) {
    const c = this.r.cel, a = this.app, P = this.L.P;
    const k = Math.min(1, c.t / 20);
    ctx.fillStyle = `rgba(255,243,223,${(0.72 * k).toFixed(3)})`;
    ctx.fillRect(0, 0, a.W, a.H);
    // stage glow
    const gx = R(P.x + P.w / 2), gy = R(P.y + P.h * 0.5 + this.L.celN * 0.5);
    ctx.globalAlpha = k;
    ctx.fillStyle = '#fff7d6';
    const rw = R(Math.min(P.w * 0.48, this.L.celN * 2.1)), rh = R(this.L.celN * 0.22);
    for (let y = -rh; y <= rh; y++) { const w = R(rw * Math.sqrt(1 - (y * y) / (rh * rh + 0.1))); ctx.fillRect(gx - w, gy + y, w * 2, 1); }
    ctx.globalAlpha = 1;
  }
  drawCel(ctx) {
    const c = this.r.cel, L = this.L, N = L.celN;
    c.dancers.forEach((d, i) => {
      const k = easeIO(Math.min(1, Math.max(0, (c.t - i * 5) / 30)));
      const s = this.spr(d.id, N) || this.spr(d.id, L.N);
      if (!s) return;
      const sc = (L.slotN / N) + (1 - L.slotN / N) * k;
      const hp = d.hop > 0 ? Math.sin(d.hop * Math.PI) : 0;
      const x = d.sx + (d.x - d.sx) * k, feet = d.sy + (d.y - d.sy) * k;
      const sw = (N / Math.max(s.w, s.h));
      const w = R(s.w * sw * sc), h = R(s.h * sw * sc);
      if (k > 0.9) { ctx.fillStyle = 'rgba(74,44,42,0.18)'; const shw = R(N * 0.3 * (1 - hp * 0.3)); ctx.fillRect(R(x) - shw, R(feet) - 1, shw * 2, 3); }
      const sway = k >= 1 ? Math.sin(c.t * 0.08 + i) * N * 0.03 : 0;
      ctx.drawImage(s.img, R(x - w / 2 + sway), R(feet - h - hp * N * 0.22 - (k < 1 ? -h / 2 * (1 - k) : 0)), w, h);
    });
    // progress stars toward the next level (remembered; a quick round earns two)
    const res = this.ladder.last;
    if (!res || res.warm) return;
    const per = this.ladder.per, done = res.promoted ? per : this.ladder.pts, fresh = done - (res.gained || 0);
    const P = L.P, y = R(P.y + P.h * 0.5 + N * 0.5 + 22);
    for (let i = 0; i < per; i++) {
      const on = i < done;
      const pk = on && i >= fresh ? backOut(Math.min(1, Math.max(0, (c.t - 50) / 20))) : 1;
      const sx = R(P.x + P.w / 2 + (i - (per - 1) / 2) * 19);
      if (on && pk > 0.05) drawStar(ctx, sx, R(y - (pk > 1 ? (pk - 1) * 30 : 0)), 1, PAL.yellow);
      else if (!on) drawStar(ctx, sx, y, 1, '#eadbc6');
    }
  }
}
