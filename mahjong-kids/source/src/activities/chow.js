// 吃！排排隊 — complete a run of three (same suit, 1-2-3 in a row). Owner: activity agent B.
import { Base, injectCSS, tile, setW, draggable, flyInto, hit, hop, wiggle, pulse, burst, sfx, sayChain,
  shuffle, pick, rnd, suitOf, numOf, isChow } from './kit-b/kit.js';

const CSS = `
.act-chow { gap: 0; }
.act-chow-rack { position: relative; display: flex; align-items: flex-end; padding: 14px 16px 12px; }
.act-chow-cell { display: flex; flex-direction: column; align-items: center; }
.act-chow-steps { display: flex; flex-direction: column-reverse; align-items: center; justify-content: flex-start; }
.act-chow-pip { border-radius: 50%; border: 2.5px solid #3b2a20; background: var(--c); box-shadow: inset 0 -3px 0 rgba(0,0,0,.18), 0 2px 0 rgba(0,0,0,.2); }
.act-chow-pip.b { border-radius: 30%; }
.act-chow-pip.hollow { background: rgba(255,255,255,.08); border: 2.5px dashed rgba(255,247,232,.8); box-shadow: none; }
.act-chow-num { font-weight: 900; color: #fff7e8; text-shadow: 0 2px 0 rgba(0,0,0,.35); line-height: 1; }
.act-chow-num.q { color: #ffcf4a; }
.act-chow-cands { position: relative; }
.act-chow-ledge { position: absolute; left: -6px; right: -6px; bottom: -10px; height: 26px; border-radius: 12px; background: rgba(0,0,0,.18); }
`;
const SUIT_COLOR = { d: '#3c8ce7', b: '#2fae66', c: '#e8544e' };

