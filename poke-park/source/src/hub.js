// Hub: the park map — title 「遊樂園」 + one big tile per game in TILES. Tap = squish + sfx + go. No voice here.
// Layout picks the best grid for the tile count: rows of 2 or 3 on phones, two rows on wide screens.
// Decor: Pokémon friends on the hills where there is room (tap one -> it hops).
import { drawBg, drawTile, PAL, drawStar, drawIcon, drawBall, roundRect, shade, tint, mix } from './ui/kit.js';
import { drawText, measure } from './ui/text.js';
import { prepare, pixelSprite } from './core/poke.js';
import { FX } from './ui/fx.js';
import { drawCareTile } from './games/care/art.js';
import { drawZooTile } from './games/zoo/tile.js';
import { drawShapesTile } from './games/shapes/art.js';

// Tiles shown in the park (order = grid order). Append new games here; the grid adapts to the count.
// Not listed (code kept, playtest): 小小麻將 { key: 'mahjong', color: 'lemon' }, 螞蟻搬家 { key: 'ants', color: 'sand' }.
const TILES = [
  { key: 'guess', label: '我是誰', color: 'lavender' },
  { key: 'color', label: '塗顏色', color: 'peach' },
  { key: 'balls', label: '彩色球', color: 'sky' },
  { key: 'memory', label: '翻翻卡', color: 'mint' },
  { key: 'puzzle', label: '拼圖', color: 'rose' },
  { key: 'bubbles', label: '泡泡', color: 'sky2' },
  { key: 'seek', label: '找找看', color: 'cyan' },
  { key: 'birdie', label: '啾啾爆', color: 'blush' },
  { key: 'care', label: '好朋友', color: 'lemon' },
  { key: 'zoo', label: '畫動物', color: 'meadow' },
  { key: 'shapes', label: '七巧板', color: 'lavender' },
];
const TILE_COL = { meadow: '#d8f5a2', sky2: '#d3f9d8', cyan: '#d0f4f7', sand: '#f4e4c8', blush: '#ffe0d6' };
const TITLE = '遊樂園';
const TITLE_COLS = ['#ff6b6b', '#fcc419', '#4dabf7'];
const FRIENDS = [393, 702, 235, 133, 39, 54];
// candidate grids for n tiles: rows of 2 / rows of 3 (phones), two rows (wide screens)
const rowsOf = (n, k) => { const a = []; for (let left = n; left > 0; left -= k) a.push(Math.min(k, left)); return a; };
const layoutsFor = (n, wide) => (wide ? [[Math.ceil(n / 2), Math.floor(n / 2)].filter((x) => x > 0)] : [rowsOf(n, 2), rowsOf(n, 3)]);
const R = Math.round;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ease = (k) => k * k * (3 - 2 * k);
const colOf = (t) => TILE_COL[t.color] || PAL[t.color];

