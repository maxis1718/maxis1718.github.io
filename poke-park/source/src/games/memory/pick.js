// Choosing Pokémon for a round: distinct looks (colour + look-alike group), favourites mixed in, no repeats
// across consecutive rounds.
import { ROSTER, BY_ID } from '../../core/poke.js';

export const FAVS = [25, 1, 4, 7, 393, 235, 702, 94];
const cut = ROSTER.findIndex((p) => p.id === 2); // curated, kid-friendly part of the roster comes first
const POOL = ROSTER.slice(0, cut > 0 ? cut : 144).map((p) => p.id).filter((id) => !FAVS.includes(id));

const FAM = { white: 'pale', gray: 'pale', black: 'dark', purple: 'dark' };
const fam = (c) => FAM[c] || c;
const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
export { shuffle };

export class Picker {
  constructor() { this.hist = []; this.favQ = [94].concat(shuffle(FAVS.filter((i) => i !== 94))); } // 耿鬼 shows up in the very first round
  get recent() { const s = new Set(); for (const r of this.hist) for (const id of r) s.add(id); return s; }
  // n Pokémon, all looking different. favs: how many favourites to include.
  pick(n, favs = 1, exclude = []) {
    const recent = this.recent, out = [];
    const ex = new Set(exclude);
    const ok = (id, pass) => {
      if (out.includes(id) || ex.has(id)) return false;
      const p = BY_ID[id];
      for (const o of out) {
        const q = BY_ID[o];
        if (p.group && p.group === q.group) return false;
        if (pass === 0 && fam(p.color) === fam(q.color)) return false;
      }
      return true;
    };
    // favourites, rotating through all of them
    let guard = 0;
    while (out.length < Math.min(favs, n) && guard++ < 30) {
      if (!this.favQ.length) { this.favQ = shuffle(FAVS.slice()); if (Math.random() < 0.5) this.favQ.unshift(94); } // 耿鬼 a bit more often
      const id = this.favQ.shift();
      if (!recent.has(id) && ok(id, 0)) out.push(id);
    }
    for (let pass = 0; pass < 3 && out.length < n; pass++) {
      for (const id of shuffle(POOL.slice())) {
        if (out.length >= n) break;
        if (pass < 2 && recent.has(id)) continue;
        if (ok(id, pass)) out.push(id);
      }
    }
    return shuffle(out);
  }
  // one Pokémon not in `ids` that looks different from all of them (a distractor)
  extra(ids) {
    const recent = this.recent;
    const cols = new Set(ids.map((i) => BY_ID[i].color)), groups = new Set(ids.map((i) => BY_ID[i].group).filter(Boolean));
    const cands = shuffle(POOL.concat(FAVS));
    for (let pass = 0; pass < 3; pass++) for (const id of cands) {
      if (ids.includes(id)) continue;
      const p = BY_ID[id];
      if (pass < 2 && recent.has(id)) continue;
      if (pass < 1 && cols.has(p.color)) continue;
      if (pass < 2 && p.group && groups.has(p.group)) continue;
      return id;
    }
    return cands.find((id) => !ids.includes(id));
  }
  commit(ids) { this.hist.push(ids.slice()); if (this.hist.length > 2) this.hist.shift(); }
}

// ---------------------------------------------------------------- mahjong tiles
// lv 0-1: 筒/條 1–3 only (very distinct); lv 2: 筒/條 1–9; lv 3: + 萬 and 字 (honours).
const EASY = ['d1', 'd2', 'd3', 'b1', 'b2', 'b3'];
const MID = [];
for (const s of 'db') for (let i = 1; i <= 9; i++) MID.push(s + i);
const HARD = MID.slice();
for (let i = 1; i <= 9; i++) HARD.push('c' + i);
HARD.push('wE', 'wS', 'wW', 'wN', 'rC', 'rF', 'rP');
export class TilePicker {
  constructor() { this.last = []; }
  // n codes that look clearly different (same suit -> numbers at least 2 apart from lv 2 on)
  pick(n, lv, exclude = []) {
    const pool = lv <= 1 ? EASY : lv === 2 ? MID : HARD;
    const out = [];
    const ok = (c, strict) => {
      if (out.includes(c) || exclude.includes(c)) return false;
      if (strict && this.last.includes(c)) return false;
      for (const o of out.concat(exclude)) {
        if (/^[dbc]/.test(c) && o[0] === c[0] && lv >= 2 && Math.abs(+o[1] - +c[1]) < 2) return false;
        if (lv <= 1 && n <= 2 && o[1] === c[1]) return false; // 2 tiles: different suit and number
      }
      if (lv <= 1 && n === 2 && out.length && out[0][0] === c[0]) return false;
      return true;
    };
    for (const strict of [true, false]) for (const c of shuffle(pool.slice())) { if (out.length >= n) break; if (ok(c, strict)) out.push(c); }
    for (const c of shuffle(pool.slice())) { if (out.length >= n) break; if (!out.includes(c)) out.push(c); }
    return out;
  }
  extra(codes, lv) { return this.pick(1, lv, codes)[0] || 'd5'; }
  commit(codes) { this.last = codes.slice(); }
}
