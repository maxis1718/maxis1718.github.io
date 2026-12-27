// Care-game pixel art: foods, accessories, bath tools, lamp, mode icons, thought bubble, room background, hub tile.
// Everything is a small pixel map rendered once (auto 1px ink outline) and cached per integer scale.
import { PAL, shade, tint, roundRect, drawStar } from '../../ui/kit.js';
import { pixelSprite, prepare } from '../../core/poke.js';

const R = Math.round;
const INK = PAL.ink;
function mk(w, h) { const c = document.createElement('canvas'); c.width = Math.max(1, w | 0); c.height = Math.max(1, h | 0); return c; }

// ---------- pixel maps ('.' = empty; letters -> palette) ----------
export const MAPS = {
  strawberry: { p: { g: '#51cf66', G: '#2f9e44', r: '#ff6b6b', R: '#e03131', y: '#fff3bf', w: '#ffffff' }, rows: [
    '...g.G.g...',
    '....GGG....',
    '..rgGgGgr..',
    '.rrrgrgrrr.',
    '.rwryrrryR.',
    '.rwrrrrrrR.',
    '.ryrrryrRR.',
    '..rrrrrrR..',
    '..rryrrRR..',
    '...rrrRR...',
    '....rRR....',
  ] },
  apple: { p: { b: '#8a5a2b', g: '#51cf66', r: '#ff6b6b', R: '#e03131', w: '#ffffff', p: '#ffa8a8' }, rows: [
    '.....b.gg..',
    '.....bggg..',
    '..rrrbrrr..',
    '.rwwrrrrrr.',
    'rrwrrrrrrRR',
    'rrrrrrrrrRR',
    'rprrrrrrRRR',
    'rrrrrrrrRRR',
    '.rrrrrrRRR.',
    '.rrrrrRRRR.',
    '..rrR.RRR..',
  ] },
  peach: { p: { g: '#51cf66', G: '#2f9e44', p: '#ffa8c5', P: '#f783ac', o: '#ffc9a0', w: '#ffffff' }, rows: [
    '.....Gg....',
    '....gGgg...',
    '..ppp.ppp..',
    '.pwppPpppp.',
    'pwppppPpppP',
    'ppppppPppPP',
    'opppppppPPP',
    'oopppppPPPP',
    '.ooppppPPP.',
    '..oopPPPP..',
    '....PPP....',
  ] },
  oran: { p: { g: '#51cf66', G: '#2f9e44', b: '#4dabf7', B: '#1c7ed6', d: '#1864ab', w: '#ffffff', l: '#a5d8ff' }, rows: [
    '....gG.....',
    '...gGGg....',
    '..bbbGbbb..',
    '.bwlbbbbbB.',
    'bwlbbbdbbBB',
    'blbbbbbbbBB',
    'bbbdbbbbBBB',
    'bbbbbbbdBBB',
    '.bbbbbBBBB.',
    '..bbBBBBB..',
    '....BBB....',
  ] },
  lemon: { p: { g: '#51cf66', G: '#2f9e44', y: '#ffe066', Y: '#fcc419', o: '#f59f00', w: '#ffffff' }, rows: [
    '......gG...',
    '.....gGG...',
    '...yyyyyy..',
    '..ywwyyyyY.',
    '.ywyyyyyyYY',
    'yyyyyyyyyYYo',
    '.yyyyyyyYYY',
    '..yyyyyYYY.',
    '...YYYYYY..',
  ] },
  hat: { p: { p: '#f783ac', P: '#e64980', y: '#ffe066', w: '#ffffff', b: '#74c0fc', B: '#4dabf7' }, rows: [
    '.....ww.....',
    '....wwww....',
    '.....ww.....',
    '.....pp.....',
    '....ppyp....',
    '....pyyP....',
    '...ppypPP...',
    '...yyppPy...',
    '..pppppyPP..',
    '..ppyyyppP..',
    '.yyypppyyPy.',
    '.pppppppppP.',
    'bbbbbbbbbbbB',
    'BBBBBBBBBBBB',
  ] },
  crown: { p: { y: '#ffd43b', Y: '#f59f00', w: '#fff3bf', r: '#ff6b6b', b: '#4dabf7', g: '#51cf66' }, rows: [
    'w.....w.....w',
    'yy...yry...yy',
    'yyy.yyyyy.yyy',
    'ywyyyyyyyyyyY',
    'yyyyyyyyyyyyY',
    'yryyybyyyryyY',
    'yyyyyyyyyyyyY',
    'YYYYYYYYYYYYY',
  ] },
  bow: { p: { p: '#ff8fab', P: '#e64980', w: '#ffffff', k: '#c2255c' }, rows: [
    '.pp.......pp.',
    'pppp.....pppp',
    'pwpppkkkpppPp',
    'pppppkPkppppP',
    'pppppkkkppppP',
    'ppPp..k..pPPP',
    '.pP.......PP.',
  ] },
  flower: { p: { w: '#ffffff', W: '#e9ecef', p: '#ffc9de', y: '#ffd43b', Y: '#f59f00', g: '#51cf66' }, rows: [
    '...ww...',
    '..wwww..',
    '.ww..ww.',
    'wwwyyWww',
    'wwwyYWww',
    '.wW..WW.',
    '..wWWW..',
    '...WW...',
  ] },
  sponge: { p: { y: '#ffe066', Y: '#fcc419', o: '#f08c00', w: '#fff9db', g: '#69db7c', G: '#40c057' }, rows: [
    '.gggggggggggg.',
    'ggGgggGgggGggg',
    'GGGGGGGGGGGGGG',
    'ywwyyyyyyyyyyY',
    'ywyyyoyyyyoyyY',
    'yyyoyyyyyyyyYY',
    'yyyyyyyoyyyyYY',
    'yoyyyyyyyyoyYY',
    'yyyyoyyyyyyyYY',
    'yyyyyyyyoyyyYY',
    '.YYYYYYYYYYYY.',
  ] },
  shower: { p: { g: '#ced4da', G: '#868e96', w: '#ffffff', b: '#74c0fc', B: '#339af0', k: '#495057' }, rows: [
    '.........ggg',
    '........gwgG',
    '.......gwgG.',
    '......gwgG..',
    '..gggggggG..',
    '.gwwwwwwwgG.',
    'gwggggggggGG',
    'GGGGGGGGGGGG',
    '.k.k.k.k.k..',
    '............',
    '.b..b..b..b.',
    '..b..b..b...',
    '.b..b..b..b.',
  ] },
  mud: { p: { m: '#9c6b3c', M: '#7a4f28', d: '#5c3a1c', l: '#c08a52' }, rows: [
    '...mmmm.....',
    '..mllmmm.m..',
    '.mlmmmmmmmm.',
    'mmmmmMmmmmmM',
    'mmmMmmmmmMMM',
    '.mmmmmmmMMMd',
    '..mmMMMMMdd.',
    '...MMMddd...',
  ] },
  camera: { p: { g: '#adb5bd', G: '#868e96', k: '#343a40', w: '#ffffff', b: '#74c0fc', B: '#1c7ed6', r: '#ff6b6b', y: '#ffd43b' }, rows: [
    '...kkk.....r.',
    '..kgggk......',
    'kkkkkkkkkkkkk',
    'kggggkkkggyyk',
    'kgggkbbbkgggk',
    'kggkbwbBBkggk',
    'kggkbbBBBkggk',
    'kggkbBBBBkggk',
    'kgggkBBBkgggk',
    'kGGGGkkkGGGGk',
    'kkkkkkkkkkkkk',
  ] },
  musicbox: { p: { b: '#e599f7', B: '#be4bdb', y: '#ffd43b', Y: '#f59f00', w: '#ffffff', k: '#5f3dc4', n: '#4a2c2a' }, rows: [
    '.....n..n....',
    '....nn.nn....',
    '...nnnnnn....',
    '..YYYYYYYYY..',
    '.bbbbbbbbbbb.',
    'bwbbbbbbbbbbB',
    'bbbbyyyyybbbB',
    'bbbbyBByybbbB',
    'bbbbyyyyybbbB',
    'bbbbbbbbbbbBB',
    '.BBBBBBBBBBB.',
  ] },
  moon: { p: { y: '#ffe066', Y: '#fcc419', w: '#fff9db' }, rows: [
    '...yyy...',
    '.yyyy....',
    'ywyy.....',
    'yyy......',
    'yyy......',
    'yyyy...Y.',
    '.yyyyYYY.',
    '..YYYYY..',
  ] },
  bubbleicon: { p: { b: '#a5d8ff', w: '#ffffff', B: '#4dabf7' }, rows: [
    '..BBBB.......',
    '.BwwbbB......',
    'BwbbbbbB.BB..',
    'BbbbbbbBBwbB.',
    'BbbbbbbBBbbB.',
    '.BbbbbB..BB..',
    '..BBBB...BB..',
    '........BwbB.',
    '........BbbB.',
    '.........BB..',
  ] },
};

