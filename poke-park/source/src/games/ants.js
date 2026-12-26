// 螞蟻搬家 — ant movers. TOP: a Pokémon picture made of chunky coloured blocks, an ant hole under it. BOTTOM: colour
// crates with numbers in a few queue columns. Tap a front crate -> it slides into one of the holding slots and that many
// little ants march out of the hole, walk into the picture through EMPTY cells only (BFS from the bottom edge), each
// grabs one reachable block of the crate's colour and carries it home. Crates whose colour is buried wait in their
// slot and start by themselves once blocks become reachable (choosing order = the puzzle). Never a game over: when all
// slots are full and nothing can move, a sparkle adds a slot (or a waiting crate hops back to the queue). Idle 8 s ->
// useful crates glow. Picture cleared -> the Pokémon appears, confetti, next level. Sound effects only.
import { drawBg, drawPanel, drawIconButton, drawIcon, PAL, tint, shade, mix, roundRect } from '../ui/kit.js';
import { FX } from '../ui/fx.js';
import { prepare, pixelSprite, loadImage, BY_ID } from '../core/poke.js';
import { buildPicture, flood, grabFrom, makeCrates } from './ants/grid.js';
import { Ladder, LevelBadge, quality } from '../core/progress.js';
import { antSprite, drawBlock, drawCube, renderPicture, drawCrate, drawSlot, holeSprite, drawFF, SAND, SAND2, SAND3 } from './ants/art.js';

const R = Math.round;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const backOut = (p) => { const q = p - 1, k = 1.7; return 1 + (k + 1) * q * q * q + k * q * q; };
const easeOut = (k) => 1 - (1 - k) ** 3;

const LEVELS = [
  // K = crate colours incl. the pale background (and the dark outline when on)
  { N: 10, K: 4, outline: true, hi: 10, noise: 0 },
  { N: 14, K: 5, outline: true, hi: 14, noise: 0.6 },
  { N: 18, K: 6, outline: true, hi: 18, noise: 1.6 },
  { N: 24, K: 7, outline: true, hi: 24, noise: 2.6 },
];
const PER_LEVEL = 5;
const SLOTS0 = 5, SLOTS_MAX = 7;
const HINT_IDLE = 480;
const FAVS = [25, 1, 4, 7, 393, 235, 702, 94];
const POOL = [39, 133, 54, 143, 132, 52, 175, 129, 79, 113, 152, 155, 158, 258, 255, 252, 387, 390, 501, 172, 151, 60, 74, 100,
  81, 194, 183, 35, 37, 58, 77, 147, 116, 98, 118, 120, 137, 163, 179, 216, 231, 280, 300, 311, 312, 417, 427, 428, 447,
  470, 471, 492, 570, 650, 653, 656, 661, 722, 725, 728, 778, 808, 906, 909, 912].filter((id) => BY_ID[id]);
const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };

export class AntGame {
  constructor(app) {
    this.app = app; this.fx = new FX(); this.t = 0;
    this.count = 0; this.queueIds = FAVS.slice(); this.seed = (Math.random() * 1e4) | 0;
    this.speed = 1; this.ffPress = 0; this.snd = {}; this.r = null; this.lastLv = 0;
    // remembered level; first picture of a visit one level easier (warm-up)
    this.ladder = new Ladder(app, 'ants', { max: LEVELS.length, per: 3 });
    this.badge = new LevelBadge(app, this.ladder);
  }
  enter() { this.app.bgm('balls'); this.newRound(); }
  exit() { this.r = null; }
  get lv() { return Math.min(LEVELS.length, this.ladder.play) - 1; }

  nextId() {
    if (!this.queueIds.length) this.queueIds = shuffle(POOL.slice()).concat(FAVS.slice(0, 4));
    return this.queueIds.shift();
  }

  // ------------------------------------------------------------------ rounds
  newRound(forceId) {
    const lv = this.lv, cfg = LEVELS[lv], id = forceId || this.nextId();
    const r = (this.r = {
      id, lv, cfg, N: cfg.N, phase: 'load', pt: 0, seed: ++this.seed,
      cells: null, pal: null, res: null, fl: null, dirty: true, redraw: true, picC: null,
      cols: [], slots: [], nSlots: SLOTS0, ants: [], idle: 0, stuck: 0, helperT: 0, total: 0, done: 0,
      helps: 0, hints: 0, win: 0, spr: null, dance: [], hintK: 0, arrowPress: 0,
    });
    this.lastLv = lv;
    this.layout();
    const tok = r;
    loadImage(id).then((im) => { if (this.r === tok) this.setup(r, im); }, () => { if (this.r === tok) this.setup(r, null); });
  }

