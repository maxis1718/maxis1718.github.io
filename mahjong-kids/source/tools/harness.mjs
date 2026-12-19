// Playwright harness. import { open } from './harness.mjs'; const h = await open({device:'iphone'});
// h.page (Playwright page), h.lesson(i) opens lesson i, h.hub(), h.shot(path), h.errors. Real touch via h.page.touchscreen.tap(x,y)
// or h.page.tap(selector). Voice clips served from ../voice/. window.__mj = { app, openLesson, showHub }.
import { chromium } from 'playwright';
import { readFileSync, existsSync } from 'fs';
import path from 'path';
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
export const DEVICES = {
  iphone: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true },
  se: { viewport: { width: 375, height: 667 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
  ipad: { viewport: { width: 820, height: 1180 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
  ipadland: { viewport: { width: 1180, height: 820 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
  landscape: { viewport: { width: 844, height: 390 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true },
  desktop: { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 },
};
export async function open({ device = 'iphone' } = {}) {
  const browser = await chromium.launch();
  const ctx = await browser.newContext(DEVICES[device]);
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  const html = readFileSync(path.join(ROOT, 'dist/index.html'), 'utf8');
  await page.route('**/*', async (route) => {
    const u = route.request().url(); let m;
    if ((m = u.match(/mahjong-kids\/voice\/(\w+)\.mp3/))) { const f = path.join(ROOT, '../voice', m[1] + '.mp3'); return existsSync(f) ? route.fulfill({ body: readFileSync(f), contentType: 'audio/mpeg' }) : route.fulfill({ status: 404 }); }
    if (u.startsWith('https://mj.test/mahjong-kids/')) return route.fulfill({ body: html, contentType: 'text/html' });
    return route.abort();
  });
  await page.goto('https://mj.test/mahjong-kids/');
  await page.waitForTimeout(400);
  return {
    page, browser, errors,
    lesson: async (i) => { await page.evaluate((i) => window.__mj.openLesson(i), i); await page.waitForTimeout(500); },
    hub: async () => { await page.evaluate(() => window.__mj.showHub()); await page.waitForTimeout(300); },
    shot: (p) => page.screenshot({ path: p }),
    close: () => browser.close(),
  };
}
