// kit-b: shared helpers for chow / group / win (activity agent B).
// Drag/tap, fly (FLIP), sizing, round-progress stars, celebrations, sound fallbacks, timer bookkeeping.
import { SFX_NAMES } from '../../engine.js';
import { KIT_CSS } from './kit.css.js';

let cssDone = false;
export function injectCSS(id, css) {
  if (!cssDone) { cssDone = true; const s = document.createElement('style'); s.id = 'actb-kit-css'; s.textContent = KIT_CSS; document.head.appendChild(s); }
  if (id && !document.getElementById(id)) { const s = document.createElement('style'); s.id = id; s.textContent = css; document.head.appendChild(s); }
}

export const rnd = (n) => Math.floor(Math.random() * n);
export const pick = (a) => a[rnd(a.length)];
export function shuffle(a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; }
export const suitOf = (c) => c[0];
export const numOf = (c) => +c.slice(1);
export const isNum = (c) => /^[dbc][1-9]$/.test(c);

// valid sets / hands (used to make sure distractors never also complete)
export function isPung(t) { return t.length === 3 && t[0] === t[1] && t[1] === t[2]; }
export function isChow(t) {
  if (t.length !== 3 || !t.every(isNum)) return false;
  const s = suitOf(t[0]); if (!t.every((c) => suitOf(c) === s)) return false;
  const n = t.map(numOf).sort((a, b) => a - b); return n[1] === n[0] + 1 && n[2] === n[1] + 1;
}
export function isSet(t) { return isPung(t) || isChow(t); }
export function isWinHand(t) { // 5 tiles: one pair + one set
  for (let i = 0; i < t.length; i++) for (let j = i + 1; j < t.length; j++) {
    if (t[i] !== t[j]) continue;
    const rest = t.filter((_, k) => k !== i && k !== j);
    if (isSet(rest)) return true;
  }
  return false;
}

// sound with graceful fallback to an existing engine sfx
export function sfx(app, names, opts) {
  const list = Array.isArray(names) ? names : [names];
  const n = list.find((x) => SFX_NAMES.includes(x)) || list[list.length - 1];
  app.sfx(n, opts);
}

// say a list of keys one after another (each line waits for the previous; fallback timeout if onend never fires)
export function sayChain(owner, keys, done, gap = 80) {
  let i = 0, alive = true;
  const next = () => {
    if (!alive || owner.dead) return;
    if (i >= keys.length) { done && done(); return; }
    const k = keys[i++]; let fired = false;
    const go = () => { if (fired) return; fired = true; owner.later(next, gap); };
    owner.later(go, 1600);
    k.fn && k.fn();
    if (k.key) owner.app.say(k.key, go); else if (k.tile) owner.app.sayTile(k.tile, go); else owner.later(go, k.wait || 300);
  };
  next();
  return () => { alive = false; };
}

