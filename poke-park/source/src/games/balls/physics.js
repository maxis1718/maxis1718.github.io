// 2D circle physics for the ball game. Units: buffer px, time in frames (dt = 1 at 60 fps).
// Fixed substeps (h <= 0.25 frame), speed cap keeps per-substep motion < radius -> no tunnelling.
export const G = 0.3;
export const MAXV = 20;
const AIR = 0.9995;
const ROLL = 0.988;     // rolling friction per frame on support
const E_BALL = 0.72, E_WALL = 0.62, E_SEG = 0.5;
const REST_V = 1.1;     // below this normal speed: no bounce (kills jitter piles)

// world: { balls, room:{x0,x1,top,floor}, segs:[{ax,ay,bx,by,cr,bi,nudge}], finger:{on,x,y,vx,vy,r}, impacts:[] }
export function step(w, dt) {
  if (!(dt > 0)) return;
  const n = Math.max(1, Math.ceil(dt * 4));
  const h = dt / n;
  const dyn = [], held = [], stat = [];
  for (const b of w.balls) {
    if (b.state === 'free') dyn.push(b);
    else if (b.state === 'held') held.push(b);
    else if (b.state === 'sorted' || b.state === 'reject') stat.push(b);
    b.onGround = false;
  }
  const movers = dyn.concat(held);
  const R = w.room;
  const fing = w.finger;
  const kHold = 1 - Math.pow(0.38, h);
  for (let s = 0; s < n; s++) {
    for (const b of dyn) {
      b.vy += G * h;
      const air = Math.pow(AIR, h); b.vx *= air; b.vy *= air;
      const sp = Math.hypot(b.vx, b.vy); if (sp > MAXV) { b.vx *= MAXV / sp; b.vy *= MAXV / sp; }
      b.x += b.vx * h; b.y += b.vy * h;
    }
    for (const b of held) {
      let tx = Math.min(R.x1 - b.r, Math.max(R.x0 + b.r, b.tx)), ty = Math.min(R.floor - b.r, Math.max(R.top + b.r, b.ty));
      const nx = b.x + (tx - b.x) * kHold, ny = b.y + (ty - b.y) * kHold;
      b.vx = (nx - b.x) / h; b.vy = (ny - b.y) / h;
      const sp = Math.hypot(b.vx, b.vy); if (sp > 26) { b.vx *= 26 / sp; b.vy *= 26 / sp; }
      b.x = nx; b.y = ny;
    }
    if (fing && fing.on) { fing.x += fing.vx * h; fing.y += fing.vy * h; }
    for (let it = 0; it < 3; it++) {
      const first = it === 0;
      // ball - ball
      for (let i = 0; i < movers.length; i++) {
        const a = movers[i];
        for (let j = i + 1; j < movers.length; j++) {
          const b = movers[j];
          const wa = a.state === 'held' ? 0 : 1, wb = b.state === 'held' ? 0 : 1;
          if (wa + wb === 0) continue;
          pair(a, b, wa, wb, w, first);
        }
        // vs static (sorted/reject) balls
        if (a.state === 'free') for (const s2 of stat) { if (a.ghost === s2.basket) continue; pair(s2, a, 0, 1, w, first); }
      }
      for (const b of dyn) {
        for (const sg of w.segs) { if (b.ghost === sg.bi) continue; seg(b, sg, w, first, h); }
        if (fing && fing.on) finger(b, fing);
        room(b, R, w, first);
      }
    }
    for (const b of dyn) if (b.onGround) { const k = Math.pow(ROLL, h); b.vx *= k; if (Math.abs(b.vx) < 0.01) b.vx = 0; }
  }
  // safety: never NaN, never outside
  for (const b of w.balls) {
    if (!Number.isFinite(b.x) || !Number.isFinite(b.y) || !Number.isFinite(b.vx) || !Number.isFinite(b.vy)) {
      b.x = (R.x0 + R.x1) / 2; b.y = R.top + b.r + 4; b.vx = 0; b.vy = 0;
    }
    if (b.state === 'free' || b.state === 'held') {
      if (b.x < R.x0 + b.r) b.x = R.x0 + b.r; if (b.x > R.x1 - b.r) b.x = R.x1 - b.r;
      if (b.y > R.floor - b.r) b.y = R.floor - b.r;
      if (!b.entering && b.y < R.top + b.r) b.y = R.top + b.r;
      if (b.entering && b.y < R.top - 300) b.y = R.top - 300;
    }
  }
}

function impact(w, b, vn, nx, ny) { if (w.impacts) w.impacts.push({ b, v: vn, nx, ny }); }

