// 找一樣的 — one big glowing target tile; tap the matching tile among 2–3 choices. (activity agent A)
import { KitActivity, RATIO, shuffle, pick, distractors } from './kit-a/kit.js';

export class SameActivity extends KitActivity {
  start() {
    this.setup('same');
    this.layer.classList.add('act-same');
    this.bindPointer({ down: (el) => this.tap(el) });
    this.app.preload(['find_same', 'same_here', 'great', 'yay', 'wow', 'all_done', ...this.lesson.pool.map((c) => 't_' + c)]);
    this.introP = this.say(this.lesson.intro, 4500);
    this.startRound();
  }
  startRound() {
    const L = this.lesson, pool = L.pool, n = L.choices || 2;
    let t; do { t = pick(pool); } while (t === this.last && pool.length > 1);
    this.last = t; this.target = t; this.wrong = 0; this.busy = false;
    const ease = L.rounds > 1 ? this.round / (L.rounds - 1) : 0;
    const codes = shuffle([t, ...distractors(t, pool, n - 1, ease)]);
    this.glow = document.createElement('div'); this.glow.className = 'ka-glow'; this.layer.appendChild(this.glow);
    this.well = document.createElement('div'); this.well.className = 'ka-well'; this.layer.appendChild(this.well);
    this.tEl = this.makeTile(t, 100); this.tEl.dataset.hit = 't';
    this.cEls = codes.map((c) => { const e = this.makeTile(c, 100); e.dataset.hit = 'c'; return e; });
    this.layout();
    // entrance: target drops in, choices pop up one by one
    this.tEl.animate([{ transform: 'translateY(-60px) scale(.6)', opacity: 0 }, { transform: 'translateY(6px) scale(1.04,.96)', opacity: 1, offset: 0.7 }, { transform: 'none' }], { duration: 420, easing: 'ease-out' });
    [this.glow, this.well].forEach((e) => e.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 400 }));
    this.cEls.forEach((e, i) => e.animate([{ transform: 'translateY(40px) scale(.3)', opacity: 0 }, { transform: 'translateY(-8px) scale(1.06)', opacity: 1, offset: 0.7 }, { transform: 'none', opacity: 1 }], { duration: 380, delay: 200 + i * 110, easing: 'ease-out', fill: 'backwards' }));
    this.later(() => this.sfx('pop'), 200);
    (this.round === 0 ? this.introP : this.wait(450)).then(() => { if (!this.busy && !this.dead) this.sayTile(t); });
    this.armIdle();
  }
  layout() {
    if (!this.cEls) return;
    const { W, H } = this, top = this.top, h = H - top, n = this.cEls.length;
    let tw, tx, ty, cw, cy, cx0, gap;
    if (W / H > 1.45) { // side by side (landscape)
      tw = Math.min(W * 0.3, h * 0.62 / RATIO, 220); tx = W * 0.27; ty = top + h * 0.5;
      cw = Math.min((W * 0.58 - 24) / (n + 0.22 * (n - 1)), h * 0.5 / RATIO, 175); gap = cw * 0.22;
      cy = ty; cx0 = W * 0.69 - ((n - 1) * (cw + gap)) / 2;
    } else {
      tw = Math.min(W * 0.46, h * 0.38 / RATIO, 220); tx = W / 2; ty = top + h * 0.29;
      cw = Math.min((W - 28) / (n + 0.2 * (n - 1)), h * 0.29 / RATIO, 175); gap = cw * 0.2;
      cy = top + h * 0.75; cx0 = W / 2 - ((n - 1) * (cw + gap)) / 2;
    }
    this.size(this.tEl, tw); this.place(this.tEl, tx, ty);
    const pad = tw * 0.16, ww = tw + pad * 2, wh = tw * RATIO + pad * 2;
    Object.assign(this.well.style, { left: tx - ww / 2 + 'px', top: ty - wh / 2 + 'px', width: ww + 'px', height: wh + 'px' });
    const gw = tw * 2.1, gh = tw * RATIO * 1.7;
    Object.assign(this.glow.style, { left: tx - gw / 2 + 'px', top: ty - gh / 2 + 'px', width: gw + 'px', height: gh + 'px' });
    this.cEls.forEach((e, i) => { if (e.matched) { this.size(e, tw); this.place(e, tx, ty); } else { this.size(e, cw); this.place(e, cx0 + i * (cw + gap), cy); } });
  }
  armIdle() {
    clearTimeout(this.idleT); this.timers.delete(this.idleT);
    this.idleT = this.later(() => { if (this.busy) return; const c = this.cEls.find((e) => e.code === this.target); if (c) { this.hop(c); this.sfx('bounce'); } this.say('find_same'); this.armIdle(); }, 9000);
  }
  async tap(el) {
    if (this.dead) return;
    if (el === this.tEl) { this.squash(el); this.sfx('tap'); this.sayTile(this.target); this.armIdle(); return; }
    if (this.busy || !this.cEls.includes(el)) return;
    this.armIdle();
    if (el.code === this.target) {
      this.busy = true; el.matched = true; clearTimeout(this.idleT);
      this.sfx('pick'); el.classList.add('ka-top'); el.removeAttribute('data-hit');
      this.lift(el, true);
      await this.wait(120);
      this.lift(el, false);
      await this.fly(el, this.tEl.x, this.tEl.y, { w: this.tEl.w, dur: 480, arc: 0.35 });
      if (this.dead) return;
      this.sfx('clack'); this.squash(el); this.squash(this.tEl);
      this.sparkle(this.tEl.x, this.tEl.y, 14, this.tEl.w * 0.9);
      this.glow.style.animation = 'none'; this.glow.animate([{ transform: 'scale(1)', opacity: 1 }, { transform: 'scale(1.5)', opacity: 0 }], { duration: 600, fill: 'forwards' });
      // the other choices politely fade away
      this.cEls.forEach((c) => { if (c !== el) { c.removeAttribute('data-hit'); c.animate([{ opacity: 1 }, { opacity: 0.25, transform: 'scale(.85)' }], { duration: 300, fill: 'forwards' }); } });
      await this.sayTile(this.target, 1800);
      this.bounce(el);
      await this.say(pick(['great', 'yay', 'great']), 1600);
      await this.nextRound();
    } else {
      this.wrong++;
      this.wiggle(el); this.sfx('nope');
      if (this.wrong >= 2) {
        const c = this.cEls.find((e) => e.code === this.target);
        this.later(() => { this.hop(c); this.sfx('bounce'); this.sparkle(c.x, c.y - c.w * 0.4, 6, c.w * 0.6); }, 300);
        this.say('same_here');
      }
    }
  }
}
