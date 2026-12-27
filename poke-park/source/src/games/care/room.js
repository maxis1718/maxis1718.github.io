// Procedural pixel art for the pet-raising game: eggs (with hint patterns + cracks), bed, heart jar, toys (shape x
// colour), the big thought cloud, picture frames, cover props. Everything integer-pixel, ink outlined, cached.
import { PAL, shade, tint, roundRect } from '../../ui/kit.js';
import { MAPS, mapCanvas, disc, ellipse } from './art.js';
import './maps2.js';

const R = Math.round;
const INK = PAL.ink;
function mk(w, h) { const c = document.createElement('canvas'); c.width = Math.max(1, w | 0); c.height = Math.max(1, h | 0); return c; }

// ---------- toys: 4 shapes x 4 colours ----------
export const TOY_COLS = { red: '#ff6b6b', blue: '#4dabf7', yellow: '#ffd43b', green: '#69db7c' };
export const TOY_SHAPES = ['ball', 'star', 'block', 'heart'];
const TOY_ROWS = {
  ball: ['..ccccc..', '.cwwcccc.', 'cwwcccccC', 'cwcccccCC', 'cccccccCC', 'ccccccCCC', 'cccccCCCC', '.cCCCCCC.', '..CCCCC..'],
  star: ['.....c.....', '....ccc....', '...cwccc...', 'ccccwccccCC', '.cccccccCC.', '..ccccccC..', '..cccccCC..', '.ccccCcccC.', '.cccC..cCC.', '.cC.....CC.'],
  block: ['ccccccccC', 'cwwwwwccC', 'cwccccccC', 'cwccccccC', 'ccccccccC', 'ccccccccC', 'ccccccccC', 'ccccccccC', 'CCCCCCCCC'],
  heart: ['.cc...cc.', 'cwwc.cccC', 'cwcccccCC', 'ccccccCCC', '.ccccCCC.', '..ccCCC..', '...cCC...', '....C....'],
};
for (const sh of TOY_SHAPES) for (const [cn, col] of Object.entries(TOY_COLS)) MAPS['toy_' + sh + '_' + cn] = { p: { c: col, C: shade(col, 0.25), w: '#ffffff' }, rows: TOY_ROWS[sh] };
export const toyKind = (toy) => 'toy_' + toy.shape + '_' + toy.col;

