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
const ship = (size, voice, parts, front) => ({ hab: 'space', move: 'glide', size, voice, parts, ...(front ? { front: 1 } : {}) });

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
    part('eng', 'plain', [52, 76], 3, [{ s: box(44, 72, 19, 11, 5), c: '#a9adb8', g: [['wing', 1]] }]),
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
  // ---------- space ----------
  rocket: ship(1.05, 'buzz', [
    part('fl', 'flame', [22, 50], -3, [{ s: q(26, 40, 8, 40, -6, 50, 8, 60, 26, 60), c: '#ff9a3c' }, { s: q(26, 44, 12, 45, 4, 50, 12, 55, 26, 56), c: '#ffd43b', lv: 1, on: 1 }]),
    part('fins', 'plain', [26, 50], -1, [{ s: [q(20, 40, 4, 16, 22, 14, 50, 34), q(20, 60, 4, 84, 22, 86, 50, 66)], c: '#4fb8ff' }]),
    part('body', 'body', [56, 50], 0, [
      { s: q(18, 30, 56, 26, 84, 30, 108, 50, 84, 70, 56, 74, 18, 70), c: '#fdfbf6' }, { s: p(84, 10, 112, 10, 112, 90, 84, 90, 88, 50), c: '#ff5f5f', on: 1 },
      { s: box(14, 20, 10, 60, 0), c: '#a9adb8', lv: 1, on: 1 }, { s: c(39, 49, 9.5), c: GLASS }, { s: box(51, 20, 3.5, 60, 0), c: '#ff9a3c', lv: 2, on: 1 }, ...face(70, 47) ]),
    part('fin', 'plain', [26, 52], 2, [{ s: q(14, 62, 40, 60, 42, 68, 14, 70), c: '#4fb8ff' }]) ]),
  ufo: ship(1.05, 'hum', [
    part('ant', 'dish', [50, 20], -2, [{ s: l(2.6, 50, 20, 50, 7), c: '#a9adb8', g: [['ant', 2]] }, { s: c(50, 5, 4), c: '#ff5f5f', g: [['ant', 2]] }]),
    part('dome', 'plain', [50, 50], -1, [{ s: q(24, 56, 24, 16, 50, 10, 76, 16, 76, 56), c: GLASS }, ...face(50, 32, 7, 3.8)]),
    part('body', 'body', [50, 58], 0, [
      { s: e(50, 72, 22, 9), c: '#a9adb8', lv: 1 }, { s: e(50, 58, 49, 16), c: '#a77cff' }, { s: e(50, 53, 30, 7), c: '#ff8fc8', lv: 2, on: 1 },
      { s: [c(13, 60, 4), c(31, 66, 4.4), c(50, 68, 4.6), c(69, 66, 4.4), c(87, 60, 4)], c: '#ffd43b', on: 1 } ]) ], 1),
  shuttle: ship(1.15, 'buzz', [
    part('fl', 'flame', [14, 54], -3, [{ s: [q(16, 46, 0, 46, -8, 51, 0, 56, 16, 56), q(16, 57, 2, 57, -4, 62, 2, 67, 16, 67)], c: '#ff9a3c' }]),
    part('tail', 'plain', [18, 42], -1, [{ s: p(12, 44, 4, 14, 18, 14, 40, 44), c: '#ff5f5f' }]),
    part('body', 'body', [50, 54], 0, [
      { s: q(10, 38, 50, 36, 80, 36, 108, 58, 88, 72, 50, 72, 10, 72), c: '#fdfbf6' }, { s: p(0, 65, 104, 63, 110, 90, 0, 90), c: '#a9adb8', lv: 1, on: 1 }, { s: q(80, 37, 92, 40, 97, 48, 84, 47), c: GLASS, on: 1 },
      { s: l(2, 18, 46, 54, 45), ink: 1, on: 1, lv: 3 }, { s: box(22, 50, 20, 5, 2), c: '#4fb8ff', lv: 2, on: 1 }, ...face(74, 53, 5.6, 3.2) ]),
    part('wing', 'plain', [40, 66], 2, [{ s: p(56, 62, 10, 92, 8, 82, 24, 62), c: '#4fb8ff' }, { s: p(20, 78, 32, 78, 8, 94, 8, 84), c: '#ff5f5f', lv: 2, on: 1 }]) ]),
  station: ship(1.25, 'click', [
    part('beam', 'plain', [50, 54], -2, [{ s: box(4, 51, 92, 6, 2), c: '#a9adb8' }]),
    ...[[0, 'pl'], [71, 'pr']].map(([x, id]) => part(id, 'plain', [x + 14, 54], -1, [{ s: box(x, 30, 29, 48, 3), c: '#4fb8ff', g: [['panels', 3]] }, { s: [l(1.6, x + 14.5, 30, x + 14.5, 78), l(1.6, x, 46, x + 29, 46), l(1.6, x, 62, x + 29, 62)], ink: 1, on: 1 }])),
    part('dish', 'dish', [50, 30], -1, [{ s: l(3, 50, 32, 50, 16), c: '#a9adb8', g: [['dish', 2]] }, { s: q(34, 6, 50, 20, 66, 6, 50, 14), c: '#ffd43b', g: [['dish', 2]] }]),
    part('body', 'body', [50, 54], 0, [{ s: [box(33, 28, 34, 54, 12), box(40, 78, 20, 12, 4)], c: '#fdfbf6' }, { s: box(30, 68, 40, 7, 0), c: '#ff9a3c', lv: 1, on: 1 }, { s: c(50, 37, 4), c: GLASS, lv: 2, on: 1 }, ...face(50, 50, 7, 3.6)]) ], 1),
  astro: ship(0.9, 'squeak', [
    part('pack', 'plain', [50, 62], -2, [{ s: box(24, 48, 52, 32, 9), c: '#a9adb8' }]),
    part('al', 'arm', [35, 58], -1, [{ s: l(12, 36, 58, 24, 62, 14, 50), c: '#fdfbf6', g: [['body', 2]] }, { s: c(13, 48, 7), c: '#ff9a3c', lv: 1 }]), part('ar', 'arm', [65, 58], -1, [{ s: l(12, 64, 58, 78, 64, 86, 74), c: '#fdfbf6', g: [['body', 2]] }, { s: c(87, 76, 7), c: '#ff9a3c', lv: 1 }], { ph: 1 }),
    part('l1', 'tent', [42, 80], -1, [{ s: l(13, 42, 78, 39, 92), c: '#fdfbf6', g: [['body', 2]] }, { s: e(38, 96, 8.5, 5.5), c: '#ff9a3c', lv: 1 }]), part('l2', 'tent', [58, 80], -1, [{ s: l(13, 58, 78, 61, 92), c: '#fdfbf6', g: [['body', 2]] }, { s: e(62, 96, 8.5, 5.5), c: '#ff9a3c', lv: 1 }], { ph: 2 }),
    part('body', 'body', [50, 66], 0, [{ s: box(32, 46, 36, 40, 13), c: '#fdfbf6', g: [['body', 2]] }, { s: box(40, 62, 20, 13, 3), c: '#4fb8ff', lv: 1, on: 1 }, { s: [c(45, 68, 2), c(51, 68, 2)], c: '#ff5f5f', lv: 3, on: 1 }]),
    part('head', 'plain', [50, 46], 1, [{ s: c(50, 28, 24), c: '#ff5f5f' }, { s: e(50, 29, 18.5, 16.5), c: GLASS }, ...face(50, 27, 7, 3.8)]) ], 1),
  starship: ship(1.3, 'trumpet', [
    part('fl', 'flame', [10, 50], -3, [{ s: [q(14, 24, -2, 24, -10, 29, -2, 34, 14, 34), q(14, 66, -2, 66, -10, 71, -2, 76, 14, 76)], c: '#4fb8ff' }]),
    part('e1', 'plain', [24, 30], -2, [{ s: box(8, 21, 44, 16, 8), c: '#ffd43b', g: [['eng', 3]] }]),
    part('dome', 'plain', [58, 32], -1, [{ s: q(40, 38, 46, 14, 62, 12, 78, 18, 82, 40), c: GLASS }]),
    part('body', 'body', [50, 50], 0, [
      { s: q(8, 50, 22, 32, 62, 28, 96, 42, 106, 54, 90, 66, 50, 70, 20, 64), c: '#5ad16b' }, { s: p(0, 59, 110, 57, 110, 63, 0, 66), c: '#fdfbf6', lv: 1, on: 1 }, { s: [c(24, 47, 3.4), c(35, 46, 3.4), c(46, 45.5, 3.4)], c: '#ffd43b', lv: 2, on: 1 }, ...face(80, 46, 6, 3.4) ]),
    part('e2', 'plain', [30, 72], 2, [{ s: box(8, 63, 48, 17, 8), c: '#ffd43b', g: [['eng', 3]] }, { s: box(14, 60, 8, 24, 0), c: '#ff9a3c', lv: 2, on: 1 }]) ]),
};
