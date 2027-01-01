// Hub tile for 畫動物: a line-art lion gets coloured by a brush sweep, then hops off across the grass.
import { getRig, bakeBlank, bakeRig, demoDrawing, flatten } from './model.js';
import { drawIcon, drawStar, PAL, shade } from '../../ui/kit.js';

const R = Math.round;
const cache = new Map();
function art(N) {
  let a = cache.get(N);
  if (a) return a;
  const k = Math.max(0.2, Math.round((N / 100) * 20) / 20), rig = getRig('lion', k, 0), dr = demoDrawing(rig);
  const col = flatten(rig, bakeRig(rig, (pi, ri, i) => { const rid = rig.parts[pi].rid ? rig.parts[pi].rid[ri] : null; return rid == null ? null : dr.fills[rid]; }, 1));
  a = { line: flatten(rig, bakeBlank(rig)), col };
  cache.set(N, a); return a;
}
export function drawZooTile(ctx, r, t, col) {
  const N = Math.max(24, Math.min(80, R(Math.min(r.w * 0.6, r.h - 10))));
  const A = art(N), w = A.col.width, h = A.col.height, floor = R(r.y + r.h - 4);
  ctx.fillStyle = shade(col, 0.12); ctx.fillRect(r.x + 1, floor - 3, r.w - 2, 3);
  for (let i = 0; i < 6; i++) { const gx = R(r.x + 4 + (i / 6) * (r.w - 8)); ctx.fillStyle = '#8fce6a'; ctx.fillRect(gx, floor - 6, 1, 3); ctx.fillRect(gx + 2, floor - 5, 1, 2); }
  const P = 280, ph = t % P;
  const paint = ph < 30 ? 0 : ph < 130 ? (ph - 30) / 100 : 1;
  let x = R(r.x + r.w / 2 - w / 2), y = floor - h - 2;
  if (ph >= 150) { const k = (ph - 150) / 130; x = R(r.x + r.w / 2 - w / 2 + k * (r.w * 0.5 + w)); y -= R(Math.abs(Math.sin(k * 14)) * 4); }
  ctx.save(); ctx.beginPath(); ctx.rect(r.x, r.y, r.w, r.h); ctx.clip();
  ctx.drawImage(A.line, x, y);
  const cw = R(w * paint); if (cw > 0) ctx.drawImage(A.col, 0, 0, cw, h, x, y, cw, h);
  if (ph >= 150) { const k = (ph - 150) / 130; ctx.globalAlpha = Math.min(1, k * 3); ctx.drawImage(A.line, R(x - (r.w * 0.5 + w)), floor - h - 2); ctx.globalAlpha = 1; }
  ctx.restore();
  if (ph >= 30 && ph < 135) drawIcon(ctx, 'brush', x + cw + 5, y + R(h * (0.3 + 0.35 * (0.5 + 0.5 * Math.sin(t / 6)))), PAL.brown, N >= 44 ? 2 : 1);
  if (ph >= 130 && ph < 160 && ((t / 6) | 0) % 2) { drawStar(ctx, x + w - 2, y + 2, 0.6); drawStar(ctx, x + 4, y + h - 6, 0.6, '#ffc9de'); }
}
