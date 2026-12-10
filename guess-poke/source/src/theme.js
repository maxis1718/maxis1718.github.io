// Per-round backdrop theme, chosen from the answer's colour: a soft tinted glow + themed ambient particles
// (bubbles, leaves, snow, hearts, sparks, stars). Crossfades between rounds. Drawn over the base background.
const THEMES = {
  red:    { top: '#ff8a4a', bot: '#5a1e3c', p: 'spark', pc: ['#ffd27a', '#ff9a5a'] },
  blue:   { top: '#3aa8f0', bot: '#0c2a66', p: 'bubble', pc: ['#bfeaff', '#7fd0ff'] },
  green:  { top: '#5fd06a', bot: '#123d2a', p: 'leaf', pc: ['#9ff08a', '#5fc85a'] },
  yellow: { top: '#ffe066', bot: '#5a3a14', p: 'spark', pc: ['#fff6b0', '#ffd84a'] },
  pink:   { top: '#ff9ad0', bot: '#4a1e52', p: 'heart', pc: ['#ffc8e6', '#ff7eb6'] },
  purple: { top: '#b48aff', bot: '#1a1048', p: 'star', pc: ['#e6d8ff', '#c49bff'] },
  white:  { top: '#d8ecff', bot: '#24386a', p: 'snow', pc: ['#ffffff', '#dceeff'] },
  brown:  { top: '#e0a060', bot: '#3a2412', p: 'leaf', pc: ['#ffc070', '#d88a3a'] },
  black:  { top: '#8090c8', bot: '#0c1230', p: 'star', pc: ['#ffffff', '#c8d8ff'] },
  gray:   { top: '#a0b0d0', bot: '#18223e', p: 'snow', pc: ['#e8f0ff', '#b8c8e8'] },
};
const cache = new Map();
function glow(name, W, H) {
  const k = name + W + 'x' + H;
  if (cache.has(k)) return cache.get(k);
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d'), th = THEMES[name];
  // vertical wash: deep tone at the top, the theme's bright colour glowing up from the card area
  const gr = g.createLinearGradient(0, 0, 0, H);
  gr.addColorStop(0, th.bot); gr.addColorStop(0.45, th.bot); gr.addColorStop(1, th.top);
  g.fillStyle = gr; g.fillRect(0, 0, W, H);
  // ordered dither so the gradient reads as pixel art, not a smooth blur
  const d = g.getImageData(0, 0, W, H), a = d.data;
  const B = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = (y * W + x) * 4, th2 = (B[(y & 3) * 4 + (x & 3)] - 7.5) * 3;
    for (let ch = 0; ch < 3; ch++) a[i + ch] = Math.max(0, Math.min(255, Math.round((a[i + ch] + th2) / 24) * 24));
  }
  g.putImageData(d, 0, 0);
  cache.set(k, c);
  if (cache.size > 24) cache.delete(cache.keys().next().value);
  return c;
}
let cur = null, prev = null, fade = 1, lastT = 0;
const hash = (i) => { let x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
function particles(ctx, name, W, H, t, alpha) {
  const th = THEMES[name]; const N = 30;
  ctx.globalAlpha = alpha;
  for (let i = 0; i < N; i++) {
    const r1 = hash(i), r2 = hash(i + 50), r3 = hash(i + 99);
    const sp = 0.15 + r2 * 0.35, col = th.pc[i % 2];
    let x, y;
    const fall = th.p === 'leaf' || th.p === 'snow' || th.p === 'heart' && false;
    if (th.p === 'bubble' || th.p === 'spark' || th.p === 'heart') { y = H - ((t * sp + r1 * H * 3) % (H + 20)); x = r3 * W + Math.sin(t / 40 + i) * 6; }
    else if (fall) { y = ((t * sp + r1 * H * 3) % (H + 20)) - 10; x = r3 * W + Math.sin(t / 50 + i * 2) * 10; }
    else { x = r3 * W; y = r1 * H * 0.7; } // stars twinkle in place
    x = Math.round(x); y = Math.round(y);
    ctx.fillStyle = col;
    switch (th.p) {
      case 'bubble': ctx.fillRect(x - 1, y - 2, 3, 1); ctx.fillRect(x - 1, y + 2, 3, 1); ctx.fillRect(x - 2, y - 1, 1, 3); ctx.fillRect(x + 2, y - 1, 1, 3); ctx.fillStyle = '#ffffff'; ctx.fillRect(x - 1, y - 1, 1, 1); break;
      case 'leaf': ctx.fillRect(x, y, 3, 2); ctx.fillRect(x + 1, y - 1, 2, 1); break;
      case 'snow': ctx.fillRect(x, y, 2, 2); break;
      case 'heart': ctx.fillRect(x - 2, y - 1, 2, 2); ctx.fillRect(x + 1, y - 1, 2, 2); ctx.fillRect(x - 1, y, 3, 2); ctx.fillRect(x, y + 2, 1, 1); break;
      case 'spark': if (((t / 6 + i) | 0) % 3) { ctx.fillRect(x, y, 1, 1); } else { ctx.fillRect(x - 1, y, 3, 1); ctx.fillRect(x, y - 1, 1, 3); } break;
      case 'star': { const k = Math.sin(t / 25 + i * 1.7); if (k > 0.3) { ctx.fillRect(x - 1, y, 3, 1); ctx.fillRect(x, y - 1, 1, 3); } else if (k > -0.4) ctx.fillRect(x, y, 1, 1); break; }
    }
  }
  ctx.globalAlpha = 1;
}
export function drawTheme(ctx, W, H, t, color) {
  const name = THEMES[color] ? color : 'blue';
  if (name !== cur) { prev = cur; cur = name; fade = 0; }
  fade = Math.min(1, fade + Math.max(0, t - lastT) / 45); lastT = t;
  if (prev && fade < 1) { ctx.globalAlpha = 0.55 * (1 - fade); ctx.drawImage(glow(prev, W, H), 0, 0); particles(ctx, prev, W, H, t, 0.9 * (1 - fade)); }
  ctx.globalAlpha = 0.55 * fade; ctx.drawImage(glow(cur, W, H), 0, 0);
  particles(ctx, cur, W, H, t, 0.9 * fade);
  ctx.globalAlpha = 1;
}
