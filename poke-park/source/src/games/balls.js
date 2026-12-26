// 彩色球 — squishy colour balls in a playroom. Grab / fling / tap them; put each ball in the basket of its colour
// (held by a Pokémon of that colour). All sorted -> party -> next level (more colours, more balls).
import { drawBg, PAL } from '../ui/kit.js';
import { FX } from '../ui/fx.js';
import { prepare, pixelSprite } from '../core/poke.js';
import { step as physicsStep, G } from './balls/physics.js';
import { BALLCOLS, ballBody, drawFace, buildBasket, buildRoom } from './balls/art.js';
import { Ladder, LevelBadge, quality } from '../core/progress.js';

const R = Math.round;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const COLORS = ['yellow', 'blue', 'red', 'green', 'pink', 'purple'];
const POKE = { yellow: [25], blue: [7, 393], red: [4], green: [1], pink: [39], purple: [132] };
const LEVELS = [[2, 2], [2, 3], [3, 3], [3, 4], [4, 4]]; // [colours, balls per colour]; then 4x4 forever
const HIT = 15;               // extra grab radius (px) around a ball
const IDLE_HINT = 420;        // frames a ball rests on the floor before its Pokémon waves
const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };

export class BallGame {
  constructor(app) {
    this.app = app; this.t = 0; this.fx = new FX();
    this.balls = []; this.baskets = []; this.ptr = null;
    this.finger = { on: false, x: 0, y: 0, vx: 0, vy: 0, r: 11 };
    this.phase = 'rain'; this.phaseT = 0; this.queue = [];
    this.lastSay = -999; this.sndT = 0; this.nextId = 1; this.prevCols = '';
    // remembered level (old saves: 'balls.level'); first round of a visit is one level easier
    this.ladder = new Ladder(app, 'balls', { max: LEVELS.length, per: 3, legacy: () => parseInt(app.store.get('balls.level') || '1', 10) - 1 });
    this.badge = new LevelBadge(app, this.ladder);
    this.level = this.ladder.play;
    this.saidPut = false;
    this.L = null;
  }
  enter() {
    const a = this.app;
    a.bgm('balls');
    a.preload(['put_same', 'all_done', 'great', 'yay', 'wow', 'more'].concat(COLORS.map((c) => 'c_' + c)));
    this.startLevel(true);
  }
  exit() { this.ptr = null; this.finger.on = false; }

