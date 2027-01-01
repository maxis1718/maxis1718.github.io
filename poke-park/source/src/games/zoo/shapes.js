// 畫動物 — vector animal parts -> pixel label grids -> coloured part canvases.
// An animal = parts (each animates on its own around a pivot); a part = ordered regions (closed shapes); a region is
// paintable (gets a fill / brush), fixed (eyes, nose: own colour) or ink (smile lines). Units: ~100 box, y down.
// Shapes: ['e',cx,cy,rx,ry,rot] ['c',cx,cy,r] ['r',x,y,w,h,rad] ['p',[x,y,...]] (polygon) ['q',[x,y,...]] (smooth
// closed blob through the points' midpoints) ['l',[x,y,...],width] (round stroke).
// Region flags: on (clipped to the part's earlier regions), nl (no ink line around it), lv (needs detail >= lv),
// g: [[group, untilLevel], ...] (fill-linked with other regions of that group while detail < untilLevel).
import { RAINBOW_P } from '../color/paint.js';

const R = Math.round;
export const INK_RGB = [0x4a, 0x2c, 0x2a];

function mk(w, h) { const c = document.createElement('canvas'); c.width = Math.max(1, w); c.height = Math.max(1, h); return c; }
let scratch = null;
function scr(w, h) {
  if (!scratch || scratch.width < w || scratch.height < h) scratch = mk(Math.max(w, scratch ? scratch.width : 0), Math.max(h, scratch ? scratch.height : 0));
  return scratch;
}

const shapesOf = (reg) => (Array.isArray(reg.s[0]) ? reg.s : [reg.s]);
function shapeBox(s) {
  switch (s[0]) {
    case 'e': { const r = Math.max(s[3], s[4]); return s[5] ? [s[1] - r, s[2] - r, s[1] + r, s[2] + r] : [s[1] - s[3], s[2] - s[4], s[1] + s[3], s[2] + s[4]]; }
    case 'c': return [s[1] - s[3], s[2] - s[3], s[1] + s[3], s[2] + s[3]];
    case 'r': return [s[1], s[2], s[1] + s[3], s[2] + s[4]];
    default: {
      const p = s[1], w = s[0] === 'l' ? s[2] / 2 : 0; let b = [1e9, 1e9, -1e9, -1e9];
      for (let i = 0; i < p.length; i += 2) b = [Math.min(b[0], p[i] - w), Math.min(b[1], p[i + 1] - w), Math.max(b[2], p[i] + w), Math.max(b[3], p[i + 1] + w)];
      return b;
    }
  }
}
function drawShape(g, s) {
  g.beginPath();
  switch (s[0]) {
    case 'e': g.ellipse(s[1], s[2], s[3], s[4], s[5] || 0, 0, Math.PI * 2); g.fill(); break;
    case 'c': g.arc(s[1], s[2], s[3], 0, Math.PI * 2); g.fill(); break;
    case 'r': { const [, x, y, w, h] = s, r = Math.min(s[5] || 0, w / 2, h / 2);
      g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); g.fill(); break; }
    case 'p': { const p = s[1]; g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.closePath(); g.fill(); break; }
    case 'q': { const p = s[1], n = p.length / 2, P = (i) => [p[((i + n) % n) * 2], p[((i + n) % n) * 2 + 1]];
      const m0 = P(0), m1 = P(1); g.moveTo((m0[0] + m1[0]) / 2, (m0[1] + m1[1]) / 2);
      for (let i = 1; i <= n; i++) { const a = P(i), b = P(i + 1); g.quadraticCurveTo(a[0], a[1], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); }
      g.closePath(); g.fill(); break; }
    case 'l': { const p = s[1]; g.lineWidth = s[2]; g.lineCap = 'round'; g.lineJoin = 'round'; g.moveTo(p[0], p[1]);
      if (p.length === 6) g.quadraticCurveTo(p[2], p[3], p[4], p[5]); else for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]);
      g.stroke(); break; }
  }
}
export const regOn = (reg, d) => !(reg.lv > d);
/** Active fill group of a region at detail d (or null). */
export function groupOf(reg, d) { if (!reg.g) return null; for (const [name, until] of reg.g) if (d < until) return name; return null; }

/**
 * Rasterise one part at k cells per unit. Returns { gx0, gy0, gw, gh, lbl (Int16: -1 out, -2 ink, >=0 region idx in
 * part.regs), regs: [{cells, n}] }. Grid coords are absolute (unit * k), gx0/gy0 = this part's top-left cell.
 */
