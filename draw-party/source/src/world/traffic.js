// The town's roads, in world units: X runs along the streets (the camera rolls toward +X), d is distance, y is height.
//   front road (near, big)  --ramp up-->  flyover  --ramp down-->  front road
//   front road  <--cross street, straight away from the screen-->  far road
// The town is a row of blocks, PER long, a cross street at the start of each. Even blocks have the ramps; odd blocks take turns:
// river bridge, duck crossing, rainbow arches, road works, wavy flyover.
// Cars carry x relative to the camera; everything fixed to the ground repeats by blocks.
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), rr = (a, b) => a + Math.random() * (b - a), mod = (v, n) => ((v % n) + n) % n;
const ease = (v, a, b) => { const k = clamp((v - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
export const PER = 7, CROSS = 0, UP = 1.1, DN = 4.3, RAMP = 1.95, HIGH = 0.47; // ramp length along X; the flyover: just high enough for the tallest truck to drive under
export const LANES = { near: [[1.16, 1], [1.42, 1], [1.7, -1]], deck: [[2.42, 1], [2.6, -1]], far: [[2.98, -1], [3.3, 1]] };
export const MID = 3.5, ODD = ['river', 'ducks', 'arches', 'works', 'wave'], DIG = [-1.05, 0.95]; // the special of a block sits round MID; the part of the front lane closed by road works
export const kindOf = (W, n) => (mod(n, 2) === 0 ? 'ramps' : W.specials[mod((n - 1) / 2, ODD.length)]);
/** the special nearest to X, when it is of this kind: its centre, else null */
const special = (W, X, kind) => { const n = Math.floor(X / PER); return kindOf(W, n) === kind ? n * PER + MID : null; };
/** just high enough for a truck below; on tall screens a little more, so the far road is not hidden behind it */
export const highOf = (P) => Math.max(HIGH, 0.285 + (0.238 * P.gh) / P.U);
/** height of the flyover: flat, with two soft waves in some blocks */
export const deckY = (W, X) => { const m = special(W, X, 'wave'), HIGH = W.high; if (m == null) return HIGH; const u = (X - m + 2) / 2; return u <= 0 || u >= 2 ? HIGH : HIGH + 0.1 * Math.sin(Math.PI * u) ** 2; };
const dug = (W, X, pad = 0) => { const m = special(W, X + pad, 'works'); return m != null && X + pad > m + DIG[0] && X < m + DIG[1] + 0.1; };
/** the duck family walks over when nobody is in the way, then the road is free again */
export function ducks(W, n) { const k = (W.fam ||= {}), m = n * PER + MID, x = m - W.t * W.pan; if (!k[n]) { if (x > Math.min(1.1, W.vis(1.4) * 0.8) || x < -0.3) return null; k[n] = { t: W.t, s: 0, last: W.t }; } const f = k[n], dt = Math.min(4, W.t - f.last); f.last = W.t;
  if (f.s > 0 || (W.t - f.t > 60 && !W.beasts.some((b) => b.road && b.d < 1.95 && !(b.wait > 0) && Math.abs(b.x - x) < b.size * 0.5 + 0.24))) f.s += 0.003 * dt; f.over = f.s > 1.42; return f; } // s: how far the first duck has come, in distance
const waiting = (W, X) => { const n = Math.floor(X / PER); return kindOf(W, n) === 'ducks' && W.fam && W.fam[n] && !W.fam[n].over ? n * PER + MID : null; };
/** ramps: distance and height as a function of how far along (u = X minus the foot or the top) */
export const upAt = (u, H) => ({ d: 1.42 + 0.7 * ease(u, -0.85, 0) + 0.3 * ease(u, RAMP, RAMP + 0.95), y: H * ease(u, 0.05, RAMP) });
export const downAt = (u, H) => ({ d: 2.42 - 0.3 * ease(u, -0.95, 0) - 0.7 * ease(u, RAMP, RAMP + 0.85), y: H * (1 - ease(u, 0, RAMP - 0.05)) });
const count = (W, road, me) => W.beasts.filter((o) => o !== me && o.road === road && !o.leaving).length;

function put(b, road, lane) { b.road = road; b.lane = lane; b.dir = LANES[road][lane][1]; b.lock = b.dir; b.path = null; b.plan = b.want = null; b.mind = rr(120, 420); b.tx = rr(-0.75, 0.75) * b.W.vis(LANES[road][lane][0]); }
const out = (b) => b.W.vis(b.d) + b.size * 0.8;
/** the road with the most room: about half of the cars stay in front where children see them best */
function pick(b) { const W = b.W, want = { near: 0.5, deck: 0.28, far: 0.22 }; let best = 'near', s = 1e9; for (const k in want) { const q = (count(W, k, b) + 0.5) / want[k]; if (q < s) { s = q; best = k; } } return best; }
const quiet = (b, road, dir) => { let best = 0, s = 1e9; LANES[road].forEach(([, k], i) => { if (dir && k !== dir) return; const n = b.W.beasts.filter((o) => o !== b && o.road === road && o.lane === i).length + Math.random() * 0.4; if (n < s) { s = n; best = i; } }); return best; };

export function start(b, fresh, side) {
  const W = b.W; b.slope = b.away = 0; b.speed = W.pan;
  if (fresh) { put(b, 'near', side > 0 ? 2 : quiet(b, 'near', 1)); b.d = LANES.near[b.lane][0]; b.x = side * out(b); b.tx = rr(-0.3, 0.3) * W.vis(b.d); b.mind = rr(300, 600); }
  else { const k = pick(b); put(b, k, quiet(b, k)); b.d = LANES[k][b.lane][0]; let bx = 0, bs = -1; for (let i = 0; i < 12; i++) { const x = rr(-0.85, 0.85) * W.vis(b.d); let s = 1e9; for (const o of W.beasts) if (o !== b && o.road === k && o.lane === b.lane) s = Math.min(s, Math.abs(o.x - x)); if (s > bs) { bs = s; bx = x; } } b.x = b.tx = bx; }
  if (b.road === 'near' && !b.lane && dug(W, W.t * W.pan + b.x, 0.6)) { b.lane = 1; b.d = LANES.near[1][0]; }
  b.y = b.road === 'deck' ? deckY(W, W.t * W.pan + b.x) : 0; b.face = b.turn = b.dir;
}
/** off the left edge: come back on a road that runs with the camera, or once more from the right */
function again(b) { const k = pick(b); put(b, k, quiet(b, k, Math.random() < 0.7 ? 1 : 0)); b.d = LANES[k][b.lane][0]; b.x = -b.dir * out(b); if (k === 'near' && !b.lane && dug(b.W, b.W.t * b.W.pan + b.x, 0.6)) { b.lane = 1; b.d = LANES.near[1][0]; } b.y = k === 'deck' ? deckY(b.W, b.W.t * b.W.pan + b.x) : 0; b.wait = rr(20, 90); b.face = b.turn = b.dir; }
/** the emptiest stretch of this lane on the screen */
function room(b) { const v = b.W.vis(b.d); let bx = 0, bs = -1; for (let i = 0; i < 10; i++) { const x = rr(-0.8, 0.75) * v; let s = 9; for (const o of b.W.beasts) if (o !== b && o.road === b.road && o.lane === b.lane && !o.leaving) s = Math.min(s, Math.abs(o.x - x), Math.abs(o.tx - x)); if (s > bs) { bs = s; bx = x; } } return bx; }
const busy = (b, kind, X0, u) => b.W.beasts.some((o) => o !== b && o.path && o.path.kind === kind && Math.abs(o.path.X0 - X0) < 0.1 && b.W.t * b.W.pan + o.x - X0 - u < (b.size + o.size) * 0.62); // the car ahead has not cleared the ramp yet
function think(b) {
  if (b.tall == null) { const q = b.rig.box, K = 320; b.tall = ((Math.min(K, q.y + q.h) - q.y) / K) * b.size > b.W.high - 0.11; } // would hit the flyover: stays off the street under it
  const R = b.road, full = R === 'near' && count(b.W, 'near', b) > 3, k = Math.random() * (full ? 0.85 : 1); b.plan = null; // a full front road sends cars on sooner
  if (R === 'near') b.plan = b.dir > 0 ? (k < 0.5 ? 'up' : k < 0.85 ? 'cross' : null) : k < 0.6 ? 'cross' : null;
  else if (R === 'deck') b.plan = b.dir > 0 && k < 0.7 ? 'down' : null; else b.plan = k < 0.55 ? 'cross' : null;
  if (b.plan === 'cross' && b.tall) b.plan = R === 'near' && b.dir > 0 ? 'up' : null;
  if (R === 'near' && b.dir > 0) b.want = b.plan === 'up' ? 1 : quiet(b, 'near', 1); // moves over when there is a gap
  b.tx = room(b); b.mind = b.plan ? 6000 : rr(250, 700);
}
function crossing(b, Xc, X) { // turn in, straight down the street, turn out
  const far = b.road === 'near', to = far ? 'far' : 'near', lane = far ? quiet(b, 'far') : quiet(b, 'near', 1), [d1, dir] = LANES[to][lane], d0 = b.d, s = d1 > d0 ? 1 : -1, P = [], Q = (a, c, e, n) => { for (let i = P.length ? 1 : 0; i <= n; i++) { const k = i / n, m = 1 - k; P.push([m * m * a[0] + 2 * m * k * c[0] + k * k * e[0], m * m * a[1] + 2 * m * k * c[1] + k * k * e[1]]); } };
  Q([X, d0], [Xc, d0], [Xc, d0 + s * 0.4], 10); Q([Xc, d0 + s * 0.4], [Xc, (d0 + d1) / 2], [Xc, d1 - s * 0.4], 12); Q([Xc, d1 - s * 0.4], [Xc, d1], [Xc + dir * 0.5, d1], 10);
  const L = [0]; for (let i = 1; i < P.length; i++) L.push(L[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); b.vx = 0; b.path = { kind: 'cross', P, L, s: 0, to, lane, dir, Xc }; b.plan = null;
}
/** the lane a car is in or about to be in (turning cars already count in the lane they are heading for) */
const inLane = (b) => { const p = b.path; if (!p) return b.road + b.lane; if (p.kind === 'cross') return p.go ? p.to + p.lane : ''; const u = b.W.t * b.W.pan + b.x - p.X0; return u > RAMP * 0.45 ? (p.kind === 'up' ? 'deck0' : 'near1') : p.kind === 'up' ? '' : u < -0.4 ? 'deck0' : ''; };
/** keep a distance: whoever is behind brakes (down to a stop); nobody drives through a turning car */
function yieldTo(b, v, V) {
  const W = b.W, me = inLane(b), stop = -V; let lim = 1e9; // lim: most this car may move forward, in its own direction
  for (const o of W.beasts) {
    if (o === b || !o.road || o.wait > 0) continue; const gap = (o.x - b.x) * b.dir, need = (b.size + o.size) * 0.56, vo = ((o.vx ?? 0) * b.dir);
    const q = b.path, z = o.path, ramp = q && z && q.kind === z.kind && q.X0 != null && Math.abs(q.X0 - z.X0) < 0.1;
    if (ramp || (me && me === inLane(o))) { const ahead = gap > 0 || (gap === 0 && o.born > b.born) || (!!z && !q && gap > -need * 0.7); if (ahead && gap < need * 1.5) lim = Math.min(lim, gap < need ? Math.min(vo, 0) - 0.0035 * Math.min(1, ((need - gap) / need) * 4) : vo + (gap - need) * 0.03); }
    else if (!b.path && o.path && o.y < 0.02 && Math.abs(o.d - b.d) < 0.2 && gap > -0.05 && gap < need * 1.25) lim = Math.min(lim, stop * b.dir);
  }
  if (b.road === 'near' && !b.path) { // things in the road: ducks, holes
    const X = W.t * V + b.x, m = waiting(W, X + b.dir * 0.6) ?? waiting(W, X), nose = b.size * 0.5, at = (g) => { if (g > -0.06 && g < 0.5) lim = Math.min(lim, g < 0.03 ? stop * b.dir : (b.dir > 0 ? stop : V) + g * 0.02); };
    if (m != null) at((m - b.dir * 0.22 - X) * b.dir - nose); if (b.d < 1.33) { const q = special(W, X + 1, 'works'); if (q != null) at(q + DIG[0] - 0.07 - X - nose); }
  }
  const floor = b.dir > 0 ? -0.97 * V : V; // never rolls backwards on the road
  const f = v * b.dir; return b.dir * Math.max(b.dir > 0 ? floor : Math.min(f, floor), Math.min(f, lim));
}
/** is there a gap beside us to move over into? */
const gapIn = (b, lane, road = b.road, x = b.x) => !b.W.beasts.some((o) => o !== b && o.road && !(o.wait > 0) && inLane(o) === road + lane && Math.abs(o.x - x) < (b.size + o.size) * 0.62);
export function drive(b, dt) {
  const W = b.W, V = W.pan, cam = W.t * V, H = W.high; b.v += ((b.wait > 0 ? 0 : 1) - b.v) * 0.05 * dt; let away = 0, slope = 0;
  if (b.wait > 0) { b.wait -= dt; if (b.wait <= 0 && !gapIn(b, b.lane)) b.wait = 15; if (b.road === 'deck') b.y = deckY(W, cam + b.x); return; } // comes in when the edge is clear
  const X = cam + b.x, p = b.path;
  if (p && p.kind === 'cross') {
    const d1 = LANES[p.to][p.lane][0]; if (!p.go && Math.abs(b.d - d1) < 0.6 && gapIn(b, p.lane, p.to, p.Xc - cam + p.dir * 0.3)) p.go = 1; const hold = !p.go && Math.abs(b.d - d1) < 0.58; // gives way before turning out of the street
    if (!hold) p.s += 0.0078 * W.fit * dt * (b.happy > 0 ? 1.5 : 1); const e = p.L[p.L.length - 1]; let i = 1; while (i < p.L.length - 1 && p.L[i] < p.s) i++; const k = clamp((p.s - p.L[i - 1]) / (p.L[i] - p.L[i - 1] || 1), 0, 1), A = p.P[i - 1], B = p.P[i], x = A[0] + (B[0] - A[0]) * k, d = A[1] + (B[1] - A[1]) * k;
    away = Math.abs(B[1] - A[1]) / (Math.hypot(B[0] - A[0], B[1] - A[1]) || 1); b.vx = (x - cam - b.x) / dt; b.x = x - cam; b.d = d; b.y = 0; b.speed = hold ? 0 : 0.0078; if (p.s > e * 0.5) b.face = p.dir;
    if (p.s >= e) { const L = b.leaving; put(b, p.to, p.lane); b.leaving = L; }
  } else {
    // with the camera: hang about near a chosen place on the screen; against it: roll past
    let v = b.dir > 0 ? clamp((b.tx - b.x) * 0.011, -0.85 * V, 0.0058 * W.fit) : -0.0044 * W.fit - V; if (b.leaving && b.dir > 0) v = 0.0062 * W.fit; if (p) v = b.leaving ? 0.006 * W.fit : 0.0019 * W.fit; if (b.happy > 0 && !p) v += b.dir * 0.003;
    v = yieldTo(b, v, V);
    b.vx = v; b.x += v * dt; b.speed = Math.max(0.0006, Math.abs(V + v)); const X1 = cam + b.x;
    if (p) { const u = X1 - p.X0, f = p.kind === 'up' ? upAt : downAt, e = b.size * 0.29, y0 = f(u - e, H).y, y1 = f(u + e, H).y; b.d = f(u, H).d; b.y = (y0 + y1) / 2; slope = -Math.atan2(y1 - y0, 2 * e); if (u > RAMP + 0.95) { const L = b.leaving; put(b, p.kind === 'up' ? 'deck' : 'near', p.kind === 'up' ? 0 : 1); b.leaving = L; } }
    else {
      b.d += (LANES[b.road][b.lane][0] - b.d) * 0.02 * dt; b.y = 0; if (b.road === 'deck') { const e = b.size * 0.29, y0 = deckY(W, X1 - e), y1 = deckY(W, X1 + e); b.y = (y0 + y1) / 2; slope = (b.dir > 0 ? -1 : 1) * Math.atan2(y1 - y0, 2 * e) * b.dir * (b.dir > 0 ? 1 : 1); } b.face = b.dir;
      const edge = W.vis(b.d) + b.size * (b.leaving ? 1.3 : 0.8); if (b.x * b.dir > edge) { if (b.leaving) { b.gone = true; return; } if (b.dir < 0) { again(b); return; } }
      if (b.road === 'near' && b.dir > 0) { const q = special(W, X1 + 2, 'works') ?? special(W, X1, 'works'); if (q != null && X1 > q + DIG[0] - 2.4 && X1 < q + DIG[1] + 0.3) b.want = 1; }
      if (b.road === 'near' && b.dir > 0 && b.want != null && b.want !== b.lane && gapIn(b, b.want)) b.lane = b.want;
      b.mind -= dt; if (b.mind <= 0 && !b.leaving) think(b);
      if (b.dir > 0 && Math.abs(b.tx - b.x) < 0.06 && Math.random() < 0.004 * dt) b.tx = room(b);
      const onScreen = Math.abs(b.x) < W.vis(b.d) * 0.8, pass = (at, n = PER) => { const q = mod(X1 - at, n); return q < 0.05 ? X1 - q : null; };
      if (b.plan && onScreen && !b.leaving) {
        if (b.plan === 'up' && Math.abs(b.d - 1.42) < 0.05) { const a = pass(UP - 0.85, 2 * PER); if (a != null && !busy(b, 'up', a + 0.85, -0.85)) { b.path = { kind: 'up', X0: a + 0.85 }; b.plan = null; } }
        else if (b.plan === 'down') { const a = pass(DN - 0.95, 2 * PER); if (a != null && !busy(b, 'down', a + 0.95, -0.95)) { b.path = { kind: 'down', X0: a + 0.95 }; b.plan = null; } }
        else if (b.plan === 'cross') { const a = b.dir > 0 ? pass(CROSS - 0.45) : pass(CROSS + 0.4); if (a != null) { const Xc = b.dir > 0 ? a + 0.45 : a - 0.4; if (!W.beasts.some((o) => o.path && o.path.kind === 'cross' && Math.abs(o.path.Xc - Xc) < 0.1)) crossing(b, Xc, X1); } } // one at a time in a street
      }
    }
  }
  b.roll += (b.speed * dt) / (b.size * 0.11); b.moving = 1; b.turn += (b.face - b.turn) * 0.075 * dt; if (Math.abs(b.turn) < 0.66) b.turn = 0.66 * b.face;
  b.away += (away * 1.5 - b.away) * 0.06 * dt; b.slope = slope;
}
export const ease01 = ease, wrap = mod;

/** height of the road surface under a point, or null when there is no road there (used by tools/city-test.mjs) */
export function surface(W, X, d, yHint) { const H = W.high;
  const near = (a, b) => d >= a - 1e-6 && d <= b + 1e-6, u = mod(X - UP + 1, 2 * PER) - 1, w = mod(X - DN + 1, 2 * PER) - 1, st = Math.abs(mod(X + PER / 2, PER) - PER / 2), out = [];
  if (near(1.04, 1.86) || near(2.84, 3.46)) out.push(0); if (st < 0.36 && near(1.04, 3.46)) out.push(0); if (near(2.27, 2.74)) out.push(deckY(W, X));
  if (u >= -1 && u < 0.2 && near(1.8, 2.27)) out.push(0); if (w > RAMP - 0.2 && w < RAMP + 1 && near(1.8, 2.27)) out.push(0);
  if (u > -0.1 && u < RAMP + 1 && near(1.95, 2.42)) out.push(upAt(u, H).y); if (w > -1 && w < RAMP + 0.1 && near(1.95, 2.42)) out.push(downAt(w, H).y);
  return out.length ? out.reduce((a, b) => (Math.abs(b - yHint) < Math.abs(a - yHint) ? b : a)) : null;
}
