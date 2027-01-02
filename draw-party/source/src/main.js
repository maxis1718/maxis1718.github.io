// 一起畫動物 — pages: home (pick a place, draw alone) · host (big screen) · join · draw. ?r=CODE opens the join page.
import qrcode from 'qrcode-generator';
import { createInput } from '../../../poke-park/source/src/core/input.js';
import { createAudio } from '../../../poke-park/source/src/audio/engine.js';
import { PaintGame } from './paintgame.js';
import { Stage, WORLDS } from './world/stage.js';
import { nickname } from './world/beast.js';
import { createRoom, roomInfo, connect } from './net.js';

const $ = (s) => document.querySelector(s);
const HAB = { sea: 'Ocean', savanna: 'Savanna', city: 'City', space: 'Space' }, HABS = Object.keys(HAB).filter((h) => WORLDS[h]);
const store = { get(k) { try { return localStorage.getItem('drawparty.' + k); } catch (e) { return null; } }, set(k, v) { try { v == null ? localStorage.removeItem('drawparty.' + k) : localStorage.setItem('drawparty.' + k, String(v)); } catch (e) {} } };
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const seed = () => (Math.random() * 2 ** 32) >>> 0;

// ---------- sound ----------
let audio; try { audio = createAudio(); } catch (e) { audio = { unlock() {}, sfx() {}, bgm() {}, setMuted() {}, muted: false }; }
audio.setMuted(store.get('muted') === '1');
const sfx = (n, o) => { try { audio.sfx(n, o); } catch (e) {} };
const bgm = (n) => { try { audio.bgm(n); } catch (e) {} };
for (const ev of ['touchend', 'click', 'keydown']) addEventListener(ev, () => { try { audio.unlock(); } catch (e) {} }, { passive: true });
function paintMute() { for (const b of document.querySelectorAll('.mute')) b.classList.toggle('off', audio.muted); }
addEventListener('click', (e) => { const b = e.target.closest('.mute'); if (b) { audio.setMuted(!audio.muted); store.set('muted', audio.muted ? 1 : 0); paintMute(); } else if (e.target.closest('button')) sfx('tap'); });

