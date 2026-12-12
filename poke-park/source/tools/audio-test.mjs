// Renders every sfx / bgm from src/audio/engine.js in Playwright Chromium OfflineAudioContext.
// Checks: no NaN, peak < 0.9, bgm loops seamless (no RMS hole at pass boundaries, 2+ passes rendered),
// bgm RMS well below sfx RMS, repeated sfx calls differ. Writes WAVs + env.json (50 ms RMS envelopes) to /tmp/paudio/.
// usage: node tools/audio-test.mjs [--quick]   (--quick renders bgm for 20 s only)
import { createRequire } from 'module';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = '/tmp/paudio';
fs.mkdirSync(OUT, { recursive: true });
const quick = process.argv.includes('--quick');

let src = fs.readFileSync(path.join(root, 'src/audio/engine.js'), 'utf8');
src = src.replace(/^export /gm, '') + '\nwindow.__A = { _renderTo, _songInfo, createAudio, SFX_NAMES, BGM_NAMES };\n';

const browser = await chromium.launch();
const page = await browser.newPage();
const errs = [];
page.on('pageerror', (e) => errs.push(String(e)));
page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
await page.setContent('<html><body></body></html>');
await page.addScriptTag({ content: src, type: 'module' });
await page.waitForFunction(() => window.__A);

const smoke = await page.evaluate(async () => {
  const a = window.__A.createAudio();
  const out = [];
  try {
    a.unlock(); a.sfx('tap'); a.bgm('park'); a.duck(true); a.magnet(0.5); a.magnet(null);
    a.setMuted(true); out.push('muted=' + a.muted); a.setMuted(false); a.bgm('title'); a.bgm('memory'); a.bgm(null);
    a.sfx('bounce', { v: 0.3, size: 1 }); a.sfx('nonexistent'); out.push('ctx=' + (a.ctx && a.ctx.constructor.name));
  } catch (e) { out.push('THROW ' + e); }
  const saved = window.AudioContext; window.AudioContext = undefined; window.webkitAudioContext = undefined;
  try { const n = window.__A.createAudio(); n.unlock(); n.sfx('tap'); n.bgm('park'); n.magnet(1); out.push('noop ok ctx=' + n.ctx); }
  catch (e) { out.push('NOOP THROW ' + e); }
  window.AudioContext = saved;
  return out.join(' ');
});
console.log('smoke:', smoke);

const sfxNames = await page.evaluate(() => window.__A.SFX_NAMES);
const bgmNames = await page.evaluate(() => window.__A.BGM_NAMES);
const jobs = [
  ...sfxNames.map((n) => ({ name: 'sfx:' + n, opts: { seed: 7 } })),
  { name: 'sfx:bounce', file: 'sfx_bounce_small_soft', opts: { seed: 3, v: 0.2, size: 0 } },
  { name: 'sfx:bounce', file: 'sfx_bounce_big_loud', opts: { seed: 3, v: 1, size: 1 } },
  { name: 'magnet', opts: {} },
  ...bgmNames.map((n) => ({ name: 'bgm:' + n, opts: { seed: 1, bgm: n } })),
  { name: 'mix', opts: {} },
];

