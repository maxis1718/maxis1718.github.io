// 七巧板 art: smooth flat vector shapes (crisp at the buffer resolution), pastel lilac backdrop, soft shadows.
import { pathOf, keyOf } from './pieces.js';
import { BY, bboxOf } from './pictures.js';
import { pose } from './alive.js';

export const COL = {
  bg0: '#efe8ff', bg1: '#e4dcfb', stage: '#fbf9ff', stageEdge: '#ddd3f5', sil: '#cdc6e2', silLine: '#fbf9ff',
  shadow: 'rgba(92,70,140,0.20)', ink: '#5d4a7e', tray: 'rgba(255,255,255,0.35)',
};
const R = Math.round;

function mk(w, h) { const c = document.createElement('canvas'); c.width = Math.max(1, w | 0); c.height = Math.max(1, h | 0); return c; }

// ---------------------------------------------------------------- background (cached per size)
let bgCache = null;
export function drawBackdrop(ctx, W, H, t) {
  if (!bgCache || bgCache.w !== W || bgCache.h !== H) {
    const c = mk(W, H), g = c.getContext('2d');
    const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, COL.bg0); gr.addColorStop(1, COL.bg1);
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
    // faint floating shapes
    // only soft dots (never shapes that could be mistaken for puzzle pieces)
    const shapes = [['circ', 0.04, 0.5, 10, '#ffffff'], ['circ', 0.97, 0.3, 8, '#f7f2ff'], ['circ', 0.5, 0.99, 12, '#f3edff']];
    g.globalAlpha = 0.5;
    for (const [k, fx, fy, s, c2] of shapes) {
      g.fillStyle = c2; const x = fx * W, y = fy * H;
      g.beginPath();
      if (k === 'circ') g.arc(x, y, s, 0, 7); else if (k === 'tri') { g.moveTo(x, y - s); g.lineTo(x + s, y + s * 0.8); g.lineTo(x - s, y + s * 0.8); } else g.rect(x - s, y - s, s * 2, s * 2);
      g.fill();
    }
    g.globalAlpha = 1;
    bgCache = { w: W, h: H, c };
  }
  ctx.drawImage(bgCache.c, 0, 0);
}

export function softRect(ctx, x, y, w, h, r, fill, shadow = true) {
  if (shadow) { ctx.fillStyle = 'rgba(92,70,140,0.10)'; rr(ctx, x + 1, y + 4, w, h, r); ctx.fill(); ctx.fillStyle = 'rgba(92,70,140,0.08)'; rr(ctx, x, y + 2, w, h, r); ctx.fill(); }
  ctx.fillStyle = fill; rr(ctx, x, y, w, h, r); ctx.fill();
}
export function rr(ctx, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}

// ---------------------------------------------------------------- pieces
/** Draw one piece with its top-left at (X,Y). o: { s (scale about centre), shadow 0..1 (lift), alpha, col, seam } */
export function drawPiece(ctx, p, X, Y, u, o = {}) {
  const P = pathOf(p, u), w = p.w * u, h = p.h * u, s = o.s || 1;
  ctx.save();
  ctx.translate(X + w / 2, Y + h / 2);
  if (o.rot) ctx.rotate(o.rot);
  if (s !== 1) ctx.scale(s, s);
  ctx.translate(-w / 2, -h / 2);
  if (o.alpha != null) ctx.globalAlpha = o.alpha;
  if (o.shadow != null) {
    const lift = o.shadow, dy = 2 + lift * 6;
    ctx.save(); ctx.translate(lift * 2, dy); ctx.fillStyle = `rgba(92,70,140,${0.16 + lift * 0.08})`; ctx.fill(P);
    if (lift > 0.1) { ctx.translate(-1, -2); ctx.fillStyle = 'rgba(92,70,140,0.08)'; ctx.fill(P); }
    ctx.restore();
  }
  ctx.fillStyle = o.col || p.c; ctx.fill(P);
  // soft top light band
  ctx.save(); ctx.clip(P); ctx.fillStyle = 'rgba(255,255,255,0.16)'; ctx.fillRect(0, 0, w, Math.max(2, Math.min(h * 0.18, u * 0.5))); ctx.fillStyle = 'rgba(80,50,120,0.06)'; ctx.fillRect(0, h - Math.max(2, Math.min(h * 0.18, u * 0.5)), w, h); ctx.restore();
  if (o.seam) { ctx.strokeStyle = o.seam; ctx.lineWidth = 1; ctx.stroke(P); }
  ctx.restore();
}