// ---------- pages ----------
let page = '';
function show(name) { page = name; document.body.dataset.page = name; stopCtl(); }
const wait = (on) => { $('#load').hidden = !on; };
let toastT = 0;
function toast(ic, text) { const t = $('#toast'); t.innerHTML = ICON[ic] || ''; if (text) t.append(el('span', '', text)); t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { t.hidden = true; }, 1700); }
// The players are about three years old: pictures and icons speak, words only where a grown-up needs them.
const svg = (d) => `<svg viewBox="0 0 24 24">${d}</svg>`;
const ICON = {
  brush: svg('<path d="M4 20c3 0 5-1 5-4a3 3 0 00-3-2c-2 0-2 2-2 6zM9 14L19 3l2 2-10 11"/>'), go: svg('<path d="M4 12h15M13 6l6 6-6 6"/>'), home: svg('<path d="M4 11l8-7 8 7M6 10v9h12v-9"/>'),
  again: svg('<path d="M20 12a8 8 0 11-2.5-5.8M20 3v5h-5"/>'), moon: svg('<rect x="3" y="6" width="18" height="12" rx="2"/><path d="M9 21h6M14.5 14.6a3.4 3.4 0 01-4-5 3.5 3.5 0 104 5z"/>'),
  wifi: svg('<path d="M3 9.5a13 13 0 0118 0M6.3 13a8.3 8.3 0 0111.4 0M9.5 16.4a3.8 3.8 0 015 0M4 20L20 4"/>'), tv: svg('<rect x="3" y="6" width="18" height="12" rx="2"/><path d="M9 21h6M8 3l4 3 4-3M8.5 12l2.5 2.5 4.5-5"/>'), full: svg('<rect x="3" y="6" width="18" height="12" rx="2"/><path d="M9 21h6M9 9.5l6 5M15 9.5l-6 5"/>'),
};
/** one question card. pic = a place, or an icon name. buttons = [[icon, label, fn, primary, words]]; words = show the label */
function ask(title, buttons, pic) {
  const c = $('#ask'), h = c.querySelector('h2'), th = c.querySelector('.pic'); h.textContent = title; h.hidden = !title; th.replaceChildren(); th.hidden = !pic; th.className = 'pic' + (ICON[pic] ? ' sym' : '');
  if (ICON[pic]) th.innerHTML = ICON[pic]; else if (pic) th.append(thumb(pic));
  c.querySelector('.row').replaceChildren(...buttons.map(([ic, label, fn, main, words]) => { const b = el('button', (main ? 'main ' : '') + (words ? 'words' : 'big')); b.setAttribute('aria-label', label); if (words) b.textContent = label; else b.innerHTML = ICON[ic]; b.onclick = () => { c.hidden = true; fn && fn(); }; return b; })); c.hidden = false;
}
const thumbs = new Map();
function thumb(h) { // a real picture of the place, painted once
  const c = el('canvas', 'thumb'); const put = () => { const s = thumbs.get(h); c.width = s.width; c.height = s.height; c.getContext('2d').drawImage(s, 0, 0); };
  if (thumbs.has(h)) put(); else setTimeout(() => { if (!thumbs.has(h)) { const s = el('canvas'); s.style.cssText = 'position:fixed;left:-9999px;top:0;width:640px;height:640px'; document.body.append(s); try { const st = new Stage(s, h, 7, { maxPx: 410000 }); st.step(1); st.draw(); st.stop(); } catch (e) { console.warn(e); } s.remove(); thumbs.set(h, s); } put(); }, 30);
  return c;
}
function places(box, pick, now) { box.replaceChildren(...HABS.map((h) => { const b = el('button', 'place' + (h === now ? ' now' : '')); b.setAttribute('aria-label', HAB[h]); b.append(thumb(h)); b.onclick = () => pick(h); return b; })); }
async function share(url) {
  const d = { title: 'Doodle Party', url };
  if (navigator.share) { try { await navigator.share(d); return; } catch (e) { if (e.name === 'AbortError') return; } }
  try { await navigator.clipboard.writeText(url); toast('', 'Copied'); } catch (e) { prompt('Copy this link', url); }
}
const roomUrl = (code) => location.origin + location.pathname + '?r=' + code;
const cleanUrl = () => history.replaceState(null, '', location.pathname);

// ---------- drawing page shell (pixel canvas) ----------
const canvas = $('#c'), ctx = canvas.getContext('2d', { alpha: false });
const app = { W: 0, H: 0, S: 1, t: 0, audio, store, sfx, bgm() {}, go() {}, chrome: { home: { x: 4, y: 4, w: 26, h: 26 }, mute: { x: 0, y: 4, w: 26, h: 26 } }, safeTop: 34, footer: 70 };
const draw = new PaintGame(app, {
  state: (s) => { document.body.dataset.draw = s; if (s === 'pick') offerMove(); },
  sent: (id, o) => { if (me.solo) { me.mine.push({ id, o }); } else { me.net && me.net.draw(id, o); } },
  flown: () => { if (me.solo) openMine(); else { const ok = me.up; toast(ok ? 'tv' : 'wifi'); sfx('cheer'); setTimeout(() => { if (page === 'draw' && draw.state === 'gone') draw.openPick(); }, 1300); } },
});
const input = createInput(canvas, (cx, cy) => { const r = canvas.getBoundingClientRect(); return { x: ((cx - r.left) / r.width) * app.W, y: ((cy - r.top) / r.height) * app.H }; }, () => {});
function fit() {
  const dpr = devicePixelRatio || 1, vw = innerWidth, vh = innerHeight, dw = Math.round(vw * dpr), dh = Math.round(vh * dpr), tall = vh >= vw * 1.25;
  let S = Math.max(1, Math.round(tall ? dw / 272 : dh / 420)); if (tall && dw / S > 300) S++;
  app.S = S; app.W = Math.floor(dw / S); app.H = Math.floor(dh / S); canvas.width = app.W; canvas.height = app.H; canvas.style.width = (app.W * S) / dpr + 'px'; canvas.style.height = (app.H * S) / dpr + 'px';
  app.CW = Math.min(app.W, Math.round(app.H * 0.62)); app.x0 = Math.floor((app.W - app.CW) / 2); app.footer = Math.round((108 * dpr) / S); app.safeTop = Math.round((58 * dpr) / S); draw.layout();
}

