// The city's vehicles, in the same part DSL as poke-park's animals.js (~100-unit box, facing RIGHT, wheels on y = 100).
// detail 0 = body / windows / wheels; 1..3 add cab, stripes, doors, hubs. Wheels have no parent so the body can bounce on them.
const c = (x, y, r) => ['c', x, y, r], e = (x, y, a, b, r = 0) => ['e', x, y, a, b, r], box = (x, y, w, h, r) => ['r', x, y, w, h, r], p = (...a) => ['p', a], q = (...a) => ['q', a], l = (w, ...a) => ['l', a, w];
const DARK = '#3b2a2a', part = (id, role, piv, z, regs, o = {}) => ({ id, role, piv, z, regs, parent: id === 'body' ? null : 'body', ...o });
const eye = (x, y, r = 3.4) => [{ s: e(x, y, r * 0.86, r), fixed: DARK, nl: 1, eye: 1 }, { s: c(x - r * 0.28, y - r * 0.36, r * 0.38), fixed: '#ffffff', nl: 1, on: 1, eye: 1 }];
const face = (x, y, w = 6, r = 3.4) => [...eye(x - w, y, r), ...eye(x + w, y, r), { s: l(2, x - 3.4, y + 5, x, y + 8.6, x + 3.4, y + 5), ink: 1, on: 1 }, { s: [e(x - w - 3.4, y + 6, 2.8, 1.8), e(x + w + 3.4, y + 6, 2.8, 1.8)], fixed: '#ffb3c1', nl: 1, on: 1 }];
const wheel = (id, x, r = 11) => { const y = 100 - r, k = r * 0.36; return part(id, 'wheel', [x, y], 3, [
  { s: c(x, y, r), c: '#3d3a48', g: [['wheels', 3]] }, { s: c(x, y, r * 0.56), c: '#ffd43b', lv: 1, g: [['hubs', 3]] },
  { s: [c(x + k, y, 1.5), c(x - k, y, 1.5), c(x, y + k, 1.5), c(x, y - k, 1.5)], fixed: DARK, nl: 1, on: 1 }], { parent: null }); };
const B = [['body', 2]], GLASS = '#bfe6f5';
const veh = (move, size, voice, parts) => ({ hab: 'city', move, size, voice, parts });

