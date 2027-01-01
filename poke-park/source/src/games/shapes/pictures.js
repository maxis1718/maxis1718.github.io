// 七巧板 pictures: each is a set of flat pieces (grid units, y down) whose union is the silhouette.
// anim = how it comes alive (see alive.js). deco = details drawn only once it is complete (eyes, windows, spots).
// Roles: tail (sways about pv), wing (flaps vertically about pv), flapx (flaps sideways about pv x), trunk (raises
// about pv), wheel (spins), flame (flickers).
const r = (x, y, w, h, c, ex) => ({ k: 'rect', x, y, w, h, c, ...ex });
const t = (o, x, y, w, h, c, ex) => ({ k: 'tri', o, x, y, w, h, c, ...ex });
const ci = (x, y, d, c, ex) => ({ k: 'circ', x, y, w: d, h: d, c, ...ex });
const ov = (x, y, w, h, c, ex) => ({ k: 'oval', x, y, w, h, c, ...ex });
const se = (o, x, y, w, h, c, ex) => ({ k: 'semi', o, x, y, w, h, c, ...ex });
const q = (o, x, y, d, c, ex) => ({ k: 'quar', o, x, y, w: d, h: d, c, ...ex });
const tz = (o, x, y, w, h, i, c, ex) => ({ k: 'trap', o, x, y, w, h, i, c, ...ex });

const eye = (x, y, s = 1) => ({ k: 'eye', x, y, s });
const dot = (x, y, d, c) => ({ k: 'dot', x, y, d, c });
const cheek = (x, y) => ({ k: 'dot', x, y, d: 0.7, c: 'rgba(255,120,150,0.45)' });
const win = (x, y, w, h, c = '#fff8d6') => ({ k: 'win', x, y, w, h, c });
const smile = (x, y, w) => ({ k: 'smile', x, y, w });
const line = (pts, c = '#6d5a8a') => ({ k: 'line', pts, c });

