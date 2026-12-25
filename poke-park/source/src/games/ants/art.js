// 螞蟻搬家 — art: pixel ants (4 directions x 4 leg frames, cached), chunky blocks, crates, slots, the ant hole.
import { PAL, shade, tint, mix, roundRect } from '../../ui/kit.js';
import { drawText } from '../../ui/text.js';

const R = Math.round;
export const SAND = '#f7e4c2', SAND2 = '#efd3a6', SAND3 = '#e2bf8c';
function mk(w, h) { const c = document.createElement('canvas'); c.width = Math.max(1, w); c.height = Math.max(1, h); return c; }

// ---------------------------------------------------------------- ants
const BODY = '#c4573a', BODY_HI = '#f08e62', BODY_LO = '#93402e', LEG = '#5a3128';
// up-facing ant, hand-drawn (body 7 wide in an 11x14 grid; legs animated in a tripod gait)
const ANT_UP = [
  '...g...g...',
  '....g.g....',
  '...kkkkk...',
  '..kbwbwbk..',
  '..kbbbbbk..',
  '...kkbkk...',
  '....kbk....',
  '...kkbkk...',
  '...kbhbk...',
  '..kbhbbbk..',
  '..kbbbbbk..',
  '..kbbbblk..',
  '...kbblk...',
  '....kkk....',
];
function antGrid(frame) {
  const g = ANT_UP.map((r) => r.split(''));
  const sw = [1, 0, -1, 0][frame & 3];
  const legs = [[5, -1], [7, 0], [8, 1]]; // knee row, tip bias
  legs.forEach(([kr, bias], i) => {
    for (const side of [0, 1]) {
      const tri = (i % 2 === 0) === (side === 0) ? 1 : -1;
      const tip = Math.max(0, Math.min(13, kr + bias - sw * tri));
      const kx = side ? 8 : 2, tx = side ? 10 : 0, mx = side ? 9 : 1;
      if (g[kr][kx] === '.') g[kr][kx] = 'g';
      g[kr][mx] = 'g';
      g[tip][tx] = 'g';
      if (Math.abs(tip - kr) > 1) g[(tip + kr) >> 1][tx] = 'g';
    }
  });
  return g;
}
const COLS = { k: PAL.ink, b: BODY, h: BODY_HI, l: BODY_LO, w: '#ffffff', g: LEG };
function rot(g, dir) { // 0 right, 1 down, 2 left, 3 up (base)
  const H = g.length, W = g[0].length;
  if (dir === 3) return g;
  if (dir === 1) return g.slice().reverse();
  const o = Array.from({ length: W }, () => new Array(H).fill('.'));
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (dir === 0) o[x][H - 1 - y] = g[y][x]; // cw: up -> right
    else o[W - 1 - x][y] = g[y][x];           // ccw: up -> left
  }
  return o;
}
const antCache = new Map();
/** -> canvas for (dir 0..3, frame 0..3, scale 1|2). Centre = (w/2, h/2). */
export function antSprite(dir, frame, sc = 1) {
  const key = dir * 100 + frame * 10 + sc;
  let c = antCache.get(key);
  if (c) return c;
  const g = rot(antGrid(frame), dir), H = g.length, W = g[0].length;
  c = mk(W * sc, H * sc + sc);
  const x2 = c.getContext('2d');
  // soft shadow
  x2.fillStyle = 'rgba(74,44,42,0.18)';
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (g[y][x] === 'k' || g[y][x] === 'b') x2.fillRect(x * sc, (y + 1) * sc, sc, sc);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const ch = g[y][x]; if (ch === '.') continue;
    x2.fillStyle = COLS[ch]; x2.fillRect(x * sc, y * sc, sc, sc);
  }
  antCache.set(key, c);
  return c;
}

