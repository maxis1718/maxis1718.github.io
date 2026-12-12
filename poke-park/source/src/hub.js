// Hub: the park map — big title + four big tiles (2x2). Tap = squish + voice + go.
// Decor: Pokémon friends on the hills (tap one -> it hops and says its name).
import { drawBg, drawTile, PAL, drawStar, drawIcon, drawBall, roundRect, shade, tint, mix } from './ui/kit.js';
import { drawText, measure } from './ui/text.js';
import { prepare, pixelSprite } from './core/poke.js';
import { FX } from './ui/fx.js';

const TILES = [
  { key: 'color', label: '塗顏色', color: 'peach', voice: 'menu_color' },
  { key: 'balls', label: '彩色球', color: 'sky', voice: 'menu_balls' },
  { key: 'memory', label: '翻翻卡', color: 'mint', voice: 'menu_memory' },
  { key: 'guess', label: '我是誰', color: 'lavender', voice: 'menu_guess' },
];
const TITLE = '寶可夢遊樂園';
const TITLE_COLS = ['#ff6b6b', '#ffa94d', '#fcc419', '#51cf66', '#4dabf7', '#b197fc'];
const FRIENDS = [393, 702, 235, 133, 39];
const R = Math.round;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ease = (k) => k * k * (3 - 2 * k);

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