export const PICTURES = [
  { id: 'cat', anim: 'cat', pieces: [
    ci(0, 1.5, 4, '#ffc078'), t('up', 0.3, 0.2, 1.6, 1.8, '#ffa94d'), t('up', 2.1, 0.2, 1.6, 1.8, '#ff9f43'),
    q('bl', 2, 4.5, 5, '#ffb870'), r(0.8, 5.4, 1.4, 4.1, '#ffd8a8'), r(7, 5.5, 1, 4, '#ff922b', { role: 'tail', pv: [7.5, 9.5] }),
  ], deco: [eye(1.25, 3.3), eye(2.75, 3.3), dot(2, 4.1, 0.45, '#ff8fa3'), cheek(0.8, 4.2), cheek(3.2, 4.2)] },
  { id: 'dog', anim: 'dog', pieces: [
    r(1.5, 1.5, 3, 3, '#e8b98a'), t('tr', 0, 1.5, 1.5, 2.5, '#b07a4f'), r(4.5, 2.8, 1.5, 1.5, '#f3d2ae'),
    r(3, 4.5, 6, 2.5, '#d9a066'), r(3.5, 7, 1.2, 2, '#c68a52'), r(7.3, 7, 1.2, 2, '#c68a52'),
    t('bl', 9, 2.5, 1.2, 2, '#b07a4f', { role: 'tail', pv: [9.2, 4.5] }),
  ], deco: [eye(3.6, 2.5), dot(5.75, 3.1, 0.55, '#5b4636'), cheek(3.2, 3.7)] },
  { id: 'rabbit', anim: 'hop', pieces: [
    ci(0, 5, 5, '#ffe3ee'), ci(3.5, 2.5, 3.5, '#ffd0e1'), ov(3.8, -1.2, 1.2, 4, '#fbb6d0'), ov(5.4, -1.2, 1.2, 4, '#f9a8c9'),
    ci(-0.6, 7.2, 1.6, '#ffffff'), ov(1.5, 9.3, 3, 1.2, '#f7a6c4'),
  ], deco: [eye(5.9, 4), dot(6.85, 4.7, 0.4, '#ff8fa3'), cheek(5.6, 5.1)] },
  { id: 'fish', anim: 'swim', pieces: [
    ov(3, 0, 6, 4, '#8fd3f4'), t('right', 0, 0.5, 3.2, 3, '#74c0fc', { role: 'tail', pv: [3.2, 2] }), se('up', 4.5, -1.2, 2.5, 1.4, '#ffa8a8'),
    t('bl', 5, 3.6, 1.4, 1.4, '#ffc9c9'),
  ], deco: [eye(7.5, 1.5), smile(8.2, 2.5, 0.6), line([[5.6, 0.5], [5.9, 2], [5.6, 3.5]], 'rgba(255,255,255,0.7)')] },
  { id: 'bird', anim: 'fly', pieces: [
    se('down', 1, 4, 6, 3, '#ffe066'), ci(5, 1.5, 3, '#ffd43b'), t('right', 7.8, 2.5, 1.4, 1, '#ff922b'),
    t('br', -0.8, 3, 2.2, 1.6, '#fcc419'), t('bl', 2.2, 2, 2.8, 2, '#ffa94d', { role: 'wing', pv: [3.6, 4] }),
  ], deco: [eye(6.8, 2.6), cheek(6.3, 3.5)] },
  { id: 'duck', anim: 'duck', pieces: [
    se('down', 0, 4, 7, 3, '#ffe066'), t('bl', 0, 2.6, 1.6, 1.4, '#fcc419'), r(4.8, 2.8, 1.8, 1.4, '#fff3bf'),
    ci(4.3, 0.2, 2.8, '#ffec99'), se('right', 7, 1.3, 1.4, 1, '#ff922b'), se('up', 1.8, 3, 3.2, 1.6, '#ffd43b', { role: 'wing', pv: [3.4, 4.6] }),
  ], deco: [eye(6.05, 1.3), cheek(5.5, 2.2)] },
  { id: 'butterfly', anim: 'butterfly', pieces: [
    q('br', 0, 0.4, 3.2, '#d0bfff', { role: 'flapx', pv: [3.6, 0] }), q('bl', 4, 0.4, 3.2, '#c3a9f5', { role: 'flapx', pv: [3.6, 0] }),
    q('tr', 1, 3.6, 2.2, '#fcc2d7', { role: 'flapx', pv: [3.6, 0] }), q('tl', 4, 3.6, 2.2, '#faa2c1', { role: 'flapx', pv: [3.6, 0] }),
    ov(3.1, 1, 1, 5.4, '#8c7ab8'),
  ], deco: [line([[3.4, 1.2], [2.8, -0.4]]), line([[3.8, 1.2], [4.4, -0.4]]), dot(2.8, -0.4, 0.45, '#8c7ab8'), dot(4.4, -0.4, 0.45, '#8c7ab8'),
    dot(1.9, 2.3, 0.9, 'rgba(255,255,255,0.55)'), dot(5.3, 2.3, 0.9, 'rgba(255,255,255,0.55)')] },
  { id: 'elephant', anim: 'trunk', pieces: [
    se('up', 2.5, 1, 7, 4, '#99d0f5'), ci(0.5, 0.8, 3.6, '#b5defa'), r(0.5, 3.6, 1, 3.2, '#7fc1ee', { role: 'trunk', pv: [1, 3.6] }),
    r(3, 5, 1.6, 2.2, '#74b9e8'), r(7.2, 5, 1.6, 2.2, '#74b9e8'), t('tl', 9, 3, 1.2, 1.6, '#7fc1ee', { role: 'tail', pv: [9, 3] }),
  ], deco: [eye(1.9, 2.2), cheek(2.6, 3.2)] },
  { id: 'tree', anim: 'tree', pieces: [
    ci(0.5, 2, 4, '#8ce99a'), ci(3.5, 2, 4, '#69db7c'), ci(2, 0, 4, '#b2f2bb'), r(3, 5.2, 2, 4.3, '#d4a373'), tz('up', 0.5, 9.5, 7, 1, 1, '#a9e34b'),
  ], deco: [] },
  { id: 'flower', anim: 'flower', pieces: [
    ci(2.5, 0.5, 2.5, '#faa2c1'), ci(4.5, 2.5, 2.5, '#f783ac'), ci(2.5, 4.5, 2.5, '#fcc2d7'), ci(0.5, 2.5, 2.5, '#f9a8c9'),
    ci(2.5, 2.5, 2.5, '#ffd43b'), r(3.3, 6.9, 0.9, 4, '#8ce99a'), t('bl', 4.2, 8.2, 1.8, 1.6, '#69db7c'),
  ], deco: [eye(3.35, 3.55, 0.8), eye(4.15, 3.55, 0.8), smile(3.75, 4.15, 0.5)] },
  { id: 'star', anim: 'spin', pieces: [
    r(2, 2, 2, 2, '#ffe066'), t('up', 2, 0, 2, 2, '#ffd43b'), t('down', 2, 4, 2, 2, '#fcc419'), t('left', 0, 2, 2, 2, '#ffec99'), t('right', 4, 2, 2, 2, '#ffa94d'),
  ], deco: [eye(2.6, 2.8, 0.8), eye(3.4, 2.8, 0.8), smile(3, 3.4, 0.45)] },
  { id: 'heart', anim: 'beat', pieces: [
    ci(0, 0, 3, '#ff8fa3'), ci(3, 0, 3, '#ffa8b8'), t('tr', 0, 1.5, 3, 4.5, '#ff7b94'), t('tl', 3, 1.5, 3, 4.5, '#ff9eb0'),
  ], deco: [dot(1.4, 1.1, 0.8, 'rgba(255,255,255,0.6)')] },
  { id: 'house', anim: 'house', pieces: [
    t('up', 0, 1, 8, 3, '#ff8787'), r(5.6, 0.2, 1.1, 2.6, '#c3a9f5'), r(1, 4, 2.5, 4, '#ffe8a3'),
    r(3.5, 4, 1.5, 1.5, '#fff3bf'), r(3.5, 5.5, 1.5, 2.5, '#b197fc'), r(5, 4, 2, 4, '#ffd8a8'),
  ], deco: [win(1.6, 4.8, 1.3, 1.3), win(5.5, 4.8, 1, 1.3), dot(4.6, 6.8, 0.3, '#fff3bf')] },
  { id: 'car', anim: 'drive', pieces: [
    r(0, 2, 9, 2.5, '#ff8787'), tz('up', 2, 0, 5, 2, 1, '#ffa8a8'), ci(1, 3.5, 2, '#6c6a86', { role: 'wheel' }), ci(6, 3.5, 2, '#6c6a86', { role: 'wheel' }),
  ], deco: [win(3.1, 0.4, 1.2, 1.3, '#e7f5ff'), win(4.7, 0.4, 1.2, 1.3, '#e7f5ff'), dot(8.6, 2.6, 0.6, '#fff3bf')] },
  { id: 'boat', anim: 'boat', pieces: [
    tz('down', 0, 5, 9, 2, 1.5, '#74c0fc'), r(4.2, -0.6, 0.6, 5.6, '#d4a373'), t('bl', 4.8, 0.6, 3.2, 4, '#fff4e6'),
    t('br', 1.6, 1.6, 2.6, 3, '#ffe3e3'), t('right', 4.8, -0.6, 1.3, 1, '#ff8787'),
  ], deco: [dot(2.4, 5.9, 0.6, '#e7f5ff'), dot(4.5, 5.9, 0.6, '#e7f5ff'), dot(6.6, 5.9, 0.6, '#e7f5ff')] },
  { id: 'rocket', anim: 'launch', pieces: [
    r(2, 2, 3, 5, '#d0ebff'), t('up', 2, 0, 3, 2, '#ff8787'), t('br', 0, 5, 2, 2.5, '#ffa94d'), t('bl', 5, 5, 2, 2.5, '#ffa94d'),
    t('down', 2.5, 7, 2, 1.6, '#ffd43b', { role: 'flame', pv: [3.5, 7] }),
  ], deco: [dot(3.5, 3.6, 1.6, '#74c0fc'), dot(3.3, 3.4, 0.5, 'rgba(255,255,255,0.8)')] },
  { id: 'train', anim: 'train', pieces: [
    r(1.5, 3, 5.5, 3, '#8ce99a'), r(4.5, 0.5, 2.5, 2.5, '#74c0fc'), tz('down', 2, 1, 1.6, 2, 0.3, '#ff8787'),
    t('br', 0, 4.5, 1.5, 1.5, '#ffd43b'), ci(1.8, 5.3, 2, '#6c6a86', { role: 'wheel' }), ci(4.6, 5.3, 2, '#6c6a86', { role: 'wheel' }),
  ], deco: [win(5.1, 1, 1.3, 1.2, '#e7f5ff'), dot(1.9, 3.8, 0.6, '#fff3bf')] },
  { id: 'sun', anim: 'spin', pieces: [
    ci(2, 2, 4, '#ffd43b'), t('up', 3, 0.1, 2, 2.1, '#ffa94d'), t('down', 3, 5.8, 2, 2.1, '#ffa94d'),
    t('left', 0.1, 3, 2.1, 2, '#ff922b'), t('right', 5.8, 3, 2.1, 2, '#ff922b'),
  ], deco: [eye(3.3, 3.7), eye(4.7, 3.7), smile(4, 4.5, 0.6), cheek(2.9, 4.5), cheek(5.1, 4.5)] },
  { id: 'icecream', anim: 'beat', pieces: [
    t('down', 0.5, 4.5, 5, 5.5, '#e0a96d'), se('up', 0.5, 2, 5, 2.5, '#ffc9de'), ci(1.5, -0.6, 3, '#d3f9d8'), ci(2.5, -1.4, 1, '#ff6b6b'),
  ], deco: [eye(2.3, 3.5, 0.8), eye(3.7, 3.5, 0.8), smile(3, 4.0, 0.45)] },
  { id: 'apple', anim: 'beat', pieces: [
    ci(0, 1.5, 5, '#ff8787'), r(2.2, 0, 0.7, 1.8, '#c68a52'), ov(2.9, 0.1, 2, 1, '#8ce99a'),
  ], deco: [dot(1.3, 2.9, 0.9, 'rgba(255,255,255,0.55)')] },
  { id: 'mushroom', anim: 'grow', pieces: [
    q('br', 0, 0, 4, '#ff8787'), q('bl', 4, 0, 4, '#ff6b6b'), r(2.5, 4, 3, 3.2, '#fff4e6'), tz('up', 1, 7.2, 6, 1, 1, '#8ce99a'),
  ], deco: [dot(2, 2.2, 1.1, '#ffffff'), dot(4.4, 1.2, 0.9, '#ffffff'), dot(6, 2.8, 1, '#ffffff'), eye(3.4, 5.3, 0.8), eye(4.6, 5.3, 0.8)] },
  { id: 'snowman', anim: 'wobble', pieces: [
    r(1.5, -1.2, 2, 1.5, '#b197fc'), r(0.75, 0.2, 3.5, 0.6, '#9775fa'), ci(1, 0.8, 3, '#ffffff'), ci(0.5, 3.5, 4, '#f1f3f5'), ci(0, 7, 5, '#e9ecef'),
    t('right', 3.3, 2, 1.4, 0.8, '#ffa94d'),
  ], deco: [eye(2, 1.9, 0.8), eye(3, 1.9, 0.8), dot(2.5, 4.6, 0.5, '#8c7ab8'), dot(2.5, 5.8, 0.5, '#8c7ab8'), dot(2.5, 8.6, 0.5, '#8c7ab8')] },
  { id: 'turtle', anim: 'turtle', pieces: [
    se('up', 1, 0, 7, 3.5, '#8ce99a'), ci(7.6, 1.7, 2, '#c0eb75'), r(1.6, 3.5, 1.5, 1.5, '#a9e34b'), r(5.5, 3.5, 1.5, 1.5, '#a9e34b'), t('left', 0, 2.5, 1.2, 1, '#a9e34b'),
  ], deco: [eye(8.9, 2.4), dot(3.2, 1.9, 1.3, 'rgba(255,255,255,0.35)'), dot(5, 1.2, 1.1, 'rgba(255,255,255,0.35)'), dot(6.3, 2.5, 1, 'rgba(255,255,255,0.35)')] },
  { id: 'whale', anim: 'whale', pieces: [
    ov(2, 1.5, 8, 4.5, '#74c0fc'), t('tr', 0.3, 0.8, 2.6, 2.6, '#4dabf7', { role: 'tail', pv: [2.9, 3.4] }), se('down', 5, 5.6, 2.6, 1.2, '#a5d8ff'),
  ], deco: [eye(8.3, 3.2), smile(8.6, 4.3, 0.8), cheek(7.6, 4.2)] },
];
export const BY = Object.fromEntries(PICTURES.map((p) => [p.id, p]));
export const COMPANIONS = ['sun', 'heart', 'star', 'apple'];
export const SKY = { sun: 1, star: 1, heart: 1 };

/** Bounding box of a picture's pieces (grid units). Cached on the picture. */
export function bboxOf(pic) {
  if (pic._bb) return pic._bb;
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const p of pic.pieces) { x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y); x1 = Math.max(x1, p.x + p.w); y1 = Math.max(y1, p.y + p.h); }
  pic._bb = { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
  return pic._bb;
}
