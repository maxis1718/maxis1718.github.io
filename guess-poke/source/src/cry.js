// Original, procedurally generated "cry" per Pokémon id (seeded): every Pokémon gets its own little chirp
// when it is revealed. Pure Web Audio; respects mute.
let A = null;
export function initCry(audio) { A = audio; }
function rng(seed) { let s = (seed * 2654435761) >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
export function playCry(id, size = 0.5) {
  const ctx = A && A.ctx;
  if (!ctx || A.muted) return;
  try {
    const r = rng(id * 7 + 3);
    const t0 = ctx.currentTime + 0.02;
    // bigger Pokémon -> lower voice; always kept in a cute register
    const base = 420 + r() * 520 - size * 160;
    const types = ['square', 'triangle', 'sawtooth', 'square', 'triangle'];
    const type = types[(r() * types.length) | 0];
    const n = 2 + ((r() * 3) | 0); // syllables
    const out = ctx.createGain(); out.gain.value = type === 'sawtooth' ? 0.06 : type === 'square' ? 0.07 : 0.13;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1800 + r() * 1200; lp.Q.value = 0.7;
    out.connect(lp); lp.connect(ctx.destination);
    let t = t0;
    const shape = r(); // melodic contour family
    for (let i = 0; i < n; i++) {
      const dur = 0.07 + r() * 0.13 + (i === n - 1 ? 0.08 : 0);
      const f0 = base * (shape < 0.33 ? 1 + i * 0.18 : shape < 0.66 ? 1.25 - i * 0.12 : (i % 2 ? 1.3 : 1)) * (0.92 + r() * 0.16);
      const f1 = f0 * (0.7 + r() * 0.9);
      const o = ctx.createOscillator(); o.type = type;
      o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(80, f1), t + dur);
      // vibrato for character
      const lfo = ctx.createOscillator(), lg = ctx.createGain();
      lfo.frequency.value = 14 + r() * 22; lg.gain.value = f0 * (0.015 + r() * 0.04);
      lfo.connect(lg); lg.connect(o.frequency);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(1, t + 0.012);
      g.gain.setValueAtTime(1, t + dur * 0.6); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(out);
      o.start(t); lfo.start(t); o.stop(t + dur + 0.02); lfo.stop(t + dur + 0.02);
      t += dur + 0.02 + r() * 0.05;
    }
  } catch (e) {}
}