// Base class: timers, listeners, resize
export class Base {
  constructor(stage, app, lesson) {
    this.stage = stage; this.app = app; this.lesson = lesson; this.dead = false;
    this._t = new Set(); this._off = [];
    this.round = 0;
  }
  later(fn, ms) { const id = setTimeout(() => { this._t.delete(id); if (!this.dead) fn(); }, ms); this._t.add(id); return id; }
  clearLater(id) { clearTimeout(id); this._t.delete(id); }
  on(el, ev, fn, o) { el.addEventListener(ev, fn, o); this._off.push(() => el.removeEventListener(ev, fn, o)); }
  initRoot(cls) {
    this.root = document.createElement('div'); this.root.className = 'actb ' + cls; this.stage.appendChild(this.root);
    this.fx = document.createElement('div'); this.fx.className = 'actb-fx'; this.stage.appendChild(this.fx);
    this.dots = document.createElement('div'); this.dots.className = 'actb-dots';
    for (let i = 0; i < this.lesson.rounds; i++) { const d = document.createElement('div'); d.className = 'actb-dot'; d.textContent = '★'; this.dots.appendChild(d); }
    this.stage.appendChild(this.dots);
    let rq = 0;
    this.on(window, 'resize', () => { cancelAnimationFrame(rq); rq = requestAnimationFrame(() => !this.dead && this.layout && this.layout()); });
    this.idle = null;
  }
  size() { const r = this.stage.getBoundingClientRect(); return { W: Math.max(200, r.width), H: Math.max(200, r.height - 30) }; }
  kick() { // reset idle hint timer
    if (this.idle) this.clearLater(this.idle);
    this.idle = this.later(() => { this.idle = null; if (!this.busy && this.idleHint) this.idleHint(); this.kick(); }, 8000);
  }
  destroy() {
    this.dead = true; this._t.forEach(clearTimeout); this._t.clear(); this._off.forEach((f) => f()); this._off = [];
    try { this.fx && this.fx.remove(); this.dots && this.dots.remove(); this.root && this.root.remove(); } catch (e) {}
    endDrag();
  }
  // gold star flies to the progress row, then cb
  starMoment(cb) {
    const d = this.dots.children[this.round]; this.round++;
    const s = this.stage.getBoundingClientRect();
    const star = document.createElement('div'); star.className = 'actb-bigstar'; star.textContent = '★'; this.fx.appendChild(star);
    sfx(this.app, 'twinkle');
    const tr = d ? d.getBoundingClientRect() : { left: s.width / 2, top: 0, width: 0, height: 0 };
    const tx = tr.left + tr.width / 2 - s.left - s.width / 2, ty = tr.top + tr.height / 2 - s.top - s.height / 2;
    const a = star.animate([
      { transform: 'translate(-50%,-50%) scale(.2) rotate(-40deg)', opacity: 0 },
      { transform: 'translate(-50%,-50%) scale(1.25) rotate(10deg)', opacity: 1, offset: .3 },
      { transform: 'translate(-50%,-50%) scale(1) rotate(0)', opacity: 1, offset: .55 },
      { transform: `translate(calc(-50% + ${tx}px), calc(-50% + ${ty}px)) scale(.18) rotate(200deg)`, opacity: 1 },
    ], { duration: 1150, easing: 'ease-in-out', fill: 'forwards' });
    burst(this.fx, s.width / 2, s.height / 2, 14, ['#ffcf4a', '#fff1a8', '#ff9f43']);
    this.later(() => { star.remove(); if (d) { d.classList.add('on'); d.animate([{ transform: 'scale(1.8)' }, { transform: 'scale(1)' }], { duration: 300, easing: 'ease-out' }); } sfx(this.app, 'pop'); this.later(cb, 250); }, 1170);
  }
  // big rule word pop (吃！碰！胡啦！) at a point in the stage (default centre)
  word(text, { x, y, size, dur = 1300 } = {}) {
    const s = this.stage.getBoundingClientRect();
    const w = document.createElement('div'); w.className = 'actb-word'; w.textContent = text;
    w.style.fontSize = (size || Math.round(Math.min(s.width, s.height) * 0.2)) + 'px';
    if (x != null) { w.style.left = x + 'px'; w.style.top = y + 'px'; }
    this.fx.appendChild(w);
    const a = w.animate([
      { transform: 'translate(-50%,-50%) scale(.2) rotate(-14deg)', opacity: 0 },
      { transform: 'translate(-50%,-50%) scale(1.15) rotate(4deg)', opacity: 1, offset: .25 },
      { transform: 'translate(-50%,-50%) scale(1) rotate(0)', opacity: 1, offset: .4 },
      { transform: 'translate(-50%,-50%) scale(1)', opacity: 1, offset: .82 },
      { transform: 'translate(-50%,-62%) scale(.9)', opacity: 0 },
    ], { duration: dur, easing: 'ease-out', fill: 'forwards' });
    a.onfinish = () => w.remove();
    return w;
  }
  // end of lesson: confetti + stars, then app.done
  finale() {
    this.busy = true;
    const o = document.createElement('div'); o.className = 'actb-finale';
    o.innerHTML = '<div class="actb-finale-card"><div class="actb-finale-stars"><span>★</span><span>★</span><span>★</span></div><div class="actb-finale-txt">好棒！</div></div>';
    this.fx.appendChild(o);
    sfx(this.app, 'levelup'); this.later(() => sfx(this.app, 'cheer'), 500);
    this.app.say('all_done');
    const s = this.stage.getBoundingClientRect();
    confetti(this.fx, s.width, s.height, 90);
    this.later(() => burst(this.fx, s.width * .25, s.height * .35, 18), 300);
    this.later(() => burst(this.fx, s.width * .75, s.height * .3, 18), 600);
    this.later(() => this.app.done(this.lesson.id), 3200);
  }
}

