// 泡泡 · 轉珠 mode (Puzzle & Dragons / Tower of Saviors style, toddler-gentle).
// Press an orb and drag it: it follows the finger and swaps with every orb it passes. On release every line of 3+
// clears (connected same-colour lines = one combo), orbs fall, new ones drop in, cascades add combos.
// Goal per level: clear N orbs of the featured Pokémon's colour (silhouette in a bubble fills up with colour).
// No timer, no fail. Hint after 6 s idle: a faint suggested drag path. First finger only.
// A plain tap (no drag) on an orb pops its same-colour group if it has ≥ 2 same-colour neighbours, else it wobbles.
import { drawBg, drawPanel, PAL } from '../../ui/kit.js';
import { drawText, measure } from '../../ui/text.js';
import { FX } from '../../ui/fx.js';
import { prepare, pixelSprite } from '../../core/poke.js';
import { BCOL, bubbleArt, faceN, dotArt } from './art.js';
import { R, PER, pickLevel, Celebration, TSEED, BSEED } from './common.js';
import { Ladder, LevelBadge, quality } from '../../core/progress.js';

const STAGES = [{ n: 4, goal: 9 }, { n: 4, goal: 12 }, { n: 5, goal: 15 }, { n: 6, goal: 18 }];
const HINT_AFTER = 360;

export class SwipeMode {
  constructor(app) {
    this.app = app; this.fx = new FX();
    this.t = 0; this.wins = 0; this.featI = 0;
    this.g = []; this.L = null; this.phase = 'idle';
    this.drag = null; this.combo = 0; this.cshow = null; this.fly = [];
    this.idle = 0; this.hint = null; this.cel = null;
    this.ladder = new Ladder(app, 'bubbles.swipe', { max: STAGES.length, per: 5 });
    this.badge = new LevelBadge(app, this.ladder);
  }
  enter() { this.app.bgm('balls'); this.newLevel(); }
  exit() { this.fx.clear(); this.drag = null; }
  get stage() { return STAGES[Math.min(STAGES.length, this.ladder.play) - 1]; }

