// every place, every friend: draw it alone on a phone, check it comes alive without errors; then a picture of home
import { chromium, devices } from 'playwright'; import http from 'http'; import { readFileSync } from 'fs';
const srv = http.createServer((q, r) => { r.setHeader('content-type', 'text/html'); r.end(readFileSync('../index.html')); }).listen(8124), b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome' });
let bad = 0; const c = await b.newContext({ ...devices['iPhone 13'] }), p = await c.newPage(); p.on('pageerror', (e) => { bad++; console.log('ERR', e.message); }); p.on('console', (m) => m.type() === 'error' && !/Failed to load|ERR_/.test(m.text()) && (bad++, console.log('ERR', m.text())));
await p.goto('http://localhost:8124/'); await p.waitForTimeout(2500); await p.screenshot({ path: '/tmp/pl-home.png' }); const n = await p.locator('#home .place').count(); console.log('places', n);
for (let i = 0; i < n; i++) {
  await p.evaluate((i) => document.querySelectorAll('#home .place')[i].click(), i); await p.waitForTimeout(300); const hab = await p.evaluate(() => __dp.me.hab); await p.screenshot({ path: `/tmp/pl-${hab}-pick.png` });
  const keys = await p.evaluate(() => { const d = __dp.draw; d.card(20); return [...new Set(d.deck)]; });
  for (const k of keys) { const r = await p.evaluate(async (k) => { const d = __dp.draw; d.openPaint(k); d.touched = true; d.autoColour(); d.release(); const t = performance.now(); while (!(__dp.me.out && __dp.me.out.body && __dp.me.out.o.a === k)) { await new Promise((r) => setTimeout(r, 50)); if (performance.now() - t > 9000) return 'TIMEOUT'; } for (let i = 0; i < 400; i++) __dp.mine.step(1); __dp.mine.draw(); document.querySelector('#again').click(); return 'ok'; }, k); if (r !== 'ok') { bad++; console.log(hab, k, r); } }
  await p.evaluate(() => { __dp.draw.openPaint(__dp.draw.deck[0]); __dp.draw.autoColour(); __dp.draw.release(); }); await p.waitForTimeout(3200); await p.screenshot({ path: `/tmp/pl-${hab}.png` }); console.log(hab, keys.join(' ')); await p.evaluate(() => document.querySelector('#mhome').click()); await p.waitForTimeout(200);
}
console.log(bad ? 'BAD ' + bad : 'all places ok'); await b.close(); srv.close();
