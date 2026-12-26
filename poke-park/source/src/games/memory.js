// 翻翻卡 — memory game. Two alternating round kinds:
//  recall ("剛剛是誰？"): N cards shown, they flip down, one glows -> pick who it was from big picture choices.
//  pairs: classic flip-two-find-the-same.
// Progression (remembered between visits, core/progress.js Ladder; level L = pairs PAIRS[L-1] & recall RECALL[L-1],
// interleaved; first round of a visit is one level easier). A star flies into the level badge per round.
// Playtest fixes: Pokémon cards only (mahjong-tile rounds are out of the rotation; code kept). Pairs are capped at 3
// until she clearly masters 3 (3 quick, clean pair rounds; a struggling round re-locks). Anti-stuck: after 3
// mismatches in a row or 8 s idle, one matching pair glows + wiggles.
import { drawBg, drawTile, drawStar, drawIcon, PAL } from '../ui/kit.js';
import { FX } from '../ui/fx.js';
import { prepare, pixelSprite, BY_ID } from '../core/poke.js';
import { Picker, TilePicker, shuffle } from './memory/pick.js';
import { prepareTiles, tileCanvas, TILE_ASPECT } from './memory/mjtiles.js';
import { Ladder, LevelBadge, quality } from '../core/progress.js';
import { THEMES, TINT, rr, disk, backFace, frontFace, spriteBox, drawPoke, arrow } from './memory/art.js';

const R = Math.round;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const PAIRS = [2, 3, 4, 6];
const PEEK = [90, 150, 240, 330];        // peek frames scale with difficulty: 4 cards 1.5 s, 6 → 2.5 s, 8 → 4 s, 12 → 5.5 s
const RECALL = [[1, 2], [2, 3], [3, 3], [4, 4]]; // [cards, choices]
const SHOW = [150, 165, 190, 215];        // frames the recall cards stay up
const PRAISE = ['great', 'yay', 'wow', 'great', 'yay'];
const COLHEX = { yellow: PAL.yellow, green: PAL.green, red: PAL.red, blue: PAL.blue, white: PAL.white, brown: PAL.brown, pink: PAL.pink, black: PAL.black, purple: PAL.purple, gray: PAL.gray };

const backOut = (p) => { const q = p - 1, k = 1.4; return 1 + (k + 1) * q * q * q + k * q * q; };

// best grid for n items of aspect (w/h) in an area; incomplete last row is centred
function fitGrid(n, area, aspect, gap, maxW, exact, preferCols) {
  let best = null;
  for (let cols = 1; cols <= n; cols++) {
    const rows = Math.ceil(n / cols);
    if (exact && cols * rows !== n) continue;
    if (cols * rows - n >= cols) continue;
    let cw = Math.floor((area.w - gap * (cols - 1)) / cols), ch = Math.floor((area.h - gap * (rows - 1)) / rows);
    if (cw / ch > aspect) cw = Math.floor(ch * aspect); else ch = Math.floor(cw / aspect);
    if (cw > maxW) { cw = maxW; ch = Math.floor(cw / aspect); }
    // prefer the grid with more rows than columns on ties (portrait feel)
    const tie = best && Math.abs(cw - best.cw) <= 1 && (preferCols ? cols > best.cols : rows > best.rows && area.h > area.w);
    if (!best || cw > best.cw + 1 || tie) best = { cols, rows, cw, ch };
  }
  const { cols, rows, cw, ch } = best;
  const gh = rows * ch + (rows - 1) * gap;
  const y0 = area.y + Math.floor((area.h - gh) / 2);
  const rects = [];
  for (let i = 0; i < n; i++) {
    const r = Math.floor(i / cols), c = i % cols;
    const inRow = r === rows - 1 ? n - r * cols : cols;
    const gw = inRow * cw + (inRow - 1) * gap;
    const x0 = area.x + Math.floor((area.w - gw) / 2);
    rects.push({ x: x0 + c * (cw + gap), y: y0 + r * (ch + gap), w: cw, h: ch });
  }
  return { rects, cw, ch, cols, rows, gap };
}

// tile rectangle inside a card face (iw x ih), aspect 100:136, centred
function tileBox(iw, ih) {
  let h = ih - 6, w = R(h * TILE_ASPECT);
  if (w > iw - 6) { w = iw - 6; h = R(w / TILE_ASPECT); }
  return { x: R((iw - w) / 2), y: R((ih - h) / 2), w, h };
}
function mkCard(id) { return { id, face: 0, f: 0, pop: 0, popTo: 1, popDelay: 0, jump: -1, wig: -1, matched: false, glow: 0, x: 0, y: 0, w: 10, h: 10 }; }