  // ------------------------------------------------------------------ level
  newLevel() {
    const st = this.stage;
    Object.assign(this, pickLevel(this.featI++, st.n));
    this.goal = st.goal; this.got = 0; this.shown = 0; this.moves = 0; this.hints = 0;
    this.phase = 'fall'; this.drag = null; this.combo = 0; this.cshow = null; this.fly = [];
    this.idle = 0; this.hint = null; this.cel = null; this.lastFeat = null;
    this.layout(true);
    this.app.sfx('whoosh');
  }
  dims() {
    const a = this.app, land = a.W > a.H * 1.05;
    return land ? { C: 7, Rw: 6 } : { C: 6, Rw: 5 };
  }
  layout(fresh) {
    const a = this.app, W = a.W, H = a.H;
    const { C, Rw } = this.dims();
    const land = W > H * 1.05, pad = 6, top = a.safeTop + 4;
    let cell, bx, by, goal;
    if (land) {
      const side = Math.min(150, R(W * 0.24));
      cell = Math.floor(Math.min((W - side - 24 - pad * 2) / C, (H - top - 8 - pad * 2) / Rw, 80));
      const bw = cell * C + pad * 2, bh = cell * Rw + pad * 2;
      const total = side + 12 + bw;
      const x0 = R((W - total) / 2);
      bx = x0 + side + 12; by = top + R((H - top - 8 - bh) / 2);
      const gr = Math.min(56, Math.floor(side / 2) - 6);
      goal = { x: R(x0 + side / 2), y: R(by + bh / 2 - 10), r: gr };
    } else {
      cell = Math.floor(Math.min((W - 14 - pad * 2) / C, 72));
      const bw = cell * C + pad * 2, bh = cell * Rw + pad * 2;
      bx = R((W - bw) / 2);
      const space = H - top - 8 - bh;
      const gr = Math.max(18, Math.min(52, Math.floor((space - 30) / 2)));
      const gh = gr * 2 + 26;
      const gap = Math.max(4, R((space - gh) / 3));
      goal = { x: R(W / 2), y: top + gap + gr + 2, r: gr };
      by = Math.min(H - 8 - bh, R(top + gap * 2 + gh));
    }
    const bw = cell * C + pad * 2, bh = cell * Rw + pad * 2;
    const rad = Math.max(8, Math.floor(cell * 0.47));
    goal.N = R(goal.r * 1.3) & ~1;
    goal.bar = { x: R(goal.x - goal.r * 1.15), y: R(goal.y + goal.r + 8), w: R(goal.r * 2.3), h: 10 };
    const N = Math.min(150, R(Math.min(bw, bh) * 0.6)) & ~1;
    this.L = { C, Rw, cell, pad, bx, by, bw, bh, gx: bx + pad, gy: by + pad, rad, goal, N };
    for (const c of this.colors) prepare(this.faces[c], [faceN(rad)]).catch(() => {});
    prepare(this.feat, [N, goal.N]).catch(() => {});
    // board
    const oldG = this.g;
    if (fresh || !oldG.length || oldG.length !== Rw || oldG[0].length !== C) {
      this.g = [];
      for (let r = 0; r < Rw; r++) {
        const row = [];
        for (let c = 0; c < C; c++) {
          let k, n = 0;
          do { k = this.colors[(Math.random() * this.colors.length) | 0]; n++; }
          while (n < 30 && ((c >= 2 && row[c - 1].k === k && row[c - 2].k === k) || (r >= 2 && this.g[r - 1][c].k === k && this.g[r - 2][c].k === k)));
          row.push(this.orb(k));
        }
        this.g.push(row);
      }
      if (!fresh && this.phase !== 'cel') this.phase = 'idle';
      this.drag = null;
      this.g.forEach((row, r) => row.forEach((o, c) => {
        const [tx, ty] = this.pos(r, c);
        o.x = tx; o.y = fresh ? ty - (Rw * cell + 50) - (Rw - r) * 10 - c * 5 - Math.random() * 8 : ty;
      }));
      if (fresh) this.phase = 'fall';
    } else this.g.forEach((row, r) => row.forEach((o, c) => { const [tx, ty] = this.pos(r, c); o.x = tx; o.y = ty; o.vy = 0; }));
    if (this.cel) this.cel.place({ x: bx, y: by, w: bw, h: bh });
  }
  resize() { if (this.L) { this.layout(false); this.hint = null; } }
  orb(k) { return { k, x: 0, y: 0, vy: 0, sq: 0, sqv: 0, pop: 0, dead: false }; }
  pos(r, c) { const L = this.L; return [L.gx + c * L.cell + L.cell / 2, L.gy + r * L.cell + L.cell / 2]; }

