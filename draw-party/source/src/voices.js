// What each vehicle sounds like. Small recipes on WebAudio: o = pitched tone, n = filtered noise. Times in seconds.
export function makeVoices(audio) {
  let ctx, bus, buf;
  const ready = () => { if (!audio.ctx) return false; if (ctx !== audio.ctx) { ctx = audio.ctx; bus = ctx.createGain(); bus.gain.value = 0.38; const lim = ctx.createDynamicsCompressor(); bus.connect(lim); lim.connect(ctx.destination); buf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); const d = buf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } return true; };
  const env = (t, dur, v, a = 0.02, r = 0.08) => { const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.setValueAtTime(v, t + Math.max(a, dur - r)); g.gain.linearRampToValueAtTime(0, t + dur); return g; };
  const curve = (p, t, pts) => { p.setValueAtTime(pts[0][1], t + pts[0][0]); for (const [dt, v] of pts.slice(1)) p.linearRampToValueAtTime(v, t + dt); };
  /** tone: f = Hz or [[dt, Hz], ...]; lp softens it; am = [rate, depth] chops it; vib = [rate, Hz] */
  const o = (at, dur, f, v, type = 'triangle', { lp = 0, a, r, am, vib } = {}) => {
    const t = ctx.currentTime + 0.02 + at, s = ctx.createOscillator(), g = env(t, dur, v, a, r); s.type = type; typeof f === 'number' ? s.frequency.setValueAtTime(f, t) : curve(s.frequency, t, f); let out = s; if (lp) { const q = ctx.createBiquadFilter(); q.frequency.value = lp; out.connect(q); out = q; }
    if (vib) { const l = ctx.createOscillator(), k = ctx.createGain(); l.frequency.value = vib[0]; k.gain.value = vib[1]; l.connect(k); k.connect(s.frequency); l.start(t); l.stop(t + dur); } out.connect(g); chop(g, t, dur, am); s.start(t); s.stop(t + dur + 0.02); };
  const chop = (g, t, dur, am) => { if (!am) { g.connect(bus); return; } const m = ctx.createGain(), l = ctx.createOscillator(), k = ctx.createGain(); m.gain.value = 1 - am[1] / 2; typeof am[0] === 'number' ? (l.frequency.value = am[0]) : curve(l.frequency, t, am[0]); k.gain.value = am[1] / 2; l.connect(k); k.connect(m.gain); l.start(t); l.stop(t + dur); g.connect(m); m.connect(bus); };
  const n = (at, dur, f, v, q = 0.8, { type = 'bandpass', a, r, am } = {}) => { const t = ctx.currentTime + 0.02 + at, s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = env(t, dur, v, a, r); s.buffer = buf; s.loop = true; b.type = type; b.Q.value = q; typeof f === 'number' ? (b.frequency.value = f) : curve(b.frequency, t, f); s.connect(b); b.connect(g); chop(g, t, dur, am); s.start(t, Math.random()); s.stop(t + dur + 0.02); };
  const beep = (at, d = 0.13, a = 440, b = 554) => { o(at, d, a, 0.3, 'square', { lp: 1900, r: 0.03 }); o(at, d, b, 0.24, 'square', { lp: 1900, r: 0.03 }); }; // two-note horn
  const motor = (at, d, f0, f1, v = 0.5) => { o(at, d, [[0, f0], [d * 0.6, f1], [d, f1 * 0.9]], v, 'sawtooth', { lp: 420, r: 0.25 }); o(at, d, [[0, f0 * 1.5], [d * 0.6, f1 * 1.5], [d, f1 * 1.35]], v * 0.4, 'square', { lp: 500, r: 0.25 }); };
  const hiss = (at, d = 0.3, v = 0.3) => n(at, d, [[0, 5200], [d, 2600]], v, 0.6, { a: 0.01, r: d * 0.8 });
  const roar = (at, d, v = 0.9) => { n(at, d, [[0, 180], [d * 0.35, 900], [d, 260]], v, 0.5, { a: 0.12, r: d * 0.5 }); n(at, d, 90, v, 0.7, { type: 'lowpass', a: 0.1, r: d * 0.5 }); };
  const blip = (at, f, v = 0.3, d = 0.09) => o(at, d, f, v, 'sine', { r: 0.05 });
  const V = {
    car() { motor(0, 0.7, 70, 130, 0.35); beep(0.25, 0.12, 523, 659); beep(0.43, 0.2, 523, 659); },
    scooter() { o(0, 1.1, [[0, 120], [0.3, 210], [0.6, 180], [1.1, 250]], 0.34, 'square', { lp: 900, a: 0.03, r: 0.25, am: [27, 0.7] }); beep(0.75, 0.09, 880, 1108); beep(0.9, 0.12, 880, 1108); },
    motorbike() { for (const [t, d] of [[0, 0.38], [0.4, 0.95]]) { o(t, d, [[0, 58], [d * 0.45, t ? 190 : 125], [d, 84]], 0.6, 'sawtooth', { lp: 1000, a: 0.02, r: 0.2, am: [[[0, 16], [d * 0.45, 38], [d, 20]], 0.85] }); n(t, d, [[0, 300], [d * 0.45, 1000], [d, 350]], 0.3, 0.8, { r: 0.2 }); } },
    truck() { motor(0, 0.9, 50, 80); beep(0.2, 0.55, 185, 233); hiss(0.85); },
    bus() { beep(0, 0.16, 330, 415); beep(0.22, 0.3, 330, 415); hiss(0.6, 0.45, 0.35); blip(1.05, 1319); blip(1.2, 1047, 0.3, 0.25); },
    firetruck() { o(0, 1.7, [[0, 420], [0.5, 980], [0.85, 980], [1.3, 440], [1.7, 400]], 0.3, 'sawtooth', { lp: 1700, a: 0.05, r: 0.2 }); beep(0.55, 0.28, 220, 277); beep(0.95, 0.28, 220, 277); },
    police() { for (let i = 0; i < 6; i++) o(i * 0.22, 0.22, [[0, 620], [0.11, 1250], [0.22, 620]], 0.36, 'sawtooth', { lp: 2200, a: 0.01, r: 0.01 }); },
    ambulance() { for (let i = 0; i < 3; i++) { o(i * 0.5, 0.25, 960, 0.3, 'square', { lp: 2000, r: 0.03 }); o(i * 0.5 + 0.25, 0.25, 720, 0.32, 'square', { lp: 2000, r: 0.03 }); } },
    digger() { motor(0, 1.1, 46, 60, 0.45); o(0.15, 0.6, [[0, 300], [0.3, 520], [0.6, 340]], 0.12, 'sawtooth', { lp: 1100 }); n(0.8, 0.35, 700, 0.5, 0.7, { a: 0.01, r: 0.3 }); o(0.78, 0.12, [[0, 190], [0.12, 80]], 0.5); },
    dumper() { for (let i = 0; i < 3; i++) o(i * 0.36, 0.18, 1000, 0.18, 'square', { lp: 2200, r: 0.02 }); motor(0, 1, 44, 58, 0.4); n(0.9, 0.8, [[0, 1200], [0.8, 300]], 0.7, 0.6, { a: 0.05, r: 0.6, am: [23, 0.8] }); },
    mixer() { motor(0, 1.4, 52, 62, 0.35); n(0, 1.4, 900, 0.5, 1.2, { am: [5.5, 1], r: 0.3 }); for (let i = 0; i < 4; i++) blip(0.1 + i * 0.32, 240 + 60 * (i % 2), 0.25, 0.12); },
    train() { const w = (t, d) => { for (const f of [622, 740, 932]) o(t, d, [[0, f * 0.93], [0.08, f], [d, f * 0.97]], 0.16, 'triangle', { a: 0.04, r: 0.12 }); n(t, d, 2600, 0.12, 1); }; w(0, 0.22); w(0.3, 0.6); for (let i = 0; i < 6; i++) n(0.95 + i * 0.17 - i * i * 0.006, 0.12, i % 2 ? 1500 : 900, 0.55, 0.9, { a: 0.01, r: 0.09 }); },
    plane() { o(0, 1.5, [[0, 105], [0.7, 165], [1.5, 120]], 0.4, 'sawtooth', { lp: 900, a: 0.2, r: 0.5, am: [31, 0.6] }); n(0, 1.5, [[0, 500], [0.7, 1400], [1.5, 500]], 0.3, 0.8, { a: 0.3, r: 0.6 }); },
    biplane() { o(0, 1.5, [[0, 62], [0.3, 92], [0.8, 110], [1.5, 84]], 0.55, 'sawtooth', { lp: 1100, a: 0.05, r: 0.4, am: [[[0, 9], [0.5, 19], [1.5, 15]], 1] }); },
    jumbo() { n(0, 1.9, [[0, 350], [0.9, 2400], [1.9, 300]], 0.9, 0.6, { a: 0.6, r: 0.9 }); n(0, 1.9, 160, 0.7, 0.7, { type: 'lowpass', a: 0.5, r: 0.9 }); o(0.1, 1.7, [[0, 900], [0.8, 1700], [1.7, 800]], 0.05, 'sine', { a: 0.5, r: 0.8 }); blip(0, 1319, 0.2, 0.3); blip(0.22, 1047, 0.2, 0.4); },
    heli() { n(0, 1.6, 420, 1.1, 0.7, { a: 0.15, r: 0.4, am: [[[0, 8], [0.5, 13], [1.6, 12]], 1] }); o(0, 1.6, 74, 0.35, 'sawtooth', { lp: 300, a: 0.15, r: 0.4, am: [13, 0.8] }); },
    rocket() { blip(0, 880); blip(0.16, 880); blip(0.32, 1319, 0.3, 0.16); roar(0.42, 1.5); o(0.45, 1.3, [[0, 120], [1.3, 620]], 0.12, 'triangle', { a: 0.2, r: 0.6 }); },
    booster() { roar(0, 1.1); o(0.1, 1, [[0, 700], [1, 180]], 0.14, 'triangle', { r: 0.3 }); o(1.1, 0.16, [[0, 160], [0.16, 60]], 0.7); hiss(1.2, 0.5, 0.4); blip(1.4, 1047, 0.25); blip(1.52, 1568, 0.25, 0.2); },
    shuttle() { roar(0, 1.7, 1); n(0.2, 1.4, [[0, 800], [1.4, 3200]], 0.25, 0.8, { a: 0.3, r: 0.8 }); },
    starship() { o(0, 0.7, [[0, 90], [0.7, 420]], 0.3, 'sawtooth', { lp: 1200, a: 0.1, vib: [9, 14] }); o(0.68, 0.7, [[0, 1700], [0.12, 2400], [0.7, 240]], 0.22, 'triangle', { a: 0.01, r: 0.5 }); n(0.68, 0.8, [[0, 3800], [0.8, 400]], 0.5, 0.7, { a: 0.01, r: 0.7 }); },
    racer() { n(0, 1, [[0, 600], [0.4, 3400], [1, 500]], 0.7, 1.2, { a: 0.25, r: 0.5 }); o(0, 1, [[0, 240], [0.4, 760], [1, 200]], 0.26, 'sawtooth', { lp: 1700, a: 0.1, r: 0.4 }); },
    ufo() { o(0, 1.3, [[0, 480], [0.4, 760], [0.8, 520], [1.3, 900]], 0.3, 'sine', { a: 0.08, r: 0.3, vib: [7.500, 60] }); },
    mothership() { o(0, 1.7, [[0, 150], [1, 210], [1.7, 140]], 0.4, 'triangle', { a: 0.2, r: 0.5, vib: [5, 26] }); [440, 494, 392, 196, 294].forEach((f, i) => o(0.2 + i * 0.22, 0.24, f * 2 + (i % 2) * 20, 0.2, 'sine')); },
    station() { [1320, 1320, 1760, 990].forEach((f, i) => blip(i * 0.16, f, 0.25)); n(0.68, 0.35, 2200, 0.14, 1.5); blip(1.05, 1320, 0.2, 0.2); },
    scope() { o(0, 0.55, [[0, 260], [0.55, 420]], 0.14, 'sawtooth', { lp: 900, r: 0.1 }); [1568, 2093, 2637, 3136].forEach((f, i) => blip(0.6 + i * 0.11, f, 0.18, 0.3)); },
    astro() { n(0, 0.5, [[0, 700], [0.5, 1500]], 0.35, 1, { a: 0.15, r: 0.3 }); n(0.55, 0.5, [[0, 1500], [0.5, 600]], 0.3, 1, { a: 0.1, r: 0.35 }); blip(1.1, 2400, 0.14, 0.06); o(1.18, 0.28, [[0, 440], [0.14, 700], [0.28, 560]], 0.28, 'triangle'); },
    jetpack() { n(0, 1, [[0, 500], [0.25, 1900], [1, 900]], 0.8, 0.7, { a: 0.04, r: 0.5, am: [26, 0.5] }); o(0.35, 0.5, [[0, 620], [0.2, 1100], [0.5, 900]], 0.28, 'triangle', { vib: [8, 30] }); },
    rover() { motor(0, 0.9, 110, 170, 0.22); blip(0.15, 1175); blip(0.3, 1568); n(0.5, 0.5, 420, 0.5, 1, { am: [14, 1] }); },
    lander() { n(0, 0.9, [[0, 1500], [0.9, 500]], 0.5, 0.7, { r: 0.3 }); blip(0.2, 988, 0.22); blip(0.5, 988, 0.22); o(0.95, 0.15, [[0, 180], [0.15, 70]], 0.7); blip(1.15, 1319, 0.25); blip(1.27, 1976, 0.25, 0.22); },
    alien() { const f = [520, 820, 610, 980, 700]; f.forEach((v, i) => o(i * 0.15, 0.15, [[0, v], [0.07, v * 1.35], [0.15, v * 0.9]], 0.28, 'triangle', { vib: [24, 40] })); },
    robot() { [523, 784, 659, 1047, 392, 880].forEach((f, i) => o(i * 0.12, 0.1, f, 0.2, 'square', { lp: 2600, r: 0.03 })); o(0.76, 0.3, [[0, 300], [0.3, 760]], 0.18, 'sawtooth', { lp: 1500 }); },
    startrain() { for (const [t, d] of [[0, 0.18], [0.26, 0.6]]) for (const f of [784, 988, 1175]) o(t, d, [[0, f * 0.94], [0.07, f], [d, f]], 0.14, 'triangle', { a: 0.03, r: 0.15 }); [1568, 1976, 2349, 3136].forEach((f, i) => blip(0.85 + i * 0.1, f, 0.15, 0.3)); },
    capsule() { n(0, 0.7, [[0, 2400], [0.7, 500]], 0.35, 0.8, { a: 0.05, r: 0.5 }); o(0.5, 0.14, [[0, 150], [0.14, 320]], 0.5); [784, 659, 523].forEach((f, i) => o(0.72 + i * 0.2, 0.3, f, 0.25, 'sine', { r: 0.2 })); },
    shootstar() { for (let i = 0; i < 10; i++) blip(i * 0.06, 3136 - i * 190, 0.16, 0.2); o(0.1, 0.8, [[0, 1900], [0.8, 500]], 0.12, 'sine', { r: 0.5 }); },
    planetpal() { [262, 330, 392].forEach((f, i) => o(i * 0.16, 0.36, [[0, f], [0.1, f * 1.1], [0.36, f]], 0.34, 'triangle', { r: 0.2, vib: [6, 8] })); blip(0.55, 1568, 0.2, 0.3); },
  };
  return { has: (k) => !!V[k], keys: Object.keys(V), play(k) { try { if (audio.muted || !V[k] || !ready() || ctx.state !== 'running') return; V[k](); } catch (e) { console.warn(e); } } };
}