export class MemoryGame {
  constructor(app) {
    this.app = app; this.fx = new FX(); this.picker = new Picker(); this.tiles = new TilePicker();
    this.t = 0; this.r = null; this.next = null;
    this.vq = []; this.vBusy = false; this.vT = 0;
    const st = app.store;
    // remembered level (old saves: 'memory.step' = rounds ever played); resume, warm-up round one level easier
    this.ladder = new Ladder(app, 'memory', { max: PAIRS.length, per: 5, legacy: () => 1 + Math.floor((parseInt(st.get('memory.step') || '0', 10) || 0) / 8) });
    this.badge = new LevelBadge(app, this.ladder);
    this.step = (this.ladder.data.step | 0) || 0; // round-kind cycle continues where it stopped
    this.themeI = (Math.random() * THEMES.length) | 0;
    this.flying = null;     // star flying to the meter
    this.lastSprite = new Map();
    this.downs = new Map(); // pointer id -> choice index pressed (for squish)
  }
  enter() {
    const a = this.app;
    a.bgm('memory');
    a.preload(['remember', 'who_was', 'find_same', 'great', 'yay', 'wow', 'almost']);
    this.r = this.makeRound(this.step);
  }
  exit() { this.vq.length = 0; }

  // ---------------------------------------------------------------- voice queue (clips never talk over each other)
  say(key, delay = 0) { this.vq.push({ key, at: this.t + delay }); }
  tickVoice(dt) {
    if (this.vBusy) { this.vT += dt; if (this.vT > 170) this.vBusy = false; return; }
    if (this.vq.length && this.vq[0].at <= this.t) {
      const k = this.vq.shift().key; this.vBusy = true; this.vT = 0;
      const tok = (this.vTok = (this.vTok || 0) + 1);
      try { this.app.say(k, () => { if (this.vTok === tok) { this.vBusy = false; } }); } catch (e) { this.vBusy = false; }
    }
  }

  // ---------------------------------------------------------------- rounds
  makeRound(step) {
    const k3 = step % 3;
    const type = k3 === 2 ? 'recall' : 'pairs';
    const kind = 'poke'; // mahjong tiles removed from the default rotation (playtest)
    const lv = Math.min(PAIRS.length, this.ladder.play) - 1;
    const r = { step, type, kind, lv, phase: 'load', pt: 0, cards: [], choices: [], ready: false, theme: kind === 'mj' ? THEMES[0] : THEMES[this.themeI++ % THEMES.length] };
    if (r.type === 'pairs') {
      const P = this.pairCap(PAIRS[r.lv]);
      let ids;
      if (kind === 'mj') { ids = this.tiles.pick(P, r.lv); this.tiles.commit(ids); }
      else { ids = this.picker.pick(P, P <= 3 ? 1 : 2); this.picker.commit(ids); }
      r.ids = ids;
      r.cards = shuffle(ids.concat(ids)).map(mkCard);
      r.open = []; r.misT = 0; r.idle = 0; r.found = 0; r.mis = 0; r.time = 0; r.misRow = 0;
    } else {
      const [n, nc] = RECALL[r.lv];
      const mj = kind === 'mj';
      const ids = mj ? this.tiles.pick(n, r.lv) : this.picker.pick(n, 1);
      const ti = (Math.random() * n) | 0, target = ids[ti];
      const others = shuffle(ids.filter((id) => id !== target)).slice(0, Math.max(0, nc - 2));
      const extra = mj ? this.tiles.extra(ids, r.lv) : this.picker.extra(ids);
      if (mj) this.tiles.commit(ids.concat([extra])); else this.picker.commit(ids.concat([extra]));
      r.ids = ids; r.target = ti; r.wrongs = 0;
      r.cards = ids.map(mkCard);
      r.choices = shuffle([target, extra].concat(others)).map((id) => ({ id, ok: id === target, pop: 0, popTo: 0, popDelay: 0, wig: -1, wrong: false, press: 0, jump: -1, x: 0, y: 0, w: 10, h: 10 }));
    }
    r.cards.forEach((c, i) => { c.popDelay = i * 3; });
    this.layout(r);
    return r;
  }