const mcache = new Map();
/** Cached canvas for a map at integer scale k (outline included; size = (w+2)*k x (h+2)*k). */
export function mapCanvas(name, k = 1, tintCol) {
  k = Math.max(1, R(k));
  const key = name + ':' + k + ':' + (tintCol || '');
  let c = mcache.get(key);
  if (c) return c;
  const m = MAPS[name], rows = m.rows;
  const w = Math.max(...rows.map((r) => r.length)), h = rows.length;
  const on = (x, y) => y >= 0 && y < h && x >= 0 && x < rows[y].length && rows[y][x] !== '.';
  c = mk((w + 2) * k, (h + 2) * k);
  const g = c.getContext('2d');
  for (let y = -1; y <= h; y++) for (let x = -1; x <= w; x++) {
    let col = null;
    if (on(x, y)) { col = m.p[rows[y][x]] || INK; if (tintCol) col = tintCol; }
    else if (on(x - 1, y) || on(x + 1, y) || on(x, y - 1) || on(x, y + 1)) col = INK;
    if (col) { g.fillStyle = col; g.fillRect((x + 1) * k, (y + 1) * k, k, k); }
  }
  c.mw = w + 2; c.mh = h + 2;
  if (mcache.size > 400) mcache.clear();
  mcache.set(key, c);
  return c;
}
export function mapSize(name) { const rows = MAPS[name].rows; return { w: Math.max(...rows.map((r) => r.length)) + 2, h: rows.length + 2 }; }
/** Draw a map centred at (cx, cy) so that it is about `size` px across (integer scale). */
export function drawMap(ctx, name, cx, cy, size, opts = {}) {
  const s = mapSize(name), k = Math.max(1, Math.floor(size / Math.max(s.w, s.h)));
  const c = mapCanvas(name, k, opts.tint);
  ctx.drawImage(c, R(cx - c.width / 2), R(cy - c.height / 2));
  return k;
}