/** Silhouette of a set of slots {p, X, Y} at unit u, onto a cached canvas. outline 0..1 = inner cut lines. */
export function buildSilhouette(slots, u, W, H, outline) {
  const c = mk(W, H), g = c.getContext('2d');
  g.fillStyle = COL.sil;
  for (const s of slots) { g.save(); g.translate(s.X, s.Y); g.fill(pathOf(s.p, u)); g.restore(); }
  if (outline > 0) {
    g.globalAlpha = outline; g.strokeStyle = COL.silLine; g.lineWidth = Math.max(1.5, u * 0.09); g.lineJoin = 'round';
    for (const s of slots) { g.save(); g.translate(s.X, s.Y); g.stroke(pathOf(s.p, u)); g.restore(); }
    g.globalAlpha = 1;
  }
  return c;
}

// ---------------------------------------------------------------- complete picture (alive)
/**
 * Draw picture `pic` complete (coloured, with deco) — origin (ox,oy) = bbox top-left at unit u. f = alive frame
 * (or -1 for still). Pieces may have custom colours via cols (by index). blink: eyes closed.
 */
export function drawPicture(ctx, pic, ox, oy, u, f = -1, opts = {}) {
  const bb = bboxOf(pic), P = f >= 0 ? pose(pic, f, bb) : null;
  ctx.save();
  if (P) {
    const g = P.g, px = ox + (bb.w / 2) * u, py = oy + bb.h * u;
    ctx.translate(px + (g.dx || 0) * u, py + (g.dy || 0) * u);
    if (g.rot) ctx.rotate(g.rot);
    ctx.scale(g.sx || 1, g.sy || 1);
    ctx.translate(-px, -py);
  }
  const X = (x) => ox + (x - bb.x) * u, Y = (y) => oy + (y - bb.y) * u;
  pic.pieces.forEach((p, i) => {
    const rl = P && p.role && P.role ? P.role(p, f) : null;
    if (rl && (rl.rot || rl.sx != null || rl.sy != null)) {
      const pv = p.pv || [p.x + p.w / 2, p.y + p.h / 2];
      ctx.save(); ctx.translate(X(pv[0]), Y(pv[1])); if (rl.rot) ctx.rotate(rl.rot); ctx.scale(rl.sx ?? 1, rl.sy ?? 1); ctx.translate(-X(pv[0]), -Y(pv[1]));
      drawPiece(ctx, p, X(p.x), Y(p.y), u, { seam: opts.seam });
      ctx.restore();
    } else drawPiece(ctx, p, X(p.x), Y(p.y), u, { seam: opts.seam });
    if (p.role === 'wheel') {
      const cx = X(p.x + p.w / 2), cy = Y(p.y + p.h / 2), a = P ? (rl && rl.spin) || 0 : 0, rad = p.w * u * 0.5;
      ctx.fillStyle = '#e9e4ff'; ctx.beginPath(); ctx.arc(cx, cy, rad * 0.42, 0, 7); ctx.fill();
      ctx.strokeStyle = '#6c6a86'; ctx.lineWidth = Math.max(1, u * 0.12); ctx.beginPath();
      ctx.moveTo(cx - Math.cos(a) * rad * 0.42, cy - Math.sin(a) * rad * 0.42); ctx.lineTo(cx + Math.cos(a) * rad * 0.42, cy + Math.sin(a) * rad * 0.42); ctx.stroke();
    }
  });
  if (!opts.noDeco) drawDeco(ctx, pic, X, Y, u, f, P);
  ctx.restore();
}

