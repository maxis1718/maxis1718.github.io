// 找找看 — seek-and-find. A cosy scene (meadow / beach / playroom) with Pokémon standing around, some peeking out from
// behind bushes, sandcastles or toy boxes. The "wanted" card shows whom to find (colour picture; a silhouette on the
// hardest level). Tap the right one -> it hops out with sparkles and flies into a slot on the card. Wrong one just
// wiggles (soft sound, no penalty). Idle 8 s (or a few misses) -> the target gently peeks and shakes. 3 finds = round:
// the friends dance, confetti, next scene. Ramp (each level 5 rounds, restart easiest every visit):
// 3 distinct colours -> 5 -> 7 with some hidden -> 9 with look-alikes + silhouette card. Sound effects only.
import { drawPanel, drawStar, roundRect, PAL } from '../ui/kit.js';
import { FX } from '../ui/fx.js';
import { prepare, pixelSprite } from '../core/poke.js';
import { Picker } from './seek/pick.js';
import { backdrop, prop, THEMES, COVER, DECOR, rnd } from './seek/scenery.js';

const R = Math.round;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const STAGES = [
  { n: 3, hide: 0, alike: false, sil: false },
  { n: 5, hide: 0, alike: false, sil: false },
  { n: 7, hide: 3, alike: false, sil: false },
  { n: 9, hide: 4, alike: true, sil: true },
];
const PER = 5;
const HINT_AFTER = 480, HINT_EVERY = 110, AUTO_NEXT = 330, TAP_NEXT = 80;
const backOut = (p) => { const q = p - 1, k = 1.7; return 1 + (k + 1) * q * q * q + k * q * q; };
const easeIO = (k) => (k < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2);
const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };

export class SeekGame {
  constructor(app) {
    this.app = app; this.fx = new FX(); this.picker = new Picker();
    this.t = 0; this.wins = 0; this.themeI = (Math.random() * THEMES.length) | 0; this.seed = (Math.random() * 1e4) | 0;
    this.r = null; this.L = null; this.last = new Map();
  }
  enter() { this.app.bgm('park'); this.newRound(); }
  exit() { this.fx.clear(); this.r = null; }
  get stage() { return STAGES[Math.min(STAGES.length - 1, Math.floor(this.wins / PER))]; }

  // ------------------------------------------------------------------ round setup
  newRound(tries = 0) {
    const st = this.stage;
    const { cast, targets } = this.picker.scene(st.n, st.alike);
    const theme = THEMES[this.themeI++ % THEMES.length];
    const seed = ++this.seed;
    const mons = cast.map((id, k) => ({ id, k, x: 0, feet: 0, appear: 0, delay: 0, wob: 0, hop: 0, hint: 0, ph: Math.random() * 6.28, cover: null, fly: null, gone: false }));
    // hide some behind props (never the very first target on its first appearance in the ramp)
    const hideable = shuffle(mons.filter((m) => m.id !== targets[0]));
    for (let i = 0; i < Math.min(st.hide, hideable.length); i++) {
      const m = hideable[i];
      m.cover = { kind: COVER[theme][(Math.random() * COVER[theme].length) | 0], side: Math.random() < 0.5 ? -1 : 1, seed: (Math.random() * 99) | 0 };
    }
    this.r = {
      st, theme, seed, mons, targets, ti: -1, found: [], cardId: null, cardFlip: 1, cardWob: 0, cardPop: 0, reveal: 0,
      props: [], slots: shuffle([...Array(40).keys()]), phase: 'load', pt: 0, idle: 0, wrong: 0, hintT: 0,
      cel: null, tries, levelUp: this.wins > 0 && this.wins % PER === 0 && this.wins / PER < STAGES.length,
    };
    const nDecor = Math.min(st.n <= 3 ? 2 : 3, 1 + Math.floor(st.n / 3));
    for (let i = 0; i < nDecor; i++) this.r.props.push({ kind: DECOR[theme][(i + seed) % DECOR[theme].length], k: mons.length + i, seed: i * 7 + seed });
    this.layout();
    this.load();
  }