export const FOODS = [
  { kind: 'strawberry', col: '#ff6b6b' },
  { kind: 'apple', col: '#ff6b6b' },
  { kind: 'oran', col: '#4dabf7' },
  { kind: 'peach', col: '#f783ac' },
  { kind: 'lemon', col: '#ffe066' },
  { kind: 'banana', col: '#ffe066' },
  { kind: 'milk', col: '#ffffff' },
];
export const ACCS = [
  { kind: 'hat', slot: 'head', fit: 0.52 },
  { kind: 'crown', slot: 'head', fit: 0.55 },
  { kind: 'bow', slot: 'ear', fit: 0.42 },
  { kind: 'flower', slot: 'ear', fit: 0.3 },
  { kind: 'glasses', slot: 'face' },
  { kind: 'shades', slot: 'face' },
  { kind: 'scarf', slot: 'neck' },
  { kind: 'nightcap', slot: 'head', fit: 0.6 },
];

// ---------- procedural accessories ----------
export function disc(ctx, cx, cy, r, col) {
  ctx.fillStyle = col; cx = R(cx); cy = R(cy); r = Math.max(0, R(r));
  for (let y = -r; y <= r; y++) { const w = R(Math.sqrt(Math.max(0, r * r - y * y))); ctx.fillRect(cx - w, cy + y, w * 2 + 1, 1); }
}
export function ellipse(ctx, cx, cy, rx, ry, col) {
  ctx.fillStyle = col; cx = R(cx); cy = R(cy); rx = Math.max(0, R(rx)); ry = Math.max(1, R(ry));
  for (let y = -ry; y <= ry; y++) { const w = R(rx * Math.sqrt(Math.max(0, 1 - (y * y) / (ry * ry)))); ctx.fillRect(cx - w, cy + y, w * 2 + 1, 1); }
}
/** Glasses over eye points (sprite space). shades = dark lenses. */
export function drawGlasses(ctx, eyes, r, shades) {
  r = Math.max(3, R(r));
  const frame = shades ? '#343a40' : '#e03131';
  if (eyes.length > 1) {
    const [a, b] = eyes;
    const y0 = R(Math.min(a[1], b[1])), y1 = R(Math.max(a[1], b[1]));
    // bridge
    ctx.fillStyle = frame;
    const x0 = R(Math.min(a[0], b[0]) + r), x1 = R(Math.max(a[0], b[0]) - r);
    for (let x = x0; x <= x1; x++) { const k = (x - x0) / Math.max(1, x1 - x0); ctx.fillRect(x, R(y0 + (y1 - y0) * k) - 2, 1, 2); }
  }
  for (const e of eyes) {
    disc(ctx, e[0], e[1], r + 1, INK);
    disc(ctx, e[0], e[1], r, frame);
    if (shades) { disc(ctx, e[0], e[1], r - 2, '#212529'); ctx.fillStyle = '#ffffff'; ctx.fillRect(R(e[0] - r * 0.4), R(e[1] - r * 0.45), 2, 1); ctx.fillRect(R(e[0] - r * 0.4), R(e[1] - r * 0.45) + 1, 1, 1); }
    else {
      ctx.globalAlpha = 0.28; disc(ctx, e[0], e[1], r - 2, '#d0ebff'); ctx.globalAlpha = 1;
      ctx.fillStyle = '#ffffff'; ctx.fillRect(R(e[0] - r * 0.5), R(e[1] - r * 0.4), 2, 1);
    }
  }
}
/** Knitted striped scarf with a hanging tail (sprite space; x,y = centre of the band). */
export function drawScarf(ctx, x, y, w) {
  w = Math.max(14, R(w)); const h = Math.max(4, R(w * 0.16)), x0 = R(x - w / 2), y0 = R(y - h / 2);
  const A = '#ff6b6b', B = '#ffffff', D = '#e03131';
  roundRect(ctx, x0 - 1, y0 - 1, w + 2, h + 2, 3, INK);
  for (let i = 0; i < w; i++) { ctx.fillStyle = ((i / 3) | 0) % 2 ? B : A; ctx.fillRect(x0 + i, y0, 1, h - 1); ctx.fillStyle = ((i / 3) | 0) % 2 ? '#dee2e6' : D; ctx.fillRect(x0 + i, y0 + h - 1, 1, 1); }
  // tail
  const tw = Math.max(4, R(h * 0.9)), tx = R(x + w * 0.18), th = R(h * 2.2);
  ctx.fillStyle = INK; ctx.fillRect(tx - 1, y0 + h - 1, tw + 2, th + 2);
  for (let j = 0; j < th; j++) { ctx.fillStyle = ((j / 3) | 0) % 2 ? B : A; ctx.fillRect(tx, y0 + h + j - 1, tw, 1); }
  ctx.fillStyle = '#fff3bf'; for (let i = 0; i < tw; i += 2) ctx.fillRect(tx + i, y0 + h + th, 1, 2);
}