// ---------- player ----------
const me = { solo: true, hab: null, mine: [], net: null, up: false, seed: 0, next: null };
let mine = null; // the phone's own little world (drawing alone)
function enterDraw(hab) { me.hab = hab; show('draw'); document.body.classList.toggle('solo', me.solo); $('#online').hidden = true; draw.begin(hab); }
function startSolo(hab) { me.solo = true; me.mine = []; me.seed = seed(); bgm(WORLDS[hab].bgm); enterDraw(hab); }
function openMine() { // my own animals, in my own place, on this phone
  show('mine'); bgm(WORLDS[me.hab].bgm);
  if (!mine || mine.key !== me.hab + me.seed) { if (mine) mine.stop(); mine = new Stage($('#m'), me.hab, me.seed, { maxPx: 1.1e6, sfx }); mine.key = me.hab + me.seed; mine.restore(me.mine.slice(0, -1).map((d) => ({ ...d }))); }
  mine.resize(); const last = me.mine.at(-1); if (last) mine.add(last.id, last.o);
}
async function openJoin(code) {
  show('join'); wait(true); let info;
  try { info = await roomInfo(code); } catch (e) { wait(false); ask('', [['again', 'Try again', () => openJoin(code), true], ['brush', 'Draw on my own', () => { cleanUrl(); home(); }]], 'wifi'); return; }
  wait(false);
  if (!info) { ask('', [['brush', 'Draw on my own', () => { cleanUrl(); home(); }, true]], 'moon'); return; }
  me.code = code; me.hab = info.hab; $('#join .pic').replaceChildren(thumb(info.hab)); 
  let back = null; try { back = JSON.parse(store.get('me')); } catch (e) {}
  if (back && back.code === code) { me.pid = back.pid; me.name = back.name; join(); return; } // page was reloaded: go straight back in
  me.pid = uid(); $('#name').value = nickname(info.hab);
}
function join() {
  me.solo = false; me.up = false; me.next = null; me.mine = []; wait(true); store.set('me', JSON.stringify({ code: me.code, pid: me.pid, name: me.name })); let first = true;
  if (me.net) me.net.close();
  me.net = connect(me.code, { role: 'player', pid: me.pid, name: me.name }, {
    up() { me.up = true; $('#online').hidden = true; },
    down() { me.up = false; if (!first) $('#online').hidden = false; },
    gone() { me.net = null; wait(false); store.set('me', null); cleanUrl(); if (first) { ask('', [['brush', 'Draw on my own', home, true]], 'moon'); } else roomEnded(); },
    msg(d) {
      if (d.t === 'init') { if (first) { first = false; wait(false); enterDraw(d.hab); } else if (d.hab !== me.hab) moved(d.hab); else me.next = null; }
      if (d.t === 'hab') moved(d.hab);
      if (d.t === 'nope' && d.why === 'full') toast('full');
    },
  });
}
// The big screen went somewhere else. Nobody loses a drawing: finish it first if you like, it will still be sent.
function moved(hab) {
  if (hab === me.hab) { me.next = null; $('#ask').hidden = true; return; }
  me.next = hab; sfx('chime'); const go = () => { me.hab = hab; me.next = null; draw.begin(hab); };
  if (draw.state === 'paint' && draw.touched) ask('', [['brush', 'Finish my drawing first', null, true], ['go', 'Go there now', go]], hab);
  else if (draw.state === 'paint' || draw.state === 'pick') ask('', [['go', 'Go there', go, true]], hab);
}
function offerMove() { if (me.next && !me.solo) { const h = me.next; me.next = null; me.hab = h; draw.begin(h); } }
// The room is over. The page under the card is untouched: same drawing, same colours.
function roomEnded() {
  me.solo = true; me.up = false; me.next = null; me.seed = seed(); me.mine = []; $('#online').hidden = true; sfx('done');
  ask('', [['brush', 'Keep drawing on my own', () => { document.body.classList.add('solo'); bgm(WORLDS[me.hab].bgm); if (draw.state === 'gone') draw.openPick(); }, true], ['home', 'Home', home]], 'moon');
}