export const VEHICLES = {
  car: veh('drive', 0.95, 'hum', [
    part('body', 'body', [50, 90], 0, [
      { s: [q(14, 66, 24, 36, 48, 32, 72, 36, 84, 66), box(4, 57, 92, 32, 13)], c: '#ff5f5f', g: B },
      { s: [q(22, 58, 27, 42, 40, 39, 46, 40, 46, 58), q(50, 58, 50, 40, 62, 39, 69, 44, 76, 58)], c: GLASS },
      { s: box(0, 78, 100, 8, 3), c: '#a9adb8', lv: 1, on: 1 }, { s: box(3, 62, 8, 9, 3), c: '#ff9a3c', lv: 2, on: 1 },
      { s: l(1.8, 48, 60, 48, 78), ink: 1, on: 1, lv: 3 }, { s: l(2.2, 38, 66, 43, 66), ink: 1, on: 1, lv: 2 },
      ...face(76, 65) ]),
    wheel('w1', 24, 12), wheel('w2', 75, 12) ]),
  truck: veh('drive', 1.15, 'trumpet', [
    part('cargo', 'load', [30, 84], -1, [{ s: box(1, 28, 60, 58, 5), c: '#ffd43b' }, { s: box(1, 46, 60, 13, 0), c: '#ff9a3c', lv: 1, on: 1 }, { s: [l(1.8, 21, 30, 21, 84), l(1.8, 41, 30, 41, 84)], ink: 1, on: 1, lv: 3 }]),
    part('body', 'body', [50, 90], 0, [
      { s: [box(61, 40, 36, 48, 9), box(4, 80, 90, 9, 3)], c: '#4fb8ff', g: B }, { s: box(70, 45, 22, 15, 4), c: GLASS },
      { s: box(2, 82, 60, 8, 2), c: '#a9adb8', lv: 1 }, { s: box(90, 78, 8, 7, 2), c: '#ffd43b', lv: 2, on: 1 }, ...face(80, 68, 5.6, 3.2) ]),
    wheel('w1', 17), wheel('w2', 42), wheel('w3', 79) ]),
  digger: veh('drive', 1.15, 'click', [
    part('track', 'track', [36, 90], -1, [{ s: box(5, 77, 62, 23, 11), c: '#3d3a48' }, { s: box(11, 82, 50, 13, 6), c: '#a9adb8', lv: 1 }], { parent: null }),
    wheel('w1', 19, 8.5), wheel('w2', 36, 8.5), wheel('w3', 53, 8.5),
    part('body', 'body', [36, 78], 1, [
      { s: [box(18, 22, 32, 36, 6), box(5, 50, 58, 29, 8)], c: '#ffd43b', g: B }, { s: box(24, 28, 21, 19, 4), c: GLASS },
      { s: box(5, 52, 12, 24, 4), c: '#ff9a3c', lv: 1, on: 1 }, { s: l(2, 8, 74, 60, 74), ink: 1, on: 1, lv: 3 }, ...face(42, 61) ]),
    part('boom', 'boom', [58, 58], 2, [{ s: l(9, 58, 60, 62, 22, 80, 24), c: '#ff9a3c', g: [['arm', 2]] }, { s: c(58, 58, 3), c: '#3d3a48', lv: 2, on: 1 }]),
    part('stick', 'stick', [80, 24], 1.5, [{ s: l(7.5, 80, 24, 88, 52), c: '#ff9a3c', g: [['arm', 2]] }], { parent: 'boom' }),
    part('bucket', 'bucket', [88, 52], 2.5, [{ s: [p(78, 52, 98, 52, 96, 72, 82, 74), p(79, 70, 84, 70, 80, 78), p(86, 70, 91, 70, 87, 78), p(92, 69, 96, 69, 94, 77)], c: '#a9adb8' }], { parent: 'stick' }) ]),
  plane: veh('glide', 1.15, 'buzz', [
    part('wing2', 'plain', [52, 46], -2, [{ s: q(42, 48, 44, 20, 54, 18, 66, 48), c: '#4fb8ff', g: [['wing', 3]] }]),
    part('tail', 'plain', [14, 46], -1, [{ s: q(6, 54, 2, 20, 16, 18, 32, 50), c: '#ff5f5f' }]),
    part('body', 'body', [50, 54], 0, [
      { s: q(0, 50, 14, 38, 60, 32, 94, 38, 104, 54, 94, 72, 50, 76, 14, 64), c: '#fdfbf6' },
      { s: p(0, 62, 100, 66, 100, 90, 0, 90), c: '#4fb8ff', lv: 1, on: 1, g: [['wing', 2]] },
      { s: [c(28, 50, 3.8), c(40, 48.5, 3.8), c(52, 47.5, 3.8)], c: GLASS }, ...face(80, 50) ]),
    part('wing', 'plain', [46, 62], 2, [{ s: q(36, 60, 66, 58, 44, 92, 24, 94), c: '#4fb8ff', g: [['wing', 3]] }, { s: q(26, 86, 52, 82, 44, 98, 22, 98), c: '#ff5f5f', lv: 2, on: 1 }]),
    part('eng', 'plain', [52, 76], 3, [{ s: box(44, 72, 19, 11, 5), c: '#a9adb8', lv: 1 }]),
    part('prop', 'prop', [99, 54], 3, [{ s: [e(100, 46, 2.4, 9), e(100, 62, 2.4, 9), c(99, 54, 3.4)], c: '#ff9a3c' }]) ]),
  bus: veh('drive', 1.25, 'trumpet', [
    part('body', 'body', [50, 90], 0, [
      { s: box(2, 26, 96, 63, 11), c: '#5ad16b', g: B },
      { s: [box(8, 35, 15, 17, 4), box(27, 35, 15, 17, 4), box(46, 35, 15, 17, 4), box(66, 35, 27, 17, 4)], c: GLASS },
      { s: box(0, 72, 100, 8, 0), c: '#ffd43b', lv: 1, on: 1 }, { s: box(44, 56, 15, 33, 2), c: '#fdfbf6', lv: 2, on: 1 }, { s: l(1.8, 51.5, 58, 51.5, 88), ink: 1, on: 1, lv: 2 },
      { s: box(0, 24, 100, 7, 0), c: '#fdfbf6', lv: 3, on: 1 }, ...face(80, 62) ]),
    wheel('w1', 24, 11.5), wheel('w2', 76, 11.5) ]),
  firetruck: veh('drive', 1.2, 'trumpet', [
    part('ladder', 'ladder', [14, 44], 1, [{ s: [l(3.4, 6, 44, 74, 30), l(3.4, 6, 34, 74, 20), ...[0, 1, 2, 3, 4, 5].map((i) => l(3, 11 + i * 11.5, 43 - i * 2.35, 11 + i * 11.5, 33 - i * 2.35))], c: '#fdfbf6' }]),
    part('light', 'plain', [80, 36], -1, [{ s: box(74, 28, 13, 12, 5), c: '#4fb8ff' }]),
    part('body', 'body', [50, 90], 0, [
      { s: [box(2, 46, 64, 43, 6), box(61, 36, 36, 53, 9)], c: '#ff5f5f', g: B }, { s: box(70, 41, 22, 15, 4), c: GLASS },
      { s: box(0, 74, 62, 8, 0), c: '#fdfbf6', lv: 1, on: 1 }, { s: [box(8, 52, 16, 17, 2), box(28, 52, 16, 17, 2)], c: '#a9adb8', lv: 2, on: 1 }, { s: c(53, 61, 6.5), c: '#ffd43b', lv: 2, on: 1 }, { s: c(53, 61, 2), ink: 1, on: 1, lv: 3 }, ...face(80, 65, 5.6, 3.2) ]),
    wheel('w1', 22, 11.5), wheel('w2', 78, 11.5) ]),
};
