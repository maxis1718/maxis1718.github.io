// 螞蟻搬家 — picture grid: build a chunky block picture from Pokémon artwork (downscale + quantise), reachability
// (ants enter from the bottom edge and walk through EMPTY cells only), layer peeling and crate generation.
const R = Math.round;

function mk(w, h) { const c = document.createElement('canvas'); c.width = Math.max(1, w); c.height = Math.max(1, h); return c; }

// ---------------------------------------------------------------- colour helpers
const hex = (r, g, b) => '#' + [r, g, b].map((v) => Math.max(0, Math.min(255, R(v))).toString(16).padStart(2, '0')).join('');
function rgbToHsl(r, g, b) {
  r /= 255; g /= 255; b /= 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2;
  if (mx === mn) return [0, 0, l];
  const d = mx - mn, s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
  let h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h / 6, s, l];
}
function hslToRgb(h, s, l) {
  if (s === 0) return [l * 255, l * 255, l * 255];
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
  const f = (t) => { if (t < 0) t += 1; if (t > 1) t -= 1; return t < 1 / 6 ? p + (q - p) * 6 * t : t < 1 / 2 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p; };
  return [f(h + 1 / 3) * 255, f(h) * 255, f(h - 1 / 3) * 255];
}
// perceptual-ish distance (redmean)
function cdist(a, b) {
  const rm = (a[0] + b[0]) / 2, dr = a[0] - b[0], dg = a[1] - b[1], db = a[2] - b[2];
  return Math.sqrt((2 + rm / 256) * dr * dr + 4 * dg * dg + (2 + (255 - rm) / 256) * db * db);
}
// CIE Lab distance (for snapping to the candy palette: keeps hue families right, grey stays grey)
function lab(c) {
  const f = (v) => { v /= 255; return v > 0.04045 ? ((v + 0.055) / 1.055) ** 2.4 : v / 12.92; };
  const r = f(c[0]), g = f(c[1]), b = f(c[2]);
  let x = (r * 0.4124 + g * 0.3576 + b * 0.1805) / 0.95047, y = r * 0.2126 + g * 0.7152 + b * 0.0722, z = (r * 0.0193 + g * 0.1192 + b * 0.9505) / 1.08883;
  const h = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  x = h(x); y = h(y); z = h(z);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}
function ldist(a, b) { const A = lab(a), B = lab(b); return Math.hypot((A[0] - B[0]) * 0.7, A[1] - B[1], A[2] - B[2]); }
// candy-up a colour so blocks look like toys: more saturation, lightness kept in a friendly band
function candy(c) {
  let [h, s, l] = rgbToHsl(c[0], c[1], c[2]);
  if (s > 0.1) s = Math.min(1, s * 1.35 + 0.1);
  l = Math.max(0.3, Math.min(0.84, l * 1.06 + 0.03));
  return hslToRgb(h, s, l);
}
const CANDY = [
  ['#ff6b6b'], ['#ffa94d'], ['#ffd43b'], ['#8ce99a'], ['#2fb565'], ['#38d9a9'], ['#4dabf7'], ['#3b5bdb'], ['#b197fc'],
  ['#7048e8'], ['#f783ac'], ['#c2255c'], ['#a0703c'], ['#f1f3f5'], ['#adb5bd'], ['#343a40', 1],
].map(([h, dark]) => ({ rgb: [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)], dark: !!dark }));
const BG_CANDIDATES = [[214, 236, 255], [212, 246, 230], [236, 226, 255], [255, 224, 236], [255, 240, 196], [226, 232, 238]];
const OUTLINE = [61, 43, 58];