  load() {
    const r = this.r;
    const sizes = this.sizes();
    Promise.all(r.mons.map((m) => prepare(m.id, sizes).then((ok) => { if (ok) this.keep(m.id, sizes[0]); return ok; }).catch(() => false))).then((oks) => {
      if (this.r !== r) return;
      const bad = r.mons.filter((m, i) => !oks[i]);
      for (const m of bad) this.picker.markBad(m.id);
      if (bad.length) {
        r.mons = r.mons.filter((m) => !bad.includes(m));
        r.targets = r.targets.filter((id) => r.mons.some((m) => m.id === id));
        for (const m of shuffle(r.mons.slice())) if (r.targets.length < Math.min(3, r.mons.length) && !r.targets.includes(m.id)) r.targets.push(m.id);
      }
      if (r.mons.length < 2 && r.tries < 3) { setTimeout(() => { if (this.r === r) this.newRound(r.tries + 1); }, 600); return; }
      r.phase = 'intro'; r.pt = 0;
      r.mons.forEach((m, i) => { m.delay = 6 + i * 6; });
      this.app.sfx(r.levelUp ? 'levelup' : 'whoosh');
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
    // wanted card
    let cw, cx, cy;
    if (land) { cw = clamp(R(W * 0.21), 96, 150); cx = 8; }
    else { cw = clamp(R(W * 0.44), 100, 150); cx = R((W - cw) / 2); }
    const win = cw - 14, winH = R(win * (land ? 0.92 : 0.72));
    const rs = clamp(R(cw / 11), 8, 12);
    const ch = 7 + winH + 5 + rs * 2 + 9;
    if (land) cy = clamp(R((H - ch) / 2 - 10), a.safeTop + 6, H - ch - 6); else cy = 6;
    L.card = { x: cx, y: cy, w: cw, h: ch, win: { x: cx + 7, y: cy + 7, w: win, h: winH }, rs };
    L.cardN = (Math.min(win, winH) - 6) & ~1;
    L.slotN = (rs * 2 + 4) & ~1;
    L.slots = [0, 1, 2].map((i) => ({ x: R(cx + cw / 2 + (i - 1) * (rs * 2 + 8)), y: cy + 7 + winH + 5 + rs }));
    // play area
    const P = land ? { x: cx + cw + 10, y: a.safeTop + 2, w: W - (cx + cw + 10) - 6, h: H - a.safeTop - 8 }
      : { x: 4, y: cy + ch + 4, w: W - 8, h: H - (cy + ch + 4) - 6 };
    L.P = P;
    const n = r ? r.mons.length + r.props.length : 5;
    let best = null;
    for (let cols = 1; cols <= 6; cols++) for (let rows = 1; rows <= 6; rows++) {
      if (cols * rows < n || cols * rows > n + Math.max(3, cols)) continue;
      const cwid = P.w / cols, chei = P.h / rows;
      const N = Math.min(cwid * 0.8, chei * 0.84);
      const score = N - Math.abs(cols * rows - n) * 0.5;
      if (!best || score > best.score) best = { cols, rows, N, score };
    }
    const Nmax = land ? clamp(R(H * 0.3), 70, 130) : clamp(R(W * 0.36), 64, 120);
    L.N = clamp(R(Math.min(best.N, Nmax)), 30, 200) & ~1;
    L.cols = best.cols; L.rows = best.rows; L.cw = P.w / best.cols; L.chh = P.h / best.rows;
    L.hz = clamp(R(P.y + L.chh * 0.5), R(H * 0.18), R(H * 0.6));
    if (land) L.hz = clamp(R(P.y + L.chh * 0.45), R(H * 0.2), R(H * 0.45));
    L.celN = clamp(R(Math.min(P.w / 3.4, P.h * 0.42, 140)), 40, 160) & ~1;
    this.L = L;
    if (!r) return;
    const cells = L.cols * L.rows;
    const order = r.slots.filter((s) => s < cells);
    const place = (o, idx) => {
      const cell = order[idx % order.length];
      const c = cell % L.cols, row = Math.floor(cell / L.cols);
      const jr = rnd(r.seed * 13 + idx * 7 + 3);
      const slackX = Math.max(0, L.cw - L.N), slackY = Math.max(0, L.chh - L.N);
      o.x = R(P.x + (c + 0.5) * L.cw + (jr() - 0.5) * slackX * 0.34 + (L.cols > 1 ? (row % 2 ? 1 : -1) * slackX * 0.28 : 0));
      o.feet = R(P.y + (row + 1) * L.chh - slackY * 0.25 - 3 - jr() * slackY * 0.35);
    };
    r.mons.forEach((m, i) => place(m, i));
    r.props.forEach((p, i) => place(p, r.mons.length + i));
    if (r.cel) this.celLayout();
    if (r.phase !== 'load') { const sz = this.sizes(); for (const m of r.mons) prepare(m.id, sz).then(() => this.keep(m.id, sz[0])).catch(() => {}); }
  }
  resize() { if (this.r) this.layout(); }

  // ------------------------------------------------------------------ helpers
  get target() { const r = this.r; return r && r.ti >= 0 ? r.targets[r.ti] : null; }
  targetMon() { const id = this.target; return id == null ? null : this.r.mons.find((m) => m.id === id && !m.gone && !m.fly); }
  lift(m) {
    // hidden ones peek up now and then; hint peeks higher
    if (!m.cover) return m.hint * this.L.N * 0.12;
    const k = Math.max(0, Math.sin(this.t * 0.02 + m.ph * 3));
    return (k * k * k) * this.L.N * 0.12 + m.hint * this.L.N * 0.28;
  }
  rect(m) {
    const s = this.spr(m.id, this.L.N), N = this.L.N;
    const w = s ? s.w : N, h = s ? s.h : N, pad = Math.min(8, R(N * 0.1));
    const top = m.feet - h - this.lift(m) - pad;
    return { x: m.x - w / 2 - pad, y: top, w: w + pad * 2, h: m.feet + pad + 4 - top };
  }
  hit(x, y) {
    let best = null;
    for (const m of this.r.mons) {
      if (m.gone || m.fly || m.appear < 0.5) continue;
      const q = this.rect(m);
      if (x < q.x || x > q.x + q.w || y < q.y || y > q.y + q.h) continue;
      if (!best || m.feet > best.feet + this.L.N * 0.3 || (Math.abs(m.feet - best.feet) <= this.L.N * 0.3 && Math.abs(m.x - x) < Math.abs(best.x - x))) best = m;
    }
    return best;
  }

  // ------------------------------------------------------------------ input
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
      r.cardWob = 1; this.app.sfx('twinkle');
      const tm = this.targetMon();
      if (tm && r.phase === 'play') { tm.hint = 1; tm.wob = 0.7; }
      return;
    }
    const m = this.hit(x, y);
    if (!m) { this.fx.sparkle(x, y, 2, 6); this.app.sfx('tap'); return; }
    if (r.phase === 'play' && m.id === this.target) { this.found(m); return; }
    m.wob = 1;
    if (r.phase === 'play') {
      this.app.sfx('nomatch');
      r.wrong++;
      if (r.wrong >= 3) r.idle = HINT_AFTER - 20; // a few misses -> help comes quickly
    } else this.app.sfx('tap');
  }