// ---------------------------------------------------------------- blocks
/** Chunky toy block filling (x,y,s,s). */
export function drawBlock(ctx, x, y, w, h, col) {
  x = R(x); y = R(y); w = R(w); h = R(h);
  if (w < 2 || h < 2) { ctx.fillStyle = col; ctx.fillRect(x, y, Math.max(1, w), Math.max(1, h)); return; }
  const e = w >= 9 ? 2 : 1;
  ctx.fillStyle = mix(PAL.ink, col, 0.45); ctx.fillRect(x, y, w, h);            // seam
  ctx.fillStyle = shade(col, 0.28); ctx.fillRect(x, y, w - 1, h - 1);          // side
  ctx.fillStyle = col; ctx.fillRect(x, y, w - 1, h - 1 - e);                   // face
  ctx.fillStyle = tint(col, 0.5); ctx.fillRect(x, y, w - 1, 1); ctx.fillRect(x, y, 1, h - 1 - e);
  if (w >= 9) { ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.fillRect(x + 2, y + 2, Math.max(1, (w >> 2)), 1); ctx.fillRect(x + 2, y + 2, 1, Math.max(1, (w >> 3))); }
}
/** Tiny carried cube with ink outline, centred. */
export function drawCube(ctx, cx, cy, s, col) {
  s = Math.max(3, R(s));
  const x = R(cx - s / 2), y = R(cy - s / 2);
  ctx.fillStyle = PAL.ink; ctx.fillRect(x - 1, y - 1, s + 2, s + 2);
  ctx.fillStyle = shade(col, 0.25); ctx.fillRect(x, y, s, s);
  ctx.fillStyle = col; ctx.fillRect(x, y, s, s - 1);
  ctx.fillStyle = tint(col, 0.55); ctx.fillRect(x, y, s, 1); ctx.fillRect(x, y, 1, s - 1);
}

/** Render the whole picture (blocks over sand, soft shadows) into canvas c (sized N*cell). */
export function renderPicture(c, cells, N, cell, pal, hidden) {
  const g = c.getContext('2d');
  g.fillStyle = SAND; g.fillRect(0, 0, c.width, c.height);
  // sand grain in empty cells
  for (let i = 0; i < N * N; i++) {
    if (cells[i] >= 0 && !(hidden && hidden[i])) continue;
    const x = (i % N) * cell, y = ((i / N) | 0) * cell;
    const h = (i * 2654435761) >>> 0;
    g.fillStyle = SAND2;
    g.fillRect(x + (h % cell), y + ((h >> 8) % cell), 1, 1);
    if (cell > 10) g.fillRect(x + ((h >> 4) % cell), y + ((h >> 12) % cell), 1, 1);
  }
  // shadows cast down-right onto empty sand
  g.fillStyle = 'rgba(150,100,60,0.22)';
  for (let i = 0; i < N * N; i++) {
    if (cells[i] < 0 || (hidden && hidden[i])) continue;
    const X = i % N, Y = (i / N) | 0, x = X * cell, y = Y * cell;
    const e = (j) => j >= 0 && j < N * N && (cells[j] < 0 || (hidden && hidden[j]));
    const sh = Math.max(1, R(cell / 6));
    if (Y < N - 1 && e(i + N)) g.fillRect(x + 1, y + cell, cell, sh);
    if (X < N - 1 && e(i + 1)) g.fillRect(x + cell, y + 1, sh, cell);
  }
  for (let i = 0; i < N * N; i++) {
    const v = cells[i]; if (v < 0 || (hidden && hidden[i])) continue;
    drawBlock(g, (i % N) * cell, ((i / N) | 0) * cell, cell, cell, pal[v]);
  }
}

