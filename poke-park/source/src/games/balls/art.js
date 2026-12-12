// Ball game art: cached squishy ball bodies, faces (drawn live), baskets, room (floor + wall shelves).
import { PAL, roundRect } from '../../ui/kit.js';

export const BALLCOLS = {
  red: { base: '#ff5d5d', shade: '#db3d50', deep: '#a42a40', light: '#ffa293', tint: '#ffd6cf', cheek: '#ffb3a8' },
  blue: { base: '#4ba8ff', shade: '#2f76db', deep: '#24509f', light: '#a3d7ff', tint: '#d3eaff', cheek: '#ff9fbf' },
  yellow: { base: '#ffd33d', shade: '#f2a51e', deep: '#c27412', light: '#fff3a6', tint: '#fff3c4', cheek: '#ff9a7a' },
  green: { base: '#5cd46b', shade: '#2fa65b', deep: '#1f7646', light: '#b2f2a5', tint: '#d6f6d0', cheek: '#ff9fa6' },
  pink: { base: '#ff8dc7', shade: '#e3599d', deep: '#b03b78', light: '#ffcae3', tint: '#ffe1ef', cheek: '#ff5f9e' },
  purple: { base: '#b38eff', shade: '#805adb', deep: '#5a3fae', light: '#ddcdff', tint: '#ece3ff', cheek: '#ff9fd0' },
};

function cnv(w, h) { const c = document.createElement('canvas'); c.width = Math.max(1, w); c.height = Math.max(1, h); return c; }

// ---------- ball bodies (rx, ry integer radii; squash = rx != ry) ----------
const bodies = new Map();
export function ballBody(col, rx, ry) {
  const key = col + rx + ',' + ry;
  let c = bodies.get(key);
  if (c) return c;
  const P = BALLCOLS[col];
  const w = 2 * rx + 2, h = 2 * ry + 2;
  c = cnv(w, h);
  const g = c.getContext('2d');
  const inside = (i, j) => { const px = i + 0.5 - w / 2, py = j + 0.5 - h / 2; return (px / rx) ** 2 + (py / ry) ** 2 <= 1.0; };
  const put = (i, j, col) => { g.fillStyle = col; g.fillRect(i, j, 1, 1); };
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const px = i + 0.5 - w / 2, py = j + 0.5 - h / 2;
    const nx = px / rx, ny = py / ry, d = nx * nx + ny * ny;
    if (d > 1) {
      if (inside(i - 1, j) || inside(i + 1, j) || inside(i, j - 1) || inside(i, j + 1)) put(i, j, PAL.ink);
      continue;
    }
    const l = -0.6 * nx - 0.8 * ny; // light from top-left
    let col = P.base;
    if (d > 0.62 && l < -0.32) col = (d > 0.84 && l < -0.62) ? P.deep : P.shade;
    else if (d > 0.62 && l < -0.18) col = ((i + j) & 1) ? P.shade : P.base; // dither edge of the shade
    else if (l > 0.5 && d > 0.3) col = P.light;
    // bottom bounce light
    if (ny > 0.78 && nx < -0.05 && nx > -0.55 && d > 0.8) col = P.shade;
    // shine
    const sx = (nx + 0.38) / 0.24, sy = (ny + 0.5) / 0.15;
    if (sx * sx + sy * sy <= 1) col = PAL.white;
    put(i, j, col);
  }
  // tiny second glint
  g.fillStyle = PAL.white;
  g.fillRect(Math.round(w / 2 - rx * 0.05), Math.round(h / 2 - ry * 0.72), 1, 1);
  bodies.set(key, c);
  return c;
}