  pairCap(P) { return P > 3 && (this.ladder.data.pm | 0) < 3 ? 3 : P; }
  // anti-stuck: one unmatched pair (not currently face-up) glows + wiggles for ~3 s
  glowPair(r) {
    const ids = [...new Set(r.cards.filter((c) => !c.matched && c.face === 0).map((c) => c.id))].filter((id) => r.cards.filter((c) => c.id === id && !c.matched && c.face === 0).length === 2);
    if (!ids.length) return;
    const id = ids[(Math.random() * ids.length) | 0];
    for (const c of r.cards) if (c.id === id && !c.matched) { c.glow = 4; c.wig = 0; this.fx.sparkle(c.x + c.w / 2, c.y + c.h / 2, 3, c.w / 3); }
    this.app.sfx('twinkle', { note: 0 });
  }
  layout(r) {
    const a = this.app, W = a.W, H = a.H;
    const land = W > H * 1.05;
    const PW = land ? Math.min(W - 16, R(H * 1.7)) : a.CW - 12;
    const px = R((W - PW) / 2);
    const top = a.safeTop + (r.type === 'recall' ? 20 : 8), bot = H - 10;
    let cardArea, choiceArea = null;
    if (r.type === 'pairs') {
      cardArea = { x: px, y: top, w: PW, h: bot - top - 22 }; // room for the countdown dots below
      const gap = clamp(R(PW * 0.035), 5, 10);
      const g = fitGrid(r.cards.length, cardArea, 0.8, gap, R(Math.min(PW * 0.42, 120)), true);
      r.grid = g;
      g.rects.forEach((q, i) => Object.assign(r.cards[i], q));
      r.dotsY = g.rects.reduce((m, q) => Math.max(m, q.y + q.h), 0) + 14;
      r.dotsX = cardArea.x + R(cardArea.w / 2);
    } else {
      if (land) {
        const cw = R(PW * 0.56);
        cardArea = { x: px, y: top, w: cw, h: bot - top - 22 };
        choiceArea = { x: px + cw + 14, y: top, w: PW - cw - 14, h: bot - top };
      } else {
        const ch = R((bot - top) * 0.47);
        cardArea = { x: px, y: top, w: PW, h: ch };
        choiceArea = { x: px, y: top + ch + 30, w: PW, h: bot - top - ch - 30 };
      }
      const n = r.cards.length;
      const g = fitGrid(n, cardArea, 0.8, clamp(R(PW * 0.04), 6, 12), R(n === 1 ? Math.min(PW * 0.44, 130) : Math.min(PW * 0.3, 110)), false, true);
      g.rects.forEach((q, i) => Object.assign(r.cards[i], q));
      const gb = g.rects.reduce((m, q) => Math.max(m, q.y + q.h), 0);
      r.dotsY = gb + 14;
      r.dotsX = cardArea.x + R(cardArea.w / 2);
      const cg = fitGrid(r.choices.length, choiceArea, 1, clamp(R(PW * 0.05), 8, 14), R(Math.min(96, PW * 0.42)), false, true);
      cg.rects.forEach((q, i) => Object.assign(r.choices[i], q));
      r.cgrid = cg;
    }
    // sprite sizes
    const c0 = r.cards[0];
    r.cardN = spriteBox(c0.w - 4, c0.h - 4).N;
    if (r.choices.length) r.choiceN = Math.max(16, (r.choices[0].w - 22) & ~1);
    this.load(r);
  }

  load(r) {
    const tok = (r.loadTok = (r.loadTok || 0) + 1);
    if (r.kind === 'mj') {
      prepareTiles(r.cards.map((c) => c.id).concat(r.choices.map((c) => c.id))).then(() => { if (r.loadTok === tok) r.ready = true; }, () => { r.ready = true; });
      return;
    }
    const jobs = [];
    const ids = new Set(r.cards.map((c) => c.id).concat(r.choices.map((c) => c.id)));
    const sizes = [r.cardN].concat(r.choiceN ? [r.choiceN] : []);
    for (const id of ids) jobs.push(prepare(id, sizes).then((ok) => { if (ok) this.lastSprite.set(id, pixelSprite(id, sizes[0])); }, () => {}));
    Promise.all(jobs).then(() => { if (r.loadTok === tok) r.ready = true; });
  }
  sprite(id, N) { return pixelSprite(id, N) || this.lastSprite.get(id) || null; }

  resize() {
    if (this.r) this.layout(this.r);
    if (this.next) this.layout(this.next);
  }