  // ---------------------------------------------------------------- layout
  resize(W, H) {
    const old = this.L;
    this.layout(W, H);
    if (!old) return;
    const L = this.L;
    const mx = (x) => L.rx0 + ((x - old.rx0) / (old.rx1 - old.rx0)) * (L.rx1 - L.rx0);
    const my = (y) => L.top + ((y - old.top) / (old.floor - old.top)) * (L.floor - L.top);
    for (const b of this.balls) {
      b.r = L.r;
      if (b.state === 'free' || b.state === 'held') { b.x = mx(b.x); b.y = Math.min(my(b.y), L.floor - b.r); b.tx = mx(b.tx || b.x); b.ty = my(b.ty || b.y); b.ghost = -1;
        b.x = clamp(b.x, L.rx0 + b.r, L.rx1 - b.r); if (!b.entering) b.y = clamp(b.y, L.top + b.r, L.floor - b.r); }
      else if (b.state === 'sorted' || b.state === 'reject') { const s = this.slotPos(this.baskets[b.basket], b.slot); b.x = s.x; b.y = s.y; b.vy = 0; b.settled = true; }
      b.dx = R(b.x); b.dy = R(b.y);
    }
    if (this.ptr) { this.ptr.x = mx(this.ptr.x); this.ptr.y = my(this.ptr.y); this.ptr.hist.length = 0; }
  }
  layout(W, H) {
    const a = this.app;
    W = W || a.W; H = H || a.H;
    const land = W > H * 1.1;
    // landscape (iPad on a stand): keep the room compact and centred so baskets are reachable and balls big
    const RW = land ? Math.min(W, R(H * 1.25)) : Math.min(W, Math.max(a.CW || W, R(H * 1.5)));
    const rx0 = Math.floor((W - RW) / 2), rx1 = rx0 + RW;
    const top = a.safeTop || 34;
    const fh = R(H * 0.16); // drawBg('balls') paints a floor band of this height; balls roll on the rug
    const floor = H - fh + Math.max(12, R(fh * 0.42));
    const lv = LEVELS[Math.min(this.level, LEVELS.length) - 1];
    const crowd = lv[0] * lv[1] >= 16 ? 0.88 : 1; // smaller balls when the room gets full
    const r = land ? clamp(R(Math.min(RW * 0.06, H * 0.05) * crowd), 10, 22) : clamp(R(Math.min(RW * 0.058, H * 0.036) * crowd), 10, 17);
    const wt = 3, bw = 4 * r + 4 + 2 * wt, bh = R(3.3 * r);
    const N = Math.min(84, bw - 2); // sprite never wider than its basket
    const lowBottom = floor - R(2.7 * r) - 8;
    const lowRim = lowBottom - bh;
    const headUp = R(N * 0.62);
    let highBottom = Math.min(lowRim - headUp - R(2.5 * r) - 8, R(floor - (floor - top) * 0.52));
    highBottom = Math.max(highBottom, top + headUp + bh + 6);
    this.L = { W, H, RW, rx0, rx1, top, floor, r, wt, bw, bh, N, lowBottom, highBottom, baskets: [] };
    this.room = { x0: rx0, x1: rx1, top, floor };
    this.placeBaskets();
  }
  placeBaskets() {
    const L = this.L;
    if (!L) return;
    const slots = [[-1, 'low'], [1, 'low'], [-1, 'high'], [1, 'high']];
    if (this.baskets.length === 3 && this.level % 2 === 0) slots[2] = [1, 'high'];
    this.segs = [];
    this.baskets.forEach((b, i) => {
      const [side, lv] = slots[i];
      b.side = side; b.bw = L.bw; b.bh = L.bh;
      b.x0 = side < 0 ? L.rx0 : L.rx1 - L.bw; b.x1 = b.x0 + L.bw;
      b.ix0 = b.x0 + L.wt; b.ix1 = b.x1 - L.wt; b.icx = (b.ix0 + b.ix1) / 2;
      b.bottom = lv === 'low' ? L.lowBottom : L.highBottom; b.rimY = b.bottom - L.bh;
      b.art = buildBasket(b.col, L.bw, L.bh, L.wt, L.r);
      const cr = L.wt / 2, y0 = b.rimY + 1;
      const xo = b.x0 + cr, xi = b.x1 - cr;
      // walls (inner rim nudges balls outward to the room), bottom, outer wall
      this.segs.push({ ax: xo, ay: y0, bx: xo, by: b.bottom + 3, cr, bi: i, nudge: 0 });
      this.segs.push({ ax: xi, ay: y0, bx: xi, by: b.bottom + 3, cr, bi: i, nudge: -side });
      this.segs.push({ ax: b.x0, ay: b.bottom + 4, bx: b.x1, by: b.bottom + 4, cr: 4, bi: i, nudge: 0 });
      if (side > 0) { const s1 = this.segs[this.segs.length - 3], s2 = this.segs[this.segs.length - 2]; s1.nudge = -side; s2.nudge = 0; }
      prepare(b.pid, [L.N]);
    });
    L.baskets = this.baskets;
    this.roomImg = buildRoom(L.W, L.H, L);
  }
  slotPos(b, i) {
    const r = this.L.r, row = (i / 2) | 0, col = i % 2;
    const inRow = Math.min(2, Math.max(1, b.total - row * 2));
    return { x: b.icx + (inRow === 2 ? (col ? 1 : -1) * (r + 1) : 0), y: b.bottom - r - 1 - row * (2 * r - 3) };
  }

