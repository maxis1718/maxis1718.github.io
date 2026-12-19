// 胡了！ — a tiny hand (one pair + one set) is missing one tile; pick the one that completes it -> 胡啦！ Owner: agent B.
import { Base, injectCSS, tile, setW, draggable, flyInto, hit, hop, wiggle, pulse, burst, sfx, sayChain, confetti, firecrackers,
  shuffle, pick, rnd, suitOf, numOf, isWinHand } from './kit-b/kit.js';

const CSS = `
.act-win-hand { display: flex; align-items: center; justify-content: center; position: relative; z-index: 2; }
.act-win-group { position: relative; display: flex; align-items: center; border-radius: 22px; background: rgba(255,247,232,.13);
  border: 3px solid rgba(255,247,232,.4); box-shadow: inset 0 2px 10px rgba(0,0,0,.12); transition: background .3s, border-color .3s, box-shadow .3s; }
.act-win-group.lit { background: rgba(255,207,74,.28); border-color: #ffcf4a; box-shadow: 0 0 24px rgba(255,207,74,.75); }
.act-win-label { position: absolute; left: 50%; top: 0; transform: translate(-50%, -58%); background: #fff7e8; border: 3px solid #3b2a20;
  border-radius: 12px; box-shadow: 0 3px 0 #3b2a20; padding: 1px 12px; font-weight: 900; line-height: 1.25; white-space: nowrap; z-index: 3; }
.act-win-label.pair { color: #b0569a; } .act-win-label.pung { color: #e8544e; } .act-win-label.chow { color: #2f7dd6; }
.act-win-plus { font-weight: 900; color: rgba(255,247,232,.7); text-shadow: 0 2px 0 rgba(0,0,0,.2); }
.act-win-glow { position: absolute; inset: -30px; border-radius: 40px; pointer-events: none; opacity: 0;
  background: radial-gradient(closest-side, rgba(255,230,120,.75), rgba(255,200,60,0)); }
`;

