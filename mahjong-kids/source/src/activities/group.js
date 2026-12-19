// 分一分 — six tiles = one 碰 (three the same) + one 吃 (three in a row); sort them into two picture trays. Owner: agent B.
import { Base, injectCSS, tile, setW, draggable, flyInto, hit, hop, wiggle, pulse, burst, sfx, sayChain,
  shuffle, pick, rnd, suitOf, numOf } from './kit-b/kit.js';

const CSS = `
.act-group { justify-content: space-evenly; }
.act-group-pile { display: flex; flex-wrap: wrap; justify-content: center; align-content: center; position: relative; z-index: 4; }
.act-group-cell { flex: none; position: relative; }
.act-group-trays { display: flex; align-items: center; justify-content: center; }
.act-group-tray { display: flex; justify-content: center; align-items: center; transition: transform .2s; }
.act-group-tray.hot { transform: scale(1.04); box-shadow: inset 0 3px 0 rgba(255,255,255,.25), 0 6px 0 #3b2a20, 0 0 0 5px #ffcf4a, 0 0 26px rgba(255,207,74,.8); }
.act-group-tray.done { background: linear-gradient(#e0a64f, #c4842f); }
.act-group-badge { position: absolute; left: 50%; translate: -50% -62%; top: 0; background: #fff7e8; border: 3.5px solid #3b2a20;
  border-radius: 14px; box-shadow: 0 3px 0 #3b2a20; display: flex; align-items: center; gap: 6px; padding: 3px 10px 3px 8px; z-index: 2; }
.act-group-badge svg { display: block; }
.act-group-badge b { font-weight: 900; color: #3b2a20; line-height: 1; }
.act-group-tray.pung .act-group-badge b { color: #e8544e; } .act-group-tray.chow .act-group-badge b { color: #2f7dd6; }
`;
// little pictograms: three identical tiles (碰) and a 1-2-3 staircase (吃)
const ICON_PUNG = `<svg viewBox="0 0 66 34"><g stroke="#3b2a20" stroke-width="2.6">${[2, 24, 46].map((x) => `<rect x="${x}" y="3" width="18" height="27" rx="4" fill="#fffaf0"/><circle cx="${x + 9}" cy="16.5" r="5.2" fill="#e8544e"/>`).join('')}</g></svg>`;
const ICON_CHOW = `<svg viewBox="0 0 66 34"><g stroke="#3b2a20" stroke-width="2.6">${[0, 1, 2].map((i) => `<rect x="${3 + i * 21}" y="${21 - i * 9}" width="17" height="${10 + i * 9}" rx="3" fill="${['#7cc4ff', '#3c8ce7', '#1f62b8'][i]}"/>`).join('')}</g></svg>`;

