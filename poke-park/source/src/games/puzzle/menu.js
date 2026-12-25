// 拼圖 size picker: big tiles, each a tiny jigsaw-grid picture + the piece count. No words needed.
// The "推薦" tile (auto ramp) wears a big star badge and shows the size it would pick now.
import { drawTile, drawStar, roundRect, PAL, shade, tint } from '../../ui/kit.js';
import { drawText } from '../../ui/text.js';

const R = Math.round;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const backOut = (p) => { const q = p - 1, k = 1.6; return 1 + (k + 1) * q * q * q + k * q * q; };
export const GRID = { 2: [2, 1], 3: [3, 1], 4: [2, 2], 6: [3, 2], 9: [3, 3], 12: [4, 3], 16: [4, 4] };
const COLS = [PAL.yellow, PAL.mint, PAL.sky, PAL.lemon, PAL.rose, PAL.lavender, PAL.peach];
const CELL = [['#ffe066', '#fff3bf'], ['#8ce99a', '#d3f9d8'], ['#74c0fc', '#d0ebff'], ['#ffc078', '#ffe8cc'], ['#faa2c1', '#ffdeeb'], ['#b197fc', '#e5dbff'], ['#63e6be', '#c3fae8']];

// tiny jigsaw picture: cols x rows checker cells with ink seams and little knobs
export function miniGrid(ctx, cx, cy, size, n, k = 0) {
  const [c, r] = GRID[n] || [2, 2];
  const S = size & ~1, x0 = R(cx - S / 2), y0 = R(cy - S / 2);
  const pal = CELL[k % CELL.length];
  roundRect(ctx, x0 - 2, y0 - 2, S + 4, S + 4, 3, PAL.ink);
  for (let j = 0; j < r; j++) for (let i = 0; i < c; i++) {
    const xa = x0 + R((i * S) / c), xb = x0 + R(((i + 1) * S) / c), ya = y0 + R((j * S) / r), yb = y0 + R(((j + 1) * S) / r);
    ctx.fillStyle = (i + j) % 2 ? pal[1] : pal[0];
    ctx.fillRect(xa, ya, xb - xa, yb - ya);
    ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.fillRect(xa + 1, ya + 1, Math.max(1, xb - xa - 2), 1);
  }
  ctx.fillStyle = PAL.ink;
  const kn = Math.max(1, R(S / Math.max(c, r) / 7));
  for (let i = 1; i < c; i++) {
    const x = x0 + R((i * S) / c);
    ctx.fillRect(x, y0, 1, S);
    for (let j = 0; j < r; j++) { const y = y0 + R(((j + 0.5) * S) / r); if (n >= 4) { ctx.fillStyle = (i + j) % 2 ? pal[0] : pal[1]; ctx.fillRect(x - kn, y - kn, kn * 2 + 1, kn * 2 + 1); ctx.fillStyle = PAL.ink; } }
  }
  for (let j = 1; j < r; j++) ctx.fillRect(x0, y0 + R((j * S) / r), S, 1);
}