// ---------- icons for the mode buttons ----------
export function drawModeIcon(ctx, mode, cx, cy, size, t = 0) {
  if (mode === 'feed') drawMap(ctx, 'strawberry', cx, cy, size);
  else if (mode === 'bath') drawMap(ctx, 'bubbleicon', cx, cy, size);
  else if (mode === 'dress') drawMap(ctx, 'bow', cx, cy, size);
  else if (mode === 'sleep') drawMap(ctx, 'moon', cx, cy, size * 0.9);
  else if (mode === 'play') drawMap(ctx, 'ball', cx, cy, size * 0.85);
}

// ---------- lamp ----------
/** Bedside lamp standing on the floor at (x, footY); h = total height. on = light on. */
export function drawLamp(ctx, x, footY, h, on, t = 0) {
  x = R(x); footY = R(footY); h = R(h);
  const sw = R(h * 0.62), sh = R(h * 0.36), poleH = h - sh - 4;
  const top = footY - h;
  if (on) { ctx.globalAlpha = 0.18; ellipse(ctx, x, top + sh + R(h * 0.2), R(sw * 0.9), R(h * 0.42), '#fff3bf'); ctx.globalAlpha = 1; }
  // base
  roundRect(ctx, x - R(sw * 0.36) - 1, footY - 5, R(sw * 0.72) + 2, 6, 3, INK);
  roundRect(ctx, x - R(sw * 0.36), footY - 4, R(sw * 0.72), 4, 2, '#c08a52');
  // pole
  ctx.fillStyle = INK; ctx.fillRect(x - 2, top + sh - 1, 4, poleH + 1);
  ctx.fillStyle = '#e9c46a'; ctx.fillRect(x - 1, top + sh, 2, poleH);
  // shade (trapezoid)
  for (let i = -1; i <= sh; i++) {
    const k = i / sh, half = R(sw * (0.3 + 0.2 * k));
    ctx.fillStyle = i < 0 || i === sh ? INK : on ? (i < 2 ? '#fff9db' : '#ffe8a3') : (i < 2 ? '#e5dbff' : '#b197fc');
    ctx.fillRect(x - half - 1, top + i, half * 2 + 3, 1);
    if (i >= 0 && i < sh) { ctx.fillStyle = INK; ctx.fillRect(x - half - 1, top + i, 1, 1); ctx.fillRect(x + half + 1, top + i, 1, 1); }
  }
  // pull string
  ctx.fillStyle = INK; ctx.fillRect(x + R(sw * 0.3), top + sh, 1, R(h * 0.16));
  disc(ctx, x + R(sw * 0.3), top + sh + R(h * 0.16) + 1, 2, on ? '#ffd43b' : '#f783ac');
  if (on) for (let i = 0; i < 3; i++) { ctx.fillStyle = 'rgba(255,243,191,0.55)'; ctx.fillRect(x - R(sw * 0.4) + i * R(sw * 0.4), top + sh + 3 + ((t / 8 + i) | 0) % 3, 1, 2); }
}

