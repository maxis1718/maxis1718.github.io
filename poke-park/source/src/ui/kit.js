// UI kit — pastel "toy box" pixel style: cream paper, candy colours, warm brown ink outlines, 2-tone shading,
// soft drop shadows, squishy 3D buttons. Integer pixel grid only. Static art is cached on offscreen canvases.
// Stable API (see SPEC.md): PAL roundRect drawBg drawPanel drawTile drawIconButton drawIcon drawStar.
// Extras: shade(col,k) tint(col,k) mix(a,b,k) ICONS iconCanvas(name,col,scale) drawBall(ctx,cx,cy,r,col)
export const PAL = {
  ink: '#4a2c2a', inkSoft: '#7a4e3e', paper: '#fff3df', paper2: '#ffe7c4', white: '#ffffff',
  red: '#ff6b6b', orange: '#ffa94d', yellow: '#ffd43b', green: '#69db7c', teal: '#38d9a9', blue: '#4dabf7',
  purple: '#b197fc', pink: '#f783ac', brown: '#a0703c', black: '#343a40', gray: '#adb5bd',
  mint: '#c3fae8', peach: '#ffd8a8', lavender: '#e5dbff', sky: '#d0ebff', lemon: '#fff3bf', rose: '#ffdeeb',
};
const R = Math.round;
const SHADOW = 'rgba(74,44,42,0.16)';

