// whole party in real browsers against the local worker: 1 iPad + 3 phones
import { chromium, devices } from 'playwright'; import http from 'http'; import { readFileSync } from 'fs';
const srv = http.createServer((q, r) => { r.setHeader('content-type', 'text/html'); r.end(readFileSync('../index.html')); }).listen(8123);
const U = 'http://localhost:8123/', out = process.argv[2] || '/tmp/fl', b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome' });
const ok = (c, m) => { console.log(c ? 'ok  ' : 'FAIL', m); if (!c) process.exitCode = 1; }, s = (ms) => new Promise((r) => setTimeout(r, ms));
const mk = async (opt) => { const c = await b.newContext(opt), p = await c.newPage(); p.on('pageerror', (e) => ok(false, 'page error ' + e.message)); p.on('console', (m) => m.type() === 'error' && !/WebSocket|ERR_|Failed to load/.test(m.text()) && ok(false, 'console ' + m.text())); return p; };
const shot = (p, n) => p.screenshot({ path: `${out}-${n}.png` });
const h = await mk({ viewport: { width: 1180, height: 820 }, deviceScaleFactor: 1, hasTouch: true });
await h.goto(U); await s(1500); await shot(h, 'home'); await h.click('#tv'); await s(1200); await shot(h, 'setup'); await h.click('#setup .place:nth-child(1)'); await h.waitForSelector('#lobby', { timeout: 15000 }); await s(600);
const code = await h.evaluate(() => __dp.host.code); ok(/^[A-Z]{5}$/.test(code), 'room ' + code);
const ps = []; for (let i = 0; i < 3; i++) { const p = await mk({ ...devices['iPhone 13'], defaultBrowserType: undefined }); ps.push(p); await p.goto(U + '?r=' + code); await p.waitForFunction(() => document.querySelector('#name').value); if (!i) { await s(700); await shot(p, 'join'); } await p.click('#join .main'); await p.waitForFunction(() => document.body.dataset.page === 'draw' && __dp.draw.state === 'pick'); }
await s(500); ok((await h.textContent('#count')).trim() === '3', 'host counts 3 players'); await shot(h, 'lobby'); await shot(ps[0], 'pick');
ok(await ps[1].evaluate(() => { const b = document.querySelector('#note'), a = b.classList.contains('off'); b.click(); const c = !b.classList.contains('off'); b.click(); return a && c; }), 'party phone: music off, can be switched on');
const k0 = await ps[0].evaluate(() => __dp.draw.card(__dp.draw.at));
await ps[0].evaluate(() => { const I = __dp.input; I.push({ t: 'down', id: 1, x: 200, y: 200 }); I.push({ t: 'move', id: 1, x: 80, y: 200 }); I.push({ t: 'up', id: 1, x: 80, y: 200 }); }); await s(500);
ok(await ps[0].evaluate((k) => __dp.draw.at === 1 && __dp.draw.card(1) !== k, k0), 'swipe shows another friend');
await h.click('#start'); await s(300); ok(!(await h.isVisible('#lobby')), 'start hides the QR');
const paint = async (p) => { await p.click('#go'); await s(300); await p.evaluate(() => __dp.draw.autoColour()); };
const send = (p) => p.evaluate(() => { const d = __dp.draw, r = d.L.next; __dp.input.push({ t: 'down', id: 1, x: r.x + 20, y: r.y + 20 }); __dp.input.push({ t: 'up', id: 1, x: r.x + 20, y: r.y + 20 }); });
await paint(ps[0]); await s(200); await shot(ps[0], 'paint'); await send(ps[0]); await ps[0].waitForFunction(() => __dp.me.out && __dp.me.out.body); await s(1900); await shot(ps[0], 'awake'); ok(await h.evaluate(() => __dp.host.stage.beasts.length === 0), 'it waits on the phone until touched'); await ps[0].mouse.click(330, 300); await s(900); await shot(ps[0], 'off');
await h.waitForFunction(() => __dp.host.stage.beasts.length === 1, null, { timeout: 15000 }); ok(true, 'drawing walks onto the big screen');
await shot(h, 'enter'); ok(await h.evaluate(() => __dp.host.stage.beasts[0].x < 0), 'left the phone on the right, comes in from the left'); await ps[0].waitForFunction(() => document.body.dataset.page === 'draw' && __dp.draw.state === 'pick' && __dp.me.net.pending === 0, null, { timeout: 30000 }); ok(true, 'phone is ready for the next one');
// change place while p1 is mid-drawing and p2 is choosing
await paint(ps[1]); const before = await ps[1].evaluate(() => JSON.stringify(__dp.draw.dr.fills.map((f) => f && f.hex)));
await h.mouse.click(600, 80); await s(200); await h.click('#change'); await s(500); await shot(h, 'change'); await h.click('#move .place:nth-child(2)');
await ps[1].waitForSelector('#bubble:not([hidden])'); await s(2200); await shot(ps[1], 'moved'); await shot(ps[2], 'moved2');
await h.waitForFunction(() => __dp.host.stage.hab === 'savanna'); ok(true, 'host changed place');
await ps[2].click('#ask button', { force: true }); ok(await ps[2].evaluate(() => __dp.draw.hab === 'savanna' && __dp.draw.state === 'pick'), 'choosing player goes along');
ok(before === await ps[1].evaluate(() => JSON.stringify(__dp.draw.dr.fills.map((f) => f && f.hex))), 'unfinished drawing untouched');
await ps[1].click('#bubble', { force: true }); await ps[1].waitForFunction(() => __dp.me.out && __dp.me.out.body); ok(await ps[1].evaluate(() => __dp.mine.hab === 'savanna'), 'the phone shows the new place'); await s(900); await shot(ps[1], 'visit'); await ps[1].mouse.click(60, 300); await ps[1].waitForFunction(() => __dp.draw.state === 'pick' && __dp.draw.hab === 'savanna', null, { timeout: 30000 }); ok(true, 'after sending, draws for the new place'); ok(await h.evaluate(() => __dp.host.stage.known.size === 1), 'the late drawing visits the new place');
// host reload
await h.reload(); await s(600); await h.click('#tv'); await h.waitForSelector('#ask:not([hidden])'); await h.click('#ask button'); await h.waitForFunction(() => __dp.host.stage && __dp.host.stage.beasts.length === 1, null, { timeout: 15000 }); ok(true, 'host reload brings the animals back'); await h.click('#start');
// player offline: draws, sent after reconnect
await ps[2].context().setOffline(true); await ps[2].evaluate(() => __dp.me.net && dispatchEvent(new Event('offline'))); await paint(ps[2]); await send(ps[2]); await ps[2].waitForFunction(() => __dp.me.out && __dp.me.out.body); await ps[2].mouse.click(60, 300); await s(800); await ps[2].context().setOffline(false); await s(4000);
ok(await ps[2].evaluate(() => __dp.me.net.pending === 0), 'drawing made on bad wifi arrives');
// flood: 15 drawings, cap holds
await ps[2].evaluate(() => { const o = __dp.draw.key; for (let i = 0; i < 15; i++) { const d = { a: 'lion', d: 1, f: Array(30).fill(i % 11), b: {} }; __dp.me.net.draw('flood' + i, d); } });
await s(1500); const q = await h.evaluate(async () => { const S = __dp.host.stage; for (let i = 0; i < 9000 && (S.queue.length || S.busy); i++) { S.step(1); if (i % 20 === 0) await new Promise((r) => setTimeout(r, 1)); } return [S.queue.length, S.beasts.filter((b) => !b.leaving).length]; }); ok(q[0] === 0 && q[1] === 12, 'queue drains, 12 on stage ' + q);
await shot(h, 'stage');
// end room while p1 is drawing
await paint(ps[1]); await h.evaluate(() => document.querySelector('#end').click()); await s(300); await shot(h, 'end'); await h.click('#ask button:nth-child(2)'); await ps[1].waitForSelector('#ask:not([hidden])', { timeout: 8000 }); await s(300); await shot(ps[1], 'ended');
await ps[1].click('#ask button.main', { force: true }); ok(await ps[1].evaluate(() => __dp.draw.state === 'paint' && __dp.draw.touched), 'keeps drawing alone, same picture'); await send(ps[1]); await s(4500); ok(await ps[1].evaluate(() => document.body.dataset.page === 'mine' && __dp.mine.beasts.length === 1), 'it now lives on the phone'); await shot(ps[1], 'mine');
const late = await mk({ ...devices['iPhone 13'] }); await late.goto(U + '?r=' + code); await late.waitForSelector('#ask:not([hidden])'); await shot(late, 'gone'); ok(true, 'old link explains itself');
await b.close(); srv.close();
