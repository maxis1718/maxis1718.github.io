// 拼圖 art: the picture (scenery card + big pixel Pokémon), the jigsaw cut (a per-pixel owner map so pieces always
// tessellate perfectly), per-piece canvases with a crisp ink edge + bevel, shadow & glow masks, and the faint ghost.
import { PAL, drawBall } from '../../ui/kit.js';

const R = Math.round;
function mk(w, h) { const c = document.createElement('canvas'); c.width = Math.max(1, w | 0); c.height = Math.max(1, h | 0); return c; }
function hex(h) { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
function disk(g, cx, cy, r, col) {
  g.fillStyle = col;
  for (let y = -r; y <= r; y++) { const w = R(Math.sqrt(Math.max(0, r * r - y * y))); g.fillRect(R(cx) - w, R(cy) + y, w * 2 + 1, 1); }
}
function ellipse(g, cx, cy, rx, ry, col) {
  g.fillStyle = col;
  for (let y = -ry; y <= ry; y++) { const w = R(rx * Math.sqrt(Math.max(0, 1 - (y / ry) ** 2))); g.fillRect(R(cx) - w, R(cy) + y, w * 2 + 1, 1); }
}

// ---------------------------------------------------------------- scenery
export const SCENES = [
  { name: 'meadow', sky: ['#a9dcff', '#bfe6ff', '#d3eeff', '#e6f6ff'], hill: '#8fdc9a', hill2: '#b4efbb', far: '#c8f0d4', sun: 'sun' },
  { name: 'beach', sky: ['#ffc9a3', '#ffd9b8', '#ffe6cc', '#fff1e0'], sea: '#8fd3f4', sea2: '#bfe8fb', hill: '#ffe1a0', hill2: '#fff0c6', sun: 'sun' },
  { name: 'night', sky: ['#7d78cf', '#9089d9', '#a69fe4', '#bdb6ee'], hill: '#71c9a3', hill2: '#9adcbd', far: '#8d9fe0', sun: 'moon' },
  { name: 'candy', sky: ['#ffc2da', '#ffd2e4', '#ffe0ec', '#ffedf4'], hill: '#a8ecd0', hill2: '#cff7e6', far: '#ffd9ea', sun: 'rainbow' },
  { name: 'lemon', sky: ['#ffe98a', '#fff0a8', '#fff5c4', '#fffadf'], hill: '#9fdf8c', hill2: '#c4f0b5', far: '#e4f5b4', sun: 'sun' },
];
// avoid a Pokémon blending into its background
const AVOID = { blue: ['meadow', 'beach'], green: ['meadow', 'lemon'], yellow: ['lemon'], pink: ['candy'], purple: ['night'], black: ['night'] };
export function sceneFor(color, k) {
  const ok = SCENES.filter((s) => !(AVOID[color] || []).includes(s.name));
  return ok[k % ok.length];
}

function cloud(g, x, y, s, col = '#ffffff') {
  const sh = 'rgba(120,150,190,0.25)';
  ellipse(g, x + 1, y + R(s * 0.45) + 1, R(s * 1.15), R(s * 0.32), sh);
  disk(g, x - R(s * 0.55), y + R(s * 0.12), R(s * 0.42), col);
  disk(g, x + R(s * 0.5), y + R(s * 0.15), R(s * 0.38), col);
  disk(g, x, y - R(s * 0.08), R(s * 0.55), col);
  ellipse(g, x, y + R(s * 0.3), R(s * 1.05), R(s * 0.28), col);
}

function drawScene(g, B, sc, seed) {
  let s = seed * 9301 + 49297;
  const rnd = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  const n = sc.sky.length, gy = R(B * 0.7);
  // sky bands with 2px dither seams
  for (let y = 0; y < gy + 4; y++) {
    const f = (y / (gy + 4)) * n, i = Math.min(n - 1, f | 0), fr = f - i;
    g.fillStyle = sc.sky[i]; g.fillRect(0, y, B, 1);
    if (i < n - 1 && fr > 0.86) { g.fillStyle = sc.sky[i + 1]; for (let x = (y & 1); x < B; x += 2) g.fillRect(x, y, 1, 1); }
  }
  const u = B / 100;
  // sun / moon / rainbow
  if (sc.sun === 'sun') {
    const cx = R(B * 0.82), cy = R(B * 0.17), r = R(9 * u);
    disk(g, cx, cy, r + R(3 * u), 'rgba(255,240,150,0.45)');
    disk(g, cx, cy, r, '#ffd43b'); disk(g, cx - R(r * 0.2), cy - R(r * 0.2), R(r * 0.65), '#ffe36e');
    g.fillStyle = '#fff6c2'; g.fillRect(cx - R(r * 0.5), cy - R(r * 0.5), Math.max(2, R(u * 1.5)), Math.max(2, R(u * 1.5)));
  } else if (sc.sun === 'moon') {
    const cx = R(B * 0.8), cy = R(B * 0.17), r = R(8 * u);
    disk(g, cx, cy, r + R(3 * u), 'rgba(255,250,210,0.25)');
    disk(g, cx, cy, r, '#fff6c8'); disk(g, cx + R(r * 0.45), cy - R(r * 0.3), R(r * 0.8), sc.sky[0]);
    g.fillStyle = '#ffffff';
    for (let i = 0; i < 14; i++) {
      const x = R(rnd() * B), y = R(rnd() * gy * 0.8), k = Math.max(1, R(u * 0.6));
      g.fillRect(x, y, k, k); if (i % 3 === 0) { g.fillRect(x - k, y, k * 3, k); g.fillRect(x, y - k, k, k * 3); }
    }
  } else if (sc.sun === 'rainbow') {
    const cx = R(B * 0.5), cy = R(B * 0.78), cols = ['#ffadad', '#ffd6a5', '#fdffb6', '#caffbf', '#9bf6ff', '#bdb2ff'];
    const w = Math.max(2, R(3 * u));
    for (let i = 0; i < cols.length; i++) disk(g, cx, cy, R(B * 0.55) - i * w, cols[i]);
    disk(g, cx, cy, R(B * 0.55) - cols.length * w, sc.sky[2]);
    // repaint the lower sky bands over the bottom of the arc inner disc for a smooth look
  }
  // clouds
  for (let i = 0; i < 3; i++) {
    const x = R(B * (0.12 + i * 0.36 + (rnd() - 0.5) * 0.08)), y = R(B * (0.1 + rnd() * 0.22));
    if (sc.sun !== 'rainbow' || i !== 1) cloud(g, x, y, R((7 + rnd() * 4) * u));
  }
  // sea strip (beach)
  if (sc.sea) {
    g.fillStyle = sc.sea; g.fillRect(0, gy - R(10 * u), B, R(12 * u));
    g.fillStyle = sc.sea2; for (let x = 0; x < B; x += R(9 * u) || 1) g.fillRect(x, gy - R(6 * u), R(4 * u), Math.max(1, R(u)));
  }
  // far hills
  if (sc.far) { ellipse(g, R(B * 0.15), gy + R(4 * u), R(B * 0.4), R(B * 0.12), sc.far); ellipse(g, R(B * 0.9), gy + R(3 * u), R(B * 0.35), R(B * 0.1), sc.far); }
  // ground: a soft round hill
  ellipse(g, R(B / 2), R(B * 1.12), R(B * 0.95), R(B * 0.42), sc.hill2);
  ellipse(g, R(B / 2), R(B * 1.14) + Math.max(2, R(2 * u)), R(B * 0.95), R(B * 0.42), sc.hill);
  g.fillStyle = sc.hill; g.fillRect(0, R(B * 0.9), B, B);
  // grass tufts & flowers
  const fl = ['#ff8fab', '#ffffff', '#ffd43b', '#b197fc'];
  for (let i = 0; i < 16; i++) {
    const x = R(rnd() * B), y = R(B * (0.8 + rnd() * 0.18)), k = Math.max(1, R(u * 0.8));
    if (Math.abs(x - B / 2) < B * 0.2 && y < B * 0.92) continue;
    if (i % 2) { g.fillStyle = sc.hill2; g.fillRect(x, y, k, k * 2); g.fillRect(x + k * 2, y + k, k, k); }
    else { g.fillStyle = fl[(i >> 1) % 4]; g.fillRect(x - k, y, k * 3, k); g.fillRect(x, y - k, k, k * 3); g.fillStyle = '#ffe066'; g.fillRect(x, y, k, k); }
  }
}

// picture: {bg, full, spr:{x,y,w,h}} — bg without the Pokémon (used for the "comes to life" ending)
export function buildPicture(B, sc, sprite, seed) {
  const bg = mk(B, B), g = bg.getContext('2d');
  drawScene(g, B, sc, seed);
  const N = spriteN(B), cx = R(B / 2), bottom = R(B * 0.9);
  let w = N, h = N;
  if (sprite) { const k = N / Math.max(sprite.w, sprite.h); w = R(sprite.w * k); h = R(sprite.h * k); }
  else { w = h = R(N * 0.62); }
  const spr = { x: cx - (w >> 1), y: bottom - h, w, h, img: sprite ? sprite.img : null };
  // soft ground shadow
  ellipse(g, cx, bottom - 1, R(w * 0.38), Math.max(2, R(B * 0.03)), 'rgba(74,44,42,0.18)');
  const full = mk(B, B), f = full.getContext('2d');
  f.imageSmoothingEnabled = false;
  f.drawImage(bg, 0, 0);
  drawSprite(f, spr, 0, 1, 1);
  return { B, bg, full, spr };
}
export const spriteN = (B) => (R(B * 0.74) & ~1);
// draw the picture's Pokémon (or a fallback ball), dy = hop offset, sx/sy squash (around the feet)
export function drawSprite(ctx, spr, dy, sx, sy, ox = 0, oy = 0) {
  const w = Math.max(1, R(spr.w * sx)), h = Math.max(1, R(spr.h * sy));
  const x = R(ox + spr.x + spr.w / 2 - w / 2), y = R(oy + spr.y + spr.h - h + dy);
  if (spr.img) ctx.drawImage(spr.img, x, y, w, h);
  else drawBall(ctx, x + (w >> 1), y + (h >> 1), Math.max(6, (Math.min(w, h) >> 1) - 2), PAL.red);
}

// ---------------------------------------------------------------- cut
// owner map: which piece every board pixel belongs to. tabs: rounded knobs on internal edges.
export function cutBoard(B, cols, rows, tabs, seed) {
  let s = (seed * 7919 + 13) % 233280;
  const rnd = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  const xs = [], ys = [];
  for (let c = 0; c <= cols; c++) xs.push(R((c * B) / cols));
  for (let r = 0; r <= rows; r++) ys.push(R((r * B) / rows));
  const owner = new Uint8Array(B * B);
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const id = r * cols + c;
    for (let y = ys[r]; y < ys[r + 1]; y++) owner.fill(id, y * B + xs[c], y * B + xs[c + 1]);
  }
  const knobs = [];
  if (tabs) {
    const cw = B / cols, ch = B / rows, rt = Math.min(cw, ch) * 0.17, d = rt * 0.72;
    let flip = rnd() < 0.5 ? 1 : -1;
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols - 1; c++) {
      const a = r * cols + c, b = a + 1, dir = (flip = -flip) * (rnd() < 0.3 ? -1 : 1);
      knobs.push({ cx: xs[c + 1] + dir * d, cy: (ys[r] + ys[r + 1]) / 2, r: rt, own: dir > 0 ? a : b });
    }
    for (let r = 0; r < rows - 1; r++) for (let c = 0; c < cols; c++) {
      const a = r * cols + c, b = a + cols, dir = (flip = -flip) * (rnd() < 0.3 ? -1 : 1);
      knobs.push({ cx: (xs[c] + xs[c + 1]) / 2, cy: ys[r + 1] + dir * d, r: rt, own: dir > 0 ? a : b });
    }
    for (const k of knobs) {
      const r2 = k.r * k.r;
      for (let y = Math.floor(k.cy - k.r); y <= Math.ceil(k.cy + k.r); y++) for (let x = Math.floor(k.cx - k.r); x <= Math.ceil(k.cx + k.r); x++) {
        if (x < 0 || y < 0 || x >= B || y >= B) continue;
        const dx = x + 0.5 - k.cx, dy = y + 0.5 - k.cy;
        if (dx * dx + dy * dy <= r2) owner[y * B + x] = k.own;
      }
    }
  }
  const cells = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) cells.push({ x: xs[c], y: ys[r], w: xs[c + 1] - xs[c], h: ys[r + 1] - ys[r] });
  return { B, cols, rows, owner, cells };
}