export class GroupActivity extends Base {
  constructor(stage, app, lesson) { super(stage, app, lesson); injectCSS('act-group-css', CSS); }
  start() {
    this.initRoot('act-group');
    const pool = this.lesson.pool;
    this.suits = [...new Set(pool.map(suitOf))];
    this.nums = {}; this.suits.forEach((s) => (this.nums[s] = pool.filter((c) => suitOf(c) === s).map(numOf).sort((a, b) => a - b)));
    this.app.preload(['pung', 'chow', 'again', 'almost', 'g_tray', ...pool.map((c) => 't_' + c)]);
    this.app.say(this.lesson.intro);
    this.newRound();
  }
  makeRound(r) {
    const cs = pick(this.suits), ns = this.nums[cs];
    const s = ns[0] + rnd(Math.max(1, ns[ns.length - 1] - ns[0] - 1));
    const run = [0, 1, 2].map((i) => cs + (s + i));
    const others = this.suits.filter((x) => x !== cs);
    let ps = r < 2 && others.length ? pick(others) : pick(this.suits);
    let cands = this.nums[ps].map((n) => ps + n).filter((c) => !run.includes(c));
    if (!cands.length) { ps = pick(others.length ? others : this.suits); cands = this.nums[ps].map((n) => ps + n).filter((c) => !run.includes(c)); }
    const P = pick(cands);
    // pre-placed helpers: round 0 -> one in each tray; later one tray (alternating) gets one
    const pre = r === 0 ? ['pung', 'chow'] : [r % 2 ? 'chow' : 'pung'];
    return { run, P, pre };
  }
  calc() {
    const { W, H } = this.size();
    const port = Math.min((H - 40) / 7.4, (W * 0.94) / 3.7);
    const land = Math.min((H - 40) / 4.3, (W * 0.94) / 8.0);
    const portrait = port >= land;
    const tw = Math.floor(Math.max(56, Math.min(portrait ? port : land, 128)));
    return { tw, portrait };
  }
  layout() {
    if (!this.cur) return;
    const { tw, portrait } = (this.dim = this.calc());
    const g = Math.round(tw * 0.13), th = Math.round(tw * 1.36);
    this.pile.style.gap = Math.round(tw * 0.2) + 'px';
    this.pile.style.maxWidth = (portrait ? 3 * tw + 2 * tw * 0.2 + 4 : 6 * tw * 1.25) + 'px';
    this.pileCells.forEach((c) => { c.style.width = tw + 'px'; c.style.height = th + 'px'; });
    this.trayBox.style.flexDirection = portrait ? 'column' : 'row';
    this.trayBox.style.gap = Math.round(tw * (portrait ? 0.55 : 0.5)) + 'px';
    this.trays.forEach((t) => {
      t.el.style.gap = g + 'px'; t.el.style.padding = `${Math.round(tw * 0.3)}px ${Math.round(tw * 0.2)}px ${Math.round(tw * 0.16)}px`;
      t.slots.forEach((s) => { s.style.width = tw + 'px'; s.style.height = th + 'px'; });
      const ic = t.badge.querySelector('svg'); ic.style.width = Math.round(tw * 0.62) + 'px'; ic.style.height = Math.round(tw * 0.32) + 'px';
      t.badge.querySelector('b').style.fontSize = Math.round(tw * 0.3) + 'px';
    });
    this.root.querySelectorAll('.actb-t').forEach((t) => setW(t, tw));
  }
  newRound() {
    this.busy = false; this.advancing = false; this.sel = null; this.misses = {};
    const P = (this.cur = this.makeRound(this.round));
    this.root.innerHTML = '';
    const { tw } = (this.dim = this.calc());
    // trays
    this.trayBox = document.createElement('div'); this.trayBox.className = 'act-group-trays';
    this.trays = ['pung', 'chow'].map((kind) => {
      const el = document.createElement('div'); el.className = 'actb-tray act-group-tray ' + kind;
      const badge = document.createElement('div'); badge.className = 'act-group-badge';
      badge.innerHTML = (kind === 'pung' ? ICON_PUNG : ICON_CHOW) + `<b>${kind === 'pung' ? '碰' : '吃'}</b>`;
      el.appendChild(badge);
      const slots = [0, 1, 2].map(() => { const s = document.createElement('div'); s.className = 'actb-slot'; el.appendChild(s); return s; });
      const T = { kind, el, badge, slots, n: 0 };
      this.on(el, 'pointerdown', () => this.tapTray(T));
      this.trayBox.appendChild(el);
      return T;
    });
    // tiles
    const all = [P.P, P.P, P.P, ...P.run];
    const preTiles = [];
    P.pre.forEach((k) => { const code = k === 'pung' ? P.P : P.run[1]; all.splice(all.indexOf(code), 1); preTiles.push([k, code]); });
    this.pile = document.createElement('div'); this.pile.className = 'act-group-pile';
    this.pileCells = shuffle(all).map((code, i) => {
      const cell = document.createElement('div'); cell.className = 'act-group-cell';
      const t = tile(this.app, code, tw, { cls: 'drag' }); cell.appendChild(t);
      t.animate([{ transform: 'translateY(-70px) rotate(-12deg) scale(.5)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 420, delay: 120 + i * 110, easing: 'cubic-bezier(.3,1.5,.5,1)', fill: 'backwards' });
      draggable(this, t, {
        canDrag: () => !this.busy && !t.dataset.placed,
        onStart: (el) => { this.select(null); sfx(this.app, ['slide', 'pick']); this.app.sayTile(code); },
        onMove: (x, y) => this.trays.forEach((T) => T.el.classList.toggle('hot', hit(T.el, x, y, 10))),
        onTap: (el) => this.select(el),
        onDrop: (x, y, el) => {
          this.trays.forEach((T) => T.el.classList.remove('hot'));
          const T = this.trays.find((T) => hit(T.el, x, y, Math.round(tw * 0.2)));
          if (!T) { sfx(this.app, 'bounce'); return false; }
          return this.place(el, T, true);
        },
      });
      this.pile.appendChild(cell);
      return cell;
    });
    this.root.appendChild(this.pile); this.root.appendChild(this.trayBox);
    this.layout();
    preTiles.forEach(([k, code]) => {
      const T = this.trays.find((x) => x.kind === k);
      const t = tile(this.app, code, tw); t.dataset.placed = '1';
      this.slotFor(T, code).appendChild(t); this.mark(T, code, t);
      t.animate([{ transform: 'scale(.3)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 400, delay: 700, easing: 'cubic-bezier(.3,1.5,.5,1)', fill: 'backwards' });
    });
    this.later(() => sfx(this.app, ['slide', 'whoosh']), 150);
    if (this.round === 0) this.later(() => this.trays.forEach((T, i) => this.later(() => pulse(T.badge), i * 500)), 1200);
    this.kick();
  }
  fits(T, code) {
    const P = this.cur;
    if (T.kind === 'pung') return code === P.P && T.n < 3;
    return P.run.includes(code) && !T.slots[P.run.indexOf(code)].firstElementChild;
  }
  slotFor(T, code) { return T.kind === 'pung' ? T.slots.find((s) => !s.firstElementChild) : T.slots[this.cur.run.indexOf(code)]; }
  mark(T, code, t) { T.n++; t.dataset.placed = '1'; t.classList.remove('drag'); t.parentElement.classList.add('filled'); }
  select(el) {
    if (el && (el.dataset.placed || this.busy)) return;
    if (this.sel) this.sel.classList.remove('lift');
    if (!el || el === this.sel) { this.sel = null; if (el) sfx(this.app, 'tap'); return; }
    this.sel = el; el.classList.add('lift');
    sfx(this.app, ['pick', 'tap']); this.app.sayTile(el.dataset.code);
    this.trays.forEach((T, i) => this.later(() => T.badge.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.15)' }, { transform: 'scale(1)' }], { duration: 360 }), i * 120));
  }
  tapTray(T) {
    if (this.busy) return;
    this.kick();
    if (this.sel) { const el = this.sel; this.select(null); el.classList.remove('lift'); this.place(el, T, false); return; }
    sfx(this.app, 'tap'); this.app.say(T.kind);
    T.badge.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.25) rotate(-6deg)' }, { transform: 'scale(1)' }], { duration: 420 });
    T.slots.forEach((s, i) => { const t = s.firstElementChild; if (t) this.later(() => hop(t, 14), i * 90); });
  }
  place(el, T, dropped) {
    const code = el.dataset.code;
    if (this.busy || el.dataset.placed) return false;
    el.classList.remove('lift'); if (this.sel === el) this.sel = null;
    if (!this.fits(T, code)) {
      this.misses[code] = (this.misses[code] || 0) + 1;
      sfx(this.app, 'nope'); wiggle(T.el);
      this.later(() => wiggle(el), dropped ? 340 : 0);
      const right = this.trays.find((x) => this.fits(x, code));
      if (this.misses[code] >= 2 && right) { this.later(() => { pulse(right.el); right.el.classList.add('hot'); this.later(() => right.el.classList.remove('hot'), 1300); }, 450); this.app.say('almost'); }
      else this.later(() => this.app.say('again'), 300);
      return false;
    }
    const slot = this.slotFor(T, code);
    const fd = dropped ? 220 : 380; flyInto(el, slot, { dur: fd });
    this.mark(T, code, el);
    sfx(this.app, ['pick', 'tap']);
    const done = T.n === 3, all = this.trays.every((x) => x.n === 3);
    if (all) this.busy = true;
    this.later(() => {
      sfx(this.app, ['clack', 'snap']);
      const r = this.stage.getBoundingClientRect(), b = el.getBoundingClientRect();
      burst(this.fx, b.left + b.width / 2 - r.left, b.top + b.height / 2 - r.top, 10, ['#ffcf4a', '#fff', '#7ee0a3']);
      if (done) this.trayDone(T, all); else this.app.sayTile(code);
    }, fd + 20);
    return true;
  }
  trayDone(T, all) {
    T.el.classList.add('done');
    const tiles = T.slots.map((s) => s.firstElementChild);
    const steps = tiles.map((t) => ({ tile: t.dataset.code, fn: () => { hop(t, 22, 360); t.classList.add('glow'); sfx(this.app, ['clack', 'tap']); }, }));
    steps.push({ key: T.kind, fn: () => {
      sfx(this.app, [T.kind, 'match']);
      const r = this.stage.getBoundingClientRect(), b = T.el.getBoundingClientRect();
      this.word(T.kind === 'pung' ? '碰！' : '吃！', { x: b.left - r.left + b.width / 2, y: b.top - r.top + b.height / 2, size: Math.round(this.dim.tw * 0.95) });
      burst(this.fx, b.left - r.left + b.width / 2, b.top - r.top + b.height / 2, 18);
      tiles.forEach((t, i) => this.later(() => hop(t, 34, 460), i * 70));
    } });
    this.busy = true;
    sayChain(this, steps, () => {
      if (this.trays.every((x) => x.n === 3)) { if (!this.advancing) { this.advancing = true; this.later(() => this.starMoment(() => this.next()), 350); } }
      else { this.busy = false; this.kick(); }
    });
  }
  idleHint() {
    // nudge: lift-pulse a loose tile and its tray
    const loose = this.pileCells.map((c) => c.firstElementChild).filter(Boolean);
    if (!loose.length) return;
    const t = loose[0], T = this.trays.find((x) => this.fits(x, t.dataset.code));
    pulse(t); this.app.say('g_tray');
    if (T) this.later(() => pulse(T.el), 700);
  }
  next() {
    if (this.round >= this.lesson.rounds) { this.finale(); return; }
    const a = this.root.animate([{ opacity: 1 }, { opacity: 0, transform: 'scale(.96)' }], { duration: 260, fill: 'forwards' });
    this.later(() => { a.cancel(); this.newRound(); }, 280);
  }
}
