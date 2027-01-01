// 七巧板 character voices: tiny soft WebAudio synths (meow, woof, quack, vroom...). Uses the park's AudioContext,
// honours mute, and stays quiet (the parents asked for a soft mix).
const VOL = 0.16;

function ctxOf(app) {
  try {
    if (!app.audio || app.audio.muted) return null;
    const c = app.audio.ctx; if (!c || c.state !== 'running') return null; return c;
  } catch (e) { return null; }
}
function out(c, t, dur, vol = 1, lp = 3000) {
  const g = c.createGain(), f = c.createBiquadFilter();
  f.type = 'lowpass'; f.frequency.value = lp; f.Q.value = 0.5;
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(VOL * vol, t + 0.02);
  g.gain.setValueAtTime(VOL * vol, t + Math.max(0.03, dur - 0.08)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  g.connect(f); f.connect(c.destination);
  return { g, f };
}
function osc(c, type, t, dur, freqs, vol, lp, vib = 0) {
  const o = c.createOscillator(); o.type = type;
  o.frequency.setValueAtTime(freqs[0][1], t);
  for (const [dt, v] of freqs.slice(1)) o.frequency.exponentialRampToValueAtTime(v, t + dt);
  const { g } = out(c, t, dur, vol, lp);
  if (vib) { const l = c.createOscillator(), lg = c.createGain(); l.frequency.value = 6; lg.gain.value = vib; l.connect(lg); lg.connect(o.frequency); l.start(t); l.stop(t + dur); }
  o.connect(g); o.start(t); o.stop(t + dur + 0.02);
}
let noiseBuf = null;
function noise(c, t, dur, vol, ft, f0, f1, q = 1) {
  if (!noiseBuf || noiseBuf.sampleRate !== c.sampleRate) {
    noiseBuf = c.createBuffer(1, c.sampleRate, c.sampleRate); const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const s = c.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
  const bf = c.createBiquadFilter(); bf.type = ft; bf.Q.value = q; bf.frequency.setValueAtTime(f0, t); bf.frequency.exponentialRampToValueAtTime(f1, t + dur);
  const { g } = out(c, t, dur, vol, 6000);
  s.connect(bf); bf.connect(g); s.start(t); s.stop(t + dur + 0.02);
}

const V = {
  meow(c, t) { osc(c, 'sawtooth', t, 0.62, [[0, 480], [0.16, 820], [0.6, 430]], 0.7, 1500, 12); osc(c, 'sine', t, 0.62, [[0, 960], [0.16, 1640], [0.6, 860]], 0.25, 3000); },
  woof(c, t) { for (const d of [0, 0.22]) { osc(c, 'square', t + d, 0.14, [[0, 230], [0.13, 120]], 0.6, 700); noise(c, t + d, 0.08, 0.4, 'lowpass', 900, 300); } },
  quack(c, t) { for (const d of [0, 0.18]) osc(c, 'square', t + d, 0.13, [[0, 470], [0.12, 360]], 0.45, 1100); },
  boing(c, t) { osc(c, 'sine', t, 0.28, [[0, 220], [0.25, 660]], 0.8, 4000, 20); },
  bloop(c, t) { for (const d of [0, 0.1, 0.22]) osc(c, 'sine', t + d, 0.09, [[0, 320 + d * 900], [0.08, 760 + d * 900]], 0.6, 4000); },
  spout(c, t) { noise(c, t, 0.9, 0.5, 'bandpass', 600, 2400, 0.8); },
  chirp(c, t) { for (const d of [0, 0.11, 0.24]) osc(c, 'sine', t + d, 0.08, [[0, 2100], [0.07, 3200]], 0.35, 6000); },
  trumpet(c, t) { osc(c, 'sawtooth', t, 0.75, [[0, 300], [0.15, 460], [0.7, 380]], 0.6, 1800, 14); osc(c, 'square', t, 0.75, [[0, 302], [0.15, 463], [0.7, 383]], 0.2, 1200); },
  grow(c, t) { osc(c, 'sine', t, 0.5, [[0, 300], [0.45, 900]], 0.5, 4000, 8); },
  beep(c, t) { for (const d of [0, 0.2]) osc(c, 'square', t + d, 0.12, [[0, 660], [0.11, 660]], 0.35, 1800); },
  vroom(c, t) { osc(c, 'sawtooth', t, 1.2, [[0, 55], [0.9, 150], [1.2, 130]], 0.8, 480); osc(c, 'sawtooth', t, 1.2, [[0, 56], [0.9, 152], [1.2, 131]], 0.5, 480); },
  choo(c, t) { for (let i = 0; i < 4; i++) noise(c, t + i * 0.17, 0.12, 0.5, 'bandpass', 1500, 900, 0.7); osc(c, 'sine', t + 0.7, 0.5, [[0, 880], [0.5, 860]], 0.35, 3000); osc(c, 'sine', t + 0.7, 0.5, [[0, 1100], [0.5, 1080]], 0.3, 3000); },
  horn(c, t) { osc(c, 'triangle', t, 0.6, [[0, 220], [0.6, 215]], 0.8, 900); osc(c, 'triangle', t, 0.6, [[0, 277], [0.6, 272]], 0.5, 900); },
  count(c, t) { for (const d of [0, 0.3, 0.6]) osc(c, 'sine', t + d, 0.12, [[0, 880 + d * 300], [0.11, 880 + d * 300]], 0.4, 4000); },
  rocket(c, t) { noise(c, t, 1.4, 0.7, 'bandpass', 300, 2600, 0.6); osc(c, 'sine', t, 1.3, [[0, 200], [1.2, 1200]], 0.3, 3000); },
};

export function shapeVoice(app, name) {
  const c = ctxOf(app); if (!c || !V[name]) return;
  try { V[name](c, c.currentTime + 0.02); } catch (e) {}
}
