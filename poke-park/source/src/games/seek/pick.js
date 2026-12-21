// Who stands in the scene and whom she has to find. Favourites are the first targets (in her order) and keep coming
// back; the cast is drawn from the curated kid-friendly part of the roster. Early levels: every Pokémon a different
// colour (and never two from the same look-alike group). Look-alike level: every target has a same-colour decoy.
import { ROSTER, BY_ID } from '../../core/poke.js';

export const FAVS = [25, 94, 1, 4, 7, 393, 235, 702];
const cut = ROSTER.findIndex((p) => p.id === 2);
const POOL = ROSTER.slice(0, cut > 0 ? cut : 144).map((p) => p.id);
if (!POOL.includes(94)) POOL.push(94);
const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
const col = (id) => (BY_ID[id] ? BY_ID[id].color : 'x');
const grp = (id) => (BY_ID[id] && BY_ID[id].group) || 'g' + id;

export class Picker {
  constructor() { this.fi = 0; this.recent = []; this.bad = new Set(); }
  nextFav() { const id = FAVS[this.fi % FAVS.length]; this.fi++; return id; }
  markBad(id) { this.bad.add(id); }

  /** -> { cast: [ids], targets: [3 ids from cast] } */
  scene(n, alike) {
    const lead = this.nextFav();
    const cast = [lead], used = new Set([grp(lead)]), cols = new Set([col(lead)]);
    const fresh = shuffle(POOL.filter((id) => !this.bad.has(id) && id !== lead && !this.recent.includes(id)));
    const rest = shuffle(POOL.filter((id) => !this.bad.has(id) && id !== lead && this.recent.includes(id)));
    const cands = fresh.concat(rest);
    const add = (id) => { cast.push(id); used.add(grp(id)); cols.add(col(id)); };
    const ok = (id) => !cast.includes(id) && !used.has(grp(id));
    let targets;
    if (!alike) {
      // a second favourite sometimes joins the scene
      if (n >= 5) { const f2 = FAVS.find((f) => f !== lead && !this.bad.has(f) && ok(f) && !cols.has(col(f)) && Math.random() < 0.6); if (f2) add(f2); }
      for (const id of cands) { if (cast.length >= n) break; if (ok(id) && !cols.has(col(id))) add(id); }
      for (const id of cands) { if (cast.length >= n) break; if (ok(id)) add(id); }
      const others = shuffle(cast.slice(1));
      others.sort((a, b) => (FAVS.includes(b) ? 1 : 0) - (FAVS.includes(a) ? 1 : 0));
      targets = [lead, others[0], others[1]];
    } else {
      // 3 targets of different colours, each with a same-colour decoy, then fillers
      const tg = [lead];
      for (const id of cands) {
        if (tg.length >= 3) break;
        if (ok(id) && !tg.some((t) => col(t) === col(id)) && cands.some((d) => d !== id && col(d) === col(id) && grp(d) !== grp(id))) { tg.push(id); add(id); }
      }
      for (const t of tg) {
        const d = cands.find((id) => ok(id) && col(id) === col(t));
        if (d && cast.length < n) add(d);
      }
      for (const id of cands) { if (cast.length >= n) break; if (ok(id)) add(id); }
      targets = tg;
    }
    this.recent = cast.concat(this.recent).slice(0, 24);
    return { cast: cast.slice(0, n), targets: targets.filter(Boolean).slice(0, 3) };
  }
}