  setPhase(p) { this.r.phase = p; this.r.pt = 0; }

  // ---------------------------------------------------------------- update
  update(dt, events) {
    this.t += dt;
    const r = this.r;
    if (!r) return;
    r.pt += dt;
    if (r.phase === 'play' || r.phase === 'ask') r.time = (r.time || 0) + dt;
    this.tickVoice(dt);
    events = this.badge.input(events);
    this.badge.update(dt);
    for (const e of events) this.input(e);
    this.phaseLogic(dt);
    // card animation
    const fs = dt / 10;
    for (const c of r.cards) {
      if (c.f < c.face) c.f = Math.min(c.face, c.f + fs); else if (c.f > c.face) c.f = Math.max(c.face, c.f - fs);
      if (c.popDelay > 0) c.popDelay -= dt;
      else if (c.pop !== c.popTo) c.pop = c.popTo > c.pop ? Math.min(c.popTo, c.pop + dt / 14) : Math.max(c.popTo, c.pop - dt / 10);
      if (c.jump >= 0) { c.jump += dt / 26; if (c.jump >= 1) c.jump = -1; }
      if (c.wig >= 0) { c.wig += dt / 24; if (c.wig >= 1) c.wig = -1; }
      c.glow = Math.max(0, c.glow - dt / 40);
    }
    for (const c of r.choices) {
      if (c.popDelay > 0) c.popDelay -= dt;
      else if (c.pop !== c.popTo) c.pop = c.popTo > c.pop ? Math.min(c.popTo, c.pop + dt / 12) : Math.max(c.popTo, c.pop - dt / 10);
      if (c.wig >= 0) { c.wig += dt / 24; if (c.wig >= 1) c.wig = -1; }
      if (c.jump >= 0) { c.jump += dt / 28; if (c.jump >= 1) c.jump = -1; }
      let pressed = false; for (const v of this.downs.values()) if (r.choices[v] === c) pressed = true;
      c.press += ((pressed ? 1 : 0) - c.press) * Math.min(1, 0.5 * dt);
    }
    // wave jumps during the win
    for (const c of r.cards) c._wave = r.phase === 'win' && c.waveAt != null && r.pt >= c.waveAt && r.pt < c.waveAt + 26 ? (r.pt - c.waveAt) / 26 : -1;
    // star flying to the meter
    if (this.flying) {
      this.flying.t += dt / 40;
      if (this.flying.t >= 1) {
        const f = this.flying; this.flying = null;
        this.badge.result(f.res, 24);
        if (f.res.promoted) this.say('wow', 30);
      }
    }
    // gentle ambient sparkle on matched cards
    if (((this.t / 50) | 0) !== (((this.t - dt) / 50) | 0)) {
      const m = r.cards.filter((c) => c.matched && c.pop > 0.9);
      if (m.length) { const c = m[(Math.random() * m.length) | 0]; this.fx.sparkle(c.x + 6 + Math.random() * (c.w - 12), c.y + 6 + Math.random() * (c.h * 0.6), 1, 3); }
    }
    this.fx.update(dt);
  }

  hitCard(x, y) {
    const r = this.r, pad = r.grid ? r.grid.gap / 2 + 1 : 4;
    for (let i = 0; i < r.cards.length; i++) { const c = r.cards[i]; if (x >= c.x - pad && x <= c.x + c.w + pad && y >= c.y - pad && y <= c.y + c.h + pad) return i; }
    return -1;
  }
  hitChoice(x, y) {
    const r = this.r, pad = 5;
    for (let i = 0; i < r.choices.length; i++) { const c = r.choices[i]; if (c.pop < 0.6) continue; if (x >= c.x - pad && x <= c.x + c.w + pad && y >= c.y - pad && y <= c.y + c.h + pad) return i; }
    return -1;
  }