  setup(r, im) {
    const { N, K, outline, hi, noise } = r.cfg;
    let pic;
    try { pic = buildPicture(im, N, K, outline, r.seed); } catch (e) { pic = buildPicture(null, N, K, outline, r.seed); }
    r.cells = pic.cells.slice(); r.pal = pic.pal; r.res = new Uint8Array(N * N);
    r.fl = { dist: new Int16Array(N * N), par: new Int16Array(N * N), q: new Int16Array(N * N) };
    r.total = N * N;
    const L = this.L;
    const cols = makeCrates(pic.cells, N, L.nCols, hi, noise, r.seed);
    r.cols = cols.map((col) => col.map((c) => this.mkCrate(c.col, c.n)));
    r.phase = 'play'; r.pt = 0; r.dirty = true; r.redraw = true;
    this.layout(true);
    this.app.sfx('reveal');
    prepare(r.id, [this.sprN()]).catch(() => {});
  }
  mkCrate(col, n) { return { col, n, left: n, toSend: n, x: 0, y: 0, s: 0, tx: 0, ty: 0, ts: 0, state: 'queue', press: 0, wob: 0, cool: 0, bump: 0, pop: 0, glow: 0, born: 0, wait: 0 }; }
  sprN() { const L = this.L; return clamp(R(L.pic.size * 0.86), 40, 300); }

  // ------------------------------------------------------------------ layout
  layout(snap) {
    const a = this.app, W = a.W, H = a.H, r = this.r, N = r ? r.N : 10;
    const land = W > H * 1.1;
    const top = a.safeTop + 4;
    const nS = r ? r.nSlots : SLOTS0;
    const L = (this.L = { land });
    if (!land) {
      const S = clamp(Math.floor((W - 16) / 5.7), 30, 48);
      const G = clamp(R(S * 0.62), 22, 30), peek = Math.max(7, R(S * 0.2));
      const qH = S + 3 * peek + 4;
      const below = G + 8 + S + 12 + qH;
      const avail = Math.max(60, Math.min(W - 16, H - top - below - 10));
      const cell = Math.max(3, Math.floor(avail / N)), size = cell * N;
      const spare = Math.max(0, H - top - size - below - 10);
      const py = top + 4 + R(spare * 0.25);
      L.pic = { x: R((W - size) / 2), y: py, cell, size, N };
      L.ground = { x: L.pic.x, y: py + size, w: size, h: G };
      let yy = py + size + G + 10 + R(spare * 0.3);
      L.slotY = yy; L.S = S;
      yy += S + 12 + R(spare * 0.15);
      L.qY = yy; L.peek = peek + R(Math.min(10, spare * 0.08));
      L.nCols = W >= 280 ? 5 : 4;
      L.qX0 = 8; L.qW = W - 16;
      L.slotX0 = 6; L.slotW = W - 12;
    } else {
      const Lw = R(W * 0.56);
      const G = 26;
      const avail = Math.max(60, Math.min(Lw - 20, H - top - G - 14));
      const cell = Math.max(3, Math.floor(avail / N)), size = cell * N;
      const py = top + 2 + R((H - top - G - 10 - size) / 2);
      L.pic = { x: R((Lw - size) / 2) + 4, y: py, cell, size, N };
      L.ground = { x: L.pic.x, y: py + size, w: size, h: G };
      const rx = Lw + 4, rw = W - rx - 10;
      const S = clamp(Math.floor(rw / 5.8), 30, 56);
      const peek = R(S * 0.3), blockH = S + 22 + S + 3 * peek;
      L.S = S; L.slotY = top + 4 + Math.max(0, R((H - top - 10 - blockH) * 0.4)); L.slotX0 = rx; L.slotW = rw;
      L.qY = L.slotY + S + 22; L.qX0 = rx; L.qW = rw;
      L.peek = peek;
      L.nCols = rw >= 240 ? 5 : 4;
    }
    // slots
    const ss = Math.min(L.S, Math.floor((L.slotW - (nS - 1) * 5) / nS));
    const totalW = nS * ss + (nS - 1) * 5;
    L.ss = ss; L.sx = L.slotX0 + R((L.slotW - totalW) / 2); L.sy = L.slotY + R((L.S - ss) / 2);
    // queue columns
    const cw = Math.floor(L.qW / L.nCols);
    L.cw = cw; L.qx = L.qX0 + R((L.qW - cw * L.nCols) / 2);
    // hole + speed button
    L.hole = { x: L.pic.x + (L.pic.size >> 1), y: L.ground.y + R(L.ground.h * 0.52), w: clamp(R(L.ground.h * 1.7), 30, 52) };
    const fb = clamp(L.ground.h - 4, 20, 26);
    L.ff = { x: L.ground.x + L.ground.w - fb - 3, y: L.ground.y + R((L.ground.h - fb) / 2) + 1, s: fb };
    if (r) {
      if (r.picC && (r.picC.width !== L.pic.size)) r.picC = null;
      r.redraw = true;
      this.placeCrates(snap);
    }
  }