  // ------------------------------------------------------------------ matching
  static runs(get, Rw, C) {
    const mark = [];
    for (let r = 0; r < Rw; r++) mark.push(new Array(C).fill(false));
    for (let r = 0; r < Rw; r++) for (let c = 0; c < C;) {
      let e = c + 1; const k = get(r, c);
      while (e < C && k && get(r, e) === k) e++;
      if (k && e - c >= 3) for (let i = c; i < e; i++) mark[r][i] = true;
      c = e;
    }
    for (let c = 0; c < C; c++) for (let r = 0; r < Rw;) {
      let e = r + 1; const k = get(r, c);
      while (e < Rw && k && get(e, c) === k) e++;
      if (k && e - r >= 3) for (let i = r; i < e; i++) mark[i][c] = true;
      r = e;
    }
    return mark;
  }
  findGroups() {
    const { C, Rw } = this.L;
    const mark = SwipeMode.runs((r, c) => (this.g[r][c] ? this.g[r][c].k : null), Rw, C);
    const seen = new Set(), groups = [];
    for (let r = 0; r < Rw; r++) for (let c = 0; c < C; c++) {
      if (!mark[r][c] || seen.has(r * 99 + c)) continue;
      const k = this.g[r][c].k, q = [[r, c]], grp = [];
      seen.add(r * 99 + c);
      while (q.length) {
        const [a, b] = q.shift(); grp.push([a, b]);
        for (const [da, db] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const a2 = a + da, b2 = b + db;
          if (a2 < 0 || b2 < 0 || a2 >= Rw || b2 >= C || !mark[a2][b2] || seen.has(a2 * 99 + b2) || this.g[a2][b2].k !== k) continue;
          seen.add(a2 * 99 + b2); q.push([a2, b2]);
        }
      }
      groups.push(grp);
    }
    // clear top groups first (reads like a wave)
    groups.sort((p, q) => Math.min(...p.map((x) => x[0])) - Math.min(...q.map((x) => x[0])));
    return groups;
  }
  // suggested drag: try every start + paths up to 3 steps; prefer ones that clear the featured colour
  findHint() {
    const { C, Rw } = this.L;
    const base = this.g.map((row) => row.map((o) => o.k));
    let best = null, bs = -1;
    const score = (k) => {
      const m = SwipeMode.runs((r, c) => k[r][c], Rw, C);
      let s = 0;
      for (let r = 0; r < Rw; r++) for (let c = 0; c < C; c++) if (m[r][c]) s += k[r][c] === this.fcol ? 3 : 1;
      return s;
    };
    const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    const dfs = (path, k) => {
      if (path.length > 1) {
        const s = score(k) * 10 - path.length;
        if (s > bs && s > 0) { bs = s; best = path.slice(); }
      }
      if (path.length > 3) return;
      const [r, c] = path[path.length - 1];
      for (const [dr, dc] of dirs) {
        const r2 = r + dr, c2 = c + dc;
        if (r2 < 0 || c2 < 0 || r2 >= Rw || c2 >= C || path.some(([a, b]) => a === r2 && b === c2)) continue;
        const t = k[r][c]; k[r][c] = k[r2][c2]; k[r2][c2] = t;
        path.push([r2, c2]); dfs(path, k); path.pop();
        k[r2][c2] = k[r][c]; k[r][c] = t;
      }
    };
    for (let r = 0; r < Rw; r++) for (let c = 0; c < C; c++) dfs([[r, c]], base);
    return best;
  }