export function rasterPart(part, k, d) {
  let b = [1e9, 1e9, -1e9, -1e9];
  part.regs.forEach((rg) => { if (!regOn(rg, d)) return; for (const s of shapesOf(rg)) { const q = shapeBox(s); b = [Math.min(b[0], q[0]), Math.min(b[1], q[1]), Math.max(b[2], q[2]), Math.max(b[3], q[3])]; } });
  const gx0 = Math.floor(b[0] * k) - 2, gy0 = Math.floor(b[1] * k) - 2;
  const gw = Math.ceil(b[2] * k) - gx0 + 3, gh = Math.ceil(b[3] * k) - gy0 + 3, N = gw * gh;
  const lbl = new Int16Array(N).fill(-1), union = new Uint8Array(N);
  const c = scr(gw, gh), g = c.getContext('2d', { willReadFrequently: true });
  const fill = new Uint8Array(N);
  const nl = [];
  part.regs.forEach((rg, ri) => {
    if (!regOn(rg, d)) return;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, gw + 1, gh + 1);
    g.setTransform(k, 0, 0, k, -gx0, -gy0);
    g.fillStyle = '#fff'; g.strokeStyle = '#fff';
    for (const s of shapesOf(rg)) drawShape(g, s);
    const a = g.getImageData(0, 0, gw, gh).data;
    for (let i = 0; i < N; i++) {
      fill[i] = a[i * 4 + 3] >= 110 ? 1 : 0;
      if (!fill[i] || (rg.on && !union[i])) continue;
      lbl[i] = rg.ink ? -2 : ri;
    }
    if (!rg.ink && !rg.on) for (let i = 0; i < N; i++) if (fill[i]) union[i] = 1;
    if (rg.nl) nl[ri] = 1;
  });
  // ink lines: region cell touching an earlier (lower) region, and the outside outline
  const L2 = lbl.slice();
  for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) {
    const i = y * gw + x, a = lbl[i];
    if (a === -1) {
      if ((x > 0 && lbl[i - 1] !== -1) || (x < gw - 1 && lbl[i + 1] !== -1) || (y > 0 && lbl[i - gw] !== -1) || (y < gh - 1 && lbl[i + gw] !== -1)) L2[i] = -2;
      continue;
    }
    if (a < 0 || nl[a]) continue;
    const nb = [x > 0 ? lbl[i - 1] : -1, x < gw - 1 ? lbl[i + 1] : -1, y > 0 ? lbl[i - gw] : -1, y < gh - 1 ? lbl[i + gw] : -1];
    for (const q of nb) if (q >= 0 && q < a && !nl[q]) { L2[i] = -2; break; }
  }
  const regs = part.regs.map(() => ({ cells: [], n: 0 }));
  for (let i = 0; i < N; i++) if (L2[i] >= 0) regs[L2[i]].cells.push(i);
  for (const r of regs) r.n = r.cells.length;
  return { gx0, gy0, gw, gh, lbl: L2, regs };
}

/** Pixel colour of a paint at grid cell (x, y). shade: 0 normal, 1 shadow band. Blank = paper white. */
export function colAt(paint, x, y, sh) {
  if (!paint || paint.erase) return sh ? [236, 230, 240] : [255, 255, 255];
  if (paint.rainbow) { const q = RAINBOW_P[(((x + y + 600) / 4) | 0) % RAINBOW_P.length]; return sh ? q.shade : q.base; }
  return sh ? paint.shade : paint.base;
}
/** Shadow band: the bottom 'band' cells of each region. */
export function isShade(P, i, band) {
  const a = P.lbl[i], y = (i / P.gw) | 0;
  for (let b = 1; b <= band; b++) { if (y + b >= P.gh || P.lbl[i + P.gw * b] !== a) return true; }
  return false;
}
/**
 * Paint a raster part into an ImageData-backed canvas. colour(ri, cellIdx) -> paint|null. fixedCol(ri) -> rgb|null.
 * Returns { c, g, img, px } (px = Uint32Array view).
 */
export function bakePart(P, colour, fixedOf, band, into) {
  const o = into || (() => { const c = mk(P.gw, P.gh), g = c.getContext('2d'); const img = g.createImageData(P.gw, P.gh); return { c, g, img, px: new Uint32Array(img.data.buffer) }; })();
  const px = o.px;
  for (let i = 0; i < P.lbl.length; i++) {
    const a = P.lbl[i];
    if (a === -1) { px[i] = 0; continue; }
    let rgb;
    if (a === -2) rgb = INK_RGB;
    else { const f = fixedOf(a); rgb = f || colAt(colour(a, i), P.gx0 + (i % P.gw), P.gy0 + ((i / P.gw) | 0), isShade(P, i, band)); }
    px[i] = 0xff000000 | (R(rgb[2]) << 16) | (R(rgb[1]) << 8) | R(rgb[0]);
  }
  o.g.putImageData(o.img, 0, 0);
  return o;
}
export function putCell(o, P, i, rgb) { o.px[i] = 0xff000000 | (R(rgb[2]) << 16) | (R(rgb[1]) << 8) | R(rgb[0]); }

// ---------- 2D affine helpers: [a, b, c, d, e, f] ----------
export const M = {
  id: () => [1, 0, 0, 1, 0, 0],
  mul: (m, n) => [m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1], m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3], m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5]],
  // around pivot (px, py): translate(dx,dy) * T(p) * rot * scale * T(-p)
  local(px, py, rot, sx, sy, dx, dy) {
    const c = Math.cos(rot), s = Math.sin(rot);
    const a = c * sx, b = s * sx, cc = -s * sy, d = c * sy;
    return [a, b, cc, d, px + dx - (a * px + cc * py), py + dy - (b * px + d * py)];
  },
  apply: (m, x, y) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]],
};
