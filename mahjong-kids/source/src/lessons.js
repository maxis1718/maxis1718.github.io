// Curriculum: tiny steps for a child under 3 with zero mahjong knowledge.
// Tile codes: d1-d9 = 筒 (dots), b1-b9 = 條 (bamboo), c1-c9 = 萬 (characters), wE wS wW wN = 東南西北, rC rF rP = 中 發 白.
// activity ids map to src/activities/<id>.js (see SPEC.md). `rounds` = mini-rounds before the lesson is complete.
const D = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => 'd' + (a + i));
const B = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => 'b' + (a + i));
const C = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => 'c' + (a + i));
export const LESSONS = [
  { id: 'same-d', title: '認識筒子', icon: 'd2', activity: 'same', rounds: 5, pool: D(1, 3), choices: 2, intro: 'l_same_d' },
  { id: 'pairs-d', title: '一樣的兩張', icon: 'd1', activity: 'pairs', rounds: 3, pool: D(1, 3), pairs: [2, 2, 3], intro: 'l_pairs' },
  { id: 'same-b', title: '認識條子', icon: 'b2', activity: 'same', rounds: 5, pool: B(1, 3), choices: 2, intro: 'l_same_b' },
  { id: 'pairs-db', title: '找對子', icon: 'b1', activity: 'pairs', rounds: 3, pool: [...D(1, 3), ...B(1, 3)], pairs: [2, 3, 3], intro: 'l_pairs' },
  { id: 'same-c', title: '認識萬子', icon: 'c1', activity: 'same', rounds: 5, pool: C(1, 3), choices: 2, intro: 'l_same_c' },
  { id: 'pung', title: '碰！三張一樣', icon: 'd3', activity: 'pung', rounds: 4, pool: [...D(1, 3), ...B(1, 3)], intro: 'l_pung' },
  { id: 'same-5', title: '數到五', icon: 'd5', activity: 'same', rounds: 6, pool: [...D(1, 5), ...B(1, 5)], choices: 3, intro: 'l_same_5' },
  { id: 'chow-easy', title: '吃！排排隊', icon: 'b3', activity: 'chow', rounds: 4, pool: [...D(1, 4), ...B(1, 4)], missing: 'last', intro: 'l_chow' },
  { id: 'chow', title: '排好順序', icon: 'd4', activity: 'chow', rounds: 5, pool: [...D(1, 5), ...B(1, 5)], missing: 'any', intro: 'l_chow' },
  { id: 'group', title: '分一分', icon: 'b5', activity: 'group', rounds: 4, pool: [...D(1, 5), ...B(1, 5)], intro: 'l_group' },
  { id: 'win', title: '胡了！', icon: 'rC', activity: 'win', rounds: 4, pool: [...D(1, 5), ...B(1, 5), ...C(1, 3)], intro: 'l_win' },
  { id: 'pairs-all', title: '全部的牌', icon: 'c9', activity: 'pairs', rounds: 3, pool: [...D(1, 9), ...B(1, 9), ...C(1, 9)], pairs: [3, 4, 4], intro: 'l_pairs' },
];
export const TILE_NAMES = (() => {
  const n = '一二三四五六七八九';
  const o = {};
  for (let i = 1; i <= 9; i++) { o['d' + i] = n[i - 1] + '筒'; o['b' + i] = n[i - 1] + '條'; o['c' + i] = n[i - 1] + '萬'; }
  Object.assign(o, { wE: '東風', wS: '南風', wW: '西風', wN: '北風', rC: '紅中', rF: '發財', rP: '白板' });
  return o;
})();