function drawDeco(ctx, pic, X, Y, u, f, P) {
  const blink = f >= 0 && (f % 150) > 140;
  for (const d of pic.deco || []) {
    if (d.k === 'eye') {
      const s = (d.s || 1) * u, x = X(d.x), y = Y(d.y);
      if (blink) { ctx.fillStyle = '#3d2f55'; ctx.fillRect(x - s * 0.3, y - s * 0.04, s * 0.6, Math.max(1, s * 0.1)); continue; }
      ctx.fillStyle = '#3d2f55'; ctx.beginPath(); ctx.ellipse(x, y, s * 0.24, s * 0.3, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(x + s * 0.08, y - s * 0.11, Math.max(0.8, s * 0.09), 0, 7); ctx.fill();
    } else if (d.k === 'dot') { ctx.fillStyle = d.c; ctx.beginPath(); ctx.arc(X(d.x), Y(d.y), d.d * u / 2, 0, 7); ctx.fill(); }
    else if (d.k === 'win') {
      const lit = P && P.lights ? 1 : 0;
      ctx.fillStyle = lit ? '#fff3a6' : d.c; rr(ctx, X(d.x), Y(d.y), d.w * u, d.h * u, u * 0.2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.fillRect(X(d.x) + u * 0.15, Y(d.y) + u * 0.15, Math.max(1, u * 0.25), Math.max(1, u * 0.25));
    } else if (d.k === 'smile') {
      ctx.strokeStyle = '#3d2f55'; ctx.lineWidth = Math.max(1, u * 0.12); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(X(d.x), Y(d.y) - d.w * u * 0.5, d.w * u * 0.5, Math.PI * 0.2, Math.PI * 0.8); ctx.stroke();
    } else if (d.k === 'line') {
      ctx.strokeStyle = d.c; ctx.lineWidth = Math.max(1, u * 0.14); ctx.lineCap = 'round'; ctx.beginPath();
      d.pts.forEach(([x, y], i) => (i ? ctx.lineTo(X(x), Y(y)) : ctx.moveTo(X(x), Y(y)))); ctx.stroke();
    }
  }
  // extras that appear while alive (apples on the tree, etc.)
  if (P && P.extra) P.extra(ctx, X, Y, u);
}

/** Fit picture into a box (w,h) and draw it centred (gallery / shelf thumbnails). */
export function drawPictureFit(ctx, id, x, y, w, h, f = -1, opts = {}) {
  const pic = BY[id]; if (!pic) return;
  const bb = bboxOf(pic), u = Math.min(w / bb.w, h / bb.h) * (opts.fill || 0.86);
  const ox = x + (w - bb.w * u) / 2, oy = y + (h - bb.h * u) / 2;
  if (opts.sil) {
    ctx.save(); ctx.fillStyle = opts.sil;
    for (const p of pic.pieces) { ctx.save(); ctx.translate(ox + (p.x - bb.x) * u, oy + (p.y - bb.y) * u); ctx.fill(pathOf(p, u)); ctx.restore(); }
    ctx.restore(); return;
  }
  drawPicture(ctx, pic, ox, oy, u, f, opts);
}

// ---------------------------------------------------------------- ghost finger (hint)
export function drawFinger(ctx, x, y, s, alpha) {
  ctx.save(); ctx.globalAlpha = alpha; ctx.translate(x, y);
  ctx.fillStyle = 'rgba(92,70,140,0.25)'; ctx.beginPath(); ctx.arc(0, 0, s * 0.55, 0, 7); ctx.fill();
  ctx.fillStyle = '#ffffff'; ctx.strokeStyle = COL.ink; ctx.lineWidth = Math.max(1, s * 0.06);
  // index finger pointing up-left onto (0,0), palm below-right
  rr(ctx, -s * 0.16, -s * 0.05, s * 0.32, s * 0.75, s * 0.16); ctx.fill(); ctx.stroke();
  rr(ctx, -s * 0.2, s * 0.45, s * 0.75, s * 0.6, s * 0.22); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#ffe3ee'; rr(ctx, -s * 0.1, 0.02 * s, s * 0.2, s * 0.16, s * 0.08); ctx.fill();
  ctx.restore();
}

// ---------------------------------------------------------------- hub tile icon: a house clicking together
const TILE_PIECES = [
  { k: 'tri', o: 'up', x: 0, y: 0, w: 8, h: 3.2, c: '#ff8787' },
  { k: 'rect', x: 1, y: 3.2, w: 6, h: 4, c: '#ffe8a3' },
  { k: 'rect', x: 3.3, y: 4.6, w: 1.6, h: 2.6, c: '#b197fc' },
  { k: 'circ', x: 8.6, y: -0.6, w: 2.4, h: 2.4, c: '#ffd43b' },
];
export function drawShapesTile(ctx, r, t) {
  const u = Math.max(2, Math.min(r.w / 12.5, r.h / 9.5)), gw = 11 * u, gh = 7.8 * u;
  const ox = r.x + (r.w - gw) / 2, oy = r.y + (r.h - gh) / 2 + 0.6 * u;
  const P = 240, ph = t % P;
  // silhouette
  ctx.fillStyle = COL.sil;
  for (const p of TILE_PIECES) { ctx.save(); ctx.translate(ox + p.x * u, oy + p.y * u); ctx.fill(pathOf(p, u)); ctx.restore(); }
  TILE_PIECES.forEach((p, i) => {
    const t0 = 20 + i * 40, k = Math.max(0, Math.min(1, (ph - t0) / 26)), e = 1 - (1 - k) ** 3;
    const sx = ox + p.x * u + (1 - e) * (i % 2 ? -1 : 1) * r.w * 0.3, sy = oy + p.y * u + (1 - e) * r.h * 0.5;
    if (ph > 215) return drawPiece(ctx, p, ox + p.x * u, oy + p.y * u, u, { alpha: Math.max(0, 1 - (ph - 215) / 20) });
    if (k <= 0) return;
    drawPiece(ctx, p, sx, sy, u, { shadow: k < 1 ? 0.6 : undefined, s: k < 1 ? 1.06 : 1 });
  });
}
void keyOf; void R;