  input(e) {
    const r = this.r, a = this.app;
    if (e.t === 'up' || e.t === 'cancel') { this.downs.delete(e.id); return; }
    if (e.t !== 'down') return;
    const ci = this.hitCard(e.x, e.y);
    const hi = r.type === 'recall' ? this.hitChoice(e.x, e.y) : -1;
    if (r.type === 'pairs' && r.phase === 'play' && ci >= 0) { this.tapPair(r.cards[ci]); return; }
    if (r.type === 'recall' && r.phase === 'ask' && hi >= 0) { this.downs.set(e.id, hi); this.answer(r.choices[hi]); return; }
    // everything else: a friendly little response, never a penalty
    if (ci >= 0) { const c = r.cards[ci]; if (c.pop > 0.8 && c.wig < 0 && c.jump < 0) { c.wig = 0; a.sfx('tap'); if (r.phase === 'ask' && ci === r.target) c.glow = 1; } return; }
    if (hi >= 0) { const c = r.choices[hi]; this.downs.set(e.id, hi); if (c.jump < 0) c.wig = 0; return; }
    this.fx.sparkle(e.x, e.y, 2, 5);
  }

  tapPair(c) {
    const r = this.r, a = this.app;
    r.idle = 0;
    if (c.matched || c.face === 1) { if (c.wig < 0 && c.jump < 0) { c.wig = 0; a.sfx('tap'); } return; }
    if (r.open.length >= 2) {
      // second card still turning over -> ignore; mismatch waiting -> turn those back now and carry on
      if (r.misT <= 0) return;
      for (const o of r.open) o.face = 0;
      r.open = []; r.misT = 0;
    }
    c.face = 1; r.open.push(c); a.sfx('flip');
  }

  answer(ch) {
    const r = this.r, a = this.app;
    const tc = r.cards[r.target];
    if (ch.ok) {
      this.setPhase('reveal');
      tc.face = 1; tc.glow = 0;
      ch.jump = 0;
      r.cards.forEach((c, i) => { if (c !== tc) { c.face = 1; } });
      for (const o of r.choices) if (o !== ch) { o.popTo = 0; }
      a.sfx('match');
      this.vq.length = 0; if (r.kind === 'poke') this.say('p:' + tc.id);
      this.fx.ring(ch.x + ch.w / 2, ch.y + ch.h / 2, ch.w * 0.8, PAL.yellow);
      this.fx.burst(ch.x + ch.w / 2, ch.y + ch.h / 2, 16);
    } else {
      if (ch.wig < 0) ch.wig = 0;
      if (!ch.wrong) { ch.wrong = true; r.wrongs++; if (r.wrongs === 1) this.say('almost'); }
      a.sfx('nomatch');
      tc.face = 1; r.peekT = 46; tc.glow = 1;
    }
  }