  found(m) {
    const r = this.r, L = this.L;
    const s = this.spr(m.id, L.N);
    const h = s ? s.h : L.N;
    m.fly = { t: 0, sx: m.x, sy: m.feet - h / 2 - this.lift(m), x: m.x, y: m.feet - h / 2, sc: 1 };
    r.wrong = 0; r.idle = 0; r.reveal = 1; r.cardPop = 1;
    for (const o of r.mons) o.hint = 0;
    this.app.sfx('match');
    this.fx.burst(m.x, m.fly.sy, 22, [PAL.yellow, PAL.white, PAL.pink, PAL.sky], 2.6);
    this.fx.ring(m.x, m.fly.sy, L.N * 0.6, PAL.white, 22);
    this.fx.stars(m.x, m.fly.sy, 6, 2.2);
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
    for (const e of events) if (e.t === 'down') this.tap(e.x, e.y);
    r.pt += dt;
    r.cardWob = Math.max(0, r.cardWob - dt / 30);
    r.cardPop = Math.max(0, r.cardPop - dt / 18);
    if (r.cardFlip < 1) r.cardFlip = Math.min(1, r.cardFlip + dt / 18);

    if (r.phase === 'intro') {
      let all = true, popped = 0;
      for (const m of r.mons) {
        const was = m.appear;
        if (r.pt >= m.delay) m.appear = Math.min(1, m.appear + dt / 14);
        if (was === 0 && m.appear > 0) { popped++; if (m.k < 5) this.app.sfx('bubble', { seed: 3 + m.k * 5 }); this.fx.sparkle(m.x, m.feet - L.N * 0.4, 2, L.N * 0.3); }
        if (m.appear < 1) all = false;
      }
      if (all) { r.phase = 'play'; this.flipTo(0); }
    }

    for (const m of r.mons) {
      if (m.wob > 0) m.wob = Math.max(0, m.wob - dt / 34);
      if (m.hint > 0) m.hint = Math.max(0, m.hint - dt / 70);
      if (m.hop > 0) { m.hop += dt / 26; if (m.hop >= 1) m.hop = 0; }
      if (m.fly) {
        const f = m.fly; f.t += dt;
        if (f.t < 26) {
          const k = f.t / 26;
          f.x = f.sx; f.y = f.sy - Math.sin(k * Math.PI * 0.5) * L.N * 0.55; f.sc = 1 + 0.25 * Math.sin(k * Math.PI * 0.5);
          if (((f.t / 6) | 0) !== (((f.t - dt) / 6) | 0)) this.fx.sparkle(f.x, f.y, 2, L.N * 0.35);
        } else {
          const sl = L.slots[r.found.length] || L.slots[2];
          const k = easeIO(Math.min(1, (f.t - 26) / 30));
          const x0 = f.sx, y0 = f.sy - L.N * 0.55;
          f.x = x0 + (sl.x - x0) * k; f.y = y0 + (sl.y - y0) * k - Math.sin(k * Math.PI) * L.N * 0.3;
          f.sc = 1.25 + (L.slotN / L.N - 1.25) * k;
          if (((f.t / 4) | 0) !== (((f.t - dt) / 4) | 0)) this.fx.sparkle(f.x, f.y, 1, 4);
          if (f.t >= 56) this.landed(m);
        }
      }
    }
    // occasional happy hop of a random bystander
    if (r.phase === 'play' && Math.random() < 0.004 * dt) {
      const pool = r.mons.filter((m) => !m.gone && !m.fly && !m.cover && m.hop === 0);
      if (pool.length) pool[(Math.random() * pool.length) | 0].hop = 0.001;
    }

    // idle hint
    if (r.phase === 'play') {
      r.idle += dt;
      if (r.idle > HINT_AFTER) {
        r.hintT -= dt;
        if (r.hintT <= 0) {
          r.hintT = HINT_EVERY;
          const tm = this.targetMon();
          if (tm) {
            tm.hint = 1; tm.wob = 0.8; r.cardWob = 0.6;
            const s = this.spr(tm.id, L.N);
            this.fx.sparkle(tm.x, tm.feet - (s ? s.h : L.N) - L.N * 0.1, 3, L.N * 0.35);
            this.app.sfx('twinkle', { note: 0 });
          }
        }
      }
    }

    // celebration
    const c = r.cel;
    if (c) {
      c.t += dt;
      if (c.t > 6 && !c.jingle) { c.jingle = true; this.app.sfx('done'); this.fx.confetti(this.app.W, 80); }
      c.dancers.forEach((d) => {
        const st = d.i * 10;
        if (c.t > 40 + st && d.hop === 0 && ((c.t + d.i * 13) % 48) < dt) d.hop = 0.001;
        if (d.hop > 0) { d.hop += dt / 28; if (d.hop >= 1) d.hop = 0; }
      });
      if (c.t > 60 && ((c.t / 60) | 0) !== (((c.t - dt) / 60) | 0)) { const d = c.dancers[(Math.random() * c.dancers.length) | 0]; this.fx.stars(d.x, d.y - L.celN * 0.6, 4, 1.6); }
      if (c.t > AUTO_NEXT) this.next();
    }
    this.fx.update(dt);
  }