function pair(a, b, wa, wb, w, first) {
  const dx = b.x - a.x, dy = b.y - a.y, R = a.r + b.r;
  const d2 = dx * dx + dy * dy;
  if (d2 >= R * R) return;
  let d = Math.sqrt(d2), nx, ny;
  if (d < 1e-4) { nx = 0; ny = -1; d = 0; } else { nx = dx / d; ny = dy / d; }
  const pen = R - d, ws = wa + wb;
  a.x -= nx * pen * wa / ws; a.y -= ny * pen * wa / ws;
  b.x += nx * pen * wb / ws; b.y += ny * pen * wb / ws;
  if (ny > 0.45 && wa) a.onGround = true; // b below a -> a supported
  if (ny < -0.45 && wb) b.onGround = true;
  const rvx = b.vx - a.vx, rvy = b.vy - a.vy;
  const vn = rvx * nx + rvy * ny;
  if (vn >= 0) return;
  const e = vn < -REST_V ? E_BALL : 0;
  const j = -(1 + e) * vn / ws;
  a.vx -= j * wa * nx; a.vy -= j * wa * ny; b.vx += j * wb * nx; b.vy += j * wb * ny;
  // a touch of tangential friction
  const tx = -ny, ty = nx, vt = rvx * tx + rvy * ty, jt = -vt * 0.04 / ws;
  a.vx -= jt * wa * tx; a.vy -= jt * wa * ty; b.vx += jt * wb * tx; b.vy += jt * wb * ty;
  if (first && vn < -1.4) { if (wa) impact(w, a, -vn, nx, ny); if (wb) impact(w, b, -vn, nx, ny); }
}

function seg(b, s, w, first, h) {
  const ex = s.bx - s.ax, ey = s.by - s.ay;
  const L2 = ex * ex + ey * ey;
  let t = L2 > 0 ? ((b.x - s.ax) * ex + (b.y - s.ay) * ey) / L2 : 0;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  const qx = s.ax + ex * t, qy = s.ay + ey * t;
  let dx = b.x - qx, dy = b.y - qy;
  const R = b.r + s.cr;
  const d2 = dx * dx + dy * dy;
  if (d2 >= R * R) return;
  let d = Math.sqrt(d2);
  if (d < 1e-4) { dx = 0; dy = -1; d = 1; }
  const nx = dx / d, ny = dy / d;
  b.x = qx + nx * R; b.y = qy + ny * R;
  if (ny < -0.45) b.onGround = true;
  const vn = b.vx * nx + b.vy * ny;
  if (vn < 0) {
    const e = vn < -REST_V ? E_SEG : 0;
    b.vx -= (1 + e) * vn * nx; b.vy -= (1 + e) * vn * ny;
    if (first && vn < -1.4) impact(w, b, -vn, nx, ny);
  }
  // balanced on a rim cap: roll off (outward)
  if (t === 0 && ny < -0.92 && Math.abs(b.vx) < 0.15 && s.nudge) b.vx += s.nudge * 0.05 * h;
}

function finger(b, f) {
  const dx = b.x - f.x, dy = b.y - f.y, R = b.r + f.r;
  const d2 = dx * dx + dy * dy;
  if (d2 >= R * R) return;
  let d = Math.sqrt(d2), nx, ny;
  if (d < 1e-4) { nx = 0; ny = -1; } else { nx = dx / d; ny = dy / d; }
  b.x = f.x + nx * R; b.y = f.y + ny * R;
  const vn = (b.vx - f.vx) * nx + (b.vy - f.vy) * ny;
  if (vn < 0) { b.vx -= 1.5 * vn * nx; b.vy -= 1.5 * vn * ny; }
}

function room(b, R, w, first) {
  let vn = 0, nx = 0, ny = 0;
  if (b.x < R.x0 + b.r) { b.x = R.x0 + b.r; if (b.vx < 0) { vn = -b.vx; nx = 1; b.vx = vn > REST_V ? vn * E_WALL : 0; } }
  else if (b.x > R.x1 - b.r) { b.x = R.x1 - b.r; if (b.vx > 0) { vn = b.vx; nx = -1; b.vx = vn > REST_V ? -vn * E_WALL : 0; } }
  if (b.y > R.floor - b.r) {
    b.y = R.floor - b.r; b.onGround = true;
    if (b.vy > 0) { vn = b.vy; nx = 0; ny = -1; b.vy = vn > REST_V ? -vn * E_WALL : 0; }
  } else if (!b.entering && b.y < R.top + b.r) {
    b.y = R.top + b.r; if (b.vy < 0) { vn = -b.vy; nx = 0; ny = 1; b.vy = vn > REST_V ? vn * E_WALL : 0; }
  }
  if (first && vn > 1.4) impact(w, b, vn, nx, ny);
}