  phaseLogic(dt) {
    const r = this.r, a = this.app;
    const allPopped = () => r.cards.every((c) => c.pop >= 1);
    switch (r.phase) {
      case 'load':
        if (r.ready || r.pt > 200) {
          this.setPhase('deal');
          for (const c of r.cards) c.popTo = 1;
          a.sfx('whoosh');
          if (r.type === 'pairs') this.say('find_same', 6);
        }
        break;
      case 'deal':
        if (allPopped() && r.pt > 8) {
          if (r.type === 'pairs') {
            if (PEEK[r.lv] > 0) { this.setPhase('peek'); r.cards.forEach((c, i) => { c.face = 1; }); a.sfx('flip'); }
            else this.setPhase('play');
          } else {
            this.setPhase('show'); r.cards.forEach((c) => { c.face = 1; }); a.sfx('flip');
            this.say('remember', 4);
          }
        }
        break;
      case 'peek':
        if (r.pt > PEEK[r.lv] + 12) { r.cards.forEach((c) => { c.face = 0; }); a.sfx('flip'); this.setPhase('play'); }
        break;
      case 'play': {
        r.idle += dt;
        if (r.open.length === 2 && r.misT <= 0 && r.open.every((c) => c.f >= 1)) {
          const [p, q] = r.open;
          if (p.id === q.id) {
            p.matched = q.matched = true; p.jump = q.jump = 0; r.open = []; r.found++; r.misRow = 0;
            a.sfx('match');
            if (r.kind === 'poke') { this.vq.length = 0; this.say('p:' + p.id); }
            for (const c of [p, q]) { this.fx.stars(c.x + c.w / 2, c.y + c.h / 2, 6, 1.8); this.fx.sparkle(c.x + c.w / 2, c.y + c.h / 3, 4, c.w / 3); }
            if (r.found >= r.ids.length) { this.setPhase('allfound'); }
          } else { r.misT = 54; r.mis++; r.misRow++; }
        }
        if (r.misT > 0) {
          r.misT -= dt;
          if (r.misT <= 0) { for (const o of r.open) o.face = 0; r.open = []; r.misT = 0; a.sfx('nomatch'); if (r.misRow >= 3) { r.misRow = 0; r.idle = 0; this.glowPair(r); } }
        }
        // anti-stuck: 8 s idle -> one matching pair glows
        if (r.idle > 480 && !r.open.length) { r.idle = 0; this.glowPair(r); }
        break;
      }
      case 'allfound':
        if (r.pt > 46) this.win();
        break;
      case 'show':
        if (r.pt > SHOW[r.lv]) { r.cards.forEach((c) => { c.face = 0; }); a.sfx('flip'); this.setPhase('hide'); }
        break;
      case 'hide':
        if (r.pt > 26) {
          this.setPhase('ask');
          const tc = r.cards[r.target]; tc.glow = 1; tc.wig = 0;
          r.choices.forEach((c, i) => { c.popTo = 1; c.popDelay = 8 + i * 5; });
          a.sfx('question');
          this.say('who_was');
          r.idle = 0; r.peekT = 0;
        }
        break;
      case 'ask': {
        const tc = r.cards[r.target];
        if (r.peekT > 0) { r.peekT -= dt; if (r.peekT <= 0) tc.face = 0; }
        r.idle += dt;
        if (r.idle > 420) { r.idle = 0; tc.wig = 0; tc.glow = 1; this.say('who_was'); }
        break;
      }
      case 'reveal': {
        const tc = r.cards[r.target];
        if (r.pt > 10 && r.pt - dt <= 10) { tc.jump = 0; this.fx.stars(tc.x + tc.w / 2, tc.y + tc.h / 2, 7, 2); }
        if (r.pt > 60) this.win();
        break;
      }
      case 'win':
        if (r.pt > 150 && !this.flying) {
          this.setPhase('leave');
          r.cards.forEach((c, i) => { c.popTo = 0; c.popDelay = i * 2; });
          r.choices.forEach((c) => { c.popTo = 0; });
        }
        break;
      case 'leave':
        if (r.cards.every((c) => c.pop <= 0) && r.choices.every((c) => c.pop <= 0) && r.pt > 12 && !this.flying) {
          this.step++;
          this.ladder.data.step = this.step; this.ladder.save();
          this.r = this.next && this.next.step === this.step ? this.next : this.makeRound(this.step);
          this.next = null;
          this.downs.clear();
        }
        break;
    }
  }

  win() {
    const r = this.r, a = this.app;
    this.setPhase('win');
    a.sfx('done');
    this.fx.confetti(a.W, 45);
    this.say(PRAISE[r.step % PRAISE.length], 8);
    r.cards.forEach((c, i) => { c.jump = -1; c.waveAt = 10 + i * 4; });
    // star flies from the middle of the board to the meter
    const xs = r.cards.map((c) => c.x + c.w / 2), ys = r.cards.map((c) => c.y + c.h / 2);
    const fx0 = xs.reduce((s, v) => s + v, 0) / xs.length, fy0 = ys.reduce((s, v) => s + v, 0) / ys.length;
    // remember the round: few mismatches / right first time & quick -> 2 stars; lots of misses -> none
    const q = r.type === 'pairs'
      ? quality(r.mis <= Math.floor(r.ids.length / 2) && r.time < r.ids.length * 300, r.mis >= r.ids.length * 2 + 2)
      : quality(r.wrongs === 0 && r.time < 300, r.wrongs >= 2);
    this.ladder.data.step = r.step + 1;
    // pairs mastery (unlocks > 3 pairs): 3 quick clean 3+-pair rounds; a struggling round re-locks
    if (r.type === 'pairs' && r.ids.length >= 3) this.ladder.data.pm = q === 'fast' ? (this.ladder.data.pm | 0) + 1 : q === 'slow' ? 0 : (this.ladder.data.pm | 0);
    const res = this.ladder.finish(q);
    if (res.gained > 0 || res.warm) {
      const per = this.ladder.per, slot = res.warm ? -1 : res.promoted ? per - 1 : Math.max(0, this.ladder.pts - 1);
      const m = slot < 0 ? this.badge.medalPos() : this.badge.starPos(slot);
      this.flying = { x0: fx0, y0: fy0, t: -0.6, tx: m.x, ty: m.y, res };
    } else this.badge.result(res);
    this.fx.stars(fx0, fy0, 10, 2.6);
    // preload the next round while we celebrate
    this.next = this.makeRound(r.step + 1);
  }

