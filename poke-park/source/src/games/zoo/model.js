// 畫動物 — rigs (rasterised animal parts at a scale), drawings (her colours), baking and posed drawing.
import { ANIMALS } from './animals.js';
import { rasterPart, regOn, groupOf, bakePart, M, colAt, isShade, INK_RGB } from './shapes.js';
import { makePaint, fromHex, rainbowPaint } from '../color/paint.js';

const R = Math.round;
export const K_PAGE = 0.8; // colouring page: cells per unit (a ~100-unit animal -> ~80 cells)

// the palette (same 12 pots as 塗顏色: one per spoken colour name + rainbow)
const COMMON = [['c_red', '#ff5f5f'], ['c_orange', '#ff9a3c'], ['c_yellow', '#ffd43b'], ['c_green', '#5ad16b'],
  ['c_blue', '#4fb8ff'], ['c_purple', '#a77cff'], ['c_pink', '#ff8fc8'], ['c_brown', '#a86b43'],
  ['c_white', '#fdfbf6'], ['c_gray', '#a9adb8'], ['c_black', '#3d3a48']];
export const POTS = COMMON.map(([name, h]) => makePaint(fromHex(h), { name })).concat([rainbowPaint()]);
export const ERASE = { erase: true, hex: 'erase', name: null };
const code = (p) => (!p ? 0 : p === ERASE ? 13 : POTS.indexOf(p) + 1);
const uncode = (v) => (v <= 0 ? null : v === 13 ? ERASE : POTS[v - 1] || null);
const fixedCache = new Map();
const fixedRgb = (h) => { let v = fixedCache.get(h); if (!v) { v = fromHex(h); fixedCache.set(h, v); } return v; };
// nearest pot for a demo colour (tests and the 'real look' auto-colour)
export function nearestPot(h) {
  const c = fromHex(h); let best = 0, bd = 1e9;
  POTS.forEach((p, i) => { if (p.rainbow) return; const d = (p.base[0] - c[0]) ** 2 + (p.base[1] - c[1]) ** 2 + (p.base[2] - c[2]) ** 2; if (d < bd) { bd = d; best = i; } });
  return POTS[best];
}

// ---------- rigs ----------
const rigCache = new Map();
export function getRig(key, k, d) {
  const ck = key + ':' + k.toFixed(3) + ':' + d;
  let rig = rigCache.get(ck);
  if (rig) return rig;
  const def = ANIMALS[key];
  const parts = def.parts.map((pd, pi) => {
    const P = rasterPart(pd, k, d);
    return { pd, pi, P, px: pd.piv[0] * k, py: pd.piv[1] * k, parent: -1 };
  });
  parts.forEach((p) => { if (p.pd.parent) p.parent = def.parts.findIndex((q) => q.id === p.pd.parent); });
  // transform order: parents first
  const tOrder = []; const seen = new Set();
  const visit = (i) => { if (seen.has(i)) return; if (parts[i].parent >= 0) visit(parts[i].parent); seen.add(i); tOrder.push(i); };
  parts.forEach((_, i) => visit(i));
  const zOrder = parts.map((_, i) => i).sort((a, b) => parts[a].pd.z - parts[b].pd.z || a - b);
  // flat region list
  const regions = [];
  parts.forEach((p, pi) => p.pd.regs.forEach((rg, ri) => {
    if (!regOn(rg, d) || rg.ink) return;
    p.rid = p.rid || [];
    p.rid[ri] = regions.length;
    regions.push({ pi, ri, rg, fixed: rg.fixed ? fixedRgb(rg.fixed) : null, grp: groupOf(rg, d), n: p.P.regs[ri].n });
  }));
  // bbox (cells) of the rest pose
  let b = [1e9, 1e9, -1e9, -1e9];
  for (const p of parts) b = [Math.min(b[0], p.P.gx0), Math.min(b[1], p.P.gy0), Math.max(b[2], p.P.gx0 + p.P.gw), Math.max(b[3], p.P.gy0 + p.P.gh)];
  rig = { key, def, k, d, parts, tOrder, zOrder, regions, box: { x: b[0], y: b[1], w: b[2] - b[0], h: b[3] - b[1] } };
  rigCache.set(ck, rig);
  if (rigCache.size > 160) rigCache.delete(rigCache.keys().next().value);
  return rig;
}
export const paintable = (rig) => rig.regions.filter((r) => !r.fixed && r.n > 0);
/** The 'units' fill-group of a region: all regions (same rig) that fill together. */
export function groupMembers(rig, rid) {
  const g = rig.regions[rid].grp;
  if (!g) return [rid];
  const out = []; rig.regions.forEach((r, i) => { if (!r.fixed && r.grp === g) out.push(i); });
  return out;
}