let bad = 0;
const env = {};
const stats = {};
console.log('name                    dur(s)  peak    rms     onset  nan  vary  notes');
for (const job of jobs) {
  let info = null, secs = 0;
  if (job.opts.bgm) {
    info = await page.evaluate((n) => window.__A._songInfo(n), job.opts.bgm);
    secs = quick ? 20 : 2 * info.loopSecs + 4; // two passes (A + variation) and wrap into the third
    job.opts.seconds = secs;
  }
  const r = await page.evaluate(async ({ name, opts, secs }) => {
    const sr = 44100;
    const render = async (o) => {
      const maxLen = name.startsWith('bgm') ? secs + 2 : 8;
      const ctx = new OfflineAudioContext(2, Math.ceil(sr * maxLen), sr);
      window.__A._renderTo(ctx, name, o);
      const b = await ctx.startRendering();
      b.rej = ctx.__E.rej || 0;
      return b;
    };
    const buf = await render(opts);
    const L = buf.getChannelData(0), R = buf.getChannelData(1);
    let peak = 0, sum = 0, nan = 0, last = 0, first = -1;
    for (let i = 0; i < L.length; i++) {
      const a = L[i], b = R[i];
      if (!Number.isFinite(a) || !Number.isFinite(b)) { nan++; continue; }
      const m = Math.max(Math.abs(a), Math.abs(b));
      if (m > peak) peak = m;
      sum += a * a + b * b;
      if (m > 0.001) { last = i; if (first < 0) first = i; }
    }
    const n = last + 1;
    let onset = 0;
    for (let i = first; i < first + 22 && i < L.length; i++) onset = Math.max(onset, Math.abs(L[i]));
    // 50 ms RMS envelope
    const W = Math.floor(sr * 0.05), envv = [];
    for (let i = 0; i + W <= L.length; i += W) {
      let s = 0;
      for (let j = i; j < i + W; j++) s += L[j] * L[j] + R[j] * R[j];
      envv.push(+Math.sqrt(s / (2 * W)).toFixed(5));
    }
    // variation between calls (sfx): render with a different seed, compare
    let vary = null;
    if (name.startsWith('sfx')) {
      const b2 = await render({ ...opts, seed: (opts.seed || 1) + 101 });
      const L2 = b2.getChannelData(0);
      let d = 0, e = 0;
      for (let i = 0; i < L.length; i++) { d += (L[i] - L2[i]) ** 2; e += L[i] * L[i]; }
      vary = Math.sqrt(d / Math.max(e, 1e-9));
    }
    const len = Math.min(L.length, n + 2205);
    const ab = new ArrayBuffer(44 + len * 4);
    const dv = new DataView(ab);
    const ws = (o, s) => { for (let i = 0; i < s.length; i++) dv.setUint8(o + i, s.charCodeAt(i)); };
    ws(0, 'RIFF'); dv.setUint32(4, 36 + len * 4, true); ws(8, 'WAVE'); ws(12, 'fmt ');
    dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, 2, true);
    dv.setUint32(24, sr, true); dv.setUint32(28, sr * 4, true); dv.setUint16(32, 4, true); dv.setUint16(34, 16, true);
    ws(36, 'data'); dv.setUint32(40, len * 4, true);
    for (let i = 0; i < len; i++) {
      dv.setInt16(44 + i * 4, Math.max(-1, Math.min(1, L[i] || 0)) * 32767, true);
      dv.setInt16(46 + i * 4, Math.max(-1, Math.min(1, R[i] || 0)) * 32767, true);
    }
    let bin = '';
    const u8 = new Uint8Array(ab);
    for (let i = 0; i < u8.length; i += 0x8000) bin += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000));
    return { rej: buf.rej, dur: n / sr, peak, rms: Math.sqrt(sum / (2 * Math.max(1, n))), nan, onset, env: envv, vary, wav: btoa(bin) };
  }, { name: job.name, opts: job.opts, secs });
  const file = path.join(OUT, (job.file || job.name.replace(':', '_')) + '.wav');
  fs.writeFileSync(file, Buffer.from(r.wav, 'base64'));
  env[job.file || job.name] = { env: r.env, loop: info && info.loopSecs };
  stats[job.name] = r;
  const notes = [];
  let ok = r.nan === 0 && r.peak < 0.9 && r.peak > 0.005;
  if (info) {
    // seamless: around each pass boundary the 50 ms RMS never collapses vs the song's median
    // 0.5 s RMS windows
    const e5 = [];
    for (let i = 0; i + 10 <= r.env.length; i += 10) e5.push(Math.sqrt(r.env.slice(i, i + 10).reduce((a, x) => a + x * x, 0) / 10));
    const sorted = e5.slice(0, Math.floor((secs - 1) / 0.5)).sort((a, b) => a - b);
    const med = sorted[sorted.length >> 1];
    for (let k = 1; k * info.loopSecs < secs - 0.5; k++) {
      const c = Math.round((0.05 + k * info.loopSecs) / 0.5);
      const mn = Math.min(...e5.slice(c - 2, c + 2));
      notes.push(`b${k}@${(k * info.loopSecs).toFixed(1)}s min/med=${(mn / med).toFixed(2)}`);
      if (mn < 0.5 * med) { ok = false; notes.push('GAP'); }
    }
    notes.push(`loop=${info.loopSecs.toFixed(1)}s x2 voiceCapDrops=${r.rej}`);
  }
  if (r.vary != null) { notes.push(''); if (r.vary < 0.05) { ok = false; notes.push('IDENTICAL'); } }
  if (!ok) bad++;
  console.log(
    `${(job.file || job.name).padEnd(23)} ${r.dur.toFixed(2).padStart(6)}  ${r.peak.toFixed(3)}  ${r.rms.toFixed(4)}  ${r.onset.toFixed(3)}  ${r.nan}  ${r.vary == null ? '  -  ' : r.vary.toFixed(2).padStart(5)}  ${notes.join(' ')}${ok ? '' : '  <-- FAIL'}`
  );
}
// loudness balance: bgm RMS must sit clearly under sfx RMS
const sfxR = sfxNames.map((n) => stats['sfx:' + n].rms).sort((a, b) => a - b);
const sfxMed = sfxR[sfxR.length >> 1];
for (const n of bgmNames) {
  const ratio = stats['bgm:' + n].rms / sfxMed;
  const ok = ratio < 0.6;
  if (!ok) bad++;
  console.log(`balance ${n.padEnd(8)} bgmRMS/sfxMedianRMS = ${ratio.toFixed(2)} (${(20 * Math.log10(ratio)).toFixed(1)} dB)${ok ? '' : '  <-- FAIL'}`);
}
fs.writeFileSync(path.join(OUT, 'env.json'), JSON.stringify(env));
if (errs.length) { console.log('page errors:', errs); bad++; }
await browser.close();
console.log(bad ? `FAILED (${bad})` : 'ALL OK', '-> WAVs + env.json in', OUT);
process.exit(bad ? 1 : 0);