  // ---------------------------------------------------------------- draw
  draw(ctx) {
    const a = this.app, r = this.r;
    drawBg(ctx, a.W, a.H, a.t, 'memory');
    if (!r) return;
    // cards: lifted / glowing ones last
    const order = r.cards.slice().sort((p, q) => this.z(p) - this.z(q));
    for (const c of order) this.drawCard(ctx, c, r);
    if (r.type === 'recall' || r.phase === 'peek') this.drawRecallUI(ctx, r);
    this.badge.draw(ctx);
    this.fx.draw(ctx);
    if (this.flying && this.flying.t > 0) {
      const f = this.flying, k = f.t, e = 1 - (1 - k) ** 2;
      const m = { x: f.tx, y: f.ty };
      const x = f.x0 + (m.x - f.x0) * e, y = f.y0 + (m.y - f.y0) * e - Math.sin(k * Math.PI) * 40;
      drawStar(ctx, x, y, k < 0.75 ? 2 : 1);
    }
  }
  z(c) { return (c.f > 0 && c.f < 1 ? 2 : 0) + (c.jump >= 0 || c._wave >= 0 ? 1 : 0) + (c.glow > 0 ? 3 : 0); }

  drawCard(ctx, c, r) {
    if (c.pop <= 0) return;
    const t = this.t;
    // pop: overshoot on the way in
    const p = c.pop;
    const s = c.popTo >= 1 ? backOut(p) : p * (2 - p);
    if (s <= 0.05) return;
    const ang = c.f * Math.PI;
    const lift = Math.sin(ang);
    let sx = Math.max(0.04, Math.abs(Math.cos(ang))) * s, sy = s * (1 + lift * 0.05);
    let dx = 0, dy = -lift * 6;
    const jumpK = c.jump >= 0 ? c.jump : c._wave >= 0 ? c._wave : -1;
    if (jumpK >= 0) { const js = Math.sin(jumpK * Math.PI); dy -= js * Math.min(16, c.h * 0.2); sy *= 1 + js * 0.06; sx *= 1 - js * 0.04; }
    if (c.wig >= 0) dx += Math.sin(c.wig * Math.PI * 6) * 3 * (1 - c.wig);
    const ask = r.phase === 'ask' && r.type === 'recall' && r.cards[r.target] === c;
    if (ask && c.f === 0) dy += Math.sin(t / 9) * 1.5;
    const cx = c.x + c.w / 2 + dx, cy = c.y + c.h / 2 + dy;
    const dw = Math.max(3, R(c.w * sx)), dh = Math.max(3, R(c.h * sy));
    const X = R(cx - dw / 2), Y = R(cy - dh / 2);
    // shadow stays on the table, grows softer as the card lifts
    const js = jumpK >= 0 ? Math.sin(jumpK * Math.PI) : 0;
    const sw = R(dw * (1 - js * 0.25)), shh = R(c.h * s * (1 - js * 0.15));
    rr(ctx, R(c.x + c.w / 2 - sw / 2) + 1, R(c.y + c.h / 2 + (c.h * s) / 2 - shh) + R(3 + lift * 2), sw, shh, 6, js > 0 ? 'rgba(74,44,42,0.14)' : 'rgba(74,44,42,0.22)');
    // glow ring for the recall target
    if (ask || c.glow > 0) {
      const pulse = 0.5 + 0.5 * Math.sin(t / 6);
      const gw = 3 + R(pulse * 2);
      rr(ctx, X - gw - 1, Y - gw - 1, dw + gw * 2 + 2, dh + gw * 2 + 2, 9, PAL.ink);
      rr(ctx, X - gw, Y - gw, dw + gw * 2, dh + gw * 2, 8, ((t / 8) | 0) % 2 ? PAL.yellow : '#ffe066');
    } else if (c.matched && c.f >= 1) {
      rr(ctx, X - 2, Y - 2, dw + 4, dh + 4, 8, '#ffe8a3');
    }
    rr(ctx, X, Y, dw, dh, 6, PAL.ink);
    if (dw <= 5) return;
    const front = c.f > 0.5;
    const iw = c.w - 4, ih = c.h - 4;
    const mj = r.kind === 'mj';
    const face = front ? frontFace(iw, ih, mj ? '#eaf6ee' : TINT[BY_ID[c.id].color] || '#eee', mj) : backFace(iw, ih, r.theme);
    ctx.drawImage(face, X + 2, Y + 2, dw - 4, dh - 4);
    if (front && mj) {
      const k = (dw - 4) / iw, ky = (dh - 4) / ih;
      const tb = tileBox(iw, ih);
      const tc = tileCanvas(c.id, tb.w, tb.h);
      if (tc) ctx.drawImage(tc, R(X + 2 + tb.x * k), R(Y + 2 + tb.y * ky), Math.max(1, R(tb.w * k)), Math.max(1, R(tb.h * ky)));
    } else if (front) {
      const box = spriteBox(iw, ih);
      const k = (dw - 4) / iw, ky = (dh - 4) / ih;
      drawPoke(ctx, this.sprite(c.id, r.cardN), c.id, r.cardN, X + 2 + box.cx * k, Y + 2 + box.bottom * ky, k, ky, COLHEX[BY_ID[c.id].color]);
    }
    // a little top highlight on the lifted card
    if (lift > 0.3 && dw > 12) { ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.fillRect(X + 4, Y + 2, dw - 8, 1); }
  }