// ---------- eggs ----------
const eggCache = new Map();
/** Egg canvas (h px tall) for a line's egg style. crack 0..3. */
export function eggCanvas(egg, h, crack = 0) {
  h = Math.max(16, R(h)) & ~1;
  const key = egg.pat + egg.base + h + ':' + crack;
  let c = eggCache.get(key); if (c) return c;
  if (eggCache.size > 40) eggCache.clear();
  const w = R(h * 0.78), W = w + 4, H = h + 4;
  c = mk(W, H); const g = c.getContext('2d');
  const cx = W / 2, cy = H / 2 + h * 0.04, ry = h / 2, rx = w / 2;
  const inside = (x, y) => { const t = (y - cy) / ry; if (t < -1.08 || t > 0.92) return false; const tt = Math.max(-1, Math.min(1, t + 0.06)); const half = rx * Math.sqrt(Math.max(0, 1 - tt * tt)) * (0.9 + 0.12 * tt); return Math.abs(x + 0.5 - cx) <= half; };
  const m = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) m[y * W + x] = inside(x, y) ? 1 : 0;
  const on = (x, y) => x >= 0 && y >= 0 && x < W && y < H && m[y * W + x];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (on(x, y)) {
      const nx = (x - cx) / rx, ny = (y - cy) / ry;
      let col = egg.base;
      if (nx + ny * 0.3 > 0.55) col = egg.dark;
      else if (nx + ny * 0.3 > 0.3 && (x + y) % 2) col = egg.dark;
      // patterns
      const u = x - cx, v = y - cy;
      if (egg.pat === 'zig') { const band = R(Math.abs(((u / (h * 0.1)) % 2 + 2) % 2 - 1) * h * 0.08); if (v > -h * 0.02 + band - h * 0.03 && v < band + h * 0.05) col = egg.pc; if (v > -h * 0.34 + band * 0.6 && v < -h * 0.3 + band * 0.6) col = egg.pc; }
      else if (egg.pat === 'wave') { const wv = Math.sin(u / (h * 0.07)) * h * 0.035; if (Math.abs(v - wv) < h * 0.035) col = egg.pc; if (Math.abs(v - h * 0.24 - wv) < h * 0.03) col = egg.pc; }
      else if (egg.pat === 'flame') { const fl = ((u / (h * 0.14)) % 1 + 1) % 1, tip = h * 0.38 - Math.abs(fl - 0.5) * h * 0.55; if (v > h * 0.48 - tip) col = egg.pc; if (v > h * 0.48 - tip * 0.55 && fl > 0.3 && fl < 0.7) col = '#ffd43b'; }
      else if (egg.pat === 'spots') { for (const [sx, sy, sr] of [[-0.18, -0.2, 0.09], [0.16, 0.05, 0.11], [-0.12, 0.25, 0.07], [0.12, -0.33, 0.05], [-0.25, 0.05, 0.05]]) if (Math.hypot(u - sx * h, v - sy * h) < sr * h) col = egg.pc; }
      g.fillStyle = col; g.fillRect(x, y, 1, 1);
    } else if (on(x - 1, y) || on(x + 1, y) || on(x, y - 1) || on(x, y + 1)) { g.fillStyle = INK; g.fillRect(x, y, 1, 1); }
  }
  // highlight
  g.fillStyle = '#ffffff'; g.fillRect(R(cx - rx * 0.45), R(cy - ry * 0.5), Math.max(2, R(h * 0.05)), Math.max(3, R(h * 0.12))); g.fillRect(R(cx - rx * 0.3), R(cy - ry * 0.68), Math.max(2, R(h * 0.04)), Math.max(2, R(h * 0.04)));
  // cracks
  if (crack > 0) {
    g.fillStyle = INK;
    const paths = [[[0, -0.42], [0.06, -0.34], [-0.03, -0.27], [0.07, -0.2], [0.0, -0.13]], [[-0.1, -0.02], [-0.04, 0.03], [-0.13, 0.09], [-0.05, 0.14], [-0.15, 0.2]], [[0.2, -0.1], [0.12, -0.04], [0.2, 0.02], [0.1, 0.08], [0.18, 0.14]]];
    for (let i = 0; i < Math.min(3, crack); i++) {
      const p = paths[i];
      for (let j = 0; j < p.length - 1; j++) {
        const x0 = cx + p[j][0] * h, y0 = cy + p[j][1] * h, x1 = cx + p[j + 1][0] * h, y1 = cy + p[j + 1][1] * h, n = Math.max(1, R(Math.hypot(x1 - x0, y1 - y0)));
        for (let k = 0; k <= n; k++) { const xx = R(x0 + (x1 - x0) * k / n), yy = R(y0 + (y1 - y0) * k / n); if (on(xx, yy)) g.fillRect(xx, yy, Math.max(1, R(h / 60)), Math.max(1, R(h / 60))); }
      }
    }
  }
  c.footPad = 2;
  eggCache.set(key, c);
  return c;
}

