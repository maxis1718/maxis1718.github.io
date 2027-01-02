// 一起畫動物 — pages: home (pick a place, draw alone) · host (big screen) · join · draw. ?r=CODE opens the join page.
import qrcode from 'qrcode-generator';
import jsQR from 'jsqr';
import { createInput } from '../../../poke-park/source/src/core/input.js';
import { createAudio, addSong } from '../../../poke-park/source/src/audio/engine.js';
import { songDino, songPolar, songFarm } from './songs.js';
import { PaintGame } from './paintgame.js';
import { Stage, WORLDS } from './world/stage.js';
import { nickname, bake, Beast, portrait, friendOf, ANIMALS } from './world/beast.js';
import { makeVoices } from './voices.js';
import { createRoom, roomInfo, connect } from './net.js';

const $ = (s) => document.querySelector(s);
const HAB = { sea: 'Ocean', savanna: 'Savanna', dino: 'Dino', polar: 'Snow', farm: 'Farm', city: 'City', space: 'Space' }, HABS = Object.keys(HAB).filter((h) => WORLDS[h]);
const store = { get(k) { try { return localStorage.getItem('drawparty.' + k); } catch (e) { return null; } }, set(k, v) { try { v == null ? localStorage.removeItem('drawparty.' + k) : localStorage.setItem('drawparty.' + k, String(v)); } catch (e) {} } };
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const seed = () => (Math.random() * 2 ** 32) >>> 0;

// ---------- sound ----------
addSong('dino', songDino); addSong('polar', songPolar); addSong('farm', songFarm);
let audio; try { audio = createAudio(); } catch (e) { audio = { unlock() {}, sfx() {}, bgm() {}, setMuted() {}, muted: false }; }
try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) {} // newer iOS: sound also with the ring switch on silent
audio.setMuted(store.get('muted') === '1');
const voices = makeVoices(audio), sfx = (n, o) => { if (n === 'critter' && o && voices.has(o.k)) { voices.play(o.k); return; } try { audio.sfx(n, o); } catch (e) {} }; // vehicles have their own voices, animals use the shared ones
const bgm = (n) => { try { audio.bgm(n); } catch (e) {} };
for (const ev of ['touchend', 'click', 'keydown']) addEventListener(ev, () => { try { audio.unlock(); } catch (e) {} }, { passive: true });
function paintMute() { for (const b of document.querySelectorAll('.mute')) b.classList.toggle('off', audio.muted); }
addEventListener('click', (e) => { const b = e.target.closest('.mute'); if (b) { audio.setMuted(!audio.muted); store.set('muted', audio.muted ? 1 : 0); paintMute(); } else if (e.target.closest('button')) sfx('tap'); });