// ---------- drawings ----------
/** New blank drawing for a rig: fills per region id, brush per part cell. */
export function newDrawing(rig) {
  return { key: rig.key, d: rig.d, fills: rig.regions.map(() => null), brush: rig.parts.map((p) => new Array(p.P.lbl.length).fill(null)) };
}
export function encodeDrawing(rig, dr) {
  const b = {};
  dr.brush.forEach((arr, pi) => {
    let s = '', last = -1, n = 0, any = false;
    for (let i = 0; i <= arr.length; i++) {
      const v = i < arr.length ? code(arr[i]) : -2;
      if (v === last) { n++; continue; }
      if (n) { s += String.fromCharCode(97 + last) + n; if (last) any = true; }
      last = v; n = 1;
    }
    if (any) b[pi] = s;
  });
  return { a: rig.key, d: rig.d, f: dr.fills.map((p) => code(p) - 1), b, id: Date.now().toString(36) + ((Math.random() * 1e4) | 0) };
}
export function decodeDrawing(rig, o) {
  const dr = newDrawing(rig);
  (o.f || []).forEach((v, i) => { if (i < dr.fills.length) dr.fills[i] = uncode(v + 1); });
  for (const k in o.b || {}) {
    const arr = dr.brush[+k]; if (!arr) continue;
    let i = 0; const re = /([a-n])(\d+)/g; let m;
    while ((m = re.exec(o.b[k])) && i < arr.length) { const p = uncode(m[1].charCodeAt(0) - 97); for (let n = +m[2]; n > 0 && i < arr.length; n--) arr[i++] = p; }
  }
  return dr;
}

/**
 * Final colours (for the living animal): hidden cells of brush-only regions take the region's main brush colour;
 * a region she never touched stays paper white.
 */
export function finalPaints(rig, dr) {
  const dom = rig.regions.map((r, rid) => {
    if (r.fixed) return null;
    const f = dr.fills[rid];
    const cnt = new Map();
    for (const i of rig.parts[r.pi].P.regs[r.ri].cells) { const q = dr.brush[r.pi][i]; if (q && q !== ERASE) cnt.set(q, (cnt.get(q) || 0) + 1); }
    let best = null, bn = 0; for (const [q, n] of cnt) if (n > bn) { bn = n; best = q; }
    return best || f || null;
  });
  return dom; // nothing painted -> stays soft paper white
}

