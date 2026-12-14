// Headless test harness for agents. import { open } from './harness.mjs'
//   const h = await open({ device: 'iphone' });  // iphone | se | pro | ipad | desktop | landscape
//   await h.go('color'); await h.step(60); await h.tap(x, y); await h.drag([[x,y],...]); await h.shot('/tmp/x.png');
// Events go through window.__pp.input.push in BUFFER px (h.W, h.H). Pokémon art is served from .cache/art,
// name clips from ../guess-poke/voice, our clips from ../voice. h.errors collects page errors.
import { chromium } from 'playwright';
import { readFileSync, existsSync } from 'fs';
import path from 'path';
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
export const DEVICES = {
  iphone: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true },
  se: { viewport: { width: 375, height: 667 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
  pro: { viewport: { width: 430, height: 932 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true },
  ipad: { viewport: { width: 820, height: 1180 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
  desktop: { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 },
  ipadland: { viewport: { width: 1180, height: 820 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
  landscape: { viewport: { width: 844, height: 390 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true },
};
export async function open({ device = 'iphone', manual = true } = {}) {
  const browser = await chromium.launch();
  const ctx = await browser.newContext(DEVICES[device]);
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  const html = readFileSync(path.join(ROOT, 'dist/index.html'), 'utf8');
  await page.route('**/*', async (route) => {
    const u = route.request().url();
    let m;
    if ((m = u.match(/guess-poke\/voice\/(\w+)\.mp3/))) { const f = path.join(ROOT, '../../guess-poke/voice', m[1] + '.mp3'); if (existsSync(f)) return route.fulfill({ body: readFileSync(f), contentType: 'audio/mpeg' }); return route.fulfill({ status: 404 }); }
    if ((m = u.match(/poke-park\/voice\/(\w+)\.mp3/))) { const f = path.join(ROOT, '../voice', m[1] + '.mp3'); if (existsSync(f)) return route.fulfill({ body: readFileSync(f), contentType: 'audio/mpeg' }); return route.fulfill({ status: 404 }); }
    if (u.startsWith('https://park.test/poke-park/')) return route.fulfill({ body: html, contentType: 'text/html' });
    if ((m = u.match(/official-artwork\/(\d+)\.png/))) { const f = path.join(ROOT, '.cache/art', m[1] + '.png'); if (existsSync(f)) return route.fulfill({ body: readFileSync(f), contentType: 'image/png', headers: { 'access-control-allow-origin': '*' } }); }
    return route.abort();
  });
  await page.goto('https://park.test/poke-park/');
  await page.waitForTimeout(700);
  if (manual) await page.evaluate(() => window.__pp.manual(true));
  const dims = await page.evaluate(() => ({ W: window.__pp.W, H: window.__pp.H }));
  const h = {
    page, ctx, browser, errors, W: dims.W, H: dims.H,
    step: (n = 1) => page.evaluate((n) => window.__pp.step(n), n),
    ev: (e) => page.evaluate((e) => window.__pp.input.push(e), e),
    async go(name, opts) { await page.evaluate(([n, o]) => window.__pp.go(n, o), [name, opts || {}]); await page.waitForTimeout(300); await h.step(2); },
    async tap(x, y) { await h.ev({ t: 'down', id: 1, x, y }); await h.step(3); await h.ev({ t: 'up', id: 1, x, y }); await h.step(2); },
    async drag(pts, stepsPer = 2) { await h.ev({ t: 'down', id: 1, x: pts[0][0], y: pts[0][1] }); await h.step(1);
      for (const [x, y] of pts.slice(1)) { await h.ev({ t: 'move', id: 1, x, y }); await h.step(stepsPer); }
      const [x, y] = pts[pts.length - 1]; await h.ev({ t: 'up', id: 1, x, y }); await h.step(2); },
    shot: (p) => page.screenshot({ path: p }),
    evalScene: (fn) => page.evaluate(fn),
    close: () => browser.close(),
  };
  return h;
}