function mkCanvas(w, h) {
  w = Math.max(1, w | 0); h = Math.max(1, h | 0);
  if (typeof document !== 'undefined') { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  return new OffscreenCanvas(w, h);
}

// ---------- colour helpers ----------
const ccache = new Map();
function rgb(hex) {
  if (hex[0] !== '#') return [128, 128, 128];
  const n = parseInt(hex.length === 4 ? hex.slice(1).split('').map((c) => c + c).join('') : hex.slice(1, 7), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
/** Mix two hex colours (k=0 -> a, 1 -> b). Cached. */
export function mix(a, b, k) {
  const key = a + b + k;
  let v = ccache.get(key);
  if (v) return v;
  const A = rgb(a), B = rgb(b);
  v = '#' + A.map((x, i) => R(x + (B[i] - x) * k).toString(16).padStart(2, '0')).join('');
  if (ccache.size > 2000) ccache.clear();
  ccache.set(key, v);
  return v;
}
/** Darker, warmer shade (towards ink) — used for 2-tone shading. */
export const shade = (c, k = 0.25) => mix(c, '#7a3f3a', k);
/** Lighter tint (towards white). */
export const tint = (c, k = 0.5) => mix(c, '#ffffff', k);

// ---------- shapes ----------
function rrect(ctx, x, y, w, h, r, col) {
  if (w <= 0 || h <= 0) return;
  r = Math.max(0, Math.min(r, w >> 1, h >> 1));
  ctx.fillStyle = col;
  for (let i = 0; i < r; i++) {
    const k = r - R(Math.sqrt(r * r - (r - i - 0.5) ** 2));
    ctx.fillRect(x + k, y + i, w - 2 * k, 1); ctx.fillRect(x + k, y + h - 1 - i, w - 2 * k, 1);
  }
  ctx.fillRect(x, y + r, w, h - 2 * r);
}
export function roundRect(ctx, x, y, w, h, r, col) { rrect(ctx, R(x), R(y), R(w), R(h), R(r), col); }

/** Pixel disc. */
function disc(ctx, cx, cy, r, col) {
  ctx.fillStyle = col;
  for (let y = -r; y <= r; y++) { const w = R(Math.sqrt(Math.max(0, r * r - y * y))); ctx.fillRect(cx - w, cy + y, w * 2 + 1, 1); }
}
/** Shiny toy ball with ink outline, 2-tone shading and highlight. squash: 1 = round, <1 flattened. */
export function drawBall(ctx, cx, cy, r, col, squash = 1) {
  cx = R(cx); cy = R(cy); r = Math.max(2, R(r));
  const ry = Math.max(2, R(r * squash)), rx = Math.max(2, R(r * (2 - squash)));
  const row = (yy, rrx, rry, c, dx = 0) => {
    ctx.fillStyle = c;
    for (let y = -rry; y <= rry; y++) { const w = R(rrx * Math.sqrt(Math.max(0, 1 - (y * y) / (rry * rry + 0.01)))); ctx.fillRect(cx - w + dx, cy + y + yy, w * 2 + 1, 1); }
  };
  row(0, rx + 1, ry + 1, PAL.ink);
  row(0, rx, ry, shade(col, 0.28));
  ctx.save(); ctx.beginPath(); ctx.rect(cx - rx - 2, cy - ry - 2, rx * 2 + 4, ry * 2 + 4); ctx.clip();
  row(-1, Math.max(1, rx - 1), Math.max(1, ry - 1), col, -1);
  ctx.restore();
  const hs = Math.max(1, R(r / 3.5));
  ctx.fillStyle = tint(col, 0.75);
  ctx.fillRect(cx - R(rx * 0.45), cy - R(ry * 0.5), hs + 1, hs);
  ctx.fillStyle = '#fff';
  ctx.fillRect(cx - R(rx * 0.45), cy - R(ry * 0.5), Math.max(1, hs), Math.max(1, hs - 1 || 1));
}

// ---------- backgrounds ----------
const bgCache = new Map();
function cached(key, make) {
  let c = bgCache.get(key);
  if (!c) { if (bgCache.size > 12) bgCache.clear(); c = make(); bgCache.set(key, c); }
  return c;
}
function rnd(seed) { let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
/** vertical gradient through `cols`, ordered-dithered (4x4 Bayer) between neighbouring stops */
function bands(g, x, y, w, h, cols) {
  const C = cols.map(rgb), n = C.length - 1;
  const im = g.createImageData(w, h), d = im.data;
  for (let yy = 0; yy < h; yy++) {
    const f = (yy / Math.max(1, h - 1)) * n, i = Math.min(n - 1, Math.floor(f));
    // quantise the in-between amount into 4 dither steps per stop -> soft, crisp bands
    const q = f - i, fr = q < 0.36 ? 0 : q < 0.64 ? 0.5 : 1;
    for (let xx = 0; xx < w; xx++) {
      const c = BAYER[(yy & 3) * 4 + (xx & 3)] / 16 < fr ? C[i + 1] : C[i];
      const o = (yy * w + xx) * 4; d[o] = c[0]; d[o + 1] = c[1]; d[o + 2] = c[2]; d[o + 3] = 255;
    }
  }
  g.putImageData(im, x, y);
}
/** periodic pattern canvas (W+P) x (H+P) built from a P x P tile function */
function tiled(W, H, P, drawTile) {
  const t = mkCanvas(P, P), tg = t.getContext('2d'); drawTile(tg, P);
  const c = mkCanvas(W + P, H + P), g = c.getContext('2d');
  for (let y = 0; y < H + P; y += P) for (let x = 0; x < W + P; x += P) g.drawImage(t, x, y);
  return c;
}
function cloudSprite(w, seed) {
  const h = R(w * 0.42) + 4, c = mkCanvas(w + 2, h + 2), g = c.getContext('2d'), r = rnd(seed);
  const puffs = [];
  const n = 3 + ((r() * 2) | 0);
  for (let i = 0; i < n; i++) { const px = R(w * (0.2 + 0.6 * (i / (n - 1)))), pr = R(h * (0.3 + r() * 0.22)); puffs.push([px, h - pr - 2, pr]); }
  const body = (col, grow, dy) => { for (const [px, py, pr] of puffs) disc(g, px + 1, py + 1 + dy, pr + grow, col); g.fillStyle = col; g.fillRect(R(w * 0.14) + 1, h - 6 + dy - grow, R(w * 0.72), 5 + grow); };
  body('#bcd9f2', 1, 0);
  body('#ffffff', 0, 0);
  // soft underside
  g.fillStyle = '#e8f3fd'; g.fillRect(R(w * 0.16) + 1, h - 3, R(w * 0.68), 2);
  return c;
}
function hillPath(W, base, amp, f1, f2, ph) { const ys = new Int16Array(W); for (let x = 0; x < W; x++) ys[x] = R(base - amp * (0.6 * Math.sin(x * f1 + ph) + 0.4 * Math.sin(x * f2 + ph * 2.3))); return ys; }

function buildPark(W, H) {
  const c = mkCanvas(W, H), g = c.getContext('2d');
  const hz = R(H * 0.74);
  bands(g, 0, 0, W, hz + 10, ['#a9d6fb', '#bde0fd', '#cfe9ff', '#e0f1ff', '#eef8ff', '#fff6e6']);
  // sun glow (top-left, soft rings)
  const sx = R(W * 0.16), sy = R(H * 0.09);
  disc(g, sx, sy, 22, '#f3f9ff'); disc(g, sx, sy, 16, '#fff7d6'); disc(g, sx, sy, 11, '#ffe98a'); disc(g, sx, sy, 10, '#ffde59');
  g.fillStyle = '#fff3b0'; g.fillRect(sx - 5, sy - 6, 3, 2); g.fillRect(sx - 6, sy - 4, 2, 2);
  // hills: back (blue-green), mid, front
  const layers = [
    { base: hz, amp: 10, f1: 0.021, f2: 0.047, ph: 1.2, col: '#c5ecd0', rim: '#dff7e6' },
    { base: hz + R(H * 0.06), amp: 9, f1: 0.017, f2: 0.051, ph: 3.1, col: '#a6e4b3', rim: '#c8f2d1' },
    { base: hz + R(H * 0.13), amp: 7, f1: 0.013, f2: 0.039, ph: 0.4, col: '#8fd9a0', rim: '#b5ebc0' },
  ];
  const r = rnd(W * 7 + H);
  layers.forEach((L, li) => {
    const ys = hillPath(W, L.base, L.amp, L.f1, L.f2, L.ph);
    for (let x = 0; x < W; x++) {
      g.fillStyle = shade(L.col, 0.12); g.fillRect(x, ys[x] - 1, 1, 1);
      g.fillStyle = L.rim; g.fillRect(x, ys[x], 1, 2);
      g.fillStyle = L.col; g.fillRect(x, ys[x] + 2, 1, H - ys[x]);
    }
    // grass tufts + flowers
    const n = R(W / (li === 2 ? 9 : 16));
    for (let i = 0; i < n; i++) {
      const x = R(r() * (W - 4)) + 2, y = ys[x] + 4 + R(r() * (li === 2 ? H - ys[x] - 8 : 10));
      g.fillStyle = shade(L.col, 0.18); g.fillRect(x, y, 1, 2); g.fillRect(x + 2, y, 1, 2); g.fillRect(x + 1, y - 1, 1, 3);
      if (li >= 1 && r() < 0.45) {
        const fc = ['#ffffff', '#ffc9de', '#fff3a6', '#d9ccff'][(r() * 4) | 0];
        g.fillStyle = fc; g.fillRect(x + 4, y - 2, 3, 1); g.fillRect(x + 5, y - 3, 1, 3);
        g.fillStyle = '#ffb347'; g.fillRect(x + 5, y - 2, 1, 1);
      }
    }
  });
  return c;
}
function buildPaint(W, H) {
  const P = 16;
  const c = tiled(W, H, P * 2, (g) => {
    g.fillStyle = '#fff3df'; g.fillRect(0, 0, P * 2, P * 2);
    g.fillStyle = '#ffeacd'; g.fillRect(0, 0, P, P); g.fillRect(P, P, P, P);
    g.fillStyle = '#fff8ec'; g.fillRect(0, 0, P, 1); g.fillRect(P, P, P, 1);
  });
  const g = c.getContext('2d'), r = rnd(W * 13 + H * 3);
  const cols = ['#ffc2c2', '#ffd9a8', '#fff0a0', '#bff0c8', '#bfe0ff', '#dccfff', '#ffc9de'];
  const n = R((W * H) / 2600);
  for (let i = 0; i < n; i++) {
    const x = R(r() * W), y = R(r() * H), rr = 2 + R(r() * 4), col = cols[(r() * cols.length) | 0];
    disc(g, x, y + 1, rr, shade(col, 0.12)); disc(g, x, y, rr, col);
    g.fillStyle = tint(col, 0.6); g.fillRect(x - R(rr / 2), y - R(rr / 2), 1, 1);
    if (r() < 0.6) { g.fillStyle = col; g.fillRect(x + rr + 2, y + rr - 1, 2, 2); }
    if (r() < 0.4) { g.fillStyle = col; g.fillRect(x - rr - 3, y - rr + 1, 1, 1); }
  }
  return c;
}
function buildBallsWall(W, H) {
  const P = 24;
  return tiled(W, H, P, (g) => {
    g.fillStyle = '#e3f2ff'; g.fillRect(0, 0, P, P);
    g.fillStyle = '#d4eaff'; g.fillRect(0, 0, 8, P);
    g.fillStyle = '#eef7ff'; g.fillRect(8, 0, 1, P);
    // tiny polka dots
    g.fillStyle = '#fff'; g.fillRect(15, 4, 2, 2); g.fillRect(14, 5, 4, 0);
    g.fillStyle = '#ffd6e6'; g.fillRect(15, 16, 3, 2); g.fillRect(16, 15, 1, 4);
    g.fillStyle = '#fff3b8'; g.fillRect(3, 11, 2, 2);
  });
}
function buildBallsFloor(W, H) {
  const fh = R(H * 0.16), c = mkCanvas(W, fh + 8), g = c.getContext('2d');
  // skirting board
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, W, 5);
  g.fillStyle = '#f1dcc2'; g.fillRect(0, 5, W, 1);
  g.fillStyle = '#e9c9a3'; g.fillRect(0, 6, W, 2);
  // wooden floor planks
  for (let y = 8, row = 0; y < fh + 8; y += 7, row++) {
    g.fillStyle = row % 2 ? '#f6d6ad' : '#f3cfa2'; g.fillRect(0, y, W, 7);
    g.fillStyle = '#fbe3c3'; g.fillRect(0, y, W, 1);
    g.fillStyle = '#ddb184';
    for (let x = (row * 23) % 46; x < W; x += 46) g.fillRect(x, y + 1, 1, 6);
  }
  // rug
  const rx = R(W * 0.1), rw = W - rx * 2, ry = 14;
  rrect(g, rx, ry, rw, Math.max(6, fh - 14), 4, '#ffc9de');
  rrect(g, rx + 3, ry + 3, rw - 6, Math.max(2, fh - 20), 2, '#ffdeeb');
  g.fillStyle = '#ffc9de';
  for (let x = rx + 6; x < rx + rw - 6; x += 6) g.fillRect(x, ry + 3 + R((fh - 20) / 2), 3, 1);
  return c;
}
function buildMemory(W, H) {
  const c = mkCanvas(W, H), g = c.getContext('2d');
  bands(g, 0, 0, W, H, ['#d9ccff', '#e0d4ff', '#e7dcff', '#efe2ff', '#f6e6fb', '#fdeaf3', '#ffeef2']);
  // crescent moon
  const mx = R(W * 0.8), my = R(H * 0.1);
  disc(g, mx, my, 14, '#efe7ff'); disc(g, mx, my, 10, '#fff6c8'); disc(g, mx + 5, my - 3, 9, '#e3d9ff');
  // far static stars
  const r = rnd(W * 31 + H);
  const n = R((W * H) / 1400);
  for (let i = 0; i < n; i++) { g.fillStyle = r() < 0.5 ? '#ffffff' : '#fff6c8'; g.fillRect(R(r() * W), R(r() * H), 1, 1); }
  // soft cloud bank at the bottom
  const ys = hillPath(W, R(H * 0.9), 6, 0.05, 0.11, 2);
  for (let x = 0; x < W; x++) { g.fillStyle = '#fff4f8'; g.fillRect(x, ys[x], 1, H - ys[x]); g.fillStyle = '#ffffff'; g.fillRect(x, ys[x], 1, 1); }
  return c;
}
function buildPaper(W, H) {
  return tiled(W, H, 16, (g) => {
    g.fillStyle = PAL.paper; g.fillRect(0, 0, 16, 16);
    g.fillStyle = '#ffe9cb'; g.fillRect(3, 3, 3, 3); g.fillRect(11, 11, 3, 3);
    g.fillStyle = '#fff9ef'; g.fillRect(3, 3, 1, 1); g.fillRect(11, 11, 1, 1);
  });
}

/** Animated, calm background. theme: 'park' | 'paint' | 'balls' | 'memory' | 'paper'. Cheap per frame (cached). */
export function drawBg(ctx, W, H, t = 0, theme = 'paper') {
  W = W | 0; H = H | 0;
  const key = theme + ':' + W + 'x' + H;
  if (theme === 'park') {
    ctx.drawImage(cached(key, () => buildPark(W, H)), 0, 0);
    // drifting clouds (cached sprites)
    const cl = cached('clouds', () => [cloudSprite(46, 3), cloudSprite(34, 9), cloudSprite(58, 17), cloudSprite(28, 5)]);
    const spec = [[0.08, 0.05, 0.08], [0.2, 0.27, 0.05], [0.33, 0.57, 0.065], [0.47, 0.82, 0.045]];
    spec.forEach(([yy, off, sp], i) => {
      const s = cl[i], span = W + s.width + 20;
      const x = R(((off * span + t * sp * 0.5) % span) - s.width - 10);
      ctx.drawImage(s, x, R(H * yy) + R(Math.sin(t / 90 + i) * 1));
    });
    // a pair of tiny birds gliding
    const bx = R(((t * 0.18) % (W + 80)) - 40), by = R(H * 0.15 + Math.sin(t / 50) * 4);
    ctx.fillStyle = '#7f98b5';
    for (const [dx, dy] of [[0, 0], [10, 5]]) { const f = ((t / 12 + dx) | 0) % 2; ctx.fillRect(bx + dx - 2, by + dy - f, 2, 1); ctx.fillRect(bx + dx + 1, by + dy - f, 2, 1); ctx.fillRect(bx + dx, by + dy + 1 - f, 1, 1); }
    return;
  }
  if (theme === 'paint') {
    const c = cached(key, () => buildPaint(W, H));
    ctx.drawImage(c, 0, 0);
    // a few floating pastel bubbles
    const cols = ['#ffd0d0', '#fff0a8', '#c8f2d1', '#cfe6ff', '#e5dbff'];
    for (let i = 0; i < 5; i++) {
      const span = H + 30, y = R(H + 15 - ((t * (0.12 + i * 0.03) + i * 97) % span));
      const x = R(W * (0.12 + i * 0.19) + Math.sin(t / 60 + i * 2) * 6);
      disc(ctx, x, y, 4, cols[i]); ctx.fillStyle = '#fff'; ctx.fillRect(x - 2, y - 2, 2, 1); ctx.fillRect(x - 2, y - 1, 1, 1);
    }
    return;
  }
  if (theme === 'balls') {
    const wall = cached(key + 'w', () => buildBallsWall(W, H)), floor = cached(key + 'f', () => buildBallsFloor(W, H));
    const o = R(t / 10) % 24;
    ctx.drawImage(wall, -o, -o);
    ctx.drawImage(floor, 0, H - floor.height + 8);
    return;
  }
  if (theme === 'memory') {
    ctx.drawImage(cached(key, () => buildMemory(W, H)), 0, 0);
    // twinkling stars
    const r = rnd(W + H * 7);
    const n = Math.min(40, R((W * H) / 4000));
    for (let i = 0; i < n; i++) {
      const x = R(r() * W), y = R(r() * H * 0.85), ph = r() * 6.28, sp = 0.02 + r() * 0.03;
      const k = Math.sin(t * sp + ph);
      const col = i % 3 ? '#ffffff' : '#fff2a8';
      ctx.fillStyle = col;
      if (k > 0.55) { ctx.fillRect(x - 2, y, 5, 1); ctx.fillRect(x, y - 2, 1, 5); ctx.fillStyle = '#fffbe0'; ctx.fillRect(x, y, 1, 1); }
      else if (k > -0.3) { ctx.fillRect(x - 1, y, 3, 1); ctx.fillRect(x, y - 1, 1, 3); }
      else ctx.fillRect(x, y, 1, 1);
    }
    return;
  }
  // paper (default)
  const c = cached(key, () => buildPaper(W, H));
  const o = R(t / 8) % 16;
  ctx.drawImage(c, -16 + o, -16 + o);
}

// ---------- panels & tiles ----------
function softShadow(ctx, x, y, w, h, r, dy) {
  rrect(ctx, x + 1, y + dy + 1, w, h, r, SHADOW);
  rrect(ctx, x - 1, y + dy - 1, w + 2, h + 2, r + 1, 'rgba(74,44,42,0.07)');
}
/** Flat card/panel with ink outline, inner bevel and soft shadow. opts {color, r, shadow=true} */
export function drawPanel(ctx, x, y, w, h, opts = {}) {
  x = R(x); y = R(y); w = R(w); h = R(h);
  const c = opts.color || PAL.white, r = opts.r != null ? opts.r : 8;
  if (opts.shadow !== false) softShadow(ctx, x, y, w, h, r, 3);
  rrect(ctx, x, y, w, h, r, PAL.ink);
  rrect(ctx, x + 2, y + 2, w - 4, h - 4, r - 2, shade(c, 0.1));
  rrect(ctx, x + 2, y + 2, w - 4, h - 6, r - 2, c);
  ctx.fillStyle = tint(c, 0.6);
  ctx.fillRect(x + r, y + 3, w - r * 2, 1);
  ctx.fillRect(x + 3, y + r, 1, Math.max(0, h - r * 2 - 2));
}

/** Big pressable 3D tile. opts {color, press 0..1, hl (glow outline)}. Returns the inner content rect. */
export function drawTile(ctx, x, y, w, h, opts = {}) {
  const p = Math.max(0, Math.min(1, opts.press || 0)), c = opts.color || PAL.mint;
  x = R(x); y = R(y); w = R(w); h = R(h);
  const D = h > 60 ? 5 : 3, r = Math.min(12, R(Math.min(w, h) / 7));
  const sq = R(p * Math.min(3, w * 0.02));          // squish: wider + shorter
  const X = x - sq, Wd = w + sq * 2, fy = R(p * (D - 1));
  const FH = h - D - R(p * 2);
  softShadow(ctx, X, y + fy, Wd, h - fy, r, 3 - R(p * 2));
  if (opts.hl) {
    rrect(ctx, X - 3, y + fy - 3, Wd + 6, h - fy + 6, r + 3, '#fff7c2');
    rrect(ctx, X - 2, y + fy - 2, Wd + 4, h - fy + 4, r + 2, '#ffd43b');
  }
  rrect(ctx, X, y + fy, Wd, h - fy, r, PAL.ink);
  rrect(ctx, X + 2, y + fy + 2, Wd - 4, h - fy - 4, r - 2, shade(c, 0.3));        // side
  rrect(ctx, X + 2, y + fy + 2, Wd - 4, FH - 1, r - 2, mix(PAL.ink, c, 0.25));    // seam line
  rrect(ctx, X + 2, y + fy + 2, Wd - 4, FH - 2, r - 2, shade(c, 0.1));            // face bottom shade
  rrect(ctx, X + 2, y + fy + 2, Wd - 4, FH - 5, r - 2, c);                        // face
  // top-left light: bevel line + gloss
  const fy0 = y + fy + 2;
  ctx.fillStyle = tint(c, 0.55);
  ctx.fillRect(X + r, fy0 + 1, Wd - r * 2, 1);
  ctx.fillRect(X + 3, fy0 + r - 1, 1, Math.max(0, FH - r * 2 - 2));
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(X + r - 2, fy0 + 3, 5, 1); ctx.fillRect(X + 5, fy0 + 4, 2, 4); ctx.fillRect(X + r - 2 + 7, fy0 + 3, 1, 1);
  return { x: X + 6, y: fy0 + 4, w: Wd - 12, h: FH - 12 };
}

/** Square 3D icon button (shell uses size 26). opts {press, color, iconColor, progress 0..1} */
export function drawIconButton(ctx, x, y, size, icon, opts = {}) {
  x = R(x); y = R(y); size = R(size);
  const p = Math.max(0, Math.min(1, opts.press || 0)), c = opts.color || PAL.white;
  const D = 3, r = 6, fy = R(p * 2), FH = size - D;
  softShadow(ctx, x, y + fy, size, size - fy, r, 2 - R(p));
  rrect(ctx, x, y + fy, size, size - fy, r, PAL.ink);
  rrect(ctx, x + 2, y + fy + 2, size - 4, size - fy - 4, r - 2, shade(c, 0.22));
  rrect(ctx, x + 2, y + fy + 2, size - 4, FH - 3, r - 2, c);
  ctx.fillStyle = tint(c, 0.7);
  ctx.fillRect(x + r, y + fy + 3, size - r * 2, 1);
  const icx = x + (size >> 1), icy = y + fy + 2 + ((FH - 3) >> 1);
  const ic = opts.iconColor || PAL.ink;
  if (c !== PAL.white || ic !== PAL.ink) drawIcon(ctx, icon, icx, icy + 1, shade(c, 0.22));
  else drawIcon(ctx, icon, icx, icy + 1, '#ecdccc');
  drawIcon(ctx, icon, icx, icy, ic);
  if (opts.progress > 0) {
    const k = Math.min(1, opts.progress), bw = size - 8;
    ctx.fillStyle = shade(c, 0.25); ctx.fillRect(x + 4, y + fy + FH - 5, bw, 2);
    ctx.fillStyle = PAL.orange; ctx.fillRect(x + 4, y + fy + FH - 5, R(bw * k), 2);
  }
}

// ---------- icons ----------
// '#' = icon colour, 'w' white, 'r' red, 'o' orange, 'y' yellow, 'b' blue, 'g' gray, 'k' ink, 'l' light tint of colour
const FIX = { w: '#ffffff', r: '#ff6b6b', o: '#ffa94d', y: '#ffd43b', b: '#4dabf7', g: '#c9bdb0', k: PAL.ink, G: '#69db7c', p: '#f783ac' };
export const ICONS = {
  home: [
    '......#......',
    '.....###.##..',
    '....#######..',
    '...########..',
    '..#########..',
    '.###########.',
    '#############',
    '..#########..',
    '..###...###..',
    '..###...###..',
    '..###...###..',
    '..###...###..',
  ],
  sound_on: [
    '......#......',
    '.....##...#..',
    '....###....#.',
    '...####.#...#',
    '#######..#..#',
    '#######..#..#',
    '#######..#..#',
    '#######..#..#',
    '#######..#..#',
    '...####.#...#',
    '....###....#.',
    '.....##...#..',
    '......#......',
  ],
  sound_off: [
    '......#......',
    '.....##......',
    '....###......',
    '...####......',
    '#######.##.##',
    '#######..###.',
    '#######...#..',
    '#######..###.',
    '#######.##.##',
    '...####......',
    '....###......',
    '.....##......',
    '......#......',
  ],
  star: [
    '......#......',
    '.....###.....',
    '.....###.....',
    '....#####....',
    '#############',
    '.###########.',
    '..#########..',
    '...#######...',
    '...#######...',
    '..####.####..',
    '..###...###..',
    '.##.......##.',
  ],
  heart: [
    '..###...###..',
    '.#####.#####.',
    '#ww##########',
    '#w###########',
    '#############',
    '.###########.',
    '..#########..',
    '...#######...',
    '....#####....',
    '.....###.....',
    '......#......',
  ],
  check: [
    '...........##',
    '..........###',
    '.........###.',
    '##......###..',
    '###....###...',
    '.###..###....',
    '..######.....',
    '...####......',
    '....##.......',
  ],
  arrow_right: [
    '.......#.....',
    '.......##....',
    '.......###...',
    '.......####..',
    '############.',
    '#############',
    '############.',
    '.......####..',
    '.......###...',
    '.......##....',
    '.......#.....',
  ],
  replay: [
    '....#####.#..',
    '..#########..',
    '.###.....###.',
    '.##.....####.',
    '##...........',
    '##...........',
    '##.........##',
    '##.........##',
    '.##.......##.',
    '.###.....###.',
    '..#########..',
    '....#####....',
  ],
  paint_bucket: [
    '...#######...',
    '..##.....##..',
    '.##.......##.',
    '#############',
    '#rrrrrrrrrrr#',
    '.#rr#rrr#rr#.',
    '.##r##r###r#.',
    '.##r#####r##.',
    '..#r#######..',
    '..##l######..',
    '..##l######..',
    '...#######...',
  ],
  brush: [
    '..........###',
    '.........####',
    '........####.',
    '.......####..',
    '......####...',
    '.....gggg....',
    '....gggg.....',
    '...rrrr......',
    '..rrrr.......',
    '.rrrr........',
    'rrrr.........',
    'rr...........',
  ],
  sparkle: [
    '.....#.....#.',
    '.....#....###',
    '.....#.....#.',
    '....###......',
    '...#####.....',
    '###########..',
    '...#####.....',
    '....###......',
    '.....#....#..',
    '.....#.......',
    '.....#.......',
  ],
  music: [
    '....########.',
    '....########.',
    '....#......#.',
    '....#......#.',
    '....#......#.',
    '....#......#.',
    '....#......#.',
    '.####...####.',
    '#####..#####.',
    '#####..#####.',
    '.###....###..',
  ],
  pokeball: [
    '....#####....',
    '..##rrrrr##..',
    '.#rwrrrrrrr#.',
    '.#rrrrrrrrr#.',
    '#rrrr###rrrr#',
    '#####.w.#####',
    '#wwww###wwww#',
    '.#wwwwwwwww#.',
    '.#wwwwwwwww#.',
    '..##wwwww##..',
    '....#####....',
  ],
};
const icache = new Map();
/** Cached canvas of an icon at integer scale. */
export function iconCanvas(name, col = PAL.ink, scale = 1) {
  const key = name + col + scale;
  let c = icache.get(key);
  if (c) return c;
  const rows = ICONS[name] || ['########', '########', '########', '########', '########', '########', '########', '########'];
  const w = Math.max(...rows.map((r) => r.length)), h = rows.length;
  c = mkCanvas(w * scale, h * scale);
  const g = c.getContext('2d');
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const ch = row[x];
      if (ch === '.') continue;
      g.fillStyle = ch === '#' ? col : ch === 'l' ? tint(col, 0.5) : FIX[ch] || col;
      g.fillRect(x * scale, y * scale, scale, scale);
    }
  });
  c.iw = w; c.ih = h;
  if (icache.size > 300) icache.clear();
  icache.set(key, c);
  return c;
}
/** Icon centred on (cx, cy); ~13x13 at scale 1 (crisp on a 26px button). */
export function drawIcon(ctx, name, cx, cy, col = PAL.ink, scale = 1) {
  scale = Math.max(1, R(scale));
  const c = iconCanvas(name, col, scale);
  ctx.drawImage(c, R(cx) - ((c.iw * scale) >> 1), R(cy) - ((c.ih * scale) >> 1));
}