function rng(seed) { let s = (seed * 2654435761) >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

// ---------------------------------------------------------------- build picture
/**
 * img: Image (official artwork) or null (fallback poké ball). N: grid size. K: total colours (incl. background).
 * outline: add a dark outline colour around the Pokémon (counts as one of K).
 * -> { N, cells: Int8Array (colour index per cell, row-major, y down), pal: [hex], rgb: [[r,g,b]], bg }
 */
export function buildPicture(img, N, K, outline, seed = 1) {
  const fgK = Math.max(1, K - 1 - (outline ? 1 : 0));
  const m = outline ? 1 : 0, inner = N - 2 * m;
  const cells = new Int8Array(N * N).fill(-1);
  const cols = new Array(N * N).fill(null);
  if (img) {
    // trim on a 256 working copy
    const S = 256, w0 = mk(S, S), g0 = w0.getContext('2d', { willReadFrequently: true });
    g0.imageSmoothingEnabled = true; g0.imageSmoothingQuality = 'high';
    g0.drawImage(img, 0, 0, S, S);
    const d0 = g0.getImageData(0, 0, S, S).data;
    let x0 = S, y0 = S, x1 = -1, y1 = -1;
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) if (d0[(y * S + x) * 4 + 3] > 60) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (x1 < 0) { x0 = 0; y0 = 0; x1 = S - 1; y1 = S - 1; }
    const sw = x1 - x0 + 1, sh = y1 - y0 + 1;
    const sc = inner / Math.max(sw, sh);
    const tw = Math.max(1, R(sw * sc)), th = Math.max(1, R(sh * sc));
    // multi-step downscale for clean averaging
    let src = mk(sw, sh); src.getContext('2d').drawImage(w0, x0, y0, sw, sh, 0, 0, sw, sh);
    let cw = sw, ch = sh;
    while (cw / 2 > tw * 1.4) {
      const nw = R(cw / 2), nh = R(ch / 2), c = mk(nw, nh), g = c.getContext('2d');
      g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(src, 0, 0, cw, ch, 0, 0, nw, nh);
      src = c; cw = nw; ch = nh;
    }
    const out = mk(tw, th), go = out.getContext('2d', { willReadFrequently: true });
    go.imageSmoothingEnabled = true; go.imageSmoothingQuality = 'high'; go.drawImage(src, 0, 0, cw, ch, 0, 0, tw, th);
    const d = go.getImageData(0, 0, tw, th).data;
    const ox = m + ((inner - tw) >> 1), oy = m + (inner - th); // stand on the bottom of the frame
    for (let y = 0; y < th; y++) for (let x = 0; x < tw; x++) {
      const i = (y * tw + x) * 4, a = d[i + 3];
      if (a < 120) continue;
      const k = a < 250 ? Math.min(255 / a, 1.3) : 1;
      cols[(oy + y) * N + ox + x] = [d[i] * k, d[i + 1] * k, d[i + 2] * k];
    }
  } else {
    // fallback: poké ball
    const c = (N - 1) / 2, rad = inner / 2;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const dx = x - c, dy = y - c, r = Math.hypot(dx, dy);
      if (r > rad) continue;
      cols[y * N + x] = r < rad * 0.28 ? [255, 255, 255] : Math.abs(dy) < Math.max(0.6, rad * 0.12) || r < rad * 0.42 ? [60, 50, 60] : dy < 0 ? [255, 90, 90] : [245, 245, 245];
    }
  }
  // k-means on foreground colours (k-means++ init, deterministic)
  const pts = [];
  for (let i = 0; i < N * N; i++) if (cols[i]) pts.push(i);
  const rnd = rng(seed);
  let cents = [];
  if (pts.length) {
    { const m = [0, 0, 0]; for (const p of pts) { m[0] += cols[p][0]; m[1] += cols[p][1]; m[2] += cols[p][2]; } cents.push(m.map((v) => v / pts.length)); }
    while (cents.length < fgK) {
      let best = -1, bi = 0;
      for (const p of pts) { let md = 1e9; for (const c of cents) md = Math.min(md, cdist(cols[p], c)); if (md > best) { best = md; bi = p; } }
      if (best < 18) break;
      cents.push(cols[bi].slice());
    }
    const asg = new Int8Array(N * N).fill(-1);
    for (let it = 0; it < 12; it++) {
      for (const p of pts) { let md = 1e9, mi = 0; cents.forEach((c, j) => { const dd = cdist(cols[p], c); if (dd < md) { md = dd; mi = j; } }); asg[p] = mi; }
      const acc = cents.map(() => [0, 0, 0, 0]);
      for (const p of pts) { const a = acc[asg[p]]; a[0] += cols[p][0]; a[1] += cols[p][1]; a[2] += cols[p][2]; a[3]++; }
      cents = cents.map((c, j) => (acc[j][3] ? [acc[j][0] / acc[j][3], acc[j][1] / acc[j][3], acc[j][2] / acc[j][3]] : c));
    }
    // merge near-identical / tiny clusters
    let changed = true;
    while (changed && cents.length > 1) {
      changed = false;
      const cnt = cents.map(() => 0); for (const p of pts) cnt[asg[p]]++;
      let small = cnt.findIndex((n) => n < Math.max(2, pts.length * 0.02));
      let pair = null;
      for (let a = 0; a < cents.length && !pair; a++) for (let b = a + 1; b < cents.length; b++) if (cdist(cents[a], cents[b]) < 70 || ldist(candy(cents[a]), candy(cents[b])) < 14) { pair = [a, b]; break; }
      const kill = small >= 0 ? small : pair ? (cnt[pair[0]] < cnt[pair[1]] ? pair[0] : pair[1]) : -1;
      if (kill >= 0) {
        cents.splice(kill, 1);
        for (const p of pts) { let md = 1e9, mi = 0; cents.forEach((c, j) => { const dd = cdist(cols[p], c); if (dd < md) { md = dd; mi = j; } }); asg[p] = mi; }
        changed = true;
      }
    }
    for (const p of pts) cells[p] = asg[p];
    // de-speckle: a lone cell surrounded by one other colour joins it
    for (let pass = 0; pass < 2; pass++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const i = y * N + x, v = cells[i]; if (v < 0) continue;
      const nb = [];
      if (x > 0) nb.push(cells[i - 1]); if (x < N - 1) nb.push(cells[i + 1]); if (y > 0) nb.push(cells[i - N]); if (y < N - 1) nb.push(cells[i + N]);
      if (nb.includes(v)) continue;
      const tally = new Map(); for (const n of nb) if (n >= 0) tally.set(n, (tally.get(n) || 0) + 1);
      let bv = -1, bn = 0; for (const [k, n] of tally) if (n > bn) { bn = n; bv = k; }
      if (bn >= 3) cells[i] = bv;
    }
  }
  // palette: candy-fied real colours, then pushed apart (lightness) until every pair is easy to tell apart
  let rgb = cents.map(candy);
  const hsl = rgb.map((c) => rgbToHsl(c[0], c[1], c[2]));
  for (let it = 0; it < 40; it++) {
    let moved = false;
    for (let a = 0; a < hsl.length; a++) for (let b = a + 1; b < hsl.length; b++) {
      const A = hslToRgb(...hsl[a]), B = hslToRgb(...hsl[b]);
      if (ldist(A, B) >= 40) continue;
      const [lo, hi2] = hsl[a][2] <= hsl[b][2] ? [a, b] : [b, a];
      hsl[lo][2] = Math.max(Math.min(hsl[lo][2], 0.36), hsl[lo][2] - 0.03); hsl[hi2][2] = Math.min(Math.max(hsl[hi2][2], 0.8), hsl[hi2][2] + 0.03);
      if (hsl[lo][1] > 0.15) hsl[lo][1] = Math.min(1, hsl[lo][1] + 0.02);
      moved = true;
    }
    if (!moved) break;
  }
  rgb = hsl.map((h) => hslToRgb(...h));
  // gently snap to a kit candy colour when one is very close (cleaner, matches the park palette)
  rgb = rgb.map((c) => { let best = null, bd = 14; for (const k of CANDY) { const d = ldist(c, k.rgb); if (d < bd) { bd = d; best = k.rgb; } } return best || c; });
  // order fg colours light->dark for stable look
  const order = rgb.map((c, i) => i).sort((a, b) => rgbToHsl(...rgb[b])[2] - rgbToHsl(...rgb[a])[2]);
  const remap = new Int8Array(rgb.length); order.forEach((o, i) => (remap[o] = i));
  rgb = order.map((o) => rgb[o]);
  for (let i = 0; i < N * N; i++) if (cells[i] >= 0) cells[i] = remap[cells[i]];
  // outline colour
  if (outline && pts.length) {
    const oi = rgb.length; rgb.push(OUTLINE);
    const fg = cells.slice();
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const i = y * N + x; if (fg[i] >= 0) continue;
      if ((x > 0 && fg[i - 1] >= 0) || (x < N - 1 && fg[i + 1] >= 0) || (y > 0 && fg[i - N] >= 0) || (y < N - 1 && fg[i + N] >= 0)) cells[i] = oi;
    }
  }
  // background: the pale candidate farthest from all fg colours
  let bgc = BG_CANDIDATES[0], bd = -1;
  for (const c of BG_CANDIDATES) { const md = Math.min(...rgb.map((f) => cdist(c, f)), 1e9); if (md > bd) { bd = md; bgc = c; } }
  const bg = rgb.length; rgb.push(bgc);
  for (let i = 0; i < N * N; i++) if (cells[i] < 0) cells[i] = bg;
  // drop palette entries with no cells (keeps indices compact)
  const used = rgb.map(() => 0); for (let i = 0; i < N * N; i++) used[cells[i]]++;
  const keep = [], map = new Int8Array(rgb.length).fill(-1);
  rgb.forEach((c, i) => { if (used[i]) { map[i] = keep.length; keep.push(c); } });
  for (let i = 0; i < N * N; i++) cells[i] = map[cells[i]];
  return { N, cells, rgb: keep, pal: keep.map((c) => hex(...c)), bg: map[bg] };
}

