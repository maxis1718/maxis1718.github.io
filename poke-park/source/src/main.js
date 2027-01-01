// Shell: canvas + integer pixel scaling, input, audio, voice, scene manager, shared chrome (home / sound buttons).
import { createInput } from './core/input.js';
import { createAudio } from './audio/engine.js';
import { initClips, loadClip, playClip, clipReady } from './core/clips.js';
import { voiceAPI } from './core/voice.js';
import { drawIconButton, PAL } from './ui/kit.js';
import { Hub } from './hub.js';
import { ColorGame } from './games/color.js';
import { BallGame } from './games/balls.js';
import { MemoryGame } from './games/memory.js';
import { PuzzleGame } from './games/puzzle.js';
import { BubbleGame } from './games/bubbles.js';
import { SeekGame } from './games/seek.js';
import { AntGame } from './games/ants.js';
import { CareGame } from './games/care.js';
import { ZooGame } from './games/zoo.js';
import { ShapesGame } from './games/shapes.js';

const store = {
  get(k) { try { return localStorage.getItem('pokepark.' + k); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem('pokepark.' + k, String(v)); } catch (e) {} },
};
const canvas = document.getElementById('c');
const ctx = canvas.getContext('2d', { alpha: false });
let audio;
try { audio = createAudio(); } catch (e) { audio = null; }
if (!audio) audio = { unlock() {}, sfx() {}, bgm() {}, setMuted(m) { this.muted = m; }, muted: false, duck() {}, magnet() {}, ctx: null };
audio.setMuted(store.get('muted') === '1');
voiceAPI.setEnabled(!audio.muted);
voiceAPI.setDuck((on) => { try { audio.duck(on); } catch (e) {} });
initClips(audio);

const SCENES = { hub: Hub, color: ColorGame, balls: BallGame, memory: MemoryGame, puzzle: PuzzleGame, bubbles: BubbleGame, seek: SeekGame, ants: AntGame, care: CareGame, zoo: ZooGame, shapes: ShapesGame };

const app = {
  W: 0, H: 0, S: 1, t: 0,
  audio, store,
  scene: null, sceneName: '',
  sfx(name, opts) { try { audio.sfx(name, opts); } catch (e) {} },
  bgm(name) { try { audio.bgm(name); } catch (e) {} },
  // Voice: key 'p:<id>' = "是<名字>！" clip; other keys = voice/<key>.mp3 (see SPEC). Loads on demand, plays when ready
  // (gives up after 1.5 s so a late clip never talks over the next thing). Returns nothing.
  say(key, onend) {
    // voice is off in the park (parents found the TTS voice unpleasant) — sound effects carry the feedback
    if (onend) setTimeout(onend, 400); return;
    if (playClip(key, onend)) return;
    const t0 = performance.now();
    Promise.resolve(loadClip(key)).then(() => {
      if (performance.now() - t0 < 1500) { if (!playClip(key, onend)) onend && onend(); } else onend && onend();
    });
  },
  preload(keys) { for (const k of keys) loadClip(k); },
  go(name, opts) { transition.to = { name, opts }; transition.t = 0; transition.phase = 'out'; },
  home() { this.go('hub'); },
  openGuessGame() { try { window.location.href = '../guess-poke/'; } catch (e) {} },
  openMahjong() { try { window.location.href = '../mahjong-kids/'; } catch (e) {} },
  openBirdie() { try { window.location.href = '../birdie/'; } catch (e) {} },
  // shared chrome rects (buffer px) — games keep these corners free
  chrome: { home: { x: 4, y: 4, w: 26, h: 26 }, mute: { x: 0, y: 4, w: 26, h: 26 } },
  safeTop: 34,
};

const transition = { to: null, t: 0, phase: 'none' };
function setScene(name, opts) {
  try { app.scene && app.scene.exit && app.scene.exit(); } catch (e) {}
  const S = SCENES[name] || Hub;
  app.sceneName = SCENES[name] ? name : 'hub';
  app.scene = new S(app, opts || {});
  app.scene.resize && app.scene.resize(app.W, app.H);
  app.scene.enter && app.scene.enter();
}

let W = 0, H = 0;
function resize() {
  const dpr = window.devicePixelRatio || 1;
  const vw = window.innerWidth, vh = window.innerHeight;
  const dw = Math.round(vw * dpr), dh = Math.round(vh * dpr);
  const portrait = vh >= vw * 1.25;
  let S = portrait ? Math.max(1, Math.round(dw / 272)) : Math.max(1, Math.round(dh / 420));
  W = Math.floor(dw / S); H = Math.floor(dh / S);
  if (portrait && W > 300) { S++; W = Math.floor(dw / S); H = Math.floor(dh / S); }
  canvas.width = W; canvas.height = H;
  canvas.style.width = (W * S) / dpr + 'px';
  canvas.style.height = (H * S) / dpr + 'px';
  ctx.imageSmoothingEnabled = false;
  app.W = W; app.H = H; app.S = S;
  // centre column for wide screens
  app.CW = Math.min(W, Math.round(H * 0.62)); app.x0 = Math.floor((W - app.CW) / 2);
  // chrome sits in the real screen corners (on wide screens too)
  app.chrome.home.x = 4; app.chrome.mute.x = W - 30;
  app.scene && app.scene.resize && app.scene.resize(W, H);
}
window.addEventListener('resize', resize);
window.addEventListener('orientationchange', () => setTimeout(resize, 120));