// Face drawn live on top of the body. (cx, cy) = body centre in buffer px (integers). look: lx, ly in -1..1.
export function drawFace(ctx, cx, cy, r, k, face, lx, ly, col) {
  const P = BALLCOLS[col];
  const f = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(cx + x, cy + y, w, h); };
  const ex = Math.round(r * 0.34) + (k > 0 ? 1 : 0);
  const ey = Math.round(r * 0.02) + (k > 1 ? 1 : 0) - (k < -1 ? 1 : 0);
  const big = r >= 12, huge = r >= 15;
  const ox = lx, oy = ly;
  const my = ey + (huge ? 6 : big ? 5 : 4) - (k < -2 ? -1 : 0);
  // cheeks
  const cw = huge ? 3 : 2;
  f(-ex - 2 - cw + ox, ey + (huge ? 4 : 3) + oy, cw, 1, P.cheek); f(ex + 2 + ox, ey + (huge ? 4 : 3) + oy, cw, 1, P.cheek);
  const I = PAL.ink, Wt = PAL.white;
  if (face === 'joy') { // ^ ^ + open mouth
    for (const s of [-1, 1]) { const x = s * ex + ox; f(x - 1, ey + 1 + oy, 1, 1, I); f(x, ey + oy, 1, 1, I); f(x + 1, ey + 1 + oy, 1, 1, I); }
    f(-2 + ox, my - 1 + oy, 4, 1, I); f(-2 + ox, my + oy, 1, 1, I); f(1 + ox, my + oy, 1, 1, I); f(-1 + ox, my + oy, 2, 1, '#e8506a'); f(-1 + ox, my + 1 + oy, 2, 1, I);
    return;
  }
  if (face === 'blink' || face === 'sleep') {
    for (const s of [-1, 1]) f(s * ex - 1 + ox, ey + 1 + oy, 2, 1, I);
  } else if (face === 'oops') {
    { const x = -ex + ox; f(x - 1, ey + oy, 1, 1, I); f(x, ey + 1 + oy, 1, 1, I); f(x - 1, ey + 2 + oy, 1, 1, I); }
    { const x = ex + ox; f(x, ey + oy, 1, 1, I); f(x - 1, ey + 1 + oy, 1, 1, I); f(x, ey + 2 + oy, 1, 1, I); }
  } else {
    for (const s of [-1, 1]) { const x = s * ex - 1 + ox; f(x, ey + oy, 2, huge ? 4 : big ? 3 : 2, I); f(x, ey + oy, 1, 1, Wt); }
  }
  if (face === 'wow' || face === 'oops') { f(-1 + ox, my - 1 + oy, 2, 2, I); return; }
  if (face === 'sleep') { f(-1 + ox, my + oy, 2, 1, I); return; }
  // smile
  f(-2 + ox, my - 1 + oy, 1, 1, I); f(2 + ox, my - 1 + oy, 1, 1, I); f(-1 + ox, my + oy, 3, 1, I);
}

// ---------- basket (back + front canvases). Geometry relative to (x0, rimY): width bw, interior height bh ----------
export function buildBasket(col, bw, bh, wt, r) {
  const P = BALLCOLS[col];
  const H = bh + 7; // rim band 3 above rimY, 4 below bottom (base)
  const back = cnv(bw, H), front = cnv(bw, H);
  let g = back.getContext('2d');
  roundRect(g, 0, 0, bw, H, 4, PAL.ink);
  roundRect(g, 1, 1, bw - 2, H - 2, 3, P.deep);
  g.fillStyle = P.shade; g.fillRect(wt, 6, bw - wt * 2, H - 10);
  g.fillStyle = P.deep; for (let y = 9; y < H - 4; y += 4) for (let x = wt + ((y >> 2) & 1) * 3; x < bw - wt; x += 6) g.fillRect(x, y, 3, 1);
  g.fillStyle = 'rgba(40,20,30,0.22)'; g.fillRect(wt, 6, bw - wt * 2, 3);
  // back rim band (balls sit in front of it)
  roundRect(g, 0, 0, bw, 7, 2, PAL.ink);
  roundRect(g, 1, 1, bw - 2, 5, 1, P.base);
  g.fillStyle = P.light; g.fillRect(2, 1, bw - 4, 1);
  g.fillStyle = P.shade; g.fillRect(2, 5, bw - 4, 1);
  g = front.getContext('2d');
  // low front lip: shows most of the balls inside (faces visible)
  const lipH = Math.max(12, Math.round(r * 0.62) + 5), fy = H - lipH;
  // side posts
  for (const x of [0, bw - wt - 1]) { g.fillStyle = PAL.ink; g.fillRect(x, 0, wt + 1, fy + 2); g.fillStyle = P.base; g.fillRect(x + 1, 1, wt - 1, fy); g.fillStyle = P.light; g.fillRect(x + 1, 1, 1, fy); g.fillStyle = P.light; g.fillRect(x, 0, wt + 1, 1); g.fillStyle = PAL.ink; g.fillRect(x, 0, wt + 1, 1); }
  roundRect(g, 0, fy, bw, lipH, 4, PAL.ink);
  roundRect(g, 1, fy + 1, bw - 2, lipH - 2, 3, P.base);
  for (let y = fy + 4, row = 0; y < H - 3; y += 4, row++) {
    g.fillStyle = P.shade; g.fillRect(2, y, bw - 4, 1);
    g.fillStyle = P.light; for (let x = 3 + (row & 1) * 4; x < bw - 4; x += 8) g.fillRect(x, y - 2, 3, 1);
  }
  g.fillStyle = P.light; g.fillRect(3, fy + 1, bw - 6, 1);
  g.fillStyle = P.deep; g.fillRect(3, H - 3, bw - 6, 1);
  // emblem: a little ball of the basket colour on a white badge
  const er = Math.max(3, Math.min(6, Math.floor((lipH - 8) / 2)));
  const ecx = Math.round(bw / 2), ecy = fy + Math.round(lipH / 2);
  const em = ballBody(col, er, er);
  roundRect(g, ecx - er - 3, ecy - er - 3, er * 2 + 6, er * 2 + 6, 3, PAL.ink);
  roundRect(g, ecx - er - 2, ecy - er - 2, er * 2 + 4, er * 2 + 4, 2, PAL.white);
  g.drawImage(em, ecx - em.width / 2, ecy - em.height / 2);
  return { back, front, H };
}