// ---------- thought bubble ----------
export function drawThought(ctx, x, y, r, icon, t) {
  x = R(x); y = R(y);
  const puffs = [[-0.55, 0.1, 0.55], [0, -0.25, 0.65], [0.55, 0.05, 0.55], [0, 0.3, 0.6]];
  for (const pass of [0, 1]) for (const [px, py, pr] of puffs) disc(ctx, x + px * r, y + py * r, pr * r + (pass ? 0 : 1), pass ? '#ffffff' : INK);
  ctx.fillStyle = '#e7f5ff'; for (const [px, py, pr] of puffs) ctx.fillRect(R(x + px * r - pr * r * 0.5), R(y + py * r + pr * r * 0.6), R(pr * r), 1);
  // trail of small circles towards the bottom-left
  disc(ctx, x - R(r * 0.9), y + R(r * 1.05), Math.max(2, R(r * 0.18)) + 1, INK); disc(ctx, x - R(r * 0.9), y + R(r * 1.05), Math.max(2, R(r * 0.18)), '#ffffff');
  disc(ctx, x - R(r * 1.3), y + R(r * 1.45), Math.max(1, R(r * 0.11)) + 1, INK); disc(ctx, x - R(r * 1.3), y + R(r * 1.45), Math.max(1, R(r * 0.11)), '#ffffff');
  const bob = R(Math.sin(t / 10) * 1);
  if (icon === 'feed') drawMap(ctx, 'strawberry', x, y + bob, r * 1.15);
  else if (icon === 'bath') drawMap(ctx, 'mud', x, y + bob, r * 1.2);
  else if (icon === 'sleep') drawMap(ctx, 'moon', x, y + bob, r * 1.05);
}

