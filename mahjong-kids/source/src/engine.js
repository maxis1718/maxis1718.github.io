// engine.js — WebAudio synth for 小小麻將 (no samples; adapted from 寶可夢遊樂園's soft engine).
// Soft, warm palette with a light Chinese flavour: guzheng-like plucks, small bells, woodblocks, music box,
// marimba, soft flute, shaker, a gentle generated reverb + echo, everything low-passed.
// All melodies are original (major-pentatonic). bgm: 'hub', 'lesson'. Tile sfx: clack, slide, pung, chow, win.
//
// export createAudio() -> { unlock, sfx, bgm, setMuted, muted, duck, magnet, ctx }
// export _renderTo(baseAudioContext, name, opts) -> schedules 'sfx:<name>' | 'bgm:<name>' | 'magnet' | 'mix'
//   on any BaseAudioContext (e.g. OfflineAudioContext) for testing. Returns seconds of audio scheduled.
// export _songInfo(name) -> { bpm, steps, stepDur, loopSecs } (one pass; songs vary on alternate passes)

const STEP_LOOKAHEAD = 0.12; // s scheduled ahead
const TICK_MS = 25;
const VOICE_CAP = 48; // concurrent voices total
const BGM_VOICE_CAP = 34; // bgm leaves headroom for sfx
const BGM_LEVEL = 0.16; // bgm relative to sfx
const MASTER = 0.42;
const XFADE = 0.4;

