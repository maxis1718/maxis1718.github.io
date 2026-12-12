// Pre-rendered voice clips (voice/<key>.mp3), played through Web Audio so they work wherever the sound effects work
// (iOS speechSynthesis is unreliable). Falls back to speech synthesis if a clip is missing.
const bufs = new Map(); // key -> AudioBuffer | Promise | null
let audioRef = null;
export function initClips(audio) { audioRef = audio; }
export function loadClip(key) {
  if (bufs.has(key)) return bufs.get(key);
  const p = (async () => {
    try {
      const ctx = audioRef && audioRef.ctx;
      // 'p:<id>' -> shared Pokémon name clips from the guess-poke game ('是皮卡丘！'); anything else -> our own voice/<key>.mp3
      const url = key.startsWith('p:') ? '../guess-poke/voice/' + key.slice(2) + '.mp3' : 'voice/' + key + '.mp3';
      const r = await fetch(url);
      if (!r.ok) throw new Error(r.status);
      const ab = await r.arrayBuffer();
      const c2 = (audioRef && audioRef.ctx) || ctx;
      if (!c2) { bufs.delete(key); return null; } // no context yet (before first tap): retry later
      const b = await new Promise((res, rej) => { const q = c2.decodeAudioData(ab, res, rej); if (q && q.then) q.then(res, rej); });
      bufs.set(key, b);
      return b;
    } catch (e) { bufs.set(key, null); return null; }
  })();
  bufs.set(key, p);
  return p;
}
export function clipReady(key) { const b = bufs.get(key); return b && typeof b.then !== 'function' ? b : null; }
// returns true if it played
let current = null;
export function stopClip() { if (current) { try { current.onended = null; current.stop(); } catch (e) {} try { audioRef.duck(false); } catch (e) {} current = null; } }
export function playClip(key, onend) {
  const b = clipReady(key);
  const ctx = audioRef && audioRef.ctx;
  if (!b || !ctx) return false;
  if (audioRef.muted) { onend && setTimeout(onend, 300); return true; }
  try {
    if (ctx.state !== 'running') ctx.resume();
    const s = ctx.createBufferSource(); s.buffer = b;
    const g = ctx.createGain(); g.gain.value = 0.75;
    s.connect(g); g.connect(ctx.destination);
    try { audioRef.duck(true); } catch (e) {}
    stopClip(); // one voice at a time: a new line replaces the previous one
    current = s;
    s.onended = () => { if (current === s) current = null; try { audioRef.duck(false); } catch (e) {} onend && onend(); };
    s.start(ctx.currentTime + 0.02);
    return true;
  } catch (e) { return false; }
}