const STAR_S = ['..#..', '.###.', '#####', '.###.', '##.##'];
/** Outlined shiny star sprite. scale < 0.9 -> small 7px star; otherwise big star at integer scale. */
export function drawStar(ctx, cx, cy, size = 1, col = PAL.yellow) {
  const small = size < 0.9;
  const k = small ? 1 : Math.max(1, R(size));
  const key = 'S' + (small ? 's' : 'b') + col + k;
  let c = icache.get(key);
  if (!c) {
    const rows = small ? STAR_S : ICONS.star;
    const w = rows[0].length, h = rows.length, W2 = w + 2, H2 = h + 3;
    const on = (x, y) => x >= 0 && y >= 0 && y < h && x < rows[y].length && rows[y][x] !== '.';
    c = mkCanvas(W2 * k, H2 * k);
    const g = c.getContext('2d');
    const px = (x, y, cc) => { g.fillStyle = cc; g.fillRect(x * k, y * k, k, k); };
    for (let y = -1; y <= h + 1; y++) for (let x = -1; x <= w; x++) {
      if (on(x, y)) continue;
      if (on(x - 1, y) || on(x + 1, y) || on(x, y - 1) || on(x, y + 1)) px(x + 1, y + 1, PAL.ink);
    }
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (on(x, y)) {
      const dark = !small && (y >= h - 3 || (x > w / 2 + 1 && y > 3 && !on(x + 1, y - 1)));
      px(x + 1, y + 1, dark ? shade(col, 0.22) : col);
    }
    if (!small) { px(6, 3, '#fff'); px(6, 4, tint(col, 0.7)); px(4, 6, tint(col, 0.6)); px(5, 6, '#fff'); }
    else px(3, 2, '#fff');
    c.iw = W2; c.ih = H2;
    icache.set(key, c);
  }
  ctx.drawImage(c, R(cx) - ((c.iw * k) >> 1), R(cy) - ((c.ih * k) >> 1));
}