// ---------------------------------------------------------------- utils
const NOTE_IDX = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
function midi(n) {
  // 'C#5', 'Bb4', 'E6'
  const m = /^([A-G])([#b]?)(-?\d)$/.exec(n);
  if (!m) throw new Error('bad note ' + n);
  return 12 * (+m[3] + 1) + NOTE_IDX[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
}
const mf = (m) => 440 * Math.pow(2, (m - 69) / 12);
const nf = (n) => mf(midi(n));

function rng(seed) {
  if (seed == null) return Math.random;
  let s = (seed >>> 0) || 1;
  return () => {
    s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}

// ---------------------------------------------------------------- waveforms
function pulseCoefs(duty, nh, roll) {
  const re = new Float32Array(nh + 1), im = new Float32Array(nh + 1);
  for (let n = 1; n <= nh; n++) {
    const k = 1 / (n * Math.PI) * Math.pow(n, -roll);
    re[n] = k * Math.sin(2 * Math.PI * n * duty);
    im[n] = k * (1 - Math.cos(2 * Math.PI * n * duty));
  }
  return [re, im];
}
// additive wave from a harmonic amplitude list (sine phase)
function harm(amps) {
  const re = new Float32Array(amps.length + 1), im = new Float32Array(amps.length + 1);
  amps.forEach((a, i) => { im[i + 1] = a; });
  return [re, im];
}

function buildWaves(ctx) {
  const mk = ([re, im]) => ctx.createPeriodicWave(re, im);
  return {
    sin: mk(harm([1])),
    // smooth band-limited triangle (odd harmonics 1/n^2)
    tri: mk(harm([1, 0, -1 / 9, 0, 1 / 25, 0, -1 / 49])),
    // toy piano: round fundamental, a little 2nd/3rd sparkle
    pno: mk(harm([1, 0.42, 0.2, 0.1, 0.05, 0.025])),
    // warm bass: sine + soft 2nd/3rd
    warm: mk(harm([1, 0.32, 0.1, 0.03])),
    // breathy-soft flute / ocarina
    flu: mk(harm([1, 0.16, 0.07, 0.02])),
    // heavily rolled-off pulse, kept for a hint of chip flavour (very soft)
    p25s: mk(pulseCoefs(0.25, 12, 0.9)),
    p50s: mk(pulseCoefs(0.5, 12, 0.9)),
    // guzheng-ish plucked string: rich but rolled-off harmonics
    zh: mk(harm([1, 0.55, 0.3, 0.2, 0.11, 0.07, 0.04, 0.02])),
  };
}
// legacy wave names map onto soft ones
const WAVE_ALIAS = { p12: 'pno', p25: 'pno', p50: 'pno', p12s: 'tri', gbw: 'warm' };

function buildNoise(ctx) {
  const sr = ctx.sampleRate, len = Math.floor(sr);
  const mk = (short) => {
    const buf = ctx.createBuffer(1, len, sr);
    const d = buf.getChannelData(0);
    let lfsr = 0x7fff;
    for (let i = 0; i < len; i++) {
      const bit = (lfsr ^ (lfsr >> 1)) & 1;
      lfsr = (lfsr >> 1) | (bit << 14);
      if (short) lfsr = (lfsr & ~0x40) | (bit << 6);
      d[i] = lfsr & 1 ? -0.8 : 0.8;
    }
    return buf;
  };
  return { long: mk(false), short: mk(true) };
}

// small soft room: decaying, darkening stereo noise
function buildIR(ctx) {
  const sr = ctx.sampleRate, len = Math.floor(sr * 1.7);
  const buf = ctx.createBuffer(2, len, sr);
  const R = rng(12345);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < len; i++) {
      const tt = i / sr;
      const k = 0.5 + 0.45 * Math.exp(-tt * 2.5); // gets darker over time
      lp += k * ((R() * 2 - 1) - lp);
      const pre = Math.min(1, tt / 0.012);
      d[i] = lp * Math.exp(-tt * 3.4) * pre * 0.5;
    }
  }
  return buf;
}

// ---------------------------------------------------------------- engine
function buildEngine(ctx) {
  const E = { ctx, voices: [], muted: false };
  E.waves = buildWaves(ctx);
  E.noise = buildNoise(ctx);

  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -16;
  comp.ratio.value = 4;
  comp.knee.value = 10;
  comp.attack.value = 0.005;
  comp.release.value = 0.25;
  comp.connect(ctx.destination);

  const shelf = ctx.createBiquadFilter(); // nothing piercing: kid-friendly
  shelf.type = 'highshelf';
  shelf.frequency.value = 3000;
  shelf.gain.value = -9;
  shelf.connect(comp);
  const lpf = ctx.createBiquadFilter();
  lpf.type = 'lowpass';
  lpf.frequency.value = 6500;
  lpf.Q.value = 0.5;
  lpf.connect(shelf);

  E.master = ctx.createGain();
  E.master.gain.value = MASTER;
  E.master.connect(lpf);

  E.sfxBus = ctx.createGain();
  E.sfxBus.connect(E.master);

  E.bgmBus = ctx.createGain(); // level
  E.bgmBus.gain.value = BGM_LEVEL;
  const bgmLP = ctx.createBiquadFilter(); // bgm sits further back
  bgmLP.type = 'lowpass';
  bgmLP.frequency.value = 3800;
  bgmLP.Q.value = 0.4;
  E.duckG = ctx.createGain(); // duck(on)
  E.jingleG = ctx.createGain(); // auto-dip during jingles
  E.bgmBus.connect(bgmLP);
  bgmLP.connect(E.duckG);
  E.duckG.connect(E.jingleG);
  E.jingleG.connect(E.master);

  // ambience send: soft room reverb + a quiet dark echo
  E.echo = ctx.createGain();
  const rev = ctx.createConvolver();
  rev.normalize = true;
  rev.buffer = buildIR(ctx);
  const revWet = ctx.createGain();
  revWet.gain.value = 0.55;
  E.echo.connect(rev);
  rev.connect(revWet);
  revWet.connect(E.master);
  const dl = ctx.createDelay(1);
  dl.delayTime.value = 0.27;
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 1800;
  const fb = ctx.createGain();
  fb.gain.value = 0.25;
  const wet = ctx.createGain();
  wet.gain.value = 0.14;
  E.echo.connect(dl);
  dl.connect(lp);
  lp.connect(fb);
  fb.connect(dl);
  lp.connect(wet);
  wet.connect(E.master);
  return E;
}

function voiceOK(E, t0, t1, bgm) {
  const now = E.ctx.currentTime;
  const v = E.voices;
  let n = 0;
  for (let i = v.length - 1; i >= 0; i--) {
    if (v[i][1] < now) { v[i] = v[v.length - 1]; v.pop(); continue; }
    if (v[i][0] < t1 && v[i][1] > t0) n++;
  }
  if (n >= (bgm ? BGM_VOICE_CAP : VOICE_CAP)) { E.rej = (E.rej || 0) + 1; return false; }
  v.push([t0, t1]);
  return true;
}

// Gain envelope using only setValue/linear/exponential ramps (no setTarget) -> click-free and exact.
function envelope(param, t, dur, vol, a = 0.004, d = 0.1, s = 0.6, r = 0.04) {
  const g = param;
  a = Math.max(0.003, a);
  r = Math.max(0.008, r);
  const tEnd = t + Math.max(dur, a + 0.002);
  const sus = Math.max(vol * s, 1e-4);
  g.setValueAtTime(0, t);
  g.linearRampToValueAtTime(vol, t + a);
  if (t + a + d <= tEnd) {
    g.exponentialRampToValueAtTime(sus, t + a + d);
    g.setValueAtTime(sus, tEnd);
  } else {
    const frac = (tEnd - t - a) / d;
    g.exponentialRampToValueAtTime(vol * Math.pow(sus / vol, frac), tEnd);
  }
  g.linearRampToValueAtTime(0, tEnd + r);
  return tEnd + r;
}

/** Tone voice.
 * o: { t, f, dur, wave, vol, a,d,s,r, fp:[[dt,f],...] (exp ramps), vib:[rate,cents,delay,endCents], det (cents),
 *      dest, send, bgm } */
function tone(E, o) {
  const ctx = E.ctx;
  const t = o.t, r = o.r == null ? 0.04 : o.r;
  const end = t + Math.max(o.dur, 0.004) + r + 0.01;
  if (!(o.vol > 0) || !voiceOK(E, t, end, o.bgm)) return end;
  const osc = ctx.createOscillator();
  const w = o.wave || 'tri';
  osc.setPeriodicWave(E.waves[WAVE_ALIAS[w] || w]);
  const pm = o.bgm ? 1 : (E.pm || 1); // per-call random transposition for sound effects (variety)
  osc.frequency.setValueAtTime(o.f * pm, t);
  if (o.fp) for (const [dt, f] of o.fp) osc.frequency.exponentialRampToValueAtTime(f * pm, t + dt);
  if (o.det) osc.detune.setValueAtTime(o.det, t);
  const g = ctx.createGain();
  g.gain.value = 0;
  envelope(g.gain, t, o.dur, o.vol, o.a, o.d, o.s, r);
  osc.connect(g);
  g.connect(o.dest || E.sfxBus);
  if (o.send) {
    const sg = ctx.createGain();
    sg.gain.value = o.send;
    g.connect(sg);
    sg.connect(E.echo);
  }
  if (o.vib && o.dur > o.vib[2]) {
    const [rate, cents, delay, endCents] = o.vib;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = rate;
    const lg = ctx.createGain();
    lg.gain.setValueAtTime(0, t);
    lg.gain.setValueAtTime(0, t + delay);
    lg.gain.linearRampToValueAtTime(cents, t + delay + 0.12);
    if (endCents != null) lg.gain.exponentialRampToValueAtTime(Math.max(endCents, 0.5), t + o.dur + r);
    lfo.connect(lg);
    lg.connect(osc.detune);
    lfo.start(t);
    lfo.stop(end);
  }
  osc.start(t);
  osc.stop(end);
  osc.onended = () => { try { g.disconnect(); } catch (e) {} };
  return end;
}

/** Noise voice. o: { t, dur, vol, mode:'long'|'short', rate, ft:'lowpass'|'bandpass'|'highpass', ff, fq, ffp:[[dt,f]], a,d,s,r, dest, send, bgm } */
function noise(E, o) {
  const ctx = E.ctx;
  const t = o.t, r = o.r == null ? 0.03 : o.r;
  const end = t + Math.max(o.dur, 0.004) + r + 0.01;
  if (!(o.vol > 0) || !voiceOK(E, t, end, o.bgm)) return end;
  const src = ctx.createBufferSource();
  src.buffer = E.noise[o.mode || 'long'];
  src.loop = true;
  src.playbackRate.value = o.rate || 1;
  let node = src;
  if (o.ft) {
    const f = ctx.createBiquadFilter();
    f.type = o.ft;
    f.frequency.setValueAtTime(o.ff, t);
    if (o.ffp) for (const [dt, v] of o.ffp) f.frequency.exponentialRampToValueAtTime(v, t + dt);
    f.Q.value = o.fq || 0.7;
    src.connect(f);
    node = f;
  }
  const g = ctx.createGain();
  g.gain.value = 0;
  envelope(g.gain, t, o.dur, o.vol, o.a == null ? 0.002 : o.a, o.d == null ? 0.05 : o.d, o.s == null ? 0.3 : o.s, r);
  node.connect(g);
  g.connect(o.dest || E.sfxBus);
  if (o.send) {
    const sg = ctx.createGain();
    sg.gain.value = o.send;
    g.connect(sg);
    sg.connect(E.echo);
  }
  src.start(t, (t * 7.31 + Math.random() * 0.3) % 0.9);
  src.stop(end);
  src.onended = () => { try { g.disconnect(); } catch (e) {} };
  return end;
}

// ---------------------------------------------------------------- instruments
/** Soft instrument note. o: { t, f, dur, vol, dest, send, bgm, vib } -> end time */
function inst(E, kind, o) {
  const b = { t: o.t, dest: o.dest, bgm: o.bgm };
  const f = o.f, v = o.vol, dur = o.dur, send = o.send;
  switch (kind) {
    case 'mbox': // music box: sine bell that rings, a soft octave, and a tiny tine 'ting'
      tone(E, { ...b, f: f * 2, dur: 0.02, wave: 'sin', vol: v * 0.22, a: 0.002, d: 0.18, s: 0.02, r: 0.12, send });
      tone(E, { ...b, f: f * 4.01, dur: 0.01, wave: 'sin', vol: v * 0.06, a: 0.002, d: 0.04, s: 0.01, r: 0.03 });
      return tone(E, { ...b, f, dur: Math.max(dur, 0.3), wave: 'sin', vol: v, a: 0.003, d: 0.75, s: 0.03, r: 0.3, send });
    case 'tpno': // toy piano: rounded pluck + faint metallic clank
      tone(E, { ...b, f: f * 3.01, dur: 0.01, wave: 'sin', vol: v * 0.09, a: 0.002, d: 0.05, s: 0.01, r: 0.04 });
      return tone(E, { ...b, f, dur: Math.max(dur, 0.08), wave: 'pno', vol: v, a: 0.003, d: 0.32, s: 0.14, r: 0.16, send, vib: o.vib ? [5, 6, 0.3] : null });
    case 'mar': // marimba: woody sine with the 4th partial knock
      tone(E, { ...b, f: f * 3.98, dur: 0.008, wave: 'sin', vol: v * 0.16, a: 0.002, d: 0.035, s: 0.01, r: 0.03 });
      return tone(E, { ...b, f, dur: Math.max(dur * 0.6, 0.06), wave: 'sin', vol: v, a: 0.003, d: 0.3, s: 0.04, r: 0.14, send });
    case 'flu': // soft flute / ocarina lead
      return tone(E, { ...b, f, dur, wave: 'flu', vol: v, a: 0.045, d: 0.25, s: 0.72, r: 0.18, send, vib: dur > 0.3 ? [4.8, 10, 0.22] : null });
    case 'zheng': // guzheng-like pluck: bright attack partials, quick decay, gentle 揉弦 vibrato on long notes
      tone(E, { ...b, f: f * 2.003, dur: 0.02, wave: 'sin', vol: v * 0.16, a: 0.002, d: 0.22, s: 0.02, r: 0.14, send });
      tone(E, { ...b, f: f * 3.007, dur: 0.01, wave: 'sin', vol: v * 0.06, a: 0.002, d: 0.07, s: 0.01, r: 0.05 });
      return tone(E, { ...b, f, dur: Math.max(dur, 0.22), wave: 'zh', vol: v, a: 0.003, d: 0.42, s: 0.09, r: 0.32, send, vib: dur > 0.4 ? [5.4, 13, 0.2] : null });
    case 'zhs': // light single-voice zheng pluck (accompaniment)
      return tone(E, { ...b, f, dur: Math.max(dur, 0.12), wave: 'zh', vol: v, a: 0.003, d: 0.3, s: 0.06, r: 0.24, send });
    case 'bell': // small bright bell: inharmonic partials over a ringing sine
      tone(E, { ...b, f: f * 2.76, dur: 0.01, wave: 'sin', vol: v * 0.14, a: 0.002, d: 0.2, s: 0.02, r: 0.12, send });
      tone(E, { ...b, f: f * 5.4, dur: 0.008, wave: 'sin', vol: v * 0.04, a: 0.002, d: 0.06, s: 0.01, r: 0.04 });
      return tone(E, { ...b, f, dur: Math.max(dur, 0.3), wave: 'sin', vol: v, a: 0.003, d: 0.9, s: 0.03, r: 0.45, send });
    case 'pad': // warm sine pad, two slightly detuned voices
      tone(E, { ...b, f, dur, wave: 'tri', vol: v * 0.6, a: 0.28, d: 0.6, s: 0.8, r: 0.45, det: -5, send });
      return tone(E, { ...b, f, dur, wave: 'sin', vol: v * 0.6, a: 0.32, d: 0.6, s: 0.8, r: 0.5, det: 5, send });
    case 'bass': // round pluck bass
      return tone(E, { ...b, f, dur, wave: 'warm', vol: v, a: 0.008, d: 0.35, s: 0.4, r: 0.1 });
    case 'pizz': // short bouncy bass
      return tone(E, { ...b, f, dur: Math.min(dur, 0.1), wave: 'warm', vol: v, a: 0.005, d: 0.18, s: 0.12, r: 0.08 });
    default:
      return tone(E, { ...b, f, dur, wave: kind, vol: v, send });
  }
}

// ---------------------------------------------------------------- percussion (soft)
function drum(E, kind, t, dest, vol, bgm) {
  const base = { t, dest, bgm };
  const j = 0.94 + Math.random() * 0.12; // tiny humanise
  switch (kind) {
    case 'k': // pillow kick
      tone(E, { ...base, f: 120 * j, fp: [[0.08, 52]], dur: 0.05, wave: 'sin', vol: 0.34 * vol, a: 0.004, d: 0.1, s: 0.2, r: 0.07 });
      break;
    case 's': // brushed snare
      noise(E, { ...base, dur: 0.03, vol: 0.13 * vol, rate: 0.5, ft: 'bandpass', ff: 1800 * j, fq: 0.5, a: 0.004, d: 0.08, s: 0.2, r: 0.1 });
      tone(E, { ...base, f: 210 * j, fp: [[0.05, 150]], dur: 0.03, wave: 'sin', vol: 0.12 * vol, r: 0.04 });
      break;
    case 'h': case 'sh': // shaker
      noise(E, { ...base, dur: 0.025, vol: 0.075 * vol, rate: 0.8, ft: 'bandpass', ff: 6000 * j, fq: 0.8, a: 0.012, d: 0.03, s: 0.3, r: 0.04 });
      break;
    case 'o': // long shaker
      noise(E, { ...base, dur: 0.07, vol: 0.07 * vol, rate: 0.8, ft: 'bandpass', ff: 5500 * j, fq: 0.8, a: 0.03, d: 0.06, s: 0.5, r: 0.08 });
      break;
    case 'wb': // woodblock (high)
      tone(E, { ...base, f: 1180 * j, dur: 0.008, wave: 'sin', vol: 0.15 * vol, a: 0.002, d: 0.04, s: 0.02, r: 0.03 });
      tone(E, { ...base, f: 2650 * j, dur: 0.004, wave: 'sin', vol: 0.03 * vol, a: 0.002, d: 0.015, s: 0.02, r: 0.015 });
      break;
    case 'wl': // woodblock (low) - the "tock"
      tone(E, { ...base, f: 820 * j, dur: 0.008, wave: 'sin', vol: 0.15 * vol, a: 0.002, d: 0.05, s: 0.02, r: 0.03 });
      tone(E, { ...base, f: 1900 * j, dur: 0.004, wave: 'sin', vol: 0.03 * vol, a: 0.002, d: 0.015, s: 0.02, r: 0.015 });
      break;
    case 'tg': case 'c': // little triangle ding
      tone(E, { ...base, f: 2490 * j, dur: 0.02, wave: 'sin', vol: 0.045 * vol, a: 0.003, d: 0.9, s: 0.05, r: 0.5, send: 0.5 });
      tone(E, { ...base, f: 3570 * j, dur: 0.02, wave: 'sin', vol: 0.02 * vol, a: 0.003, d: 0.5, s: 0.05, r: 0.3 });
      break;
  }
}

// ---------------------------------------------------------------- tracker data
// melody tokens 'C5:4' (16th-steps), 'r:2' rest.
function mel(str, expect) {
  const ev = [];
  let s = 0;
  for (const tok of str.trim().split(/[\s|]+/)) {
    const [n, l] = tok.split(':');
    const len = +l;
    if (!(len > 0)) throw new Error('bad token ' + tok);
    if (n !== 'r') ev.push([s, midi(n), len]);
    s += len;
  }
  if (expect != null && s !== expect) throw new Error('melody length ' + s + ' != ' + expect + ': ' + str.slice(0, 40));
  return ev;
}
const CHORD_Q = { '': [0, 4, 7, 12], m: [0, 3, 7, 12], '7': [0, 4, 7, 10], maj7: [0, 4, 7, 11], m7: [0, 3, 7, 10], aug: [0, 4, 8, 12] };
function chord(name) {
  const m = /^([A-G][#b]?)(.*)$/.exec(name);
  return { root: midi(m[1] + '0') - 12, iv: CHORD_Q[m[2]] }; // root as pitch class (octave -1)
}
// bars: ['C', 'Dm G', ...]; fn(chord, step, len, barIndex) -> events [step, midi, len]
function perChord(bars, fn, BL = 16, from = 0) {
  const ev = [];
  bars.forEach((b, bi) => {
    const cs = b.trim().split(/\s+/);
    const L = BL / cs.length;
    cs.forEach((c, ci) => ev.push(...fn(chord(c), (from + bi) * BL + ci * L, L, from + bi)));
  });
  return ev;
}
const tn = (c, deg, oct) => c.root + 12 * (oct + 1) + (deg >= 4 ? 12 + c.iv[deg - 4] : c.iv[deg]);
const bn = (c, deg, lo = 40) => { let m = c.root + c.iv[deg]; while (m < lo) m += 12; return m; };
function hold(param, t) {
  param.cancelScheduledValues(t);
  param.setValueAtTime(param.value, t);
}
const shift = (ev, by) => ev.map((e) => [e[0] + by, e[1], e[2], e[3]]);
// pass filters: 1 = even passes only, 2 = odd passes only
const only = (ev, k) => ev.map((e) => [e[0], e[1], e[2], k]);
const passOK = (k, pass) => !k || (k === 1 ? pass % 2 === 0 : pass % 2 === 1);

/** Shared arranger: chords for the shared body + alternate endings (even/odd pass).
 * spec: { BL, body:[...], endA:[...], endB:[...] } -> { all(fn) -> events covering both endings } */
function harmony(spec) {
  const nb = spec.body.length;
  return (fn) => [
    ...perChord(spec.body, fn, spec.BL),
    ...only(perChord(spec.endA, fn, spec.BL, nb), 1),
    ...only(perChord(spec.endB, fn, spec.BL, nb), 2),
  ];
}
function leadWithEnds(spec, body, endA, endB) {
  const nb = spec.body.length, BL = spec.BL;
  const ne = spec.endA.length;
  return [
    ...mel(body, nb * BL),
    ...only(shift(mel(endA, ne * BL), nb * BL), 1),
    ...only(shift(mel(endB, ne * BL), nb * BL), 2),
  ];
}

// ================================================================ BGM
// ----- 'park': hub — cheerful stroll, C major, 100 bpm, 16 bars (A/B), light swing.
// odd passes: music-box counter-melody, alternate marimba pattern, walking bass pickups, closed cadence.
function songPark() {
  const H = { BL: 16,
    body: ['C', 'Am', 'F', 'G', 'C', 'Em', 'F', 'G', 'F', 'G', 'Em', 'Am', 'Dm', 'G'],
    endA: ['F', 'G'], endB: ['F G', 'C'] };
  const all = harmony(H);
  const lead = leadWithEnds(H,
    'E5:4 G5:2 E5:2 C5:4 D5:2 E5:2 | A4:4 C5:2 E5:2 A5:6 G5:2 | F5:3 E5:1 D5:2 C5:2 A4:4 C5:4 | D5:6 B4:2 G4:8 |' +
    'E5:4 G5:2 C6:2 B5:2 A5:2 G5:4 | G5:3 F5:1 E5:2 D5:2 B4:4 E5:4 | A5:4 C6:2 A5:2 G5:2 F5:2 D5:4 | E5:2 D5:2 B4:2 D5:2 G5:8 |' +
    'C6:6 A5:2 F5:4 A5:4 | B5:6 G5:2 D5:4 G5:4 | G5:4 E5:2 G5:2 B5:4 A5:2 G5:2 | A5:8 E5:4 r:4 |' +
    'F5:2 E5:2 D5:2 F5:2 A5:4 D6:4 | C6:2 B5:2 A5:2 G5:2 D5:4 B4:4',
    'C5:2 D5:2 F5:2 A5:2 G5:4 F5:4 | E5:2 D5:2 B4:2 C5:2 D5:8',
    'A5:4 C6:4 B5:2 A5:2 B5:2 D6:2 | C6:6 G5:2 E5:2 G5:2 C5:4');
  const counter = only(all((c, s, L) => L === 16
    ? [[s + 2, tn(c, 2, 5), 6], [s + 8, tn(c, 1, 5), 4], [s + 12, tn(c, 3, 5), 4]]
    : [[s + 2, tn(c, 2, 5), 6]]), 2);
  const PA = [0, 1, 2, 1, 3, 2, 1, 2], PB = [0, 2, 3, 2, 1, 2, 3, 4];
  const comp = all((c, s, L, bi) => {
    const out = [];
    for (let i = 0; i < L / 2; i++) {
      out.push([s + i * 2, tn(c, PA[i], 4), 2, 1]);
      if (i % 2 === 0 || bi % 2) out.push([s + i * 2, tn(c, PB[i], 4), 2, 2]);
    }
    return out;
  });
  const bass = all((c, s, L) => {
    if (L === 8) return [[s, bn(c, 0, 41), 6]];
    return [[s, bn(c, 0, 41), 6], [s + 8, bn(c, 2, 41), 4], ...only([[s + 14, bn(c, 1, 41), 2]], 2)];
  });
  const drums = [];
  for (let b = 0; b < 16; b++) {
    const o = b * 16;
    drums.push([o, 'k', 0.6], [o + 8, 'k', 0.4]);
    drums.push([o + 4, 'wb', 0.5], [o + 12, 'wl', 0.5]);
    for (const k of [2, 6, 10, 14]) drums.push([o + k, 'sh', 0.8]);
    for (const k of [0, 4, 8, 12]) drums.push([o + k, 'sh', 0.35, 2]);
    if (b % 4 === 0) drums.push([o, 'tg', 0.8, 2]);
  }
  return {
    bpm: 100, steps: 256, swing: 0.12,
    tracks: [
      { ev: lead, inst: 'tpno', vol: 0.36, gate: 0.9, send: 0.35, pan: -0.1 },
      { ev: counter, inst: 'mbox', vol: 0.15, gate: 0.9, send: 0.5, pan: 0.35 },
      { ev: comp, inst: 'mar', vol: 0.16, gate: 0.8, send: 0.2, pan: 0.25 },
      { ev: bass, inst: 'bass', vol: 0.34, gate: 0.85, pan: 0 },
    ],
    drums, drumVol: 0.7,
  };
}

// ----- 'paint': calm & dreamy 3/4 waltz, F major, 84 bpm, 16 bars.
// odd passes: music-box answers + rippling arpeggio variant + resolved ending.
function songPaint() {
  const H = { BL: 12,
    body: ['F', 'Dm', 'Bb', 'C', 'F', 'Am', 'Bb', 'C', 'Dm', 'Bbmaj7', 'F', 'C', 'Bb', 'Am'],
    endA: ['Gm', 'C'], endB: ['Bb C', 'F'] };
  const all = harmony(H);
  const lead = leadWithEnds(H,
    'C5:8 A4:4 | D5:4 F5:4 A5:4 | G5:8 F5:2 D5:2 | E5:12 |' +
    'F5:6 G5:2 A5:4 | C6:8 A5:4 | Bb5:4 A5:4 G5:4 | G5:6 E5:2 C5:4 |' +
    'D5:4 A5:8 | A5:6 G5:2 F5:4 | C5:4 F5:4 A5:4 | G5:12 |' +
    'F5:6 D5:2 Bb4:4 | C5:6 E5:2 A5:4',
    'G5:4 Bb5:4 A5:2 G5:2 | E5:8 C5:4',
    'D5:4 F5:2 G5:4 E5:2 | F5:12');
  const answers = only(all((c, s, L, bi) => (bi % 2 && L === 12)
    ? [[s + 4, tn(c, 2, 5), 2], [s + 6, tn(c, 1, 5), 2], [s + 8, tn(c, 3, 5), 4]] : []), 2);
  const arp = all((c, s, L, bi) => {
    const out = [];
    const A = [0, 1, 2, 3, 2, 1], B = [0, 2, 4, 5, 4, 2];
    for (let i = 0; i < L / 2; i++) {
      out.push([s + i * 2, tn(c, A[i], 4), 2, 1]);
      out.push([s + i * 2, tn(c, B[i], 4), 2, 2]);
    }
    return out;
  });
  const pad = all((c, s, L) => [[s, tn(c, 1, 4), L], [s, tn(c, 2, 3), L]]);
  const bass = all((c, s, L) => [[s, bn(c, 0, 41), L]]);
  const drums = [];
  for (let b = 0; b < 16; b++) {
    const o = b * 12;
    if (b % 4 === 0) drums.push([o, 'tg', 0.7]);
    if (b >= 8) drums.push([o + 4, 'sh', 0.45], [o + 8, 'sh', 0.45]);
    else drums.push([o + 4, 'sh', 0.35, 2], [o + 8, 'sh', 0.35, 2]);
  }
  return {
    bpm: 84, steps: 16 * 12,
    tracks: [
      { ev: lead, inst: 'flu', vol: 0.27, gate: 0.95, send: 0.5, pan: -0.1 },
      { ev: answers, inst: 'mbox', vol: 0.15, gate: 0.9, send: 0.6, pan: 0.35 },
      { ev: arp, inst: 'mbox', vol: 0.1, gate: 0.8, send: 0.45, pan: 0.2 },
      { ev: pad, inst: 'pad', vol: 0.05, gate: 1, send: 0.4, pan: -0.25 },
      { ev: bass, inst: 'bass', vol: 0.22, gate: 0.9, pan: 0 },
    ],
    drums, drumVol: 0.6,
  };
}

// ----- 'balls': bouncy & playful, G major, 118 bpm, 16 bars.
// odd passes: toy-piano offbeat sparkles, octave-hopping bass, extra shaker, cadence to G.
function songBalls() {
  const H = { BL: 16,
    body: ['G', 'C', 'G', 'D', 'G', 'C', 'Am D', 'G', 'Em', 'C', 'G', 'D', 'Em', 'C'],
    endA: ['Am', 'D'], endB: ['Am D', 'G'] };
  const all = harmony(H);
  const lead = leadWithEnds(H,
    'G5:2 r:2 B5:2 r:2 D6:2 B5:2 G5:4 | E5:2 r:2 G5:2 r:2 C6:2 G5:2 E5:4 | D5:2 G5:2 B5:2 D6:2 C6:2 B5:2 A5:4 | F#5:2 r:2 A5:2 r:2 F#5:2 E5:2 D5:4 |' +
    'G5:2 r:2 B5:2 r:2 D6:2 E6:2 D6:4 | C6:2 B5:2 A5:2 G5:2 E5:4 G5:4 | A5:2 C6:2 B5:2 A5:2 F#5:2 A5:2 D6:4 | B5:2 A5:2 G5:4 r:4 D5:4 |' +
    'B5:4 r:2 B5:2 G5:2 E5:2 G5:4 | C6:4 r:2 C6:2 G5:2 E5:2 C6:4 | D6:2 B5:2 G5:2 B5:2 D6:2 G6:2 D6:4 | C6:2 B5:2 A5:2 F#5:2 A5:8 |' +
    'G5:2 r:2 E5:2 G5:2 B5:4 E6:4 | E6:2 D6:2 C6:2 B5:2 A5:2 G5:2 E5:4',
    'C5:2 E5:2 A5:2 C6:2 B5:2 A5:2 G5:4 | F#5:2 G5:2 A5:2 D6:2 r:4 D5:2 F#5:2',
    'A5:2 C6:2 E6:4 D6:2 C6:2 A5:4 | G5:2 D5:2 G5:2 B5:2 G5:4 r:4');
  const sparkle = only(all((c, s, L) => {
    const out = [];
    for (let i = 2; i < L; i += 4) out.push([s + i, tn(c, (i >> 2) % 2 ? 2 : 1, 5), 1]);
    return out;
  }), 2);
  const stabs = all((c, s, L) => {
    const out = [];
    for (let i = 2; i < L; i += 4) out.push([s + i, tn(c, 1, 4), 1], [s + i, tn(c, 2, 4), 1]);
    return out;
  });
  const bass = all((c, s, L) => {
    const r = bn(c, 0, 40), out = [];
    for (let i = 0; i < L; i += 4) {
      out.push([s + i, r, 2, 1]);
      out.push([s + i, (i >> 2) % 2 ? r + 12 : r, 2, 2]);
    }
    return out;
  });
  const drums = [];
  for (let b = 0; b < 16; b++) {
    const o = b * 16;
    drums.push([o, 'k', 0.7], [o + 8, 'k', 0.6], [o + 10, 'k', 0.35, 2]);
    drums.push([o + 4, 's', 0.55], [o + 12, 's', 0.55]);
    for (const k of [2, 6, 10, 14]) drums.push([o + k, 'sh', 0.7]);
    for (const k of [1, 3, 5, 7, 9, 11, 13, 15]) drums.push([o + k, 'sh', 0.3, 2]);
    if (b % 2) drums.push([o + 14, 'wb', 0.4], [o + 15, 'wl', 0.4]);
  }
  return {
    bpm: 118, steps: 256,
    tracks: [
      { ev: lead, inst: 'mar', vol: 0.42, gate: 0.9, send: 0.3, pan: -0.1 },
      { ev: sparkle, inst: 'mbox', vol: 0.12, gate: 0.6, send: 0.45, pan: 0.35 },
      { ev: stabs, inst: 'tpno', vol: 0.1, gate: 0.6, send: 0.2, pan: 0.25 },
      { ev: bass, inst: 'pizz', vol: 0.36, gate: 0.6, pan: 0 },
    ],
    drums, drumVol: 0.7,
  };
}

// ----- 'memory': curious & gentle, A minor (dorian colour), 96 bpm, 16 bars, light swing.
// odd passes: music-box echoes of the phrase ends, different tick-tock pattern, resolved ending.
function songMemory() {
  const H = { BL: 16,
    body: ['Am', 'D', 'Am', 'D', 'F', 'G', 'Em', 'Am', 'F', 'G', 'Am', 'Em', 'F', 'G'],
    endA: ['Dm', 'E'], endB: ['Dm E', 'Am'] };
  const all = harmony(H);
  const lead = leadWithEnds(H,
    'E5:2 r:2 E5:2 A5:2 G5:4 E5:4 | F#5:2 r:2 F#5:2 A5:2 D6:4 C6:2 A5:2 | C6:2 B5:2 A5:2 E5:2 C5:4 E5:4 | D5:6 F#5:2 A5:8 |' +
    'A5:2 G5:2 F5:2 C5:2 A5:4 C6:4 | B5:2 A5:2 G5:2 D5:2 B4:4 D5:4 | E5:2 G5:2 B5:2 E6:2 D6:4 B5:4 | C6:4 A5:4 E5:8 |' +
    'F5:4 A5:4 C6:6 A5:2 | G5:4 B5:4 D6:6 B5:2 | C6:2 B5:2 A5:2 G5:2 A5:8 | G5:2 F#5:2 E5:2 D5:2 B4:8 |' +
    'A5:3 G5:1 F5:4 C6:4 A5:4 | D6:3 C6:1 B5:4 G5:4 D5:4',
    'F5:2 A5:2 D6:2 C6:2 A5:4 F5:4 | E5:2 G#5:2 B5:2 D6:2 B5:4 G#5:4',
    'D6:2 C6:2 A5:4 B5:2 G#5:2 E5:4 | A5:4 C6:2 E6:2 A5:4 r:4');
  const echo = only(all((c, s, L, bi) => (L === 16 && bi % 2 === 1)
    ? [[s + 10, tn(c, 2, 5), 2], [s + 12, tn(c, 1, 5), 2], [s + 14, tn(c, 3, 5), 2]] : []), 2);
  const comp = all((c, s, L) => {
    const out = [];
    for (let i = 4; i < L; i += 8) out.push([s + i, tn(c, 1, 4), 2], [s + i, tn(c, 2, 4), 2]);
    return out;
  });
  const bass = all((c, s, L) => {
    if (L === 8) return [[s, bn(c, 0, 40), 2], [s + 4, bn(c, 2, 40), 2]];
    return [[s, bn(c, 0, 40), 2], [s + 4, bn(c, 2, 40), 2], [s + 8, bn(c, 3, 40), 2], [s + 12, bn(c, 2, 40), 2]];
  });
  const drums = [];
  for (let b = 0; b < 16; b++) {
    const o = b * 16;
    drums.push([o, 'k', 0.45]);
    for (let k = 0; k < 16; k += 2) drums.push([o + k, k % 4 ? 'wl' : 'wb', 0.32, 1]);
    for (const k of [2, 6, 10, 14]) drums.push([o + k, k % 8 === 2 ? 'wb' : 'wl', 0.35, 2]);
    for (const k of [4, 12]) drums.push([o + k, 'sh', 0.5]);
    if (b % 4 === 3) drums.push([o + 12, 'tg', 0.6, 2]);
  }
  return {
    bpm: 96, steps: 256, swing: 0.16,
    tracks: [
      { ev: lead, inst: 'tpno', vol: 0.34, gate: 0.85, send: 0.4, pan: -0.1 },
      { ev: echo, inst: 'mbox', vol: 0.14, gate: 0.9, send: 0.55, pan: 0.35 },
      { ev: comp, inst: 'mar', vol: 0.13, gate: 0.7, send: 0.25, pan: 0.25 },
      { ev: bass, inst: 'pizz', vol: 0.34, gate: 0.7, pan: 0 },
    ],
    drums, drumVol: 0.65,
  };
}

// ----- 'hub': warm & cosy, D major pentatonic, 92 bpm, 16 bars (14 + alternate 2-bar endings), light swing.
// even passes: little guzheng runs into phrases; odd passes: small-bell answers, alternate broken chords,
// bell dings, resolved cadence on D.
function songHub() {
  const H = { BL: 16,
    body: ['D', 'Bm', 'G', 'A', 'D', 'Bm', 'Em', 'A', 'G', 'D', 'Em', 'Bm', 'G', 'A'],
    endA: ['Em', 'A'], endB: ['G A', 'D'] };
  const all = harmony(H);
  const lead = leadWithEnds(H,
    'F#5:4 A5:2 F#5:2 E5:4 D5:4 | B4:4 D5:2 E5:2 F#5:8 | B5:3 A5:1 F#5:2 E5:2 D5:4 E5:4 | E5:6 F#5:2 A5:8 |' +
    'A5:4 B5:2 A5:2 F#5:4 A5:4 | D6:4 B5:2 A5:2 F#5:4 E5:4 | E5:2 F#5:2 E5:2 D5:2 B4:4 E5:4 | A4:6 B4:2 E5:8 |' +
    'D6:6 B5:2 A5:4 B5:4 | A5:3 F#5:1 E5:2 D5:2 F#5:8 | E5:4 B5:4 A5:2 F#5:2 E5:4 | D5:2 E5:2 F#5:4 B4:8 |' +
    'B4:2 D5:2 E5:2 F#5:2 A5:4 B5:4 | A5:2 B5:2 A5:2 F#5:2 E5:8',
    'F#5:2 E5:2 D5:2 B4:2 E5:4 F#5:4 | E5:12 r:4',
    'B4:4 D5:4 E5:4 A5:4 | D5:8 E5:2 F#5:2 E5:4');
  const answer = only(mel(
    'r:16 | r:8 D6:2 B5:2 A5:4 | r:16 | r:8 B5:2 A5:2 E6:4 | r:16 | r:16 | r:16 | r:8 A5:2 B5:2 E6:4 |' +
    'r:16 | r:8 A5:2 D6:2 F#6:4 | r:16 | r:8 F#5:2 D5:2 B5:4 | r:16 | r:8 A5:2 E6:2 B5:4 | r:16 | r:8 F#5:2 A5:2 D6:4', 256), 2);
  const runs = only(mel(
    'r:16 | r:16 | r:16 | r:12 E5:1 F#5:1 A5:1 B5:1 | r:16 | r:16 | r:16 | r:12 E5:1 F#5:1 A5:1 B5:1 |' +
    'r:16 | r:16 | r:16 | r:12 A5:1 F#5:1 E5:1 D5:1 | r:64', 256), 1);
  const PA = [0, 2, 1, 2, 3, 2, 1, 2], PB = [0, 1, 2, 3, 2, 1, 2, 1];
  const comp = all((c, s, L, bi) => {
    const out = [];
    for (let i = 0; i < L / 2; i++) {
      out.push([s + i * 2, tn(c, PA[i], 4), 2, 1]);
      if (i % 2 === 0 || bi % 2) out.push([s + i * 2, tn(c, PB[i], 4), 2, 2]);
    }
    return out;
  });
  const bass = all((c, s, L) => {
    if (L === 8) return [[s, bn(c, 0, 38), 6]];
    return [[s, bn(c, 0, 38), 6], [s + 8, bn(c, 2, 38), 6]];
  });
  const drums = [];
  for (let b = 0; b < 16; b++) {
    const o = b * 16;
    drums.push([o, 'k', 0.35]);
    drums.push([o + 4, 'wl', 0.4], [o + 12, 'wl', 0.4], [o + 14, 'wb', 0.25, 2]);
    for (const k of [2, 6, 10, 14]) drums.push([o + k, 'sh', 0.4]);
    if (b % 4 === 0) drums.push([o, 'tg', 0.6, 2]);
  }
  return {
    bpm: 92, steps: 256, swing: 0.1,
    tracks: [
      { ev: lead, inst: 'zheng', vol: 0.32, gate: 0.9, send: 0.4, pan: -0.1 },
      { ev: answer, inst: 'bell', vol: 0.12, gate: 0.9, send: 0.55, pan: 0.35 },
      { ev: runs, inst: 'zhs', vol: 0.12, gate: 0.9, send: 0.45, pan: 0.2 },
      { ev: comp, inst: 'zhs', vol: 0.12, gate: 0.8, send: 0.25, pan: 0.25 },
      { ev: bass, inst: 'bass', vol: 0.3, gate: 0.85, pan: 0 },
    ],
    drums, drumVol: 0.6,
  };
}

// ----- 'lesson': gentle & light, G major pentatonic, 100 bpm, 16 bars, sparse so voice lines sit on top.
// odd passes: bell answers in the gaps, shaker joins, rolled chords change shape, cadence to G.
function songLesson() {
  const H = { BL: 16,
    body: ['G', 'Em', 'C', 'D', 'G', 'Em', 'Am', 'D', 'C', 'G', 'Em', 'D', 'C', 'D'],
    endA: ['Am', 'D'], endB: ['C D', 'G'] };
  const all = harmony(H);
  const lead = leadWithEnds(H,
    'D5:4 E5:2 D5:2 B4:4 r:4 | G4:4 B4:2 E5:2 D5:4 r:4 | E5:4 G5:2 E5:2 D5:2 B4:2 A4:4 | A4:6 B4:2 D5:4 r:4 |' +
    'G5:4 E5:2 D5:2 B4:4 D5:4 | E5:4 D5:2 B4:2 G4:4 r:4 | A4:2 B4:2 E5:4 D5:2 B4:2 A4:4 | D5:8 r:8 |' +
    'E5:2 G5:2 E5:4 D5:4 B4:4 | D5:4 B4:2 A4:2 G4:4 r:4 | B4:4 D5:2 E5:2 G5:4 E5:4 | D5:2 E5:2 A4:4 r:8 |' +
    'G4:2 A4:2 B4:2 D5:2 E5:4 D5:4 | A4:8 r:8',
    'E5:4 D5:2 B4:2 A4:4 B4:4 | A4:8 r:8',
    'E5:4 D5:4 A4:4 B4:4 | G4:8 r:8');
  const answer = only(mel(
    'r:12 B5:2 D6:2 | r:12 E6:2 D6:2 | r:16 | r:8 E6:2 D6:2 B5:4 | r:16 | r:12 D6:2 E6:2 | r:16 | r:8 A5:2 B5:2 D6:4 |' +
    'r:16 | r:12 B5:2 D6:2 | r:16 | r:8 E6:2 D6:2 B5:4 | r:16 | r:8 D6:2 E6:2 A5:4 | r:16 | r:8 B5:2 A5:2 D6:4', 256), 2);
  const roll = all((c, s, L, bi) => {
    const out = [];
    for (let i = 0; i < L; i += 8) {
      out.push([s + i, tn(c, 0, 4), 4, 1], [s + i + 1, tn(c, 1, 4), 3, 1], [s + i + 2, tn(c, 2, 4), 2, 1]);
      out.push([s + i, tn(c, 2, 3), 4, 2], [s + i + 1, tn(c, 0, 4), 3, 2], [s + i + 3, tn(c, 1, 4), 2, 2]);
    }
    return out;
  });
  const bass = all((c, s, L) => (L === 8 ? [[s, bn(c, 0, 40), 4]] : [[s, bn(c, 0, 40), 4], [s + 8, bn(c, 2, 40), 4]]));
  const drums = [];
  for (let b = 0; b < 16; b++) {
    const o = b * 16;
    drums.push([o + 4, 'wb', 0.3], [o + 12, 'wl', 0.3]);
    for (const k of [2, 6, 10, 14]) drums.push([o + k, 'sh', 0.3, 2]);
    if (b % 8 === 7) drums.push([o + 8, 'tg', 0.5]);
  }
  return {
    bpm: 100, steps: 256,
    tracks: [
      { ev: lead, inst: 'zheng', vol: 0.24, gate: 0.9, send: 0.4, pan: -0.1 },
      { ev: answer, inst: 'bell', vol: 0.1, gate: 0.9, send: 0.55, pan: 0.35 },
      { ev: roll, inst: 'zhs', vol: 0.1, gate: 0.8, send: 0.3, pan: 0.2 },
      { ev: bass, inst: 'bass', vol: 0.22, gate: 0.85, pan: 0 },
    ],
    drums, drumVol: 0.55,
  };
}

// ================================================================ jingles (one-shots, same tracker)
function songCheer() {
  return {
    bpm: 150, steps: 16, gain: 0.62,
    tracks: [
      { ev: mel('G5:1 E5:1 G5:1 C6:3 A5:1 C6:1 D6:1 E6:7', 16), inst: 'zheng', vol: 0.36, gate: 0.9, send: 0.35 },
      { ev: mel('E5:1 C5:1 E5:1 G5:3 F5:1 A5:1 B5:1 G5:7', 16), inst: 'bell', vol: 0.2, gate: 0.9, send: 0.4 },
      { ev: mel('C3:3 G3:3 F3:2 G3:1 C3:7', 16), inst: 'bass', vol: 0.36, gate: 0.85 },
    ],
    drums: [[0, 'k', 0.7], [3, 'sh', 0.7], [6, 'k', 0.6], [8, 'sh', 0.7], [9, 'tg', 1], [9, 'k', 0.6]], drumVol: 0.8,
  };
}
function songBig() {
  return {
    bpm: 160, steps: 36, gain: 0.62,
    tracks: [
      { ev: mel('C5:2 E5:2 G5:2 C6:2 A5:2 C6:2 F6:4 D6:2 B5:2 D6:2 F6:2 E6:12', 36), inst: 'zheng', vol: 0.34, gate: 0.9, send: 0.35 },
      { ev: mel('E4:2 G4:2 C5:2 E5:2 F5:2 A5:2 C6:4 B5:2 G5:2 B5:2 D6:2 C6:12', 36), inst: 'mar', vol: 0.22, gate: 0.9, send: 0.3 },
      { ev: mel('C3:4 G3:4 F3:4 A3:4 G3:4 B2:4 C3:12', 36), inst: 'bass', vol: 0.36, gate: 0.85 },
      { ev: mel('r:24 G6:1 C7:1 E6:1 G6:1 C7:1 E7:1 G6:1 C7:1 r:4', 36), inst: 'bell', vol: 0.08, gate: 0.9, send: 0.6 },
    ],
    drums: [[0, 'k', 0.7], [4, 'sh', 0.6], [8, 'k', 0.7], [12, 'sh', 0.6], [16, 'k', 0.7], [20, 'sh', 0.55], [22, 'sh', 0.45], [23, 'sh', 0.55], [24, 'k', 0.8], [24, 'tg', 1]],
    drumVol: 0.8,
  };
}
function songQuestion() {
  // "hmm?" — curious, with an upward glide at the end
  return {
    bpm: 140, steps: 11, gain: 0.62,
    tracks: [
      { ev: mel('C5:1 E5:1 G#5:2 E5:1 G#5:1 C6:5', 11), wave: 'flu', vol: 0.3, a: 0.01, d: 0.12, s: 0.6, r: 0.2, gate: 0.85, vib: [6, 18, 0.12], send: 0.4, lastSlide: 0.94 },
      { ev: mel('r:2 G#4:2 r:2 C5:5', 11), inst: 'bell', vol: 0.16, gate: 0.8, send: 0.4 },
      { ev: mel('C3:4 E3:2 G#3:5', 11), inst: 'bass', vol: 0.34, gate: 0.8 },
    ],
    drums: [[0, 'wb', 0.7], [2, 'wl', 0.6], [4, 'wb', 0.7], [6, 'wl', 0.6]], drumVol: 0.8,
  };
}
function songLevelup() {
  return {
    bpm: 160, steps: 14, gain: 0.62,
    tracks: [
      { ev: mel('G5:1 A5:1 B5:1 D6:1 r:1 B5:1 D6:1 G6:7', 14), inst: 'zheng', vol: 0.34, gate: 0.9, send: 0.35 },
      { ev: mel('D5:1 F#5:1 G5:1 B5:1 r:1 G5:1 B5:1 D6:7', 14), inst: 'bell', vol: 0.2, gate: 0.9, send: 0.4 },
      { ev: mel('G3:4 D3:3 G3:7', 14), inst: 'bass', vol: 0.36, gate: 0.8 },
    ],
    drums: [[0, 'k', 0.7], [4, 'sh', 0.5], [6, 'sh', 0.5], [7, 'k', 0.7], [7, 'tg', 0.9]], drumVol: 0.8,
  };
}
// round complete (~2 s): warm toy-piano + music box + marimba, two endings picked at random
function songDone() {
  return {
    bpm: 132, steps: 18, gain: 0.62,
    tracks: [
      { ev: mel('E5:2 G5:2 C6:2 A5:1 C6:1 E6:2 D6:1 C6:1 G6:6', 18), inst: 'zheng', vol: 0.34, gate: 0.9, send: 0.4, alt: 1 },
      { ev: mel('C5:2 E5:2 G5:2 A5:1 C6:1 E6:2 D6:1 E6:1 C6:6', 18), inst: 'zheng', vol: 0.34, gate: 0.9, send: 0.4, alt: 2 },
      { ev: mel('C5:2 E5:2 G5:2 A5:2 C6:2 D6:2 E6:6', 18), inst: 'bell', vol: 0.18, gate: 0.9, send: 0.5 },
      { ev: mel('r:12 C5:2 E5:2 G5:2', 18), inst: 'mar', vol: 0.16, gate: 0.9, send: 0.3 },
      { ev: mel('C3:6 A2:4 G2:2 C3:6', 18), inst: 'bass', vol: 0.36, gate: 0.85 },
    ],
    drums: [[0, 'k', 0.6], [2, 'sh', 0.5], [4, 'sh', 0.5], [6, 'k', 0.5], [8, 'sh', 0.5], [10, 'wb', 0.5], [11, 'wl', 0.5], [12, 'k', 0.7], [12, 'tg', 1]],
    drumVol: 0.8,
  };
}

// tile hand complete (胡啦!) ~2.5 s: guzheng run up to a pentatonic fanfare, bells; pops added in SFX.win
function songWin() {
  return {
    bpm: 132, steps: 22, gain: 0.6,
    tracks: [
      { ev: mel('D5:1 E5:1 G5:1 A5:1 B5:2 A5:1 B5:1 D6:2 E6:2 G6:9 r:1', 22), inst: 'zheng', vol: 0.32, gate: 0.9, send: 0.4 },
      { ev: mel('r:4 B5:2 r:2 D6:2 E6:2 G6:10', 22), inst: 'bell', vol: 0.15, gate: 0.9, send: 0.5 },
      { ev: mel('r:10 G4:1 B4:1 D5:1 E5:1 G5:8', 22), inst: 'zhs', vol: 0.14, gate: 0.9, send: 0.4 },
      { ev: mel('G3:4 C3:4 D3:2 G2:12', 22), inst: 'bass', vol: 0.34, gate: 0.85 },
    ],
    drums: [[0, 'k', 0.6], [2, 'wb', 0.5], [3, 'wl', 0.5], [4, 'sh', 0.5], [6, 'wb', 0.5], [7, 'wl', 0.5], [8, 'k', 0.6], [10, 'sh', 0.5], [12, 'k', 0.7], [12, 'tg', 1], [16, 'tg', 0.6]],
    drumVol: 0.8,
  };
}

function compile(song) {
  const by = Array.from({ length: song.steps }, () => []);
  song.tracks.forEach((tr, ti) => {
    tr.ev.forEach((e, i) => {
      if (e[0] < 0 || e[0] >= song.steps) throw new Error('event out of range ' + e[0]);
      by[e[0]].push({ tr: ti, m: e[1], len: e[2], k: e[3] || 0, last: i === tr.ev.length - 1 });
    });
  });
  for (const d of song.drums) by[d[0] % song.steps].push({ drum: d[1], v: d[2], k: d[3] || 0 });
  song.by = by;
  song.stepDur = 60 / song.bpm / 4;
  return song;
}

const SONGS = { hub: songHub, lesson: songLesson, park: songPark, paint: songPaint, balls: songBalls, memory: songMemory };
// names from the sibling game still work
const SONG_ALIAS = { title: 'park', play: 'balls', town: 'paint', route: 'balls', center: 'memory' };
const JINGLES = { cheer: songCheer, big: songBig, question: songQuestion, levelup: songLevelup, done: songDone, win: songWin };
const songCache = new WeakMap();
function getSong(E, name, table) {
  let c = songCache.get(E);
  if (!c) songCache.set(E, (c = {}));
  return c[name] || (c[name] = compile(table[name]()));
}

function playStep(E, song, list, t, buses, bgm, pitch = 1, pass = 0, alt = 0) {
  const G = song.gain || 1;
  for (const n of list) {
    if (!passOK(n.k, pass)) continue;
    if (n.drum) { drum(E, n.drum, t, buses.drum, G * n.v * (song.drumVol || 1), bgm); continue; }
    const tr = song.tracks[n.tr];
    if (tr.alt && tr.alt !== alt) continue;
    const f = mf(n.m) * pitch;
    const dur = n.len * song.stepDur * tr.gate;
    const hv = bgm ? 0.88 + Math.random() * 0.2 : 1; // gentle humanised dynamics
    const o = { t, f, dur, vol: tr.vol * G * hv, send: tr.send, dest: buses.tr[n.tr], bgm, vib: dur > 0.3 };
    if (tr.inst) { inst(E, tr.inst, o); continue; }
    Object.assign(o, { wave: tr.wave, a: tr.a, d: tr.d, s: tr.s, r: tr.r, vib: tr.vib && dur > 0.25 ? tr.vib : null });
    if (n.last && tr.lastSlide) { o.f = f * tr.lastSlide; o.fp = [[0.09, f]]; }
    tone(E, o);
  }
}

function makeBuses(E, out, song) {
  const ctx = E.ctx;
  const mk = (pan) => {
    const g = ctx.createGain();
    if (pan && ctx.createStereoPanner) {
      const p = ctx.createStereoPanner();
      p.pan.value = pan;
      g.connect(p);
      p.connect(out);
    } else g.connect(out);
    return g;
  };
  return { tr: song.tracks.map((tr) => mk(tr.pan || 0)), drum: mk(0.12) };
}

// one-shot jingle at time t
function playJingle(E, name, t, pitch = 1, R = Math.random) {
  const song = getSong(E, name, JINGLES);
  const buses = { tr: song.tracks.map(() => E.sfxBus), drum: E.sfxBus };
  const alt = R() < 0.5 ? 1 : 2;
  for (let s = 0; s < song.steps; s++) playStep(E, song, song.by[s], t + s * song.stepDur, buses, false, pitch, 0, alt);
  return t + song.steps * song.stepDur + 0.8;
}

// looping bgm player
function makePlayer(E, name, t0, R = Math.random) {
  const song = getSong(E, name, SONGS);
  const g = E.ctx.createGain();
  g.connect(E.bgmBus);
  // each time a song starts it may be in a slightly different key
  const KEYS = [0, 0, 2, -2, -3, 1, -1];
  const pitch = Math.pow(2, KEYS[(R() * KEYS.length) | 0] / 12);
  return { name, song, g, t0, next: 0, buses: makeBuses(E, g, song), dead: false, pitch };
}
function pump(E, p, until) {
  const sd = p.song.stepDur;
  const now = E.ctx.currentTime;
  // fell behind (tab throttled / iOS interruption): shift timeline instead of bursting notes
  if (p.t0 + p.next * sd < now - 0.03) p.t0 = now + 0.05 - p.next * sd;
  while (p.t0 + p.next * sd < until) {
    const step = p.next % p.song.steps;
    const pass = Math.floor(p.next / p.song.steps);
    const sw = p.song.swing && step % 4 === 2 ? p.song.swing * sd : 0;
    playStep(E, p.song, p.song.by[step], p.t0 + p.next * sd + sw, p.buses, true, p.pitch || 1, pass);
    p.next++;
  }
}

// ---------------------------------------------------------------- sfx
const PENTA = ['C', 'D', 'E', 'G', 'A'];
const SFX = {
  tap(E, t, o, R) {
    const f = nf('A5') * (0.97 + 0.06 * R());
    drum(E, 'wb', t, E.sfxBus, 0.6, false);
    inst(E, 'zhs', { t, f, dur: 0.06, vol: 0.17 });
    return inst(E, 'zhs', { t: t + 0.05, f: f * 1.335, dur: 0.08, vol: 0.16, send: 0.2 });
  },
  pick(E, t) {
    tone(E, { t, f: nf('C5'), fp: [[0.07, nf('G5')]], dur: 0.06, wave: 'pno', vol: 0.22, a: 0.004, d: 0.12, s: 0.2, r: 0.08 });
    return tone(E, { t, f: nf('C4'), fp: [[0.07, nf('G4')]], dur: 0.06, wave: 'sin', vol: 0.2, a: 0.004, d: 0.12, s: 0.2, r: 0.08 });
  },
  drop(E, t) {
    tone(E, { t, f: 220, fp: [[0.12, 100]], dur: 0.08, wave: 'sin', vol: 0.4, a: 0.004, d: 0.12, s: 0.25, r: 0.08 });
    return noise(E, { t, dur: 0.02, vol: 0.08, rate: 0.12, ft: 'lowpass', ff: 600, r: 0.05 });
  },
  nope(E, t) {
    // soft cartoon "boing-boing"
    let end = t;
    [[0, 330, 0.22], [0.27, 262, 0.3]].forEach(([dt, b, dur]) => {
      end = tone(E, { t: t + dt, f: b * 0.6, fp: [[0.05, b], [dur, b * 0.9]], dur, wave: 'tri', vol: 0.32, a: 0.008, d: 0.25, s: 0.5, r: 0.08, vib: [13, 90, 0.04, 6] });
    });
    return end;
  },
  snap(E, t) {
    tone(E, { t, f: 170, fp: [[0.09, 62]], dur: 0.06, wave: 'sin', vol: 0.42, a: 0.003, d: 0.08, s: 0.3, r: 0.06 });
    let end = t;
    ['E6', 'G6', 'B6', 'E7'].forEach((n, i) => {
      end = inst(E, 'mbox', { t: t + 0.05 + i * 0.045, f: nf(n) / 2, dur: 0.05, vol: i === 3 ? 0.12 : 0.1, send: 0.4 });
    });
    return end;
  },
  reveal(E, t) {
    const ns = ['C5', 'D5', 'E5', 'G5', 'A5', 'C6', 'D6', 'E6', 'G6', 'A6'];
    const sp = 0.055;
    ns.forEach((n, i) => inst(E, 'mbox', { t: t + i * sp, f: nf(n), dur: 0.05, vol: 0.13 - i * 0.006, send: 0.35 }));
    const tf = t + ns.length * sp;
    inst(E, 'tpno', { t: tf, f: nf('E6'), dur: 0.3, vol: 0.12, send: 0.4 });
    return inst(E, 'mbox', { t: tf, f: nf('C6'), dur: 0.4, vol: 0.14, send: 0.5 });
  },
  pop(E, t, o, R) {
    const k = 0.85 + 0.3 * R();
    tone(E, { t, f: 380 * k, fp: [[0.05, 1100 * k]], dur: 0.04, wave: 'sin', vol: 0.3, a: 0.003, d: 0.06, s: 0.2, r: 0.05 });
    noise(E, { t, dur: 0.03, vol: 0.1, rate: 0.5 * k, ft: 'lowpass', ff: 2500 * k, ffp: [[0.2, 400]], d: 0.15, s: 0.05, r: 0.1, send: 0.2 });
    let end = t + 0.4;
    const n = 2 + Math.floor(R() * 3);
    for (let i = 0; i < n; i++) {
      const tt = t + 0.1 + R() * 0.3;
      end = Math.max(end, inst(E, 'bell', { t: tt, f: nf(PENTA[(R() * 5) | 0] + '6'), dur: 0.03, vol: 0.04 + 0.03 * R(), send: 0.4 }));
    }
    return end;
  },
  // tile "name" without words: number n = n soft plucks walking up a pentatonic scale (so she can count by ear);
  // timbre per suit: 筒 bell, 條 zheng, 萬 music box; honours = one warm 3-note chord
  tile(E, t, o, R) {
    const code = o.code || 'd1';
    const scale = ['C5', 'D5', 'E5', 'G5', 'A5', 'C6', 'D6', 'E6', 'G6'];
    if (!/^[dbc][1-9]$/.test(code)) {
      ['C5', 'E5', 'G5'].forEach((n, i) => inst(E, 'zheng', { t: t + i * 0.03, f: nf(n), dur: 0.12, vol: 0.12, send: 0.4 }));
      return t + 0.8;
    }
    const n = +code[1], timbre = code[0] === 'd' ? 'bell' : code[0] === 'b' ? 'zheng' : 'mbox';
    const gap = n <= 3 ? 0.17 : n <= 6 ? 0.12 : 0.09;
    let end = t;
    for (let i = 0; i < n; i++) {
      const f = nf(scale[i]) / (timbre === 'bell' ? 2 : 1);
      end = inst(E, timbre, { t: t + i * gap, f, dur: 0.06, vol: timbre === 'bell' ? 0.16 : 0.15, send: 0.35 });
    }
    return end + 0.2;
  },
  twinkle(E, t, o, R) {
    const pent = ['C6', 'D6', 'E6', 'G6', 'A6', 'C7'];
    const n = pent[o.note != null ? o.note % pent.length : Math.floor(R() * pent.length)];
    return inst(E, 'bell', { t, f: nf(n) / 2, dur: 0.05, vol: 0.17, send: 0.5 });
  },
  whoosh(E, t, o, R) {
    return noise(E, { t, dur: 0.2, vol: 0.14, mode: 'long', rate: 1, ft: 'bandpass', ff: 300 + 100 * R(), fq: 1.2, ffp: [[0.18, 1800 + 600 * R()], [0.36, 900]], a: 0.12, d: 0.1, s: 0.6, r: 0.14 });
  },
  cheer(E, t, o, R) { dipBgm(E, t, 2.0); return playJingle(E, 'cheer', t, 1, R); },
  big(E, t, o, R) { dipBgm(E, t, 3.4); return playJingle(E, 'big', t, 1, R); },
  question(E, t, o, R) { return playJingle(E, 'question', t, 1, R); },
  levelup(E, t, o, R) { dipBgm(E, t, 1.5); return playJingle(E, 'levelup', t, 1, R); },
  done(E, t, o, R) { dipBgm(E, t, 2.4); return playJingle(E, 'done', t, 1, R); },
  score(E, t) {
    inst(E, 'mbox', { t, f: nf('C6') / 2, dur: 0.04, vol: 0.14 });
    return inst(E, 'mbox', { t: t + 0.06, f: nf('G6') / 2, dur: 0.06, vol: 0.15, send: 0.3 });
  },

  // ---- park additions
  select(E, t, o, R) {
    // sparkly rising music-box triplet + shimmer
    const base = (R() * 3) | 0;
    const sc = ['C5', 'D5', 'E5', 'G5', 'A5', 'C6', 'D6', 'E6', 'G6'];
    let end = t;
    for (let i = 0; i < 3; i++) {
      end = inst(E, 'zheng', { t: t + i * 0.06, f: nf(sc[base + i * 2]), dur: 0.05, vol: 0.15 + i * 0.02, send: 0.4 });
    }
    inst(E, 'bell', { t: t + 0.12, f: nf(sc[base + 4]), dur: 0.05, vol: 0.07, send: 0.5 });
    for (let i = 0; i < 3; i++) tone(E, { t: t + 0.18 + i * 0.05 + R() * 0.03, f: 2600 + R() * 1400, dur: 0.01, wave: 'sin', vol: 0.025, a: 0.002, d: 0.12, s: 0.05, r: 0.1, send: 0.6 });
    return end;
  },
  paint(E, t, o, R) {
    // soft wet "bloop": a rising sine blob with a dark splat underneath
    E.pm = Math.pow(2, (R() * 10 - 4) / 12);
    const f0 = 150 + 50 * R(), f1 = f0 * (2.3 + 0.6 * R());
    tone(E, { t, f: f0, fp: [[0.07, f1], [0.2, f1 * 0.92]], dur: 0.1, wave: 'sin', vol: 0.38, a: 0.006, d: 0.15, s: 0.25, r: 0.1, send: 0.25 });
    tone(E, { t: t + 0.01, f: f1 * 1.5, fp: [[0.06, f1 * 2]], dur: 0.03, wave: 'sin', vol: 0.06, a: 0.004, d: 0.06, s: 0.1, r: 0.05 });
    noise(E, { t, dur: 0.04, vol: 0.12, rate: 0.3 + 0.2 * R(), ft: 'lowpass', ff: 1400 + 600 * R(), ffp: [[0.12, 300]], a: 0.004, d: 0.1, s: 0.1, r: 0.1 });
    return t + 0.45;
  },
  brush(E, t, o, R) {
    E.pm = 0.9 + 0.2 * R();
    noise(E, { t, dur: 0.008, vol: 0.08 + 0.03 * R(), rate: 0.7, ft: 'bandpass', ff: 2600 + 1600 * R(), fq: 1.5, a: 0.002, d: 0.02, s: 0.1, r: 0.02 });
    return tone(E, { t, f: 1500 + 500 * R(), dur: 0.004, wave: 'sin', vol: 0.05, a: 0.002, d: 0.02, s: 0.05, r: 0.015 });
  },
  bounce(E, t, o, R) {
    const v = o.v == null ? 0.7 : Math.max(0, Math.min(1, +o.v || 0));
    const size = o.size == null ? 0.5 : Math.max(0, Math.min(1, +o.size || 0));
    E.pm = 1 + (R() - 0.5) * 0.12;
    const f = 620 * Math.pow(2, -size * 1.6); // small ~620 Hz, big ~200 Hz
    const vol = 0.05 + 0.3 * v;
    tone(E, { t, f: f * 0.7, fp: [[0.025, f * 1.12], [0.16, f * 0.85]], dur: 0.06, wave: 'sin', vol, a: 0.003, d: 0.12, s: 0.15, r: 0.08 });
    tone(E, { t, f: f * 2.01, fp: [[0.06, f * 1.6]], dur: 0.015, wave: 'sin', vol: vol * 0.15, a: 0.002, d: 0.04, s: 0.1, r: 0.03 });
    return noise(E, { t, dur: 0.01, vol: vol * 0.25, rate: 0.2, ft: 'lowpass', ff: 700 - 300 * size, r: 0.03 });
  },
  plop(E, t, o, R) {
    // lands in the basket: soft low plop then a happy two-note marimba "yay"
    E.pm = 1;
    const k = 0.92 + 0.16 * R();
    tone(E, { t, f: 320 * k, fp: [[0.1, 120 * k]], dur: 0.06, wave: 'sin', vol: 0.36, a: 0.003, d: 0.1, s: 0.2, r: 0.08 });
    noise(E, { t, dur: 0.03, vol: 0.08, rate: 0.25, ft: 'lowpass', ff: 900, d: 0.06, s: 0.1, r: 0.06 });
    const motifs = [['G5', 'C6'], ['E5', 'A5'], ['C5', 'G5'], ['D5', 'G5', 'B5']];
    const m = motifs[(R() * motifs.length) | 0];
    let end = t;
    m.forEach((n, i) => { end = inst(E, 'mar', { t: t + 0.08 + i * 0.08, f: nf(n), dur: 0.1, vol: 0.24, send: 0.3 }); });
    inst(E, 'mbox', { t: t + 0.08 + m.length * 0.08, f: nf(m[m.length - 1]), dur: 0.1, vol: 0.08, send: 0.5 });
    return end + 0.2;
  },
  flip(E, t, o, R) {
    noise(E, { t, dur: 0.07, vol: 0.1, rate: 0.9, ft: 'bandpass', ff: 700 + 300 * R(), fq: 1.1, ffp: [[0.09, 3200 + 800 * R()]], a: 0.04, d: 0.04, s: 0.5, r: 0.05 });
    drum(E, R() < 0.5 ? 'wb' : 'wl', t + 0.1, E.sfxBus, 1.1, false);
    return t + 0.25;
  },
  match(E, t, o, R) {
    const motifs = [['C5', 'E5', 'G5'], ['G4', 'C5', 'E5'], ['E5', 'G5', 'C6'], ['C5', 'G5']];
    const m = motifs[(R() * motifs.length) | 0];
    let end = t;
    m.forEach((n, i) => {
      const last = i === m.length - 1;
      inst(E, 'zheng', { t: t + i * 0.085, f: nf(n), dur: last ? 0.3 : 0.08, vol: 0.24, send: 0.35 });
      end = inst(E, 'bell', { t: t + i * 0.085, f: nf(n) * 2, dur: last ? 0.3 : 0.08, vol: 0.09, send: 0.45 });
    });
    for (let i = 0; i < 4; i++) tone(E, { t: t + 0.25 + i * 0.06 + R() * 0.03, f: 2400 + R() * 1600, dur: 0.01, wave: 'sin', vol: 0.02, a: 0.002, d: 0.15, s: 0.05, r: 0.12, send: 0.6 });
    return end;
  },
  nomatch(E, t, o, R) {
    // gentle "aww": two soft falling ocarina notes
    E.pm = Math.pow(2, ((R() * 4) | 0) / 12 - 2 / 12);
    const a = nf('E5'), b = nf('C5') * (R() < 0.5 ? 1 : 1.06);
    tone(E, { t, f: a, fp: [[0.16, a * 0.97]], dur: 0.15, wave: 'flu', vol: 0.18, a: 0.03, d: 0.12, s: 0.7, r: 0.08, vib: [5, 12, 0.06] });
    return tone(E, { t: t + 0.2, f: b * 1.03, fp: [[0.35, b * 0.94]], dur: 0.3, wave: 'flu', vol: 0.17, a: 0.04, d: 0.2, s: 0.65, r: 0.2, vib: [5, 16, 0.08], send: 0.3 });
  },
  bubble(E, t, o, R) {
    E.pm = 0.8 + 0.5 * R();
    const f = 420;
    tone(E, { t, f, fp: [[0.045, f * 2.6]], dur: 0.04, wave: 'sin', vol: 0.22, a: 0.003, d: 0.05, s: 0.25, r: 0.04 });
    return tone(E, { t: t + 0.035, f: f * 3.2, dur: 0.01, wave: 'sin', vol: 0.04, a: 0.002, d: 0.05, s: 0.05, r: 0.05, send: 0.4 });
  },
  // ---- mahjong tiles
  clack(E, t, o, R) {
    // two tiles knocking: two short woody clicks a few ms apart (second softer), random pitch each time
    E.pm = 1;
    const k = 0.85 + 0.3 * R();
    const hit = (tt, v, kk) => {
      tone(E, { t: tt, f: 1750 * kk, fp: [[0.03, 1600 * kk]], dur: 0.004, wave: 'sin', vol: 0.2 * v, a: 0.0015, d: 0.03, s: 0.02, r: 0.025 });
      tone(E, { t: tt, f: 2930 * kk, dur: 0.003, wave: 'sin', vol: 0.07 * v, a: 0.0015, d: 0.015, s: 0.02, r: 0.012 });
      tone(E, { t: tt, f: 420 * kk, fp: [[0.04, 360 * kk]], dur: 0.006, wave: 'sin', vol: 0.16 * v, a: 0.002, d: 0.04, s: 0.05, r: 0.03 });
      return noise(E, { t: tt, dur: 0.004, vol: 0.1 * v, rate: 0.6, ft: 'bandpass', ff: 2600 * kk, fq: 3, a: 0.001, d: 0.015, s: 0.05, r: 0.015 });
    };
    hit(t, 1, k);
    return hit(t + 0.03 + 0.03 * R(), 0.55, k * (0.92 + 0.16 * R())) + 0.05;
  },
  slide(E, t, o, R) {
    // tile pushed across felt: soft dark brushed whoosh, settles with a tiny tap
    const k = 0.85 + 0.3 * R();
    noise(E, { t, dur: 0.16, vol: 0.12, rate: 0.5, ft: 'bandpass', ff: 500 * k, fq: 0.7, ffp: [[0.12, 1100 * k], [0.24, 700 * k]], a: 0.05, d: 0.1, s: 0.6, r: 0.08 });
    noise(E, { t, dur: 0.14, vol: 0.035, rate: 0.9, ft: 'highpass', ff: 3000, a: 0.06, d: 0.08, s: 0.5, r: 0.06 });
    tone(E, { t: t + 0.22, f: 900 * k, dur: 0.004, wave: 'sin', vol: 0.06, a: 0.002, d: 0.03, s: 0.02, r: 0.02 });
    return t + 0.32;
  },
  pung(E, t, o, R) {
    // 碰! three of a kind: a soft knock then a bright 3-note pluck chord (strummed) + bell on top
    E.pm = 1;
    const roots = ['C5', 'D5', 'F5', 'G5'];
    const f = nf(roots[(R() * roots.length) | 0]);
    drum(E, 'wl', t, E.sfxBus, 0.8, false);
    let end = t;
    [1, 1.26, 1.498].forEach((m, i) => { end = inst(E, 'zheng', { t: t + 0.03 + i * 0.022, f: f * m, dur: 0.35, vol: 0.18, send: 0.4 }); });
    inst(E, 'bell', { t: t + 0.1, f: f * 2, dur: 0.3, vol: 0.09, send: 0.5 });
    return end;
  },
  chow(E, t, o, R) {
    // 吃! 1-2-3 in a row: ascending do-re-mi pluck run (mirrors the three tiles), little bell answer
    E.pm = 1;
    const starts = [['C5', 'D5', 'E5'], ['D5', 'E5', 'F#5'], ['F5', 'G5', 'A5'], ['G5', 'A5', 'B5']];
    const ns = starts[(R() * starts.length) | 0];
    let end = t;
    ns.forEach((n, i) => { end = inst(E, 'zheng', { t: t + i * 0.12, f: nf(n), dur: i === 2 ? 0.35 : 0.1, vol: 0.19 + i * 0.02, send: 0.35 }); });
    drum(E, 'wb', t, E.sfxBus, 0.5, false);
    drum(E, 'wb', t + 0.12, E.sfxBus, 0.5, false);
    drum(E, 'wl', t + 0.24, E.sfxBus, 0.6, false);
    inst(E, 'bell', { t: t + 0.38, f: nf(ns[2]) * 2, dur: 0.2, vol: 0.07, send: 0.5 });
    return end;
  },
  win(E, t, o, R) {
    // 胡啦! ~2.5 s finale: guzheng fanfare + bells + soft little firecracker pops
    dipBgm(E, t, 2.8);
    const end = playJingle(E, 'win', t, 1, R);
    E.pm = 1;
    for (let i = 0; i < 9; i++) {
      const tt = t + 1.0 + i * 0.13 + R() * 0.08;
      const k = 0.8 + 0.4 * R();
      noise(E, { t: tt, dur: 0.006, vol: 0.06 + 0.03 * R(), rate: 0.5 * k, ft: 'lowpass', ff: 2400 * k, ffp: [[0.08, 600]], a: 0.001, d: 0.05, s: 0.05, r: 0.05, send: 0.25 });
      tone(E, { t: tt, f: 300 * k, fp: [[0.03, 140 * k]], dur: 0.01, wave: 'sin', vol: 0.06, a: 0.002, d: 0.03, s: 0.1, r: 0.03 });
    }
    for (let i = 0; i < 5; i++) {
      inst(E, 'bell', { t: t + 1.6 + i * 0.12 + R() * 0.05, f: nf(['G5', 'A5', 'B5', 'D6', 'E6'][(R() * 5) | 0]), dur: 0.03, vol: 0.035, send: 0.5 });
    }
    return end;
  },
};

function dipBgm(E, t, len) {
  const g = E.jingleG.gain;
  hold(g, t);
  g.linearRampToValueAtTime(0.4, t + 0.1);
  g.setValueAtTime(0.4, t + len - 0.3);
  g.linearRampToValueAtTime(1, t + len + 0.4);
}

// ---------------------------------------------------------------- magnet (continuous)
function magnetAt(E, level, t) {
  const ctx = E.ctx;
  let M = E.mag;
  if (level == null) {
    if (!M) return;
    M.out.gain.setTargetAtTime(0, t, 0.018);
    for (const o of M.oscs) o.stop(t + 0.2);
    M.lfo.onended = () => { try { M.out.disconnect(); } catch (e) {} };
    E.mag = null;
    return;
  }
  level = Math.max(0, Math.min(1, +level || 0));
  if (!M) {
    M = E.mag = { oscs: [] };
    M.out = ctx.createGain();
    M.out.gain.setValueAtTime(0, t);
    M.out.connect(E.sfxBus);
    const send = ctx.createGain();
    send.gain.value = 0.25;
    M.out.connect(send);
    send.connect(E.echo);
    M.trem = ctx.createGain();
    M.trem.gain.value = 0.75;
    M.trem.connect(M.out);
    M.lfo = ctx.createOscillator();
    M.lfo.frequency.setValueAtTime(5, t);
    const lg = ctx.createGain();
    lg.gain.value = 0.25;
    M.lfo.connect(lg);
    lg.connect(M.trem.gain);
    M.voices = [['sin', 1, 0.6], ['tri', 1.0035, 0.8], ['sin', 2.003, 0.3]].map(([w, mul, v]) => {
      const o = ctx.createOscillator();
      o.setPeriodicWave(E.waves[w]);
      const g = ctx.createGain();
      g.gain.value = v;
      o.connect(g);
      g.connect(M.trem);
      M.oscs.push(o);
      return { o, mul };
    });
    M.oscs.push(M.lfo);
    const f0 = 330 * Math.pow(2, level * 1.4);
    for (const v of M.voices) v.o.frequency.setValueAtTime(f0 * v.mul, t);
    for (const o of M.oscs) o.start(t);
  }
  const f = 330 * Math.pow(2, level * 1.4);
  for (const v of M.voices) v.o.frequency.setTargetAtTime(f * v.mul, t, 0.05);
  M.lfo.frequency.setTargetAtTime(5 + level * 7, t, 0.05);
  M.out.gain.setTargetAtTime(0.03 + level * 0.11, t, 0.04);
}

// ---------------------------------------------------------------- public API
function playSfx(E, name, opts, t) {
  const fn = SFX[name];
  if (!fn) return 0;
  const o = opts || {};
  const R = rng(o.seed);
  // every effect comes out in a slightly different key each time, so nothing repeats exactly
  const STEPS = [0, 0, 2, -2, 3, -3, 5, -5];
  E.pm = Math.pow(2, STEPS[(R() * STEPS.length) | 0] / 12 + (R() - 0.5) * 0.03); // + a few cents of drift
  try { return fn(E, t, o, R); } finally { E.pm = 1; }
}

/** Test hook: schedule a sound on any BaseAudioContext starting at t=0.05. Returns duration to render. */
export function _renderTo(ctx, name, opts = {}) {
  const E = buildEngine(ctx);
  ctx.__E = E; // test introspection (voice-cap rejections)
  const t = 0.05;
  const [kind, id] = name.split(':');
  if (kind === 'sfx') return playSfx(E, id, opts, t) + 0.8;
  if (kind === 'bgm') {
    const p = makePlayer(E, SONG_ALIAS[id] || id, t, rng(opts.seed));
    p.pitch = 1;
    const secs = opts.seconds || 10;
    pump(E, p, secs);
    return secs + 1;
  }
  if (kind === 'magnet') {
    for (let i = 0; i <= 40; i++) magnetAt(E, i / 40, t + i * 0.05);
    magnetAt(E, 0.4, t + 2.3);
    magnetAt(E, null, t + 2.8);
    return 3.2;
  }
  if (kind === 'mix') {
    const p = makePlayer(E, 'lesson', t);
    pump(E, p, 6);
    playSfx(E, 'select', {}, 0.5);
    for (let i = 0; i < 6; i++) playSfx(E, 'clack', { seed: i + 1 }, 0.7 + i * 0.09);
    playSfx(E, 'slide', {}, 1.3);
    playSfx(E, 'pung', {}, 1.6);
    playSfx(E, 'chow', {}, 1.9);
    playSfx(E, 'match', {}, 2.2);
    playSfx(E, 'win', {}, 2.6);
    for (let i = 0; i < 6; i++) playSfx(E, 'tap', { seed: i + 19 }, 3.0 + i * 0.2);
    return 7;
  }
  return 0;
}
export function _songInfo(name) {
  const s = SONGS[SONG_ALIAS[name] || name]();
  const stepDur = 60 / s.bpm / 4;
  return { bpm: s.bpm, steps: s.steps, stepDur, loopSecs: s.steps * stepDur };
}
export const SFX_NAMES = Object.keys(SFX);
export const BGM_NAMES = Object.keys(SONGS);

const NOOP = {
  unlock() {}, sfx() {}, bgm() {}, setMuted() {}, duck() {}, magnet() {},
  get muted() { return false; }, get ctx() { return null; },
};

export function createAudio() {
  const AC = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext);
  if (!AC) return NOOP;
  let E = null, dead = false;
  let muted = false, ducked = false, want = null;
  const players = [];
  let timer = null;

  function ensure() {
    if (E || dead) return E;
    try {
      const ctx = new AC({ latencyHint: 'interactive' });
      E = buildEngine(ctx);
      E.master.gain.value = muted ? 0 : MASTER;
      E.duckG.gain.value = ducked ? 0.25 : 1;
      if (ctx.addEventListener) ctx.addEventListener('statechange', () => { if (ctx.state === 'running') startWanted(); });
    } catch (e) {
      dead = true;
      E = null;
    }
    return E;
  }
  const running = () => E && E.ctx.state === 'running';

  function tick() {
    if (!E) return;
    const until = E.ctx.currentTime + STEP_LOOKAHEAD;
    for (let i = players.length - 1; i >= 0; i--) {
      const p = players[i];
      if (p.dead && E.ctx.currentTime > p.deadAt) {
        players.splice(i, 1);
        setTimeout(() => { try { p.g.disconnect(); } catch (e) {} }, 1500);
        continue;
      }
      if (!p.dead) pump(E, p, until);
    }
    if (!players.length && timer) { clearInterval(timer); timer = null; }
  }
  function fadeOutAll(t) {
    for (const p of players) {
      if (p.dead) continue;
      p.dead = true;
      p.deadAt = t + XFADE + 0.05;
      hold(p.g.gain, t);
      p.g.gain.linearRampToValueAtTime(0, t + XFADE);
    }
  }
  function startWanted() {
    if (!running()) return;
    const cur = players.find((p) => !p.dead);
    if ((cur && cur.name) === want) return;
    const t = E.ctx.currentTime;
    fadeOutAll(t);
    if (want) {
      const p = makePlayer(E, want, t + 0.06);
      p.g.gain.setValueAtTime(0, t);
      p.g.gain.linearRampToValueAtTime(1, t + XFADE);
      players.push(p);
      pump(E, p, t + STEP_LOOKAHEAD);
    }
    if (!timer) timer = setInterval(tick, TICK_MS);
  }
  function ramp(param, v, secs) {
    const t = E.ctx.currentTime;
    hold(param, t);
    param.linearRampToValueAtTime(v, t + secs);
  }

  return {
    unlock() {
      try {
        if (!ensure()) return;
        const ctx = E.ctx;
        if (ctx.state !== 'running' && ctx.resume) {
          const pr = ctx.resume();
          if (pr && pr.then) pr.then(startWanted, () => {});
        }
        const b = ctx.createBuffer(1, 1, ctx.sampleRate);
        const s = ctx.createBufferSource();
        s.buffer = b;
        s.connect(ctx.destination);
        s.start(0);
        startWanted();
      } catch (e) {}
    },
    sfx(name, opts) {
      try {
        if (!ensure()) return;
        if (!running()) { if (E.ctx.resume) E.ctx.resume().catch(() => {}); return; }
        playSfx(E, name, opts, E.ctx.currentTime + 0.01);
      } catch (e) {}
    },
    bgm(name) {
      try {
        name = SONG_ALIAS[name] || name;
        want = name && SONGS[name] ? name : null;
        if (!ensure()) return;
        startWanted();
      } catch (e) {}
    },
    setMuted(b) {
      muted = !!b;
      try { if (E) ramp(E.master.gain, muted ? 0 : MASTER, 0.06); } catch (e) {}
    },
    get muted() { return muted; },
    duck(on) {
      ducked = !!on;
      try { if (E) ramp(E.duckG.gain, ducked ? 0.25 : 1, 0.2); } catch (e) {}
    },
    magnet(level) {
      try {
        if (level == null) { if (E && E.mag) magnetAt(E, null, E.ctx.currentTime); return; }
        if (!ensure() || !running()) return;
        magnetAt(E, level, E.ctx.currentTime);
      } catch (e) {}
    },
    get ctx() { return ensure() ? E.ctx : null; },
  };
}