// ---------------------------------------------------------------- crates & slots
/** A colour crate: chunky toy box with the count. opts {press, glow, wob, alpha, small} */
export function drawCrate(ctx, x, y, s, col, n, opts = {}) {
  x = R(x); y = R(y); s = R(s);
  const p = opts.press || 0, sq = R(p * 2), D = Math.max(3, R(s / 10));
  const X = x - sq, Wd = s + sq * 2, top = y + R(p * (D - 1)), H = s - R(p * (D - 1));
  const r = Math.max(3, R(s / 6));
  if (opts.glow) {
    const k = opts.glow;
    roundRect(ctx, X - 4, top - 4, Wd + 8, H + 8, r + 4, mix('#fff7c2', '#ffffff', k * 0.5));
    roundRect(ctx, X - 2, top - 2, Wd + 4, H + 4, r + 2, mix('#ffd43b', '#ffe066', k));
  }
  roundRect(ctx, X + 1, top + 3, Wd, H, r, 'rgba(74,44,42,0.16)');
  roundRect(ctx, X, top, Wd, H, r, PAL.ink);
  roundRect(ctx, X + 2, top + 2, Wd - 4, H - 4, r - 2, shade(col, 0.32));
  roundRect(ctx, X + 2, top + 2, Wd - 4, H - 4 - D, r - 2, col);
  // lid band (crate look) + slats
  const lb = Math.max(4, R(s * 0.22));
  roundRect(ctx, X + 2, top + 2, Wd - 4, lb, r - 2, tint(col, 0.35));
  ctx.fillStyle = shade(col, 0.18); ctx.fillRect(X + 3, top + 2 + lb, Wd - 6, 1);
  ctx.fillStyle = tint(col, 0.7); ctx.fillRect(X + r, top + 3, Wd - r * 2, 1);
  // corner bolts
  ctx.fillStyle = shade(col, 0.3);
  const bo = Math.max(3, R(s * 0.12));
  ctx.fillRect(X + bo, top + H - D - bo - 1, 2, 2); ctx.fillRect(X + Wd - bo - 2, top + H - D - bo - 1, 2, 2);
  // number
  if (n != null) {
    const sc = s >= 34 ? 2 : 1;
    const ty = top + 2 + lb + R((H - 4 - D - lb) / 2) - 7 * sc + (sc === 2 ? 1 : 0);
    drawText(ctx, String(n), X + (Wd >> 1), ty, { scale: sc, color: '#ffffff', outline: PAL.ink, align: 'center' });
  }
}
export function drawSlot(ctx, x, y, s, active) {
  x = R(x); y = R(y); s = R(s);
  const r = Math.max(3, R(s / 6));
  roundRect(ctx, x - 1, y - 1, s + 2, s + 2, r + 1, active ? '#ffe066' : '#e9cfa6');
  roundRect(ctx, x, y, s, s, r, '#f0d9b5');
  roundRect(ctx, x + 1, y + 1, s - 2, 3, r - 1, '#dcbf94');
  ctx.fillStyle = '#e3c79d';
  const c = s >> 1; ctx.fillRect(x + c - 3, y + c, 7, 1); ctx.fillRect(x + c, y + c - 3, 1, 7);
}

// ---------------------------------------------------------------- hole
const holeCache = new Map();
export function holeSprite(w) {
  w = Math.max(20, R(w) & ~1);
  let c = holeCache.get(w);
  if (c) return c;
  const h = R(w * 0.5);
  c = mk(w + 4, h + 4);
  const g = c.getContext('2d');
  const ell = (cx, cy, rx, ry, col) => { g.fillStyle = col; for (let y = -ry; y <= ry; y++) { const k = Math.sqrt(Math.max(0, 1 - (y / ry) ** 2)); const hw = R(rx * k); g.fillRect(R(cx - hw), R(cy + y), hw * 2, 1); } };
  const cx = (w + 4) / 2, cy = (h + 4) / 2;
  ell(cx, cy + 1, w / 2 + 1, h / 2 + 1, PAL.ink);
  ell(cx, cy, w / 2, h / 2, '#c89462');
  ell(cx, cy - 1, w / 2 - 1, h / 2 - 2, '#dcae7c');
  ell(cx, cy + 1, w * 0.3, h * 0.27, '#5a3326');
  ell(cx, cy + 2, w * 0.26, h * 0.2, '#2e1a16');
  // pebbles
  g.fillStyle = '#b37f50'; g.fillRect(R(cx - w * 0.38), R(cy), 2, 1); g.fillRect(R(cx + w * 0.34), R(cy - 2), 2, 1);
  g.fillStyle = '#f0c896'; g.fillRect(R(cx - w * 0.2), R(cy - h * 0.3), 3, 1); g.fillRect(R(cx + w * 0.12), R(cy - h * 0.32), 2, 1);
  holeCache.set(w, c);
  return c;
}

/** Fast-forward button icon (two triangles). */
export function drawFF(ctx, cx, cy, col) {
  ctx.fillStyle = col;
  for (let i = 0; i < 5; i++) { ctx.fillRect(cx - 5 + 0, cy - 4 + i, i + 1, 1); ctx.fillRect(cx - 5, cy + 4 - i, i + 1, 1); }
  for (let i = 0; i < 5; i++) { ctx.fillRect(cx + 0, cy - 4 + i, i + 1, 1); ctx.fillRect(cx, cy + 4 - i, i + 1, 1); }
}
