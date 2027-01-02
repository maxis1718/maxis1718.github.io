// Is the town believable? Every step, for every car: tyres on a road surface, no driving through each other, planes above everything.
import { build } from 'esbuild'; import { chromium } from 'playwright';
const js = (await build({ stdin: { contents: "import './tools/stage-test.js'; import { surface } from './src/world/traffic.js'; window.surface = surface;", resolveDir: '.' }, bundle: true, write: false, format: 'iife' })).outputFiles[0].text;
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome' }); let bad = 0; const sum = { up: 0, down: 0, cross: 0 };
for (const [w, h, seed] of [[1180, 820, 5], [820, 1180, 7], [1920, 1080, 9], [390, 760, 3], [1180, 820, 6], [820, 1180, 8]]) {
  const p = await b.newPage({ viewport: { width: w, height: h } }); p.on('pageerror', (e) => { bad++; console.log('ERR', e.message); }); await p.setContent('<style>body{margin:0}canvas{width:100vw;height:100vh;display:block}</style><canvas></canvas>'); await p.addScriptTag({ content: js });
  const r = await p.evaluate(async (seed) => {
    mkStage('city', seed); S.recycle = () => {}; const H = S.deckH, all = ['scooter', 'motorbike', 'car', 'bus', 'police', 'firetruck', 'truck', 'ambulance', 'plane', 'jumbo', 'mixer', 'dumper', 'digger', 'train', 'heli'], k = seed % 2 ? all.slice(0, 10) : all.slice(5);
    await S.restore(k.map((a, i) => ({ id: 'x' + i, o: demo(a, 2) }))); const top = (b) => { const q = b.rig.box, K = 3.2; return ((Math.min(100 * K, q.y + q.h) - q.y) / (100 * K)) * b.size; };
    const R = { cars: 0, offRoad: 0, maxFloat: 0, through: 0, planeLow: 0, tight: 1e9, seen: {}, where: '' }; let shot = 0;
    for (let i = 0; i < 15000; i++) { S.step(1); const cam = S.t * S.pan; let deckTop = S.h;
      for (const b of S.beasts) if (b.road) { if (b.wait > 0) continue; R.cars++; const X = cam + b.x, y = surface(X, b.d, H, b.y); if (y == null) { R.offRoad++; R.where ||= JSON.stringify([b.key, b.road, b.path && b.path.kind, +X.toFixed(2), +b.d.toFixed(2)]); } else { const e = b.path && b.path.kind !== 'cross' ? 0.008 : 0.001, f = Math.abs(y - b.y); if (f > e) R.maxFloat = Math.max(R.maxFloat, f); } if (b.path && !b.path.n) { b.path.n = 1; R.seen[b.path.kind] = (R.seen[b.path.kind] || 0) + 1; } if (b.path && b.path.kind === 'cross') R.tight = Math.min(R.tight, H - 0.065 - top(b));
        for (const o of S.beasts) if (o !== b && o.road && !(o.wait > 0) && Math.abs(o.d - b.d) < 0.1 && Math.abs(o.y - b.y) < 0.1 && Math.abs(o.x - b.x) < (o.size + b.size) * 0.4) R.through++;
        const s = S.screen(b.x, b.d, b.y); if (Math.abs(b.x) < S.vis(b.d)) deckTop = Math.min(deckTop, s.y - (top(b) * S.U) / b.d); }
      for (const b of S.beasts) if (!b.road) { const s = S.screen(b.x, b.d, b.y); if (s.y + (b.size * 0.3 * S.U) / b.d > deckTop) R.planeLow++; } }
    return { ...R, offRoad: R.offRoad / R.cars, through: R.through / R.cars, planeLow: R.planeLow / 15000 }; }, seed);
  const ok = r.offRoad === 0 && r.maxFloat === 0 && r.through < 0.01 && r.planeLow === 0 && r.tight > 0;  for (const k of ['up', 'down', 'cross']) sum[k] += r.seen[k] || 0; if (!ok) bad++; console.log(ok ? 'ok  ' : 'FAIL', w + 'x' + h, JSON.stringify(r)); await p.close();
}
if (Object.values(sum).some((v) => v < 10)) { bad++; console.log('FAIL roads hardly used', sum); } await b.close(); process.exitCode = bad ? 1 : 0;