// ---------- baking ----------
/** Bake a rig's parts with a colour function colour(pi, ri, i) -> paint|null. Returns canvases per part. */
export function bakeRig(rig, colour, band) {
  return rig.parts.map((p) => bakePart(p.P, (ri, i) => colour(p.pi, ri, i), (ri) => { const rid = p.rid ? p.rid[ri] : null; return rid != null ? rig.regions[rid].fixed : null; }, band));
}
/** Page composite of the rest pose: top part / region / local cell per page cell, and which part cells show. */
export function comp(rig) {
  if (rig.comp) return rig.comp;
  const { x: bx, y: by, w, h } = rig.box, N = w * h;
  const C = { x: bx, y: by, w, h, P: new Int8Array(N).fill(-1), R: new Int16Array(N).fill(-1), L: new Int32Array(N).fill(-1) };
  for (const pi of rig.zOrder) {
    const P = rig.parts[pi].P;
    for (let y = 0; y < P.gh; y++) for (let x = 0; x < P.gw; x++) {
      const i = y * P.gw + x, a = P.lbl[i]; if (a === -1) continue;
      const j = (P.gy0 + y - by) * w + (P.gx0 + x - bx);
      C.P[j] = pi; C.R[j] = a; C.L[j] = i;
    }
  }
  C.vis = rig.parts.map((p) => new Uint8Array(p.P.lbl.length));
  C.visN = rig.regions.map(() => 0);
  for (let j = 0; j < N; j++) if (C.R[j] >= 0) { const pi = C.P[j]; C.vis[pi][C.L[j]] = 1; const rid = rig.parts[pi].rid ? rig.parts[pi].rid[C.R[j]] : null; if (rid != null) C.visN[rid]++; }
  rig.comp = C;
  return C;
}
/** The paint of one hi-res cell. Hidden cells (under another part) of a brush-only region take its main colour. */
export function cellPaint(rig, dr, dom, pi, ri, i) {
  const rid = rig.parts[pi].rid ? rig.parts[pi].rid[ri] : null; if (rid == null) return null;
  const b = dr.brush[pi][i];
  if (b === ERASE) return null;
  if (b) return b;
  if (dr.fills[rid]) return dr.fills[rid];
  return comp(rig).vis[pi][i] ? null : dom[rid];
}
/** Colour a low-res rig from a hi-res drawing (samples the hi-res cells, so brushed stripes / spots survive). */
export function bakeFrom(lo, hi, dr, dom) {
  return bakeRig(lo, (pi, ri, i) => {
    const Pl = lo.parts[pi].P, Ph = hi.parts[pi].P, rid = hi.parts[pi].rid ? hi.parts[pi].rid[ri] : null;
    if (rid == null) return null;
    const ux = (Pl.gx0 + (i % Pl.gw) + 0.5) / lo.k, uy = (Pl.gy0 + ((i / Pl.gw) | 0) + 0.5) / lo.k;
    const hx = Math.floor(ux * hi.k) - Ph.gx0, hy = Math.floor(uy * hi.k) - Ph.gy0;
    for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [-1, 0], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) {
      const x = hx + dx, y = hy + dy; if (x < 0 || y < 0 || x >= Ph.gw || y >= Ph.gh) continue;
      const j = y * Ph.gw + x; if (Ph.lbl[j] !== ri) continue;
      return cellPaint(hi, dr, dom, pi, ri, j);
    }
    return dr.fills[rid] || dom[rid];
  }, lo.k >= 0.5 ? 2 : 1);
}
/** Closed-eye copies of the parts that have eyes: eye cells take the skin colour around them + an ink lash line. */
export function makeBlink(rig, canv) {
  rig.parts.forEach((p, pi) => {
    const P = p.P, eyes = new Set();
    p.pd.regs.forEach((rg, ri) => { if (rg.eye) eyes.add(ri); });
    if (!eyes.size) return;
    const src = canv[pi], c = document.createElement('canvas'); c.width = P.gw; c.height = P.gh;
    const g = c.getContext('2d'), img = g.createImageData(P.gw, P.gh), px = new Uint32Array(img.data.buffer);
    px.set(src.px);
    const isEye = (i) => eyes.has(P.lbl[i]);
    // eye blobs: rows per column group -> fill with the nearest non-eye colour, ink on the middle row
    const mid = new Map();
    for (let i = 0; i < P.lbl.length; i++) if (isEye(i)) { const x = i % P.gw, y = (i / P.gw) | 0; const m = mid.get(x) || [1e9, -1]; mid.set(x, [Math.min(m[0], y), Math.max(m[1], y)]); }
    for (let i = 0; i < P.lbl.length; i++) {
      if (!isEye(i)) continue;
      const x = i % P.gw, y = (i / P.gw) | 0, [y0, y1] = mid.get(x);
      if (y === Math.round((y0 + y1) / 2 + 0.3)) { px[i] = 0xff000000 | (INK_RGB[2] << 16) | (INK_RGB[1] << 8) | INK_RGB[0]; continue; }
      let col = 0;
      for (let d = 1; d < 8 && !col; d++) for (const j of [i - d, i + d, i - d * P.gw, i + d * P.gw]) { if (j < 0 || j >= P.lbl.length || isEye(j) || P.lbl[j] < 0) continue; col = src.px[j]; break; }
      px[i] = col || src.px[i];
    }
    g.putImageData(img, 0, 0);
    src.blink = c;
  });
}
/** Blank (line-art) bake, for the pick cards. */
export function bakeBlank(rig) { return bakeRig(rig, () => null, 2); }
/** Demo colours (animal's own look). */
export function demoDrawing(rig) {
  const dr = newDrawing(rig);
  rig.regions.forEach((r, i) => { if (!r.fixed && r.rg.c) dr.fills[i] = nearestPot(r.rg.c); });
  return dr;
}
/** Flatten a posed rig into one canvas (icons). */
export function flatten(rig, canv) {
  const c = document.createElement('canvas'); c.width = rig.box.w; c.height = rig.box.h;
  const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
  for (const pi of rig.zOrder) { const P = rig.parts[pi].P; g.drawImage(canv[pi].c, P.gx0 - rig.box.x, P.gy0 - rig.box.y); }
  return c;
}

// ---------- posed drawing ----------
/**
 * Draw a rig. pose[pi] = {rot, dx, dy, sx, sy} (cells, around the part pivot), base = {x, y, s, flip, rot, ax, ay}
 * where (ax, ay) is the anchor in rig cells that lands on (x, y).
 */
export function drawRig(ctx, rig, canv, pose, base) {
  const mats = new Array(rig.parts.length);
  for (const pi of rig.tOrder) {
    const p = rig.parts[pi], q = pose && pose[pi];
    const loc = q ? M.local(p.px, p.py, q.rot || 0, q.sx == null ? 1 : q.sx, q.sy == null ? 1 : q.sy, q.dx || 0, q.dy || 0) : M.id();
    mats[pi] = p.parent >= 0 ? M.mul(mats[p.parent], loc) : loc;
  }
  const s = base.s || 1, fl = base.flip ? -1 : 1, br = base.rot || 0;
  const cs = Math.cos(br), sn = Math.sin(br);
  const B = M.mul(base.m0 || M.id(), M.mul([cs * s * fl, sn * s * fl, -sn * s * (base.sy || 1), cs * s * (base.sy || 1), base.x, base.y], [1, 0, 0, 1, -base.ax, -base.ay]));
  if (base.alpha != null) ctx.globalAlpha = base.alpha;
  for (const pi of rig.zOrder) {
    const P = rig.parts[pi].P, m = M.mul(B, mats[pi]);
    if (Math.abs(m[1]) < 1e-6 && Math.abs(m[2]) < 1e-6) { m[4] = R(m[4]); m[5] = R(m[5]); }
    ctx.setTransform(m[0], m[1], m[2], m[3], m[4], m[5]);
    ctx.drawImage(base.blink && canv[pi].blink ? canv[pi].blink : canv[pi].c, P.gx0, P.gy0);
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  if (base.alpha != null) ctx.globalAlpha = 1;
}
export { colAt, isShade, INK_RGB };