function mk(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
// colouring-book version of a sprite: ink lines stay, everything else becomes paper white
const lineCache = new Map();
function lineArt(s, key) {
  let c = lineCache.get(key);
  if (c) return c;
  c = mk(s.w, s.h);
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(s.img, 0, 0);
  try {
    const im = g.getImageData(0, 0, s.w, s.h), d = im.data;
    for (let i = 0; i < d.length; i += 4) {
      if (!d[i + 3]) continue;
      const l = d[i] * 0.3 + d[i + 1] * 0.55 + d[i + 2] * 0.15;
      if (l < 105) { d[i] = 74; d[i + 1] = 44; d[i + 2] = 42; } else { d[i] = 255; d[i + 1] = 251; d[i + 2] = 242; }
    }
    g.putImageData(im, 0, 0);
  } catch (e) { g.globalCompositeOperation = 'source-atop'; g.fillStyle = '#fffbf2'; g.fillRect(0, 0, s.w, s.h); }
  lineCache.set(key, c);
  return c;
}

// Built-in pixel Pikachu head (no network): used whenever the official art can't load, so the 我是誰 / 塗顏色 tiles
// always show a clear picture. Same shape as a pixelSprite: {img, sil, rim, w, h}.
const PIKA = [
  'k..............k',
  'kk............kk',
  'kbk..........kbk',
  'kbbk........kbbk',
  '.kbk........kbk.',
  '.kyyk......kyyk.',
  '.kyyyk....kyyyk.',
  '..kyyykkkkyyyk..',
  '.kyyyyyyyyyyyyk.',
  'kyyyyyyyyyyyyyyk',
  'kyykkyyyyyykkyyk',
  'kyykwyyyyyykwyyk',
  'krryyyyykyyyyrrk',
  'krrryykyykyyrrrk',
  'kyyyyyykkyyyyyyk',
  '.kyyyyyyyyyyyyk.',
  '..kkyyyyyyyykk..',
  '....kkkkkkkk....',
];
const PIKA_C = { k: '#18162c', b: '#2b2233', y: '#fcd23c', r: '#f0524f', w: '#ffffff' };
const fbCache = new Map();
function pikaFallback(N) {
  const z = Math.max(1, Math.floor((N - 2) / PIKA.length)), key = z;
  if (fbCache.has(key)) return fbCache.get(key);
  const w = 16 * z + 2, h = PIKA.length * z + 2;
  const img = mk(w, h), sil = mk(w, h), rim = mk(w + 2, h + 2);
  const g = img.getContext('2d'), sg = sil.getContext('2d'), rg = rim.getContext('2d');
  rg.fillStyle = '#fffac8';
  PIKA.forEach((row, y) => { for (let x = 0; x < 16; x++) {
    const ch = row[x]; if (ch === '.') continue;
    g.fillStyle = PIKA_C[ch]; g.fillRect(1 + x * z, 1 + y * z, z, z);
    sg.fillStyle = '#121226'; sg.fillRect(1 + x * z, 1 + y * z, z, z);
    rg.fillRect(1 + x * z, 1 + y * z, z + 2, z + 2); rg.fillRect(x * z + 2, y * z, z, z + 4); rg.fillRect(x * z, y * z + 2, z + 4, z);
  } });
  // eye shine on the colour version stays white; silhouette gets no detail (it is a silhouette)
  const s = { img, sil, rim, w, h, fallback: true };
  fbCache.set(key, s);
  return s;
}

export class Hub {
  constructor(app) {
    this.app = app; this.fx = new FX(); this.press = TILES.map(() => 0); this.down = -1; this.leaving = -1; this.t = 0;
    this.rects = []; this.friends = []; this.went = false; this.pics = new Map();
  }
  enter() { this.app.bgm('park'); }
  exit() {}
  resize(W, H) {
    const a = this.app;
    const gap = clamp(R(Math.min(W, H) * 0.04), 8, 14);
    const sc = H >= 560 ? 4 : H >= 480 || (W > H * 1.3 && H >= 380) ? 3 : 2;
    this.sc = sc; this.titleY = sc >= 3 ? 8 : 6;
    const AT = this.titleY + 14 * sc + 6, AB = H - clamp(R(H * 0.03), 6, 20);
    const AW = W - gap * 2, AH = AB - AT;
    // pick the grid with the biggest tiles
    let best = null;
    const lay = layoutsFor(TILES.length, W > H * 1.2);
    for (const L of lay) {
      const C = Math.max(...L.filter((n) => n !== 'w')), Rw = L.filter((n) => n === 'w').length, Rn = L.length - Rw;
      const hRow = (AH - gap * (L.length - 1)) / (Rn + 0.78 * Rw);
      const w = Math.min((AW - gap * (C - 1)) / C, hRow / 0.62, 156), h = Math.min(hRow, w * 1.2);
      const score = Math.min(w, h) + w * h * 1e-4;
      if (!best || score > best.score + 0.5) best = { L, C, w: Math.floor(w), h: Math.floor(h), score };
    }
    const { L, C, w, h } = best;
    const wh = Math.max(56, R(h * 0.78));
    const gridW = C * w + (C - 1) * gap;
    const G = L.reduce((s, n) => s + (n === 'w' ? wh : h), 0) + gap * (L.length - 1);
    let y = AT + Math.max(0, R((AH - G) * 0.4));
    const gx = R((W - gridW) / 2);
    this.rects = [];
    let i = 0;
    for (const n of L) {
      if (n === 'w') { this.rects.push({ x: gx, y, w: gridW, h: wh, wide: true }); i++; y += wh + gap; continue; }
      const rw = n * w + (n - 1) * gap, rx = R((W - rw) / 2);
      for (let k = 0; k < n && i < TILES.length; k++, i++) this.rects.push({ x: rx + k * (w + gap), y, w, h });
      y += h + gap;
    }
    // per-tile content boxes (mirror drawTile's inner rect) + sprite sizes
    this.rects.forEach((r, i) => {
      const iw = r.w - 12, ih = r.h - 5 - 12;
      if (r.wide) {
        r.ls = ih >= 70 ? 3 : 2; r.lw = measure(TILES[i].label, r.ls) + 12;
        r.ww = iw - r.lw; r.wh = ih;
      } else {
        r.ls = r.h >= 112 && measure(TILES[i].label, 2) <= iw - 6 ? 2 : 1; r.lh = r.ls === 2 ? 30 : 17;
        r.ww = iw; r.wh = ih - r.lh;
      }
      r.N = clamp(Math.min(r.ww - 14, r.wh - 6), 24, 84) & ~1;
      r.Ns = clamp(R(r.N * 0.78), 20, 64) & ~1;
      r.Nc = clamp(R(Math.min((r.ww - 16) * 0.42, r.wh * 0.62) - 8), 14, 48);
      r.ps = clamp(Math.min(r.ww - 24, r.wh - 8), 16, 90) & ~1;
      const key = TILES[i].key;
      if (key === 'guess') { prepare(4, [r.N]); prepare(25, [r.Ns]); prepare(7, [r.Ns]); }
      if (key === 'color') prepare(25, [r.N]);
      if (key === 'memory') prepare(393, [r.Nc]);
      if (key === 'puzzle') prepare(1, [r.ps - 8]);
      if (key === 'seek') prepare(94, [r.Ns]);
    });
    // friends on the hills (only where there is room)
    const bottom = Math.max(...this.rects.map((r) => r.y + r.h));
    this.friends = [];
    const slots = [];
    const room = H - bottom;
    let FN = clamp(R(Math.min(room * 0.55, W * 0.14)), 24, 44);
    if (room >= 46) {
      const n = gridW >= 260 ? 3 : 2;
      for (let k = 0; k < n; k++) slots.push({ x: gx + R(gridW * ((k + 0.5) / n)), y: bottom + R(room * 0.5 + FN * 0.45) });
    }
    const side = gx;
    if (side >= 70) {
      if (!slots.length) FN = clamp(R(side * 0.42), 28, 44);
      slots.push({ x: R(side * 0.42), y: R(H * 0.9) }, { x: W - R(side * 0.42), y: R(H * 0.92) });
      if (side >= 110) slots.push({ x: R(side * 0.75), y: R(H * 0.8) }, { x: W - R(side * 0.78), y: R(H * 0.81) });
    }
    this.FN = FN;
    slots.forEach((s, k) => { const id = FRIENDS[k % FRIENDS.length]; prepare(id, [FN]); this.friends.push({ id, x: s.x, y: Math.min(H - 4, s.y), hop: 0, ph: k * 1.7, flip: k % 2 === 1 }); });
  }
  hit(x, y) { return this.rects.findIndex((r) => x >= r.x - 4 && x <= r.x + r.w + 4 && y >= r.y - 4 && y <= r.y + r.h + 4); }
  hitFriend(x, y) {
    const h = this.FN;
    return this.friends.findIndex((f) => Math.abs(x - f.x) <= h * 0.7 && y <= f.y + 6 && y >= f.y - h - 8);
  }
  update(dt, events) {
    this.t += dt;
    const a = this.app;
    for (const e of events) {
      if (this.leaving >= 0) break;
      if (e.t === 'down') {
        this.down = this.hit(e.x, e.y);
        if (this.down >= 0) { a.sfx('pick'); this.fx.sparkle(e.x, e.y, 3, 8); this.fx.ring(e.x, e.y, 14, '#ffffff', 16); }
        else {
          const f = this.hitFriend(e.x, e.y);
          if (f >= 0 && this.friends[f].hop <= 0) { const fr = this.friends[f]; fr.hop = 1; a.sfx('pop'); this.fx.hearts(fr.x, fr.y - this.FN, 3); }
          else this.fx.sparkle(e.x, e.y, 2, 6);
        }
      }
      if (e.t === 'up' && this.down >= 0) {
        const i = this.hit(e.x, e.y);
        if (i === this.down) {
          this.leaving = i; this.leaveT = 0;
          const r = this.rects[i];
          this.fx.burst(r.x + r.w / 2, r.y + r.h / 2, 30); this.fx.stars(r.x + r.w / 2, r.y + r.h / 2, 8);
          this.fx.ring(r.x + r.w / 2, r.y + r.h / 2, Math.max(r.w, r.h) * 0.7, '#fff7c2', 24);
          a.sfx('select');
        }
        this.down = -1;
      }
      if (e.t === 'cancel') this.down = -1;
    }
    for (let i = 0; i < TILES.length; i++) { const target = i === this.down || i === this.leaving ? 1 : 0; this.press[i] += (target - this.press[i]) * Math.min(1, 0.45 * dt); }
    for (const f of this.friends) if (f.hop > 0) f.hop = Math.max(0, f.hop - dt / 40);
    if (this.leaving >= 0) {
      this.leaveT += dt;
      if (this.leaveT > 22 && !this.went) {
        this.went = true;
        const k = TILES[this.leaving].key;
        const back = () => setTimeout(() => { this.leaving = -1; this.went = false; }, 1500);
        if (k === 'guess') { a.openGuessGame(); back(); }
        else if (k === 'mahjong') { a.openMahjong && a.openMahjong(); back(); } // not listed now; kept for an easy return
        else if (k === 'birdie') { a.openBirdie && a.openBirdie(); back(); }
        else a.go(k);
      }
    }
    if (((this.t / 30) | 0) !== (((this.t - dt) / 30) | 0) && this.rects.length) {
      const r = this.rects[(Math.random() * this.rects.length) | 0];
      this.fx.sparkle(r.x + 8 + Math.random() * (r.w - 16), r.y + 8 + Math.random() * r.h * 0.6, 1, 2);
    }
    if (((this.t / 70) | 0) !== (((this.t - dt) / 70) | 0) && this.tw) this.fx.sparkle(this.app.W / 2 + (Math.random() - 0.5) * this.tw, this.titleY + Math.random() * 14 * this.sc, 1, 2);
    this.fx.update(dt);
  }
  draw(ctx) {
    const a = this.app, t = this.t;
    drawBg(ctx, a.W, a.H, a.t, 'park');
    this.drawTitle(ctx, t);
    for (const f of this.friends) this.drawFriend(ctx, f, t);
    TILES.forEach((tile, i) => {
      const r = this.rects[i];
      if (!r) return;
      const bob = this.leaving === i || this.press[i] > 0.1 ? 0 : R(Math.sin(t / 34 + i * 1.6) * 1.5);
      const col = colOf(tile);
      const inner = drawTile(ctx, r.x, r.y + bob, r.w, r.h, { color: col, press: this.press[i], hl: this.leaving === i });
      const wx = inner.x, wy = inner.y, ww = r.wide ? inner.w - r.lw : inner.w, wh = r.wide ? inner.h : inner.h - r.lh;
      roundRect(ctx, wx, wy, ww, wh, 6, shade(col, 0.22));
      roundRect(ctx, wx, wy + 1, ww, wh - 1, 6, tint(col, 0.55));
      roundRect(ctx, wx + 1, wy + 2, ww - 2, wh - 3, 5, tint(col, 0.72));
      ctx.save(); ctx.beginPath(); ctx.rect(wx + 1, wy + 1, ww - 2, wh - 2); ctx.clip();
      this.drawIcon(ctx, tile.key, { x: wx, y: wy, w: ww, h: wh, wide: r.wide }, r, t + i * 37, col);
      ctx.restore();
      const lo = { scale: r.ls, align: 'center', color: PAL.white, outline: PAL.ink, shadow: shade(col, 0.35) };
      if (r.wide) drawText(ctx, tile.label, R(wx + ww + r.lw / 2 + 2), R(inner.y + inner.h / 2 - 6 * r.ls), lo);
      else drawText(ctx, tile.label, R(inner.x + inner.w / 2), inner.y + inner.h - r.lh + (r.ls === 2 ? 4 : 3), lo);
    });
    this.fx.draw(ctx);
  }
  drawTitle(ctx, t) {
    const sc = this.sc, a = this.app;
    const w = measure(TITLE, sc); this.tw = w;
    let x = R(a.W / 2 - w / 2), i = 0;
    for (const ch of TITLE) {
      const dy = R(Math.sin(t / 14 - i * 0.9) * (sc >= 3 ? 2 : 1));
      drawText(ctx, ch, x, this.titleY + dy, { scale: sc, color: TITLE_COLS[i % TITLE_COLS.length], outline: PAL.ink, shadow: '#b0806a' });
      x += measure(ch, sc); i++;
    }
    const s1 = Math.sin(t / 20) > 0 ? 1 : 0, big = sc >= 3 ? 1 : 0.6;
    drawStar(ctx, R(a.W / 2 - w / 2) - 10 - sc, this.titleY + 5 * sc - s1, big);
    drawStar(ctx, R(a.W / 2 + w / 2) + 9 + sc, this.titleY + 8 * sc + s1, big, '#ffc9de');
  }
  drawFriend(ctx, f, t) {
    const s = pixelSprite(f.id, this.FN);
    if (!s) return;
    const hop = f.hop > 0 ? Math.sin(f.hop * Math.PI) * 14 : Math.max(0, Math.sin(t / 26 + f.ph)) * (((t / 26 + f.ph) / 6.28 | 0) % 3 === 0 ? 3 : 0);
    const x = R(f.x - s.w / 2), y = R(f.y - s.h - hop);
    const sw = R(s.w * 0.6 - hop * 0.6);
    ctx.fillStyle = 'rgba(40,90,50,0.22)'; ctx.fillRect(R(f.x - sw / 2), R(f.y) - 2, sw, 3); ctx.fillRect(R(f.x - sw / 2) + 2, R(f.y) - 3, sw - 4, 5);
    if (f.flip) { ctx.save(); ctx.translate(x + s.w, y); ctx.scale(-1, 1); ctx.drawImage(s.img, 0, 0); ctx.restore(); }
    else ctx.drawImage(s.img, x, y);
  }
  drawIcon(ctx, key, r, T, t, col) {
    const cx = R(r.x + r.w / 2), cy = R(r.y + r.h / 2);
    if (key === 'color') {
      const N = T.N, real = pixelSprite(25, N), s = real || pikaFallback(N);
      splat(ctx, r.x + 9, r.y + r.h - 10, 4, '#ff8787'); splat(ctx, r.x + r.w - 10, r.y + 10, 3, '#74c0fc'); splat(ctx, r.x + r.w - 14, r.y + r.h - 8, 2, '#8ce99a');
      if (!s) return;
      const P = 260, ph = t % P;
      const k = ph < 30 ? 0 : ph < 170 ? ease((ph - 30) / 140) : 1;
      const x0 = cx - (s.w >> 1), y0 = cy - (s.h >> 1) + R(Math.sin(t / 22) * 1);
      const la = lineArt(s, (real ? '25:' : 'fb:') + N);
      ctx.drawImage(la, x0, y0);
      const cw = R(s.w * k);
      if (cw > 0) ctx.drawImage(s.img, 0, 0, cw, s.h, x0, y0, cw, s.h);
      if (ph >= 170 && ph < 240 && ((t / 8) | 0) % 2 === 0) { drawStar(ctx, x0 + s.w - 4, y0 + 4, 0.6); drawStar(ctx, x0 + 6, y0 + s.h - 10, 0.6, '#ffc9de'); }
      if (ph >= 30 && ph < 175) {
        const by = y0 + R(s.h * (0.3 + 0.4 * (0.5 + 0.5 * Math.sin(t / 6))));
        drawIcon(ctx, 'brush', x0 + cw + 6, by - 6, PAL.brown, N >= 44 ? 2 : 1);
      }
      if (ph > 240) { ctx.globalAlpha = (ph - 240) / 20; ctx.drawImage(la, x0, y0); ctx.globalAlpha = 1; }
    } else if (key === 'balls') {
      const floor = r.y + r.h - 9;
      ctx.fillStyle = tint(col, 0.35); ctx.fillRect(r.x + 1, floor + 1, r.w - 2, r.h);
      ctx.fillStyle = tint(col, 0.15); ctx.fillRect(r.x + 1, floor + 1, r.w - 2, 1);
      const cols = ['#ff6b6b', '#fcc419', '#4dabf7', '#51cf66', '#f783ac'];
      const n = r.w > 100 ? 4 : 3, br = clamp(R(Math.min(r.w / (n * 3.2), r.h / 6)), 5, 12);
      for (let i = 0; i < n; i++) {
        const per = 52 + i * 9, ph = ((t + i * 23) % per) / per;
        const hgt = Math.min(r.h - br * 2 - 14, 46) * (1 - i * 0.12);
        const y = 4 * ph * (1 - ph);
        const sq = ph < 0.08 || ph > 0.92 ? 0.8 : 1;
        const bx = R(r.x + r.w * ((i + 0.5) / n)), by = R(floor - br * sq - y * hgt);
        ellipse(ctx, bx, floor + 1, R(br * (1.2 - y * 0.6)), 1, shade(col, 0.18 + (1 - y) * 0.1));
        drawBall(ctx, bx, by, br, cols[i % cols.length], sq);
      }
    } else if (key === 'memory') {
      const ch = clamp(r.h - 12, 22, 76), cw = R(Math.min(ch * 0.74, (r.w - 18) / 2));
      const gapc = R(cw * 0.22);
      const lx = cx - R(cw / 2 + gapc / 2) - R(cw / 2), rx = cx + R(gapc / 2);
      card(ctx, lx, cy - (ch >> 1), cw, ch, 1, null, t, col);
      const P = 202, ph = t % P;
      let sx, front;
      if (ph < 80) { sx = 1; front = false; } else if (ph < 96) { const k = (ph - 80) / 16; sx = Math.abs(Math.cos(k * Math.PI)); front = k > 0.5; }
      else if (ph < 186) { sx = 1; front = true; } else { const k = (ph - 186) / 16; sx = Math.abs(Math.cos(k * Math.PI)); front = k <= 0.5; }
      const lift = (ph >= 80 && ph < 96) || ph >= 186 ? 3 : 0;
      card(ctx, rx, cy - (ch >> 1) - lift, cw, ch, sx, front ? pixelSprite(393, T.Nc) : null, t, col, front);
      if (front && ph < 120 && ((t / 6) | 0) % 2) drawStar(ctx, rx + cw - 2, cy - (ch >> 1) - 2, 0.6);
    } else if (key === 'guess') {
      const sr = R(Math.min(r.w, r.h * 1.1) * 0.42);
      const spot = (x, n) => {
        ellipse(ctx, x, cy + 2, n + 3, R(n * 0.95) + 3, tint(col, 0.85));
        ellipse(ctx, x, cy + 2, n, R(n * 0.95), '#ffffff');
        ellipse(ctx, x, r.y + r.h - 6, R(n * 0.8), 2, mix(col, '#7a3f3a', 0.15));
      };
      const sil = (id, N, x, i) => {
        const s = pixelSprite(id, N) || pikaFallback(N); // offline / art blocked: built-in Pikachu head
        const P = 220, ph = (t + i * 73) % P;
        const jump = ph > 190 ? Math.sin(((ph - 190) / 30) * Math.PI) * 6 : 0;
        const x0 = R(x - s.w / 2), y0 = R(cy - s.h / 2 + 2 - jump + Math.sin(t / 18 + i) * 1);
        if (ph > 190) ctx.drawImage(s.rim, x0 - 1, y0 - 1);
        ctx.drawImage(s.sil, x0, y0);
      };
      if (r.wide && r.w > r.h * 1.9) {
        const sx1 = R(r.x + r.w * 0.2), sx3 = R(r.x + r.w * 0.8);
        spot(cx, sr); sil(25, T.Ns, sx1, 1); sil(7, T.Ns, sx3, 2); sil(4, T.N, cx, 0);
      } else { spot(cx, sr); sil(4, T.N, cx, 0); }
      const qs = r.h >= 90 ? 3 : r.h >= 50 ? 2 : 1;
      drawText(ctx, '?', R(r.x + r.w - 7 - 4 * qs), R(r.y + 5 - Math.abs(Math.sin(t / 16)) * 3), { scale: qs, align: 'center', color: '#ffd43b', outline: PAL.ink });
      drawText(ctx, '?', R(r.x + 10), R(r.y + r.h * 0.4 + Math.sin(t / 13) * 2), { scale: 1, align: 'center', color: '#ffffff', outline: PAL.ink });
    } else if (key === 'mahjong') {
      const mw = clamp(Math.min(R((r.w - 16) / 2.5), R((r.h - 12) / 1.42)), 12, 58), mh = R(mw * 1.32);
      const P = 170, ph = t % P;
      const k = ph < 70 ? 0 : ph < 88 ? ease((ph - 70) / 18) : ph < 140 ? 1 : 1 - ease((ph - 140) / 30);
      const gapm = R(mw * 0.35 * (1 - k)) + 1;
      const tx = cx - mw - (gapm >> 1), ty = cy - (mh >> 1) - 1;
      const b1 = k > 0 ? 0 : R(Math.sin(t / 15) * 1.5), b2 = k > 0 ? 0 : R(Math.sin(t / 15 + 2) * 1.5);
      mjTile(ctx, tx, ty + b1, mw, mh, 'dots2');
      mjTile(ctx, tx + mw + gapm, ty + b2, mw, mh, 'bird');
      if (k >= 1 && ph < 130 && ((t / 6) | 0) % 2) { drawStar(ctx, tx - 2, ty, 0.6); drawStar(ctx, tx + mw * 2 + gapm + 2, ty + mh - 4, 0.6, '#ffc9de'); }
    } else if (key === 'ants') {
      this.drawAnts(ctx, r, T, t, col);
    } else if (key === 'birdie') {
      this.drawBirdie(ctx, r, T, t, col);
    } else if (key === 'seek') {
      this.drawSeek(ctx, r, T, t, col);
    } else if (key === 'puzzle') {
      this.drawPuzzle(ctx, r, T, t, col);
    } else if (key === 'zoo') {
      drawZooTile(ctx, r, t, col);
    } else if (key === 'shapes') {
      drawShapesTile(ctx, r, t);
    } else if (key === 'care') {
      drawCareTile(ctx, r, t, col);
    } else if (key === 'bubbles') {
      const cols = ['#f783ac', '#4dabf7', '#fcc419', '#51cf66', '#b197fc', '#ff922b'];
      const n = r.w > 90 ? 6 : 5, base = clamp(R(Math.min(r.w, r.h) / 9), 4, 11);
      for (let i = 0; i < n; i++) {
        const per = 150 + i * 23, ph = ((t + per * [0.1, 0.62, 0.35, 0.85, 0.2, 0.5][i]) % per) / per;
        const rr = R(base * (0.7 + ((i * 37) % 10) / 18));
        const bx = R(r.x + r.w * ((i + 0.5) / n) + Math.sin(t / 20 + i * 2) * 3);
        const by = R(r.y + r.h - rr - 3 - ph * (r.h - rr * 2 - 8));
        if (ph > 0.86) { // pop!
          const q = (ph - 0.86) / 0.14, pr = R(rr + q * rr);
          ctx.fillStyle = cols[i % cols.length];
          for (let j = 0; j < 8; j++) { const an = (j / 8) * 6.283; ctx.fillRect(R(bx + Math.cos(an) * pr), R(by + Math.sin(an) * pr), q < 0.5 ? 2 : 1, q < 0.5 ? 2 : 1); }
          if (q < 0.4) drawStar(ctx, bx, by, 0.6);
          continue;
        }
        bubble(ctx, bx, by, rr, cols[i % cols.length]);
      }
    }
  }
  drawAnts(ctx, r, T, t, col) {
    // ground
    ctx.fillStyle = '#f8ecd4'; ctx.fillRect(r.x + 1, R(r.y + r.h * 0.55), r.w - 2, r.h);
    ctx.fillStyle = '#ead7b5'; ctx.fillRect(r.x + 1, R(r.y + r.h * 0.55), r.w - 2, 1);
    // pixel picture made of coloured blocks (a little Pikachu-ish face)
    const B = clamp(R(Math.min(r.w * 0.38, r.h * 0.5) / 5), 3, 9);
    const px = R(r.x + 6), py = R(r.y + 5);
    const PIC = ['.yyy.', 'yyyyy', 'ykyky', 'yryry', '.yyy.'];
    const C = { y: '#fcc419', k: '#4a2c2a', r: '#ff6b6b' };
    ctx.fillStyle = PAL.ink; ctx.fillRect(px - 1, py - 1, B * 5 + 2, B * 5 + 2);
    ctx.fillStyle = '#fffaf0'; ctx.fillRect(px, py, B * 5, B * 5);
    const gone = ((t / 45) | 0) % 6;
    PIC.forEach((row, y) => { for (let x = 0; x < 5; x++) { const c = C[row[x]]; if (!c || (y === 0 && x === 1 + (gone % 3))) continue; ctx.fillStyle = c; ctx.fillRect(px + x * B, py + y * B, B - 1, B - 1); ctx.fillStyle = 'rgba(255,255,255,0.45)'; ctx.fillRect(px + x * B, py + y * B, B - 1, 1); } });
    // hole
    const hx = R(r.x + r.w - 14), hy = R(r.y + r.h - 9), hr = clamp(R(r.w * 0.09), 6, 14);
    ellipse(ctx, hx, hy, hr + 2, R(hr * 0.5) + 2, '#d9b98a'); ellipse(ctx, hx, hy, hr, R(hr * 0.5), '#5c3b2e'); ellipse(ctx, hx, hy + 1, hr - 2, Math.max(1, R(hr * 0.35)), '#3a2420');
    // ants march from the picture to the hole, each carrying a block
    const x0 = px + B * 5 + 4, y0 = py + B * 5 - 2, n = 3;
    const cols = ['#fcc419', '#ff6b6b', '#fcc419'];
    for (let i = 0; i < n; i++) {
      const k = ((t / 150 + i / n) % 1);
      const ax = R(x0 + (hx - 4 - x0) * k), ay = R(y0 + (hy - 3 - y0) * k + Math.sin(k * Math.PI) * -4);
      if (k > 0.94) continue;
      ant(ctx, ax, ay, t + i * 7, cols[i], B);
    }
  }
  drawBirdie(ctx, r, T, t, col) {
    const br = clamp(R(Math.min(r.w / 12, r.h / 6)), 4, 13), floor = r.y + r.h - 5;
    ctx.fillStyle = tint(col, 0.3); ctx.fillRect(r.x + 1, floor, r.w - 2, r.h);
    const gx = (i) => R(r.x + r.w / 2 + (i - 1) * (br * 2 + 3));
    // left/right neighbours (static stack)
    bird(ctx, R(r.x + br + 5), floor - br - 1, br, '#4dabf7', t, 0);
    bird(ctx, R(r.x + br + 5), floor - br * 3 - 3, br, '#f783ac', t, 2);
    bird(ctx, R(r.x + r.w - br - 5), floor - br - 1, br, '#69db7c', t, 1);
    // three yellow birds: two waiting, one drops in -> pop!
    const P = 170, ph = t % P;
    if (ph < 90 || ph > 130) {
      const grow = ph > 130 ? ease((ph - 130) / 40) : 1;
      const rr = Math.max(2, R(br * grow));
      bird(ctx, gx(0), floor - rr - 1, rr, '#fcc419', t, 3);
      bird(ctx, gx(2), floor - rr - 1, rr, '#fcc419', t, 5);
      const k = ph < 40 ? ease(ph / 40) : 1;
      const dy = R((1 - k) * -(r.h * 0.6));
      const sq = ph >= 40 && ph < 48 ? 0.8 : 1;
      if (ph < 90) bird(ctx, gx(1), floor - br - 1 + dy, br, '#fcc419', t, 4, sq);
      if (ph >= 60 && ph < 90 && ((t / 4) | 0) % 2) for (let i = 0; i < 3; i++) { ctx.fillStyle = '#fff'; ctx.fillRect(gx(i) - 1, floor - br * 2 - 5, 3, 1); ctx.fillRect(gx(i), floor - br * 2 - 6, 1, 3); }
    } else {
      const q = (ph - 90) / 40;
      for (let i = 0; i < 3; i++) {
        const cx = gx(i), cy = floor - br - 1, pr = R(br * (0.6 + q * 1.2));
        ctx.fillStyle = q < 0.5 ? '#fcc419' : '#ffe066';
        for (let j = 0; j < 8; j++) { const an = (j / 8) * 6.283 + i; ctx.fillRect(R(cx + Math.cos(an) * pr), R(cy + Math.sin(an) * pr), q < 0.5 ? 2 : 1, q < 0.5 ? 2 : 1); }
        if (q < 0.6) drawStar(ctx, cx, R(cy - q * 10), 0.6);
      }
    }
  }
  drawSeek(ctx, r, T, t, col) {
    const s = pixelSprite(94, T.Ns);
    const bushY = R(r.y + r.h * 0.62), gx = R(r.x + r.w * 0.58);
    // Gengar peeks up from behind the bush every few seconds
    const P = 180, ph = t % P;
    const up = ph < 40 ? 0 : ph < 60 ? ease((ph - 40) / 20) : ph < 130 ? 1 : ph < 150 ? 1 - ease((ph - 130) / 20) : 0;
    const br = clamp(R(r.h * 0.11), 5, 14);
    if (s) ctx.drawImage(s.img, R(gx - s.w / 2), bushY - br - R(s.h * (0.22 + 0.6 * up)) + R(Math.sin(t / 9) * up));
    // bush: overlapping leafy puffs (wide enough to hide the peeker)
    const bw = Math.max(R(r.w * 0.34), R(((s ? s.w : 30) + 8) / 1.2));
    const puffs = [[-0.9, 0.2], [-0.45, -0.25], [0, -0.4], [0.45, -0.25], [0.9, 0.2]];
    for (const pass of [0, 1, 2]) for (const [ox, oy] of puffs) {
      const px = R(gx + ox * bw * 0.6), py = R(bushY + br * 0.6 + oy * br);
      if (pass === 0) ellipse(ctx, px, py, br + 1, br + 1, PAL.ink);
      else if (pass === 1) ellipse(ctx, px, py, br, br, '#40c057');
      else { ellipse(ctx, px - 1, py - 1, R(br * 0.6), R(br * 0.5), '#69db7c'); ctx.fillStyle = '#b2f2bb'; ctx.fillRect(px - R(br * 0.4), py - R(br * 0.5), 2, 1); }
    }
    ctx.fillStyle = '#40c057'; ctx.fillRect(R(gx - bw * 0.6), bushY + br, R(bw * 1.2), r.y + r.h - bushY - br);
    ctx.fillStyle = shade('#40c057', 0.15); ctx.fillRect(R(gx - bw * 0.6), r.y + r.h - 4, R(bw * 1.2), 3);
    // magnifying glass wanders and stops over the peeker
    const lr = clamp(R(Math.min(r.w, r.h) * 0.14), 6, 18);
    const k = up;
    const wx = r.x + r.w * 0.26 + Math.sin(t / 40) * r.w * 0.1, wy = r.y + r.h * 0.38 + Math.sin(t / 23) * r.h * 0.1;
    const tx = gx, ty = bushY - (s ? R(s.h * 0.45) : 10);
    const mx = R(wx + (tx - wx) * k * 0.85), my = R(wy + (ty - wy) * k * 0.85);
    ctx.fillStyle = PAL.ink;
    for (let i = 0; i < R(lr * 1.1); i++) ctx.fillRect(mx + R(lr * 0.7) + i - 1, my + R(lr * 0.7) + i - 1, 4, 3);
    ctx.fillStyle = '#a0703c';
    for (let i = 1; i < R(lr * 1.1) - 1; i++) ctx.fillRect(mx + R(lr * 0.7) + i, my + R(lr * 0.7) + i, 2, 1);
    ellipse(ctx, mx, my, lr + 1, lr + 1, PAL.ink);
    ellipse(ctx, mx, my, lr, lr, '#ffd43b');
    ctx.globalAlpha = 0.55; ellipse(ctx, mx, my, lr - 2, lr - 2, '#e7f5ff'); ctx.globalAlpha = 1;
    ctx.fillStyle = '#ffffff'; ctx.fillRect(mx - R(lr * 0.5), my - R(lr * 0.4), 2, R(lr * 0.4)); ctx.fillRect(mx - R(lr * 0.35), my - R(lr * 0.55), R(lr * 0.3), 1);
    if (k >= 1 && ph < 120 && ((t / 6) | 0) % 2) { drawStar(ctx, mx + lr + 3, my - lr, 0.6); drawStar(ctx, mx - lr - 2, my + 2, 0.6, '#ffc9de'); }
  }
  drawPuzzle(ctx, r, T, t, col) {
    const ps = T.ps, N = ps - 8, s = pixelSprite(1, N);
    const key = ps + ':' + (s ? 1 : 0);
    let pic = this.pics.get(key);
    if (!pic) {
      pic = mk(ps, ps); const g = pic.getContext('2d');
      g.fillStyle = '#cfe9ff'; g.fillRect(0, 0, ps, ps);
      g.fillStyle = '#e6f4ff'; g.fillRect(0, 0, ps, R(ps * 0.3));
      g.fillStyle = '#a6e4b3'; g.fillRect(0, R(ps * 0.74), ps, ps); g.fillStyle = '#c8f2d1'; g.fillRect(0, R(ps * 0.74), ps, 1);
      if (s) g.drawImage(s.img, R((ps - s.w) / 2), R((ps - s.h) / 2) + 2);
      this.pics.set(key, pic);
    }
    const x0 = R(r.x + (r.w - ps) / 2) - (r.w - ps > 30 ? 8 : 0), y0 = R(r.y + (r.h - ps) / 2), hp = ps >> 1;
    roundRect(ctx, x0 - 1, y0 - 1, ps + 2, ps + 4, 2, 'rgba(74,44,42,0.18)');
    ctx.fillStyle = PAL.ink; ctx.fillRect(x0 - 1, y0 - 1, ps + 2, ps + 2);
    ctx.drawImage(pic, 0, 0, ps, hp, x0, y0, ps, hp);
    ctx.drawImage(pic, 0, hp, hp, ps - hp, x0, y0 + hp, hp, ps - hp);
    // hole for the missing piece
    ctx.fillStyle = '#a9cdec'; ctx.fillRect(x0 + hp, y0 + hp, ps - hp, ps - hp);
    ctx.fillStyle = '#8fb8de';
    for (let i = 0; i < ps - hp; i += 3) { ctx.fillRect(x0 + hp + i, y0 + hp, 1, 1); ctx.fillRect(x0 + hp, y0 + hp + i, 1, 1); }
    // seams + knobs
    ctx.fillStyle = 'rgba(74,44,42,0.35)'; ctx.fillRect(x0 + hp, y0, 1, hp); ctx.fillRect(x0, y0 + hp, hp, 1);
    knob(ctx, x0 + hp, y0 + (hp >> 1), 'v'); knob(ctx, x0 + (hp >> 1), y0 + hp, 'h');
    // the floating piece
    const P = 200, ph = t % P;
    const k = ph < 70 ? 0 : ph < 100 ? ease((ph - 70) / 30) : ph < 170 ? 1 : 1 - ease((ph - 170) / 30);
    const fx0 = Math.min(r.x + r.w - (ps - hp) - 3, x0 + hp + R(hp * 0.7)), fy0 = y0 + hp - R(hp * 0.55);
    const px = R(fx0 + (x0 + hp - fx0) * k), py = R(fy0 + (y0 + hp - fy0) * k + (k === 0 ? Math.sin(t / 10) * 2 : 0));
    if (k < 1) roundRect(ctx, px + 1, py + 3, ps - hp + 1, ps - hp + 1, 1, 'rgba(74,44,42,0.2)');
    ctx.fillStyle = PAL.ink; ctx.fillRect(px - 1, py - 1, ps - hp + 2, ps - hp + 2);
    ctx.drawImage(pic, hp, hp, ps - hp, ps - hp, px, py, ps - hp, ps - hp);
    knob(ctx, px, py + ((ps - hp) >> 1), 'v', true); knob(ctx, px + ((ps - hp) >> 1), py, 'h', true);
    ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.fillRect(px, py, ps - hp, 1);
    if (k >= 1 && ph < 150 && ((t / 6) | 0) % 2) { drawStar(ctx, x0 + ps, y0 + hp, 0.6); drawStar(ctx, x0 + hp, y0 + ps, 0.6, '#ffc9de'); }
  }
}

function ellipse(ctx, cx, cy, rx, ry, col) {
  ctx.fillStyle = col;
  for (let y = -ry; y <= ry; y++) { const w = R(rx * Math.sqrt(Math.max(0, 1 - (y * y) / (ry * ry || 1)))); ctx.fillRect(cx - w, cy + y, w * 2 + 1, 1); }
}
function splat(ctx, x, y, r, col) {
  x = R(x); y = R(y);
  ellipse(ctx, x, y, r, r, col);
  ctx.fillStyle = col; ctx.fillRect(x + r + 1, y - 1, 2, 2); ctx.fillRect(x - r - 2, y + 1, 1, 1);
  ctx.fillStyle = tint(col, 0.6); ctx.fillRect(x - R(r / 2), y - R(r / 2), 1, 1);
}
// memory card: x,y = left/top of the full-width card; sx = horizontal flip scale (0..1)
function card(ctx, x, y, w, h, sx, sp, t, col, front) {
  const ww = Math.max(2, R(w * sx)), X = R(x + (w - ww) / 2), Y = R(y);
  roundRect(ctx, X + 1, Y + 2, ww, h, 4, 'rgba(74,44,42,0.18)');
  roundRect(ctx, X, Y, ww, h, 4, PAL.ink);
  if (ww <= 4) return;
  if (front) {
    roundRect(ctx, X + 1, Y + 1, ww - 2, h - 2, 3, '#fff9ee');
    roundRect(ctx, X + 3, Y + 3, ww - 6, h - 6, 2, '#e7f5ff');
    if (sp && ww > 10) {
      const k = ww / w;
      ctx.drawImage(sp.img, 0, 0, sp.w, sp.h, R(X + ww / 2 - (sp.w * k) / 2), R(Y + h / 2 - sp.h / 2), Math.max(1, R(sp.w * k)), sp.h);
    }
  } else {
    roundRect(ctx, X + 1, Y + 1, ww - 2, h - 2, 3, '#ff8fa3');
    roundRect(ctx, X + 1, Y + 1, ww - 2, h - 4, 3, '#ffa8b8');
    // checker border pattern + pokéball emblem
    ctx.fillStyle = '#ffc2cd';
    for (let yy = Y + 3; yy < Y + h - 4; yy += 4) for (let xx = X + 3 + ((yy - Y) % 8 ? 2 : 0); xx < X + ww - 3; xx += 4) ctx.fillRect(xx, yy, 2, 2);
    if (ww > 14) {
      const k = ww / w, br = Math.max(3, R(Math.min(w, h) * 0.26)), bcx = R(X + ww / 2), bcy = R(Y + h / 2);
      const bw = Math.max(2, R(br * k));
      ellipse(ctx, bcx, bcy, bw + 1, br + 1, PAL.ink);
      ctx.save(); ctx.beginPath(); ctx.rect(bcx - bw - 1, bcy - br - 1, bw * 2 + 3, br + 1); ctx.clip(); ellipse(ctx, bcx, bcy, bw, br, '#ff6b6b'); ctx.restore();
      ctx.save(); ctx.beginPath(); ctx.rect(bcx - bw - 1, bcy + 1, bw * 2 + 3, br + 1); ctx.clip(); ellipse(ctx, bcx, bcy, bw, br, '#ffffff'); ctx.restore();
      ctx.fillStyle = PAL.ink; ctx.fillRect(bcx - bw, bcy - 1, bw * 2 + 1, 2);
      ctx.fillStyle = '#ffd0d0'; if (bw > 3) ctx.fillRect(bcx - R(bw * 0.5), bcy - R(br * 0.6), 2, 1);
      ellipse(ctx, bcx, bcy, Math.max(1, R(2 * k)) + 1, 2, PAL.ink); ctx.fillStyle = '#fff'; ctx.fillRect(bcx, bcy, 1, 1);
    }
  }
}
function ant(ctx, x, y, t, cargo, B) {
  const f = ((t / 5) | 0) % 2, s = B >= 6 ? 2 : 1;
  const px = (dx, dy, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(x + dx * s, y + dy * s, w * s, h * s); };
  // cargo block held up
  const cb = Math.max(3, B - 1);
  ctx.fillStyle = PAL.ink; ctx.fillRect(x + 2 * s - 1, y - 2 * s - cb - 1, cb + 2, cb + 2);
  ctx.fillStyle = cargo; ctx.fillRect(x + 2 * s, y - 2 * s - cb, cb, cb);
  ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.fillRect(x + 2 * s, y - 2 * s - cb, cb, 1);
  const k = '#3b2320';
  px(0, 0, 3, 2, k); px(3, 0, 2, 2, k); px(5, -1, 2, 2, k);   // abdomen, thorax, head
  px(6, -2, 1, 1, k); px(3, -2, 1, 2, k);                       // antenna + arm up to the block
  px(1 + f, 2, 1, 1, k); px(3 - f, 2, 1, 1, k); px(5 + f, 2, 1, 1, k); // legs
  px(0, 0, 1, 1, '#6b4a3a');
}
function bird(ctx, x, y, r, c, t, i, sq = 1) {
  const bob = sq === 1 ? R(Math.sin(t / 12 + i) * 0.8) : 0;
  y += bob;
  const ry = Math.max(2, R(r * sq)), rx = Math.max(2, R(r * (2 - sq)));
  ellipse(ctx, x, y + (r - ry), rx + 1, ry + 1, PAL.ink);
  ellipse(ctx, x, y + (r - ry), rx, ry, c);
  ellipse(ctx, x, y + (r - ry) + R(ry * 0.35), R(rx * 0.55), R(ry * 0.45), '#fff8e8');   // belly
  ctx.fillStyle = shade(c, 0.25); ctx.fillRect(x - rx + 1, y + (r - ry), Math.max(1, R(rx * 0.35)), Math.max(1, R(ry * 0.4)));  // wing
  ctx.fillStyle = '#fff'; ctx.fillRect(x - R(rx * 0.5), y + (r - ry) - R(ry * 0.6), 2, 1);
  const blink = ((t + i * 40) % 150) < 6;
  ctx.fillStyle = PAL.ink; ctx.fillRect(x + R(rx * 0.25), y + (r - ry) - R(ry * 0.25), Math.max(1, R(r / 5)), blink ? 1 : Math.max(1, R(r / 4)));
  ctx.fillStyle = '#ff922b'; ctx.fillRect(x + R(rx * 0.55), y + (r - ry), Math.max(2, R(r / 3)), Math.max(1, R(r / 5)));
  ctx.fillStyle = c; ctx.fillRect(x - 1, y + (r - ry) - ry - 1, 2, 2);  // tuft
}
function bubble(ctx, x, y, r, col) {
  ellipse(ctx, x, y, r + 1, r + 1, shade(col, 0.15));
  ellipse(ctx, x, y, r, r, col);
  ellipse(ctx, x, y, r - 1, r - 1, tint(col, 0.72));
  ellipse(ctx, x + R(r * 0.15), y + R(r * 0.15), Math.max(1, r - 3), Math.max(1, r - 3), tint(col, 0.82));
  ctx.fillStyle = '#ffffff';
  const h = Math.max(1, R(r / 3));
  ctx.fillRect(x - R(r * 0.55), y - R(r * 0.35), 1, h + 1); ctx.fillRect(x - R(r * 0.4), y - R(r * 0.55), h + 1, 1);
  ctx.fillRect(x + R(r * 0.35), y + R(r * 0.35), 1, 1);
}
// little jigsaw knob across a seam: 'v' = on a vertical seam, 'h' = on a horizontal one
function knob(ctx, x, y, dir, out) {
  ctx.fillStyle = out ? PAL.ink : 'rgba(74,44,42,0.35)';
  if (dir === 'v') { ctx.fillRect(x - 2, y - 1, 1, 3); ctx.fillRect(x - 1, y - 2, 1, 1); ctx.fillRect(x - 1, y + 2, 1, 1); }
  else { ctx.fillRect(x - 1, y - 2, 3, 1); ctx.fillRect(x - 2, y - 1, 1, 1); ctx.fillRect(x + 2, y - 1, 1, 1); }
}
const BIRD = [
  '...rr....',
  '..rrrr...',
  '..rkrro..',
  '...gg....',
  '..gggg...',
  '.ggGGgg..',
  'ggGGGGgg.',
  '.gGGGGg..',
  '..gGGg...',
  '..b..b...',
  '.bb.bb...',
];
const BIRD_C = { r: '#f03e3e', o: '#ff922b', k: '#2b1d1c', g: '#40c057', G: '#2b8a3e', b: '#a0703c' };
function mjTile(ctx, x, y, w, h, face) {
  x = R(x); y = R(y);
  roundRect(ctx, x + 1, y + 4, w, h + 2, 4, 'rgba(74,44,42,0.2)');
  roundRect(ctx, x - 1, y - 1, w + 2, h + 6, 4, PAL.ink);
  roundRect(ctx, x, y + 2, w, h + 3, 3, '#2fb380');           // green back
  roundRect(ctx, x, y + 2, w, h + 1, 3, '#f3e3c3');           // ivory edge
  roundRect(ctx, x, y, w, h, 3, '#fffaf0');                   // face
  ctx.fillStyle = '#ffffff'; ctx.fillRect(x + 3, y + 1, w - 6, 1);
  ctx.fillStyle = '#f1e6cf'; ctx.fillRect(x + 2, y + h - 2, w - 4, 1);
  const cx = x + (w >> 1), cy = y + (h >> 1);
  if (face === 'dots2') {
    const rr = Math.max(3, R(w * 0.24)), dy = R(h * 0.24);
    const dot = (yy, ring) => {
      ellipse(ctx, cx, yy, rr, rr, ring); ellipse(ctx, cx, yy, rr - 1, rr - 1, '#fffaf0');
      ellipse(ctx, cx, yy, Math.max(1, rr - 2), Math.max(1, rr - 2), ring);
      ellipse(ctx, cx, yy, Math.max(1, R(rr * 0.4)), Math.max(1, R(rr * 0.4)), '#f03e3e');
      ctx.fillStyle = '#fff'; ctx.fillRect(cx - R(rr * 0.5), yy - R(rr * 0.6), 1, 1);
    };
    dot(cy - dy, '#1c7ed6'); dot(cy + dy, '#2f9e44');
  } else {
    const k = Math.max(1, Math.floor((w - 4) / 10)), bw = 9 * k, bh = BIRD.length * k;
    const bx = cx - (bw >> 1) + k, by = cy - (bh >> 1);
    BIRD.forEach((row, yy) => { for (let xx = 0; xx < row.length; xx++) { const c = BIRD_C[row[xx]]; if (c) { ctx.fillStyle = c; ctx.fillRect(bx + xx * k, by + yy * k, k, k); } } });
  }
}