// ---------- pages ----------
let page = '', cam = null;
function show(name) { page = name; if (name !== 'draw') { document.body.style.background = ''; draw && (draw.bgKey = ''); } document.body.dataset.page = name; stopCtl(); if (name !== 'enter') stopCam(); }
const wait = (on) => { $('#load').hidden = !on; };
let toastT = 0;
function toast(ic, text) { const t = $('#toast'); t.innerHTML = ICON[ic] || ''; if (text) t.append(el('span', '', text)); t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { t.hidden = true; }, 1700); }
// The players are about three years old: pictures and icons speak, words only where a grown-up needs them.
const svg = (d) => `<svg viewBox="0 0 24 24">${d}</svg>`;
const ICON = {
  brush: svg('<path d="M4 20c3 0 5-1 5-4a3 3 0 00-3-2c-2 0-2 2-2 6zM9 14L19 3l2 2-10 11"/>'), go: svg('<path d="M4 12h15M13 6l6 6-6 6"/>'), home: svg('<path d="M4 11l8-7 8 7M6 10v9h12v-9"/>'),
  ok: svg('<circle cx="12" cy="12" r="9.5"/><path d="M7.5 12.5l3 3 6-6.500"/>'),
  again: svg('<path d="M20 12a8 8 0 11-2.5-5.8M20 3v5h-5"/>'),
  wifi: svg('<path d="M3 9.5a13 13 0 0118 0M6.3 13a8.3 8.3 0 0111.4 0M9.5 16.4a3.8 3.8 0 015 0M4 20L20 4"/>'),
};
/** A question. pic = a place: a round window into it (night = the party went to sleep). buttons = [[icon, label, fn, primary, words]] */
function ask(title, buttons, pic, night) {
  const c = $('#ask'), h = c.querySelector('h2'), th = c.querySelector('.pic'); h.textContent = title; h.hidden = !title; th.replaceChildren(); th.hidden = !pic; th.className = 'pic' + (night ? ' night' : '') + (ICON[pic] ? ' sym' : ''); c.classList.toggle('window', !!pic && !ICON[pic]);
  if (ICON[pic]) th.innerHTML = ICON[pic]; else if (pic) th.append(thumb(pic)); if (night) th.insertAdjacentHTML('beforeend', '<svg class="moon" viewBox="0 0 100 100"><path d="M66 62A27 27 0 0140 24a29 29 0 1034 34 27 27 0 01-8 4z" fill="#ffe9a8"/><g fill="#fff"><circle cx="72" cy="24" r="2"/><circle cx="84" cy="42" r="1.500"/><circle cx="24" cy="20" r="1.700"/><circle cx="60" cy="12" r="1.300"/></g></svg>');
  c.querySelector('.row').replaceChildren(...buttons.map(([ic, label, fn, main, words]) => { const b = el('button', (main ? 'main ' : '') + (words ? 'words' : 'big')); b.setAttribute('aria-label', label); if (words) b.textContent = label; else b.innerHTML = ICON[ic]; const go = () => { c.hidden = true; fn && fn(); }; if (words === 'hold') { let t = 0; const off = () => { clearTimeout(t); b.classList.remove('held'); }; b.classList.add('hold'); b.onpointerdown = () => { b.classList.add('held'); t = setTimeout(go, 1300); }; b.onpointerup = b.onpointerleave = b.onpointercancel = off; } else b.onclick = go; return b; })); c.hidden = false;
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
const setUrl = (q) => history.replaceState(null, '', location.pathname + q), cleanUrl = () => setUrl(''); // the address always says which room this screen is in, so a reload comes back to it

// ---------- drawing page shell (pixel canvas) ----------
const canvas = $('#c'), ctx = canvas.getContext('2d', { alpha: false });
const app = { W: 0, H: 0, S: 1, t: 0, audio, store, sfx, bgm() {}, go() {}, chrome: { home: { x: 4, y: 4, w: 26, h: 26 }, mute: { x: 0, y: 4, w: 26, h: 26 } }, safeTop: 34, footer: 70 };
const draw = new PaintGame(app, {
  state: (s) => { document.body.dataset.draw = s; if (s === 'pick') offerMove(); },
  sent: (id, o) => { if (!me.solo) post(id, '-R', o); me.out = { id, o, body: null, baking: bake(o) }; if (me.solo) me.mine.push({ id, o }); },
  flown: () => openMine(),
});
const input = createInput(canvas, (cx, cy) => { const r = canvas.getBoundingClientRect(); return { x: ((cx - r.left) / r.width) * app.W, y: ((cy - r.top) / r.height) * app.H }; }, () => {});
function fit() {
  const dpr = devicePixelRatio || 1, vw = innerWidth, vh = innerHeight, dw = Math.round(vw * dpr), dh = Math.round(vh * dpr), tall = vh >= vw * 1.25;
  let S = Math.max(1, Math.round(tall ? dw / 272 : dh / 420)); if (tall && dw / S > 300) S++;
  app.S = S; app.W = Math.floor(dw / S); app.H = Math.floor(dh / S); canvas.width = app.W; canvas.height = app.H; canvas.style.width = (app.W * S) / dpr + 'px'; canvas.style.height = (app.H * S) / dpr + 'px';
  app.CW = Math.min(app.W, Math.round(app.H * 0.62)); app.x0 = Math.floor((app.W - app.CW) / 2); app.footer = Math.round((108 * dpr) / S); app.safeTop = Math.round((58 * dpr) / S); draw.layout();
}

// ---------- player ----------
// What a child made is never lost to a reload: finished but not yet stored by the room (outbox), and half coloured (wip).
const J = (k) => { try { return JSON.parse(store.get(k)); } catch (e) { return null; } };
const outbox = () => (J('outbox') || []).filter((x) => x.code === me.code), setBox = (l) => store.set('outbox', l.length ? JSON.stringify(l.slice(-20)) : null);
function post(id, side, o) { setBox([...outbox().filter((x) => x.id !== id), { code: me.code, id, side, o }]); }
function stored(id) { setBox(outbox().filter((x) => x.id + x.side !== id)); }
function saveWip() { if (me.solo || page !== 'draw') return; const o = draw.keep(); store.set('wip', o ? JSON.stringify({ code: me.code, o }) : null); }
addEventListener('pagehide', saveWip); document.addEventListener('visibilitychange', () => { if (document.hidden) saveWip(); });
/** one id per phone, so leaving and scanning again is the same child, not one more */
const pid = () => { let v = store.get('pid'); if (!v) store.set('pid', (v = uid())); return v; };
/** never wait forever: no answer in ten seconds -> say so, with a way out */
const patience = (still, retry) => setTimeout(() => { if (!still()) return; wait(false); ask('', [['again', 'Try again', retry, true], ['home', 'Home', home]], 'wifi'); }, 10000);
/** Alone: the place's song. At a party the big screen plays it, so phones start silent, but music can be switched on (playing from far away). */
function music() { const on = me.solo || me.music; $('#note').classList.toggle('off', !on); bgm(on ? WORLDS[me.hab].bgm : null); }
const me = { solo: true, hab: null, music: false, mine: [], net: null, up: false, seed: 0, next: null };
let mine = null; // the phone's own little world (drawing alone)
function enterDraw(hab) { me.hab = hab; me.out = null; bubble(null); show('draw'); document.body.classList.toggle('solo', me.solo); badge(); draw.begin(hab); music(); }
/** In a party: the room's letters stay on screen with a green light (blinking while the line is down). Alone: nothing there. */
function badge() { const b = $('#badge'); b.hidden = me.solo; if (me.solo) return; b.classList.toggle('lost', !me.up); b.classList.toggle('notv', me.up && !me.tv); b.querySelector('b').textContent = me.code; }
function startSolo(hab) { me.solo = true; me.mine = []; me.seed = seed(); enterDraw(hab); }
function world(hab) { // the phone's window into a place; built once, reused
  const key = hab + me.seed; if (mine && mine.key === key) return mine; if (mine) mine.stop();
  mine = new Stage($('#m'), hab, me.seed, { maxPx: 3.3e6, sfx }); mine.key = key; if (me.solo) mine.restore(me.mine.filter((d) => !me.out || d.id !== me.out.id)); return mine;
}
// The finished animal wakes up in its place on this phone. Alone: it stays and lives here. At a party: touch anywhere and it
// sets off that way, out of the phone, and a moment later comes in over the edge of the big screen.
async function openMine() {
  const out = me.out; if (!me.solo && me.next) { me.hab = me.next; me.next = null; } // everybody moved on: it travels to the new place
  bubble(null); show('mine'); document.body.classList.toggle('sending', !me.solo); const st = world(me.hab); st.resize(); $('#m').classList.remove('open'); void $('#m').offsetWidth; $('#m').classList.add('open');
  music();
  let b; try { b = new Beast(out.o, await out.baking, st); } catch (e) { console.error(e); me.solo ? 0 : setOff(1); return; }
  if (page !== 'mine' || me.out !== out) return;
  const d = 1.3; Object.assign(b, { x: 0, d, y: b.floor ? 0 : b.freeY(d, 0.42) }); Object.assign(b, { tx: 0, td: d, ty: b.y, wait: me.solo ? 70 : 1e9, then: null }); b.poke(); b.spin = 0; b.wait = me.solo ? 70 : 1e9;
  if (!me.solo) st.beasts = []; st.beasts.push(b); out.body = b; sfx('critter', { v: b.def.voice, k: b.key }); if (!me.solo) out.auto = setTimeout(() => setOff(Math.random() < 0.5 ? -1 : 1), 9000);
}
function setOff(side, sy) {
  const out = me.out; if (!out || out.off) return; out.off = true; clearTimeout(out.auto); document.body.classList.remove('sending'); sfx(WORLDS[me.hab].enter);
  const b = out.body; if (b) { b.x = side * 0.002; b.wait = 0; b.leave(); if (sy != null && !b.floor) b.ty = Math.max(0.05, ((mine.groundY(b.td) - sy) * b.td) / mine.U); }
  if (me.net) post(out.id, side > 0 ? '-L' : '-R', out.o); if (me.net) me.net.draw(out.id + (side > 0 ? '-L' : '-R'), out.o); else me.mine.push(out); // leaves by the right edge -> arrives from the left
  if (!b) arrived();
}
function arrived() { me.out = null; show('draw'); sfx('twinkle'); draw.begin(me.hab); }
/** A place to go next, floating by while a child is still colouring. Touching it takes the drawing along; nothing is lost. */
function bubble(hab) {
  const b = $('#bubble'); b.hidden = !hab; if (!hab) return; b.replaceChildren(thumb(hab)); const n = draw.L.next, k = app.S / (devicePixelRatio || 1); b.style.top = n.y * k - 14 + 'px'; b.classList.remove('in'); void b.offsetWidth; b.classList.add('in');
}
const over = () => ask('This party is over', [['home', 'Home', home, true]], me.hab || 'sea', true);
async function openJoin(code) {
  setUrl('?r=' + code); show('join'); wait(true); let info;
  try { info = await roomInfo(code); } catch (e) { wait(false); ask('', [['again', 'Try again', () => openJoin(code), true], ['home', 'Home', home]], 'wifi'); return; }
  wait(false);
  if (!info) { if ((J('me') || {}).code === code) store.set('me', null); over(); return; }
  me.code = code; me.hab = info.hab; $('#join .pic').replaceChildren(thumb(info.hab)); 
  const back = J('me'), same = back && back.code === code; me.pid = pid();
  if (same && !back.left) { me.name = back.name; join(); return; } // page was reloaded: go straight back in
  $('#name').value = same ? back.name : nickname(info.hab);
}
function join() {
  me.solo = false; me.music = false; me.up = false; me.next = null; me.mine = []; me.seed = seed(); wait(true); store.set('me', JSON.stringify({ code: me.code, name: me.name })); let first = true, tv = 0;
  if (me.net) me.net.close();
  const late = patience(() => first && me.net, () => openJoin(me.code));
  me.net = connect(me.code, { role: 'player', pid: me.pid, name: me.name }, {
    up() { const back = !me.up && !first; me.up = true; badge(); if (back) toast('ok', 'Back online'); },
    down() { me.up = false; badge(); },
    gone() { clearTimeout(late); me.net = null; wait(false); store.set('me', null); cleanUrl(); if (first) over(); else roomEnded(); },
    msg(d) {
      if (d.t === 'init' || d.t === 'tv') { clearTimeout(tv); const on = d.t === 'init' ? d.tv !== false : d.on; if (on || d.t === 'init') { me.tv = on; badge(); } else tv = setTimeout(() => { me.tv = false; badge(); }, 4000); } // a big screen that only reloads is back before anybody notices
      if (d.t === 'ack' || d.t === 'nope') stored(d.id);
      if (d.t === 'init') { if (first) { first = false; clearTimeout(late); $('#ask').hidden = true; wait(false); enterDraw(d.hab); toast('ok', 'You’re in!'); sfx('twinkle'); for (const x of outbox()) me.net.draw(x.id + x.side, x.o); const w = J('wip'); if (w && w.code === me.code) draw.resume(w.o); store.set('wip', null); } else if (d.hab !== me.hab) moved(d.hab); else me.next = null; }
      if (d.t === 'hab') moved(d.hab);
          },
  });
}
// The big screen went somewhere else. Choosing: one big window to step through. Colouring: a small one floats in, no interruption.
function moved(hab) {
  const closeWindow = () => { const c = $('#ask'); if (c.classList.contains('window') && !c.querySelector('.night')) c.hidden = true; }; // only the place picture, never another question
  if (hab === me.hab) { me.next = null; closeWindow(); bubble(null); return; }
  me.next = hab; sfx('chime');
  if (draw.state === 'pick' && page === 'draw') ask('', [['go', 'Go there', () => offerMove(), true]], hab); else if (draw.state === 'paint') bubble(hab);
}
function offerMove() { if (me.next && !me.solo) { const h = me.next; me.next = null; me.hab = h; bubble(null); const c = $('#ask'); if (c.classList.contains('window')) c.hidden = true; draw.begin(h); music(); } }
// The room is over. The page under the card is untouched: same drawing, same colours.
function roomEnded() {
  const going = page === 'mine'; me.solo = true; me.up = false; me.next = null; me.mine = []; bubble(null); badge(); sfx('done'); document.body.classList.remove('sending');
  if (going && me.out) { clearTimeout(me.out.auto); if (me.out.body && !me.out.off) me.out.body.wait = 60; if (!me.out.off) me.mine.push(me.out); }
  ask('The party is over', [['brush', 'Keep drawing on my own', () => { document.body.classList.add('solo'); music(); if (page === 'draw' && draw.state === 'gone') draw.openPick(); }, true], ['home', 'Home', home]], me.hab, true);
}

// ---------- host ----------
const host = { code: null, net: null, stage: null, started: false };
let lock = null;
async function awake() { try { if (navigator.wakeLock && !lock) { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => { lock = null; }); } } catch (e) {} }
document.addEventListener('visibilitychange', () => { if (!document.hidden && page === 'host') awake(); try { if (document.hidden) audio.ctx.suspend(); else audio.ctx.resume(); } catch (e) {} });
/** the grown-up picks a place: first touch only selects it (named, ticked), the button says what will happen and does it */
function choose(root, word, now, done) {
  const go = $(root + ' .confirm'), box = $(root + ' .places'); let sel = null; go.disabled = true; go.textContent = word[0];
  places(box, (h) => { if (h === now) return; sel = h; sfx('tap'); [...box.children].forEach((b, i) => { b.classList.toggle('sel', HABS[i] === h); b.setAttribute('aria-pressed', HABS[i] === h); }); go.disabled = false; go.textContent = word[1] + HAB[h]; }, now);
  [...box.children].forEach((b, i) => b.append(el('span', '', HAB[HABS[i]] + (HABS[i] === now ? ' · now' : '')))); go.onclick = () => { if (sel) done(sel); };
}
function setup() { show('setup'); choose('#setup', ['Continue', 'Continue with '], null, open); }
async function open(hab) {
  wait(true);
  try { const r = await createRoom(hab); store.set('host', JSON.stringify({ code: r.code, key: r.key })); enterHost(r.code, r.key); }
  catch (e) { wait(false); ask('', [['again', 'Try again', () => open(hab), true], ['home', 'Home', home]], 'wifi'); }
}
function enterHost(code, key) {
  host.code = code; host.started = host.ran = false; $('#start').textContent = 'Start'; setUrl('?h=' + code); wait(true); $('#code').textContent = code; const url = roomUrl(code), q = qrcode(0, 'M'); q.addData(url); q.make();
  const n = q.getModuleCount(); let d = ''; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) d += `M${x} ${y}h1v1h-1z`;
  $('#qr').innerHTML = `<svg viewBox="-3 -3 ${n + 6} ${n + 6}" shape-rendering="crispEdges"><path fill="#fff" d="M-3-3h${n + 6}v${n + 6}h-${n + 6}z"/><path fill="#1f1b18" d="${d}"/></svg>`;
  $('#who').replaceChildren(); host.names = 0; let first = true;
  const late = patience(() => first && host.net, () => { leaveHost(); enterHost(code, key); });
  host.net = connect(code, { role: 'host', key }, {
    up() { $('#off').hidden = true; }, down() { if (!first) $('#off').hidden = false; },
    gone() { clearTimeout(late); store.set('host', null); wait(false); leaveHost(); home(); over(); },
    msg(m) {
      if (m.t === 'init') {
        $('#who').replaceChildren(); host.names = 0; m.players.forEach((p) => addName(p));
        if (first || host.stage.hab !== m.hab) setScene(m); else m.drawings.forEach((x) => host.stage.add(x.id, from(x))); // back online: catch up
        if (first) { first = false; clearTimeout(late); $('#ask').hidden = true; if (m.players.length || m.drawings.length) { host.ran = true; $('#start').textContent = 'Continue'; } show('host'); document.body.classList.remove('started'); wait(false); awake(); if (sess() === code) start(); }
      }
      if (m.t === 'scene') { setScene(m); wait(false); }
      if (m.t === 'join') { addName(m.name); joined(m.name); }
      if (m.t === 'draw') host.stage.add(m.id, from(m));
    },
  });
}
const from = (m) => ({ ...m.o, side: m.id.endsWith('-L') ? -1 : m.id.endsWith('-R') ? 1 : 0 });
function setScene(m) { if (host.stage) host.stage.stop(); document.body.dataset.page = 'host'; host.stage = new Stage($('#s'), m.hab, m.seed, { maxPx: 4.2e6, sfx }); host.stage.restore(m.drawings); bgm(WORLDS[m.hab].bgm); window.__stage = host.stage; }
function addName(n) { host.names++; $('#who').append(el('span', '', n)); $('#count').textContent = host.names; }
/** Somebody came in: their friend pops up with the name, paper streamers fly, and it calls out. */
async function joined(n) {
  const k = friendOf(n, host.stage && host.stage.hab); let pic = null; try { pic = await portrait(k); } catch (e) { console.warn(e); }
  const box = $('#hellos'), t = el('div', 'hello'); if (pic) t.append(pic); t.append(el('span', '', n), el('b', '', '加入了！'));
  for (let i = 0; i < 34; i++) { const p = el('i'), a = Math.random() * 6.283, v = 90 + Math.random() * 230; p.style.cssText = `--x:${Math.cos(a) * v + 70}px;--y:${Math.sin(a) * v * 0.7 - 50}px;--r:${Math.random() * 1400 - 700}deg;background:${['#ff5f5f', '#ffd43b', '#4fb8ff', '#5ad16b', '#ff8fc8', '#a77cff'][i % 6]};width:${7 + Math.random() * 7}px;height:${i % 3 ? 16 : 9}px;${i % 3 ? '' : 'border-radius:50%;'}animation-delay:${Math.random() * 0.12}s`; t.append(p); }
  box.append(t); while (box.children.length > 4) box.firstChild.remove(); sfx('sparkle'); sfx('chime'); setTimeout(() => sfx('critter', { k, v: (ANIMALS[k] || {}).voice }), 350);
  setTimeout(() => t.classList.add('bye'), 4600); setTimeout(() => t.remove(), 5200);
}
const sess = (v) => { try { if (v == null) return sessionStorage.getItem('drawparty.on'); sessionStorage.setItem('drawparty.on', v); } catch (e) {} return null; }; // was this screen already showing the scene before a reload?
function start() { host.started = true; sess(host.code); document.body.classList.add('started'); awake(); if (!host.ran) { host.ran = true; sfx('cheer'); $('#start').textContent = 'Continue'; } const r = document.documentElement; if (r.requestFullscreen && (!navigator.userActivation || navigator.userActivation.isActive) && !document.fullscreenElement) { try { const p = r.requestFullscreen(); p && p.catch(() => {}); } catch (e) {} } peek(); }
let ctlT = 0; const stopCtl = () => { clearTimeout(ctlT); document.body.classList.remove('ctl'); };
function peek() { document.body.classList.add('ctl'); clearTimeout(ctlT); ctlT = setTimeout(stopCtl, 4000); }
function leaveHost() { if (host.net) host.net.close(); host.net = null; if (host.stage) host.stage.stop(); host.stage = null; lock && lock.release().catch(() => {}); document.body.classList.remove('started'); $('#off').hidden = true; if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); }

