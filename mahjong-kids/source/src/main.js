// Shell: lesson map (hub), activity host, shared app API (voice, sfx, music, progress), chrome buttons.
import { createAudio } from './engine.js';
import { initClips, loadClip, playClip, stopClip } from './clips.js';
import { LESSONS, TILE_NAMES } from './lessons.js';
import { tileEl } from './tiles/tiles.js';
import { ACTIVITIES } from './activities/index.js';

const store = {
  get(k) { try { return localStorage.getItem('mjkids.' + k); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem('mjkids.' + k, String(v)); } catch (e) {} },
};
let audio; try { audio = createAudio(); } catch (e) { audio = null; }
if (!audio) audio = { unlock() {}, sfx() {}, bgm() {}, setMuted(m) { this.muted = m; }, muted: false, duck() {}, ctx: null };
audio.setMuted(store.get('muted') === '1');
initClips(audio);
const unlock = () => { try { audio.unlock(); } catch (e) {} };
['touchend', 'click', 'keydown', 'pointerup'].forEach((t) => window.addEventListener(t, unlock, { passive: true }));
document.addEventListener('gesturestart', (e) => e.preventDefault());
document.addEventListener('visibilitychange', () => { try { if (document.hidden) audio.ctx && audio.ctx.suspend(); else audio.ctx && audio.ctx.resume(); } catch (e) {} });

const root = document.getElementById('app');
const app = {
  store, audio, LESSONS, TILE_NAMES,
  sfx(name, opts) { try { audio.sfx(name, opts); } catch (e) {} },
  bgm(name) { try { audio.bgm(name); } catch (e) {} },
  // voice clip: voice/<key>.mp3 ; tile names: say('t_d1') = 一筒. One line at a time (new replaces old).
  // Voice removed (parents' request): every voice key is turned into a pleasant sound instead.
  // Tiles -> counting plucks (sfx 'tile'), rule words -> their jingles, praise -> sparkle, hints -> soft chime.
  say(key, onend) {
    const MAP = { pair: 'match', pung: 'pung', chow: 'chow', win: 'win', great: 'twinkle', yay: 'twinkle', wow: 'cheer',
      all_done: 'done', again: null, almost: null };
    let name = null, opts, dur = 600;
    if (key.startsWith('t_')) { name = 'tile'; opts = { code: key.slice(2) }; const n = +key.slice(3) || 1; dur = 250 + n * 150; }
    else if (key in MAP) { name = MAP[key]; dur = name === 'win' || name === 'done' || name === 'cheer' ? 1800 : 700; }
    else if (key.startsWith('l_')) { name = 'select'; dur = 700; } // lesson intro: a little "let's go" chime
    else { name = 'twinkle'; dur = 500; } // other prompts (find_same, which_next, ...)
    if (name && !this.audio.muted) this.sfx(name, opts);
    const gen = sayGen;
    if (onend) setTimeout(() => { if (gen === sayGen) onend(); }, dur);
  },
  _sayVoice(key, onend) {
    if (playClip(key, onend)) return;
    const t0 = performance.now(), gen = sayGen;
    Promise.resolve(loadClip(key)).then(() => { if (gen === sayGen && performance.now() - t0 < 1500 && playClip(key, onend)) return; onend && onend(); });
  },
  sayTile(code, onend) { this.say('t_' + code, onend); },
  preload(keys) { keys.forEach((k) => loadClip(k)); },
  stars(lessonId) { return +(store.get('stars.' + lessonId) || 0); },
  // activity calls this when the lesson is finished
  done(lessonId) {
    const s = Math.min(3, this.stars(lessonId) + 1); store.set('stars.' + lessonId, s);
    showHub(LESSONS.findIndex((l) => l.id === lessonId) + 1);
  },
  home() { showHub(); },
  tileEl,
};
window.__mj = { app };

let current = null;
let sayGen = 0;
function clear() { sayGen++; try { stopClip(); } catch (e) {} if (current && current.destroy) { try { current.destroy(); } catch (e) { console.error(e); } } current = null; root.innerHTML = ''; }

