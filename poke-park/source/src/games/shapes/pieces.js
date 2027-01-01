// 七巧板 — flat geometric pieces. A piece = { k, x, y, w, h, o?, i?, c, role?, pv? } in grid units (x,y = top-left
// of its bounding box). Same `key` (kind + size + orientation) = interchangeable: any slot with that key accepts it.
// Kinds: rect | tri (o: up down left right = isoceles pointing; tl tr bl br = right angle in that corner) |
//        circ | oval | semi (o: dome up/down/left/right) | quar (o: corner holding the centre) |
//        trap (o: up = narrow top, down = narrow bottom; i = inset) | para (o: r/l lean; i = skew)
const K = Math.PI;

export const keyOf = (p) => [p.k, +p.w.toFixed(2), +p.h.toFixed(2), p.o || '', p.i ? +p.i.toFixed(2) : ''].join(':');

/** Trace piece outline into a Path2D in local pixels (0..w*u, 0..h*u). */
export function localPath(p, u) {
  const w = p.w * u, h = p.h * u, o = p.o, i = (p.i || 0) * u;
  const P = new Path2D();
  const poly = (pts) => { P.moveTo(pts[0][0], pts[0][1]); for (let n = 1; n < pts.length; n++) P.lineTo(pts[n][0], pts[n][1]); P.closePath(); };
  switch (p.k) {
    case 'rect': P.rect(0, 0, w, h); break;
    case 'circ': case 'oval': P.ellipse(w / 2, h / 2, w / 2, h / 2, 0, 0, 2 * K); break;
    case 'tri':
      poly({ up: [[w / 2, 0], [w, h], [0, h]], down: [[0, 0], [w, 0], [w / 2, h]], left: [[0, h / 2], [w, 0], [w, h]], right: [[0, 0], [w, h / 2], [0, h]],
        tl: [[0, 0], [w, 0], [0, h]], tr: [[0, 0], [w, 0], [w, h]], bl: [[0, 0], [w, h], [0, h]], br: [[w, 0], [w, h], [0, h]] }[o]);
      break;
    case 'semi':
      if (o === 'up') { P.ellipse(w / 2, h, w / 2, h, 0, K, 2 * K); }
      else if (o === 'down') { P.ellipse(w / 2, 0, w / 2, h, 0, 0, K); }
      else if (o === 'left') { P.ellipse(w, h / 2, w, h / 2, 0, K / 2, 1.5 * K); }
      else { P.ellipse(0, h / 2, w, h / 2, 0, -K / 2, K / 2); }
      P.closePath(); break;
    case 'quar': {
      const c = { br: [w, h, K, 1.5 * K], bl: [0, h, 1.5 * K, 2 * K], tr: [w, 0, K / 2, K], tl: [0, 0, 0, K / 2] }[o];
      P.moveTo(c[0], c[1]); P.ellipse(c[0], c[1], w, h, 0, c[2], c[3]); P.closePath(); break;
    }
    case 'trap':
      poly(o === 'up' ? [[i, 0], [w - i, 0], [w, h], [0, h]] : [[0, 0], [w, 0], [w - i, h], [i, h]]); break;
    case 'para':
      poly(o === 'r' ? [[i, 0], [w, 0], [w - i, h], [0, h]] : [[0, 0], [w - i, 0], [w, h], [i, h]]); break;
    default: P.rect(0, 0, w, h);
  }
  return P;
}

const pathCache = new Map();
export function pathOf(p, u) {
  const key = keyOf(p) + '|' + u.toFixed(3);
  let P = pathCache.get(key);
  if (!P) { if (pathCache.size > 600) pathCache.clear(); P = localPath(p, u); pathCache.set(key, P); }
  return P;
}

/** Piece area in grid units² (for sorting / pre-placing). */
export function area(p) {
  const a = p.w * p.h;
  switch (p.k) {
    case 'circ': case 'oval': return a * K / 4;
    case 'tri': return a / 2;
    case 'semi': return a * K / 4;
    case 'quar': return a * K / 4;
    case 'trap': case 'para': return a - (p.i || 0) * p.h;
    default: return a;
  }
}

/** A different-but-similar piece (for distractors). similar=true: nearly the same (size ±, mirrored). */
const MIRROR = { tl: 'tr', tr: 'tl', bl: 'br', br: 'bl', left: 'right', right: 'left', up: 'down', down: 'up', r: 'l', l: 'r' };
export function variant(p, similar, rnd) {
  const q = { k: p.k, w: p.w, h: p.h, o: p.o, i: p.i, x: 0, y: 0 };
  if (similar) {
    const r = rnd();
    if (p.o && MIRROR[p.o] && r < 0.5 && p.k !== 'circ') q.o = MIRROR[p.o];
    else if (r < 0.75) { const d = p.w >= 2 ? (rnd() < 0.5 ? -0.5 : 0.5) : 0.5; q.w = p.w + d; if (p.k === 'circ' || p.k === 'quar') q.h = q.w; }
    else { const d = p.h >= 2 ? (rnd() < 0.5 ? -0.5 : 0.5) : 0.5; q.h = p.h + d; if (p.k === 'circ' || p.k === 'quar') q.w = q.h; }
  } else {
    const s = Math.max(1.2, Math.min(3, Math.sqrt(p.w * p.h)));
    const opts = [
      { k: 'circ', w: s, h: s }, { k: 'rect', w: s, h: s }, { k: 'tri', w: s * 1.2, h: s, o: 'up' },
      { k: 'semi', w: s * 1.4, h: s * 0.7, o: 'up' }, { k: 'para', w: s * 1.5, h: s * 0.8, o: 'r', i: s * 0.4 },
      { k: 'trap', w: s * 1.5, h: s * 0.8, o: 'up', i: s * 0.35 }, { k: 'quar', w: s, h: s, o: 'bl' },
    ].filter((v) => v.k !== p.k);
    Object.assign(q, opts[(rnd() * opts.length) | 0]);
    q.w = Math.round(q.w * 2) / 2; q.h = Math.round(q.h * 2) / 2; if (q.i) q.i = Math.round(q.i * 2) / 2;
  }
  return q;
}