// ---------------------------------------------------------------- reachability
/**
 * BFS from below the bottom edge through empty cells (-1). Blocks reserved by an ant are still solid.
 * Returns { dist: Int16Array (-1 unreachable), par: Int16Array (parent cell, -2 = entered from below) }.
 */
export function flood(cells, N, out) {
  const dist = (out && out.dist) || new Int16Array(N * N), par = (out && out.par) || new Int16Array(N * N);
  dist.fill(-1); par.fill(-1);
  const q = (out && out.q) || new Int16Array(N * N);
  let h = 0, t = 0;
  for (let x = 0; x < N; x++) { const i = (N - 1) * N + x; if (cells[i] < 0) { dist[i] = 0; par[i] = -2; q[t++] = i; } }
  while (h < t) {
    const i = q[h++], x = i % N, d = dist[i] + 1;
    const nb = [x > 0 ? i - 1 : -1, x < N - 1 ? i + 1 : -1, i - N, i + N];
    for (const j of nb) {
      if (j < 0 || j >= N * N || cells[j] >= 0 || dist[j] >= 0) continue;
      dist[j] = d; par[j] = i; q[t++] = j;
    }
  }
  return { dist, par, q };
}

/** Best standing spot to grab block i: an empty reachable 4-neighbour (min dist), or -2 for the bottom row. -1 = none. */
export function grabFrom(i, N, fl) {
  const x = i % N, y = (i / N) | 0;
  let best = -1, bd = 1e9;
  if (y === N - 1) { best = -2; bd = -1; }
  const nb = [x > 0 ? i - 1 : -1, x < N - 1 ? i + 1 : -1, y > 0 ? i - N : -1, y < N - 1 ? i + N : -1];
  for (const j of nb) if (j >= 0 && fl.dist[j] >= 0 && fl.dist[j] < bd) { bd = fl.dist[j]; best = j; }
  return best;
}