function topbar(inLesson) {
  const bar = document.createElement('div'); bar.className = 'topbar';
  const left = document.createElement('div');
  if (inLesson) {
    // home needs a ~0.6 s hold so little fingers don't quit by accident
    const h = document.createElement('div'); h.className = 'iconbtn'; h.innerHTML = '🏠<div class="hold"></div>';
    let t = null, st = 0;
    const bar2 = h.querySelector('.hold');
    const stop = () => { if (t) cancelAnimationFrame(t); t = null; bar2.style.width = '0'; h.classList.remove('down'); };
    h.addEventListener('pointerdown', (e) => { e.preventDefault(); h.classList.add('down'); st = performance.now();
      const tick = () => { const k = (performance.now() - st) / 600; bar2.style.width = Math.min(1, k) * 38 + 'px'; if (k >= 1) { stop(); app.sfx('tap'); app.home(); } else t = requestAnimationFrame(tick); }; tick(); });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach((ev) => h.addEventListener(ev, stop));
    left.appendChild(h);
  }
  bar.appendChild(left);
  const title = document.createElement('div'); title.className = 'toptitle'; bar.appendChild(title);
  const m = document.createElement('div'); m.className = 'iconbtn';
  const upd = () => (m.textContent = audio.muted ? '🔇' : '🔊'); upd();
  m.addEventListener('click', () => { audio.setMuted(!audio.muted); store.set('muted', audio.muted ? '1' : '0'); upd(); if (!audio.muted) app.sfx('tap'); });
  bar.appendChild(m);
  return { bar, title };
}

function showHub(suggest) {
  clear();
  app.bgm('hub');
  const { bar, title } = topbar(false);
  title.innerHTML = '<span class="logo">小小麻將</span>';
  root.appendChild(bar);
  const stage = document.createElement('div'); stage.className = 'stage hub fade-in';
  const grid = document.createElement('div'); grid.className = 'lessons';
  let next = typeof suggest === 'number' ? suggest : LESSONS.findIndex((l) => app.stars(l.id) === 0);
  if (next < 0 || next >= LESSONS.length) next = -1;
  LESSONS.forEach((l, i) => {
    const card = document.createElement('button'); card.className = 'lesson' + (i === next ? ' next' : '');
    const t = tileEl(l.icon, { width: Math.min(72, Math.max(46, Math.round(Math.min(window.innerWidth, window.innerHeight) * 0.075))) }); card.appendChild(t);
    const nm = document.createElement('div'); nm.className = 'lname'; nm.textContent = l.title; card.appendChild(nm);
    const st = document.createElement('div'); st.className = 'lstars'; const s = app.stars(l.id);
    st.textContent = '★★★'.slice(0, s) + '☆☆☆'.slice(0, 3 - s); card.appendChild(st);
    const num = document.createElement('div'); num.className = 'lnum'; num.textContent = i + 1; card.appendChild(num);
    card.addEventListener('click', () => { app.sfx('select'); openLesson(i); });
    grid.appendChild(card);
  });
  stage.appendChild(grid); root.appendChild(stage);
  if (next >= 0) setTimeout(() => { const el = grid.children[next]; el && el.scrollIntoView({ block: 'center', behavior: 'smooth' }); }, 200);
  current = { destroy() {} };
}

function openLesson(i) {
  const lesson = LESSONS[i];
  clear();
  const { bar, title } = topbar(true);
  title.textContent = lesson.title;
  root.appendChild(bar);
  const stage = document.createElement('div'); stage.className = 'stage fade-in'; root.appendChild(stage);
  const A = ACTIVITIES[lesson.activity];
  app.bgm('lesson');
  current = new A(stage, app, lesson);
  try { current.start(); } catch (e) { console.error(e); }
}
window.__mj.openLesson = openLesson; window.__mj.showHub = showHub;
showHub();
