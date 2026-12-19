// kit-a: shared helpers for the same / pairs / pung activities (activity agent A).
// Base class handles: play layer, timers/listeners cleanup, first-pointer-only input, tile wrappers, FLIP flights,
// little effects (wiggle, hop, squash, sparkles, confetti), progress pips, round stars and the final celebration.
import * as ENGINE from '../../engine.js';
import { CSS } from './style.js';

let cssDone = false;
function injectCSS() {
  if (cssDone && document.getElementById('ka-style')) return;
  const s = document.createElement('style'); s.id = 'ka-style'; s.textContent = CSS; document.head.appendChild(s); cssDone = true;
}
export const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
export const pick = (a) => a[(Math.random() * a.length) | 0];
export const RATIO = 1.36;
// how different two tiles look: other suit = very different, same suit = numeric distance
export function tileDist(a, b) {
  if (a === b) return 0;
  if (a[0] !== b[0]) return 10 + Math.abs((+a.slice(1) || 5) - (+b.slice(1) || 5));
  return Math.abs(+a.slice(1) - +b.slice(1));
}
// distractors for `target` from `pool`: k codes; ease 0 = most different, 1 = most similar (with a little randomness)
export function distractors(target, pool, k, ease) {
  const cands = shuffle([...new Set(pool)].filter((c) => c !== target));
  cands.sort((x, y) => tileDist(y, target) - tileDist(x, target)); // far first (stable after shuffle -> ties random)
  if (ease > 0.5) cands.reverse();
  const out = cands.slice(0, k);
  while (out.length < k && cands.length) out.push(pick(cands));
  return out;
}

const known = (() => { try { return new Set(ENGINE.SFX_NAMES || []); } catch (e) { return new Set(); } })();
const FALLBACK = { clack: 'snap', slide: 'whoosh' };