  slotPos(i) { const L = this.L; return { x: L.sx + i * (L.ss + 5), y: L.sy, s: L.ss }; }
  placeCrates(snap) {
    const r = this.r, L = this.L;
    r.cols.forEach((col, k) => col.forEach((c, j) => {
      c.tx = L.qx + k * L.cw + R((L.cw - L.S) / 2); c.ty = L.qY + j * L.peek; c.ts = j === 0 ? L.S : L.S - Math.min(3, j) * 2;
      c.tx += R((L.S - c.ts) / 2);
      if (c.state === 'queue' && (snap || !c.s)) { c.x = c.tx; c.y = c.ty + (snap && !c.s ? 30 + j * 6 : 0); c.s = c.ts; }
    }));
    r.slots.forEach((c, i) => { const p = this.slotPos(i); c.tx = p.x; c.ty = p.y; c.ts = p.s; if (snap && !c.s) { c.x = p.x; c.y = p.y; c.s = p.s; } });
  }
  resize() { this.layout(); }

  // ------------------------------------------------------------------ helpers
  sfx(name, gap = 0, opts) {
    const t = this.t;
    if (gap && this.snd[name] != null && t - this.snd[name] < gap) return;
    this.snd[name] = t; this.app.sfx(name, opts);
  }
  refresh() {
    const r = this.r;
    if (r.dirty) { flood(r.cells, r.N, r.fl); r.dirty = false; }
  }
  // best reachable, unreserved block of colour col -> {i, st} | null
  findTarget(col) {
    const r = this.r, N = r.N, cells = r.cells, hc = (N - 1) / 2;
    this.refresh();
    let best = null, bc = 1e9;
    for (let i = 0; i < N * N; i++) {
      if (cells[i] !== col || r.res[i]) continue;
      const st = grabFrom(i, N, r.fl);
      if (st === -1) continue;
      const cost = (st === -2 ? 0 : r.fl.dist[st] + 1) + Math.abs((i % N) - hc) * 0.08 + ((i * 7919) % 13) * 0.004;
      if (cost < bc) { bc = cost; best = { i, st }; }
    }
    return best;
  }
  reachable(col) { return !!this.findTarget(col); }

  spawnAnt(c, tg) {
    const r = this.r, L = this.L, N = r.N, cell = L.pic.cell;
    const chain = [];
    if (tg.st !== -2) { let j = tg.st; while (j >= 0) { chain.push(j); j = r.fl.par[j]; } chain.reverse(); }
    const entry = chain.length ? chain[0] % N : tg.i % N;
    const jx = (Math.random() - 0.5) * 0.36, jy = (Math.random() - 0.5) * 0.3;
    const hx = (L.hole.x - L.pic.x) / cell, hy = (L.hole.y - L.pic.y) / cell;
    const gy = N + (L.ground.h * 0.45) / cell;
    const pts = [[hx, hy], [entry + 0.5 + jx, gy + jy * 0.5], [entry + 0.5 + jx, N + 0.05]];
    for (const j of chain) pts.push([(j % N) + 0.5 + jx, ((j / N) | 0) + 0.5 + jy]);
    pts.push([(tg.i % N) + 0.5, ((tg.i / N) | 0) + 0.5 + (tg.st === -2 ? 0.15 : 0)]);
    // Chaikin smoothing (keeps the ends) -> silky curves round the corners
    let P = pts;
    for (let it = 0; it < 2; it++) {
      const Q = [P[0]];
      for (let k = 0; k < P.length - 1; k++) {
        const [ax, ay] = P[k], [bx, by] = P[k + 1];
        Q.push([ax * 0.75 + bx * 0.25, ay * 0.75 + by * 0.25], [ax * 0.25 + bx * 0.75, ay * 0.25 + by * 0.75]);
      }
      Q.push(P[P.length - 1]); P = Q;
    }
    const n = P.length, xs = new Float32Array(n), ys = new Float32Array(n), cum = new Float32Array(n);
    for (let k = 0; k < n; k++) { xs[k] = P[k][0]; ys[k] = P[k][1]; if (k) cum[k] = cum[k - 1] + Math.hypot(xs[k] - xs[k - 1], ys[k] - ys[k - 1]); }
    r.res[tg.i] = 1;
    r.ants.push({ c, col: c.col, i: tg.i, xs, ys, cum, len: cum[n - 1], s: 0, k: 0, back: false, carry: -1, pause: 0, pop: 99,
      v: 0.92 + Math.random() * 0.2, dir: 3, walk: Math.random() * 10, x: hx, y: hy, emerge: 0 });
  }
  antPos(a) {
    // advance pointer k so that cum[k] <= s < cum[k+1]
    const { cum, xs, ys } = a; let k = a.k;
    while (k < cum.length - 2 && cum[k + 1] <= a.s) k++;
    while (k > 0 && cum[k] > a.s) k--;
    a.k = k;
    const seg = cum[k + 1] - cum[k] || 1, t = clamp((a.s - cum[k]) / seg, 0, 1);
    return [xs[k] + (xs[k + 1] - xs[k]) * t, ys[k] + (ys[k + 1] - ys[k]) * t];
  }