// ---------- room background (cached per size; night version too) ----------
const bgCache = new Map();
export function roomBg(W, H, floorY, night) {
  const key = W + 'x' + H + ':' + floorY + ':' + (night ? 1 : 0);
  let c = bgCache.get(key);
  if (c) return c;
  if (bgCache.size > 6) bgCache.clear();
  c = mk(W, H); const g = c.getContext('2d');
  const wall = night ? '#5a4f8a' : '#ffe9d6', wall2 = night ? '#544982' : '#ffdfc6', dot = night ? '#6c61a0' : '#ffd2b5';
  g.fillStyle = wall; g.fillRect(0, 0, W, floorY);
  // wallpaper stripes + little hearts/dots
  for (let x = 0; x < W; x += 24) { g.fillStyle = wall2; g.fillRect(x, 0, 12, floorY); }
  for (let y = 10; y < floorY - 10; y += 22) for (let x = 6 + ((y / 22) % 2 ? 12 : 0); x < W; x += 24) {
    g.fillStyle = dot; g.fillRect(x, y, 3, 2); g.fillRect(x + 1, y + 2, 1, 1); g.fillRect(x - 1, y, 1, 1); g.fillRect(x + 3, y, 1, 1);
  }
  // skirting board
  g.fillStyle = INK; g.fillRect(0, floorY - 5, W, 1);
  g.fillStyle = night ? '#8d7fc0' : '#ffffff'; g.fillRect(0, floorY - 4, W, 4);
  // floor boards
  const fl = night ? '#6b5a8a' : '#f0c896', fl2 = night ? '#5f4f7c' : '#e6b981', fl3 = night ? '#7b6a9a' : '#f7d6ab';
  g.fillStyle = fl; g.fillRect(0, floorY, W, H - floorY);
  let row = 0;
  for (let y = floorY + 1; y < H; y += 9, row++) {
    g.fillStyle = fl2; g.fillRect(0, y + 8, W, 1);
    g.fillStyle = fl3; g.fillRect(0, y, W, 1);
    for (let x = (row % 2) * 31 + 7; x < W; x += 62) { g.fillStyle = fl2; g.fillRect(x, y, 1, 8); }
  }
  g.fillStyle = INK; g.fillRect(0, floorY, W, 1);
  return c;
}
/** Window with sky / night sky, drawn live (stars twinkle). */
export function drawWindow(ctx, x, y, w, h, night, t, closed = 0) {
  x = R(x); y = R(y); w = R(w); h = R(h);
  roundRect(ctx, x - 3, y - 3, w + 6, h + 6, 4, INK);
  roundRect(ctx, x - 2, y - 2, w + 4, h + 4, 3, night ? '#d0bfff' : '#ffffff');
  ctx.fillStyle = night ? '#364fc7' : '#a5d8ff'; ctx.fillRect(x, y, w, h);
  ctx.fillStyle = night ? '#3b5bdb' : '#d0ebff'; ctx.fillRect(x, y + R(h * 0.62), w, h - R(h * 0.62));
  if (night) {
    disc(ctx, x + R(w * 0.7), y + R(h * 0.3), Math.max(3, R(w * 0.13)), '#fff3bf');
    disc(ctx, x + R(w * 0.7) + 2, y + R(h * 0.3) - 1, Math.max(3, R(w * 0.13)) - 1, '#364fc7');
    for (let i = 0; i < 5; i++) if (((t / 18 + i * 3) | 0) % 4) { ctx.fillStyle = '#ffffff'; ctx.fillRect(x + 3 + ((i * 37) % (w - 6)), y + 3 + ((i * 23) % R(h * 0.55)), 1, 1); }
  } else {
    const cx = x + ((R(t / 6) % (w + 30)) - 15);
    ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
    ellipse(ctx, cx, y + R(h * 0.3), 8, 3, '#ffffff'); ellipse(ctx, cx + 5, y + R(h * 0.3) - 2, 5, 3, '#ffffff');
    disc(ctx, x + R(w * 0.22), y + R(h * 0.22), Math.max(3, R(w * 0.1)), '#ffe066');
    ctx.restore();
  }
  ctx.fillStyle = INK; ctx.fillRect(x + (w >> 1), y, 1, h); ctx.fillRect(x, y + (h >> 1), w, 1);
  // curtains
  const cw = Math.max(4, R(w * 0.18 + (w * 0.5 + 2 - w * 0.18) * closed)), cc = night ? '#9775fa' : '#ff8fab', cd = night ? '#7950f2' : '#f06595';
  for (const side of [0, 1]) {
    const cx0 = side ? x + w + 2 - cw : x - 2;
    ctx.fillStyle = INK; ctx.fillRect(cx0 - 1, y - 4, cw + 2, h + 7);
    ctx.fillStyle = cc; ctx.fillRect(cx0, y - 3, cw, h + 5);
    ctx.fillStyle = cd; for (let i = 1; i < cw; i += 3) ctx.fillRect(cx0 + i, y - 3, 1, h + 5);
    if (closed > 0.5) { ctx.fillStyle = '#ffe066'; ctx.fillRect(side ? cx0 + 1 : cx0 + cw - 3, y + (h >> 1) - 2, 2, 5); }
  }
  ctx.fillStyle = INK; ctx.fillRect(x - 6, y - 6, w + 12, 3); ctx.fillStyle = '#c08a52'; ctx.fillRect(x - 5, y - 5, w + 10, 1);
}