// ---------- static room layer: floor, skirting, side walls, shelves ----------
export function buildRoom(W, H, L) {
  const c = cnv(W, H);
  const g = c.getContext('2d');
  // outside the room (landscape / wide): darker wallpaper
  if (L.rx0 > 0) {
    for (const [x, w] of [[0, L.rx0], [L.rx1, W - L.rx1]]) {
      g.fillStyle = '#f6dcb8'; g.fillRect(x, 0, w, H);
      g.fillStyle = '#efcfa6'; for (let y = 0; y < H; y += 8) g.fillRect(x, y, w, 4);
    }
    g.fillStyle = PAL.ink; g.fillRect(L.rx0 - 2, 0, 2, H); g.fillRect(L.rx1, 0, 2, H);
    g.fillStyle = 'rgba(74,44,42,0.18)'; g.fillRect(L.rx0, 0, 3, H); g.fillRect(L.rx1 - 3, 0, 3, H);
  }
  // window with sky + drifting-free cloud, and a bunting garland (decor in the empty upper wall)
  const midL = L.rx0 + L.bw + 6, midR = L.rx1 - L.bw - 6;
  const wy = L.top + 26, room = L.highBottom - L.bh - Math.round(L.N * 0.62) - 10 - wy;
  const ww = Math.min(110, midR - midL - 8, Math.round(room / 0.8)), wh = Math.round(ww * 0.8);
  if (ww > 50) {
    const wx = Math.round((L.rx0 + L.rx1) / 2 - ww / 2);
    roundRect(g, wx - 3, wy - 3 + 3, ww + 6, wh + 6, 5, 'rgba(74,44,42,0.15)');
    roundRect(g, wx - 3, wy - 3, ww + 6, wh + 6, 5, PAL.ink);
    roundRect(g, wx - 2, wy - 2, ww + 4, wh + 4, 4, '#fff8ec');
    g.fillStyle = PAL.ink; g.fillRect(wx, wy, ww, wh);
    g.fillStyle = '#9ed8ff'; g.fillRect(wx + 1, wy + 1, ww - 2, wh - 2);
    g.fillStyle = '#b8e4ff'; g.fillRect(wx + 1, wy + Math.round(wh * 0.55), ww - 2, wh - 2 - Math.round(wh * 0.55));
    // sun + cloud + hill
    const sx = wx + Math.round(ww * 0.75), sy = wy + Math.round(wh * 0.28);
    for (let y = -6; y <= 6; y++) for (let x = -6; x <= 6; x++) if (x * x + y * y <= 36) { g.fillStyle = x * x + y * y <= 16 ? '#fff3a0' : '#ffd54a'; g.fillRect(sx + x, sy + y, 1, 1); }
    const cx = wx + Math.round(ww * 0.3), cy = wy + Math.round(wh * 0.4);
    g.fillStyle = '#ffffff'; g.fillRect(cx - 10, cy, 22, 5); g.fillRect(cx - 6, cy - 4, 10, 4); g.fillRect(cx + 2, cy - 2, 7, 2);
    for (let x = 1; x < ww - 1; x++) { const hy = Math.round(wh * 0.78 + Math.sin(x * 0.07) * 3); g.fillStyle = '#7fd38a'; g.fillRect(wx + x, wy + hy, 1, wh - 1 - hy); g.fillStyle = '#a6e8a6'; g.fillRect(wx + x, wy + hy, 1, 1); }
    // frame cross
    g.fillStyle = '#fff8ec'; g.fillRect(wx + Math.round(ww / 2) - 1, wy, 3, wh); g.fillRect(wx, wy + Math.round(wh / 2) - 1, ww, 3);
    g.fillStyle = PAL.ink; g.fillRect(wx + Math.round(ww / 2) - 2, wy, 1, wh); g.fillRect(wx + Math.round(ww / 2) + 2, wy, 1, wh);
    g.fillRect(wx, wy + Math.round(wh / 2) - 2, ww, 1); g.fillRect(wx, wy + Math.round(wh / 2) + 2, ww, 1);
    // sill
    roundRect(g, wx - 6, wy + wh + 2, ww + 12, 5, 2, PAL.ink); g.fillStyle = '#fff8ec'; g.fillRect(wx - 5, wy + wh + 3, ww + 10, 2);
  }
  // bunting
  { const y0 = L.top + 6, cols = ['#ff8a8a', '#ffd166', '#7fd8a0', '#79bfff', '#c6a6ff', '#ff9fcc'];
    const span = L.rx1 - L.rx0, n = Math.max(6, Math.round(span / 22));
    let px = L.rx0, py = y0;
    for (let i = 0; i <= span; i++) { const y = Math.round(y0 + Math.sin((i / span) * Math.PI) * 10); g.fillStyle = PAL.inkSoft; g.fillRect(L.rx0 + i, y, 1, 1); }
    for (let k = 0; k < n; k++) {
      const x = Math.round(L.rx0 + ((k + 0.5) / n) * span), y = Math.round(y0 + Math.sin(((x - L.rx0) / span) * Math.PI) * 10) + 1;
      const c = cols[k % cols.length];
      for (let j = 0; j < 8; j++) { const hw = Math.round((8 - j) * 0.55); g.fillStyle = PAL.ink; g.fillRect(x - hw - 1, y + j, hw * 2 + 3, 1); if (hw > 0) { g.fillStyle = c; g.fillRect(x - hw, y + j, hw * 2 + 1, 1); } }
      g.fillStyle = PAL.ink; g.fillRect(x, y + 8, 1, 1);
    }
  }
  // shelves under baskets
  for (const b of L.baskets) {
    const y = b.bottom + 4;
    const sx = b.side < 0 ? L.rx0 : b.x0 - 4, sw = b.bw + 4;
    roundRect(g, sx, y + 2, sw, 6, 2, 'rgba(74,44,42,0.2)');
    roundRect(g, sx, y, sw, 6, 2, PAL.ink);
    g.fillStyle = '#d99a5f'; g.fillRect(sx + 1, y + 1, sw - 2, 4);
    g.fillStyle = '#f2c28c'; g.fillRect(sx + 1, y + 1, sw - 2, 1);
    g.fillStyle = '#b57a46'; g.fillRect(sx + 1, y + 4, sw - 2, 1);
    // bracket (triangle against the wall)
    const bx = b.side < 0 ? L.rx0 : L.rx1, dir = -b.side, n = 12;
    for (let i = 0; i < n; i++) {
      const len = n - i;
      const x = dir > 0 ? bx : bx - len;
      g.fillStyle = PAL.ink; g.fillRect(x, y + 6 + i, len, 1);
      if (len > 2) { g.fillStyle = '#c98b52'; g.fillRect(dir > 0 ? x : x + 1, y + 6 + i, len - 1, 1); }
    }
  }
  return c;
}
