// 泡泡 — two modes. Entering ALWAYS starts 點點消 (tap) — playtest: she picked 轉珠 from the big menu and got stuck.
//   tap   (點點消): tap a same-colour group to pop it          -> ./bubbles/tap.js
//   swipe (轉珠)  : drag an orb around, line up 3+ for combos   -> ./bubbles/swipe.js
// 轉珠 is only reachable through a small mode toggle at the top right (next to SOUND, far from HOME).
// The old two-tile picker (picTap / picSwipe) is kept only for the toggle's look; it is no longer shown.
import { drawBg, drawTile, drawPanel, PAL } from '../ui/kit.js';
import { FX } from '../ui/fx.js';
import { prepare, pixelSprite } from '../core/poke.js';
import { bubbleArt, dotArt, faceN } from './bubbles/art.js';
import { TapMode } from './bubbles/tap.js';
import { SwipeMode } from './bubbles/swipe.js';

const R = Math.round;
const MODES = { tap: TapMode, swipe: SwipeMode };

export class BubbleGame {
  constructor(app) {
    this.app = app; this.fx = new FX(); this.t = 0;
    const m = app.store.get('bubbles.mode');
    this.last = MODES[m] ? m : 'tap';
    this.mode = null; this.modeName = null; this.press = { tap: 0, swipe: 0, sw: 0 }; this.picked = null;
    this.sw = { x: 0, y: 4, w: 26, h: 26 };
    this.tiles = {};
  }
  enter() {
    this.app.bgm('balls');
    for (const id of [25, 7, 1, 4]) prepare(id, [24]).catch(() => {});
    this.start('tap', true);
  }
  exit() { if (this.mode) this.mode.exit(); }
  resize(W, H) {
    this.layout();
    if (this.mode) this.mode.resize(W, H);
  }
  layout() {
    const a = this.app, W = a.W, H = a.H, land = W > H * 1.05;
    // mode toggle: top right, just left of SOUND (HOME is top-left -> ≥ 60 px apart on every screen)
    this.sw.x = W - 30 - 10 - this.sw.w;
    const top = a.safeTop + 8;
    if (land) {
      const s = Math.min(R((W - 60) / 2), H - top - 30, 240);
      const gap = Math.max(20, R(s * 0.15));
      const x0 = R((W - s * 2 - gap) / 2), y = top + R((H - top - s) / 2) - 6;
      this.tiles.tap = { x: x0, y, w: s, h: s };
      this.tiles.swipe = { x: x0 + s + gap, y, w: s, h: s };
    } else {
      const s = Math.min(W - 60, R((H - top - 50) / 2), 220);
      const gap = Math.max(18, R(s * 0.12));
      const y0 = top + R((H - top - s * 2 - gap) / 2), x = R((W - s) / 2);
      this.tiles.tap = { x, y: y0, w: s, h: s };
      this.tiles.swipe = { x, y: y0 + s + gap, w: s, h: s };
    }
  }
  start(name, silent) {
    if (this.mode) this.mode.exit();
    this.fx.clear();
    if (!silent) this.app.sfx('whoosh');
    this.app.store.set('bubbles.mode', name);
    this.last = name;
    this.mode = new MODES[name](this.app);
    this.modeName = name;
    this.mode.resize && this.mode.resize(this.app.W, this.app.H);
    this.mode.enter();
  }
  toMenu() {
    if (this.mode) this.mode.exit();
    this.mode = null; this.modeName = null; this.picked = null;
    this.fx.clear();
    this.app.sfx('whoosh');
  }
  update(dt, events) {
    this.t += dt;
    if (!this.tiles.tap) this.layout();
    for (const k in this.press) this.press[k] = Math.max(0, this.press[k] - dt / 8);
    if (this.mode) {
      const s = this.sw, pass = [];
      for (const e of events) {
        if (e.t === 'down' && e.x >= s.x - 3 && e.x <= s.x + s.w + 3 && e.y >= s.y - 4 && e.y <= s.y + s.h + 4) { this.press.sw = 1; this.app.sfx('tap'); this.start(this.modeName === 'tap' ? 'swipe' : 'tap'); return; }
        pass.push(e);
      }
      this.mode.update(dt, pass);
      return;
    }
    // menu
    if (this.picked) {
      this.picked.t += dt;
      if (this.picked.t > 16) { const n = this.picked.name; this.picked = null; this.start(n); return; }
    } else for (const e of events) {
      if (e.t !== 'down') continue;
      for (const n of ['tap', 'swipe']) {
        const q = this.tiles[n];
        if (e.x >= q.x - 8 && e.x <= q.x + q.w + 8 && e.y >= q.y - 8 && e.y <= q.y + q.h + 8) {
          this.press[n] = 1; this.picked = { name: n, t: 0 };
          this.app.sfx('select');
          this.fx.stars(q.x + q.w / 2, q.y + q.h / 2, 10, 2.4);
          break;
        }
      }
      if (this.picked) break;
    }
    this.fx.update(dt);
  }
  draw(ctx) {
    const a = this.app;
    if (this.mode) { this.mode.draw(ctx); this.drawSwitch(ctx); return; }
    drawBg(ctx, a.W, a.H, a.t, 'paint');
    for (const n of ['tap', 'swipe']) {
      const q = this.tiles[n];
      if (!q) continue;
      const bob = n === this.last ? R(Math.sin(this.t * 0.08) * 3) : 0;
      const hl = n === this.last && ((this.t / 24) | 0) % 2 === 0;
      const ir = drawTile(ctx, q.x, q.y + bob, q.w, q.h, { color: n === 'tap' ? '#d0ebff' : '#ffe3f1', press: this.press[n], hl });
      if (n === 'tap') this.picTap(ctx, ir); else this.picSwipe(ctx, ir);
    }
    this.fx.draw(ctx);
  }
  orbArt(col, r) {
    const face = { yellow: 25, blue: 7, green: 1, red: 4 }[col], key = face + ':' + faceN(r);
    if (!pixelSprite(face, faceN(r)) && !(this.req || (this.req = new Set())).has(key)) { this.req.add(key); prepare(face, [faceN(r)]).catch(() => {}); }
    return bubbleArt(col, r, face).c;
  }
  // picture: a yellow cluster that swells and pops under a tapping finger, then comes back
  picTap(ctx, ir) {
    const r = Math.max(8, R(Math.min(ir.w, ir.h) / 7.5)), d = r * 2 + 2;
    const cx = ir.x + ir.w / 2, cy = ir.y + ir.h / 2 + R(d * 0.3);
    const cells = [[-1, 0, 'blue'], [0, 0, 'yellow'], [1, 0, 'yellow'], [-1, 1, 'blue'], [0, 1, 'yellow'], [1, 1, 'green'], [0, -1, 'yellow'], [-1, -1, 'green'], [1, -1, 'blue']];
    const k = (this.t % 130) / 130, popped = k > 0.5 && k < 0.8;
    for (const [i, j, col] of cells) {
      let sc = 1;
      if (col === 'yellow') { if (popped) continue; if (k > 0.36 && k <= 0.5) sc = 1.14; }
      const art = this.orbArt(col, r), S = R(art.width * sc);
      ctx.drawImage(art, R(cx + i * d - S / 2), R(cy + (j - 0.5) * d - S / 2), S, S);
    }
    if (popped) for (let i = 0; i < 10; i++) { const ang = i * 0.63 + k * 3, rr = r * (1.2 + (k - 0.5) * 5); ctx.fillStyle = i % 2 ? PAL.yellow : '#fff'; ctx.fillRect(R(cx + Math.cos(ang) * rr), R(cy - d * 0.5 + Math.sin(ang) * rr), 3, 3); }
    // finger dot comes down and taps
    const fr = Math.max(5, R(r * 0.65)), fy = R(cy - d * 1.5 + (k < 0.36 ? -r * (1 - k / 0.36) : 0));
    if (k < 0.55) {
      for (let i = 0; i < 28; i++) { const ang = (i / 28) * 6.283; ctx.fillStyle = PAL.ink; ctx.fillRect(R(cx + Math.cos(ang) * (fr + 1)) - 1, R(fy + Math.sin(ang) * (fr + 1)) - 1, 3, 3); }
      for (let i = 0; i < 28; i++) { const ang = (i / 28) * 6.283; ctx.fillStyle = '#ffffff'; ctx.fillRect(R(cx + Math.cos(ang) * (fr + 1)), R(fy + Math.sin(ang) * (fr + 1)), 1, 1); }
    }
  }
  // picture: 3x3 orb board, one orb lifted and sliding along a dotted path
  picSwipe(ctx, ir) {
    const r = Math.max(8, R(Math.min(ir.w, ir.h) / 8)), d = r * 2 + 4;
    const cx = ir.x + ir.w / 2, cy = ir.y + ir.h / 2;
    const grid = [['red', 'blue', 'red'], [null, 'green', 'blue'], ['blue', 'green', 'red']];
    const k = (this.t % 150) / 150, p = Math.min(1, Math.max(0, (k - 0.1) * 1.6));
    const e = p * p * (3 - 2 * p);
    // dotted path under the middle row
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    for (let j = 0; j <= 10; j++) ctx.fillRect(R(cx - d + (2 * d * j) / 10) - 1, R(cy) - 1, 3, 3);
    // the middle row shuffles left as the held orb passes
    for (let rr = 0; rr < 3; rr++) for (let cc = 0; cc < 3; cc++) {
      const col = grid[rr][cc];
      if (!col) continue;
      let x = cx + (cc - 1) * d;
      if (rr === 1) { const passed = e * 2 > cc - 0.5 ? 1 : 0; x -= passed * d; }
      const art = this.orbArt(col, r);
      ctx.drawImage(art, R(x - art.width / 2), R(cy + (rr - 1) * d - art.height / 2));
    }
    const art = this.orbArt('yellow', r), S = R(art.width * 1.2);
    const x = cx - d + 2 * d * e, y = cy - 3;
    ctx.fillStyle = 'rgba(74,44,42,0.18)'; ctx.fillRect(R(x - S * 0.35), R(y + S * 0.55), R(S * 0.7), 2);
    ctx.drawImage(art, R(x - S / 2), R(y - S / 2), S, S);
  }
  drawSwitch(ctx) {
    const s = this.sw, p = this.press.sw ? 1 : 0;
    drawPanel(ctx, s.x, s.y + p, s.w, s.h - p, { color: PAL.white, r: 6, shadow: true });
    const a = this.modeName === 'tap' ? 'yellow' : 'pink', b = this.modeName === 'tap' ? 'pink' : 'yellow';
    ctx.drawImage(dotArt(4, true, a), s.x + 4, s.y + 4 + p);
    ctx.drawImage(dotArt(4, true, 'blue'), s.x + 13, s.y + 4 + p);
    ctx.drawImage(dotArt(4, true, 'green'), s.x + 4, s.y + 13 + p);
    ctx.drawImage(dotArt(4, true, b), s.x + 13, s.y + 13 + p);
  }
}