  // ------------------------------------------------------------------ draw
  draw(ctx) {
    const a = this.app, r = this.r, L = this.L;
    if (!r || !L) { ctx.fillStyle = PAL.paper; ctx.fillRect(0, 0, a.W, a.H); return; }
    ctx.drawImage(backdrop(r.theme, a.W, a.H, L.hz, r.seed % 5, L.card), 0, 0);
    // scene: props + Pokémon by depth
    const items = [];
    for (const p of r.props) items.push({ y: p.feet, f: () => this.drawProp(ctx, p) });
    for (const m of r.mons) if (!m.gone && !m.fly) items.push({ y: m.feet, f: () => this.drawMon(ctx, m) });
    items.sort((p, q) => p.y - q.y);
    for (const it of items) it.f();
    if (r.cel) this.drawCelBack(ctx);
    this.drawCard(ctx);
    for (const m of r.mons) if (m.fly) this.drawFly(ctx, m);
    if (r.cel) this.drawCel(ctx);
    this.fx.draw(ctx);
  }

  drawProp(ctx, p) {
    const N = this.L.N, k = Math.min(1, this.r.pt / 12);
    const c = prop(p.kind, N * 0.62, N * 0.42, p.seed);
    if (k <= 0) return;
    ctx.drawImage(c, R(p.x - c.width / 2), R(p.feet - c.height + 3));
  }

