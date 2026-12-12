// Turns official artwork into a toddler colouring page: pixel grid + a few big regions + 1px ink lines.
// segment(img, long, {maxRegions, minFrac}) -> page (see bottom). Pure CPU work on ImageData (~10-40 ms).

// ---------- colour helpers ----------
const lin = (c) => { c /= 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
const LIN = new Float32Array(256); for (let i = 0; i < 256; i++) LIN[i] = lin(i);
const fl = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
export function lab(r, g, b) {
  const R = LIN[r | 0], G = LIN[g | 0], B = LIN[b | 0];
  const X = (R * 0.4124 + G * 0.3576 + B * 0.1805) / 0.95047, Y = R * 0.2126 + G * 0.7152 + B * 0.0722, Z = (R * 0.0193 + G * 0.1192 + B * 0.9505) / 1.08883;
  const fx = fl(X), fy = fl(Y), fz = fl(Z);
  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
}
const d2 = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;

function rng(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }

// ---------- main ----------
export function segment(im, long, opts = {}) {
  const maxRegions = opts.maxRegions || 6;
  const minFrac = opts.minFrac || 0.02;
  // 1) source pixels, trimmed
  const SW = im.naturalWidth || im.width, SH = im.naturalHeight || im.height;
  const sc = document.createElement('canvas'); sc.width = SW; sc.height = SH;
  const sg = sc.getContext('2d', { willReadFrequently: true });
  sg.drawImage(im, 0, 0);
  const sd = sg.getImageData(0, 0, SW, SH).data;
  let x0 = SW, y0 = SH, x1 = -1, y1 = -1;
  for (let y = 0; y < SH; y++) for (let x = 0; x < SW; x++) if (sd[(y * SW + x) * 4 + 3] > 60) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (x1 < 0) { x0 = 0; y0 = 0; x1 = SW - 1; y1 = SH - 1; }
  const tw = x1 - x0 + 1, th = y1 - y0 + 1;
  const k = long / Math.max(tw, th);
  const gw = Math.max(8, Math.round(tw * k)), gh = Math.max(8, Math.round(th * k));
  const N = gw * gh;
  // 2) per cell accumulation: coverage, dark fraction, mean colour of non-dark pixels, mean luminance
  const tot = new Float32Array(N), vis = new Float32Array(N), dark = new Float32Array(N);
  const sr = new Float32Array(N), sgg = new Float32Array(N), sb = new Float32Array(N), cnt = new Float32Array(N);
  const ar = new Float32Array(N), ag = new Float32Array(N), ab = new Float32Array(N);
  const DARK = opts.dark || 80;
  for (let y = y0; y <= y1; y++) {
    const cy = Math.min(gh - 1, (((y - y0) * gh) / th) | 0);
    for (let x = x0; x <= x1; x++) {
      const cx = Math.min(gw - 1, (((x - x0) * gw) / tw) | 0), c = cy * gw + cx, i = (y * SW + x) * 4;
      tot[c]++;
      if (sd[i + 3] < 128) continue;
      vis[c]++;
      const r = sd[i], g = sd[i + 1], b = sd[i + 2];
      ar[c] += r; ag[c] += g; ab[c] += b;
      const Y = 0.299 * r + 0.587 * g + 0.114 * b;
      if (Y < DARK) { dark[c]++; continue; }
      sr[c] += r; sgg[c] += g; sb[c] += b; cnt[c]++;
    }
  }
  // cell classes: 0 outside, 1 body, 2 ink
  const cls = new Uint8Array(N), L = new Array(N), rgb = new Array(N);
  const inkFrac = opts.inkFrac || 0.4, weakFrac = opts.weakFrac || 0.17;
  let body = 0;
  for (let c = 0; c < N; c++) {
    if (!tot[c] || vis[c] / tot[c] < 0.5) continue;
    const df = dark[c] / vis[c];
    if (df >= inkFrac || !cnt[c]) { cls[c] = 2; rgb[c] = [ar[c] / vis[c], ag[c] / vis[c], ab[c] / vis[c]]; body++; continue; }
    cls[c] = 1; body++;
    rgb[c] = [sr[c] / cnt[c], sgg[c] / cnt[c], sb[c] / cnt[c]];
    L[c] = lab(rgb[c][0], rgb[c][1], rgb[c][2]);
  }
  // hysteresis: weaker dark cells next to real ink join it (keeps the artwork's lines continuous, not dashed)
  {
    const st = []; for (let c = 0; c < N; c++) if (cls[c] === 2) st.push(c);
    while (st.length) {
      const c = st.pop(), x = c % gw, y = (c / gw) | 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= gw || Y >= gh) continue;
        const o = Y * gw + X; if (cls[o] !== 1 || dark[o] / vis[o] < weakFrac) continue;
        cls[o] = 2; st.push(o);
      }
    }
  }
  // the artwork's own outer outline: we draw a clean 1px one outside the body, so thin ink right on the edge goes
  {
    const out = (X, Y) => X < 0 || Y < 0 || X >= gw || Y >= gh || cls[Y * gw + X] === 0;
    const chg = [];
    for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) {
      const c = y * gw + x; if (cls[c] !== 2) continue;
      if (!(out(x - 1, y) || out(x + 1, y) || out(x, y - 1) || out(x, y + 1))) continue;
      let ink = 0, src = -1;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const X = x + dx, Y = y + dy; if (out(X, Y) || (!dx && !dy)) continue; const o = Y * gw + X; if (cls[o] === 2) ink++; else if (cls[o] === 1 && (src < 0 || !dx || !dy)) src = o; }
      if (ink <= 3 && src >= 0) chg.push([c, src]);
    }
    for (const [c, o] of chg) { cls[c] = 1; rgb[c] = rgb[o]; L[c] = L[o]; }
  }
  // too much ink (very dark pokemon): retry with a stricter darkness threshold
  let inkCount = 0; for (let c = 0; c < N; c++) if (cls[c] === 2) inkCount++;
  if (inkCount > body * 0.3 && !opts.dark) return segment(im, long, Object.assign({}, opts, { dark: 34, inkFrac: 0.55 }));
  const nb4 = (c, f) => { const x = c % gw, y = (c / gw) | 0; if (x > 0) f(c - 1); if (x < gw - 1) f(c + 1); if (y > 0) f(c - gw); if (y < gh - 1) f(c + gw); };
  const nb8 = (c, f) => { const x = c % gw, y = (c / gw) | 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { if (!dx && !dy) continue; const X = x + dx, Y = y + dy; if (X >= 0 && Y >= 0 && X < gw && Y < gh) f(Y * gw + X); } };
  // single-pixel holes / bumps on the silhouette edge: smooth the mask a little
  for (let pass = 0; pass < 2; pass++) {
    const chg = [];
    for (let c = 0; c < N; c++) { let n = 0; nb4(c, (o) => { if (cls[o]) n++; }); if (!cls[c] && n >= 3) chg.push([c, 1]); else if (cls[c] && n <= 1) chg.push([c, 0]); }
    for (const [c, v] of chg) {
      if (v) { // fill hole with neighbour data
        let src = -1; nb4(c, (o) => { if (cls[o] === 1 && src < 0) src = o; });
        if (src < 0) { cls[c] = 2; rgb[c] = [40, 30, 30]; } else { cls[c] = 1; rgb[c] = rgb[src]; L[c] = L[src]; }
      } else cls[c] = 0;
    }
  }
  // 3) ink cleanup: remove ink specks (components <= 2 cells) -> body
  const comp = new Int32Array(N).fill(-1);
  const flood = (start, test, id) => { const st = [start], out = [start]; comp[start] = id; while (st.length) { const c = st.pop(); nb4(c, (o) => { if (comp[o] < 0 && test(o)) { comp[o] = id; st.push(o); out.push(o); } }); } return out; };
  {
    let id = 0;
    for (let c = 0; c < N; c++) if (cls[c] === 2 && comp[c] < 0) {
      const cells = flood(c, (o) => cls[o] === 2, id++);
      if (cells.length <= (opts.speck || 3)) for (const q of cells) {
        let best = -1; nb8(q, (o) => { if (cls[o] === 1 && best < 0) best = o; });
        if (best >= 0) { cls[q] = 1; rgb[q] = rgb[best]; L[q] = L[best]; }
      }
    }
  }
  // 4) k-means in Lab on body cells
  const pts = []; for (let c = 0; c < N; c++) if (cls[c] === 1) pts.push(c);
  const K = Math.min(opts.k || 7, Math.max(1, pts.length));
  const rand = rng(1234 + gw * 7 + gh);
  const cents = [L[pts[(rand() * pts.length) | 0]].slice()];
  const dmin = new Float32Array(pts.length).fill(1e9);
  while (cents.length < K) {
    let sum = 0; const last = cents[cents.length - 1];
    for (let i = 0; i < pts.length; i++) { const d = d2(L[pts[i]], last); if (d < dmin[i]) dmin[i] = d; sum += dmin[i]; }
    let r = rand() * sum, j = 0; for (; j < pts.length - 1; j++) { r -= dmin[j]; if (r <= 0) break; }
    cents.push(L[pts[j]].slice());
  }
  const lab0 = new Int16Array(N).fill(-1);
  for (let it = 0; it < 14; it++) {
    const acc = cents.map(() => [0, 0, 0, 0]);
    for (const c of pts) { let bi = 0, bd = 1e18; for (let j = 0; j < K; j++) { const d = d2(L[c], cents[j]); if (d < bd) { bd = d; bi = j; } } lab0[c] = bi; const a = acc[bi]; a[0] += L[c][0]; a[1] += L[c][1]; a[2] += L[c][2]; a[3]++; }
    for (let j = 0; j < K; j++) if (acc[j][3]) cents[j] = [acc[j][0] / acc[j][3], acc[j][1] / acc[j][3], acc[j][2] / acc[j][3]];
  }
  // shading clusters: merge clusters that are the same hue but lighter/darker (cel shading), keep their delta as shade
  // (done later per region). Majority filter the labels to kill speckle.
  for (let pass = 0; pass < 2; pass++) {
    const nl = lab0.slice();
    for (const c of pts) {
      const h = new Map(); h.set(lab0[c], 1.5);
      nb8(c, (o) => { if (cls[o] === 1) h.set(lab0[o], (h.get(lab0[o]) || 0) + 1); });
      let bv = -1, bl = lab0[c]; for (const [l, v] of h) if (v > bv) { bv = v; bl = l; }
      nl[c] = bl;
    }
    lab0.set(nl);
  }
  // 5) connected components
  comp.fill(-1);
  let regions = [];
  for (const c of pts) if (comp[c] < 0) {
    const l = lab0[c];
    const cells = flood(c, (o) => cls[o] === 1 && lab0[o] === l, regions.length);
    regions.push({ cells, lab: cents[l].slice(), area: cells.length });
  }
  // region mean colour
  for (const r of regions) { const m = [0, 0, 0]; for (const c of r.cells) { m[0] += L[c][0]; m[1] += L[c][1]; m[2] += L[c][2]; } r.lab = m.map((v) => v / r.cells.length); }
  // 6) adjacency (direct, and across up to 2 ink cells)
  const R = regions.length;
  const parent = new Int32Array(R); for (let i = 0; i < R; i++) parent[i] = i;
  const find = (i) => { while (parent[i] !== i) { parent[i] = parent[parent[i]]; i = parent[i]; } return i; };
  const adj = regions.map(() => new Map());
  const addAdj = (a, b, w) => { if (a === b) return; adj[a].set(b, (adj[a].get(b) || 0) + w); adj[b].set(a, (adj[b].get(a) || 0) + w); };
  for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) {
    const c = y * gw + x; if (cls[c] !== 1) continue;
    for (const [dx, dy] of [[1, 0], [0, 1], [1, 1], [1, -1]]) {
      for (let s = 1; s <= 3; s++) {
        const X = x + dx * s, Y = y + dy * s; if (X < 0 || Y < 0 || X >= gw || Y >= gh) break;
        const o = Y * gw + X;
        if (cls[o] === 1) { if (comp[o] !== comp[c]) addAdj(comp[c], comp[o], s === 1 ? 1 : 0.6); break; }
        if (cls[o] !== 2) break;
      }
    }
  }
  // 7) merging
  const minArea = Math.max(body * minFrac, (long / 86) ** 2 * 34);
  const core = (r) => { // cells whose 4-neighbours are all in the same (merged) region — "finger-able" area
    let n = 0; const id = find(r);
    for (const rr of members(id)) for (const c of regions[rr].cells) { let ok = true; nb4(c, (o) => { if (cls[o] !== 1 || find(comp[o]) !== id) ok = false; }); if (ok) n++; }
    return n;
  };
  const mem = regions.map((_, i) => [i]);
  const members = (i) => mem[i];
  const alive = () => { const s = []; for (let i = 0; i < R; i++) if (find(i) === i && !regions[i].dead) s.push(i); return s; };
  const nbrs = (i) => { const m = new Map(); for (const rr of mem[i]) for (const [o, w] of adj[rr]) { const fo = find(o); if (fo !== i) m.set(fo, (m.get(fo) || 0) + w); } return m; };
  const merge = (a, b) => { // merge a into b
    const ra = regions[a], rb = regions[b];
    const t = ra.area + rb.area;
    rb.lab = [0, 1, 2].map((j) => (ra.lab[j] * ra.area + rb.lab[j] * rb.area) / t);
    rb.area = t; parent[a] = b; mem[b] = mem[b].concat(mem[a]); mem[a] = [];
  };
  const coreMin = minArea * 0.3;
  let nFixed = 0;
  for (let guard = 0; guard < 4000; guard++) {
    const live = alive();
    // candidate: smallest region that is too small or too thin; or smallest overall if too many regions
    let cand = -1, cv = 1e18;
    for (const i of live) { const r = regions[i]; if (r.area < minArea * 1.15 && !r.island && !r.fixed && r.area < cv) { cv = r.area; cand = i; } }
    if (cand < 0) for (const i of live) { const r = regions[i]; if (r.area < minArea * 3 && !r.island && !r.fixed) { const co = core(i); if (co < coreMin && r.area < cv) { cv = r.area; cand = i; } } }
    if (cand < 0 && live.filter((i) => !regions[i].fixed).length > maxRegions) {
      // merge the pair with the best (similar colour, long shared border, small size) score
      let best = null, bs = -1;
      for (const i of live) for (const [j, w] of nbrs(i)) {
        if (j < i || regions[i].fixed || regions[j].fixed) continue;
        const ri = regions[i], rj = regions[j];
        const sim = 1 / (1 + Math.sqrt(d2(ri.lab, rj.lab)) / 14);
        const s = (sim * Math.sqrt(w)) / Math.sqrt(Math.min(ri.area, rj.area));
        if (s > bs) { bs = s; best = ri.area < rj.area ? [i, j] : [j, i]; }
      }
      if (!best) break;
      merge(best[0], best[1]);
      continue;
    }
    if (cand < 0) break;
    const nb = nbrs(cand);
    const fixMin = (long / 86) ** 2 * 10;
    const rc = regions[cand];
    if (!nb.size) { // island: tiny -> ink; small -> fixed pre-coloured detail; otherwise keep
      if (rc.area >= minArea * 0.45) { rc.island = true; continue; }
      if (rc.area >= fixMin && nFixed < 5) { rc.fixed = true; nFixed++; continue; }
      if (regions[cand].area < minArea * 0.5) { for (const rr of mem[cand]) for (const c of regions[rr].cells) cls[c] = 2; regions[cand].dead = true; }
      else regions[cand].island = true; // accept as is
      continue;
    }
    let bj = -1, bs = -1, bd = 1e9;
    for (const [j] of nb) bd = Math.min(bd, Math.sqrt(d2(rc.lab, regions[j].lab)));
    if (rc.area < minArea * 0.5 && rc.area >= fixMin && bd > 32 && nFixed < 5) { rc.fixed = true; nFixed++; continue; }
    if (rc.area >= minArea * 0.5 && bd > 40) { rc.island = true; continue; } // small but clearly its own colour: keep
    for (const [j, w] of nb) { if (regions[j].fixed) continue; const sim = 1 / (1 + Math.sqrt(d2(regions[cand].lab, regions[j].lab)) / 14); const s = w * sim; if (s > bs) { bs = s; bj = j; } }
    if (bj < 0) { rc.fixed = true; nFixed++; continue; }
    merge(cand, bj);
  }
  // 8) final labels
  const lbl = new Int16Array(N).fill(-1); // -1 outside, -2 ink, >=0 region
  const final = [];
  for (const i of alive()) {
    if (regions[i].dead) continue;
    const id = final.length; const cells = [];
    for (const rr of mem[i]) for (const c of regions[rr].cells) if (cls[c] === 1) { lbl[c] = id; cells.push(c); }
    if (cells.length) final.push({ cells, lab: regions[i].lab, fixed: !!regions[i].fixed, island: !!regions[i].island });
  }
  for (let c = 0; c < N; c++) if (cls[c] === 2) lbl[c] = -2;
  // 9) 1px boundary lines between regions (drawn on the right/bottom pixel side consistently)
  for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) {
    const c = y * gw + x, a = lbl[c]; if (a < 0) continue;
    if (x < gw - 1 && lbl[c + 1] >= 0 && lbl[c + 1] !== a) lbl[c] = -3;
    else if (y < gh - 1 && lbl[c + gw] >= 0 && lbl[c + gw] !== a) lbl[c] = -3;
  }
  for (let c = 0; c < N; c++) if (lbl[c] === -3) lbl[c] = -2;
  // tiny fragments left after line drawing (<= 3 cells, cut off from their region's main body) -> ink or neighbour
  {
    const seen = new Uint8Array(N);
    for (let c = 0; c < N; c++) if (lbl[c] >= 0 && !seen[c]) {
      const l = lbl[c], st = [c], cells = [c]; seen[c] = 1;
      while (st.length) { const q = st.pop(); nb4(q, (o) => { if (!seen[o] && lbl[o] === l) { seen[o] = 1; st.push(o); cells.push(o); } }); }
      if (cells.length <= 3) for (const q of cells) lbl[q] = -2;
    }
  }
  // lone single ink pixels inside one region: specks, not lines
  for (let y = 1; y < gh - 1; y++) for (let x = 1; x < gw - 1; x++) {
    const c = y * gw + x; if (lbl[c] !== -2) continue;
    let l = null, ok = true;
    for (let dy = -1; dy <= 1 && ok; dy++) for (let dx = -1; dx <= 1; dx++) { if (!dx && !dy) continue; const v = lbl[c + dy * gw + dx]; if (v < 0) { ok = false; break; } if (l === null) l = v; else if (v !== l) { ok = false; break; } }
    if (ok && l !== null) lbl[c] = l;
  }
  // thin ink: an ink cell with region on both opposite sides of the same label is a hair line inside a region; keep.
  // Ink cells that are "thick" (3x3 all ink) inside large ink blobs stay (eyes). Nothing else to do.
  // 10) per-region stats + shading mask
  const shade = new Uint8Array(N);
  const buckets = final.map(() => []);
  for (let c = 0; c < N; c++) if (lbl[c] >= 0) buckets[lbl[c]].push(c);
  const regs = final.map((f, id) => {
    const cells = buckets[id];
    return { id, cells, lab: f.lab, fixed: f.fixed, island: f.island };
  }).filter((r) => r.cells.length);
  // re-index compactly
  const remap = new Int16Array(final.length).fill(-1); regs.forEach((r, i) => { remap[r.id] = i; r.id = i; });
  for (let c = 0; c < N; c++) if (lbl[c] >= 0) lbl[c] = remap[lbl[c]];
  for (const r of regs) {
    // dominant source colour (median-ish: mean of cells within the main cluster)
    let m = [0, 0, 0], n = 0; for (const c of r.cells) if (L[c]) { m[0] += L[c][0]; m[1] += L[c][1]; m[2] += L[c][2]; n++; }
    if (n) m = m.map((v) => v / n);
    const ls = r.cells.filter((c) => L[c]).map((c) => L[c][0]).sort((a, b) => a - b);
    const med = ls.length ? ls[(ls.length * 0.6) | 0] : 50;
    for (const c of r.cells) if (L[c] && L[c][0] < med - 9) shade[c] = 1;
    // colour of the lighter (unshaded) part = the "real" colour
    let mr = 0, mg = 0, mb = 0, k2 = 0; for (const c of r.cells) if (!shade[c] && rgb[c]) { mr += rgb[c][0]; mg += rgb[c][1]; mb += rgb[c][2]; k2++; }
    r.rgb = k2 ? [mr / k2, mg / k2, mb / k2] : [200, 200, 200];
    r.area = r.cells.length;
    let sx = 0, sy = 0; for (const c of r.cells) { sx += c % gw; sy += (c / gw) | 0; }
    r.cx = sx / r.area; r.cy = sy / r.area;
    if (!r.fixed && r.area < minArea * (r.island ? 0.35 : 0.6)) r.fixed = true; // too small for a finger: keep as a pre-coloured detail
  }
  // a pre-coloured detail must not look like an unpainted area: light, non-tiny details become paintable
  for (const r of regs) if (r.fixed && r.area > minArea * 0.2) { const l = lab(r.rgb[0], r.rgb[1], r.rgb[2]); if (l[0] > 80 && Math.hypot(l[1], l[2]) < 25) r.fixed = false; }
  if (regs.length && regs.every((r) => r.fixed)) regs.reduce((a, b) => (a.area > b.area ? a : b)).fixed = false;
  // clean shading mask: majority filter, drop specks
  for (let pass = 0; pass < 2; pass++) {
    const ns = shade.slice();
    for (let c = 0; c < N; c++) {
      if (lbl[c] < 0) { ns[c] = 0; continue; }
      let on = 0, tot2 = 0; nb8(c, (o) => { if (lbl[o] === lbl[c]) { tot2++; if (shade[o]) on++; } });
      if (shade[c] && on < 3) ns[c] = 0; else if (!shade[c] && on >= 6) ns[c] = 1;
    }
    shade.set(ns);
  }
  // "best spot" for each region: cell farthest from its border (for sparkles / hints / taps)
  const dist = new Uint8Array(N);
  for (let c = 0; c < N; c++) dist[c] = lbl[c] >= 0 ? 255 : 0;
  for (let it = 0; it < 2; it++) {
    for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) { const c = y * gw + x; if (!dist[c]) continue; let m = dist[c]; if (x > 0) m = Math.min(m, dist[c - 1] + 1); else m = 1; if (y > 0) m = Math.min(m, dist[c - gw] + 1); else m = 1; dist[c] = m; }
    for (let y = gh - 1; y >= 0; y--) for (let x = gw - 1; x >= 0; x--) { const c = y * gw + x; if (!dist[c]) continue; let m = dist[c]; if (x < gw - 1) m = Math.min(m, dist[c + 1] + 1); else m = 1; if (y < gh - 1) m = Math.min(m, dist[c + gw] + 1); else m = 1; dist[c] = m; }
  }
  for (const r of regs) {
    let best = r.cells[0], bd = -1;
    for (const c of r.cells) { const x = c % gw, y = (c / gw) | 0; const s = dist[c] * 4 - Math.hypot(x - r.cx, y - r.cy) * 0.15; if (s > bd) { bd = s; best = c; } }
    r.spot = [best % gw, (best / gw) | 0]; r.thick = dist[best];
  }
  return { gw, gh, lbl, shade, regions: regs, body };
}
