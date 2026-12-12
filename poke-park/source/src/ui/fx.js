// Shared particle FX (pixel-crisp): bursts, pixel stars, hearts, sparkles, soft confetti, rings.
// Total particles capped at 300 (oldest dropped first), rings at 24. Sprites cached per colour.
import { PAL, mix } from './kit.js';
const COLS = [PAL.red, PAL.orange, PAL.yellow, PAL.green, PAL.blue, PAL.purple, PAL.pink];
const CONF = ['#ff8787', '#ffc078', '#ffe066', '#8ce99a', '#74c0fc', '#b197fc', '#faa2c1', '#63e6be'];
const MAXP = 300, MAXR = 24;
const R = Math.round;

function mk(w, h) {
  if (typeof document !== 'undefined') { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  return new OffscreenCanvas(w, h);
}
// tiny outlined sprites: '#' colour, 'w' white highlight
const SHAPES = {
  star: ['..#..', '.###.', '##w##', '.###.', '.#.#.'],
  heart: ['##.##', '#w###', '#####', '.###.', '..#..'],
  dot: ['.##.', '#w##', '####', '.##.'],
};
const scache = new Map();
function sprite(kind, col) {
  const key = kind + col;
  let c = scache.get(key);
  if (c) return c;
  const rows = SHAPES[kind], w = rows[0].length, h = rows.length;
  const on = (x, y) => x >= 0 && y >= 0 && x < w && y < h && rows[y][x] !== '.';
  c = mk(w + 2, h + 2);
  const g = c.getContext('2d');
  for (let y = -1; y <= h; y++) for (let x = -1; x <= w; x++) {
    if (on(x, y)) { g.fillStyle = rows[y][x] === 'w' ? '#ffffff' : col; g.fillRect(x + 1, y + 1, 1, 1); }
    else if (on(x - 1, y) || on(x + 1, y) || on(x, y - 1) || on(x, y + 1)) { g.fillStyle = PAL.ink; g.fillRect(x + 1, y + 1, 1, 1); }
  }
  scache.set(key, c);
  return c;
}

export class FX {
  constructor() { this.p = []; this.rings = []; }
  clear() { this.p.length = 0; this.rings.length = 0; }
  get count() { return this.p.length; }
  add(o) { if (this.p.length >= MAXP) this.p.shift(); this.p.push(o); }
  /** Colourful pixel burst (+ a few round dots). */
  burst(x, y, n = 24, cols = COLS, speed = 2.6) {
    n = Math.min(n, 120);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.283, v = speed * (0.35 + Math.random() * 0.85), c = cols[(Math.random() * cols.length) | 0];
      const k = Math.random() < 0.22 ? 'dot' : 'px';
      this.add({ k, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 0.7, g: 0.07, life: 0, max: 38 + Math.random() * 26, c, s: Math.random() < 0.4 ? 3 : 2 });
    }
  }
  /** Ring of outlined pixel stars. */
  stars(x, y, n = 8, speed = 2.4) {
    n = Math.min(n, 40);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.283 + Math.random() * 0.3, v = speed * (0.8 + Math.random() * 0.4);
      this.add({ k: 'star', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 0.9, g: 0.05, life: 0, max: 50 + Math.random() * 12, c: i % 3 === 2 ? '#fff3a6' : PAL.yellow });
    }
  }
  /** Floating hearts (rise & sway). */
  hearts(x, y, n = 5, cols = [PAL.pink, PAL.red, '#faa2c1']) {
    n = Math.min(n, 30);
    for (let i = 0; i < n; i++) this.add({ k: 'heart', x: x + (Math.random() - 0.5) * 20, y, vx: (Math.random() - 0.5) * 0.8, vy: -0.8 - Math.random() * 0.9, g: -0.004, life: -i * 3, max: 60 + Math.random() * 20, c: cols[i % cols.length], ph: Math.random() * 6 });
  }
  /** Twinkles around a point. */
  sparkle(x, y, n = 3, spread = 12) {
    n = Math.min(n, 40);
    for (let i = 0; i < n; i++) this.add({ k: 'spk', x: x + (Math.random() - 0.5) * spread * 2, y: y + (Math.random() - 0.5) * spread * 2, vx: 0, vy: -0.12, g: 0, life: -i * 3, max: 28, c: Math.random() < 0.5 ? '#ffffff' : '#fff3a6' });
  }
  /** Soft paper confetti falling from the top across width W. */
  confetti(W, n = 70) {
    n = Math.min(n, 160);
    for (let i = 0; i < n; i++) {
      const c = CONF[i % CONF.length];
      this.add({ k: Math.random() < 0.12 ? 'heart' : 'conf', x: Math.random() * W, y: -10 - Math.random() * 160, vx: (Math.random() - 0.5) * 0.5, vy: 0.5 + Math.random() * 0.7, g: 0.003, life: 0, max: 460, c, c2: mix(c, '#7a3f3a', 0.25), ph: Math.random() * 6.3, sp: 0.08 + Math.random() * 0.1 });
    }
  }
  ring(x, y, r1, col = PAL.white, life = 22) { if (this.rings.length >= MAXR) this.rings.shift(); this.rings.push({ x, y, r1, t: 0, life, col }); }
  update(dt) {
    for (const p of this.p) {
      p.life += dt; if (p.life < 0) continue;
      p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= Math.pow(0.97, dt);
      if (p.k === 'conf') { p.ph += p.sp * dt; p.x += Math.sin(p.ph * 0.7) * 0.35 * dt; if (p.vy > 1.1) p.vy = 1.1; }
      else if (p.k === 'heart') { p.ph = (p.ph || 0) + 0.08 * dt; p.x += Math.sin(p.ph) * 0.3 * dt; if (p.vy > 1) p.vy = 1; }
    }
    this.p = this.p.filter((p) => p.life < p.max && p.y < 3000 && p.y > -400);
    for (const r of this.rings) r.t += dt;
    this.rings = this.rings.filter((r) => r.t < r.life);
  }
  draw(ctx) {
    for (const r of this.rings) {
      const k = r.t / r.life, rad = 4 + (r.r1 - 4) * (1 - (1 - k) ** 3);
      ctx.fillStyle = r.col; ctx.globalAlpha = Math.max(0, 1 - k);
      const n = Math.max(12, (rad * 1.4) | 0), s = k < 0.5 ? 2 : 1;
      for (let i = 0; i < n; i++) { const a = (i / n) * 6.283; ctx.fillRect(R(r.x + Math.cos(a) * rad), R(r.y + Math.sin(a) * rad), s, s); }
    }
    ctx.globalAlpha = 1;
    for (const p of this.p) {
      if (p.life < 0) continue;
      const k = p.life / p.max;
      if (k > 0.78 && ((p.life | 0) % 4) < 2) continue; // blink out
      const x = R(p.x), y = R(p.y);
      switch (p.k) {
        case 'px':
          ctx.fillStyle = p.c; ctx.fillRect(x, y, p.s, p.s);
          if (p.s > 2) { ctx.fillStyle = '#fff'; ctx.fillRect(x, y, 1, 1); }
          break;
        case 'dot': ctx.drawImage(sprite('dot', p.c), x - 3, y - 3); break;
        case 'star': ctx.drawImage(sprite('star', p.c), x - 3, y - 3); break;
        case 'heart': ctx.drawImage(sprite('heart', p.c), x - 3, y - 3); break;
        case 'conf': {
          const w = R(Math.abs(Math.cos(p.ph)) * 3) + 1, front = Math.cos(p.ph) > 0;
          ctx.fillStyle = front ? p.c : p.c2; ctx.fillRect(x - (w >> 1), y, w, 4);
          if (front && w > 2) { ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.fillRect(x - (w >> 1), y, 1, 1); }
          break;
        }
        case 'spk': {
          const s = k < 0.3 ? 1 : k < 0.7 ? 3 : 2;
          ctx.fillStyle = p.c; ctx.fillRect(x - s, y, s * 2 + 1, 1); ctx.fillRect(x, y - s, 1, s * 2 + 1);
          if (s > 1) { ctx.fillStyle = '#fff'; ctx.fillRect(x, y, 1, 1); }
          break;
        }
      }
    }
  }
}