export class SizeMenu {
  constructor() { this.opts = []; this.t = 0; this.press = null; this.open = 0; }
  // keys: 'auto' first, then numbers; autoN = size the ramp would pick; cur = selected key
  setup(keys, autoN, cur) { this.keys = keys; this.autoN = autoN; this.cur = cur; this.t = 0; this.press = null; }
  layout(W, H, top) {
    const n = this.keys.length, area = { x: 8, y: top + 4, w: W - 16, h: H - top - 12 };
    const gap = clamp(R(Math.min(W, H) * 0.035), 6, 14), aspect = 0.86;
    let best = null;
    for (let cols = 1; cols <= n; cols++) {
      const rows = Math.ceil(n / cols);
      let w = Math.floor((area.w - gap * (cols - 1)) / cols), h = Math.floor((area.h - gap * (rows - 1)) / rows);
      if (w / h > aspect) w = Math.floor(h * aspect); else h = Math.floor(w / aspect);
      w = Math.min(w, 132); h = Math.floor(w / aspect);
      if (!best || w > best.w + 1) best = { cols, rows, w, h };
    }
    const { cols, rows, w, h } = best;
    const gh = rows * h + (rows - 1) * gap, y0 = area.y + Math.floor((area.h - gh) / 2);
    this.rects = this.keys.map((key, i) => {
      const r = Math.floor(i / cols), c = i % cols, inRow = r === rows - 1 ? n - r * cols : cols;
      const gw = inRow * w + (inRow - 1) * gap, x0 = area.x + Math.floor((area.w - gw) / 2);
      return { key, x: x0 + c * (w + gap), y: y0 + r * (h + gap), w, h, i };
    });
  }
  hit(x, y) {
    for (const q of this.rects || []) if (x >= q.x - 5 && x <= q.x + q.w + 5 && y >= q.y - 5 && y <= q.y + q.h + 5) return q;
    return null;
  }
  // returns {pick:key} | {outside:true} | null
  input(e) {
    if (e.t === 'down') { const q = this.hit(e.x, e.y); this.press = q ? { id: e.id, key: q.key } : null; return q ? null : { outside: true }; }
    if ((e.t === 'up' || e.t === 'cancel') && this.press && this.press.id === e.id) {
      const k = this.press.key; this.press = null;
      const q = this.hit(e.x, e.y);
      if (e.t === 'up' && q && q.key === k) return { pick: k };
    }
    return null;
  }
  update(dt) { this.t += dt; }
  draw(ctx) {
    for (const q of this.rects || []) {
      const k = clamp((this.t - q.i * 3) / 14, 0, 1); if (k <= 0) continue;
      const sc = backOut(k), sel = q.key === this.cur, pr = this.press && this.press.key === q.key ? 1 : 0;
      const bob = sel ? R(Math.sin(this.t / 14) * 2) : 0;
      const w = Math.max(4, R(q.w * sc)), h = Math.max(4, R(q.h * sc));
      const x = q.x + R((q.w - w) / 2), y = q.y + R((q.h - h) / 2) - bob;
      const auto = q.key === 'auto', n = auto ? this.autoN : q.key;
      const col = auto ? PAL.lemon : COLS[(q.i) % COLS.length];
      const inner = drawTile(ctx, x, y, w, h, { color: col, press: pr, hl: sel });
      if (k < 0.7) continue;
      const big = inner.h > 90 ? 3 : 2;
      const textH = 12 * big;
      const gs = Math.max(14, Math.min(inner.w - 8, inner.h - textH - 10));
      const gcx = inner.x + inner.w / 2, gcy = inner.y + 3 + gs / 2;
      miniGrid(ctx, gcx, gcy, gs, n, auto ? 0 : q.i);
      drawText(ctx, String(n), gcx, inner.y + inner.h - textH + 1, { scale: big, color: PAL.ink, align: 'center', outline: PAL.white });
      if (auto) {
        const p = 1 + 0.12 * Math.sin(this.t / 10);
        drawStar(ctx, x + 10, y + 10 - R(Math.sin(this.t / 12) * 2), Math.max(1, R((w > 90 ? 2 : 1) * p)), PAL.yellow);
      }
    }
  }
}

// small in-game button (mini 2x2 grid) to reopen the picker
export function drawMenuButton(ctx, x, y, s, press, n) {
  const fy = press ? 2 : 0;
  roundRect(ctx, x + 1, y + 3, s, s - 1, 6, 'rgba(74,44,42,0.16)');
  roundRect(ctx, x, y + fy, s, s - fy, 6, PAL.ink);
  roundRect(ctx, x + 2, y + fy + 2, s - 4, s - fy - 4, 4, shade(PAL.white, 0.15));
  roundRect(ctx, x + 2, y + fy + 2, s - 4, s - fy - 7, 4, PAL.white);
  ctx.fillStyle = tint(PAL.white, 0.6);
  miniGrid(ctx, x + (s >> 1), y + fy + (s >> 1) - 1, s - 12, n, 2);
}