  // ---------------------------------------------------------------- levels
  startLevel(first) {
    const lv = LEVELS[Math.min(this.level, LEVELS.length) - 1];
    const [nc, per] = lv;
    let cols;
    for (let tries = 0; tries < 8; tries++) {
      cols = shuffle(COLORS.slice()).slice(0, nc);
      if (this.level === 1 && first && !cols.includes('yellow')) cols[0] = 'yellow';
      if (cols.slice().sort().join() !== this.prevCols) break;
    }
    this.prevCols = cols.slice().sort().join();
    this.baskets = cols.map((col) => ({ col, pid: POKE[col][(Math.random() * POKE[col].length) | 0], count: 0, total: per, anim: 'enter', animT: 0, hint: 0, hintT: 0, press: 0 }));
    this.balls = [];
    this.layout();
    const L = this.L;
    const list = shuffle(cols.flatMap((c) => Array(per).fill(c)));
    this.queue = list.map((col, i) => ({ col, at: 16 + i * 8 }));
    this.phase = 'rain'; this.phaseT = 0;
    this.rejects = 0; this.playT = 0;
  }
  spawn(col) {
    const L = this.L, r = L.r;
    const lo = L.rx0 + L.bw + r + 2, hi = L.rx1 - L.bw - r - 2;
    const x = hi > lo ? lo + Math.random() * (hi - lo) : (L.rx0 + L.rx1) / 2;
    const b = { id: this.nextId++, col, x, y: -r - 4, vx: (Math.random() - 0.5) * 1.5, vy: 1 + Math.random() * 1.5, r, state: 'free', entering: true,
      ghost: -1, basket: -1, slot: -1, sq: 0, sqv: 0, onGround: false, idleT: 0, joyT: 0, blinkT: 120 + Math.random() * 200, cool: 0, dx: R(x), dy: R(-r - 4), hopT: 0 };
    this.balls.push(b);
    return b;
  }

  // ---------------------------------------------------------------- input
  grabbable(b) { return b.state === 'free'; }
  findBall(x, y) {
    let best = null, bd = 1e9;
    for (const b of this.balls) {
      if (!this.grabbable(b)) continue;
      const d = Math.hypot(b.x - x, b.y - y) - b.r;
      if (d < HIT && d < bd) { bd = d; best = b; }
    }
    return best;
  }
  findPoke(x, y) {
    return this.baskets.findIndex((b) => {
      const N = this.L.N;
      return x >= b.x0 - 2 && x <= b.x1 + 2 && y >= b.rimY - R(N * 0.62) && y <= b.bottom + 6;
    });
  }
  onDown(e) {
    if (this.ptr) this.release(true);
    const p = { id: e.id, x: e.x, y: e.y, sx: e.x, sy: e.y, t0: this.t, hist: [{ x: e.x, y: e.y, t: this.t }], moved: 0, ball: null, mode: 'sweep', poke: -1 };
    this.ptr = p;
    const b = this.findBall(e.x, e.y);
    if (b) {
      p.ball = b; p.mode = 'hold';
      b.state = 'held'; b.ghost = -1; b.entering = false; b.idleT = 0;
      b.ox = b.x - e.x; b.oy = b.y - e.y; b.tx = b.x; b.ty = b.y;
      b.sq = -0.12; b.joyT = 20;
      this.app.sfx('pick');
      this.fx.sparkle(b.x, b.y, 2, b.r);
      return;
    }
    const k = this.findPoke(e.x, e.y);
    if (k >= 0) { p.mode = 'poke'; p.poke = k; return; }
    this.finger.on = true; this.finger.x = e.x; this.finger.y = e.y; this.finger.vx = 0; this.finger.vy = 0;
  }
  release(cancel) {
    const p = this.ptr;
    if (!p) return;
    this.ptr = null;
    this.finger.on = false;
    const dur = this.t - p.t0;
    const isTap = !cancel && dur < 16 && p.moved < 8;
    if (p.mode === 'hold' && p.ball && p.ball.state === 'held') {
      const b = p.ball;
      b.state = 'free';
      if (isTap) {
        b.vx = (Math.random() - 0.5) * 2.4; b.vy = -6.8 - Math.random() * 1.6;
        b.sq = 0.3; b.joyT = 50;
        this.app.sfx('bubble');
        this.fx.sparkle(b.x, b.y - b.r, 4, b.r); this.fx.burst(b.x, b.y + b.r, 6, [PAL.white, BALLCOLS[b.col].light], 1.4);
      } else {
        // fling velocity from finger motion over the last ~4 frames
        const h = p.hist, cur = h[h.length - 1];
        let s = h[0];
        for (let i = h.length - 1; i >= 0; i--) { s = h[i]; if (cur.t - h[i].t >= 4) break; }
        const dtf = cur.t - s.t;
        let vx = b.vx, vy = b.vy;
        if (dtf > 0.5) { vx = (cur.x - s.x) / dtf; vy = (cur.y - s.y) / dtf; }
        if (this.t - cur.t > 6) { vx *= 0.2; vy *= 0.2; } // finger rested before lifting
        const sp = Math.hypot(vx, vy), cap = 17;
        if (sp > cap) { vx *= cap / sp; vy *= cap / sp; }
        b.vx = vx; b.vy = vy;
        if (sp > 9) { this.app.sfx('whoosh'); b.joyT = 30; }
        else this.app.sfx('drop');
      }
    } else if (p.mode === 'poke' && isTap) {
      this.pokeTap(p.poke);
    } else if (p.mode === 'sweep' && isTap) {
      // poke the air: a soft ring that nudges nearby balls
      this.fx.ring(p.x, p.y, 26, PAL.white, 18);
      this.app.sfx('tap');
      for (const b of this.balls) {
        if (b.state !== 'free') continue;
        const dx = b.x - p.x, dy = b.y - p.y, d = Math.hypot(dx, dy);
        if (d < 70 && d > 0.01) { const k = 3.5 * (1 - d / 70); b.vx += (dx / d) * k; b.vy += (dy / d) * k - 1.5 * (1 - d / 70); b.idleT = 0; }
      }
    }
  }
  pokeTap(i) {
    const b = this.baskets[i];
    if (!b) return;
    b.anim = 'hop'; b.animT = 0;
    this.app.sfx('pop');
    this.app.say('p:' + b.pid);
    this.fx.sparkle(b.icx, b.rimY - this.L.N * 0.4, 4, 14);
  }