// ---------- big thought cloud ----------
/** Cloud body centred at (x, y) of size w x h, with a trail of puffs toward (tx, ty). */
export function drawCloud(ctx, x, y, w, h, tx, ty, opts = {}) {
  x = R(x); y = R(y); w = R(w); h = R(h);
  const fill = opts.fill || '#ffffff', glow = opts.glow;
  const r = Math.min(R(h * 0.32), 16);
  const puffs = [];
  const nx = Math.max(2, R(w / (r * 1.6)));
  for (let i = 0; i <= nx; i++) { const px = x - w / 2 + (w * i) / nx; puffs.push([px, y - h / 2, r], [px, y + h / 2, r]); }
  const ny = Math.max(1, R(h / (r * 1.6)));
  for (let i = 1; i < ny; i++) { const py = y - h / 2 + (h * i) / ny; puffs.push([x - w / 2, py, r], [x + w / 2, py, r]); }
  // trail
  const dx = tx - x, dy = ty - y, d = Math.hypot(dx, dy) || 1;
  const ex = x + (dx / d) * (w / 2 + r * 0.6) * Math.min(1, Math.abs(dx / d) + 0.3), ey = y + (dy / d) * (h / 2 + r * 0.6);
  const trail = [[ex + (tx - ex) * 0.15, ey + (ty - ey) * 0.15, Math.max(3, R(r * 0.45))], [ex + (tx - ex) * 0.55, ey + (ty - ey) * 0.55, Math.max(2, R(r * 0.28))]];
  if (glow) { for (const [px, py, pr] of puffs) disc(ctx, px, py, pr + 4, glow); roundRect(ctx, x - w / 2 - 4, y - h / 2 - 4, w + 8, h + 8, 6, glow); }
  for (const [px, py, pr] of puffs) disc(ctx, px, py, pr + 1, INK);
  roundRect(ctx, x - w / 2 - 1, y - h / 2 - 1, w + 2, h + 2, 4, INK);
  for (const [px, py, pr] of trail) disc(ctx, px, py, pr + 1, INK);
  for (const [px, py, pr] of puffs) disc(ctx, px, py, pr, fill);
  ctx.fillStyle = fill; ctx.fillRect(x - R(w / 2), y - R(h / 2), w, h);
  for (const [px, py, pr] of trail) disc(ctx, px, py, pr, fill);
  ctx.fillStyle = '#e7f5ff'; ctx.fillRect(x - R(w / 2) + 2, y + R(h / 2) + R(r * 0.6), w - 4, 1);
}

// ---------- heart jar ----------
/** Glass jar w x h at (x, y) filled to k (0..1) with hearts. full = sparkle edge. */
export function drawJar(ctx, x, y, w, h, k, t, full) {
  x = R(x); y = R(y); w = R(w); h = R(h);
  const lidH = Math.max(4, R(h * 0.14));
  roundRect(ctx, x + 2 - 1, y - 1, w - 4 + 2, lidH + 2, 3, INK);
  roundRect(ctx, x + 2, y, w - 4, lidH, 2, '#ff8fab'); ctx.fillStyle = '#ffc9de'; ctx.fillRect(x + 4, y + 1, w - 8, 1);
  const by = y + lidH;
  roundRect(ctx, x - 1, by - 1, w + 2, h - lidH + 2, 6, INK);
  roundRect(ctx, x, by, w, h - lidH, 5, full ? '#fff3bf' : '#e7f5ff');
  const ih = h - lidH - 4, fh = R(ih * Math.max(0, Math.min(1, k)));
  if (fh > 0) {
    roundRect(ctx, x + 2, by + 2 + ih - fh, w - 4, fh, 3, '#ff8fab');
    // little hearts pattern
    const hc = mapCanvas('heart', 1);
    for (let yy = by + 2 + ih - 7, row = 0; yy >= by + 2 + ih - fh; yy -= 7, row++) for (let xx = x + 3 + (row % 2) * 3; xx < x + w - 8; xx += 7) ctx.drawImage(hc, xx, yy);
  }
  ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.fillRect(x + 2, by + 3, 2, Math.max(2, R(ih * 0.5)));
  if (full && ((t / 8) | 0) % 2) { ctx.fillStyle = '#ffffff'; ctx.fillRect(x + w - 4, by + 2, 2, 2); ctx.fillRect(x - 3, by + R(ih * 0.4), 2, 2); }
}

