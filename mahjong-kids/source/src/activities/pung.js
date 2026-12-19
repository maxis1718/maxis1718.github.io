// 碰 — a 3-slot tray holds one tile; drag (or tap) the two matching loose tiles in -> 碰！ (activity agent A)
import { KitActivity, RATIO, shuffle, pick, distractors } from './kit-a/kit.js';

const LOOSE = [4, 4, 5, 6, 6, 6];

export class PungActivity extends KitActivity {
  start() {
    this.setup('pung');
    this.layer.classList.add('act-pung');
    this.bindPointer({ down: (el, e) => this.down(el, e), move: (e) => this.move(e), up: (e, cancel) => this.up(e, cancel) });
    this.app.preload(['find_two', 'pung', 'great', 'yay', 'wow', 'all_done', 'same_here', ...this.lesson.pool.map((c) => 't_' + c)]);
    this.introP = this.say(this.lesson.intro, 4500);
    this.startRound();
  }
  startRound() {
    const L = this.lesson, pool = L.pool;
    let t; do { t = pick(pool); } while (t === this.last && pool.length > 1);
    this.last = t; this.target = t; this.filled = 1; this.busy = false; this.wrong = 0; this.drag = null;
    const k = LOOSE[Math.min(this.round, LOOSE.length - 1)];
    const ease = L.rounds > 1 ? this.round / (L.rounds - 1) : 0;
    const codes = shuffle([t, t, ...distractors(t, pool, k - 2, ease)]);
    this.tray = document.createElement('div'); this.tray.className = 'ka-tray'; this.layer.appendChild(this.tray);
    this.slots = [0, 1, 2].map(() => { const s = document.createElement('div'); s.className = 'ka-slot'; this.layer.appendChild(s); return s; });
    this.inTray = [this.makeTile(t, 100)]; this.inTray[0].dataset.hit = 'tray'; this.inTray[0].slotI = 0;
    this.loose = codes.map((c, i) => { const e = this.makeTile(c, 100); e.dataset.hit = '1'; e.home = i; return e; });
    this.layout();
    [this.tray, ...this.slots].forEach((e) => e.animate([{ transform: 'translateY(-30px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 380, easing: 'ease-out' }));
    this.inTray[0].animate([{ transform: 'translateY(-80px) scale(.6)', opacity: 0 }, { transform: 'translateY(4px) scale(1.06,.94)', opacity: 1, offset: 0.75 }, { transform: 'none' }], { duration: 460, delay: 150, easing: 'ease-out', fill: 'backwards' });
    this.later(() => this.sfx('clack'), 500);
    this.loose.forEach((e, i) => e.animate([{ transform: 'translateY(50px) scale(.3)', opacity: 0 }, { transform: 'translateY(-6px) scale(1.06)', opacity: 1, offset: 0.7 }, { transform: 'none', opacity: 1 }], { duration: 360, delay: 380 + i * 80, easing: 'ease-out', fill: 'backwards' }));
    (this.round === 0 ? this.introP : this.wait(700)).then(async () => {
      if (this.dead || this.filled > 1) return;
      await this.sayTile(t, 1500);
      if (!this.dead && this.filled === 1 && !this.drag) this.say('find_two');
    });
    this.armIdle();
  }
  layout() {
    if (!this.loose) return;
    const { W, H } = this, top = this.top, h = H - top - 10, m = this.loose.length;
    const AW = W - 16;
    const s = Math.min((W - 48) / 3.6, h * 0.3 / RATIO, 150), sg = s * 0.16, trayW = 3 * s + 2 * sg + s * 0.4, trayH = s * RATIO + s * 0.36;
    const LH = h - trayH - s * 0.6;
    let best = null;
    for (let cols = 2; cols <= m; cols++) {
      const rows = Math.ceil(m / cols);
      const w = Math.min(AW / (cols + 0.32 * (cols + 1)), LH / (rows * RATIO + 0.32 * (rows + 1)), 160);
      if (!best || w > best.w + 0.5) best = { cols, rows, w };
    }
    const { cols, rows, w } = best, gap = w * 0.32;
    const used = trayH + s * 0.6 + rows * w * RATIO + (rows - 1) * gap;
    const y0 = top + Math.max(6, (h - used) / 2);
    const ty = y0 + trayH / 2;
    Object.assign(this.tray.style, { left: W / 2 - trayW / 2 + 'px', top: ty - trayH / 2 + 'px', width: trayW + 'px', height: trayH + 'px' });
    this.trayRect = { x0: W / 2 - trayW / 2, x1: W / 2 + trayW / 2, y0: ty - trayH / 2, y1: ty + trayH / 2 };
    this.slotPos = this.slots.map((sl, i) => {
      const x = W / 2 + (i - 1) * (s + sg), sw = s + 6, sh = s * RATIO + 6;
      Object.assign(sl.style, { left: x - sw / 2 + 'px', top: ty - sh / 2 + 'px', width: sw + 'px', height: sh + 'px' });
      return { x, y: ty };
    });
    this.inTray.forEach((e) => { this.size(e, s); this.place(e, this.slotPos[e.slotI].x, ty); });
    const gy0 = ty + trayH / 2 + s * 0.6 + w * RATIO / 2;
    this.homes = [];
    for (let i = 0; i < m; i++) {
      const r = Math.floor(i / cols), c = i % cols, inRow = Math.min(cols, m - r * cols);
      const x0 = W / 2 - ((inRow - 1) * (w + gap)) / 2;
      this.homes.push({ x: x0 + c * (w + gap), y: gy0 + r * (w * RATIO + gap) });
    }
    this.w = w;
    this.loose.forEach((e) => { if (e.slotI != null) return; this.size(e, w); this.place(e, this.homes[e.home].x, this.homes[e.home].y); });
  }
  armIdle() {
    clearTimeout(this.idleT); this.timers.delete(this.idleT);
    this.idleT = this.later(() => { if (!this.busy && !this.drag) { this.hintMatches(); this.say('find_two'); } this.armIdle(); }, 9000);
  }
  hintMatches() {
    this.loose.filter((e) => e.slotI == null && e.code === this.target).forEach((e, i) => this.later(() => this.hop(e), i * 180));
    this.sfx('bounce');
  }
  overTray(p) { const r = this.trayRect, m = 36; return p.x > r.x0 - m && p.x < r.x1 + m && p.y > r.y0 - m && p.y < r.y1 + m * 1.4; }
  down(el, e) {
    if (this.dead) return;
    if (el.dataset.hit === 'tray') { if (!this.busy) { this.squash(el); this.sfx('tap'); this.sayTile(el.code); } return; }
    if (this.busy || el.slotI != null || !this.loose.includes(el)) return;
    this.armIdle();
    const p = this.pt(e);
    this.drag = { el, sx: p.x, sy: p.y, moved: false };
    el.classList.add('ka-top'); this.lift(el, true); this.sfx('pick');
  }
  move(e) {
    const d = this.drag; if (!d) return;
    const p = this.pt(e), dx = p.x - d.sx, dy = p.y - d.sy;
    if (!d.moved && Math.hypot(dx, dy) > 10) d.moved = true;
    if (!d.moved) return;
    this.setDrag(d.el, dx, dy);
    const hot = this.overTray({ x: d.el.x + dx, y: d.el.y + dy }) || this.overTray(p);
    if (hot !== d.hot) { d.hot = hot; this.tray.classList.toggle('ka-hot', hot); const sl = this.slots[this.filled]; sl && sl.classList.toggle('ka-hot', hot); }
  }
  up(e, cancel) {
    const d = this.drag; if (!d) return;
    this.drag = null;
    this.tray.classList.remove('ka-hot'); this.slots.forEach((s) => s.classList.remove('ka-hot'));
    const el = d.el; this.lift(el, false);
    if (cancel) return this.goHome(el, false);
    const p = this.pt(e);
    if (!d.moved || this.overTray({ x: el.x + el._dx, y: el.y + el._dy }) || this.overTray(p)) this.toTray(el, d.moved);
    else this.goHome(el, false);
  }
  async goHome(el, nope) {
    if (nope) { this.sfx('slide'); this.later(() => this.sfx('nope'), 120); } else this.sfx('drop');
    el.removeAttribute('data-hit');
    await this.fly(el, this.homes[el.home].x, this.homes[el.home].y, { dur: nope ? 420 : 300, arc: 0.1 });
    if (this.dead) return;
    el.classList.remove('ka-top'); this.setDrag(el, 0, 0); el.dataset.hit = '1';
    if (nope) this.wiggle(el); else this.squash(el);
  }
  async toTray(el, dragged) {
    if (el.code !== this.target) {
      this.wrong++;
      if (dragged) this.goHome(el, true);
      else { el.classList.remove('ka-top'); this.wiggle(el); this.sfx('nope'); }
      if (this.wrong >= 2) { this.wrong = 0; this.later(() => this.hintMatches(), 500); this.say('same_here'); }
      return;
    }
    const i = this.filled++; el.slotI = i; el.removeAttribute('data-hit');
    this.inTray.push(el);
    const sp = this.slotPos[i];
    if (!dragged) this.sfx('whoosh');
    await this.fly(el, sp.x, sp.y, { w: this.inTray[0].w, dur: dragged ? 260 : 460, arc: dragged ? 0.05 : 0.3 });
    if (this.dead) return;
    el.classList.remove('ka-top'); el._dx = el._dy = 0;
    this.sfx('clack'); this.squash(el);
    this.sparkle(sp.x, sp.y, 8, el.w * 0.7);
    if (this.filled < 3) { this.sayTile(el.code); return; }
    // 碰！ — the three knock together
    this.busy = true; clearTimeout(this.idleT);
    this.loose.forEach((e) => { if (e.slotI == null) { e.removeAttribute('data-hit'); e.animate([{ opacity: 1 }, { opacity: 0.3, transform: 'scale(.85)' }], { duration: 350, fill: 'forwards' }); } });
    await this.wait(250);
    const [a, b, c] = [0, 1, 2].map((k) => this.inTray.find((t) => t.slotI === k));
    const g = b.w * 0.14;
    for (let n = 0; n < 3; n++) {
      a.inn.animate([{ transform: 'none' }, { transform: `translateX(${g}px) rotate(4deg)` }, { transform: 'none' }], { duration: 200, easing: 'ease-in-out' });
      c.inn.animate([{ transform: 'none' }, { transform: `translateX(${-g}px) rotate(-4deg)` }, { transform: 'none' }], { duration: 200, easing: 'ease-in-out' });
      b.inn.animate([{ transform: 'none' }, { transform: 'scale(1.05,.95)' }, { transform: 'none' }], { duration: 200 });
      this.later(() => this.sfx('clack', { pitch: n }), 95);
      await this.wait(230);
    }
    if (this.dead) return;
    this.say('pung', 1500);
    [a, b, c].forEach((t, k) => this.bounce(t, k * 90));
    this.tray.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.05)' }, { transform: 'scale(1)' }], { duration: 400, delay: 100 });
    this.sparkle(b.x, b.y, 18, b.w * 1.8);
    await this.wait(1300);
    await this.sayTile(this.target, 1500);
    await this.say(pick(['great', 'yay']), 1500);
    await this.nextRound();
  }
}