  // ------------------------------------------------------------------ update
  update(dt, events) {
    this.t += dt;
    const r = this.r; if (!r) return;
    const L = this.L, a = this.app;
    this.fx.update(dt);
    this.ffPress = Math.max(0, this.ffPress - 0.12 * dt);
    r.pt += dt;
    events = this.badge.input(events);
    this.badge.update(dt);
    for (const e of events) if (e.t === 'down') this.onDown(e.x, e.y);
    if (r.phase === 'load') return;
    if (r.phase === 'win') { this.updateWin(dt); this.animCrates(dt); this.popCrates(dt); return; }
    r.idle += dt;

    const spd = this.speed;
    // crates: easing + dispatch
    this.animCrates(dt);
    for (const c of r.slots) {
      if (c.state !== 'slot') continue;
      if (c.toSend > 0) {
        c.cool -= dt * spd;
        if (c.cool <= 0) {
          const tg = this.findTarget(c.col);
          if (tg) { this.spawnAnt(c, tg); c.toSend--; c.cool = 4.5; c.wait = 0; if (c.toSend % 3 === 0) this.sfx('brush', 3); }
          else { c.cool = 6; c.wait += 6; }
        }
      }
    }
    // ants
    const cell = L.pic.cell, base = clamp(cell * 0.17, 1.5, 3.2) / cell;
    for (let k = r.ants.length - 1; k >= 0; k--) {
      const an = r.ants[k];
      an.emerge = Math.min(1, an.emerge + dt / 8);
      if (an.pause > 0) { an.pause -= dt * spd; an.walk += dt * 0.2; an.pop += dt * spd; continue; }
      an.pop += dt * spd;
      const step = base * an.v * dt * spd;
      if (!an.back) {
        an.s = Math.min(an.len, an.s + step);
        if (an.s >= an.len) { this.grab(an); }
      } else {
        an.s = Math.max(0, an.s - step);
        if (an.s <= 0) { this.deliver(an); r.ants.splice(k, 1); continue; }
      }
      const [x, y] = this.antPos(an);
      const dx = x - an.x, dy = y - an.y;
      if (Math.abs(dx) + Math.abs(dy) > 1e-4) {
        const ax = Math.abs(dx), ay = Math.abs(dy);
        const cur = an.dir === 0 || an.dir === 2 ? 'h' : 'v';
        const want = ax > ay ? 'h' : 'v';
        if (want !== cur && (want === 'h' ? ax > ay * 1.4 : ay > ax * 1.4)) an.dir = want === 'h' ? (dx > 0 ? 0 : 2) : (dy > 0 ? 1 : 3);
        else if (want === cur) an.dir = cur === 'h' ? (dx > 0 ? 0 : 2) : (dy > 0 ? 1 : 3);
      }
      an.walk += Math.hypot(dx, dy) * cell;
      an.x = x; an.y = y;
    }
    this.popCrates(dt);
    // round complete?
    if (r.done >= r.total && !r.ants.length) { this.win(); return; }
    this.helpers(dt);
  }

  popCrates(dt) {
    const r = this.r;
    for (let k = r.slots.length - 1; k >= 0; k--) {
      const c = r.slots[k];
      if (c.state === 'done') { c.pop += dt; if (c.pop > 16) { r.slots.splice(k, 1); this.placeCrates(); } }
    }
  }
  animCrates(dt) {
    const r = this.r;
    const ease = (c, k) => { const f = 1 - Math.pow(1 - k, dt); c.x += (c.tx - c.x) * f; c.y += (c.ty - c.y) * f; c.s += (c.ts - c.s) * f; };
    for (const col of r.cols) for (const c of col) { ease(c, 0.2); c.press = Math.max(0, c.press - 0.1 * dt); c.wob = Math.max(0, c.wob - dt); c.glow += ((r.hintK && this.isUseful(c) && col[0] === c ? 1 : 0) - c.glow) * Math.min(1, 0.1 * dt); c.born = Math.max(0, c.born - dt); }
    for (const c of r.slots) {
      ease(c, c.state === 'fly' ? 0.24 : 0.25);
      if (c.state === 'fly' && Math.abs(c.x - c.tx) < 1.5 && Math.abs(c.y - c.ty) < 1.5) { c.state = 'slot'; c.press = 0.8; this.sfx('drop', 2); c.cool = 2; }
      c.press = Math.max(0, c.press - 0.1 * dt); c.bump = Math.max(0, c.bump - 0.12 * dt); c.wob = Math.max(0, c.wob - dt); c.born = Math.max(0, c.born - dt);
    }
  }
  isUseful(c) { return this.r.phase === 'play' && this.reachable(c.col); }