// ---------- home ----------
function home() {
  cleanUrl(); show('home'); bgm(null); if (me.net) { me.net.close(); me.net = null; } store.set('me', null); if (mine) { mine.stop(); mine = null; }
  places($('#home .places'), startSolo);
}
// Join: point the camera at the big screen's code, or type its five letters.
function stopCam() { if (cam) { cam.on = false; for (const t of cam.stream ? cam.stream.getTracks() : []) t.stop(); cam = null; } }
async function enter(again) {
  show('enter'); $('#letters').value = ''; $('#eye').hidden = true;
  const b = J('me'); if (b && !again) { wait(true); let i = null; try { i = await roomInfo(b.code); } catch (e) {} wait(false); if (page !== 'enter') return; if (i) { ask('', [['', 'Back to the party', () => openJoin(b.code), true, 1], ['', 'Another one', () => enter(true), false, 1]], i.hab); return; } store.set('me', null); }
  if (!navigator.mediaDevices) return; const my = (cam = { on: true }), v = $('#eye video');
  try { my.stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } }); } catch (e) { return; }
  if (!my.on) { my.stream.getTracks().forEach((t) => t.stop()); return; } v.srcObject = my.stream; $('#eye').hidden = false; try { await v.play(); } catch (e) {}
  const c = el('canvas'), g = c.getContext('2d', { willReadFrequently: true });
  const look = () => { if (!my.on) return; const w = v.videoWidth, h = v.videoHeight; if (w) { const k = Math.min(1, 640 / Math.max(w, h)); c.width = w * k; c.height = h * k; g.drawImage(v, 0, 0, c.width, c.height); const q = jsQR(g.getImageData(0, 0, c.width, c.height).data, c.width, c.height, { inversionAttempts: 'dontInvert' }), m = q && /[?&][rh]=([A-Z]{5})\b/i.exec(q.data); if (m) { sfx('twinkle'); openJoin(m[1].toUpperCase()); return; } } setTimeout(look, 160); }; look();
}
/** a new party replaces the old one: its phones are told instead of waiting in an empty room */
function closeRoom(h) { store.set('host', null); const c = connect(h.code, { role: 'host', key: h.key }, { up() { c.send({ t: 'end' }); }, msg() {} }); setTimeout(() => c.close(), 20000); }
async function hostMode() {
  let h = null; try { h = JSON.parse(store.get('host')); } catch (e) {}
  if (!h) { setup(); return; }
  wait(true); let info = null; try { info = await roomInfo(h.code); } catch (e) {} wait(false);
  if (!info) { store.set('host', null); setup(); return; }
  ask('Your party is still on', [['', 'Go back to it', () => enterHost(h.code, h.key), true, 1], ['', 'End it, start new', () => { closeRoom(h); setup(); }, false, 1]], info.hab);
}
const on = (s, f) => { $(s).addEventListener('click', f); };
on('#tv', hostMode); on('#enterb', () => enter()); on('#enter .back', home); $('#letters').addEventListener('input', (e) => { const v = (e.target.value = e.target.value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 5)); if (v.length === 5) typed(v); });
async function typed(v) { const b = $('#letters'); b.blur(); wait(true); let i; try { i = await roomInfo(v); } catch (e) { wait(false); toast('wifi'); return; } wait(false); if (i) { openJoin(v); return; } b.classList.remove('no'); void b.offsetWidth; b.classList.add('no'); sfx('tap'); setTimeout(() => { b.value = ''; b.focus(); }, 700); } // wrong letters: shake, try again
 on('#setup .back', home); on('#join .dice', () => { const a = $('#name').value; let b; do b = nickname(me.hab); while (b === a); $('#name').value = b; });
