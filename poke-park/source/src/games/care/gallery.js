// Picture wall: rebuild the newest colourings from the colouring game's saved gallery ('color.gallery': region fills)
// by re-running the same segmentation, so the frames show her real colours. Falls back to a tinted silhouette.
import { loadImage, prepare, pixelSprite } from '../../core/poke.js';
import { segment } from '../color/segment.js';
import { cleanColour, fromHex, RAINBOW } from '../color/paint.js';
import { PAL } from '../../ui/kit.js';

// must match color.js LEVELS / TUNE (segmentation is deterministic for the same inputs)
const LEVELS = [[4, 0.06], [5, 0.05], [5, 0.045], [6, 0.04], [6, 0.035], [7, 0.03], [8, 0.027], [8, 0.024], [9, 0.021], [10, 0.019]];
const TUNE = { 235: { weakFrac: 0.28, speck: 6, inkFrac: 0.46, more: 2 } };
const INK = fromHex(PAL.ink);
const cache = new Map(); // json -> Promise<canvas|null>

export function readGallery(app, n = 4) {
  try { const g = JSON.parse(app.store.get('color.gallery') || '[]'); return Array.isArray(g) ? g.slice(0, n) : []; } catch (e) { return []; }
}
function shadeRGB(c, k) { return [c[0] * (1 - k), c[1] * (1 - k), c[2] * (1 - k)]; }
/** Promise<canvas> thumbnail for one gallery entry. */
export function thumb(entry) {
  const key = JSON.stringify(entry);
  if (cache.has(key)) return cache.get(key);
  const pr = loadImage(entry.id).then((im) => new Promise((res) => {
    if (!im) return res(null);
    setTimeout(() => {
      try {
        const lvl = Math.max(0, Math.min(LEVELS.length - 1, entry.v | 0)), [maxRegions, minFrac] = LEVELS[lvl], T = TUNE[entry.id] || {};
        const p = segment(im, entry.l || 56, Object.assign({ minFrac, weakFrac: 0.2 }, T, { maxRegions: maxRegions + (T.more || 0) }));
        const f = Array.isArray(entry.f) ? entry.f : [];
        if (f.length !== p.regions.length) { res(fallback(entry)); return; }
        const W = p.gw + 2, H = p.gh + 2, c = document.createElement('canvas'); c.width = W; c.height = H;
        const g = c.getContext('2d'), img = g.createImageData(W, H), d = img.data;
        const put = (x, y, col) => { const i = (y * W + x) * 4; d[i] = col[0]; d[i + 1] = col[1]; d[i + 2] = col[2]; d[i + 3] = 255; };
        const body = (x, y) => x >= 0 && y >= 0 && x < p.gw && y < p.gh && p.lbl[y * p.gw + x] !== -1;
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
          const gx = x - 1, gy = y - 1;
          if (!body(gx, gy)) { if (body(gx - 1, gy) || body(gx + 1, gy) || body(gx, gy - 1) || body(gx, gy + 1)) put(x, y, INK); continue; }
          const ci = gy * p.gw + gx, l = p.lbl[ci];
          if (l === -2) { put(x, y, INK); continue; }
          const fv = f[l];
          let col;
          if (fv === 0 || p.regions[l].fixed) col = cleanColour(p.regions[l].rgb);
          else if (fv === 'rb') col = RAINBOW[(((gx + gy) / 4) | 0) % RAINBOW.length];
          else if (typeof fv === 'string' && fv[0] === '#') col = fromHex(fv);
          else col = [255, 255, 255];
          if (p.shade[ci]) col = shadeRGB(col, 0.14);
          put(x, y, col);
        }
        g.putImageData(img, 0, 0);
        res(c);
      } catch (e) { res(fallback(entry)); }
    }, 30);
  }));
  cache.set(key, pr);
  return pr;
}
function fallback(entry) {
  const sp = pixelSprite(entry.id, 48);
  if (!sp) { prepare(entry.id, [48]); return null; }
  return sp.img;
}