  grab(an) {
    const r = this.r, i = an.i;
    r.cells[i] = -1; r.res[i] = 0; r.dirty = true; r.redraw = true;
    an.carry = an.col; an.back = true; an.pause = 7; an.pop = 0;
    this.sfx('pop', 3, { v: 0.5 });
  }
  deliver(an) {
    const r = this.r, c = an.c;
    r.done++;
    c.left--; c.bump = 1;
    if (Math.random() < 0.25) { const L = this.L; this.fx.sparkle(L.hole.x, L.hole.y - 2, 1, 6); }
    this.sfx('tap', 5, { v: 0.4 });
    if (c.left <= 0 && c.state !== 'done') {
      c.state = 'done'; c.pop = 0;
      const cx = c.x + c.s / 2, cy = c.y + c.s / 2;
      this.fx.stars(cx, cy, 6, 1.8); this.fx.burst(cx, cy, 12, [r.pal[c.col], tint(r.pal[c.col], 0.5), '#ffffff'], 2);
      this.sfx('match');
    }
  }

  // never stuck: extra slot / hop a waiting crate back / glow hints / promote a useful crate
  helpers(dt) {
    const r = this.r;
    const busy = r.ants.length > 0 || r.slots.some((c) => c.state === 'fly' || (c.state === 'slot' && c.toSend > 0 && this.reachable(c.col)));
    const full = r.slots.filter((c) => c.state !== 'done').length >= r.nSlots;
    if (!busy && full) {
      r.stuck += dt;
      if (r.stuck > 45) {
        r.stuck = 0;
        if (r.nSlots < SLOTS_MAX) {
          r.nSlots++; r.helps++; this.layout();
          const p = this.slotPos(r.nSlots - 1);
          this.fx.sparkle(p.x + p.s / 2, p.y + p.s / 2, 10, p.s * 0.6); this.fx.ring(p.x + p.s / 2, p.y + p.s / 2, p.s);
          this.sfx('twinkle');
        } else {
          // a waiting crate hops back to the queue so a useful one can come in
          const k = r.slots.map((c, i) => i).reverse().find((i) => r.slots[i].state === 'slot' && !this.reachable(r.slots[i].col));
          if (k != null) {
            const c = r.slots.splice(k, 1)[0]; r.helps++;
            c.state = 'queue'; c.n = c.left; c.toSend = c.left;
            let best = 0; r.cols.forEach((col, j) => { if (col.length < r.cols[best].length) best = j; });
            if (!r.cols.length) r.cols.push([]);
            r.cols[best].push(c);
            this.promote(); this.placeCrates(); this.sfx('whoosh');
          }
        }
      }
    } else r.stuck = 0;
    // idle hint: glow useful fronts; if none at the front, a useful crate hops forward
    r.hintK = 0;
    if (r.idle > HINT_IDLE && !full) {
      const fronts = r.cols.filter((c) => c.length).map((c) => c[0]);
      if (fronts.some((c) => this.reachable(c.col))) { if (!r.hinted) { r.hinted = true; r.hints++; } r.hintK = 1; }
      else if (this.promote()) { r.idle = HINT_IDLE - 120; r.hints++; }
    }
  }
  promote() {
    const r = this.r;
    for (let k = 0; k < r.cols.length; k++) {
      const col = r.cols[k];
      for (let j = 1; j < col.length; j++) if (this.reachable(col[j].col)) {
        const c = col.splice(j, 1)[0]; col.unshift(c); c.born = 20;
        this.placeCrates();
        this.fx.sparkle(c.tx + c.ts / 2, c.ty + c.ts / 2, 8, c.ts * 0.6);
        this.sfx('twinkle', 10);
        return true;
      }
    }
    return false;
  }

