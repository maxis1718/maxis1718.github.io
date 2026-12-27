// Wish generator — the thinking core of 好朋友. A wish is 1-3 steps, shown as pictures in a big thought cloud.
//  step kinds: food {need:{kind:n}, got:{}} | wear {item} | tool {need, ok:[tools]} | toy {toy} | find {toy}
//              cook {dish, ingr:[a,b,c]} | bath | ball
//  Ladder levels (1..6):
//   1 one thing              2 food with a count 1-3 / a clothing item   3 two foods, or the right tool for a problem
//   4 count 4-5, colour+shape toy among look-alikes, find the dropped toy  5 recipe (pot) or two steps in order
//   6 three steps, or the cloud shows for 3 s and then hides (memory)
import { TOY_COLS, TOY_SHAPES } from './room.js';

export const STEP_MODE = { food: 'feed', wear: 'dress', tool: 'tools', toy: 'toys', find: 'find', cook: 'cook', bath: 'bath', ball: 'play' };
export const PROBLEMS = { dirty: ['sponge'], wet: ['towel'], cold: ['scarf', 'blanket'], dark: ['lamp'], song: ['musicbox'] };
export const PROBLEM_ICON = { dirty: 'mud', wet: 'drops', cold: 'snow', dark: 'dark', song: 'note2' };
export const RECIPES = { pancake: ['flour', 'eggf', 'milk'], juice: ['strawberry', 'banana', 'milk'], salad: ['apple', 'banana', 'strawberry'] };
export const INGREDIENTS = ['flour', 'eggf', 'milk', 'strawberry', 'banana', 'apple'];
const WISH_FOODS = ['strawberry', 'apple', 'oran', 'peach', 'banana', 'milk', 'lemon'];

const pick = (a, r) => a[(r() * a.length) | 0];
function shuffle(a, r) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = (r() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; }

/** ctx: {line:{fav,bad}, wear:[available clothing kinds], pot:bool, s:{hun,cln,fun}, rnd, last} */
export function genWish(level, ctx) {
  const r = ctx.rnd || Math.random, L = Math.max(1, Math.min(6, level | 0));
  const foods = WISH_FOODS.filter((f) => f !== ctx.line.bad);
  const food = (n) => { const k = pick(foods, r); return { k: 'food', need: { [k]: n }, got: {} }; };
  const wear = () => ({ k: 'wear', item: pick(ctx.wear, r) });
  const toy = () => ({ shape: pick(TOY_SHAPES, r), col: pick(Object.keys(TOY_COLS), r) });
  const tool = () => { const need = pick(['dirty', 'wet', 'cold', 'dark'], r); return { k: 'tool', need, ok: PROBLEMS[need] }; };
  // which need is lowest decides the flavour a little
  const s = ctx.s || { hun: 80, cln: 80, fun: 80 };
  const low = s.hun <= s.cln && s.hun <= s.fun ? 'hun' : s.cln <= s.fun ? 'cln' : 'fun';
  const single = () => {
    const opts = [];
    if (L <= 2) { opts.push(() => food(L === 1 ? 1 : 1 + ((r() * 3) | 0)), () => food(L === 1 ? 1 : 1 + ((r() * 3) | 0)), wear); if (L === 1) opts.push(() => ({ k: 'ball' })); }
    else if (L === 3) { opts.push(() => { const [a, b] = shuffle(foods, r); return { k: 'food', need: { [a]: 1, [b]: 1 }, got: {} }; }, tool, tool); }
    else { opts.push(() => food(4 + ((r() * 2) | 0)), () => ({ k: 'toy', toy: toy() }), () => ({ k: 'find', toy: toy() }), tool); }
    if (low === 'hun' && r() < 0.4) return food(L <= 1 ? 1 : L <= 2 ? 1 + ((r() * 3) | 0) : L <= 3 ? 2 + ((r() * 2) | 0) : 4 + ((r() * 2) | 0));
    if (low === 'cln' && L >= 3 && r() < 0.4) return { k: 'tool', need: 'dirty', ok: PROBLEMS.dirty };
    if (low === 'fun' && L >= 4 && r() < 0.4) return { k: 'find', toy: toy() };
    return pick(opts, r)();
  };
  const seq2 = () => pick([
    () => [{ k: 'bath' }, { k: 'wear', item: ctx.wear.includes('nightcap') ? 'nightcap' : pick(ctx.wear, r) }],
    () => [tool(), food(1 + ((r() * 2) | 0))],
    () => [food(2), wear()],
    () => [{ k: 'toy', toy: toy() }, food(1)],
  ], r)();
  let steps, mem = false;
  if (L <= 4) steps = [single()];
  else if (L === 5) {
    if (ctx.pot && r() < 0.55) { const dish = pick(Object.keys(RECIPES), r); steps = [{ k: 'cook', dish, ingr: RECIPES[dish].slice() }]; }
    else steps = seq2();
  } else {
    if (r() < 0.4) { mem = true; steps = r() < 0.5 ? [{ k: 'toy', toy: toy() }] : (ctx.pot && r() < 0.5 ? (() => { const dish = pick(Object.keys(RECIPES), r); return [{ k: 'cook', dish, ingr: RECIPES[dish].slice() }]; })() : seq2()); }
    else {
      const pool = shuffle([() => food(2 + ((r() * 2) | 0)), wear, tool, () => ({ k: 'toy', toy: toy() }), () => ({ k: 'find', toy: toy() })], r);
      steps = pool.slice(0, 3).map((f) => f());
      // never two of the same kind in a row
      for (let i = 1; i < steps.length; i++) if (steps[i].k === steps[i - 1].k) steps[i] = { k: 'ball' };
    }
  }
  return { steps, idx: 0, mem, lv: L, wrong: 0, t: 0, open: false };
}
/** Egg wishes: keep it warm, polish it, sing to it. */
export function genEggWish(rnd = Math.random, last) {
  const opts = ['cold', 'dirty', 'song'].filter((k) => k !== last);
  const need = pick(opts, rnd);
  return { steps: [{ k: 'tool', need, ok: need === 'cold' ? ['blanket', 'scarf'] : PROBLEMS[need] }], idx: 0, mem: false, lv: 0, wrong: 0, t: 0, egg: true };
}
/** Tray items for a step (the right answer + distractors), shuffled. */
export function trayFor(step, ctx) {
  const r = ctx.rnd || Math.random;
  if (step.k === 'tool') {
    const base = ctx.egg ? ['blanket', 'sponge', 'musicbox', 'towel', 'ball'] : ['sponge', 'towel', 'scarf', 'lamp', 'musicbox', 'ball'];
    return shuffle(base, r).map((kind) => ({ kind, tool2: 1 }));
  }
  if (step.k === 'toy') {
    const t = step.toy, out = [t];
    const cols = Object.keys(TOY_COLS).filter((c) => c !== t.col), shs = TOY_SHAPES.filter((s) => s !== t.shape);
    // look-alikes: same colour other shape, same shape other colour (x2 each), then random
    out.push({ shape: shs[0], col: t.col }, { shape: shs[1], col: t.col }, { shape: t.shape, col: cols[0] }, { shape: t.shape, col: cols[1] }, { shape: shs[2], col: cols[2] });
    return shuffle(out, r).map((toy) => ({ kind: 'toy', toy }));
  }
  if (step.k === 'cook') return shuffle(INGREDIENTS, r).map((kind) => ({ kind, ingr: 1 }));
  return null;
}
