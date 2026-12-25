// 找找看 scenery: full-screen layered backdrops (meadow / beach / playroom) and pixel props (bushes, rocks,
// sandcastles, toy boxes...) that Pokémon can hide behind. Everything is built once into offscreen canvases.
import { PAL, shade, tint } from '../../ui/kit.js';

const R = Math.round;
function mk(w, h) { const c = document.createElement('canvas'); c.width = Math.max(1, w | 0); c.height = Math.max(1, h | 0); return c; }
export function rnd(seed) { let s = (seed >>> 0) || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
function disc(g, cx, cy, r, col) {
  g.fillStyle = col;
  for (let y = -r; y <= r; y++) { const w = R(Math.sqrt(Math.max(0, r * r - y * y))); g.fillRect(R(cx) - w, R(cy) + y, w * 2 + 1, 1); }
}
function oval(g, cx, cy, rx, ry, col) {
  g.fillStyle = col;
  for (let y = -ry; y <= ry; y++) { const w = R(rx * Math.sqrt(Math.max(0, 1 - (y * y) / (ry * ry + 0.01)))); g.fillRect(R(cx) - w, R(cy) + y, w * 2 + 1, 1); }
}
function band(g, x, y, w, h, a, b) {
  // two-colour checker dither band (soft transition, crisp pixels)
  g.fillStyle = a; g.fillRect(x, y, w, h);
  g.fillStyle = b;
  for (let yy = 0; yy < h; yy++) for (let xx = (yy & 1); xx < w; xx += 2) g.fillRect(x + xx, y + yy, 1, 1);
}
function sky(g, W, hz, cols) {
  const n = cols.length, h = Math.max(1, hz);
  for (let i = 0; i < n; i++) {
    const y0 = R((i * h) / n), y1 = R(((i + 1) * h) / n);
    g.fillStyle = cols[i]; g.fillRect(0, y0, W, y1 - y0);
    if (i < n - 1) band(g, 0, y1 - 2, W, 2, cols[i], cols[i + 1]);
  }
}
function cloud(g, x, y, w) {
  const h = R(w * 0.34);
  for (const [px, pr] of [[0.25, 0.32], [0.5, 0.48], [0.75, 0.3]]) disc(g, x + w * px, y + h - h * pr * 0.9, R(h * pr) + 1, '#d9ecfb');
  for (const [px, pr] of [[0.25, 0.32], [0.5, 0.48], [0.75, 0.3]]) disc(g, x + w * px, y + h - h * pr - 1, R(h * pr), '#ffffff');
  g.fillStyle = '#ffffff'; g.fillRect(R(x + w * 0.18), R(y + h - 3), R(w * 0.64), 3);
}

// ---------------------------------------------------------------- backdrops
export const THEMES = ['meadow', 'beach', 'room'];
const bgc = new Map();
export function backdrop(theme, W, H, hz, seed, avoid) {
  const key = [theme, W, H, hz, seed, avoid ? avoid.x + ',' + avoid.w : ''].join(':');
  let c = bgc.get(key);
  if (c) return c;
  if (bgc.size > 5) bgc.clear();
  c = mk(W, H);
  const g = c.getContext('2d'), r = rnd(seed * 31 + W);
  if (theme === 'beach') beach(g, W, H, hz, r);
  else if (theme === 'room') room(g, W, H, hz, r, avoid);
  else meadow(g, W, H, hz, r);
  bgc.set(key, c);
  return c;
}

function meadow(g, W, H, hz, r) {
  sky(g, W, hz, ['#a5d8ff', '#b9e2ff', '#cdeaff', '#e2f3ff']);
  // sun
  const sx = R(W * 0.82), sy = R(Math.max(16, hz * 0.32));
  disc(g, sx, sy, 15, '#fff6cc'); disc(g, sx, sy, 10, '#ffe066'); g.fillStyle = '#fff3a6'; g.fillRect(sx - 4, sy - 5, 3, 2);
  for (let i = 0; i < 3; i++) cloud(g, R(W * (0.08 + i * 0.3) + r() * 20), R(hz * (0.12 + r() * 0.35)), R(34 + r() * 24));
  // far hills + round trees on the horizon
  const hill = (base, amp, f, ph, col, rim) => {
    for (let x = 0; x < W; x++) {
      const y = R(base - amp * (0.6 * Math.sin(x * f + ph) + 0.4 * Math.sin(x * f * 2.7 + ph * 1.7)));
      g.fillStyle = rim; g.fillRect(x, y, 1, 2); g.fillStyle = col; g.fillRect(x, y + 2, 1, H - y);
    }
  };
  hill(hz - 6, 9, 0.018, r() * 6, '#b2e6c0', '#d3f4dc');
  const nt = R(W / 46);
  for (let i = 0; i < nt; i++) {
    const x = R((i + 0.2 + r() * 0.6) * (W / nt)), y = hz - 4, s = 6 + R(r() * 5);
    g.fillStyle = '#8a6a4a'; g.fillRect(x - 1, y - 2, 2, 4);
    disc(g, x, y - s, s, '#6fcf86'); disc(g, x - 1, y - s - 1, s - 2, '#8ddc9e'); g.fillStyle = '#b6efc3'; g.fillRect(x - 3, y - s - 4, 2, 2);
  }
  hill(hz + 4, 4, 0.011, r() * 6, '#98dea8', '#b9ecc4');
  // grass field: soft mowing stripes
  const gy = hz + 8;
  for (let y = gy, k = 0; y < H; y += 14 + k * 2, k++) {
    const h = 7 + k;
    g.fillStyle = k % 2 ? '#93d9a3' : '#8bd49c'; g.fillRect(0, y, W, Math.min(h, H - y));
  }
  // tufts + flowers
  const n = R((W * (H - gy)) / 900);
  for (let i = 0; i < n; i++) {
    const x = R(r() * (W - 6)) + 3, y = gy + 4 + R(r() * (H - gy - 8));
    g.fillStyle = '#6fbf83'; g.fillRect(x, y, 1, 3); g.fillRect(x + 2, y, 1, 3); g.fillRect(x + 1, y - 1, 1, 4);
    if (r() < 0.35) {
      const fc = ['#ffffff', '#ffc9de', '#fff3a6', '#d9ccff'][(r() * 4) | 0];
      g.fillStyle = fc; g.fillRect(x + 5, y - 1, 3, 1); g.fillRect(x + 6, y - 2, 1, 3);
      g.fillStyle = '#ffb347'; g.fillRect(x + 6, y - 1, 1, 1);
    }
  }
}

function beach(g, W, H, hz, r) {
  sky(g, W, hz - 10, ['#99d3ff', '#b3dfff', '#cde9ff', '#e6f5ff']);
  const sx = R(W * 0.2), sy = R(Math.max(16, hz * 0.3));
  disc(g, sx, sy, 15, '#fff6cc'); disc(g, sx, sy, 10, '#ffe066'); g.fillStyle = '#fff3a6'; g.fillRect(sx - 4, sy - 5, 3, 2);
  for (let i = 0; i < 2; i++) cloud(g, R(W * (0.4 + i * 0.32) + r() * 20), R(hz * (0.12 + r() * 0.3)), R(36 + r() * 20));
  // sea
  const sy0 = hz - 10;
  const seaCols = ['#5cb8f0', '#6cc3f4', '#7fcdf6', '#95d7f8'];
  for (let i = 0; i < 4; i++) { g.fillStyle = seaCols[i]; g.fillRect(0, sy0 + i * 4, W, 4); }
  g.fillStyle = '#ffffff';
  for (let i = 0; i < W / 18; i++) { const x = R(r() * W), y = sy0 + 2 + R(r() * 12); g.fillRect(x, y, 4 + R(r() * 4), 1); }
  // sailboat
  const bx = R(W * 0.66), by = sy0 + 3;
  g.fillStyle = '#ff8787'; g.fillRect(bx - 5, by, 11, 2); g.fillStyle = '#ffffff';
  for (let i = 0; i < 7; i++) g.fillRect(bx, by - 1 - i, Math.max(1, 5 - R(i * 0.7)), 1);
  // foam line + wet sand + sand
  const fy = sy0 + 16;
  g.fillStyle = '#ffffff';
  for (let x = 0; x < W; x++) g.fillRect(x, fy + R(Math.sin(x * 0.12) * 1.5), 1, 2);
  g.fillStyle = '#f5d9a0'; g.fillRect(0, fy + 3, W, 4);
  for (let y = fy + 7, k = 0; y < H; y += 12, k++) { g.fillStyle = k % 2 ? '#ffe6b3' : '#ffe0a8'; g.fillRect(0, y, W, 12); }
  const n = R((W * (H - fy)) / 700);
  for (let i = 0; i < n; i++) {
    const x = R(r() * W), y = fy + 9 + R(r() * (H - fy - 10));
    g.fillStyle = '#ecc88a'; g.fillRect(x, y, 1, 1);
    if (r() < 0.08) { g.fillStyle = '#ffc9de'; g.fillRect(x, y, 3, 2); g.fillStyle = '#f59fbf'; g.fillRect(x + 1, y + 1, 1, 1); }
    if (r() < 0.05) { g.fillStyle = '#ff8787'; g.fillRect(x, y + 1, 1, 1); g.fillRect(x + 2, y + 1, 1, 1); g.fillRect(x + 1, y, 1, 2); g.fillRect(x - 1, y - 1, 1, 1); g.fillRect(x + 3, y - 1, 1, 1); }
  }
}

function room(g, W, H, hz, r, avoid) {
  // wallpaper: lemon with soft stripes + little stars
  g.fillStyle = '#fff1c9'; g.fillRect(0, 0, W, hz);
  g.fillStyle = '#ffe8b0';
  for (let x = 0; x < W; x += 16) g.fillRect(x, 0, 6, hz);
  for (let y = 10; y < hz - 20; y += 24) for (let x = 11 + ((y / 24) & 1) * 8; x < W; x += 32) {
    g.fillStyle = '#ffc9de'; g.fillRect(x, y, 3, 1); g.fillRect(x + 1, y - 1, 1, 3);
  }
  // wall art in the free spans beside the wanted card (window on the right, picture on the left)
  const top = 38, bot = hz - 10, A = avoid || { x: W, y: 0, w: 0, h: 0 };
  const blocked = A.y < bot && A.y + A.h > top;
  const spans = blocked ? [[4, A.x - 6], [A.x + A.w + 6, W - 4]] : [[4, R(W / 2) - 6], [R(W / 2) + 6, W - 4]];
  const [l0, l1] = spans[0], [r0, r1] = spans[1];
  const ww = Math.min(96, r1 - r0 - 16), wh = Math.min(bot - top - 6, 70);
  if (ww > 24 && wh > 24) {
    const wx = R((r0 + r1) / 2 - ww / 2), wy = R(top + (bot - top - wh) / 2);
    g.fillStyle = PAL.ink; g.fillRect(wx - 2, wy - 2, ww + 4, wh + 4);
    g.fillStyle = '#ffffff'; g.fillRect(wx, wy, ww, wh);
    sky2(g, wx + 2, wy + 2, ww - 4, wh - 4);
    g.fillStyle = '#ffffff'; g.fillRect(wx + R(ww / 2) - 1, wy, 2, wh); g.fillRect(wx, wy + R(wh / 2) - 1, ww, 2);
    g.fillStyle = '#ff9fbf'; g.fillRect(wx - 6, wy - 4, 6, wh + 10); g.fillRect(wx + ww, wy - 4, 6, wh + 10);
    g.fillStyle = '#ffc2d6'; g.fillRect(wx - 5, wy - 4, 2, wh + 10); g.fillRect(wx + ww + 1, wy - 4, 2, wh + 10);
  }
  const fs = Math.min(40, l1 - l0 - 16, bot - top - 4);
  if (fs > 16) {
    const fx = R((l0 + l1) / 2 - fs / 2), fy = R(top + (bot - top - fs) / 2);
    g.fillStyle = PAL.ink; g.fillRect(fx - 2, fy - 2, fs + 4, fs + 4); g.fillStyle = '#e6b07a'; g.fillRect(fx, fy, fs, fs);
    g.fillStyle = '#fffaf0'; g.fillRect(fx + 3, fy + 3, fs - 6, fs - 6);
    const c = R(fs / 2), rr = R(fs * 0.28);
    disc(g, fx + c, fy + c, rr + 1, PAL.ink); disc(g, fx + c, fy + c, rr, '#ffffff');
    g.save(); g.beginPath(); g.rect(fx, fy, fs, c); g.clip(); disc(g, fx + c, fy + c, rr, '#ff6b6b'); g.restore();
    g.fillStyle = PAL.ink; g.fillRect(fx + c - rr, fy + c, rr * 2 + 1, 1); disc(g, fx + c, fy + c, 2, PAL.ink); disc(g, fx + c, fy + c, 1, '#fff');
  }
  // skirting
  g.fillStyle = '#ffffff'; g.fillRect(0, hz - 6, W, 5); g.fillStyle = '#e9cfa8'; g.fillRect(0, hz - 1, W, 2);
  // floor planks
  for (let y = hz + 1, k = 0; y < H; y += 10, k++) {
    g.fillStyle = k % 2 ? '#e8b987' : '#ecc093'; g.fillRect(0, y, W, 10);
    g.fillStyle = '#d9a774'; g.fillRect(0, y + 9, W, 1);
    for (let x = R(r() * 40); x < W; x += 48 + R(r() * 30)) g.fillRect(x, y, 1, 9);
  }
  // rug
  const rx = R(W / 2), ry = R(hz + (H - hz) * 0.58), rw = R(Math.min(W * 0.4, (H - hz) * 0.7)), rh = R(Math.min((H - hz) * 0.26, rw * 0.45));
  oval(g, rx, ry + 2, rw, rh, '#d9a774');
  oval(g, rx, ry, rw, rh, '#f3d9f7'); oval(g, rx, ry, rw - 4, rh - 3, '#fbe9fd');
  g.fillStyle = '#e9c4f0';
  for (let a = 0; a < 6.28; a += 0.5) g.fillRect(R(rx + Math.cos(a) * (rw - 9)), R(ry + Math.sin(a) * (rh - 7)), 2, 2);
}
function sky2(g, x, y, w, h) {
  const cols = ['#a5d8ff', '#bfe3ff', '#d6eeff'];
  for (let i = 0; i < 3; i++) { g.fillStyle = cols[i]; g.fillRect(x, y + R((i * h) / 3), w, R(h / 3) + 1); }
  cloud(g, x + 4, y + R(h * 0.2), R(w * 0.4));
}

// ---------------------------------------------------------------- props
// kinds: bush, flowerbush, rock, castle, palm, box, cushion, blocks, mushroom, flowers, ball
// Hiding spots per theme. side: Pokémon peeks out sideways (tree trunk / curtain edge); top: only above the edge.
// sky: only on the back row (clouds float, waves roll in near the sea). h = height relative to width, or of the cell.
export const SPOTS = {
  meadow: ['bush', 'tree', 'flowerbush', 'rock', 'flowerbed', 'bush', 'tree', 'cloud'],
  beach: ['castle', 'palmtree', 'rock', 'palm', 'castle', 'cloud', 'bucket', 'palmtree'],
  room: ['box', 'curtain', 'cushion', 'blockwall', 'basket', 'box', 'curtain', 'basket'],
};
export const SPOT = {
  bush: { h: 0.58, edge: 0.3, leaf: '#69c97f' }, flowerbush: { h: 0.6, edge: 0.3, leaf: '#6fcf86' }, palm: { h: 0.58, edge: 0.3, leaf: '#5cc6a0' },
  rock: { h: 0.55, edge: 0.18, leaf: '#c3cad3' }, flowerbed: { h: 0.5, edge: 0.34, leaf: '#ff8fb1' },
  castle: { h: 0.66, edge: 0.32, leaf: '#f2c97d' }, bucket: { h: 0.72, edge: 0.12, leaf: '#74c0fc' },
  box: { h: 0.66, edge: 0.02, leaf: '#f4a26b' }, cushion: { h: 0.5, edge: 0.12, leaf: '#ff9fc4' },
  blockwall: { h: 0.56, edge: 0.03, leaf: '#ffd43b' }, basket: { h: 0.6, edge: 0.06, leaf: '#e0b072' },
  cloud: { h: 0.5, edge: 0.3, leaf: '#ffffff', sky: true }, wave: { h: 0.5, edge: 0.28, leaf: '#9be0ff', sky: true },
  tree: { cell: 0.98, side: 0.26, leaf: '#69c97f' }, palmtree: { cell: 0.98, side: 0.2, leaf: '#5cc6a0' },
  curtain: { cell: 0.9, side: 0.86, leaf: '#ff9fc4' },
};
export const DECOR = { meadow: ['mushroom', 'flowers', 'flowers', 'mushroom'], beach: ['ball', 'shell', 'starfish', 'shell'], room: ['ball', 'blocks', 'duck', 'ball'] };

const pc = new Map();
/** Prop canvas of about w x h (outlined, crisp). Returns the canvas (bottom-centre anchored by the caller). */
export function prop(kind, w, h, seed = 1) {
  w = Math.max(8, R(w)); h = Math.max(6, R(h));
  const key = kind + ':' + w + 'x' + h + ':' + (seed % 6);
  let c = pc.get(key);
  if (c) return c;
  if (pc.size > 80) pc.clear();
  c = mk(w + 2, h + 2);
  const g = c.getContext('2d'), r = rnd((seed % 6) * 977 + 13); r(); r(); r();
  g.translate(1, 1);
  PROPS[kind] ? PROPS[kind](g, w, h, r) : PROPS.bush(g, w, h, r);
  g.setTransform(1, 0, 0, 1, 0, 0);
  outline(c);
  pc.set(key, c);
  return c;
}
function outline(c) {
  const g = c.getContext('2d', { willReadFrequently: true }), w = c.width, h = c.height;
  const im = g.getImageData(0, 0, w, h), d = im.data;
  const solid = (x, y) => x >= 0 && y >= 0 && x < w && y < h && d[(y * w + x) * 4 + 3] > 128;
  const out = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4;
    if (d[i + 3] > 128) { d[i + 3] = 255; continue; }
    d[i + 3] = 0;
    if (solid(x - 1, y) || solid(x + 1, y) || solid(x, y - 1) || solid(x, y + 1)) out.push(i);
  }
  for (const i of out) { d[i] = 0x4a; d[i + 1] = 0x2c; d[i + 2] = 0x2a; d[i + 3] = 255; }
  g.putImageData(im, 0, 0);
}
function blob(g, w, h, r, base, light, dark, n = 5) {
  // puffy bush body: row of discs + flat base
  const puffs = [];
  for (let i = 0; i < n; i++) {
    const t = n === 1 ? 0.5 : i / (n - 1);
    const pr = R(Math.min(h * (0.42 + 0.2 * Math.sin(t * Math.PI)) * (0.9 + r() * 0.2), w / (n - 0.5)));
    puffs.push([R(pr + t * (w - 2 * pr)), R(h - pr - 1 - h * 0.18 * Math.sin(t * Math.PI)), pr]);
  }
  for (const [x, y, pr] of puffs) disc(g, x, y, pr, dark);
  g.fillStyle = dark; g.fillRect(R(w * 0.08), R(h * 0.55), w - R(w * 0.16), h - R(h * 0.55));
  for (const [x, y, pr] of puffs) disc(g, x - 1, y - 2, Math.max(1, pr - 2), base);
  for (const [x, y, pr] of puffs) { g.fillStyle = light; g.fillRect(x - R(pr * 0.5), y - R(pr * 0.6), Math.max(2, R(pr * 0.4)), 2); }
  return puffs;
}
const PROPS = {
  bush(g, w, h, r) { blob(g, w, h, r, '#69c97f', '#a3e6b1', '#4aa865', Math.max(3, R(w / 22))); },
  flowerbush(g, w, h, r) {
    const p = blob(g, w, h, r, '#6fcf86', '#a8ecb5', '#4aa865', Math.max(3, R(w / 22)));
    const cols = ['#ff8fb1', '#ffffff', '#ffd43b'];
    for (let i = 0; i < Math.max(3, R(w / 9)); i++) {
      const [x, y, pr] = p[i % p.length], fx = R(x + (r() - 0.5) * pr * 1.2), fy = R(y + (r() - 0.6) * pr * 0.9);
      g.fillStyle = cols[i % 3]; g.fillRect(fx - 1, fy, 3, 1); g.fillRect(fx, fy - 1, 1, 3); g.fillStyle = '#ffa94d'; g.fillRect(fx, fy, 1, 1);
    }
  },
  palm(g, w, h, r) { blob(g, w, h, r, '#5cc6a0', '#9ae6c8', '#3aa37f', Math.max(3, R(w / 22))); },
  rock(g, w, h) {
    oval(g, w / 2, h - R(h * 0.45), R(w / 2) - 1, R(h * 0.45), '#9aa4b0');
    oval(g, w / 2 - 2, h - R(h * 0.45) - 2, R(w / 2) - 4, R(h * 0.45) - 3, '#c3cad3');
    g.fillStyle = '#e4e8ee'; g.fillRect(R(w * 0.25), R(h * 0.25), R(w * 0.18), 2);
    g.fillStyle = '#9aa4b0'; g.fillRect(R(w * 0.6), R(h * 0.55), R(w * 0.12), 1);
  },
  castle(g, w, h) {
    const sand = '#f2c97d', lt = '#ffe1a6', dk = '#d9a75a';
    const tw = R(w * 0.26), bh = R(h * 0.62);
    g.fillStyle = dk; g.fillRect(0, h - bh, w, bh); g.fillStyle = sand; g.fillRect(1, h - bh, w - 2, bh - 3);
    // towers
    for (const tx of [0, w - tw]) {
      g.fillStyle = dk; g.fillRect(tx, 0 + R(h * 0.08), tw, h); g.fillStyle = sand; g.fillRect(tx + 1, R(h * 0.08), tw - 2, h - R(h * 0.08) - 3);
      g.fillStyle = lt; g.fillRect(tx + 2, R(h * 0.08) + 2, 2, R(h * 0.5));
      g.clearRect(tx + R(tw * 0.33), R(h * 0.08), Math.max(2, R(tw * 0.33)), 3);
    }
    // crenellations on wall
    for (let x = tw; x < w - tw; x += 6) g.clearRect(x + 2, h - bh, 3, 3);
    // door
    g.fillStyle = '#b5844a'; g.fillRect(R(w / 2) - 3, h - R(bh * 0.5), 6, R(bh * 0.5) - 1);
    // flag
    g.fillStyle = PAL.ink; g.fillRect(R(tw / 2), 0, 1, R(h * 0.08) + 1);
    g.fillStyle = '#ff6b6b'; g.fillRect(R(tw / 2) + 1, 0, 4, 3);
  },
  box(g, w, h, r) {
    const P = [['#e07a5f', '#f4a26b', '#ffd08a', '#c95d47', '#ef8a6a'], ['#4c8fd6', '#74c0fc', '#d0ebff', '#3b78bd', '#5fa8f0'], ['#3f9e63', '#69db7c', '#d3f9d8', '#2f8350', '#55c172'], ['#b0558a', '#f783ac', '#ffdeeb', '#93406f', '#e66b9c']][(r() * 4) | 0];
    const lid = R(h * 0.22);
    g.fillStyle = P[0]; g.fillRect(0, lid, w, h - lid); g.fillStyle = P[1]; g.fillRect(1, lid, w - 2, h - lid - 3);
    g.fillStyle = P[2];
    for (let x = 4; x < w - 4; x += 10) g.fillRect(x, lid + 2, 4, h - lid - 6);
    g.fillStyle = P[3]; g.fillRect(0, 0, w, lid); g.fillStyle = P[4]; g.fillRect(1, 1, w - 2, lid - 2);
    g.fillStyle = '#ffffff'; g.fillRect(3, 2, R(w * 0.3), 1);
    const sx = R(w / 2), sy = R(lid + (h - lid) / 2);
    g.fillStyle = PAL.ink; g.fillRect(sx - 5, sy - 4, 11, 10);
    g.fillStyle = '#ffe066'; g.fillRect(sx - 4, sy - 3, 9, 8); g.fillStyle = '#fff3bf'; g.fillRect(sx - 3, sy - 2, 3, 1);
    g.fillStyle = PAL.ink; g.fillRect(sx, sy, 1, 3);
  },
  cushion(g, w, h, r) {
    const CP = [['#e66b9c', '#ff9fc4', '#ffd1e3'], ['#7c6fe0', '#b197fc', '#e5dbff'], ['#e0a526', '#ffd43b', '#fff3bf']][(r() * 3) | 0];
    const rr = Math.min(R(h / 2), 10);
    const rrect = (x, y, ww, hh, rad, col) => {
      g.fillStyle = col;
      for (let i = 0; i < rad; i++) { const k = rad - R(Math.sqrt(rad * rad - (rad - i - 0.5) ** 2)); g.fillRect(x + k, y + i, ww - 2 * k, 1); g.fillRect(x + k, y + hh - 1 - i, ww - 2 * k, 1); }
      g.fillRect(x, y + rad, ww, hh - 2 * rad);
    };
    rrect(0, R(h * 0.1), w, h - R(h * 0.1), rr, CP[0]);
    rrect(1, R(h * 0.1), w - 2, h - R(h * 0.1) - 3, rr, CP[1]);
    g.fillStyle = CP[2]; g.fillRect(rr, R(h * 0.1) + 3, w - rr * 2, 2);
    g.fillStyle = CP[0];
    for (const fx of [0.3, 0.7]) { g.fillRect(R(w * fx) - 1, R(h * 0.55), 3, 3); }
  },
  blocks(g, w, h) {
    const s = Math.min(R(h / 2) , R(w / 2.4));
    const cube = (x, y, col, ch) => {
      g.fillStyle = shade(col, 0.25); g.fillRect(x, y, s, s); g.fillStyle = col; g.fillRect(x + 1, y + 1, s - 2, s - 3);
      g.fillStyle = tint(col, 0.6); g.fillRect(x + 2, y + 2, s - 5, 1);
      g.fillStyle = '#ffffff'; const c = R(s / 2);
      if (ch === 0) { g.fillRect(x + c - 2, y + c - 2, 4, 1); g.fillRect(x + c - 2, y + c - 2, 1, 4); g.fillRect(x + c + 1, y + c - 2, 1, 4); g.fillRect(x + c - 2, y + c, 4, 1); }
      else if (ch === 1) { g.fillRect(x + c - 2, y + c - 2, 1, 5); g.fillRect(x + c - 2, y + c - 2, 4, 1); g.fillRect(x + c - 2, y + c, 4, 1); g.fillRect(x + c - 2, y + c + 2, 4, 1); g.fillRect(x + c + 1, y + c - 1, 1, 1); g.fillRect(x + c + 1, y + c + 1, 1, 1); }
      else { g.fillRect(x + c - 1, y + c - 2, 1, 5); g.fillRect(x + c, y + c - 2, 2, 1); }
    };
    cube(0, h - s, '#74c0fc', 0);
    cube(w - s, h - s, '#ffd43b', 1);
    cube(R(w / 2 - s / 2), h - 2 * s + 1, '#ff8787', 2);
  },
  blockwall(g, w, h) {
    const cols = ['#74c0fc', '#ffd43b', '#ff8787', '#8ce99a', '#b197fc'];
    const rows = h > 26 ? 2 : 1, s = Math.floor(h / rows), n = Math.max(2, Math.round(w / s));
    const bw = w / n;
    for (let rr = 0; rr < rows; rr++) for (let i = 0; i < n; i++) {
      const x = R(i * bw), x2 = R((i + 1) * bw), y = h - (rr + 1) * s, col = cols[(i * 2 + rr * 3) % cols.length];
      g.fillStyle = shade(col, 0.28); g.fillRect(x, y, x2 - x, s);
      g.fillStyle = col; g.fillRect(x + 1, y + 1, x2 - x - 2, s - 3);
      g.fillStyle = tint(col, 0.6); g.fillRect(x + 2, y + 2, x2 - x - 5, 1);
      g.fillStyle = '#ffffff'; const cx = R((x + x2) / 2), cy = R(y + s / 2);
      g.fillRect(cx - 1, cy - 1, 3, 3);
    }
  },
  tree(g, w, h) {
    const tw = Math.max(6, R(w * 0.26)), th = R(h * 0.52), tx = R(w / 2 - tw / 2);
    g.fillStyle = '#8a5a3a'; g.fillRect(tx, h - th, tw, th);
    g.fillStyle = '#a8734c'; g.fillRect(tx + 1, h - th, tw - 3, th - 1);
    g.fillStyle = '#c48d60'; g.fillRect(tx + 2, h - th + 4, 1, th - 8);
    g.fillStyle = '#8a5a3a'; g.fillRect(tx - 2, h - 3, tw + 4, 3);
    const cy = R(h * 0.33), cr = R(Math.min(w * 0.46, h * 0.33));
    const puffs = [[0.5, cy - cr * 0.35, cr * 0.8], [0.27, cy + cr * 0.1, cr * 0.7], [0.73, cy + cr * 0.1, cr * 0.7], [0.5, cy + cr * 0.25, cr * 0.75]];
    for (const [px, py, pr] of puffs) disc(g, w * px, py, R(pr), '#4aa865');
    for (const [px, py, pr] of puffs) disc(g, w * px - 1, py - 2, R(pr) - 2, '#69c97f');
    g.fillStyle = '#a3e6b1'; for (const [px, py, pr] of puffs) g.fillRect(R(w * px - pr * 0.45), R(py - pr * 0.55), 3, 2);
    g.fillStyle = '#ff6b6b'; for (const [px, py] of [[0.3, cy], [0.62, cy - cr * 0.3], [0.7, cy + cr * 0.4], [0.42, cy + cr * 0.45]]) { g.fillRect(R(w * px), R(py), 3, 3); }
  },
  palmtree(g, w, h) {
    const tw = Math.max(5, R(w * 0.2)), th = R(h * 0.7), tx = R(w / 2 - tw / 2);
    for (let y = h - th; y < h; y++) { g.fillStyle = (y >> 2) % 2 ? '#b07a45' : '#c99058'; g.fillRect(tx, y, tw, 1); }
    const cx = R(w / 2), cy = h - th;
    const leaf = (dx, dy, len) => { for (let i = 0; i < len; i++) { const k = i / len; g.fillStyle = '#3aa37f'; g.fillRect(R(cx + dx * i), R(cy + dy * i + k * k * len * 0.5), 5, 4); g.fillStyle = '#5cc6a0'; g.fillRect(R(cx + dx * i), R(cy + dy * i + k * k * len * 0.5), 4, 2); } };
    const L = R(w * 0.48);
    leaf(-1, -0.25, L); leaf(1, -0.25, L); leaf(-0.7, -0.6, R(L * 0.8)); leaf(0.7, -0.6, R(L * 0.8)); leaf(0, -1, R(L * 0.4));
    disc(g, cx - 3, cy + 3, 3, '#8a5a3a'); disc(g, cx + 3, cy + 3, 3, '#8a5a3a');
  },
  curtain(g, w, h) {
    // a little puppet-theatre booth: striped awning + curtain panel on a stand
    g.fillStyle = '#c9925f'; g.fillRect(2, 4, 3, h - 4); g.fillRect(w - 5, 4, 3, h - 4); g.fillRect(0, h - 3, w, 3);
    const top = R(h * 0.12);
    for (let x = 4; x < w - 4; x++) { const k = (x >> 3) % 2; g.fillStyle = k ? '#ff8fb1' : '#ffb3cb'; g.fillRect(x, top, 1, h - top - 4); }
    g.fillStyle = '#e66b9c'; for (let x = 8; x < w - 6; x += 8) g.fillRect(x, top, 1, h - top - 4);
    for (let x = 0; x < w; x++) { g.fillStyle = (x >> 2) % 2 ? '#ffffff' : '#ff6b6b'; g.fillRect(x, 0, 1, top + 1 + ((x & 3) === 1 ? 2 : 0)); }
  },
  flowerbed(g, w, h, r) {
    const pt = R(h * 0.45);
    g.fillStyle = '#b5713f'; g.fillRect(0, pt, w, h - pt); g.fillStyle = '#d08c55'; g.fillRect(1, pt, w - 2, h - pt - 3);
    g.fillStyle = '#e8aa72'; g.fillRect(3, pt + 2, w - 6, 1);
    g.fillStyle = '#4aa865'; g.fillRect(2, pt - 4, w - 4, 5);
    for (let i = 0; i < Math.max(4, R(w / 7)); i++) {
      const x = R(4 + (i + r() * 0.5) * ((w - 8) / Math.max(4, R(w / 7)))), y = R(pt - 4 - r() * pt * 0.6);
      g.fillStyle = '#4aa865'; g.fillRect(x, y, 1, pt - y);
      const col = ['#ff8fb1', '#ffd43b', '#b197fc', '#ffffff', '#ff6b6b'][i % 5];
      disc(g, x, y, 3, col); g.fillStyle = '#ffa94d'; g.fillRect(x, y, 1, 1);
    }
  },
  cloud(g, w, h) {
    const P = [[0.22, 0.62, 0.3], [0.45, 0.45, 0.42], [0.7, 0.55, 0.34], [0.86, 0.72, 0.2]];
    for (const [px, py, pr] of P) disc(g, w * px, h * py, R(h * pr * 1.1), '#d6e9fa');
    for (const [px, py, pr] of P) disc(g, w * px, h * py - 2, R(h * pr * 1.1) - 1, '#ffffff');
    g.fillStyle = '#d6e9fa'; g.fillRect(R(w * 0.1), R(h * 0.72), R(w * 0.82), R(h * 0.25));
    g.fillStyle = '#ffffff'; g.fillRect(R(w * 0.1), R(h * 0.7), R(w * 0.82), R(h * 0.18));
  },
  wave(g, w, h) {
    for (let x = 0; x < w; x++) {
      const crest = R(h * 0.3 + Math.sin((x / w) * Math.PI * 3) * h * 0.14);
      g.fillStyle = '#4dabf7'; g.fillRect(x, crest, 1, h - crest);
      g.fillStyle = '#74c0fc'; g.fillRect(x, crest + 2, 1, R((h - crest) * 0.5));
      g.fillStyle = '#ffffff'; g.fillRect(x, crest, 1, 2 + ((x >> 2) % 3 === 0 ? 1 : 0));
    }
    g.fillStyle = '#ffffff'; for (let x = 5; x < w - 4; x += 11) g.fillRect(x, R(h * 0.72), 4, 1);
  },
  bucket(g, w, h) {
    const t = R(h * 0.18);
    for (let y = t; y < h; y++) { const k = (y - t) / (h - t), ww = R(w * (0.5 - k * 0.08)); g.fillStyle = y < t + 3 ? '#ff6b6b' : '#ffd43b'; g.fillRect(R(w / 2) - ww, y, ww * 2, 1); }
    g.fillStyle = '#f2b82e'; g.fillRect(R(w * 0.66), t + 4, 2, h - t - 6);
    g.fillStyle = '#fff3bf'; g.fillRect(R(w * 0.2), t + 5, 2, R((h - t) * 0.5));
    g.fillStyle = '#ffffff'; g.fillRect(R(w * 0.42), R(h * 0.55), 6, 6); g.fillStyle = '#ff8fb1'; g.fillRect(R(w * 0.42) + 1, R(h * 0.55) + 1, 4, 4);
  },
  basket(g, w, h) {
    const t = R(h * 0.08);
    g.fillStyle = '#b7834a'; g.fillRect(0, t, w, h - t);
    for (let y = t + 1; y < h - 2; y += 4) for (let x = ((y >> 2) & 1) * 3; x < w - 1; x += 6) { g.fillStyle = '#e0b072'; g.fillRect(x + 1, y, 4, 3); g.fillStyle = '#f0c88e'; g.fillRect(x + 1, y, 3, 1); }
    g.fillStyle = '#9a6a38'; g.fillRect(0, t, w, 3); g.fillStyle = '#c9925f'; g.fillRect(1, t, w - 2, 1);
  },
  shell(g, w, h) {
    const s = Math.min(w, h);
    for (let y = 0; y < s * 0.8; y++) { const ww = R((s / 2) * Math.sqrt(Math.max(0, 1 - ((s * 0.8 - y) / (s * 0.8)) ** 2))); g.fillStyle = '#ffc9de'; g.fillRect(R(w / 2) - ww, h - R(s * 0.8) + y, ww * 2, 1); }
    g.fillStyle = '#f59fbf'; for (let i = -2; i <= 2; i++) g.fillRect(R(w / 2 + i * s * 0.18), h - R(s * 0.7), 1, R(s * 0.6));
  },
  starfish(g, w, h) {
    const cx = R(w / 2), cy = R(h * 0.6), L = R(Math.min(w, h) * 0.45);
    for (let a = 0; a < 5; a++) { const ang = -Math.PI / 2 + (a * 2 * Math.PI) / 5; for (let i = 0; i < L; i++) { const t = 1 - i / L; disc(g, cx + Math.cos(ang) * i, cy + Math.sin(ang) * i, Math.max(1, R(3 * t + 0.5)), '#ffa94d'); } }
    disc(g, cx, cy, 3, '#ffc078'); g.fillStyle = '#fff3bf'; g.fillRect(cx - 1, cy - 1, 2, 2);
  },
  duck(g, w, h) {
    const s = Math.min(w, h);
    oval(g, w / 2, h - s * 0.25, R(s * 0.42), R(s * 0.22), '#ffd43b');
    disc(g, w / 2 + s * 0.18, h - s * 0.55, R(s * 0.2), '#ffd43b');
    g.fillStyle = '#ff922b'; g.fillRect(R(w / 2 + s * 0.34), R(h - s * 0.55), R(s * 0.16), 3);
    g.fillStyle = '#343a40'; g.fillRect(R(w / 2 + s * 0.22), R(h - s * 0.62), 2, 2);
    g.fillStyle = '#fff3bf'; g.fillRect(R(w / 2 - s * 0.2), R(h - s * 0.32), R(s * 0.2), 2);
  },
  mushroom(g, w, h) {
    const cw = R(w * 0.48), ch = R(h * 0.55), cx = R(w / 2);
    g.fillStyle = '#fff3df'; g.fillRect(cx - R(cw * 0.35), ch - 2, R(cw * 0.7), h - ch + 2);
    g.fillStyle = '#f1dfc3'; g.fillRect(cx + R(cw * 0.15), ch, R(cw * 0.2), h - ch);
    for (let y = 0; y < ch; y++) { const k = Math.sqrt(1 - ((ch - y) / ch) ** 2); const ww = R(cw * k); g.fillStyle = '#ff6b6b'; g.fillRect(cx - ww, y, ww * 2, 1); }
    g.fillStyle = '#ffffff'; g.fillRect(cx - R(cw * 0.5), R(ch * 0.45), 3, 3); g.fillRect(cx + R(cw * 0.3), R(ch * 0.35), 3, 2); g.fillRect(cx - 1, R(ch * 0.15), 3, 2);
  },
  flowers(g, w, h, r) {
    for (let i = 0; i < 4; i++) {
      const x = R(w * (0.15 + i * 0.23)), top = R(h * (0.2 + r() * 0.3));
      g.fillStyle = '#4aa865'; g.fillRect(x, top, 1, h - top); g.fillRect(x - 2, h - 4, 2, 2); g.fillRect(x + 1, h - 6, 2, 2);
      const col = ['#ff8fb1', '#ffd43b', '#b197fc', '#ffffff'][i];
      disc(g, x, top, 3, col); g.fillStyle = '#ffa94d'; g.fillRect(x, top, 1, 1);
    }
  },
  ball(g, w, h) {
    const rr = Math.min(R(w / 2), R(h / 2)) - 1, cx = R(w / 2), cy = h - rr - 1;
    disc(g, cx, cy, rr, '#ffffff');
    g.save(); g.beginPath(); g.rect(0, 0, cx, h); g.clip(); disc(g, cx, cy, rr, '#ff6b6b'); g.restore();
    g.save(); g.beginPath(); g.rect(cx, cy, w, h); g.clip(); disc(g, cx, cy, rr, '#4dabf7'); g.restore();
    g.save(); g.beginPath(); g.rect(cx, 0, w, cy); g.clip(); disc(g, cx, cy, rr, '#ffd43b'); g.restore();
    disc(g, cx, cy, Math.max(1, R(rr * 0.2)), '#ffffff');
    g.fillStyle = '#ffffff'; g.fillRect(cx - R(rr * 0.6), cy - R(rr * 0.6), 2, 2);
  },
};