  win() {
    const r = this.r, a = this.app, L = this.L;
    r.phase = 'win'; r.win = 0;
    this.count++;
    // no helper slots / hints -> 2 stars; needed a lot of help -> no star
    this.badge.result(this.ladder.finish(quality(r.helps === 0 && r.hints === 0, r.helps >= 3 || r.hints >= 3)), 120);
    a.sfx('done');
    this.fx.confetti(a.W, 90);
    this.fx.stars(L.pic.x + L.pic.size / 2, L.pic.y + L.pic.size / 2, 14, 3);
    r.spr = pixelSprite(r.id, this.sprN());
    if (!r.spr) prepare(r.id, [this.sprN()]).then(() => { if (this.r === r) r.spr = pixelSprite(r.id, this.sprN()); }, () => {});
    // dancing ants on the ground
    r.dance = Array.from({ length: 9 }, (_, i) => ({ ph: i / 9, sp: 0.9 + Math.random() * 0.3 }));
  }
  updateWin(dt) {
    const r = this.r;
    r.win += dt;
    r.arrowPress = Math.max(0, r.arrowPress - 0.1 * dt);
    if (r.win > 120 && (r.win | 0) % 90 === 0) { const L = this.L; this.fx.sparkle(L.pic.x + Math.random() * L.pic.size, L.pic.y + Math.random() * L.pic.size, 3, 8); }
    if (r.win > 560) this.newRound();
  }

  // ------------------------------------------------------------------ input
  onDown(x, y) {
    const r = this.r, L = this.L;
    if (!r) return;
    // speed button
    const f = L.ff;
    if (r.phase === 'play' && x >= f.x - 4 && x <= f.x + f.s + 4 && y >= f.y - 4 && y <= f.y + f.s + 4) {
      this.speed = this.speed === 1 ? 2 : 1; this.ffPress = 1; this.sfx('select'); return;
    }
    if (r.phase === 'win') { if (r.win > 70) { r.arrowPress = 1; this.app.sfx('select'); this.newRound(); } return; }
    if (r.phase !== 'play') return;
    r.idle = 0; r.hinted = false;
    // queue fronts (forgiving hit box = whole column strip)
    for (let k = 0; k < r.cols.length; k++) {
      const col = r.cols[k]; if (!col.length) continue;
      const c = col[0], x0 = L.qx + k * L.cw, pad = 4;
      if (x >= x0 && x < x0 + L.cw && y >= c.ty - pad - 4 && y <= c.ty + L.S + L.peek * Math.min(3, col.length - 1) + pad) { this.pick(k); return; }
    }
    // slot crates: little squish
    for (const c of r.slots) if (x >= c.x - 3 && x <= c.x + c.s + 3 && y >= c.y - 3 && y <= c.y + c.s + 3) { c.press = 1; this.sfx('tap', 4); return; }
    // tap on the picture: a happy little sparkle
    const p = L.pic;
    if (x >= p.x && x < p.x + p.size && y >= p.y && y < p.y + p.size) { this.fx.sparkle(x, y, 2, 4); this.sfx('brush', 6); }
  }
  pick(k) {
    const r = this.r, col = r.cols[k], c = col[0];
    const active = r.slots.filter((s) => s.state !== 'done').length;
    if (active >= r.nSlots) { c.wob = 18; this.sfx('nope', 8); r.stuck = Math.max(r.stuck, 30); return; }
    col.shift();
    c.state = 'fly'; c.press = 1;
    // first free position (done crates are popping out; insert before them)
    let at = r.slots.findIndex((s) => s.state === 'done');
    if (at < 0) at = r.slots.length;
    r.slots.splice(at, 0, c);
    this.placeCrates();
    this.sfx('pick');
  }