  // ------------------------------------------------------------------ input
  cellAt(x, y, strict) {
    const L = this.L;
    let c = Math.floor((x - L.gx) / L.cell), r = Math.floor((y - L.gy) / L.cell);
    if (strict) {
      const m = L.cell * 0.6;
      if (x < L.gx - m || y < L.gy - m || x > L.gx + L.C * L.cell + m || y > L.gy + L.Rw * L.cell + m) return null;
    }
    c = Math.max(0, Math.min(L.C - 1, c)); r = Math.max(0, Math.min(L.Rw - 1, r));
    return [r, c];
  }
  down(e) {
    this.idle = 0; this.hint = null;
    if (this.cel) {
      if (this.cel.tap(e.x, e.y) === 'next') this.goNext();
      return;
    }
    const gp = this.L.goal;
    if (Math.hypot(e.x - gp.x, e.y - gp.y) < gp.r + 6) { this.goalWob = 1; this.app.sfx('bubble'); this.fx.sparkle(gp.x, gp.y, 3, gp.r * 0.6); return; }
    if (this.phase !== 'idle' || this.drag) return;
    const rc = this.cellAt(e.x, e.y, true);
    if (!rc) return;
    this.drag = { id: e.id, r: rc[0], c: rc[1], x: e.x, y: e.y, swaps: 0 };
    this.app.sfx('pick');
  }
  move(e) {
    const d = this.drag;
    if (!d || e.id !== d.id) return;
    d.x = e.x; d.y = e.y;
    const L = this.L;
    const tgt = this.cellAt(e.x, e.y, false);
    // walk one cell at a time toward the finger so fast swipes still swap everything on the way
    for (let guard = 0; guard < 20; guard++) {
      if (tgt[0] === d.r && tgt[1] === d.c) break;
      const dr = Math.sign(tgt[0] - d.r), dc = Math.sign(tgt[1] - d.c);
      const nr = d.r + dr, nc = d.c + dc;
      if (tgt[0] === nr && tgt[1] === nc) {
        // last step: require the finger to be well inside the new cell (no jitter at edges)
        const [cx, cy] = this.pos(nr, nc);
        const fx = Math.max(L.gx, Math.min(L.gx + L.C * L.cell, e.x)), fy = Math.max(L.gy, Math.min(L.gy + L.Rw * L.cell, e.y));
        if (Math.max(Math.abs(fx - cx), Math.abs(fy - cy)) > L.cell * 0.42) break;
      }
      const held = this.g[d.r][d.c], other = this.g[nr][nc];
      this.g[nr][nc] = held; this.g[d.r][d.c] = other;
      d.r = nr; d.c = nc; d.swaps++;
      this.app.sfx('tap');
      if (d.swaps % 3 === 0) this.fx.sparkle(other.x, other.y, 1, 4);
    }
  }
  up(e) {
    const d = this.drag;
    if (!d || e.id !== d.id) return;
    this.drag = null;
    const o = this.g[d.r][d.c];
    o.sqv -= 0.05;
    if (d.swaps > 0) { this.combo = 0; this.moves++; this.startResolve(); }
    else this.tapOrb(d.r, d.c);
  }
  // single tap: pop the connected same-colour group (≥ 3 orbs = the orb + 2 neighbours), else a friendly wobble
  tapOrb(r, c) {
    const { C, Rw } = this.L, k = this.g[r][c].k, seen = new Set([r * 99 + c]), q = [[r, c]], grp = [];
    while (q.length) {
      const [a, b] = q.shift(); grp.push([a, b]);
      for (const [da, db] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const a2 = a + da, b2 = b + db;
        if (a2 < 0 || b2 < 0 || a2 >= Rw || b2 >= C || seen.has(a2 * 99 + b2) || this.g[a2][b2].k !== k) continue;
        seen.add(a2 * 99 + b2); q.push([a2, b2]);
      }
    }
    if (grp.length >= 3) { this.combo = 0; this.moves++; this.startResolve([grp]); return; }
    const o = this.g[r][c];
    o.sqv += 0.09; this.app.sfx('drop');
    for (const [a, b] of grp) if (a !== r || b !== c) this.g[a][b].sqv += 0.05;
    this.fx.sparkle(o.x, o.y, 2, this.L.rad * 0.6);
  }

  // ------------------------------------------------------------------ resolve / cascade
  startResolve(forced) {
    const groups = forced || this.findGroups();
    if (!groups.length) { this.endTurn(); return; }
    this.phase = 'pop';
    this.wave = { t: 0, items: [], end: 0 };
    let at = 4;
    for (const grp of groups) {
      const comboAt = at;
      grp.forEach(([r, c], j) => {
        const o = this.g[r][c]; o.pop = 1;
        this.wave.items.push({ o, r, c, at: at + j * 2, first: j === 0, n: grp.length, comboAt });
      });
      at += Math.max(16, grp.length * 2 + 8);
    }
    this.wave.end = at + 4;
  }
  popOrb(it) {
    const o = it.o, L = this.L, P = BCOL[o.k];
    o.dead = true;
    if (it.first) {
      this.combo++;
      let cx = 0, cy = 0, n = 0;
      for (const w of this.wave.items) if (w.comboAt === it.comboAt) { cx += w.o.x; cy += w.o.y; n++; }
      this.cshow = { n: this.combo, t: 0, x: cx / n, y: cy / n };
      this.app.sfx('twinkle', { note: Math.min(5, this.combo - 1), seed: TSEED });
      if (this.combo >= 2) this.app.sfx('score');
    }
    this.app.sfx('bubble', { seed: BSEED[Math.min(7, this.combo - 1 + (it.first ? 0 : 1))] });
    this.fx.burst(o.x, o.y, 8, [P.base, P.light, '#ffffff'], 1.5 + L.rad / 30);
    this.fx.ring(o.x, o.y, L.rad + 5, P.light, 16);
    if (o.k === this.fcol) {
      this.got++;
      this.lastFeat = { x: o.x, y: o.y };
      const gp = this.L.goal;
      this.fly.push({ x: o.x, y: o.y, sx: o.x, sy: o.y, tx: gp.x, ty: gp.y, t: 0, k: o.k, d: 24 + Math.random() * 10 });
    }
  }
  collapse() {
    const { C, Rw, cell } = this.L;
    for (let c = 0; c < C; c++) {
      const keep = [];
      for (let r = Rw - 1; r >= 0; r--) if (!this.g[r][c].dead) keep.push(this.g[r][c]);
      const miss = Rw - keep.length;
      for (let i = 0; i < miss; i++) {
        // new orbs: a little bias toward the featured colour so the goal keeps moving
        const k = Math.random() < 0.12 ? this.fcol : this.colors[(Math.random() * this.colors.length) | 0];
        const o = this.orb(k);
        const [tx] = this.pos(0, c);
        o.x = tx; o.y = this.L.gy - cell * (i + 0.5) - 6;
        keep.push(o);
      }
      for (let r = Rw - 1, i = 0; r >= 0; r--, i++) this.g[r][c] = keep[i];
    }
    this.phase = 'fall';
  }
  endTurn() {
    if (this.got >= this.goal) this.startClear();
    else { this.phase = 'idle'; this.idle = 0; }
  }
  startClear() {
    this.phase = 'clear';
    const items = [];
    this.g.forEach((row, r) => row.forEach((o, c) => items.push({ o, at: 10 + (r + c) * 3, i: r + c })));
    this.wave = { t: 0, items, end: 10 + (this.L.C + this.L.Rw) * 3 + 10 };
  }
  goNext() {
    this.wins++;
    this.app.sfx('select');
    this.fx.clear();
    this.newLevel();
  }