export class Hub {
  constructor(app) {
    this.app = app; this.fx = new FX(); this.press = [0, 0, 0, 0]; this.down = -1; this.leaving = -1; this.t = 0;
    this.rects = []; this.friends = []; this.went = false;
  }
  enter() {
    const a = this.app;
    a.bgm('park');
    a.preload(TILES.map((t) => t.voice).concat(['hello']));
  }
  exit() {}
  resize(W, H) {
    const a = this.app, CW = a.CW, x0 = a.x0;
    const gap = clamp(R(CW * 0.045), 8, 14);
    const tw = Math.floor((CW - gap * 3) / 2);
    const bottom = clamp(R(H * 0.05), 8, 40);
    let sc = CW >= 236 ? 3 : 2;
    let titleH = 14 * sc + 6;
    let avail = H - a.safeTop - titleH - 10 - bottom;
    let th = Math.min(R(tw * 1.16), Math.floor((avail - gap) / 2));
    if (th < tw * 0.98 && sc === 3) { sc = 2; titleH = 14 * sc + 6; avail = H - a.safeTop - titleH - 10 - bottom; th = Math.min(R(tw * 1.16), Math.floor((avail - gap) / 2)); }
    th = Math.max(70, th);
    const G = titleH + 10 + th * 2 + gap;
    const top = a.safeTop + Math.max(0, R((H - a.safeTop - bottom - G) * 0.42)) - (sc === 3 ? 0 : 6);
    this.sc = sc;
    this.titleY = Math.max(a.safeTop - (sc === 3 ? 0 : 8), top);
    const gy = this.titleY + titleH + 10;
    this.rects = TILES.map((t, i) => ({ x: x0 + gap + (i % 2) * (tw + gap), y: gy + ((i / 2) | 0) * (th + gap), w: tw, h: th }));
    // icon window inside a tile (approximation of drawTile's inner rect minus label)
    const iw = tw - 12, ih = th - 5 - 12 - 30;
    this.Ns = clamp(Math.min(iw - 14, ih - 6), 28, 80) & ~1;
    this.Nc = clamp(R(Math.min((iw - 16) * 0.42, ih * 0.62) - 8), 16, 48);
    for (const id of [25, 4]) prepare(id, [this.Ns]);
    prepare(393, [this.Nc]);
    // friends on the hill below the tiles (only where there is room)
    const tilesBottom = gy + th * 2 + gap;
    const room = H - tilesBottom;
    this.friends = [];
    const FN = clamp(R(Math.min(room * 0.5, CW * 0.15)), 24, 44);
    this.FN = FN;
    const slots = [];
    if (room >= FN + 14) {
      const n = CW >= 260 ? 3 : 2;
      for (let i = 0; i < n; i++) slots.push({ x: x0 + R(CW * ((i + 0.5) / n + (i - (n - 1) / 2) * 0.04)), y: tilesBottom + R(room * 0.5 + FN * 0.4) });
    }
    const nBottom = slots.length;
    if (W - CW >= 160) { // landscape / wide: friends on both sides
      const sw = (W - CW) / 2;
      slots.push({ x: R(sw * 0.45), y: R(H * 0.9) }, { x: W - R(sw * 0.45), y: R(H * 0.9) }, { x: R(sw * 0.78), y: R(H * 0.82) }, { x: W - R(sw * 0.8), y: R(H * 0.83) });
    }
    if (W - CW >= 160 && !nBottom) this.FN = 40;
    slots.forEach((s, i) => { const id = FRIENDS[i % FRIENDS.length]; prepare(id, [this.FN]); this.friends.push({ id, x: s.x, y: Math.min(H - 4, s.y), hop: 0, ph: i * 1.7, flip: i % 2 === 1 }); });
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
        this.down = this.hit(e.x, e.y); this.downId = e.id;
        if (this.down >= 0) { a.sfx('pick'); const r = this.rects[this.down]; this.fx.sparkle(e.x, e.y, 3, 8); this.fx.ring(e.x, e.y, 14, '#ffffff', 16); }
        else {
          const f = this.hitFriend(e.x, e.y);
          if (f >= 0 && this.friends[f].hop <= 0) {
            const fr = this.friends[f]; fr.hop = 1; a.sfx('pop'); a.say('p:' + fr.id);
            this.fx.hearts(fr.x, fr.y - this.FN, 3);
          } else this.fx.sparkle(e.x, e.y, 2, 6);
        }
      }
      if (e.t === 'up' && this.down >= 0 && e.id !== this.downId) continue;
      if (e.t === 'up' && this.down >= 0) {
        const i = this.hit(e.x, e.y);
        if (i === this.down) {
          this.leaving = i; this.leaveT = 0;
          const r = this.rects[i];
          this.fx.burst(r.x + r.w / 2, r.y + r.h / 2, 30); this.fx.stars(r.x + r.w / 2, r.y + r.h / 2, 8);
          this.fx.ring(r.x + r.w / 2, r.y + r.h / 2, Math.max(r.w, r.h) * 0.7, '#fff7c2', 24);
          a.sfx('select'); a.say(TILES[i].voice);
        }
        this.down = -1;
      }
      if (e.t === 'cancel' && e.id === this.downId) this.down = -1;
    }
    for (let i = 0; i < 4; i++) { const target = i === this.down || i === this.leaving ? 1 : 0; this.press[i] += (target - this.press[i]) * Math.min(1, 0.45 * dt); }
    for (const f of this.friends) if (f.hop > 0) f.hop = Math.max(0, f.hop - dt / 40);
    if (this.leaving >= 0) {
      this.leaveT += dt;
      if (this.leaveT > 22 && !this.went) {
        this.went = true;
        const k = TILES[this.leaving].key;
        if (k === 'guess') { this.app.openGuessGame(); setTimeout(() => { this.leaving = -1; this.went = false; }, 1500); }
        else this.app.go(k);
      }
    }
    // ambient sparkles on tiles + title
    if (((this.t / 34) | 0) !== (((this.t - dt) / 34) | 0) && this.rects.length) {
      const r = this.rects[(Math.random() * 4) | 0];
      this.fx.sparkle(r.x + 8 + Math.random() * (r.w - 16), r.y + 8 + Math.random() * r.h * 0.6, 1, 2);
    }
    if (((this.t / 70) | 0) !== (((this.t - dt) / 70) | 0) && this.tw) {
      this.fx.sparkle(this.app.W / 2 + (Math.random() - 0.5) * this.tw, this.titleY + Math.random() * 14 * this.sc, 1, 2);
    }
    this.fx.update(dt);
  }
  draw(ctx) {
    const a = this.app, t = this.t;
    drawBg(ctx, a.W, a.H, a.t, 'park');
    this.drawTitle(ctx, t);
    for (const f of this.friends) this.drawFriend(ctx, f, t);
    TILES.forEach((tile, i) => {
      const r = this.rects[i];
      const bob = this.leaving === i || this.press[i] > 0.1 ? 0 : R(Math.sin(t / 34 + i * 1.6) * 1.5);
      const col = PAL[tile.color];
      const inner = drawTile(ctx, r.x, r.y + bob, r.w, r.h, { color: col, press: this.press[i], hl: this.leaving === i });
      // icon window (inset)
      const lh = 30;
      const wx = inner.x, wy = inner.y, ww = inner.w, wh = inner.h - lh;
      roundRect(ctx, wx, wy, ww, wh, 6, shade(col, 0.22));
      roundRect(ctx, wx, wy + 1, ww, wh - 1, 6, tint(col, 0.55));
      roundRect(ctx, wx + 1, wy + 2, ww - 2, wh - 3, 5, tint(col, 0.72));
      ctx.save(); ctx.beginPath(); ctx.rect(wx + 1, wy + 1, ww - 2, wh - 2); ctx.clip();
      this.drawIcon(ctx, tile.key, { x: wx, y: wy, w: ww, h: wh }, t + i * 37, col);
      ctx.restore();
      drawText(ctx, tile.label, R(inner.x + inner.w / 2), inner.y + inner.h - lh + 4, { scale: 2, align: 'center', color: PAL.white, outline: PAL.ink, shadow: shade(col, 0.35) });
    });
    this.fx.draw(ctx);
  }
  drawTitle(ctx, t) {
    const sc = this.sc, a = this.app;
    const w = measure(TITLE, sc); this.tw = w;
    let x = R(a.W / 2 - w / 2), i = 0;
    for (const ch of TITLE) {
      const ph = t / 14 - i * 0.75;
      const dy = R(Math.sin(ph) * 2 * (sc / 3 + 0.4));
      drawText(ctx, ch, x, this.titleY + dy, { scale: sc, color: TITLE_COLS[i % TITLE_COLS.length], outline: PAL.ink, shadow: '#b0806a' });
      x += measure(ch, sc); i++;
    }
    // little stars at both ends
    const s1 = Math.sin(t / 20) > 0 ? 1 : 0;
    if (w + 24 > a.CW) return;
    drawStar(ctx, R(a.W / 2 - w / 2) - 7, this.titleY + 4 * sc - s1, 0.6);
    drawStar(ctx, R(a.W / 2 + w / 2) + 6, this.titleY + 9 * sc + s1, 0.6, '#ffc9de');
  }
  drawFriend(ctx, f, t) {
    const s = pixelSprite(f.id, this.FN);
    if (!s) return;
    const hop = f.hop > 0 ? Math.sin(f.hop * Math.PI) * 14 : Math.max(0, Math.sin(t / 26 + f.ph)) * (((t / 26 + f.ph) / 6.28 | 0) % 3 === 0 ? 3 : 0);
    const x = R(f.x - s.w / 2), y = R(f.y - s.h - hop);
    // shadow
    const sw = R(s.w * 0.6 - hop * 0.6);
    ctx.fillStyle = 'rgba(40,90,50,0.22)'; ctx.fillRect(R(f.x - sw / 2), R(f.y) - 2, sw, 3); ctx.fillRect(R(f.x - sw / 2) + 2, R(f.y) - 3, sw - 4, 5);
    if (f.flip) { ctx.save(); ctx.translate(x + s.w, y); ctx.scale(-1, 1); ctx.drawImage(s.img, 0, 0); ctx.restore(); }
    else ctx.drawImage(s.img, x, y);
  }
  drawIcon(ctx, key, r, t, col) {
    const cx = R(r.x + r.w / 2), cy = R(r.y + r.h / 2);
    if (key === 'color') {
      const N = this.Ns, s = pixelSprite(25, N);
      // paint splats in the corners
      splat(ctx, r.x + 9, r.y + r.h - 10, 4, '#ff8787'); splat(ctx, r.x + r.w - 10, r.y + 10, 3, '#74c0fc'); splat(ctx, r.x + r.w - 14, r.y + r.h - 8, 2, '#8ce99a');
      if (!s) return;
      const P = 260, ph = t % P;
      const k = ph < 30 ? 0 : ph < 170 ? ease((ph - 30) / 140) : 1;
      const x0 = cx - (s.w >> 1), y0 = cy - (s.h >> 1) + R(Math.sin(t / 22) * 1);
      const la = lineArt(s, 25 + ':' + N);
      ctx.drawImage(la, x0, y0);
      const cw = R(s.w * k);
      if (cw > 0) ctx.drawImage(s.img, 0, 0, cw, s.h, x0, y0, cw, s.h);
      if (ph >= 170 && ph < 240 && ((t / 8) | 0) % 2 === 0) { drawStar(ctx, x0 + s.w - 4, y0 + 4, 0.6); drawStar(ctx, x0 + 6, y0 + s.h - 10, 0.6, '#ffc9de'); }
      if (ph >= 30 && ph < 175) {
        // brush rides along the wipe edge
        const by = y0 + R(s.h * (0.3 + 0.4 * (0.5 + 0.5 * Math.sin(t / 6))));
        drawIcon(ctx, 'brush', x0 + cw + 6, by - 6, PAL.brown, 2);
      }
      if (ph > 240) { // fade back to blank page
        ctx.globalAlpha = (ph - 240) / 20; ctx.drawImage(la, x0, y0); ctx.globalAlpha = 1;
      }
    } else if (key === 'balls') {
      const floor = r.y + r.h - 9;
      ctx.fillStyle = tint(col, 0.35); ctx.fillRect(r.x + 1, floor + 1, r.w - 2, r.h);
      ctx.fillStyle = tint(col, 0.15); ctx.fillRect(r.x + 1, floor + 1, r.w - 2, 1);
      const cols = ['#ff6b6b', '#fcc419', '#4dabf7', '#51cf66', '#f783ac'];
      const n = r.w > 100 ? 4 : 3, br = clamp(R(r.w / (n * 3.2)), 6, 12);
      for (let i = 0; i < n; i++) {
        const per = 52 + i * 9, ph = ((t + i * 23) % per) / per;    // 0..1 bounce cycle
        const hgt = Math.min(r.h - br * 2 - 14, 46) * (1 - i * 0.12);
        const y = 4 * ph * (1 - ph);                                   // parabola
        const sq = ph < 0.08 || ph > 0.92 ? 0.8 : 1;
        const bx = R(r.x + r.w * ((i + 0.5) / n)), by = R(floor - br * sq - y * hgt);
        const shw = R(br * (1.2 - y * 0.6));
        ellipse(ctx, bx, floor + 1, shw, 1, shade(col, 0.18 + (1 - y) * 0.1));
        drawBall(ctx, bx, by, br, cols[i % cols.length], sq);
      }
    } else if (key === 'memory') {
      const ch = clamp(r.h - 14, 24, 76), cw = R(Math.min(ch * 0.74, (r.w - 18) / 2));
      const gapc = R(cw * 0.22);
      const lx = cx - R(cw / 2 + gapc / 2) - R(cw / 2), rx = cx + R(gapc / 2);
      card(ctx, lx, cy - (ch >> 1), cw, ch, 1, null, t, col);
      // right card flips: back 80f -> flip 16f -> front 90f -> flip 16f
      const P = 202, ph = (t * 1) % P;
      let sx, front;
      if (ph < 80) { sx = 1; front = false; } else if (ph < 96) { const k = (ph - 80) / 16; sx = Math.abs(Math.cos(k * Math.PI)); front = k > 0.5; }
      else if (ph < 186) { sx = 1; front = true; } else { const k = (ph - 186) / 16; sx = Math.abs(Math.cos(k * Math.PI)); front = k <= 0.5; }
      const lift = ph >= 80 && ph < 96 || ph >= 186 ? 3 : 0;
      card(ctx, rx, cy - (ch >> 1) - lift, cw, ch, sx, front ? pixelSprite(393, this.Nc) : null, t, col, front);
      if (front && ph < 120 && ((t / 6) | 0) % 2) drawStar(ctx, rx + cw - 2, cy - (ch >> 1) - 2, 0.6);
    } else if (key === 'guess') {
      const s = pixelSprite(4, this.Ns);
      // spotlight
      const sr = R(Math.min(r.w, r.h) * 0.42);
      ellipse(ctx, cx, cy + 2, sr + 3, R(sr * 0.95) + 3, tint(col, 0.85));
      ellipse(ctx, cx, cy + 2, sr, R(sr * 0.95), '#ffffff');
      ellipse(ctx, cx, r.y + r.h - 8, R(sr * 0.8), 3, mix(col, '#7a3f3a', 0.15));
      if (s) {
        const P = 220, ph = t % P;
        const jump = ph > 190 ? Math.sin(((ph - 190) / 30) * Math.PI) * 6 : 0;
        const x0 = cx - (s.w >> 1), y0 = R(cy - (s.h >> 1) + 2 - jump + Math.sin(t / 18) * 1);
        if (ph > 190) ctx.drawImage(s.rim, x0 - 1, y0 - 1);
        ctx.drawImage(s.sil, x0, y0);
      }
      const qy = R(r.y + 6 + Math.abs(Math.sin(t / 16)) * -4 + 4);
      drawText(ctx, '?', R(r.x + r.w - 14), qy, { scale: 2, align: 'center', color: '#ffd43b', outline: PAL.ink });
      drawText(ctx, '?', R(r.x + 12), R(r.y + r.h * 0.42 + Math.sin(t / 13) * 2), { scale: 1, align: 'center', color: '#ffffff', outline: PAL.ink });
    }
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