  drawRecallUI(ctx, r) {
    const t = this.t;
    // countdown: shrinking dots, no numbers
    if (r.phase === 'show' || r.phase === 'peek') {
      const n = 5, k = clamp(r.pt / (r.phase === 'peek' ? PEEK[r.lv] : SHOW[r.lv]), 0, 1);
      const gap = 14, x0 = r.dotsX - ((n - 1) * gap) / 2;
      for (let i = 0; i < n; i++) {
        const local = clamp(k * n - (n - 1 - i), 0, 1); // rightmost dot shrinks first
        const rad = R(5 * (1 - local));
        const x = R(x0 + i * gap), y = r.dotsY;
        disk(ctx, x, y + 1, 5, 'rgba(74,44,42,0.12)');
        if (rad > 0) { disk(ctx, x, y, rad + 1, PAL.ink); disk(ctx, x, y, rad, i % 2 ? PAL.pink : PAL.orange); if (rad > 2) { ctx.fillStyle = PAL.white; ctx.fillRect(x - 1, y - rad + 1, 1, 1); } }
      }
    }
    // hint arrow over the target
    if (r.phase === 'ask') {
      const c = r.cards[r.target];
      const by = R(Math.abs(Math.sin(t / 10)) * 4);
      arrow(ctx, c.x + c.w / 2, c.y - 7 - by, PAL.yellow, c.w >= 60 ? 2 : 1);
    }
    // answer choices
    for (const ch of r.choices) {
      if (ch.pop <= 0) continue;
      const p = ch.pop;
      const s = ch.popTo >= 1 ? backOut(p) : p * (2 - p);
      if (s < 0.08) continue;
      let dx = 0, dy = 0;
      if (ch.wig >= 0) dx += Math.sin(ch.wig * Math.PI * 6) * 3 * (1 - ch.wig);
      if (ch.jump >= 0) dy -= Math.sin(ch.jump * Math.PI) * 12;
      else if (r.phase === 'ask' && !ch.wrong) dy += R(Math.sin(t / 22 + ch.x * 0.05) * 1);
      const w = R(ch.w * s), h = R(ch.h * s);
      const x = R(ch.x + ch.w / 2 - w / 2 + dx), y = R(ch.y + ch.h / 2 - h / 2 + dy);
      const col = ch.wrong ? '#efe4d4' : ch.jump >= 0 || (r.phase !== 'ask' && ch.ok) ? PAL.lemon : PAL.white;
      const inner = drawTile(ctx, x, y, w, h, { color: col, press: ch.press });
      if (s > 0.5) {
        if (r.kind === 'mj') {
          const th = R(inner.h - 2), tw = R(th * TILE_ASPECT);
          const tc = tileCanvas(ch.id, tw, th);
          if (ch.wrong) ctx.globalAlpha = 0.45;
          if (tc) ctx.drawImage(tc, R(inner.x + inner.w / 2 - tw / 2), R(inner.y + inner.h / 2 - th / 2), tw, th);
          ctx.globalAlpha = 1;
          continue;
        }
        const N = r.choiceN;
        const sp = this.sprite(ch.id, N);
        const ks = s;
        if (ch.wrong) ctx.globalAlpha = 0.45;
        drawPoke(ctx, sp, ch.id, N, inner.x + inner.w / 2, inner.y + inner.h / 2 + R(N * ks / 2), ks, ks, COLHEX[BY_ID[ch.id].color]);
        ctx.globalAlpha = 1;
      }
    }
  }

}