  // ---------------------------------------------------------------- update
  update(dt, events) {
    if (!(dt >= 0)) dt = 1;
    dt = Math.min(3, dt);
    if (!this.L) this.layout();
    this.t += dt; this.phaseT += dt; this.sndT += dt;
    if (this.phase === 'play' || this.phase === 'rain') this.playT += dt;
    const a = this.app, L = this.L;
    events = this.badge.input(events);
    this.badge.update(dt);
    // --- input (newest finger only)
    for (const e of events) {
      if (e.t === 'down') this.onDown(e);
      else if (!this.ptr || e.id !== this.ptr.id) continue;
      else if (e.t === 'move') { const p = this.ptr; p.moved += Math.hypot(e.x - p.x, e.y - p.y); p.x = e.x; p.y = e.y; }
      else if (e.t === 'up') { this.ptr.x = e.x; this.ptr.y = e.y; this.release(false); }
      else if (e.t === 'cancel') this.release(true);
    }
    const p = this.ptr;
    if (p) {
      p.hist.push({ x: p.x, y: p.y, t: this.t }); if (p.hist.length > 10) p.hist.shift();
      if (p.ball && p.ball.state === 'held') {
        const b = p.ball, k = Math.min(1, (this.t - p.t0) / 10);
        b.tx = p.x + b.ox * (1 - k); b.ty = p.y + (b.oy * (1 - k) - b.r * 0.35 * k);
      }
      if (this.finger.on && dt > 0) {
        const f = this.finger;
        f.vx = (p.x - f.x) / dt; f.vy = (p.y - f.y) / dt;
        const sp = Math.hypot(f.vx, f.vy); if (sp > 24) { f.vx *= 24 / sp; f.vy *= 24 / sp; }
        f.x = p.x - f.vx * dt; f.y = p.y - f.vy * dt; // physics advances it to p over the frame
        if (sp > 6 && Math.random() < 0.3 * dt) this.fx.sparkle(p.x, p.y, 1, 6);
      }
    }
    // --- rain
    if (this.queue.length) {
      while (this.queue.length && this.queue[0].at <= this.phaseT) this.spawn(this.queue.shift().col);
    }
    for (const b of this.balls) if (b.entering && b.y - b.r > L.top + 1) b.entering = false;
    // --- physics
    const world = { balls: this.balls, room: this.room, segs: this.segs, finger: this.finger, impacts: [] };
    physicsStep(world, dt);
    if (this.finger.on && p) { this.finger.x = p.x; this.finger.y = p.y; }
    this.impacts(world.impacts);
    // --- baskets
    this.capture();
    this.basketBalls(dt);
    // --- per ball life
    for (const b of this.balls) this.life(b, dt);
    this.hints(dt);
    // --- level flow
    this.flow(dt);
    for (const b of this.baskets) { b.animT += dt; b.press = Math.max(0, b.press - 0.1 * dt); if (b.anim !== 'idle' && b.anim !== 'wave' && b.animT > (b.anim === 'enter' ? 26 : b.anim === 'cheer' ? 150 : 34)) { b.anim = 'idle'; b.animT = 0; } }
    this.fx.update(dt);
  }
  impacts(list) {
    let best = null;
    for (const im of list) {
      const b = im.b;
      const amt = Math.min(0.24, im.v * 0.035);
      if (Math.abs(im.ny) > 0.65) b.sq = Math.max(b.sq, amt); else b.sq = Math.min(b.sq, -amt);
      if (im.v > 2.2 && b.cool <= 0 && (!best || im.v > best.v)) best = im;
    }
    if (best && this.sndT >= 3) {
      this.sndT = 0; best.b.cool = 7;
      this.app.sfx('bounce', { v: Math.min(1, (best.v - 1.5) / 10), size: best.b.r / 14 });
      if (best.v > 7) this.fx.burst(best.b.x - best.nx * best.b.r, best.b.y - best.ny * best.b.r, 4, [PAL.white, BALLCOLS[best.b.col].light], 1.2);
    }
  }
  capture() {
    for (const b of this.balls) {
      if (b.state !== 'free' || b.entering) continue;
      for (let i = 0; i < this.baskets.length; i++) {
        const k = this.baskets[i];
        if (b.ghost === i) continue;
        if (b.x < k.ix0 + b.r * 0.35 || b.x > k.ix1 - b.r * 0.35) continue;
        if (b.y < k.rimY - b.r * 1.4 || b.y > k.bottom || b.vy < -1.5) continue;
        b.basket = i; b.idleT = 0; b.settled = false;
        b.vx = 0; b.vy = Math.max(0, b.vy);
        k.press = 1;
        if (b.col === k.col) {
          b.state = 'sorted'; b.slot = k.count++;
          b.joyT = 90;
          this.app.sfx('plop');
          k.anim = 'cheer'; k.animT = 0;
          this.fx.burst(k.icx, k.rimY, 14, [BALLCOLS[k.col].base, BALLCOLS[k.col].light, PAL.white], 2);
          this.fx.stars(k.icx, k.rimY - 6, 5, 1.8);
          const firstOfColour = k.count === 1;
          if (this.t - this.lastSay > 140 && (firstOfColour || Math.random() < 0.3) && this.sortedCount() < this.balls.length) { this.lastSay = this.t; this.app.say('c_' + k.col); }
        } else {
          b.state = 'reject'; b.slot = k.count; b.rejT = 0; this.rejects++;
          this.app.sfx('nomatch');
          k.anim = 'shake'; k.animT = 0;
        }
        break;
      }
    }
  }
  basketBalls(dt) {
    for (const b of this.balls) {
      if (b.state !== 'sorted' && b.state !== 'reject') continue;
      const k = this.baskets[b.basket];
      const s = this.slotPos(k, b.state === 'sorted' ? b.slot : Math.min(k.count, k.total - 1));
      b.x += (s.x - b.x) * Math.min(1, 0.3 * dt);
      if (!b.settled) {
        b.vy += G * dt; b.y += b.vy * dt;
        if (b.y >= s.y) {
          b.y = s.y;
          if (b.vy > 1.6) { b.sq = Math.min(0.32, b.vy * 0.05); b.vy = -b.vy * 0.32; }
          else { b.vy = 0; b.settled = true; }
        }
      } else b.y = s.y;
      if (b.state === 'reject') {
        b.rejT += dt;
        if (b.rejT > 26) {
          // gently pop back out toward the middle of the room
          b.state = 'free'; b.ghost = b.basket; b.basket = -1; b.settled = false;
          b.vx = -k.side * (2.2 + Math.random() * 1.2); b.vy = -6.6 - Math.random();
          b.sq = -0.25; b.joyT = 0;
          this.app.sfx('bubble');
          this.fx.sparkle(b.x, b.y, 3, b.r);
        }
      }
    }
    // ghosts become solid again once clear of their basket
    for (const b of this.balls) {
      if (b.state !== 'free' || b.ghost < 0) continue;
      const k = this.baskets[b.ghost];
      if (!k) { b.ghost = -1; continue; }
      const out = b.x + b.r < k.x0 - 1 || b.x - b.r > k.x1 + 1 || b.y + b.r < k.rimY - 2 || b.y - b.r > k.bottom + 8;
      if (out && !this.balls.some((o) => o.basket === b.ghost && (o.state === 'sorted') && Math.hypot(o.x - b.x, o.y - b.y) < o.r + b.r)) b.ghost = -1;
    }
  }
  life(b, dt) {
    b.cool -= dt; b.joyT -= dt; b.blinkT -= dt;
    if (b.blinkT < -7) b.blinkT = 140 + Math.random() * 260;
    // squash spring (+ a little stretch when flying fast vertically)
    const tgt = b.state === 'free' && !b.onGround ? -Math.min(0.1, Math.abs(b.vy) * 0.007) : 0;
    b.sqv += -0.32 * (b.sq - tgt) * dt; b.sqv *= Math.pow(0.7, dt); b.sq += b.sqv * dt;
    b.sq = clamp(b.sq, -0.34, 0.34);
    // idle on the floor -> hint; occasional "pick me" hop
    if (b.state === 'free' && b.onGround && Math.abs(b.vx) < 0.25 && Math.abs(b.vy) < 0.6 && !b.entering) {
      b.idleT += dt;
      if (b.idleT > IDLE_HINT && ((b.idleT - IDLE_HINT) % 150) < dt) { b.vy = -3.2; b.sq = 0.2; this.fx.sparkle(b.x, b.y - b.r - 3, 2, 6); }
    } else if (b.state !== 'free' || Math.hypot(b.vx, b.vy) > 1.5) b.idleT = Math.min(b.idleT, 60);
    // display position with hysteresis (no 1px shimmer in piles)
    if (Math.abs(b.x - b.dx) > 0.6) b.dx = R(b.x);
    if (Math.abs(b.y - b.dy) > 0.6) b.dy = R(b.y);
  }
  hints(dt) {
    const want = new Set();
    let idlest = null;
    for (const b of this.balls) if (b.state === 'free' && b.idleT > IDLE_HINT && (!idlest || b.idleT > idlest.idleT)) idlest = b;
    if (idlest) want.add(idlest.col); // one helper at a time
    const held = this.ptr && this.ptr.ball && this.ptr.ball.state === 'held' ? this.ptr.ball.col : null;
    for (const k of this.baskets) {
      const on = want.has(k.col);
      k.hint = Math.max(0, Math.min(1, k.hint + (on ? 0.05 : -0.08) * dt));
      k.excited = held === k.col && k.count < k.total;
      if (on) { k.hintT += dt; if (k.anim === 'idle') { k.anim = 'wave'; k.animT = 0; } if ((k.hintT % 24) < dt) this.fx.sparkle(k.icx + (Math.random() - 0.5) * k.bw, k.rimY - this.L.N * 0.5, 1, 6); }
      else if (k.anim === 'wave') { k.anim = 'idle'; k.animT = 0; }
    }
    // gentle voice reminder on the first level when nothing happened for a while
    if (this.phase === 'play' && this.level === 1 && this.sortedCount() === 0 && this.phaseT > 600 && !this.saidPut2) { this.saidPut2 = true; this.app.say('put_same'); }
  }
  sortedCount() { let n = 0; for (const b of this.balls) if (b.state === 'sorted') n++; return n; }
  flow(dt) {
    const total = this.balls.length;
    if (this.phase === 'rain') {
      if (!this.queue.length && this.phaseT > 60 + total * 8) {
        this.phase = 'play'; this.phaseT = 0;
        if (this.level === 1 && !this.saidPut) { this.saidPut = true; this.app.say('put_same'); }
      }
    }
    if ((this.phase === 'play' || this.phase === 'rain') && !this.queue.length && total > 0 && this.sortedCount() === total && this.balls.every((b) => b.settled)) {
      this.phase = 'cheer'; this.phaseT = 0;
      // quick & clean -> 2 stars; lots of wrong baskets or very slow -> no star (never a penalty she can see)
      const q = quality(this.rejects <= 1 && this.playT < total * 110, this.rejects >= Math.max(4, total * 0.5) || this.playT > total * 420);
      this.badge.result(this.ladder.finish(q), 120);
      this.app.sfx('done');
      this.app.say(['all_done', 'great', 'yay', 'wow'][(this.level - 1) % 4]);
      this.lastSay = this.t;
      this.fx.confetti(this.L.W, 90);
      for (const k of this.baskets) { k.anim = 'cheer'; k.animT = 0; this.fx.stars(k.icx, k.rimY - 10, 8); }
    }
    if (this.phase === 'cheer' && this.phaseT > 170) {
      this.phase = 'clear'; this.phaseT = 0;
      this.popOrder = shuffle(this.balls.filter((b) => b.state === 'sorted'));
    }
    if (this.phase === 'clear') {
      const i = Math.floor(this.phaseT / 5);
      const due = Math.min(this.popOrder.length, i + 1);
      for (let j = 0; j < due; j++) {
        const b = this.popOrder[j];
        if (b.state === 'gone') continue;
        b.state = 'gone';
        this.fx.burst(b.x, b.y, 10, [BALLCOLS[b.col].base, BALLCOLS[b.col].light, PAL.white], 2.2);
        if (j % 2 === 0) this.app.sfx('bubble');
      }
      if (this.phaseT > this.popOrder.length * 5 + 40) {
        this.level = this.ladder.play;
        this.startLevel(false);
        this.app.sfx('whoosh');
      }
    }
  }