$('#join form').addEventListener('submit', (e) => { e.preventDefault(); me.name = $('#name').value.trim() || nickname(me.hab); $('#name').blur(); join(); });
on('#prev', () => draw.move(-1)); on('#next', () => draw.move(1)); on('#go', () => draw.choose()); on('#pshare', () => share(roomUrl(me.code)));
on('#out', () => { if (me.solo) home(); else ask('Leave the party?', [['brush', 'Keep drawing', null, true], ['home', 'Leave', () => { const b = J('me'); home(); if (b) store.set('me', JSON.stringify({ ...b, left: 1 })); }]]); });
on('#again', () => { show('draw'); draw.openPick(); }); on('#mhome', home);
$('#m').addEventListener('pointerdown', (e) => { if (!mine) return; if (me.solo) { mine.tap(e.clientX, e.clientY); return; } if (me.out && me.out.body) setOff(e.clientX < innerWidth / 2 ? -1 : 1, (e.clientY / innerHeight) * mine.h); });
on('#note', () => { me.music = !me.music; music(); });
on('#bubble', () => { if (draw.state === 'paint' && draw.touched) draw.release(); else offerMove(); });
on('#start', start); $('#lobby').addEventListener('click', (e) => { if (e.target.id === 'lobby' && host.ran) start(); }); // mid-party the card is only a peek: touch beside it to go on
 on('#hshare', () => share(roomUrl(host.code))); on('#showqr', () => { host.started = false; document.body.classList.remove('started'); });