// ---------- host ----------
const host = { code: null, net: null, stage: null, started: false };
let lock = null;
async function awake() { try { if (navigator.wakeLock && !lock) { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => { lock = null; }); } } catch (e) {} }
document.addEventListener('visibilitychange', () => { if (!document.hidden && page === 'host') awake(); try { if (document.hidden) audio.ctx.suspend(); else audio.ctx.resume(); } catch (e) {} });
function setup() { show('setup'); places($('#setup .places'), open); }
async function open(hab) {
  wait(true);
  try { const r = await createRoom(hab); store.set('host', JSON.stringify({ code: r.code, key: r.key })); enterHost(r.code, r.key); }
  catch (e) { wait(false); ask('', [['again', 'Try again', () => open(hab), true], ['home', 'Home', home]], 'wifi'); }
}
function enterHost(code, key) {
  host.code = code; host.started = false; wait(true); const url = roomUrl(code), q = qrcode(0, 'M'); q.addData(url); q.make();
  const n = q.getModuleCount(); let d = ''; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) d += `M${x} ${y}h1v1h-1z`;
  $('#qr').innerHTML = `<svg viewBox="-3 -3 ${n + 6} ${n + 6}" shape-rendering="crispEdges"><path fill="#fff" d="M-3-3h${n + 6}v${n + 6}h-${n + 6}z"/><path fill="#1f1b18" d="${d}"/></svg>`; $('#url').textContent = url.replace(/^https?:\/\//, '');
  $('#who').replaceChildren(); host.names = 0; let first = true;
  host.net = connect(code, { role: 'host', key }, {
    up() { $('#off').hidden = true; }, down() { if (!first) $('#off').hidden = false; },
    gone() { store.set('host', null); wait(false); leaveHost(); toast('moon'); home(); },
    msg(m) {
      if (m.t === 'init') {
        $('#who').replaceChildren(); host.names = 0; m.players.forEach((p) => addName(p));
        if (first || host.stage.hab !== m.hab) setScene(m); else m.drawings.forEach((x) => host.stage.add(x.id, x.o)); // back online: catch up
        if (first) { first = false; show('host'); document.body.classList.remove('started'); wait(false); awake(); }
      }
      if (m.t === 'scene') { setScene(m); wait(false); }
      if (m.t === 'join') { addName(m.name); joined(m.name); }
      if (m.t === 'draw') host.stage.add(m.id, m.o);
    },
  });
}
function setScene(m) { if (host.stage) host.stage.stop(); document.body.dataset.page = 'host'; host.stage = new Stage($('#s'), m.hab, m.seed, { sfx }); host.stage.restore(m.drawings); bgm(WORLDS[m.hab].bgm); window.__stage = host.stage; }
function addName(n) { host.names++; $('#who').append(el('span', '', n)); $('#count').textContent = host.names; }
function joined(n) { sfx('pop'); const t = el('div', 'hello', n); $('#hellos').append(t); setTimeout(() => t.classList.add('bye'), 4200); setTimeout(() => t.remove(), 4800); }
function start() { host.started = true; document.body.classList.add('started'); sfx('cheer'); awake(); const r = document.documentElement; if (r.requestFullscreen && !document.fullscreenElement) { try { const p = r.requestFullscreen(); p && p.catch(() => {}); } catch (e) {} } peek(); }
let ctlT = 0; const stopCtl = () => { clearTimeout(ctlT); document.body.classList.remove('ctl'); };
function peek() { document.body.classList.add('ctl'); clearTimeout(ctlT); ctlT = setTimeout(stopCtl, 4000); }
function leaveHost() { if (host.net) host.net.close(); host.net = null; if (host.stage) host.stage.stop(); host.stage = null; lock && lock.release().catch(() => {}); document.body.classList.remove('started'); $('#off').hidden = true; if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); }

