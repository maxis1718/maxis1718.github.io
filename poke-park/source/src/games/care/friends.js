// Care-game friends: hand-placed anchors on the official artwork (fractions of the trimmed art, x of width, y of height).
//   eyes: [[x,y],...] (1 or 2), er: eye radius (fraction of width), skin: eyelid colour, mouth: [x,y]
//   head: [cx, top, w] (hat sits on top), bow: [x,y] (bow / flower), neck: [x,y,w] (scarf), sleepy: eyes always shut
// START = her favourites (always there); UNLOCK = friends who join one by one (every few care actions).
export const FRIENDS = {
  25: { eyes: [[0.12, 0.36], [0.32, 0.335]], er: 0.03, skin: '#f8d64e', mouth: [0.23, 0.46], head: [0.25, 0.18, 0.38], bow: [0.41, 0.22], neck: [0.31, 0.6, 0.3] },
  1: { eyes: [[0.11, 0.45], [0.47, 0.46]], er: 0.042, skin: '#86cfae', mouth: [0.3, 0.62], head: [0.3, 0.3, 0.38], bow: [0.55, 0.3], neck: [0.42, 0.72, 0.4] },
  4: { eyes: [[0.12, 0.2], [0.4, 0.17]], er: 0.036, skin: '#f4a462', mouth: [0.25, 0.36], head: [0.27, 0.03, 0.4], bow: [0.43, 0.07], neck: [0.3, 0.46, 0.28] },
  7: { eyes: [[0.22, 0.21], [0.46, 0.16]], er: 0.036, skin: '#80c4dc', mouth: [0.37, 0.27], head: [0.38, 0.03, 0.4], bow: [0.56, 0.06], neck: [0.4, 0.38, 0.34] },
  393: { eyes: [[0.6, 0.35]], er: 0.06, skin: '#ffffff', mouth: [0.86, 0.36], head: [0.45, 0.07, 0.6], bow: [0.8, 0.2], neck: [0.45, 0.53, 0.66] },
  702: { eyes: [[0.42, 0.44], [0.63, 0.43]], er: 0.035, skin: '#f3a52e', mouth: [0.52, 0.53], head: [0.52, 0.3, 0.5], bow: [0.69, 0.3], neck: [0.52, 0.69, 0.48] },
  235: { eyes: [[0.38, 0.31]], er: 0.055, skin: '#f0e6d6', mouth: [0.3, 0.47], head: [0.43, 0.09, 0.4], bow: [0.6, 0.14], neck: [0.4, 0.53, 0.24] },
  94: { eyes: [[0.3, 0.43], [0.65, 0.5]], er: 0.05, skin: '#7868a8', mouth: [0.52, 0.62], head: [0.48, 0.25, 0.5], bow: [0.72, 0.28], neck: [0.52, 0.75, 0.5] },
  133: { eyes: [[0.16, 0.43], [0.37, 0.43]], er: 0.035, skin: '#a8743e', mouth: [0.26, 0.52], head: [0.27, 0.31, 0.36], bow: [0.44, 0.32], neck: [0.28, 0.62, 0.34] },
  39: { eyes: [[0.3, 0.43], [0.57, 0.53]], er: 0.09, skin: '#f6c3d1', mouth: [0.45, 0.67], head: [0.42, 0.09, 0.46], bow: [0.7, 0.3], neck: [0.52, 0.81, 0.5] },
  172: { eyes: [[0.19, 0.46], [0.43, 0.48]], er: 0.04, skin: '#f7eca6', mouth: [0.31, 0.56], head: [0.32, 0.34, 0.42], bow: [0.58, 0.33], neck: [0.32, 0.67, 0.3] },
  54: { eyes: [[0.21, 0.25], [0.44, 0.28]], er: 0.05, skin: '#f3d48a', mouth: [0.4, 0.4], head: [0.36, 0.12, 0.46], bow: [0.64, 0.15], neck: [0.38, 0.59, 0.44] },
  175: { eyes: [[0.36, 0.22], [0.56, 0.23]], er: 0.03, skin: '#f8eec5', mouth: [0.44, 0.31], head: [0.45, 0.05, 0.42], bow: [0.66, 0.13], neck: [0.45, 0.43, 0.52] },
  183: { eyes: [[0.64, 0.4], [0.76, 0.4]], er: 0.03, skin: '#3d9fe0', mouth: [0.7, 0.49], head: [0.68, 0.16, 0.38], bow: [0.84, 0.2], neck: [0.68, 0.59, 0.4] },
  26: { eyes: [[0.18, 0.24], [0.31, 0.235]], er: 0.02, skin: '#f3c252', mouth: [0.245, 0.285], head: [0.245, 0.185, 0.3], bow: [0.37, 0.2], neck: [0.25, 0.41, 0.28] },
  394: { eyes: [[0.39, 0.27], [0.52, 0.27]], er: 0.034, skin: '#a5d8ff', mouth: [0.435, 0.315], head: [0.45, 0.07, 0.34], bow: [0.6, 0.16], neck: [0.45, 0.38, 0.38] },
  395: { eyes: [[0.585, 0.27]], er: 0.022, skin: '#2b2f45', mouth: [0.55, 0.32], head: [0.56, 0.17, 0.28], bow: [0.69, 0.22], neck: [0.55, 0.39, 0.3] },
  5: { eyes: [[0.43, 0.235]], er: 0.028, skin: '#e8705a', mouth: [0.3, 0.33], head: [0.37, 0.13, 0.26], bow: [0.5, 0.17], neck: [0.42, 0.45, 0.24] },
  6: { eyes: [[0.47, 0.09]], er: 0.016, skin: '#f0a050', mouth: [0.43, 0.135], head: [0.44, 0.045, 0.14], bow: [0.49, 0.07], neck: [0.5, 0.3, 0.12] },
  92: { eyes: [[0.16, 0.6], [0.44, 0.62]], er: 0.055, skin: '#2b2b33', mouth: [0.36, 0.8], head: [0.36, 0.28, 0.42], bow: [0.56, 0.32], neck: [0.36, 0.86, 0.36] },
  93: { eyes: [[0.36, 0.43], [0.6, 0.47]], er: 0.032, skin: '#6a5a90', mouth: [0.6, 0.555], head: [0.55, 0.13, 0.28], bow: [0.7, 0.25], neck: [0.6, 0.64, 0.28] },
  143: { eyes: [[0.37, 0.26], [0.6, 0.26]], er: 0.04, skin: '#efe3cf', mouth: [0.5, 0.35], head: [0.48, 0.07, 0.4], bow: [0.66, 0.11], neck: [0.49, 0.44, 0.44], sleepy: 1 },
};
// Raising lines (egg -> baby -> middle -> final). egg: shell colours + hint pattern. fav / bad: discoverable foods.
export const LINES = {
  pichu: { forms: [172, 25, 26], egg: { base: '#ffe066', dark: '#f5b400', pat: 'zig', pc: '#4a2c2a' }, fav: 'apple', bad: 'lemon' },
  piplup: { forms: [393, 394, 395], egg: { base: '#8fd0ff', dark: '#4dabf7', pat: 'wave', pc: '#ffffff' }, fav: 'oran', bad: 'strawberry' },
  char: { forms: [4, 5, 6], egg: { base: '#ffd8a8', dark: '#ffa94d', pat: 'flame', pc: '#ff6b3b' }, fav: 'strawberry', bad: 'oran' },
  gastly: { forms: [92, 93, 94], egg: { base: '#c5b3ff', dark: '#9775fa', pat: 'spots', pc: '#5f3dc4' }, fav: 'lemon', bad: 'peach' },
};
export const LINE_KEYS = ['pichu', 'piplup', 'char', 'gastly'];
export const START = [25, 393, 94, 702, 235, 1, 4, 7];
export const UNLOCK = [133, 39, 172, 54, 175, 183, 143];
export const PER_UNLOCK = 6;