// ---------- bed ----------
/** Bed standing on the floor: (cx, footY), width w. Returns mattress top y. */
export function drawBed(ctx, cx, footY, w, night) {
  cx = R(cx); footY = R(footY); w = R(w);
  const h = R(w * 0.34), x = cx - (w >> 1), top = footY - h;
  const wood = night ? '#8d6aa6' : '#c08a52', wood2 = night ? '#6e5290' : '#a0703a';
  // headboard (left)
  roundRect(ctx, x - 1, top - R(h * 0.7) - 1, R(w * 0.12) + 2, R(h * 1.7) + 2, 4, INK);
  roundRect(ctx, x, top - R(h * 0.7), R(w * 0.12), R(h * 1.7), 3, wood);
  // frame
  roundRect(ctx, x - 1, footY - R(h * 0.55) - 1, w + 2, R(h * 0.55) + 2, 3, INK);
  roundRect(ctx, x, footY - R(h * 0.55), w, R(h * 0.55), 2, wood);
  ctx.fillStyle = wood2; ctx.fillRect(x + 2, footY - 3, w - 4, 2);
  // mattress
  const my = top + R(h * 0.15);
  roundRect(ctx, x + R(w * 0.1) - 1, my - 1, R(w * 0.88) + 2, R(h * 0.35) + 2, 4, INK);
  roundRect(ctx, x + R(w * 0.1), my, R(w * 0.88), R(h * 0.35), 3, night ? '#d0bfff' : '#ffffff');
  // pillow
  roundRect(ctx, x + R(w * 0.13) - 1, my - R(h * 0.25) - 1, R(w * 0.2) + 2, R(h * 0.32) + 2, 4, INK);
  roundRect(ctx, x + R(w * 0.13), my - R(h * 0.25), R(w * 0.2), R(h * 0.32), 3, night ? '#e5dbff' : '#fff0f6');
  return my;
}
/** Blanket draped over a sleeper: rect (x, y, w, h). */
export function drawBlanket(ctx, x, y, w, h, night) {
  x = R(x); y = R(y); w = R(w); h = R(h);
  roundRect(ctx, x - 1, y - 1, w + 2, h + 2, 5, INK);
  roundRect(ctx, x, y, w, h, 4, night ? '#9775fa' : '#b197fc');
  ctx.fillStyle = night ? '#b197fc' : '#d0bfff'; ctx.fillRect(x + 3, y + 2, w - 6, 2);
  ctx.fillStyle = '#ffe066'; for (let i = 0; i < 6; i++) { const sx = x + 6 + ((i * 37) % Math.max(1, w - 12)), sy = y + 6 + ((i * 19) % Math.max(1, h - 10)); ctx.fillRect(sx, sy, 2, 2); ctx.fillRect(sx - 1, sy + 1, 1, 0); }
  ctx.fillStyle = '#ffffff'; for (let i = 0; i < w - 4; i += 4) ctx.fillRect(x + 2 + i, y + h - 2, 2, 1);
}

// ---------- rug ----------
export function drawRug(ctx, cx, cy, rx, ry, dark) {
  ellipse(ctx, cx, cy, rx + 2, ry + 2, INK);
  ellipse(ctx, cx, cy, rx, ry, dark ? '#7a5fa0' : '#ff8fab');
  ellipse(ctx, cx, cy, R(rx * 0.86), R(ry * 0.76), dark ? '#8f74b5' : '#ffc9de');
  ellipse(ctx, cx, cy, R(rx * 0.6), R(ry * 0.5), dark ? '#7a5fa0' : '#ffa8c5');
}

// ---------- picture frame ----------
export function drawFrame(ctx, x, y, w, h, img, col = '#c08a52') {
  x = R(x); y = R(y); w = R(w); h = R(h);
  roundRect(ctx, x - 1, y - 1, w + 2, h + 2, 2, INK);
  ctx.fillStyle = col; ctx.fillRect(x, y, w, h);
  ctx.fillStyle = tint(col, 0.35); ctx.fillRect(x, y, w, 1); ctx.fillRect(x, y, 1, h);
  ctx.fillStyle = '#ffffff'; ctx.fillRect(x + 2, y + 2, w - 4, h - 4);
  if (img) {
    const k = Math.min((w - 6) / img.width, (h - 6) / img.height), iw = R(img.width * k), ih = R(img.height * k);
    ctx.drawImage(img, R(x + (w - iw) / 2), R(y + (h - ih) / 2), iw, ih);
  }
  ctx.fillStyle = INK; ctx.fillRect(x + (w >> 1), y - 5, 1, 4); ctx.fillRect(x + (w >> 1) - 1, y - 6, 3, 1);
}

// ---------- white flash silhouette (evolution) ----------
const whiteCache = new WeakMap();
export function whiteSil(sp) {
  let c = whiteCache.get(sp); if (c) return c;
  c = mk(sp.w, sp.h); const g = c.getContext('2d');
  g.drawImage(sp.sil, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = '#ffffff'; g.fillRect(0, 0, sp.w, sp.h);
  whiteCache.set(sp, c); return c;
}

/** A small panel strip of step icons (evening ritual / multi-step). */
export { disc, ellipse };