  // ------------------------------------------------------------------ draw
  draw(ctx) {
    const a = this.app, W = a.W, H = a.H, r = this.r, L = this.L;
    drawBg(ctx, W, H, this.t, 'paper');
    if (!r) return;
    const p = L.pic, gr = L.ground;
    // frame around picture + ground
    drawPanel(ctx, p.x - 5, p.y - 5, p.size + 10, p.size + gr.h + 10, { color: '#fffaf0', r: 7 });
    ctx.fillStyle = SAND; ctx.fillRect(gr.x, gr.y, gr.w, gr.h);
    ctx.fillStyle = SAND2;
    for (let x = gr.x + 3; x < gr.x + gr.w - 2; x += 7) ctx.fillRect(x + ((x * 13) % 5), gr.y + 4 + ((x * 7) % (gr.h - 8)), 2, 1);
    ctx.fillStyle = SAND3; ctx.fillRect(gr.x, gr.y + gr.h - 2, gr.w, 2);
    if (r.phase === 'load' || !r.cells) {
      ctx.fillStyle = SAND; ctx.fillRect(p.x, p.y, p.size, p.size);
      const b = Math.sin(this.t / 8) * 4;
      drawIcon(ctx, 'pokeball', p.x + p.size / 2, R(p.y + p.size / 2 + b), PAL.red, 2);
    } else {
      if (!r.picC) { r.picC = document.createElement('canvas'); r.picC.width = p.size; r.picC.height = p.size; r.redraw = true; }
      if (r.redraw) { renderPicture(r.picC, r.cells, r.N, p.cell, r.pal); r.redraw = false; }
      ctx.drawImage(r.picC, p.x, p.y);
    }
    // hole
    const hs = holeSprite(L.hole.w);
    ctx.drawImage(hs, R(L.hole.x - hs.width / 2), R(L.hole.y - hs.height / 2));
    // ants
    if (r.cells) this.drawAnts(ctx);
    // speed button
    if (r.phase === 'play') {
      const f = L.ff, on = this.speed > 1;
      drawIconButton(ctx, f.x, f.y, f.s, 'star', { press: this.ffPress, color: on ? PAL.orange : PAL.white, iconColor: on ? '#ffffff' : PAL.ink });
      // cover the star icon with the fast-forward glyph
      const fy = f.y + R(this.ffPress * 2);
      roundRect(ctx, f.x + 4, fy + 4, f.s - 8, f.s - 10, 3, on ? PAL.orange : PAL.white);
      drawFF(ctx, f.x + (f.s >> 1), fy + ((f.s - 3) >> 1) + 1, on ? '#ffffff' : PAL.inkSoft);
    }
    // slots + crates
    for (let i = 0; i < r.nSlots; i++) { const s = this.slotPos(i); drawSlot(ctx, s.x, s.y, s.s, false); }
    this.drawQueue(ctx);
    for (const c of r.slots) if (c.state !== 'fly') this.drawSlotCrate(ctx, c);
    for (const c of r.slots) if (c.state === 'fly') this.drawSlotCrate(ctx, c);
    if (r.phase === 'win') this.drawWin(ctx);
    this.fx.draw(ctx);
    this.badge.draw(ctx);
  }

  drawAnts(ctx) {
    const r = this.r, L = this.L, p = L.pic, cell = p.cell;
    const sc = cell >= 24 ? 2 : 1;
    const cs = clamp(R(cell * 0.44), 4, 8 * sc);
    for (const an of r.ants) {
      const x = p.x + an.x * cell, y = p.y + an.y * cell;
      const fr = an.pause > 0 ? ((an.walk * 3) | 0) & 3 : ((an.walk / 2.2) | 0) & 3;
      const spr = antSprite(an.dir, fr, sc);
      if (an.emerge < 1 && !an.back) { ctx.globalAlpha = an.emerge; }
      ctx.drawImage(spr, R(x - spr.width / 2), R(y - spr.height / 2));
      ctx.globalAlpha = 1;
      if (an.carry >= 0) {
        const col = r.pal[an.carry];
        const hx = x, hy = y - 2 * sc - 1;
        if (an.pop < 10) {
          // block pops out of the wall: squash & shrink into the ant's arms
          const k = easeOut(an.pop / 10), s0 = cell, sz = s0 + (cs - s0) * k;
          const sq = 1 + Math.sin(k * Math.PI) * 0.25;
          const cx0 = p.x + ((an.i % r.N) + 0.5) * cell, cy0 = p.y + (((an.i / r.N) | 0) + 0.5) * cell;
          const bx = cx0 + (hx - cx0) * k, by = cy0 + (hy - cy0) * k - Math.sin(k * Math.PI) * cell * 0.4;
          const w = sz * sq, h = sz / sq;
          drawBlock(ctx, bx - w / 2, by - h / 2, w, h, col);
        } else drawCube(ctx, hx, hy, cs, col);
      }
    }
  }

