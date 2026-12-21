// Which Pokémon to put in the next picture: favourites first (in her order), then the curated kid-friendly part of
// the roster, shuffled, never repeating until all have been seen.
import { ROSTER } from '../../core/poke.js';

export const FAVS = [25, 1, 4, 7, 393, 235, 702];
const cut = ROSTER.findIndex((p) => p.id === 2);
const POOL = ROSTER.slice(0, cut > 0 ? cut : 144).map((p) => p.id).filter((id) => !FAVS.includes(id));
const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };

export class PicturePicker {
  constructor() { this.q = FAVS.slice(); this.seen = new Set(); }
  next() {
    if (!this.q.length) {
      let rest = POOL.filter((id) => !this.seen.has(id));
      if (!rest.length) { this.seen.clear(); rest = POOL.concat(FAVS); }
      // a favourite pops back in every few pictures
      this.q = shuffle(rest);
    }
    const id = this.q.shift();
    this.seen.add(id);
    return id;
  }
  skip(id) { this.seen.add(id); }
}