  // ------------------------------------------------------------------ update
  update(dt, events) {
    this.t += dt;
    const L = this.L;
    if (!L) return;
    events = this.badge.input(events);
    this.badge.update(dt);
    for (const e of events) {
      if (e.t === 'down') this.down(e);
      else if (e.t === 'move') this.move(e);
      else if (e.t === 'up' || e.t === 'cancel') this.up(e);
    }
    this.goalWob = Math.max(0, (this.goalWob || 0) - dt / 40);

    if (this.phase === 'pop' || this.phase === 'clear') {
      const w = this.wave;
      w.t += dt;
      for (const it of w.items) if (!it.o.dead && it.at <= w.t) {
        if (this.phase === 'pop') this.popOrb(it);
        else {
          const o = it.o, P = BCOL[o.k]; o.dead = true;
          this.fx.burst(o.x, o.y, 5, [P.base, P.light, '#ffffff'], 1.6);
          if (it.i % 2 === 0) this.app.sfx('bubble', { seed: BSEED[Math.min(7, it.i >> 1)] });
        }
      }
      if (w.t >= w.end && w.items.every((it) => it.o.dead)) {
        if (this.phase === 'pop') this.collapse();
        else {
          this.phase = 'cel';
          // few moves for the goal, no hint -> 2 stars; many moves or hints -> no star
          this.badge.result(this.ladder.finish(quality(this.moves <= Math.ceil(this.goal / 3) + 1 && this.hints === 0, this.moves >= this.goal + 4 || this.hints >= 2)), 110);
          const p = this.lastFeat || { x: L.bx + L.bw / 2, y: L.by + L.bh / 2 };
          this.cel = new Celebration(this.app, this.fx, this.feat, p, { x: L.bx, y: L.by, w: L.bw, h: L.bh }, L.N);
          const gp = L.goal;
          this.fx.burst(gp.x, gp.y, 20, ['#ffffff', '#fff3a6', (BCOL[this.fcol] || BCOL.yellow).base], 2.2);
        }
      }
    }

    // orb motion
    let moving = false;
    const g = 0.5 * dt;
    for (let r = 0; r < L.Rw; r++) for (let c = 0; c < L.C; c++) {
      const o = this.g[r][c];
      if (!o || o.dead) continue;
      const held = this.drag && this.drag.r === r && this.drag.c === c;
      const [tx, ty] = this.pos(r, c);
      if (held) {
        const fx = Math.max(L.gx + L.cell * 0.3, Math.min(L.gx + L.C * L.cell - L.cell * 0.3, this.drag.x));
        const fy = Math.max(L.gy + L.cell * 0.3, Math.min(L.gy + L.Rw * L.cell - L.cell * 0.3, this.drag.y));
        o.x += (fx - o.x) * Math.min(1, 0.6 * dt); o.y += (fy - o.y) * Math.min(1, 0.6 * dt); o.vy = 0;
        continue;
      }
      if (this.phase === 'fall' && o.y < ty - 0.5) {
        o.vy += g; o.y += o.vy * dt; moving = true;
        if (o.y >= ty) { const v = o.vy; o.y = ty; o.vy = 0; if (v > 1.5) o.sqv -= Math.min(0.08, v * 0.012); }
        o.x += (tx - o.x) * Math.min(1, 0.3 * dt);
      } else {
        o.x += (tx - o.x) * Math.min(1, 0.32 * dt); o.y += (ty - o.y) * Math.min(1, 0.32 * dt); o.vy = 0;
        if (Math.abs(tx - o.x) < 0.4) o.x = tx;
        if (Math.abs(ty - o.y) < 0.4) o.y = ty;
        if (o.x !== tx || o.y !== ty) moving = true;
      }
      o.sqv += -o.sq * 0.28 * dt; o.sqv *= Math.pow(0.8, dt); o.sq += o.sqv * dt;
      if (Math.abs(o.sq) < 0.002 && Math.abs(o.sqv) < 0.002) { o.sq = 0; o.sqv = 0; }
    }
    if (this.phase === 'fall' && !moving) {
      if (this.cshow || this.combo > 0) this.startResolve(); else { this.phase = 'idle'; this.startResolveIfAny(); }
    }

    // flyers into the goal bubble
    for (const f of this.fly) {
      f.t += dt;
      const k = Math.min(1, f.t / f.d), e = k * k * (3 - 2 * k);
      f.x = f.sx + (f.tx - f.sx) * e; f.y = f.sy + (f.ty - f.sy) * e - Math.sin(k * Math.PI) * 30;
      if (k >= 1 && !f.done) {
        f.done = true; this.shown = Math.min(this.goal, this.shown + 1); this.goalWob = Math.max(this.goalWob, 0.5);
        this.fx.sparkle(f.tx, f.ty, 2, L.goal.r * 0.5);
      }
    }
    this.fly = this.fly.filter((f) => !f.done);
    if (this.cshow) { this.cshow.t += dt; if (this.cshow.t > 70 && this.phase === 'idle') this.cshow = null; }

    // idle hint
    if (this.phase === 'idle' && !this.drag) {
      this.idle += dt;
      if (this.idle > HINT_AFTER && !this.hint) { this.hint = this.findHint() || []; this.hintT = 0; this.hints++; }
      if (this.hint) this.hintT += dt;
    }

    if (this.cel && this.cel.update(dt)) this.goNext();
    this.fx.update(dt);
  }
  // board settled after a fresh fill: never leave pre-made lines lying around (pop them as a free bonus)
  startResolveIfAny() { if (this.findGroups().length) { this.combo = 0; this.startResolve(); } }

