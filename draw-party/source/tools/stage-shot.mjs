import { build } from 'esbuild'; import { chromium } from 'playwright';
const [hab, seed = '5', w = '1180', h = '820', out = '/tmp/s.png', n = '12', steps = '600'] = process.argv.slice(2);
const js = (await build({ entryPoints: ['tools/stage-test.js'], bundle: true, write: false, format: 'iife' })).outputFiles[0].text;
const b = await chromium.launch({ executablePath: process.env.CHROME || '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome' }), p = await b.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: 1.5 });
p.on('pageerror', (e) => console.log('ERR', e.message)); p.on('console', (m) => m.type() !== 'log' && console.log(m.text()));
await p.setContent('<style>body{margin:0}canvas{width:100vw;height:100vh;display:block}</style><canvas></canvas>'); await p.addScriptTag({ content: js });
console.log(await p.evaluate(async ([a, s, n, st]) => { const t = performance.now(); mkStage(a, s); const t1 = performance.now(); await fill(n); const t2 = performance.now(); run(st); const t3 = performance.now(); for (let i = 0; i < 10; i++) { S.step(1); S.draw(); } S.g.getImageData(0, 0, 1, 1); return { build: t1 - t | 0, bakeAll: t2 - t1 | 0, frame: (performance.now() - t3) / 10 | 0 }; }, [hab, +seed, +n, +steps]));
await p.screenshot({ path: out }); await b.close();