// piece canvases: {cv, sil, glow, bx, by, bw, bh} (bx/by = bbox offset on the board)
export function buildPieces(pic, cut) {
  const B = cut.B, own = cut.owner, n = cut.cells.length;
  const src = pic.full.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, B, B).data;
  const bb = [];
  for (let i = 0; i < n; i++) bb.push({ x0: B, y0: B, x1: -1, y1: -1 });
  for (let y = 0; y < B; y++) for (let x = 0; x < B; x++) {
    const q = bb[own[y * B + x]];
    if (x < q.x0) q.x0 = x; if (x > q.x1) q.x1 = x; if (y < q.y0) q.y0 = y; if (y > q.y1) q.y1 = y;
  }
  const ink = hex(PAL.ink);
  const o = (x, y) => (x < 0 || y < 0 || x >= B || y >= B ? 255 : own[y * B + x]);
  return bb.map((q, i) => {
    const bw = q.x1 - q.x0 + 1, bh = q.y1 - q.y0 + 1;
    const cv = mk(bw, bh), g = cv.getContext('2d'), im = g.createImageData(bw, bh), d = im.data;
    const sv = mk(bw, bh), sg = sv.getContext('2d'), sm = sg.createImageData(bw, bh), sd = sm.data;
    const P = 3, gv = mk(bw + P * 2, bh + P * 2), gg = gv.getContext('2d'), gm = gg.createImageData(bw + P * 2, bh + P * 2), gd = gm.data;
    const mine = (x, y) => o(x, y) === i;
    for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) {
      const X = x + q.x0, Y = y + q.y0;
      if (!mine(X, Y)) continue;
      const si = (Y * B + X) * 4, di = (y * bw + x) * 4;
      const edge = !mine(X - 1, Y) || !mine(X + 1, Y) || !mine(X, Y - 1) || !mine(X, Y + 1);
      let r = src[si], gr = src[si + 1], b = src[si + 2];
      if (edge) { r = ink[0]; gr = ink[1]; b = ink[2]; }
      else if (!mine(X - 2, Y) || !mine(X, Y - 2)) { r += (255 - r) * 0.5; gr += (255 - gr) * 0.5; b += (255 - b) * 0.5; }
      else if (!mine(X - 3, Y) || !mine(X, Y - 3)) { r += (255 - r) * 0.22; gr += (255 - gr) * 0.22; b += (255 - b) * 0.22; }
      else if (!mine(X + 2, Y) || !mine(X, Y + 2)) { r *= 0.78; gr *= 0.76; b *= 0.82; }
      else if (!mine(X + 3, Y) || !mine(X, Y + 3)) { r *= 0.9; gr *= 0.89; b *= 0.92; }
      d[di] = r; d[di + 1] = gr; d[di + 2] = b; d[di + 3] = 255;
      sd[di] = 74; sd[di + 1] = 44; sd[di + 2] = 42; sd[di + 3] = 255;
    }
    g.putImageData(im, 0, 0); sg.putImageData(sm, 0, 0);
    // glow: a 3px ring just outside the piece shape
    for (let y = -P; y < bh + P; y++) for (let x = -P; x < bw + P; x++) {
      const X = x + q.x0, Y = y + q.y0;
      if (mine(X, Y)) continue;
      let near = 9;
      for (let dy = -P; dy <= P; dy++) for (let dx = -P; dx <= P; dx++) if (dx * dx + dy * dy <= P * P + 1 && mine(X + dx, Y + dy)) near = Math.min(near, Math.max(Math.abs(dx), Math.abs(dy)));
      if (near > P) continue;
      const gi = ((y + P) * (bw + P * 2) + x + P) * 4;
      if (near === 1) { gd[gi] = 255; gd[gi + 1] = 255; gd[gi + 2] = 255; gd[gi + 3] = 255; }
      else { gd[gi] = 255; gd[gi + 1] = 212; gd[gi + 2] = 59; gd[gi + 3] = near === 2 ? 255 : 150; }
    }
    gg.putImageData(gm, 0, 0);
    return { cv, sil: sv, glow: gv, gp: P, bx: q.x0, by: q.y0, bw, bh };
  });
}

// faint ghost of the whole picture on paper + dotted cut lines
export function buildGhost(pic, cut) {
  const B = cut.B, own = cut.owner;
  const c = mk(B, B), g = c.getContext('2d');
  const src = pic.full.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, B, B);
  const d = src.data, pp = hex('#fbf1e1'), line = hex('#cdb79f');
  for (let y = 0; y < B; y++) for (let x = 0; x < B; x++) {
    const i = (y * B + x) * 4, o = own[y * B + x];
    const cut1 = (x < B - 1 && own[y * B + x + 1] !== o) || (y < B - 1 && own[(y + 1) * B + x] !== o);
    if (cut1 && ((x + y) & 3) < 2) { d[i] = line[0]; d[i + 1] = line[1]; d[i + 2] = line[2]; continue; }
    const l = (d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11);
    const k = 0.32; // how much of the picture shows through
    for (let ch = 0; ch < 3; ch++) d[i + ch] = R(pp[ch] * (1 - k) + (d[i + ch] * 0.5 + l * 0.5) * k);
  }
  g.putImageData(src, 0, 0);
  return c;
}
