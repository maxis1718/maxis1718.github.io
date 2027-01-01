// 七巧板: how each finished picture comes alive. pose(pic, f, bb) -> { g: {dx,dy,rot,sx,sy} (grid units, about the
// picture's bottom-centre), role(piece,f) -> {rot,sx,sy,spin}, extra(ctx,X,Y,u), lights }. Pure function of f (frames).
// CUES[anim] = [[frame, what]] — 's:<engine sfx>' | 'v:<shape voice>' | 'fx:<kind>' played by the game.
export const ALIVE = 230; // frames of the show

const ease = (k) => (k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k));
const clamp01 = (k) => (k < 0 ? 0 : k > 1 ? 1 : k);
const S = Math.sin, C = Math.cos, PI = Math.PI;

function puffs(f, x, y, every, n, col = 'rgba(255,255,255,0.85)') {
  return (ctx, X, Y, u) => {
    for (let j = 0; j < n; j++) {
      const age = f - j * every; if (age < 0) continue;
      const k = (age % (every * n)) / (every * n);
      ctx.globalAlpha = 0.85 * (1 - k); ctx.fillStyle = col;
      ctx.beginPath(); ctx.arc(X(x + S(k * 6 + j) * 0.4 + k * 0.8), Y(y - k * 3.2), u * (0.35 + k * 0.7), 0, 7); ctx.fill();
    }
    ctx.globalAlpha = 1;
  };
}
function waves(f, bb, col = '#a5d8ff') {
  return (ctx, X, Y, u) => {
    ctx.strokeStyle = col; ctx.lineWidth = Math.max(1.5, u * 0.22); ctx.lineCap = 'round';
    const y0 = bb.y + bb.h + 0.1;
    for (let row = 0; row < 2; row++) {
      ctx.globalAlpha = row ? 0.5 : 0.9; ctx.beginPath();
      for (let x = bb.x - 1.5; x <= bb.x + bb.w + 1.5; x += 0.25) {
        const y = y0 + row * 0.7 + S(x * 1.6 + f / 8 + row * 2) * 0.18;
        if (x === bb.x - 1.5) ctx.moveTo(X(x), Y(y)); else ctx.lineTo(X(x), Y(y));
      }
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  };
}

export function pose(pic, f, bb) {
  const g = { dx: 0, dy: 0, rot: 0, sx: 1, sy: 1 };
  let role = null, extra = null, lights = false;
  const land = (k) => { const q = clamp01(k); return q < 0.15 ? 1 - (0.15 - q) * 1.2 : 1; };
  switch (pic.anim) {
    case 'cat': {
      g.dy = -Math.abs(S(f / 14)) * 0.15; g.sy = 1 + S(f / 7) * 0.02;
      role = (p) => (p.role === 'tail' ? { rot: S(f / 9) * 0.38 } : null);
      break;
    }
    case 'dog': {
      if (f > 20 && f < 100) { const k = ((f - 20) % 40) / 40; g.dy = -S(k * PI) * 1.3; g.sy = land(k); g.sx = 2 - g.sy; }
      role = (p) => (p.role === 'tail' ? { rot: S(f / 2.6) * 0.45 } : null);
      break;
    }
    case 'hop': {
      if (f > 10 && f < 200) { const k = ((f - 10) % 63) / 63; g.dy = -S(k * PI) * 2.6; g.sy = k < 0.12 ? 0.85 + k : k > 0.9 ? 0.9 : 1.04; g.sx = 2 - g.sy; g.dx = S((f - 10) / 63 * PI) * 0.8; }
      break;
    }
    case 'swim': case 'whale': {
      g.dx = S(f / 26) * 1.6; g.dy = S(f / 13) * 0.35; g.rot = C(f / 26) * 0.08;
      role = (p) => (p.role === 'tail' ? { rot: S(f / 5) * 0.3 } : null);
      if (pic.anim === 'whale') {
        const k = clamp01((f - 40) / 90);
        if (k > 0 && k < 1) extra = (ctx, X, Y, u) => {
          const h = S(k * PI) * 3, x0 = bb.x + bb.w * 0.72, y0 = bb.y + 1.4;
          ctx.fillStyle = '#d0ebff';
          for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.arc(X(x0 + i * 0.45 * S(k * PI)), Y(y0 - h + Math.abs(i) * 0.5), u * 0.35, 0, 7); ctx.fill(); }
          ctx.fillRect(X(x0) - u * 0.15, Y(y0 - h), u * 0.3, h * u);
        };
      }
      break;
    }
    case 'turtle': {
      g.dx = S(f / 55) * 1.6; g.dy = -Math.abs(S(f / 9)) * 0.12; g.rot = S(f / 9) * 0.02;
      break;
    }
    case 'fly': {
      const k = clamp01(f / (ALIVE - 20));
      g.dy = -S(k * PI) * 4; g.dx = S(k * PI * 2) * 2; g.rot = C(k * PI * 2) * 0.1;
      role = (p) => (p.role === 'wing' ? { sy: C(f / 3.5) } : null);
      break;
    }
    case 'duck': {
      g.dx = S(f / 40) * 1.2; g.dy = S(f / 11) * 0.2; g.rot = S(f / 22) * 0.06;
      role = (p) => (p.role === 'wing' ? { sy: f > 60 && f < 120 ? C(f / 3) : 1 } : null);
      extra = waves(f, bb);
      break;
    }
    case 'butterfly': {
      g.dx = S(f / 34) * 2.2; g.dy = -S(f / 22) * 1.2 - S(clamp01(f / ALIVE) * PI) * 1.5;
      role = (p) => (p.role === 'flapx' ? { sx: 0.3 + 0.7 * Math.abs(C(f / 4.5)) } : null);
      break;
    }
    case 'trunk': {
      const up = f < 20 ? 0 : f < 50 ? ease((f - 20) / 30) : f < 130 ? 1 : 1 - ease((f - 130) / 30);
      g.dy = -Math.abs(S(f / 16)) * 0.1;
      role = (p) => (p.role === 'trunk' ? { rot: up * 1.9 + S(f / 6) * 0.06 * up } : p.role === 'tail' ? { rot: S(f / 7) * 0.3 } : null);
      if (up > 0.8) extra = (ctx, X, Y, u) => {
        ctx.fillStyle = '#a5d8ff';
        for (let i = 0; i < 7; i++) { const k = ((f + i * 9) % 60) / 60; ctx.globalAlpha = 1 - k; ctx.beginPath(); ctx.arc(X(bb.x - 1.5 - k * 2 + S(i) * 0.6), Y(bb.y + 0.5 - S(k * PI) * 2.5 + k * 2), u * 0.3, 0, 7); ctx.fill(); }
        ctx.globalAlpha = 1;
      };
      break;
    }
    case 'tree': {
      const k = clamp01(f / 30); g.sy = 0.7 + 0.3 * ease(k) + S(k * PI) * 0.12; g.sx = 1 + (1 - g.sy) * 0.5;
      g.rot = f > 30 ? S(f / 30) * 0.03 : 0;
      const apples = [[1.7, 3.6, 50], [5.4, 3.4, 75], [3.6, 1.2, 100], [4.6, 4.8, 125]];
      extra = (ctx, X, Y, u) => {
        for (const [x, y, t0] of apples) {
          const a = clamp01((f - t0) / 14); if (a <= 0) continue; const s = a < 1 ? S(a * PI * 0.5) * 1.2 : 1;
          ctx.fillStyle = '#ff6b6b'; ctx.beginPath(); ctx.arc(X(x), Y(y), u * 0.55 * s, 0, 7); ctx.fill();
          ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.beginPath(); ctx.arc(X(x - 0.18), Y(y - 0.18), u * 0.16 * s, 0, 7); ctx.fill();
          ctx.fillStyle = '#8c6239'; ctx.fillRect(X(x) - u * 0.05, Y(y - 0.75 * s), Math.max(1, u * 0.1), u * 0.3 * s);
        }
      };
      break;
    }
    case 'flower': case 'grow': {
      const k = clamp01(f / 36); g.sy = 0.6 + 0.4 * ease(k) + S(k * PI) * 0.15; g.sx = 1 + (1 - g.sy) * 0.4;
      if (pic.anim === 'grow' && f > 50 && f < 200) { const q = ((f - 50) % 50) / 50; g.dy = -S(q * PI) * 1.2; g.sy = q < 0.12 || q > 0.92 ? 0.88 : 1.03; g.sx = 2 - g.sy; }
      else if (f > 36) g.rot = S(f / 24) * 0.07;
      break;
    }
    case 'spin': {
      const k = clamp01(f / 80); g.rot = ease(k) * PI * 2; const s = 1 + S(clamp01(f / 80) * PI) * 0.25 + (f > 80 ? S((f - 80) / 10) * 0.05 : 0);
      g.sx = s; g.sy = s; g.dy = -(bb.h / 2) * (s - 1) - S(k * PI) * 1; // pivot ~ centre
      break;
    }
    case 'beat': {
      const b = (f % 50) / 50, s = 1 + (b < 0.15 ? S(b / 0.15 * PI) * 0.16 : b < 0.35 ? S((b - 0.15) / 0.2 * PI) * 0.1 : 0);
      g.sx = s; g.sy = s; g.dy = -(bb.h / 2) * (s - 1) - (f < 40 ? S(f / 40 * PI) * 1 : 0);
      break;
    }
    case 'house': {
      const k = clamp01(f / 28); g.sy = 1 - S(k * PI) * 0.12; g.sx = 1 + S(k * PI) * 0.08;
      lights = f > 40 && ((f / 30) | 0) % 4 !== 3;
      extra = puffs(f, 6.15, 0.2, 22, 5);
      break;
    }
    case 'drive': case 'train': {
      const out = bb.w + 22;
      if (f < 30) { g.dy = S(f * 1.9) * 0.08; g.rot = S(f * 1.3) * 0.01; }
      else if (f < 105) { const k = (f - 30) / 75; g.dx = k * k * out; }
      else if (f < 190) { const k = (f - 105) / 85; g.dx = -out * (1 - ease(k)); g.dy = -Math.abs(S(f / 5)) * 0.08; }
      const spin = f < 30 ? f * 0.05 : f * 0.45;
      role = (p) => (p.role === 'wheel' ? { spin } : null);
      if (pic.anim === 'train') extra = puffs(f, 2.8, 0.6, 14, 5);
      else if (f > 20 && f < 60) extra = puffs(f - 20, -0.6, 3.6, 8, 4, 'rgba(255,255,255,0.75)');
      break;
    }
    case 'boat': {
      g.rot = S(f / 20) * 0.1; g.dy = S(f / 14) * 0.2; g.dx = S(f / 60) * 1.2;
      extra = waves(f, bb, '#74c0fc');
      break;
    }
    case 'launch': {
      if (f < 50) { g.dx = S(f * 1.7) * 0.1; }
      else if (f < 115) { const k = (f - 50) / 65; g.dy = -k * k * 40; }
      else if (f < 205) { const k = (f - 115) / 90; g.dy = -40 * (1 - ease(k)); }
      role = (p) => (p.role === 'flame' ? { sy: 1 + 0.35 * S(f * 1.3) + (f > 45 && f < 180 ? 0.6 : 0), sx: 1 + 0.08 * S(f * 2.1) } : null);
      break;
    }
    case 'wobble': {
      const d = Math.max(0, 1 - f / ALIVE); g.rot = S(f / 9) * 0.14 * d;
      break;
    }
  }
  return { g, role, extra, lights };
}