const toBuffer = (cx, cy) => { const r = canvas.getBoundingClientRect(); return { x: ((cx - r.left) / r.width) * W, y: ((cy - r.top) / r.height) * H }; };
let manual = false;
const pending = [];
const input = createInput(canvas, toBuffer, (kind) => {
  try { audio.unlock(); } catch (e) {}
  if (kind !== 'pointerup-touch') voiceAPI.unlock();
});

// chrome: home = hold 0.6 s (little fingers can't quit by accident); sound toggles on tap
const chrome = { homeHold: 0, homeId: null, muteId: null, mutePress: 0 };
const inR = (r, x, y, pad = 5) => x >= r.x - pad && x <= r.x + r.w + pad && y >= r.y - pad && y <= r.y + r.h + pad;
function filterChrome(evs) {
  const out = [];
  const inGame = app.sceneName !== 'hub';
  for (const e of evs) {
    if (e.t === 'down') {
      if (inGame && inR(app.chrome.home, e.x, e.y)) { chrome.homeId = e.id ?? 'x'; chrome.homeHold = 0; continue; }
      if (inR(app.chrome.mute, e.x, e.y)) { chrome.muteId = e.id ?? 'x'; chrome.mutePress = 1; continue; }
    }
    if ((e.t === 'up' || e.t === 'cancel') && (e.id ?? 'x') === chrome.homeId) {
      chrome.homeId = null; chrome.homeHold = 0;
      // single tap goes home (parents: the hold felt like "not working")
      if (e.t === 'up' && inR(app.chrome.home, e.x, e.y, 10) && transition.phase === 'none') { app.sfx('tap'); app.home(); }
      continue;
    }
    if ((e.t === 'up' || e.t === 'cancel') && (e.id ?? 'x') === chrome.muteId) {
      chrome.muteId = null; chrome.mutePress = 0;
      if (e.t === 'up' && inR(app.chrome.mute, e.x, e.y)) {
        const m = !audio.muted; audio.setMuted(m); voiceAPI.setEnabled(!m); store.set('muted', m ? '1' : '0'); if (!m) app.sfx('tap');
      }
      continue;
    }
    if (e.t === 'move' && (e.id ?? 'x') === chrome.homeId) {
      // finger slid off HOME: cancel the hold (a drag that merely started there must not quit the game)
      if (!inR(app.chrome.home, e.x, e.y, 14)) { chrome.homeId = null; chrome.homeHold = 0; }
      continue;
    }
    if (e.t === 'move' && (e.id ?? 'x') === chrome.muteId) continue;
    out.push(e);
  }
  return out;
}

function update(dt) {
  app.t += dt;
  let evs = filterChrome(input.drain());

  if (transition.phase !== 'none') {
    transition.t += dt;
    if (transition.phase === 'out' && transition.t >= 14) { setScene(transition.to.name, transition.to.opts); transition.phase = 'in'; transition.t = 0; }
    else if (transition.phase === 'in' && transition.t >= 16) transition.phase = 'none';
    evs = []; // no input during transitions
  }
  try { app.scene.update(dt, evs); } catch (e) { console.error(e); }
}
function draw() {
  ctx.imageSmoothingEnabled = false;
  try { app.scene.draw(ctx); } catch (e) { console.error(e); }
  if (app.sceneName !== 'hub') drawIconButton(ctx, app.chrome.home.x, app.chrome.home.y, 26, 'home', { press: chrome.homeId !== null ? 1 : 0 });
  drawIconButton(ctx, app.chrome.mute.x, app.chrome.mute.y, 26, audio.muted ? 'sound_off' : 'sound_on', { press: chrome.mutePress });
  // circle-wipe transition
  if (transition.phase !== 'none') {
    const k = transition.phase === 'out' ? Math.min(1, transition.t / 14) : 1 - Math.min(1, transition.t / 16);
    const R = Math.hypot(W, H) * 0.6 * (1 - k);
    ctx.fillStyle = PAL.ink;
    const cx = W / 2, cy = H / 2;
    for (let y = 0; y < H; y += 2) {
      const dy = y - cy; const half = R > Math.abs(dy) ? Math.sqrt(R * R - dy * dy) : 0;
      const l = Math.round(cx - half), r = Math.round(cx + half);
      if (l > 0) ctx.fillRect(0, y, l, 2);
      if (r < W) ctx.fillRect(r, y, W - r, 2);
      if (half === 0) ctx.fillRect(0, y, W, 2);
    }
  }
}

resize();
setScene('hub');
let last = performance.now();
function frame(now) {
  let dt = (now - last) / (1000 / 60); last = now;
  if (!(dt > 0)) dt = 1; if (dt > 3) dt = 3;
  if (!manual) { update(dt); draw(); }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
document.addEventListener('visibilitychange', () => { try { if (document.hidden) audio.ctx && audio.ctx.suspend(); else audio.ctx && audio.ctx.resume(); } catch (e) {} });

window.__pp = {
  app, input,
  get W() { return W; }, get H() { return H; },
  manual(on) { manual = on; },
  step(n = 1, dt = 1) { for (let i = 0; i < n; i++) update(dt); draw(); },
  go(name, opts) { setScene(name, opts); },
};
