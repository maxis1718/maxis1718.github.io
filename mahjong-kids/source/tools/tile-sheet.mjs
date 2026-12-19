// node tools/tile-sheet.mjs [outDir=/tmp/tiles]
// Renders contact sheets of all tiles (72px, 120px, hint variant, backs) + a b1-3/d1-3 comparison at 64px.
import { chromium, devices } from 'playwright';
import * as esbuild from 'esbuild';
import { mkdirSync } from 'fs';
import { fileURLToPath } from 'url';
import path from 'path';

const out = process.argv[2] || '/tmp/tiles';
mkdirSync(out, { recursive: true });
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const js = (await esbuild.build({
  stdin: {
    contents: `import { tileEl } from './src/tiles/tiles.js'; window.tileEl = tileEl;`,
    resolveDir: root,
  }, bundle: true, format: 'iife', write: false,
})).outputFiles[0].text;

const CODES = [
  ...[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => 'd' + n),
  ...[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => 'b' + n),
  ...[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => 'c' + n),
  'wE', 'wS', 'wW', 'wN', 'rC', 'rF', 'rP',
];

const html = `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1">
<style>body{margin:0;padding:8px;background:#2f8a55;font-family:sans-serif}
.row{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:10px}.tile{display:inline-block}.tile svg{width:100%;height:100%;display:block}
h3{color:#fff;margin:4px 0;font-size:12px}</style></head><body><div id="r"></div><script>${js}</script></body></html>`;

const browser = await chromium.launch();
const errors = [];

async function sheet(file, viewport, build) {
  const ctx = await browser.newContext({ ...devices['iPhone 13'], viewport });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.setContent(html);
  await page.evaluate(build, CODES);
  await page.waitForTimeout(400);
  await page.screenshot({ path: path.join(out, file), fullPage: true });
  await ctx.close();
}

// 1) full sheet: 72px all, backs, hint variant
await sheet('sheet.png', { width: 430, height: 900 }, (codes) => {
  const r = document.getElementById('r');
  const add = (title, list, opts) => {
    const h = document.createElement('h3'); h.textContent = title; r.append(h);
    const d = document.createElement('div'); d.className = 'row'; r.append(d);
    list.forEach((c) => d.append(window.tileEl(c, opts)));
  };
  add('72px', codes, { width: 72 });
  add('backs', ['d1', 'b1', 'c1'], { width: 72, back: true });
  add('hint 72px', codes.slice(0, 27), { width: 72, hint: true });
});

// 2) big sheet at 120px (iPad size)
await sheet('sheet120.png', { width: 820, height: 1000 }, (codes) => {
  const r = document.getElementById('r');
  const d = document.createElement('div'); d.className = 'row'; r.append(d);
  codes.forEach((c) => d.append(window.tileEl(c, { width: 120 })));
  ['d1'].forEach((c) => d.append(window.tileEl(c, { width: 120, back: true })));
});

// 3) distinguishability: b1/b2/b3 and d1/d2/d3 at 64px
await sheet('compare64.png', { width: 390, height: 300 }, () => {
  const r = document.getElementById('r');
  for (const set of [['b1', 'b2', 'b3', 'c1', 'c2'], ['d1', 'd2', 'd3', 'b1', 'b2']]) {
    const d = document.createElement('div'); d.className = 'row'; r.append(d);
    set.forEach((c) => d.append(window.tileEl(c, { width: 58 })));
  }
  const d = document.createElement('div'); d.className = 'row'; r.append(d);
  ['b1', 'b2', 'b3', 'd1', 'd2'].forEach((c) => d.append(window.tileEl(c, { width: 64 })));
});

await browser.close();
console.log(errors.length ? errors.join('\n') : 'no errors', '->', out);