export class WinActivity extends Base {
  constructor(stage, app, lesson) { super(stage, app, lesson); injectCSS('act-win-css', CSS); }
  start() {
    this.initRoot('act-win');
    const pool = this.lesson.pool;
    this.pool = pool;
    this.suits = [...new Set(pool.map(suitOf))];
    this.nums = {}; this.suits.forEach((s) => (this.nums[s] = pool.filter((c) => suitOf(c) === s).map(numOf).sort((a, b) => a - b)));
    this.app.preload(['pair', 'pung', 'chow', 'win', 'again', 'almost', 'w_missing', ...pool.map((c) => 't_' + c)]);
    this.app.say(this.lesson.intro);
    this.newRound();
  }
  makeRound(r) {
    const kind = r === 0 ? 'pung' : r === 1 ? 'chow' : pick(['pung', 'chow']);
    let set;
    if (kind === 'chow') {
      const ss = this.suits.filter((s) => this.nums[s].length >= 3), s = pick(ss), ns = this.nums[s];
      const st = ns[0] + rnd(ns[ns.length - 1] - ns[0] - 1); set = [0, 1, 2].map((i) => s + (st + i));
    } else { const c = pick(this.pool); set = [c, c, c]; }
    let pc; do { pc = pick(this.pool); } while (set.includes(pc) || (this.prevPair === pc && Math.random() < .8));
    this.prevPair = pc;
    const hand = [pc, pc, ...set];
    // which tile is missing: rounds 0-1 the last tile of the set, round 2 in the pair, then anywhere
    const miss = r < 2 ? 4 : r === 2 ? 1 : (rnd(2) ? 1 : 2 + rnd(3));
    const ans = hand[miss];
    const n = this.lesson.choices || (r === 0 ? 2 : 3);
    const without = hand.filter((_, i) => i !== miss);
    const ok = (c, cand) => c !== ans && !cand.includes(c) && !isWinHand([...without, c]);
    const cand = [];
    const tryAdd = (list) => { for (const c of shuffle(list)) if (cand.length < n - 1 && ok(c, cand)) cand.push(c); };
    // early: clearly different (other suit); later: closer (same suit, near number, or the other group's tile)
    if (r >= 2 && /^[dbc]/.test(ans)) tryAdd([suitOf(ans) + (numOf(ans) + 1), suitOf(ans) + (numOf(ans) - 1)].filter((c) => this.pool.includes(c)));
    tryAdd(this.pool.filter((c) => suitOf(c) !== suitOf(ans)));
    tryAdd(this.pool);
    return { hand, kind, miss, ans, choices: shuffle([ans, ...cand]) };
  }
  calc() {
    const { W, H } = this.size();
    const line = Math.min((W * 0.95) / 6.75, (H - 50) / 4.3);
    const stack = Math.min((W * 0.95) / 3.75, (H - 50) / 6.9);
    const one = line >= stack;
    return { tw: Math.floor(Math.max(56, Math.min(one ? line : stack, 140))), one };
  }
  layout() {
    if (!this.cur) return;
    const { tw, one } = (this.dim = this.calc());
    const th = Math.round(tw * 1.36), g = Math.round(tw * 0.08);
    this.handEl.style.flexDirection = one ? 'row' : 'column';
    this.handEl.style.gap = Math.round(tw * (one ? 0.2 : 0.42)) + 'px';
    this.handEl.style.marginBottom = Math.round(tw * 0.5) + 'px';
    this.groups.forEach((G) => {
      G.el.style.gap = g + 'px'; G.el.style.padding = `${Math.round(tw * 0.3)}px ${Math.round(tw * 0.16)}px ${Math.round(tw * 0.16)}px`;
      G.label.style.fontSize = Math.round(Math.max(15, tw * 0.24)) + 'px';
    });
    this.plus.style.fontSize = Math.round(tw * 0.4) + 'px'; this.plus.style.display = one ? '' : 'none';
    this.slots.forEach((s) => { s.style.width = tw + 'px'; s.style.height = th + 'px'; });
    if (this.q) this.q.style.fontSize = Math.round(tw * 0.62) + 'px';
    this.cands.style.gap = Math.round(tw * 0.34) + 'px';
    this.root.querySelectorAll('.actb-t').forEach((t) => setW(t, tw));
  }
  newRound() {
    this.busy = false; this.wrong = 0;
    const P = (this.cur = this.makeRound(this.round));
    this.root.innerHTML = '';
    const { tw } = (this.dim = this.calc());
    this.handEl = document.createElement('div'); this.handEl.className = 'act-win-hand';
    this.slots = [];
    const mk = (kind, idx) => {
      const el = document.createElement('div'); el.className = 'act-win-group';
      const label = document.createElement('div'); label.className = 'act-win-label ' + kind;
      label.textContent = kind === 'pair' ? '對子' : kind === 'pung' ? '碰' : '吃'; el.appendChild(label);
      const glow = document.createElement('div'); glow.className = 'act-win-glow'; el.appendChild(glow);
      idx.forEach((i) => {
        const s = document.createElement('div'); s.className = 'actb-slot'; el.appendChild(s); this.slots[i] = s;
        const code = P.hand[i];
        if (i === P.miss) {
          s.classList.add('want'); this.q = document.createElement('div'); this.q.className = 'actb-q'; this.q.textContent = '?'; s.appendChild(this.q);
        } else {
          s.classList.add('filled'); const t = tile(this.app, code, tw); s.appendChild(t);
          t.animate([{ transform: 'translateY(-50px) scale(.6)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 380, delay: 80 + i * 100, easing: 'cubic-bezier(.3,1.5,.5,1)', fill: 'backwards' });
          this.on(t, 'pointerdown', () => { if (this.busy) return; hop(t); this.app.sayTile(code); this.kick(); });
        }
      });
      this.on(label, 'pointerdown', () => { if (this.busy) return; sfx(this.app, 'tap'); this.app.say(kind); this.flash(G); this.kick(); });
      const G = { el, label, glow, kind, idx };
      return G;
    };
    this.groups = [mk('pair', [0, 1]), mk(P.kind, [2, 3, 4])];
    this.handEl.appendChild(this.groups[0].el);
    this.plus = document.createElement('div'); this.plus.className = 'act-win-plus'; this.plus.textContent = '+'; this.handEl.appendChild(this.plus);
    this.handEl.appendChild(this.groups[1].el);
    this.root.appendChild(this.handEl);
    this.cands = document.createElement('div'); this.cands.className = 'actb-cands';
    P.choices.forEach((code, i) => {
      const t = tile(this.app, code, tw, { cls: 'drag' }); this.cands.appendChild(t);
      t.animate([{ transform: 'translateY(80px) scale(.5)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 420, delay: 550 + i * 120, easing: 'cubic-bezier(.3,1.5,.5,1)', fill: 'backwards' });
      draggable(this, t, {
        canDrag: () => !this.busy,
        onStart: () => sfx(this.app, ['slide', 'pick']),
        onTap: (el) => this.choose(el, false),
        onDrop: (x, y, el) => {
          if (hit(this.slots[P.miss], x, y, Math.round(tw * 0.35)) || hit(this.handEl, x, y, 0)) return this.choose(el, true);
          sfx(this.app, 'bounce'); return false;
        },
      });
    });
    this.root.appendChild(this.cands);
    this.layout();
    this.later(() => sfx(this.app, ['slide', 'whoosh']), 150);
    this.kick();
  }
  flash(G) { G.el.classList.add('lit'); this.later(() => G.el.classList.remove('lit'), 700); G.idx.forEach((i, k) => { const t = this.slots[i].querySelector('.actb-t:not(.ghost)'); if (t) this.later(() => hop(t, 16), k * 80); }); }
  choose(el, dropped) {
    if (this.busy) return false;
    const P = this.cur, code = el.dataset.code;
    if (code !== P.ans) {
      this.wrong++; this.app.sayTile(code); sfx(this.app, 'nope');
      this.later(() => wiggle(el), dropped ? 340 : 0);
      // show which group is not finished yet
      const G = this.groups.find((g) => g.idx.includes(P.miss)); this.later(() => this.flash(G), 400);
      if (this.wrong === 2) this.later(() => this.showGhost(), 650); else this.later(() => this.app.say(this.wrong > 2 ? 'almost' : 'again'), 900);
      return false;
    }
    this.busy = true;
    const s = this.slots[P.miss];
    s.classList.remove('want'); s.classList.add('filled'); if (this.q) this.q.remove(); const g = s.querySelector('.ghost'); if (g) g.remove();
    el.classList.remove('drag');
    const fd = dropped ? 220 : 380; flyInto(el, s, { dur: fd });
    sfx(this.app, ['pick', 'tap']);
    this.later(() => {
      sfx(this.app, ['clack', 'snap']);
      [...this.cands.children].forEach((t) => t.animate([{ opacity: 1 }, { opacity: 0, transform: 'translateY(30px) scale(.8)' }], { duration: 300, fill: 'forwards' }));
      this.celebrate();
    }, fd + 20);
    return true;
  }
  showGhost() {
    const P = this.cur, s = this.slots[P.miss];
    if (this.busy || s.querySelector('.ghost')) return;
    if (this.q) this.q.style.display = 'none';
    const g = tile(this.app, P.ans, this.dim.tw, { cls: 'ghost' }); s.appendChild(g);
    g.animate([{ opacity: 0 }, { opacity: .38 }], { duration: 500 });
    this.app.say('almost');
    const right = [...this.cands.children].find((t) => t.dataset.code === P.ans); if (right) pulse(right);
  }
  idleHint() {
    const P = this.cur; if (!P) return;
    pulse(this.slots[P.miss]); this.app.say('w_missing');
  }
  celebrate() {
    const tilesOf = (G) => G.idx.map((i) => this.slots[i].querySelector('.actb-t:not(.ghost)')).filter(Boolean);
    const groupStep = (G) => ({ key: G.kind, fn: () => {
      G.el.classList.add('lit'); sfx(this.app, [G.kind === 'pair' ? 'match' : G.kind, 'match']);
      tilesOf(G).forEach((t, k) => this.later(() => { hop(t, 22, 380); sfx(this.app, ['clack', 'tap'], { seed: k + 1 }); }, k * 90));
    } });
    sayChain(this, [groupStep(this.groups[0]), groupStep(this.groups[1]), { key: 'win', fn: () => this.huMoment() }], () => {
      this.later(() => this.starMoment(() => this.next()), 900);
    }, 150);
  }
  huMoment() {
    sfx(this.app, ['win', 'done']);
    const r = this.stage.getBoundingClientRect(), b = this.handEl.getBoundingClientRect();
    const all = this.slots.map((s) => s.querySelector('.actb-t:not(.ghost)')).filter(Boolean);
    all.forEach((t, i) => this.later(() => {
      t.classList.add('glow');
      t.animate([{ transform: 'none' }, { transform: 'translateY(-26px) rotateY(180deg) scale(1.1)', offset: .5 }, { transform: 'rotateY(360deg)' }], { duration: 620, easing: 'ease-in-out' });
    }, i * 90));
    this.groups.forEach((G) => { G.el.classList.add('lit'); G.glow.animate([{ opacity: 0 }, { opacity: 1 }, { opacity: .3 }], { duration: 1600, fill: 'forwards' }); });
    this.word('胡啦！', { x: r.width / 2, y: b.top - r.top + b.height / 2, size: Math.round(Math.min(r.width * 0.26, this.dim.tw * 1.3)), dur: 2000 });
    confetti(this.fx, r.width, r.height, 70);
    firecrackers(this.fx, r.width, r.height, this.app);
    this.later(() => sfx(this.app, 'cheer'), 300);
  }
  next() {
    if (this.round >= this.lesson.rounds) { this.finale(); return; }
    const a = this.root.animate([{ opacity: 1 }, { opacity: 0, transform: 'scale(.96)' }], { duration: 260, fill: 'forwards' });
    this.later(() => { a.cancel(); this.newRound(); }, 280);
  }
}