  drawQueue(ctx) {
    const r = this.r, L = this.L;
    // column trays
    for (let k = 0; k < L.nCols; k++) {
      const x0 = L.qx + k * L.cw + R((L.cw - L.S) / 2) - 3;
      roundRect(ctx, x0, L.qY - 3, L.S + 6, L.S + L.peek * 3 + 8, 8, 'rgba(160,112,60,0.10)');
    }
    for (let k = 0; k < r.cols.length; k++) {
      const col = r.cols[k];
      for (let j = Math.min(col.length - 1, 3); j >= 0; j--) {
        const c = col[j];
        const wob = c.wob > 0 ? R(Math.sin(c.wob * 1.3) * 2) : 0;
        const dim = j > 0;
        const colr = dim ? mix(r.pal[c.col], '#e8d5b8', 0.18 * j) : r.pal[c.col];
        const glow = j === 0 && c.glow > 0.02 ? c.glow * (0.6 + 0.4 * Math.sin(this.t / 7)) : 0;
        const by = c.born > 0 ? -R(Math.sin((c.born / 20) * Math.PI) * 6) : 0;
        drawCrate(ctx, c.x + wob, c.y + by, c.s, colr, j === 0 ? c.left : null, { press: c.press, glow });
      }
      if (col.length > 4) { // "+ more" pips
        const x0 = L.qx + k * L.cw + (L.cw >> 1), y0 = L.qY + L.S + L.peek * 3 + 1;
        ctx.fillStyle = PAL.inkSoft; for (let d = -1; d <= 1; d++) ctx.fillRect(x0 + d * 4 - 1, y0, 2, 2);
      }
    }
  }
  drawSlotCrate(ctx, c) {
    const r = this.r;
    let s = c.s, x = c.x, y = c.y;
    if (c.state === 'done') {
      const k = c.pop / 16, sc = 1 + Math.sin(Math.min(1, k * 2) * Math.PI) * 0.18 - (k > 0.5 ? (k - 0.5) * 2 : 0);
      if (sc <= 0.05) return;
      const ns = s * sc; x += (s - ns) / 2; y += (s - ns) / 2; s = ns;
    }
    const wait = c.state === 'slot' && c.toSend > 0 && c.wait > 20 && c.left === c.n;
    const bump = c.bump > 0 ? Math.sin(c.bump * Math.PI) * 2 : 0;
    const sway = wait ? R(Math.sin(this.t / 14 + c.col) * 1) : 0;
    drawCrate(ctx, x + sway, y - bump, s, wait ? mix(r.pal[c.col], '#d9c4a5', 0.25) : r.pal[c.col], c.state === 'done' ? null : c.left, { press: c.press });
    if (wait) { // sleepy "z" dots
      const t = (this.t / 30) % 3;
      ctx.fillStyle = PAL.inkSoft;
      for (let d = 0; d < 3; d++) if (t > d) ctx.fillRect(R(x + s - 6 + d * 3), R(y - 3 - d * 3), 2, 2);
    }
  }
  drawWin(ctx) {
    const r = this.r, L = this.L, p = L.pic, gr = L.ground;
    const k = clamp(r.win / 30, 0, 1);
    if (r.spr) {
      const sc = backOut(k);
      const sp = r.spr, bob = r.win > 30 ? R(Math.abs(Math.sin(r.win / 18)) * -5) : 0;
      const w = Math.max(1, R(sp.w * sc)), h = Math.max(1, R(sp.h * sc));
      const cx = p.x + p.size / 2, by = p.y + p.size - 4;
      // soft spotlight
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      const rr = R(p.size * 0.42 * k);
      for (let yy = -rr; yy <= rr; yy += 2) { const hw = R(Math.sqrt(rr * rr - yy * yy)); ctx.fillRect(R(cx - hw), R(p.y + p.size / 2 + yy), hw * 2, 2); }
      ctx.drawImage(sp.img, R(cx - w / 2), R(by - h + bob), w, h);
    }
    // dancing ants on the ground
    const sc = 1;
    r.dance.forEach((d, i) => {
      const t = r.win * 0.03 * d.sp + d.ph * Math.PI * 2;
      const x = gr.x + 10 + ((i + 0.5) / r.dance.length) * (gr.w - 20), y = gr.y + gr.h / 2 - Math.abs(Math.sin(t * 2.2)) * 4;
      const spr = antSprite(3, ((r.win / 4) | 0) & 3, sc);
      ctx.drawImage(spr, R(x - spr.width / 2), R(y - spr.height / 2));
    });
    if (r.win > 90) {
      const L2 = this.L, s = 44, bx = R(L2.qx + (L2.cw * L2.nCols - s) / 2), byy = R(L2.qY + 6);
      const pulse = Math.sin(r.win / 10) * 0.5 + 0.5;
      roundRect(ctx, bx - 4, byy - 4, s + 8, s + 8, 12, mix('#fff3bf', '#ffe066', pulse));
      drawIconButton(ctx, bx, byy, s, 'arrow_right', { press: r.arrowPress, color: PAL.green, iconColor: '#ffffff' });
    }
  }

  // ------------------------------------------------------------------ test hooks
  _bot() {
    const r = this.r; if (!r) return null;
    if (r.phase === 'win') return r.win > 80 ? { x: this.app.W / 2, y: this.app.H / 2, win: true } : null;
    if (r.phase !== 'play') return null;
    if (r.slots.filter((c) => c.state !== 'done').length >= r.nSlots) return null;
    const L = this.L;
    let best = null;
    r.cols.forEach((col, k) => { if (col.length && (!best || this.reachable(col[0].col) && !best.u)) best = { x: L.qx + k * L.cw + L.cw / 2, y: col[0].ty + L.S / 2, u: this.reachable(col[0].col) }; });
    return best;
  }
}