on('#change', () => { choose('#move', ['Change place', 'Go to '], host.stage.hab, (h) => { $('#move').hidden = true; wait(true); host.net.send({ t: 'hab', hab: h }); setTimeout(() => { if (host.stage && host.stage.hab !== h) { wait(false); toast('wifi'); } }, 7000); }); $('#move').hidden = false; }); on('#move .close', () => { $('#move').hidden = true; });
on('#end', () => ask('End the party?', [['', 'Keep playing', null, true, 1], ['', 'Hold to end', () => { if (!host.net || !$('#off').hidden) { toast('wifi'); return; } host.net.send({ t: 'end' }); store.set('host', null); setTimeout(() => { leaveHost(); home(); }, 300); }, false, 'hold']]));
$('#s').addEventListener('pointerdown', (e) => { if (host.stage && host.started) { host.stage.tap(e.clientX, e.clientY); peek(); } });

// ---------- loop ----------
let rz = 0; addEventListener('resize', () => { clearTimeout(rz); fit(); rz = setTimeout(() => { fit(); if (host.stage) host.stage.resize(); if (mine && page === 'mine') mine.resize(); }, 180); });
// A slower tablet keeps a smooth picture: if frames stay long, draw fewer pixels (never because of one hiccup).
const pace = { sum: 0, n: 0, skip: 90 };
function adapt(st, ms) {
  if (pace.st !== st || ms > 400) { pace.st = st; pace.skip = 90; pace.sum = pace.n = 0; return; }
  if (pace.skip > 0) { pace.skip--; return; } pace.sum += ms; if (++pace.n < 90) return;
  const avg = pace.sum / pace.n; pace.sum = pace.n = 0; if (avg > 30 && st.maxPx > 5e5) { st.maxPx = Math.max(5e5, Math.min(st.maxPx, st.w * st.h) * 0.66); st.resize(); pace.skip = 90; }
}
let last = performance.now();
function frame(now) {
  const ms = now - last;
  const dt = Math.max(0.2, Math.min(4, (now - last) / (1000 / 60))); last = now;
  try {
    if (page === 'host' && host.stage) { host.stage.step(dt); host.stage.draw(); adapt(host.stage, ms); } else if (page === 'mine' && mine) { mine.step(dt); mine.draw(); adapt(mine, ms); if (!me.solo && me.out && me.out.off && me.out.body && me.out.body.gone) arrived(); }
    else if (page === 'draw') { app.t += dt; ctx.imageSmoothingEnabled = false; draw.update(dt, input.drain()); draw.draw(ctx); } else input.drain();
  } catch (e) { console.error(e); }
  requestAnimationFrame(frame);
}
fit(); paintMute(); requestAnimationFrame(frame); window.__dp = { app, draw, input, me, host, get mine() { return mine; } };
const code = (new URLSearchParams(location.search).get('r') || '').toUpperCase();
if (/^[A-Z]{5}$/.test(code)) openJoin(code); else boot();
async function boot() {
  const h = J('host'), p = J('me'), at = (new URLSearchParams(location.search).get('h') || '').toUpperCase();
  if (/^[A-Z]{5}$/.test(at)) { if (h && h.code === at) enterHost(h.code, h.key); else openJoin(at); return; } // the big screen was reloaded: same room, same animals
  home(); if (p) store.set('me', JSON.stringify(p)); if (!p || p.left) return; // opened fresh while still in a party: offer the way back instead of looking like it
  let info; try { info = await roomInfo(p.code); } catch (e) { return; } if (!info) { store.set('me', null); return; }
  if (page === 'home' && $('#ask').hidden) { me.hab = info.hab; ask('Back to the party?', [['go', 'Back to the party', () => openJoin(p.code), true], ['home', 'Home', () => store.set('me', null)]], info.hab); }
}