// ---------- tiles
export function tile(app, code, w, opts = {}) {
  const wrap = document.createElement('div'); wrap.className = 'actb-t' + (opts.cls ? ' ' + opts.cls : ''); wrap.dataset.code = code;
  const t = app.tileEl(code, { width: w, hint: !!opts.hint });
  wrap.appendChild(t); setW(wrap, w);
  return wrap;
}
export function setW(wrap, w) {
  wrap.style.width = w + 'px'; wrap.style.height = Math.round(w * 1.36) + 'px';
  const t = wrap.firstElementChild; if (t) { t.style.width = w + 'px'; t.style.height = Math.round(w * 1.36) + 'px'; }
}

// ---------- animation helpers
export function wiggle(el) { return el.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-9px) rotate(-5deg)' }, { transform: 'translateX(8px) rotate(4deg)' }, { transform: 'translateX(-5px) rotate(-2deg)' }, { transform: 'translateX(3px)' }, { transform: 'none' }], { duration: 480, easing: 'ease-out' }); }
export function hop(el, h = 24, dur = 380) { return el.animate([{ transform: 'translateY(0) scale(1)' }, { transform: `translateY(${-h}px) scale(1.08)`, offset: .4 }, { transform: 'translateY(0) scale(.97,1.03)', offset: .75 }, { transform: 'none' }], { duration: dur, easing: 'ease-out' }); }
export function pulse(el) { return el.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.1)' }, { transform: 'scale(1)' }, { transform: 'scale(1.1)' }, { transform: 'scale(1)' }], { duration: 1100, easing: 'ease-in-out' }); }
// Move element into newParent (optionally before ref) and animate from where it was (FLIP)
export function flyInto(el, newParent, { before = null, dur = 360, arc = 40 } = {}) {
  const a = el.getBoundingClientRect();
  el.style.transform = ''; el.classList.remove('lift', 'dragging');
  newParent.insertBefore(el, before);
  const b = el.getBoundingClientRect();
  const dx = a.left - b.left + (a.width - b.width) / 2, dy = a.top - b.top + (a.height - b.height) / 2, sc = a.width / (b.width || 1);
  return el.animate([
    { transform: `translate(${dx}px,${dy}px) scale(${sc})` },
    { transform: `translate(${dx * .45}px,${dy * .45 - arc}px) scale(${(sc + 1) / 2 * 1.08})`, offset: .5 },
    { transform: 'none' },
  ], { duration: dur, easing: 'cubic-bezier(.3,.7,.4,1)' });
}
export function centerIn(el, host) { const r = el.getBoundingClientRect(), h = host.getBoundingClientRect(); return { x: r.left + r.width / 2 - h.left, y: r.top + r.height / 2 - h.top }; }