export class KitActivity {
  constructor(stage, app, lesson) {
    this.stage = stage; this.app = app; this.lesson = lesson;
    this.timers = new Set(); this.offs = []; this.dead = false; this.pointerId = null; this.busy = false;
    this.round = 0;
  }
  // ---------- lifecycle
  setup(kind) {
    injectCSS();
    this.layer = document.createElement('div'); this.layer.className = 'ka-layer ka-' + kind;
    this.stage.appendChild(this.layer);
    this.fx = document.createElement('div'); this.fx.className = 'ka-fx'; this.stage.appendChild(this.fx);
    this.pips = document.createElement('div'); this.pips.className = 'ka-pips';
    for (let i = 0; i < this.lesson.rounds; i++) { const p = document.createElement('div'); p.className = 'ka-pip'; p.innerHTML = '<span>★</span>'; this.pips.appendChild(p); }
    this.stage.appendChild(this.pips);
    let rt = null;
    this.on(window, 'resize', () => { clearTimeout(rt); rt = setTimeout(() => !this.dead && this.measure() && this.layout(true), 80); });
    this.on(window, 'orientationchange', () => this.later(() => this.measure() && this.layout(true), 250));
    this.measure();
  }
  measure() {
    const r = this.stage.getBoundingClientRect();
    if (!r.width || !r.height) return false;
    this.W = r.width; this.H = r.height; this.top = 40; // room for the pips
    return true;
  }
  destroy() {
    this.dead = true;
    this.timers.forEach((t) => clearTimeout(t)); this.timers.clear();
    this.offs.forEach((f) => f()); this.offs = [];
    try { this.layer && this.layer.remove(); this.fx && this.fx.remove(); this.pips && this.pips.remove(); this.overlay && this.overlay.remove(); } catch (e) {}
  }
  later(fn, ms) { const t = setTimeout(() => { this.timers.delete(t); if (!this.dead) fn(); }, ms); this.timers.add(t); return t; }
  wait(ms) { return new Promise((res) => this.later(res, ms)); }
  on(el, ev, fn, opt) { el.addEventListener(ev, fn, opt); this.offs.push(() => el.removeEventListener(ev, fn, opt)); }
  // ---------- audio
  sfx(name, opts) { this.app.sfx(known.size && !known.has(name) && FALLBACK[name] ? FALLBACK[name] : name, opts); }
  // say a line; resolves when it ends (or after maxMs, whichever first) — never hangs
  say(key, maxMs = 2600) {
    return new Promise((res) => {
      let done = false; const fin = () => { if (!done) { done = true; res(); } };
      try { this.app.say(key, fin); } catch (e) { fin(); }
      this.later(fin, maxMs);
    });
  }
  sayTile(code, maxMs = 1600) { return this.say('t_' + code, maxMs); }
  // ---------- tiles
  // wrapper (positioned by left/top, centre-anchored via x,y) > .ka-in (effects) > .tile (art)
  makeTile(code, w) {
    const el = document.createElement('div'); el.className = 'ka-t';
    const inn = document.createElement('div'); inn.className = 'ka-in';
    inn.appendChild(this.app.tileEl(code, { width: Math.round(w) }));
    el.appendChild(inn); el.code = code; el.inn = inn;
    this.size(el, w); this.layer.appendChild(el);
    return el;
  }
  size(el, w) { el.w = w; el.style.width = w + 'px'; el.style.height = w * RATIO + 'px'; el.style.setProperty('--w', w + 'px'); }
  place(el, x, y) { el.x = x; el.y = y; el.style.left = x - el.w / 2 + 'px'; el.style.top = y - el.w * RATIO / 2 + 'px'; }
  // FLIP flight to (x,y) (centre), optional new width; arc lifts the path. Resolves on landing.
  fly(el, x, y, { dur = 420, w = el.w, arc = 0.25, easing = 'cubic-bezier(.3,.7,.35,1)' } = {}) {
    const r0 = el.getBoundingClientRect();
    const dx0 = this.dragDX(el), dy0 = this.dragDY(el);
    el.style.transform = '';
    const ox = el.x + dx0, oy = el.y + dy0, ow = el.w;
    this.size(el, w); this.place(el, x, y);
    const s = ow / w, ddx = ox - x, ddy = oy - y;
    const lift = -Math.min(160, Math.hypot(ddx, ddy) * arc);
    const anim = el.animate([
      { transform: `translate(${ddx}px,${ddy}px) scale(${s})` },
      { transform: `translate(${ddx * 0.45}px,${ddy * 0.45 + lift}px) scale(${(s + 1) / 2 * 1.08})`, offset: 0.5 },
      { transform: 'translate(0,0) scale(1)' },
    ], { duration: dur, easing });
    void r0;
    return new Promise((res) => { anim.onfinish = res; anim.oncancel = res; this.later(res, dur + 80); });
  }
  dragDX(el) { return el._dx || 0; } dragDY(el) { return el._dy || 0; }
  setDrag(el, dx, dy) { el._dx = dx; el._dy = dy; el.style.transform = dx || dy ? `translate(${dx}px,${dy}px)` : ''; }
  // ---------- effects (on .ka-in so they never fight positioning)
  fxAnim(el, frames, opts) { try { return el.inn.animate(frames, opts); } catch (e) { return null; } }
  wiggle(el) { this.fxAnim(el, [{ transform: 'rotate(0)' }, { transform: 'rotate(-9deg)' }, { transform: 'rotate(8deg)' }, { transform: 'rotate(-6deg)' }, { transform: 'rotate(4deg)' }, { transform: 'rotate(0)' }], { duration: 420, easing: 'ease-in-out' }); }
  hop(el, n = 2) { this.fxAnim(el, [{ transform: 'translateY(0) scale(1)' }, { transform: 'translateY(-22%) scale(1.06)', offset: 0.3 }, { transform: 'translateY(0) scale(1.08,.92)', offset: 0.55 }, { transform: 'translateY(0) scale(1)' }], { duration: 520, iterations: n, easing: 'ease-out' }); }
  squash(el, delay = 0) { this.fxAnim(el, [{ transform: 'scale(1)' }, { transform: 'scale(1.14,.84)', offset: 0.3 }, { transform: 'scale(.94,1.08)', offset: 0.65 }, { transform: 'scale(1)' }], { duration: 380, delay, easing: 'ease-out' }); }
  bounce(el, delay = 0) { this.fxAnim(el, [{ transform: 'translateY(0)' }, { transform: 'translateY(-28%) rotate(-4deg)', offset: 0.35 }, { transform: 'translateY(0) scale(1.1,.9)', offset: 0.7 }, { transform: 'translateY(0)' }], { duration: 560, delay, easing: 'ease-out' }); }
  lift(el, on) { el.classList.toggle('ka-lift', !!on); }
  sparkle(x, y, n = 10, spread = 90) {
    const cols = ['#ffd84a', '#fff4b0', '#ff8fb1', '#8fe3ff', '#b6ff8f'];
    for (let i = 0; i < n; i++) {
      const s = document.createElement('div'); s.className = 'ka-spark'; s.textContent = i % 3 ? '✦' : '★';
      s.style.left = x + 'px'; s.style.top = y + 'px'; s.style.color = cols[i % cols.length];
      s.style.fontSize = 14 + Math.random() * 18 + 'px';
      this.fx.appendChild(s);
      const a = (i / n) * Math.PI * 2 + Math.random() * 0.5, d = spread * (0.6 + Math.random() * 0.6);
      const an = s.animate([{ transform: 'translate(-50%,-50%) scale(.2)', opacity: 1 },
        { transform: `translate(calc(-50% + ${Math.cos(a) * d}px), calc(-50% + ${Math.sin(a) * d}px)) scale(1) rotate(${Math.random() * 180}deg)`, opacity: 1, offset: 0.6 },
        { transform: `translate(calc(-50% + ${Math.cos(a) * d * 1.15}px), calc(-50% + ${Math.sin(a) * d * 1.15 + 20}px)) scale(.4)`, opacity: 0 }],
        { duration: 700 + Math.random() * 300, easing: 'cubic-bezier(.2,.8,.3,1)' });
      an.onfinish = () => s.remove();
    }
  }
  confetti(n = 40, from = 'top') {
    const cols = ['#ff6b6b', '#ffd84a', '#4ecb71', '#4aa8ff', '#c77dff', '#ff9f43', '#fff'];
    for (let i = 0; i < n; i++) {
      const c = document.createElement('div'); c.className = 'ka-conf';
      c.style.background = cols[i % cols.length];
      const x0 = from === 'top' ? Math.random() * this.W : this.W / 2, y0 = from === 'top' ? -20 : this.H * 0.45;
      c.style.left = x0 + 'px'; c.style.top = y0 + 'px';
      if (i % 3 === 0) c.style.borderRadius = '50%';
      this.fx.appendChild(c);
      const dx = from === 'top' ? (Math.random() - 0.5) * 120 : (Math.random() - 0.5) * this.W * 0.9;
      const dy = from === 'top' ? this.H + 40 : this.H * 0.6 + Math.random() * this.H * 0.2;
      const up = from === 'top' ? 0 : -(this.H * 0.25 + Math.random() * this.H * 0.25);
      const dur = 1400 + Math.random() * 1200;
      const an = c.animate([{ transform: 'translate(0,0) rotate(0)', opacity: 1 },
        { transform: `translate(${dx * 0.5}px,${up}px) rotate(${Math.random() * 360}deg)`, opacity: 1, offset: 0.3 },
        { transform: `translate(${dx}px,${dy}px) rotate(${720 + Math.random() * 360}deg)`, opacity: 0.9 }],
        { duration: dur, delay: from === 'top' ? Math.random() * 600 : 0, easing: 'cubic-bezier(.25,.6,.5,1)', fill: 'backwards' });
      an.onfinish = () => c.remove();
    }
  }
  // ---------- rounds
  async roundStar() {
    const pip = this.pips.children[this.round];
    const cx = this.W / 2, cy = this.H * 0.45;
    const st = document.createElement('div'); st.className = 'ka-bigstar'; st.textContent = '★';
    this.fx.appendChild(st);
    st.style.left = cx + 'px'; st.style.top = cy + 'px';
    this.sfx('twinkle');
    this.sparkle(cx, cy, 14, 120);
    this.confetti(18, 'mid');
    const a1 = st.animate([{ transform: 'translate(-50%,-50%) scale(0) rotate(-90deg)' }, { transform: 'translate(-50%,-50%) scale(1.25) rotate(10deg)', offset: 0.7 }, { transform: 'translate(-50%,-50%) scale(1) rotate(0)' }], { duration: 420, easing: 'ease-out', fill: 'forwards' });
    await new Promise((r) => { a1.onfinish = r; this.later(r, 500); });
    await this.wait(260);
    if (pip) {
      const pr = pip.getBoundingClientRect(), sr = this.stage.getBoundingClientRect();
      const tx = pr.left + pr.width / 2 - sr.left, ty = pr.top + pr.height / 2 - sr.top;
      const a2 = st.animate([{ transform: 'translate(-50%,-50%) scale(1)' }, { transform: `translate(calc(-50% + ${tx - cx}px), calc(-50% + ${ty - cy}px)) scale(.18)` }], { duration: 450, easing: 'cubic-bezier(.5,0,.6,1)', fill: 'forwards' });
      await new Promise((r) => { a2.onfinish = r; this.later(r, 520); });
      pip.classList.add('on'); this.sfx('pop');
    }
    st.remove();
  }
  async finale() {
    this.sfx('done');
    const ov = document.createElement('div'); ov.className = 'ka-final'; this.overlay = ov;
    ov.innerHTML = '<div class="ka-rays"></div><div class="ka-trophy">★</div><div class="ka-cheer">好棒！</div>';
    this.stage.appendChild(ov);
    this.confetti(70, 'top'); this.later(() => this.confetti(50, 'mid'), 700);
    this.later(() => this.sparkle(this.W / 2, this.H * 0.42, 18, 160), 350);
    const minT = this.wait(3200);
    await this.say('all_done', 2600);
    await this.say('wow', 2200);
    await minT;
    let finished = false;
    const fin = () => { if (finished || this.dead) return; finished = true; this.app.done(this.lesson.id); };
    this.on(ov, 'pointerdown', fin);
    this.later(fin, 1200);
  }
  async nextRound() {
    await this.roundStar();
    this.round++;
    if (this.round >= this.lesson.rounds) { this.clearBoard(); await this.finale(); return; }
    await this.clearBoard(true);
    if (!this.dead) this.startRound();
  }
  // fade out all current tiles
  clearBoard(animated) {
    const kids = [...this.layer.children];
    if (!animated) { kids.forEach((k) => k.remove()); return Promise.resolve(); }
    kids.forEach((k, i) => { const a = k.animate([{ opacity: 1, transform: k.style.transform || 'none' }, { opacity: 0, transform: (k.style.transform || '') + ' scale(.6)' }], { duration: 260, delay: i * 20, fill: 'forwards' }); a.onfinish = () => k.remove(); });
    return this.wait(260 + kids.length * 20);
  }
  // ---------- input: first pointer only. handlers: down(el, e), move(e), up(e)
  bindPointer({ down, move, up }) {
    const L = this.layer;
    this.on(L, 'pointerdown', (e) => {
      if (this.pointerId !== null || this.dead) return;
      const t = e.target.closest && e.target.closest('[data-hit]');
      if (!t) return;
      e.preventDefault();
      this.pointerId = e.pointerId;
      try { L.setPointerCapture && L.setPointerCapture(e.pointerId); } catch (er) {}
      down && down(t.hitEl || t, e);
    });
    this.on(L, 'pointermove', (e) => { if (e.pointerId === this.pointerId) move && move(e); });
    const end = (e) => { if (e.pointerId !== this.pointerId) return; this.pointerId = null; up && up(e, e.type === 'pointercancel'); };
    this.on(L, 'pointerup', end); this.on(L, 'pointercancel', end);
  }
  // point in stage coords
  pt(e) { const r = this.stage.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
}