  drawMon(ctx, m) {
    const L = this.L, N = L.N;
    const s = this.spr(m.id, N);
    const ap = m.appear;
    if (ap <= 0) return;
    // ground shadow
    const shw = R(N * 0.3 * Math.min(1, ap));
    ctx.fillStyle = 'rgba(74,44,42,0.16)';
    ctx.fillRect(R(m.x) - shw, m.feet - 1, shw * 2, 3); ctx.fillRect(R(m.x) - shw + 3, m.feet + 2, shw * 2 - 6, 1);
    if (!s) return;
    const k = backOut(Math.min(1, ap));
    const breath = Math.sin(this.t * 0.06 + m.ph) * 0.025;
    const hp = m.hop > 0 ? Math.sin(m.hop * Math.PI) : 0;
    const sx = (1 - breath) * (m.hop > 0 && m.hop < 0.12 ? 1.08 : 1), sy = (1 + breath) * k * (m.hop > 0 && m.hop < 0.12 ? 0.9 : 1);
    const w = R(s.w * sx), h = Math.max(1, R(s.h * sy));
    const wob = m.wob > 0 ? Math.sin(m.wob * 26) * m.wob * N * 0.07 : 0;
    const lift = this.lift(m) + hp * N * 0.18;
    const x = R(m.x - w / 2 + wob), y = R(m.feet - h - lift);
    if (m.hint > 0.2 && !m.cover) { ctx.globalAlpha = 0.55 * m.hint; ctx.drawImage(s.rim, x - 1, y - 1, w + 2, h + 2); ctx.globalAlpha = 1; }
    ctx.drawImage(s.img, x, y, w, h);
    if (m.cover) {
      const cw = R(Math.max(N * 0.9, s.w * 1.08)), chh = R(Math.max(10, Math.min(s.h * 0.56, N * 0.55)));
      const c = prop(m.cover.kind, cw, chh, m.cover.seed);
      ctx.drawImage(c, R(m.x - c.width / 2 + m.cover.side * N * 0.08), m.feet - c.height + 5);
    }
  }

  drawFly(ctx, m) {
    const L = this.L, f = m.fly;
    const s = f.t < 26 ? this.spr(m.id, L.N) : this.spr(m.id, L.N);
    if (!s) return;
    const w = Math.max(2, R(s.w * f.sc)), h = Math.max(2, R(s.h * f.sc));
    const x = R(f.x - w / 2), y = R(f.y - h / 2);
    if (f.t < 30) { ctx.globalAlpha = 0.8; ctx.drawImage(s.rim, x - 1, y - 1, w + 2, h + 2); ctx.globalAlpha = 1; }
    ctx.drawImage(s.img, x, y, w, h);
  }

  drawCard(ctx) {
    const r = this.r, L = this.L, cd = L.card, t = this.t;
    const pop = r.cardPop > 0 ? Math.sin(r.cardPop * Math.PI) * 3 : 0;
    const wob = r.cardWob > 0 ? R(Math.sin(r.cardWob * 20) * r.cardWob * 3) : 0;
    const bob = r.phase === 'cel' ? 0 : R(Math.sin(t * 0.05) * 1.5);
    const x = cd.x + wob, y = cd.y + bob - R(pop);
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
    // progress stars for this level (5 per level)
    const st = Math.min(STAGES.length - 1, Math.floor(this.wins / PER));
    const done = st === STAGES.length - 1 && this.wins >= PER * STAGES.length ? PER : (this.wins % PER) + 1;
    const P = L.P, y = R(P.y + P.h * 0.5 + N * 0.5 + 22);
    for (let i = 0; i < PER; i++) {
      const on = i < done;
      const pk = on && i === done - 1 ? backOut(Math.min(1, Math.max(0, (c.t - 50) / 20))) : 1;
      const sx = R(P.x + P.w / 2 + (i - 2) * 19);
      if (on && pk > 0.05) drawStar(ctx, sx, R(y - (pk > 1 ? (pk - 1) * 30 : 0)), 1, PAL.yellow);
      else if (!on) drawStar(ctx, sx, y, 1, '#eadbc6');
    }
  }
}