// sound + particle cues per animation
export const CUES = {
  cat: [[8, 'v:meow'], [110, 'v:meow'], [12, 'fx:hearts']],
  dog: [[10, 'v:woof'], [60, 'v:woof'], [20, 's:bounce'], [60, 'fx:hearts']],
  hop: [[10, 'v:boing'], [73, 'v:boing'], [136, 'v:boing'], [20, 'fx:hearts']],
  swim: [[10, 's:splash'], [30, 'v:bloop'], [90, 'v:bloop'], [150, 'v:bloop'], [30, 'fx:bubbles'], [90, 'fx:bubbles'], [150, 'fx:bubbles']],
  whale: [[10, 's:splash'], [40, 'v:spout'], [120, 'v:bloop'], [120, 'fx:bubbles']],
  turtle: [[10, 'v:boing'], [40, 'fx:hearts'], [100, 's:munch']],
  fly: [[10, 'v:chirp'], [70, 'v:chirp'], [140, 'v:chirp'], [20, 'fx:sparkle']],
  duck: [[10, 'v:quack'], [70, 'v:quack'], [75, 's:splash']],
  butterfly: [[10, 's:twinkle'], [80, 's:twinkle'], [20, 'fx:sparkle'], [100, 'fx:sparkle']],
  trunk: [[30, 'v:trumpet'], [70, 's:splash']],
  tree: [[5, 'v:grow'], [50, 's:pop'], [75, 's:pop'], [100, 's:pop'], [125, 's:pop']],
  flower: [[5, 'v:grow'], [40, 'fx:hearts'], [40, 's:twinkle']],
  grow: [[5, 'v:grow'], [50, 'v:boing'], [100, 'v:boing'], [150, 'v:boing']],
  spin: [[5, 's:twinkle'], [40, 'fx:sparkle'], [80, 's:chime'], [80, 'fx:stars']],
  beat: [[5, 's:pop'], [5, 'fx:hearts'], [55, 's:pop'], [105, 's:pop'], [55, 'fx:hearts']],
  house: [[10, 's:drop'], [40, 's:chime'], [60, 'fx:sparkle']],
  drive: [[5, 'v:beep'], [28, 'v:vroom']],
  train: [[5, 'v:choo'], [28, 'v:vroom'], [60, 'v:choo']],
  boat: [[10, 's:splash'], [60, 'v:horn']],
  launch: [[10, 'v:count'], [48, 'v:rocket'], [50, 'fx:stars'], [180, 's:twinkle']],
  wobble: [[10, 's:giggle'], [10, 'fx:snow'], [80, 'fx:snow']],
};