export function burst(host, x, y, n = 12, colors = ['#ff5a5a', '#ffcf4a', '#ffffff', '#ff9f43', '#ff7ab6']) {
  for (let i = 0; i < n; i++) {
    const p = document.createElement('div'); p.className = 'actb-spark';
    const c = colors[i % colors.length]; p.style.background = c; p.style.boxShadow = `0 0 8px ${c}`;
    p.style.left = x + 'px'; p.style.top = y + 'px'; host.appendChild(p);
    const ang = (i / n) * Math.PI * 2 + Math.random() * .4, r = 50 + Math.random() * 70;
    const an = p.animate([{ transform: 'translate(-50%,-50%) scale(1.2)', opacity: 1 }, { transform: `translate(calc(-50% + ${Math.cos(ang) * r}px), calc(-50% + ${Math.sin(ang) * r}px)) scale(.2)`, opacity: 0 }], { duration: 600 + Math.random() * 300, easing: 'cubic-bezier(.2,.8,.4,1)' });
    an.onfinish = () => p.remove();
  }
}
export function confetti(host, W, H, n = 70) {
  const cols = ['#e8544e', '#ffcf4a', '#3c8ce7', '#2fae66', '#ff7ab6', '#fff7e8', '#ff9f43'];
  for (let i = 0; i < n; i++) {
    const p = document.createElement('div'); p.className = 'actb-conf';
    p.style.background = cols[i % cols.length]; p.style.left = Math.random() * W + 'px';
    const w = 7 + Math.random() * 7; p.style.width = w + 'px'; p.style.height = w * (1.3 + Math.random()) + 'px';
    host.appendChild(p);
    const dx = (Math.random() - .5) * 120, rot = (Math.random() - .5) * 900;
    const an = p.animate([{ transform: 'translate(0,-30px) rotate(0)' }, { transform: `translate(${dx}px, ${H + 60}px) rotate(${rot}deg)` }], { duration: 1800 + Math.random() * 1600, delay: Math.random() * 600, easing: 'cubic-bezier(.25,.4,.6,1)', fill: 'both' });
    an.onfinish = () => p.remove();
  }
}
// red firecrackers popping (胡啦)
export function firecrackers(host, W, H, app) {
  const spots = [[.15, .25], [.85, .22], [.3, .75], [.7, .78], [.5, .15]];
  spots.forEach(([fx, fy], i) => setTimeout(() => {
    if (!host.isConnected) return;
    burst(host, W * fx, H * fy, 16, ['#ff3b30', '#ffcf4a', '#ff9f43', '#fff']);
    sfx(app, ['pop', 'tap']);
  }, 150 + i * 220));
}

// ---------- drag + tap (Pointer Events; only one active pointer at a time across the activity)
let active = null; // {id, el, ...}
export function endDrag() { if (active) { try { active.cancel(); } catch (e) {} active = null; } }
// opts: canDrag() -> bool, onTap(el), onStart(el), onMove(x,y), onDrop(x,y) -> true if consumed (else returns home)
export function draggable(owner, el, opts) {
  const down = (e) => {
    if (active || owner.dead || owner.busy) return;
    if (e.button && e.button !== 0) return;
    if (opts.canDrag && !opts.canDrag(el)) return;
    e.preventDefault();
    const sx = e.clientX, sy = e.clientY; let dragging = false;
    try { el.setPointerCapture(e.pointerId); } catch (err) {}
    const st = { id: e.pointerId, el };
    const move = (ev) => {
      if (ev.pointerId !== st.id) return;
      const dx = ev.clientX - sx, dy = ev.clientY - sy;
      if (!dragging && Math.hypot(dx, dy) > 10) { dragging = true; el.classList.add('dragging'); opts.onStart && opts.onStart(el); }
      if (dragging) { el.style.transform = `translate(${dx}px,${dy}px) scale(1.12)`; opts.onMove && opts.onMove(ev.clientX, ev.clientY); }
    };
    const finish = (ev, cancelled) => {
      if (ev && ev.pointerId !== st.id) return;
      cleanup(); active = null;
      if (owner.dead) return;
      owner.kick && owner.kick();
      if (!dragging) { el.style.transform = ''; if (!cancelled) opts.onTap && opts.onTap(el); return; }
      el.classList.remove('dragging');
      const ok = !cancelled && opts.onDrop && opts.onDrop(ev.clientX, ev.clientY, el);
      if (!ok) home(el);
    };
    const up = (ev) => finish(ev, false), cancel = (ev) => finish(ev, true);
    const cleanup = () => { el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', cancel); el.removeEventListener('lostpointercapture', cancel); };
    st.cancel = () => { cleanup(); el.classList.remove('dragging'); el.style.transform = ''; };
    el.addEventListener('pointermove', move); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', cancel); el.addEventListener('lostpointercapture', cancel);
    active = st;
  };
  owner.on(el, 'pointerdown', down);
}
export function home(el) {
  const cur = el.style.transform; el.style.transform = '';
  if (cur) el.animate([{ transform: cur }, { transform: 'translate(0,0) scale(.96)', offset: .8 }, { transform: 'none' }], { duration: 320, easing: 'cubic-bezier(.3,1.4,.5,1)' });
}
export function hit(el, x, y, pad = 0) { const r = el.getBoundingClientRect(); return x >= r.left - pad && x <= r.right + pad && y >= r.top - pad && y <= r.bottom + pad; }