  // ---------------------------------------------------------------- draw
  draw(ctx) {
    const a = this.app, L = this.L;
    if (!L) return;
    drawBg(ctx, L.W, L.H, this.t, 'balls');
    ctx.drawImage(this.roomImg, 0, 0);
    // floor shadows of free balls
    ctx.fillStyle = 'rgba(74,44,42,0.18)';
    for (const b of this.balls) {
      if (b.state !== 'free' && b.state !== 'held') continue;
      const hgt = L.floor - (b.y + b.r);
      if (hgt > 140) continue;
      const w = Math.max(2, R(b.r * 1.6 * (1 - hgt / 180)));
      ctx.fillRect(R(b.x - w / 2), L.floor, w, 2);
      ctx.fillRect(R(b.x - w / 2) + 2, L.floor + 2, Math.max(1, w - 4), 1);
    }
    // baskets: Pokémon (peeking from behind), back, balls inside, front
    for (const k of this.baskets) {
      const o = this.pokeOffset(k);
      const sp = pixelSprite(k.pid, L.N);
      const bump = k.press > 0.5 ? 1 : 0;
      if (sp) {
        const x = clamp(R(k.icx - sp.w / 2 + o.x), L.rx0 + 1, L.rx1 - sp.w - 1), y = R(k.rimY - sp.h * 0.62 + o.y);
        if (k.hint > 0.05 || k.excited) { ctx.globalAlpha = k.excited ? 0.9 : k.hint * (0.6 + 0.4 * Math.sin(this.t * 0.2)); ctx.drawImage(sp.rim, x - 1, y - 1); ctx.globalAlpha = 1; }
        ctx.drawImage(sp.img, x, y);
      }
      ctx.drawImage(k.art.back, k.x0, k.rimY - 3 + bump);
    }
    for (const b of this.balls) if (b.state === 'sorted' || b.state === 'reject') this.drawBall(ctx, b);
    for (const k of this.baskets) ctx.drawImage(k.art.front, k.x0, k.rimY - 3 + (k.press > 0.5 ? 1 : 0));
    let held = null;
    for (const b of this.balls) { if (b.state === 'free') this.drawBall(ctx, b); else if (b.state === 'held') held = b; }
    if (held) this.drawBall(ctx, held);
    this.fx.draw(ctx);
    this.drawProgress(ctx);
    this.badge.draw(ctx);
  }
  pokeOffset(k) {
    const t = k.animT;
    switch (k.anim) {
      case 'enter': { const e = Math.min(1, t / 26); return { x: 0, y: R((1 - e * e * (3 - 2 * e)) * this.L.N * 0.7) }; }
      case 'cheer': { const d = Math.max(0, 1 - t / 150); return { x: 0, y: -R(Math.abs(Math.sin(t * 0.22)) * 9 * d) }; }
      case 'hop': return { x: 0, y: -R(Math.sin(Math.min(1, t / 22) * Math.PI) * 12) };
      case 'shake': return { x: R(Math.sin(t * 0.8) * 3 * Math.max(0, 1 - t / 34)), y: 0 };
      case 'wave': return { x: R(Math.sin(t * 0.16) * 2), y: -R(Math.abs(Math.sin(t * 0.16)) * 4) };
      default: return k.excited ? { x: 0, y: -R(Math.abs(Math.sin(this.t * 0.2)) * 3) } : { x: 0, y: ((this.t / 40) | 0) % 4 === 0 ? 1 : 0 };
    }
  }
  drawBall(ctx, b) {
    const held = b.state === 'held';
    const r = b.r + (held ? 1 : 0);
    const k = clamp(R(b.sq * r), -3, 3);
    const rx = r + k, ry = r - k;
    const img = ballBody(b.col, rx, ry);
    const cx = b.dx, cy = b.dy + (b.onGround && k > 0 && b.state === 'free' ? k : 0) - (held ? 1 : 0);
    ctx.drawImage(img, cx - img.width / 2, cy - img.height / 2);
    let face = 'happy';
    if (b.state === 'reject') face = 'oops';
    else if (held || b.joyT > 0) face = 'joy';
    else if (b.state === 'free' && Math.hypot(b.vx, b.vy) > 7) face = 'wow';
    else if (b.blinkT < 0) face = 'blink';
    else if (b.idleT > 1200) face = 'sleep';
    const lx = b.state === 'free' ? clamp(R(b.vx * 0.3), -1, 1) : 0, ly = b.state === 'free' ? clamp(R(b.vy * 0.2), -1, 1) : 0;
    drawFace(ctx, cx, cy, r, k, face, lx, ly, b.col);
  }
  drawProgress(ctx) {
    const a = this.app, n = this.balls.length + this.queue.length;
    if (!n) return;
    const gap = 9, w = n * gap;
    let x = R(a.W / 2 - w / 2 + gap / 2), y = 39;
    const all = this.balls.slice().sort((p, q) => (q.state === 'sorted') - (p.state === 'sorted'));
    for (let i = 0; i < n; i++) {
      const b = all[i];
      const done = b && (b.state === 'sorted' || b.state === 'gone');
      ctx.fillStyle = PAL.ink; ctx.fillRect(x - 3, y - 2, 7, 5); ctx.fillRect(x - 2, y - 3, 5, 7);
      ctx.fillStyle = done ? BALLCOLS[b.col].base : PAL.paper2; ctx.fillRect(x - 2, y - 2, 5, 5);
      if (done) { ctx.fillStyle = PAL.white; ctx.fillRect(x - 1, y - 1, 1, 1); }
      x += gap;
    }
  }
}
