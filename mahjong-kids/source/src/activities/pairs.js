// 對子 — all tiles face up; tap one, then its twin -> the pair slides into the tray. (activity agent A)
import { KitActivity, RATIO, shuffle, pick } from './kit-a/kit.js';

export class PairsActivity extends KitActivity {
  start() {
    this.setup('pairs');
    this.layer.classList.add('act-pairs');
    this.bindPointer({ down: (el) => this.tap(el) });
    this.app.preload(['find_pair', 'pair', 'great', 'yay', 'wow', 'all_done', ...this.lesson.pool.map((c) => 't_' + c)]);
    this.introP = this.say(this.lesson.intro, 4500);
    this.startRound();
  }
  startRound() {
    const L = this.lesson, p = (L.pairs && L.pairs[this.round]) || 2;
    const codes = this.pickCodes(L.pool, p);
    this.sel = null; this.wrong = 0; this.busy = false; this.matched = 0; this.p = p;
    this.boxes = codes.map(() => { const b = document.createElement('div'); b.className = 'ka-pairbox'; this.layer.appendChild(b); return b; });
    this.tiles = shuffle([...codes, ...codes]).map((c, i) => { const e = this.makeTile(c, 100); e.dataset.hit = '1'; e.slot = i; return e; });
    this.layout();
    this.tiles.forEach((e, i) => e.animate([{ transform: 'scale(.2) rotate(-12deg)', opacity: 0 }, { transform: 'scale(1.08)', opacity: 1, offset: 0.7 }, { transform: 'none', opacity: 1 }], { duration: 360, delay: 60 + i * 70, easing: 'ease-out', fill: 'backwards' }));
    this.tiles.forEach((e, i) => this.later(() => this.sfx('plop', { pitch: i }), 60 + i * 70));
    this.boxes.forEach((b) => b.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 500 }));
    (this.round === 0 ? this.introP : this.wait(500)).then(() => { if (!this.dead && this.matched === 0 && !this.sel) this.say('find_pair'); });
    this.armIdle();
  }
  // distinct codes, early rounds prefer clearly different tiles (mix suits / spread numbers)
  pickCodes(pool, p) {
    const uniq = shuffle([...new Set(pool)]);
    const out = [];
    for (const c of uniq) { if (out.length >= p) break; if (out.every((o) => o[0] !== c[0] || Math.abs(+o.slice(1) - +c.slice(1)) >= 1)) out.push(c); }
    return out.slice(0, p);
  }
  layout() {
    if (!this.tiles) return;
    const { W, H } = this, top = this.top, p = this.p, m = this.tiles.length;
    // tray (bottom)
    const tw = Math.min(118, (W - 24) / (p * 2.36 + (p - 1) * 0.3), H * 0.13 / RATIO * 1.15);
    const bw = tw * 2.36, bh = tw * RATIO + tw * 0.28, bgap = tw * 0.3;
    const trayY = H - 14 - bh / 2;
    const bx0 = W / 2 - ((p - 1) * (bw + bgap)) / 2;
    this.boxPos = this.boxes.map((b, i) => {
      const x = bx0 + i * (bw + bgap);
      Object.assign(b.style, { left: x - bw / 2 + 'px', top: trayY - bh / 2 + 'px', width: bw + 'px', height: bh + 'px' });
      return { x, y: trayY, tw, a: x - tw * 0.56, b: x + tw * 0.56 };
    });
    // grid area
    const AW = W - 16, AT = top + 4, AH = trayY - bh / 2 - 12 - AT;
    let best = null;
    for (let cols = 2; cols <= m; cols++) {
      const rows = Math.ceil(m / cols);
      const w = Math.min(AW / (cols + 0.3 * (cols + 1)), AH / (rows * RATIO + 0.3 * (rows + 1)), 175);
      if (!best || w > best.w + 0.5) best = { cols, rows, w };
    }
    const { cols, rows, w } = best, gap = w * 0.3;
    const gh = rows * w * RATIO + (rows - 1) * gap, gy0 = AT + (AH - gh) / 2 + w * RATIO / 2;
    this.tiles.forEach((e) => {
      if (e.box != null) { const bp = this.boxPos[e.box]; this.size(e, bp.tw); this.place(e, e.side ? bp.b : bp.a, bp.y); return; }
      const r = Math.floor(e.slot / cols), c = e.slot % cols;
      const inRow = Math.min(cols, m - r * cols);
      const x0 = W / 2 - ((inRow - 1) * (w + gap)) / 2;
      this.size(e, w); this.place(e, x0 + c * (w + gap), gy0 + r * (w * RATIO + gap));
    });
  }
  armIdle() {
    clearTimeout(this.idleT); this.timers.delete(this.idleT);
    this.idleT = this.later(() => { this.hintPair(); this.say('find_pair'); this.armIdle(); }, 9000);
  }
  hintPair() {
    const free = this.tiles.filter((e) => e.box == null);
    const a = (this.sel && free.includes(this.sel)) ? this.sel : free[0]; if (!a) return;
    free.filter((e) => e.code === a.code && e !== this.sel).forEach((e, i) => this.later(() => this.hop(e), i * 180));
    this.sfx('bounce');
  }
  async tap(el) {
    if (this.dead || this.busy || el.box != null || !this.tiles.includes(el)) return;
    this.armIdle();
    const s = this.sel;
    if (!s) { this.sel = el; this.lift(el, true); el.classList.add('ka-top'); this.sfx('pick'); this.sayTile(el.code); return; }
    if (s === el) { this.sel = null; this.lift(el, false); el.classList.remove('ka-top'); this.sfx('drop'); return; }
    if (s.code === el.code) {
      this.busy = true; this.sel = null;
      this.lift(el, true); el.classList.add('ka-top'); this.sfx('pick');
      await this.wait(160);
      const bi = this.matched++, bp = this.boxPos[bi];
      s.box = bi; s.side = 0; el.box = bi; el.side = 1;
      s.removeAttribute('data-hit'); el.removeAttribute('data-hit');
      this.lift(s, false); this.lift(el, false);
      this.sfx('whoosh');
      await Promise.all([this.fly(s, bp.a, bp.y, { w: bp.tw, dur: 520 }), this.fly(el, bp.b, bp.y, { w: bp.tw, dur: 560 })]);
      if (this.dead) return;
      s.classList.remove('ka-top'); el.classList.remove('ka-top');
      this.sfx('clack'); this.squash(s); this.squash(el, 40);
      this.sparkle(bp.x, bp.y, 10, bp.tw * 1.2);
      this.boxes[bi].animate([{ transform: 'scale(1)' }, { transform: 'scale(1.08)' }, { transform: 'scale(1)' }], { duration: 320 });
      this.busy = false;
      const last = this.matched >= this.p;
      if (last) this.busy = true;
      await this.say('pair', 1400);
      await this.sayTile(el.code, 1500);
      if (!last || this.dead) return;
      clearTimeout(this.idleT);
      this.tiles.forEach((e, i) => this.bounce(e, i * 60));
      await this.say(pick(['great', 'yay']), 1500);
      await this.nextRound();
    } else {
      this.sel = null;
      this.wiggle(s); this.wiggle(el); this.sfx('nope');
      this.lift(s, false); s.classList.remove('ka-top');
      if (++this.wrong >= 2) { this.wrong = 0; this.later(() => { const free = this.tiles.filter((e) => e.box == null && e.code === s.code); free.forEach((e, i) => this.later(() => this.hop(e), i * 160)); this.sfx('bounce'); }, 450); }
    }
  }
}