// ---------- hub tile icon: Pikachu with a bow, a strawberry floating to it, hearts ----------
let tilePrep = new Set();
export function drawCareTile(ctx, r, t, col) {
  const N = Math.max(24, Math.min(84, R(Math.min(r.w * 0.62, r.h - 8))) & ~1);
  if (!tilePrep.has(N)) { tilePrep.add(N); prepare(25, [N]); }
  const s = pixelSprite(25, N);
  const cx = R(r.x + r.w / 2), floor = R(r.y + r.h - 4);
  ellipse(ctx, cx, floor - 1, R(N * 0.32), 2, shade(col, 0.15));
  const P = 160, ph = t % P;
  const munch = ph > 70 && ph < 100 ? (((ph - 70) / 8) | 0) % 2 : 0;
  if (s) {
    const sq = munch ? 1 : 0;
    ctx.drawImage(s.img, 0, 0, s.w, s.h, cx - (s.w >> 1) - sq, floor - s.h + sq * 2, s.w + sq * 2, s.h - sq * 2);
    drawMap(ctx, 'bow', R(cx - s.w / 2 + s.w * 0.42), R(floor - s.h + s.h * 0.2), Math.max(10, R(N * 0.28)));
  }
  if (ph < 70) {
    const k = ph / 70, sx = r.x + r.w - 10, sy = r.y + 10;
    const tx = s ? cx - (s.w >> 1) + R(s.w * 0.23) : cx, ty = s ? floor - s.h + R(s.h * 0.46) : cx;
    drawMap(ctx, 'strawberry', R(sx + (tx - sx) * k), R(sy + (ty - sy) * k - Math.sin(k * Math.PI) * 10), Math.max(10, R(N * 0.22)));
  }
  if (ph > 95 && ph < 150) {
    const k = (ph - 95) / 55;
    for (let i = 0; i < 2; i++) drawMap(ctx, 'heart', R(cx + (i ? 10 : -12)), R(r.y + r.h * 0.4 - k * 18 - i * 4), 8);
  }
  if (ph > 100 && ph < 140 && ((t / 6) | 0) % 2) drawStar(ctx, R(r.x + 8), R(r.y + 10), 0.6);
}
MAPS.heart = { p: { p: '#f783ac', w: '#ffffff' }, rows: ['pp.pp', 'pwppp', 'ppppp', '.ppp.', '..p..'] };
MAPS.note = { p: { k: '#5f3dc4' }, rows: ['..kkk', '..k.k', '..k.k', 'kkk.k', 'kkkkk', 'kk...'] };
MAPS.zz = { p: { w: '#e5dbff' }, rows: ['wwwww', '...w.', '..w..', '.w...', 'wwwww'] };
export { tint };