  // ------------------------------------------------------------------ draw
  draw(ctx) {
    const a = this.app, L = this.L, t = this.t;
    drawBg(ctx, a.W, a.H, a.t, 'paint');
    if (!L) return;
    drawPanel(ctx, L.bx, L.by, L.bw, L.bh, { color: '#e7f5ff', r: 12 });
    // checker cells
    for (let r = 0; r < L.Rw; r++) for (let c = 0; c < L.C; c++) {
      ctx.fillStyle = (r + c) % 2 ? 'rgba(77,171,247,0.10)' : 'rgba(255,255,255,0.35)';
      ctx.fillRect(L.gx + c * L.cell, L.gy + r * L.cell, L.cell, L.cell);
    }
    ctx.save();
    ctx.beginPath(); ctx.rect(L.bx + 2, L.by + 2, L.bw - 4, L.bh - 4); ctx.clip();
    let heldO = null;
    for (let r = 0; r < L.Rw; r++) for (let c = 0; c < L.C; c++) {
      const o = this.g[r][c];
      if (!o || o.dead) continue;
      if (this.drag && this.drag.r === r && this.drag.c === c) {
        heldO = o;
        // ghost slot
        const [tx, ty] = this.pos(r, c);
        ctx.globalAlpha = 0.25; this.drawOrb(ctx, o.k, tx, ty, 0.9, 0); ctx.globalAlpha = 1;
        continue;
      }
      let sc = o.pop ? 1 + 0.15 * Math.min(1, this.wave ? this.wave.t / 6 : 1) : 1;
      if (this.hint && this.hint.length && this.hint[0][0] === r && this.hint[0][1] === c) sc *= 1 + 0.08 * (0.5 + 0.5 * Math.sin(t * 0.15));
      this.drawOrb(ctx, o.k, o.x, o.y, sc, o.sq);
    }
    ctx.restore();
    if (this.hint && this.hint.length) this.drawHint(ctx);
    if (heldO) {
      const S = bubbleArt(heldO.k, L.rad, 0).c.width;
      ctx.fillStyle = 'rgba(74,44,42,0.18)';
      ctx.fillRect(R(heldO.x - S * 0.4), R(heldO.y + S * 0.62), R(S * 0.8), 3);
      this.drawOrb(ctx, heldO.k, heldO.x, heldO.y - 4, 1.2, 0);
    }
    this.drawGoal(ctx);
    for (const f of this.fly) { const art = dotArt(Math.max(5, L.rad >> 2), true, f.k); ctx.drawImage(art, R(f.x - art.width / 2), R(f.y - art.height / 2)); }
    this.badge.draw(ctx);
    if (this.cshow) this.drawCombo(ctx);
    if (this.cel) this.cel.draw(ctx);
    this.fx.draw(ctx);
  }
  drawOrb(ctx, k, x, y, sc, sq) {
    const art = bubbleArt(k, this.L.rad, this.faces[k]);
    const S = art.c.width;
    const w = Math.max(4, R(S * sc * (1 - sq))), h = Math.max(4, R(S * sc * (1 + sq)));
    ctx.drawImage(art.c, R(x - w / 2), R(y - h / 2), w, h);
  }
  drawHint(ctx) {
    const p = this.hint, L = this.L;
    const pts = p.map(([r, c]) => this.pos(r, c));
    // faint dotted trail
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    for (let i = 0; i < pts.length - 1; i++) {
      const [x0, y0] = pts[i], [x1, y1] = pts[i + 1], n = Math.max(3, R(L.cell / 6));
      for (let j = 0; j <= n; j++) { const x = R(x0 + ((x1 - x0) * j) / n), y = R(y0 + ((y1 - y0) * j) / n); ctx.fillRect(x - 2, y - 2, 5, 5); }
    }
    // ghost finger dot travelling along the path
    const seg = pts.length - 1, per = 30, cyc = seg * per + 40;
    const tt = (this.hintT % cyc) / per;
    if (tt <= seg) {
      const i = Math.min(seg - 1, Math.floor(tt)), k = tt - i;
      const x = pts[i][0] + (pts[i + 1][0] - pts[i][0]) * k, y = pts[i][1] + (pts[i + 1][1] - pts[i][1]) * k;
      const rr = Math.max(6, R(L.rad * 0.45));
      ctx.globalAlpha = 0.55; ctx.fillStyle = '#ffffff';
      for (let yy = -rr; yy <= rr; yy++) { const w = R(Math.sqrt(rr * rr - yy * yy)); ctx.fillRect(R(x) - w, R(y) + yy, w * 2 + 1, 1); }
      ctx.globalAlpha = 1;
    }
  }
  drawGoal(ctx) {
    const gp = this.L.goal, t = this.t;
    if (this.cel) return;
    const w0 = this.goalWob || 0, bob = R(Math.sin(t * 0.05) * 2);
    const sx = 1 + Math.sin(w0 * 18) * w0 * 0.12, sy = 2 - sx;
    const art = bubbleArt('white', gp.r, 0), S = art.c.width;
    const w = R(S * sx), h = R(S * sy), x = R(gp.x - w / 2), y = R(gp.y + bob - h / 2);
    ctx.drawImage(art.c, x, y, w, h);
    const spr = pixelSprite(this.feat, gp.N);
    const k = Math.min(1, this.shown / this.goal);
    if (spr) {
      const sx0 = R(gp.x - spr.w / 2), sy0 = R(gp.y + bob - spr.h / 2 + 1);
      ctx.globalAlpha = 0.55; ctx.drawImage(spr.sil, sx0, sy0); ctx.globalAlpha = 1;
      const fh = R(spr.h * k);
      if (fh > 0) ctx.drawImage(spr.img, 0, spr.h - fh, spr.w, fh, sx0, sy0 + spr.h - fh, spr.w, fh);
    }
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    const hs = Math.max(3, R(gp.r * 0.22));
    ctx.fillRect(x + R(w * 0.24), y + R(h * 0.2), hs, Math.max(2, hs >> 1));
    ctx.fillRect(x + R(w * 0.2), y + R(h * 0.2) + (hs >> 1), Math.max(2, hs >> 1), hs);
    // bar
    const b = gp.bar, P = BCOL[this.fcol] || BCOL.yellow;
    ctx.fillStyle = PAL.ink; ctx.fillRect(b.x, b.y, b.w, b.h);
    ctx.fillStyle = '#fff7ea'; ctx.fillRect(b.x + 2, b.y + 2, b.w - 4, b.h - 4);
    const fw = R((b.w - 4) * k);
    if (fw > 0) { ctx.fillStyle = P.rim; ctx.fillRect(b.x + 2, b.y + 2, fw, b.h - 4); ctx.fillStyle = P.base; ctx.fillRect(b.x + 2, b.y + 2, fw, b.h - 6); ctx.fillStyle = P.light; ctx.fillRect(b.x + 3, b.y + 3, Math.max(0, fw - 2), 1); }
    // little orb at the end of the bar = "this colour"
    const d = dotArt(6, true, this.fcol);
    ctx.drawImage(d, b.x + b.w - 4, b.y + (b.h >> 1) - (d.height >> 1));
  }
  drawCombo(ctx) {
    const c = this.cshow, L = this.L;
    if (c.t > 70) return;
    const k = Math.min(1, c.t / 10), pop = c.t < 10 ? 1 + 0.4 * (1 - k) : 1;
    const sc = Math.max(3, R((L.cell / 12) * pop)), small = Math.max(1, R(L.cell / 26));
    const num = String(c.n);
    const nw = measure(num, sc), cw = measure('combo', small);
    const tw = Math.max(nw, cw) + 20, th = sc * 12 + small * 12 + 10;
    const y = R(Math.max(L.by + 4, Math.min(L.by + L.bh - th - 4, c.y - th / 2 - c.t * 0.25)));
    const x = R(Math.max(L.bx + 4, Math.min(L.bx + L.bw - tw - 4, c.x - tw / 2)));
    const P = BCOL[this.fcol] || BCOL.yellow;
    drawPanel(ctx, x, y, tw, th, { color: PAL.white, r: 10 });
    drawText(ctx, num, x + tw / 2, y + 5, { scale: sc, align: 'center', color: P.rim, outline: P.deep });
    drawText(ctx, 'combo', x + tw / 2, y + 6 + sc * 12, { scale: small, align: 'center', color: PAL.ink });
  }
  drawDots(ctx) {
    const a = this.app, r = 6, gap = 5, n = PER;
    const filled = this.wins >= PER * STAGES.length ? PER : (this.wins % PER) + (this.cel ? 1 : 0);
    const w = n * (r * 2 + 3) + (n - 1) * gap, x0 = R(a.W / 2 - w / 2), y = 10;
    drawPanel(ctx, x0 - 6, y - 4, w + 12, r * 2 + 11, { color: PAL.paper, r: 9, shadow: false });
    for (let i = 0; i < n; i++) ctx.drawImage(dotArt(r, i < filled, i < filled ? this.fcol : 'x'), x0 + i * (r * 2 + 3 + gap), y);
  }
}