export class ChowActivity extends Base {
  constructor(stage, app, lesson) { super(stage, app, lesson); injectCSS('act-chow-css', CSS); }
  start() {
    this.initRoot('act-chow');
    const pool = this.lesson.pool;
    this.suits = [...new Set(pool.map(suitOf))];
    this.nums = {}; this.suits.forEach((s) => (this.nums[s] = pool.filter((c) => suitOf(c) === s).map(numOf).sort((a, b) => a - b)));
    this.prev = null;
    this.app.preload(['chow', 'again', 'almost', 'which_next', 'w_missing', ...pool.map((c) => 't_' + c)]);
    this.app.say(this.lesson.intro);
    this.newRound();
  }
  // ---- puzzle generation
  makeRound(r) {
    const L = this.lesson, R = L.rounds;
    let suit, s, tries = 0;
    do {
      suit = pick(this.suits); const ns = this.nums[suit];
      const lo = ns[0], hi = ns[ns.length - 1]; s = lo + rnd(Math.max(1, hi - lo - 1));
      tries++;
    } while (tries < 20 && this.prev === suit + s);
    this.prev = suit + s;
    const row = [0, 1, 2].map((i) => suit + (s + i));
    let pos = 2;
    if (L.missing === 'any') pos = r === 0 ? 2 : r === 1 ? 0 : r === 2 ? 1 : rnd(3);
    const ans = row[pos];
    const nChoices = L.choices || (L.missing === 'last' && r < 2 ? 2 : 3);
    const hard = r >= Math.ceil(R / 2);
    const other = ['d', 'b', 'c'].filter((x) => x !== suit && (this.suits.includes(x) || x !== 'c'));
    const n = numOf(ans), cand = [];
    const ok = (c) => {
      if (!/^[dbc][1-9]$/.test(c) || c === ans || cand.includes(c)) return false;
      const t = row.slice(); t[pos] = c; return !isChow(t);
    };
    const add = (list) => { for (const c of shuffle(list)) if (cand.length < nChoices - 1 && ok(c)) cand.push(c); };
    if (!hard) {
      // only numbers this lesson has taught (pool max), so no unseen tiles appear
      const maxN = Math.max(...this.lesson.pool.map((c) => +c.slice(1)).filter((x) => x > 0), 3);
      add([1, 2, 3, 4, 5, 6, 7, 8, 9].filter((k) => Math.abs(k - n) >= 2 && k <= maxN).map((k) => suit + k).slice(0, 4));
      add(other.map((o) => o + (1 + rnd(maxN))));
    } else {
      add([suit + (n + 1), suit + (n - 1), ...other.map((o) => o + n)]);
    }
    add([1, 2, 3, 4, 5].map((k) => suit + k)); add(other.flatMap((o) => [1, 2, 3, 4, 5].map((k) => o + k)));
    return { row, pos, ans, choices: shuffle([ans, ...cand]) };
  }
  // ---- sizing
  calc() {
    const { W, H } = this.size();
    const tw = Math.floor(Math.max(56, Math.min((H - 60) / 4.15, (W * 0.94) / 3.75, 150)));
    return { tw, gap: Math.round(tw * 0.22), pip: Math.max(9, Math.round(tw * 0.15)) };
  }
  layout() {
    if (!this.cur) return;
    const { tw, gap, pip } = (this.dim = this.calc());
    const rack = this.rack;
    rack.style.gap = gap + 'px'; rack.style.marginBottom = Math.round(tw * 0.28) + 'px';
    this.cells.forEach((c) => {
      c.slot.style.width = tw + 'px'; c.slot.style.height = Math.round(tw * 1.36) + 'px';
      c.slot.style.marginBottom = Math.round(tw * 0.1) + 'px';
      if (c.q) c.q.style.fontSize = Math.round(tw * 0.62) + 'px';
      const mx = Math.max(3, ...this.cur.row.map(numOf)); const pp = mx > 5 ? Math.round(pip * 5 / mx) : pip;
      c.steps.style.height = (pp + 3) * mx + 'px'; c.steps.style.gap = '3px';
      c.steps.querySelectorAll('.act-chow-pip').forEach((p) => { p.style.width = p.style.height = pp + 'px'; });
      c.num.style.fontSize = Math.round(tw * 0.22) + 'px'; c.num.style.marginTop = '4px';
      c.slot.querySelectorAll('.actb-t').forEach((t) => setW(t, tw));
    });
    this.cands.style.gap = Math.round(tw * 0.34) + 'px';
    this.cands.querySelectorAll('.actb-t').forEach((t) => setW(t, tw));
  }
  newRound() {
    this.busy = false; this.wrong = 0;
    const P = (this.cur = this.makeRound(this.round));
    this.root.innerHTML = '';
    const { tw } = (this.dim = this.calc());
    const rack = (this.rack = document.createElement('div')); rack.className = 'act-chow-rack actb-tray';
    this.cells = P.row.map((code, i) => {
      const cell = document.createElement('div'); cell.className = 'act-chow-cell';
      const slot = document.createElement('div'); slot.className = 'actb-slot'; cell.appendChild(slot);
      const steps = document.createElement('div'); steps.className = 'act-chow-steps'; cell.appendChild(steps);
      const n = numOf(code), su = suitOf(code);
      for (let k = 0; k < n; k++) {
        const p = document.createElement('div'); p.className = 'act-chow-pip ' + su + (i === P.pos ? ' hollow' : '');
        p.style.setProperty('--c', SUIT_COLOR[su]); steps.appendChild(p);
      }
      const num = document.createElement('div'); num.className = 'act-chow-num' + (i === P.pos ? ' q' : ''); num.textContent = i === P.pos ? '?' : n; cell.appendChild(num);
      const c = { cell, slot, steps, num, code, filled: i !== P.pos };
      if (i === P.pos) {
        slot.classList.add('want');
        c.q = document.createElement('div'); c.q.className = 'actb-q'; c.q.textContent = '?'; slot.appendChild(c.q);
      } else {
        slot.classList.add('filled');
        const t = tile(this.app, code, tw); slot.appendChild(t);
        this.on(t, 'pointerdown', () => { if (this.busy) return; hop(t); this.app.sayTile(code); this.kick(); });
        t.animate([{ transform: 'translateY(-60px) scale(.6)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 380, delay: 80 + i * 110, easing: 'cubic-bezier(.3,1.5,.5,1)', fill: 'backwards' });
      }
      rack.appendChild(cell);
      return c;
    });
    this.root.appendChild(rack);
    const cands = (this.cands = document.createElement('div')); cands.className = 'actb-cands act-chow-cands';
    P.choices.forEach((code, i) => {
      const t = tile(this.app, code, tw, { cls: 'drag' }); cands.appendChild(t);
      t.animate([{ transform: 'translateY(80px) scale(.5)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 420, delay: 420 + i * 120, easing: 'cubic-bezier(.3,1.5,.5,1)', fill: 'backwards' });
      draggable(this, t, {
        canDrag: () => !this.busy,
        onStart: () => { sfx(this.app, ['slide', 'pick']); },
        onTap: (el) => this.choose(el, false),
        onDrop: (x, y, el) => { if (hit(this.cells[P.pos].slot, x, y, Math.round(tw * 0.35))) return this.choose(el, true); sfx(this.app, 'bounce'); return false; },
      });
    });
    this.root.appendChild(cands);
    this.layout();
    this.later(() => sfx(this.app, ['slide', 'whoosh']), 150);
    this.kick();
  }
  choose(el, dropped) {
    if (this.busy) return false;
    const P = this.cur, code = el.dataset.code;
    if (code !== P.ans) {
      this.wrong++;
      this.app.sayTile(code);
      sfx(this.app, 'nope');
      this.later(() => wiggle(el), dropped ? 340 : 0);
      if (dropped) { const c = this.cells[P.pos]; wiggle(c.slot); }
      if (this.wrong === 2) this.later(() => this.showGhost(), 650);
      else this.later(() => this.app.say(this.wrong >= 2 ? 'almost' : 'again'), 900);
      return false; // returns home
    }
    this.busy = true;
    const c = this.cells[P.pos];
    c.slot.classList.remove('want'); c.slot.classList.add('filled');
    if (c.q) c.q.remove(); const g = c.slot.querySelector('.ghost'); if (g) g.remove();
    el.classList.remove('drag');
    const fd = dropped ? 220 : 380; flyInto(el, c.slot, { dur: fd });
    sfx(this.app, ['pick', 'tap']);
    this.later(() => {
      sfx(this.app, ['clack', 'snap']);
      const r = this.stage.getBoundingClientRect(), b = el.getBoundingClientRect();
      burst(this.fx, b.left + b.width / 2 - r.left, b.top + b.height / 2 - r.top, 12, ['#ffcf4a', '#fff', '#7ee0a3']);
      c.num.textContent = numOf(P.ans); c.num.classList.remove('q');
      c.steps.querySelectorAll('.hollow').forEach((p, k) => { this.later(() => { p.classList.remove('hollow'); p.animate([{ transform: 'scale(.2)' }, { transform: 'scale(1.3)' }, { transform: 'none' }], { duration: 300 }); }, k * 50); });
      [...this.cands.children].forEach((t) => t.animate([{ opacity: 1 }, { opacity: 0, transform: 'translateY(30px) scale(.8)' }], { duration: 300, fill: 'forwards' }));
      this.celebrate();
    }, fd + 20);
    return true;
  }
  showGhost() {
    const P = this.cur, c = this.cells[P.pos];
    if (!c || c.slot.querySelector('.ghost') || this.busy) return;
    if (c.q) c.q.style.display = 'none';
    const g = tile(this.app, P.ans, this.dim.tw, { cls: 'ghost' }); c.slot.appendChild(g);
    g.animate([{ opacity: 0 }, { opacity: .38 }], { duration: 500 });
    this.app.say('almost');
    const right = [...this.cands.children].find((t) => t.dataset.code === P.ans); if (right) pulse(right);
  }
  idleHint() {
    const P = this.cur; if (!P) return;
    pulse(this.cells[P.pos].slot);
    this.app.say(P.pos === 2 ? 'which_next' : 'w_missing');
    if (this.wrong >= 1) { const right = [...this.cands.children].find((t) => t.dataset.code === P.ans); if (right) this.later(() => pulse(right), 600); }
  }
  celebrate() {
    // each tile hops in order while its name is read, pips light up: 一筒、二筒、三筒 … 吃！
    const steps = this.cells.map((c) => ({
      tile: c.code,
      fn: () => {
        const t = c.slot.querySelector('.actb-t:not(.ghost)'); if (t) { hop(t, 30, 420); t.classList.add('glow'); }
        c.steps.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.25)' }, { transform: 'scale(1)' }], { duration: 380 });
        sfx(this.app, ['clack', 'tap'], { seed: numOf(c.code) });
      },
    }));
    steps.push({ key: 'chow', fn: () => {
      sfx(this.app, ['chow', 'match']);
      const r = this.stage.getBoundingClientRect(), b = this.rack.getBoundingClientRect();
      const fs = Math.round(Math.min(r.width * 0.3, this.dim.tw * 1.4)), above = b.top - r.top - fs * 0.62;
      this.word('吃！', { x: r.width / 2, y: above > fs * 0.55 ? above : b.top - r.top + b.height * 0.4, size: fs });
      this.cells.forEach((c, i) => { const t = c.slot.querySelector('.actb-t'); if (t) this.later(() => hop(t, 40, 480), i * 70); });
    } });
    sayChain(this, steps, () => this.later(() => this.starMoment(() => this.next()), 200));
  }
  next() {
    if (this.round >= this.lesson.rounds) { this.finale(); return; }
    const a = this.root.animate([{ opacity: 1 }, { opacity: 0, transform: 'scale(.96)' }], { duration: 260, fill: 'forwards' });
    this.later(() => { a.cancel(); this.newRound(); }, 280);
  }
}