/** Peel the picture layer by layer (all reachable blocks each round) -> Int16Array layer per cell. */
export function peel(cells0, N) {
  const cells = cells0.slice(), layer = new Int16Array(N * N).fill(-1);
  let L = 0, left = N * N;
  const fl = { dist: new Int16Array(N * N), par: new Int16Array(N * N), q: new Int16Array(N * N) };
  while (left > 0 && L < 999) {
    flood(cells, N, fl);
    const take = [];
    for (let i = 0; i < N * N; i++) if (cells[i] >= 0 && grabFrom(i, N, fl) !== -1) take.push(i);
    if (!take.length) break;
    for (const i of take) { layer[i] = L; cells[i] = -1; left--; }
    L++;
  }
  return layer;
}

/**
 * Split every colour into crates (sizes ~even, each <= hi) and order them into queue columns.
 * Earliest-needed crates go first; `noise` (0..) jumbles the order a bit for later levels.
 * -> columns: [[{col, n}...]...] (index 0 = front)
 */
export function makeCrates(cells, N, nCols, hi, noise, seed) {
  const layer = peel(cells, N);
  const rnd = rng(seed * 31 + 7);
  const byCol = new Map();
  for (let i = 0; i < N * N; i++) { const c = cells[i]; if (!byCol.has(c)) byCol.set(c, []); byCol.get(c).push(layer[i]); }
  const crates = [];
  for (const [col, ls] of byCol) {
    ls.sort((a, b) => a - b);
    const k = Math.max(1, Math.ceil(ls.length / hi));
    let at = 0;
    for (let j = 0; j < k; j++) {
      const n = Math.floor(ls.length / k) + (j < ls.length % k ? 1 : 0);
      crates.push({ col, n, need: ls[at] + rnd() * noise });
      at += n;
    }
  }
  crates.sort((a, b) => a.need - b.need);
  const cols = Array.from({ length: nCols }, () => []);
  crates.forEach((c, i) => cols[i % nCols].push({ col: c.col, n: c.n }));
  return cols.filter((c) => c.length);
}