// ---------- home ----------
function home() {
  show('home'); bgm(null); if (me.net) { me.net.close(); me.net = null; } store.set('me', null); if (mine) { mine.stop(); mine = null; }
  places($('#home .places'), startSolo);
}
async function hostMode() {
  let h = null; try { h = JSON.parse(store.get('host')); } catch (e) {}
  if (!h) { setup(); return; }
  wait(true); let info = null; try { info = await roomInfo(h.code); } catch (e) {} wait(false);
  if (!info) { store.set('host', null); setup(); return; }
  ask('', [['', 'Continue', () => enterHost(h.code, h.key), true, 1], ['', 'New party', setup, false, 1]], info.hab);
}
const on = (s, f) => { $(s).addEventListener('click', f); };
on('#tv', hostMode); on('#setup .back', home); on('#join .dice', () => { const a = $('#name').value; let b; do b = nickname(me.hab); while (b === a); $('#name').value = b; });
$('#join form').addEventListener('submit', (e) => { e.preventDefault(); me.name = $('#name').value.trim() || nickname(me.hab); $('#name').blur(); join(); });
on('#prev', () => draw.move(-1)); on('#next', () => draw.move(1)); on('#go', () => draw.choose()); on('#pshare', () => share(roomUrl(me.code)));
on('#out', () => { if (me.solo) home(); else ask('', [['brush', 'Keep drawing', null, true], ['home', 'Leave', () => { cleanUrl(); home(); }]]); });
on('#again', () => { show('draw'); draw.openPick(); }); on('#mhome', home);
$('#m').addEventListener('pointerdown', (e) => mine && mine.tap(e.clientX, e.clientY));
on('#start', start); on('#hshare', () => share(roomUrl(host.code))); on('#showqr', () => { host.started = false; document.body.classList.remove('started'); });
on('#change', () => { places($('#move .places'), (h) => { $('#move').hidden = true; if (h !== host.stage.hab) { wait(true); host.net.send({ t: 'hab', hab: h }); setTimeout(() => { if (host.stage && host.stage.hab !== h) { wait(false); toast('wifi'); } }, 7000); } }, host.stage.hab); $('#move').hidden = false; }); on('#move .close', () => { $('#move').hidden = true; });
on('#end', () => ask('End the party?', [['', 'Keep playing', null, true, 1], ['', 'End', () => { if (!host.net || !$('#off').hidden) { toast('wifi'); return; } host.net.send({ t: 'end' }); store.set('host', null); setTimeout(() => { leaveHost(); home(); }, 300); }, false, 1]]));
$('#s').addEventListener('pointerdown', (e) => { if (host.stage && host.started) { host.stage.tap(e.clientX, e.clientY); peek(); } });

// ---------- loop ----------
let rz = 0; addEventListener('resize', () => { clearTimeout(rz); fit(); rz = setTimeout(() => { fit(); if (host.stage) host.stage.resize(); if (mine && page === 'mine') mine.resize(); }, 180); });
let last = performance.now();
function frame(now) {
  const dt = Math.max(0.2, Math.min(4, (now - last) / (1000 / 60))); last = now;
  try {
    if (page === 'host' && host.stage) { host.stage.step(dt); host.stage.draw(); } else if (page === 'mine' && mine) { mine.step(dt); mine.draw(); }
    else if (page === 'draw') { app.t += dt; ctx.imageSmoothingEnabled = false; draw.update(dt, input.drain()); draw.draw(ctx); } else input.drain();
  } catch (e) { console.error(e); }
  requestAnimationFrame(frame);
}
fit(); paintMute(); requestAnimationFrame(frame); window.__dp = { app, draw, input, me, host, get mine() { return mine; } };
const code = (new URLSearchParams(location.search).get('r') || '').toUpperCase();
if (/^[A-Z]{5}$/.test(code)) openJoin(code); else home();
