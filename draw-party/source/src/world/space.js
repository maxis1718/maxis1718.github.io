// A bright solar system in real 3D. Everything has a place (X, Y, Z) around the sun; a camera flies from planet to planet,
// swings round each one and looks about. Each frame tick() turns places into camera space (x sideways, up, d = distance), the
// same space the children's ships live in, so planets pass in front of and behind them.
import { rng, mk, lin, rad, ell, blob, light, sprite, puff, noise, clamp, lerp, TAU, grain } from './paint.js';

const CD = 3.5, DK = 0.52; // distance of the sun, flattening of the orbits in depth
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const ramp = (st) => { const s = st.map(([k, c]) => [k, hex(c)]); return (v) => { let i = 0; while (i < s.length - 2 && v > s[i + 1][0]) i++; const k = clamp((v - s[i][0]) / (s[i + 1][0] - s[i][0]), 0, 1), a = s[i][1], b = s[i + 1][1]; return [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)]; }; };
/** 512x256 surface that wraps sideways. f(n1, n2, latitude) -> rgb */
function skin(f, seed) {
  const c = mk(512, 256), g = c.getContext('2d'), im = g.createImageData(512, 256), d = im.data, N = noise();
  for (let y = 0; y < 256; y++) for (let x = 0; x < 512; x++) { const n2 = N[((y * 2 + seed * 57) & 255) * 256 + (x & 255)], p = f(N[((y + seed * 31) & 255) * 256 + (x >> 1)], n2, y / 255), k = 0.94 + 0.12 * n2, i = (y * 512 + x) * 4; d[i] = p[0] * k; d[i + 1] = p[1] * k; d[i + 2] = p[2] * k; d[i + 3] = 255; }
  g.putImageData(im, 0, 0); return c;
}
const bands = (st, warp, s) => { const R = ramp(st); return skin((a, b, y) => R(clamp(y + (a - 0.5) * warp + (b - 0.5) * warp * 0.5, 0, 1)), s); };
const craters = (c, r, n, lo, hi, w = 1) => { const g = c.getContext('2d'); for (let i = 0; i < n; i++) { const x = r() * 512, y = r.r(25, 230), s = r.r(5, 19) * w; for (const X of [x, x - 512]) { ell(g, X + s * 0.1, y + s * 0.14, s * 1.15, s * 1.05, hi); ell(g, X, y, s, s * 0.9, lo); } } return c; };
function skins(r) {
  const sea = ramp([[0, '#1560c8'], [0.55, '#2f94ee'], [1, '#7fdcf6']]), land = ramp([[0, '#2fae58'], [0.5, '#7fd65c'], [1, '#f2d27c']]);
  const earth = skin((a, b, y) => { const v = a * 0.75 + b * 0.25, ice = Math.abs(y - 0.5) * 2 + (b - 0.5) * 0.12; return ice > 0.84 ? [250, 252, 255] : v > 0.55 ? land((v - 0.55) * 4) : sea(v * 1.7); }, 3);
  { const g = earth.getContext('2d'); for (let i = 0; i < 18; i++) { const x = r() * 512, y = r.r(50, 205), l = r.r(18, 46); for (const X of [x, x - 512]) for (let j = 0; j < 5; j++) ell(g, X + (j - 2) * l * 0.45, y + Math.sin(j * 2 + i) * 4, l * 0.42, 6 + (j % 3) * 2, 'rgba(255,255,255,.72)'); } }
  const jup = bands([[0, '#c98a6a'], [0.12, '#ffe0b4'], [0.24, '#f0935a'], [0.33, '#fff0d0'], [0.43, '#ffc884'], [0.5, '#fff6e0'], [0.58, '#e87a4a'], [0.67, '#ffe2b0'], [0.78, '#f2a468'], [0.9, '#ffe4c0'], [1, '#c98a6a']], 0.1, 1);
  { const g = jup.getContext('2d'); for (const [k, c] of [[1.15, '#fff0d4'], [1, '#ff9a6a'], [0.78, '#ee5a3c'], [0.42, '#ff8a60']]) ell(g, 330, 165, 46 * k, 24 * k, c); }
  return {
    sun: bands([[0, '#ff7a2e'], [0.25, '#ffb53a'], [0.5, '#fff08a'], [0.75, '#ffb02e'], [1, '#ff7a2e']], 0.9, 2), earth, jup,
    merc: craters(skin((a) => { const v = 176 + a * 60; return [v, v * 0.92, v * 0.86]; }, 4), r, 22, 'rgba(120,100,110,.5)', 'rgba(255,250,240,.6)'),
    venus: bands([[0, '#ffc95e'], [0.3, '#fff0b0'], [0.55, '#ffb35a'], [0.8, '#fff3c4'], [1, '#ffbe58']], 0.45, 5),
    mars: craters(skin((a, b, y) => (Math.abs(y - 0.5) * 2 + b * 0.1 > 0.9 ? [255, 246, 236] : [240 + (a - 0.5) * 40, 112 + (b - 0.3) * 80, 70 + a * 40]), 6), r, 12, 'rgba(170,60,40,.4)', 'rgba(255,200,160,.5)'),
    sat: bands([[0, '#d8a860'], [0.2, '#ffe6a4'], [0.35, '#f5c068'], [0.5, '#fff6cc'], [0.65, '#f8c874'], [0.82, '#ffeab4'], [1, '#d8a860']], 0.06, 7),
    ura: bands([[0, '#5cd6de'], [0.4, '#b4f6ee'], [0.6, '#d8fff4'], [1, '#62cfe2']], 0.1, 8), nep: bands([[0, '#3058e0'], [0.35, '#4f8cff'], [0.55, '#8fc4ff'], [1, '#3a5ae4']], 0.2, 9), pink: bands([[0, '#e45ab4'], [0.3, '#ffa6d8'], [0.5, '#c67cf4'], [0.75, '#ffc2e6'], [1, '#b45ae0']], 0.35, 12),
    moon: craters(skin((a) => { const v = 214 + a * 34; return [v, v * 0.98, v * 0.94]; }, 10), r, 24, 'rgba(150,150,180,.5)', 'rgba(255,255,255,.75)', 1.3),
  };
}
/** shared by every globe: light comes from the left and is turned toward the sun */
const overlay = (air) => sprite(256, 256, (g) => { g.beginPath(); g.arc(128, 128, 127, 0, TAU); g.clip(); g.fillStyle = rad(g, 56, 128, 205, [[0, 'rgba(255,252,230,.5)'], [0.25, 'rgba(255,252,230,.1)'], [0.5, 'rgba(40,20,110,.06)'], [0.75, 'rgba(36,16,104,.42)'], [1, 'rgba(24,8,84,.78)']]); g.fillRect(0, 0, 256, 256); g.fillStyle = rad(g, 128, 128, 128, [[0.8, `rgba(${air},0)`], [1, `rgba(${air},.6)`]]); g.fillRect(0, 0, 256, 256); });
const halo = (c, a) => sprite(256, 256, (g) => { g.fillStyle = rad(g, 128, 128, 128, [[0, `rgba(${c},${a})`], [0.66, `rgba(${c},${a})`], [0.78, `rgba(${c},${a * 0.35})`], [1, `rgba(${c},0)`]]); g.fillRect(0, 0, 256, 256); });
function globe(g, tex, x, y, R, spin, tilt, night, lightA) {
  const c = Math.cos(tilt), s = Math.sin(tilt), n = clamp(Math.round(R / 6), 6, 18), off = (((spin % 1) + 1) % 1) * 512; let a0 = -Math.PI / 2, x0 = -R;
  g.save(); g.setTransform(c, s, -s, c, x, y); g.beginPath(); g.arc(0, 0, R, 0, TAU); g.clip(); // strips of longitude: crowded at the rim, wide in the middle
  for (let i = 1; i <= n; i++) { const x1 = -R + (2 * R * i) / n, a1 = Math.asin(clamp(x1 / R, -1, 1)), U = ((a0 / TAU + 0.25) * 512 + off) % 512, w = Math.max(1, ((a1 - a0) / TAU) * 512), p = Math.min(w, 512 - U), dw = x1 - x0; g.drawImage(tex, U, 0, p, 256, x0 - 0.4, -R, dw * (p / w) + 0.8, 2 * R); if (p < w - 0.5) g.drawImage(tex, 0, 0, w - p, 256, x0 + dw * (p / w) - 0.4, -R, dw * (1 - p / w) + 0.8, 2 * R); x0 = x1; a0 = a1; }
  g.restore(); if (!night) return;
  const C = Math.cos(lightA), S = Math.sin(lightA); g.setTransform(C, S, -S, C, x, y); g.drawImage(night, -R * 1.012, -R * 1.012, R * 2.024, R * 2.024); g.setTransform(1, 0, 0, 1, 0, 0);
}
const rings = () => sprite(600, 600, (g) => { for (const [a, b, c, k] of [[176, 198, '#f2b88a', 0.7], [200, 212, '#ffe9b4', 0.95], [212, 226, '#ffd08a', 0.95], [226, 240, '#fff3cc', 0.95], [242, 250, '#ff9fc0', 0.85], [260, 274, '#ffe0a0', 0.95], [274, 288, '#c9a0ff', 0.85], [290, 296, '#fff', 0.5]]) { g.globalAlpha = k; g.strokeStyle = c; g.lineWidth = b - a; g.beginPath(); g.arc(300, 300, (a + b) / 2, 0, TAU); g.stroke(); } });
function asteroid(r) { const p = r.pick([['#b394a8', '#f0d8dc', '#6a4f80'], ['#c49a80', '#ffe0bc', '#7a5070'], ['#94a0c0', '#dfe8ff', '#54588c']]); return light(sprite(150, 130, (g, w, h) => { blob(g, w / 2, h / 2, w * 0.42, h * 0.42, r, 9, 0.18); g.fillStyle = lin(g, 0, 0, w, h, [[0, p[1]], [0.5, p[0]], [1, p[2]]]); g.fill(); g.save(); g.globalCompositeOperation = 'source-atop'; for (let i = 0; i < 6; i++) { const x = w * r.r(0.2, 0.8), y = h * r.r(0.2, 0.8), s = r.r(6, 14); ell(g, x + 1.5, y + 2, s * 1.1, s * 0.9, 'rgba(255,245,240,.5)'); ell(g, x, y, s, s * 0.8, p[2]); } g.restore(); }), { lo: 0.45 }); }
/** soft streak with a bright head at the right end */
const tail = (w, h, cols) => sprite(w, h, (g) => { const y = h / 2, hx = w - h / 2; cols.forEach((c, i) => { const k = 1 - i * 0.26, q = g.createLinearGradient(hx, 0, h * 0.2, 0); q.addColorStop(0, `rgba(${c},.75)`); q.addColorStop(0.35, `rgba(${c},.32)`); q.addColorStop(1, `rgba(${c},0)`); g.fillStyle = q; for (const z of [1, 0.72, 0.45]) { g.globalAlpha = 0.5; g.beginPath(); g.moveTo(hx, y - h * 0.15 * k * z); g.quadraticCurveTo(w * 0.5, y - h * 0.3 * k * z, 0, y - h * 0.46 * k * z); g.lineTo(0, y + h * 0.46 * k * z); g.quadraticCurveTo(w * 0.5, y + h * 0.3 * k * z, hx, y + h * 0.15 * k * z); g.fill(); } }); g.globalAlpha = 1; g.fillStyle = rad(g, hx, y, h / 2, [[0, '#fff'], [0.25, 'rgba(255,255,255,.95)'], [0.45, `rgba(${cols[0]},.6)`], [1, `rgba(${cols[0]},0)`]]); g.fillRect(w - h, 0, h, h); });

// ---------- little places ----------
const dome = (g, x, y, R, col, r) => { g.fillStyle = rad(g, x - R * 0.3, y - R * 0.5, R * 1.5, [[0, 'rgba(255,255,255,.95)'], [0.3, `rgba(${col},.8)`], [1, `rgba(${col},.45)`]]); g.beginPath(); g.arc(x, y, R, Math.PI, TAU); g.fill(); for (let i = 0; i < 4; i++) { const X = x + r.r(-0.6, 0.6) * R, h = R * r.r(0.2, 0.5); ell(g, X, y - h, R * 0.16, R * 0.18, r.pick(['#57d67a', '#8ee85c', '#ff9fd0'])); g.fillStyle = '#9a6a5a'; g.fillRect(X - 1.5, y - h, 3, h); } g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = R * 0.05; g.beginPath(); g.arc(x, y, R, Math.PI, TAU); g.stroke(); g.beginPath(); g.ellipse(x, y, R * 0.45, R, 0, Math.PI, TAU); g.globalAlpha = 0.5; g.stroke(); g.globalAlpha = 1; ell(g, x - R * 0.45, y - R * 0.6, R * 0.16, R * 0.08, 'rgba(255,255,255,.95)', -0.7); g.fillStyle = '#eef2ff'; g.beginPath(); g.ellipse(x, y, R * 1.08, R * 0.13, 0, 0, TAU); g.fill(); };
const hut = (g, x, y, s, wall, top, r) => { g.fillStyle = lin(g, x - s, 0, x + s, 0, [[0, '#fff'], [0.35, wall], [1, '#8a78c8']]); g.fillRect(x - s * 0.5, y - s * 1.5, s, s * 1.5); g.fillStyle = lin(g, x - s, 0, x + s, 0, [[0, '#fff0d0'], [0.3, top], [1, top]]); g.beginPath(); g.moveTo(x - s * 0.68, y - s * 1.45); g.quadraticCurveTo(x - s * 0.1, y - s * 1.9, x, y - s * 2.7); g.quadraticCurveTo(x + s * 0.1, y - s * 1.9, x + s * 0.68, y - s * 1.45); g.fill(); for (const [a, b] of [[-0.2, 1.1], [0.2, 1.1], [0, 0.55]]) { const X = x + a * s, Y = y - b * s; g.fillStyle = rad(g, X, Y, s * 0.4, [[0, 'rgba(255,236,140,.8)'], [1, 'rgba(255,236,140,0)']]); g.fillRect(X - s * 0.4, Y - s * 0.4, s * 0.8, s * 0.8); ell(g, X, Y, s * 0.12, s * 0.15, '#fff2a8'); } ell(g, x, y - s * 2.75, s * 0.1, s * 0.1, '#fff'); };
const crystal = (g, x, y, s, c, r) => { for (let i = 0; i < 5; i++) { const a = (i - 2) * 0.3 + r.r(-0.08, 0.08), l = s * r.r(0.6, 1.2), w = s * 0.14, tx = x + Math.sin(a) * l, ty = y - Math.cos(a) * l; for (const [k, col] of [[-1, '#ffffff'], [1, c]]) { g.fillStyle = lin(g, x, y, tx, ty, [[0, c], [1, col]]); g.globalAlpha = 0.9; g.beginPath(); g.moveTo(x + i * 2, y); g.lineTo(x + i * 2 + k * w, y - l * 0.1); g.lineTo(tx + k * w * 0.8, ty + l * 0.22); g.lineTo(tx, ty); g.fill(); } } g.globalAlpha = 1; };
function island(r, k) { // a floating garden: grass cap, hanging rock, small buildings, a waterfall of light
  const P = [['#8a6ad8', '#c9a6ff', '#4f3a9c'], ['#d87ab0', '#ffc2dc', '#8a3f84'], ['#4fa0d0', '#b4ecff', '#2c5a9c']][k % 3], G = [['#3fbf74', '#9cf07c'], ['#2fb8a8', '#96f5d4'], ['#e07ad0', '#ffc8f0']][k % 3];
  return light(sprite(640, 620, (g, w, h) => {
    const y = h * 0.5; g.beginPath(); g.moveTo(w * 0.07, y); g.bezierCurveTo(w * 0.12, h * 0.68, w * 0.3, h * 0.7, w * 0.36, h * 0.84); g.quadraticCurveTo(w * 0.46, h * 0.98, w * 0.5, h * 0.97); g.quadraticCurveTo(w * 0.58, h * 0.9, w * 0.63, h * 0.78); g.bezierCurveTo(w * 0.72, h * 0.68, w * 0.9, h * 0.68, w * 0.94, y); g.closePath(); g.fillStyle = lin(g, 0, y, 0, h, [[0, P[1]], [0.3, P[0]], [1, P[2]]]); g.fill();
    g.save(); g.clip(); for (let i = 0; i < 40; i++) { const x = w * r(), Y = y + r() * h * 0.45; blob(g, x, Y, r.r(12, 42), r.r(14, 50), r, 7, 0.25); g.globalAlpha = 0.22; g.fillStyle = r() < 0.5 ? P[1] : P[2]; g.fill(); } g.restore(); g.globalAlpha = 1; crystal(g, w * 0.3, h * 0.72, 46, '#7ff4ff', r); crystal(g, w * 0.7, h * 0.7, 38, '#ffb0f0', r);
    g.fillStyle = lin(g, 0, y - 46, 0, y + 46, [[0, G[1]], [1, G[0]]]); g.beginPath(); g.ellipse(w / 2, y, w * 0.45, h * 0.075, 0, 0, TAU); g.fill(); for (let i = 0; i < 26; i++) { const x = w * (0.07 + 0.86 * (i / 25)), q = y + Math.sqrt(Math.max(0, 1 - ((x / w - 0.5) / 0.45) ** 2)) * h * 0.066; ell(g, x, q, 17, r.r(12, 26), G[0]); }
    for (let i = 0; i < 46; i++) { const a = r() * TAU, q = Math.sqrt(r()) * 0.9; ell(g, w / 2 + Math.cos(a) * w * 0.43 * q, y + Math.sin(a) * h * 0.062 * q, 4, 3, r.pick(['#fff', '#ffe060', '#ff8ac0', '#8ae8ff'])); }
    const fx = w * (k % 2 ? 0.76 : 0.24), fy = y + h * 0.05; g.fillStyle = lin(g, 0, fy, 0, h * 0.94, [[0, 'rgba(190,250,255,.95)'], [0.6, 'rgba(130,220,255,.55)'], [1, 'rgba(130,220,255,0)']]); g.beginPath(); g.moveTo(fx - 17, fy - 6); g.lineTo(fx + 17, fy - 6); g.lineTo(fx + 30, h * 0.94); g.lineTo(fx - 30, h * 0.94); g.fill();
    if (k % 3 === 0) { dome(g, w * 0.34, y - 4, 82, '120,220,255', r); hut(g, w * 0.6, y, 56, '#ffe8f4', '#ff6f9a', r); hut(g, w * 0.76, y - 4, 40, '#e8f4ff', '#5fb0ff', r); } else if (k % 3 === 1) { hut(g, w * 0.3, y, 46, '#fff4d8', '#ffa83c', r); hut(g, w * 0.5, y + 6, 66, '#f0e8ff', '#8f6cf4', r); dome(g, w * 0.73, y, 58, '255,190,240', r); } else { dome(g, w * 0.52, y, 96, '170,255,210', r); crystal(g, w * 0.24, y, 76, '#ffd45c', r); hut(g, w * 0.78, y, 44, '#fff', '#34c8b0', r); }
  }), { lo: 0.25 });
}
function moonbase(r) { // the near corner: a curve of moon with domes, a dish, a lander pad and a flag
  return light(sprite(1300, 900, (g, w, H) => { const h = 560;
    g.fillStyle = lin(g, 0, h, w * 0.1, H, [[0, '#a79ada'], [1, '#5c4ea8']]); g.beginPath(); g.ellipse(w / 2, h * 1.015, w / 2, H - h * 1.02, 0, 0, Math.PI); g.fill(); for (let i = 0; i < 14; i++) { const q = r.r(-0.75, 0.75), x = w * (0.5 + q * 0.5), y = h * 1.02 + r.r(0.1, 0.8) * (H - h) * Math.sqrt(1 - q * q), z = r.r(16, 46); ell(g, x, y + 3, z * 1.08, z * 0.6, 'rgba(210,200,250,.4)'); ell(g, x, y, z, z * 0.5, 'rgba(70,56,150,.45)'); }
  const Y = (x) => h * (1.02 - 0.5 * Math.pow(Math.max(0, 1 - ((x / w - 0.5) / 0.5) ** 2), 0.5)); g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += 20) g.lineTo(x, Y(x)); g.lineTo(w, h); g.closePath(); g.fillStyle = lin(g, 0, h * 0.5, w * 0.1, h, [[0, '#f6f0ff'], [0.3, '#cfc4f0'], [1, '#8f80cc']]); g.fill();
    g.save(); g.clip(); for (let i = 0; i < 30; i++) { const x = r() * w, k = r(), y = Y(x) + k * h * 0.4 + 14, s = r.r(14, 46) * (0.5 + k); ell(g, x, y + s * 0.07, s * 1.1, s * 0.36, 'rgba(255,255,255,.75)'); ell(g, x, y, s, s * 0.3, 'rgba(120,104,190,.6)'); } g.restore();
    const at = (k) => [w * k, Y(w * k) + 10]; let [x, y] = at(0.32); dome(g, x, y, 112, '120,214,255', r); [x, y] = at(0.49); g.fillStyle = '#dfe4fa'; g.fillRect(w * 0.34, y - 30, w * 0.18, 30); g.fillStyle = '#ffd65c'; for (let i = 0; i < 6; i++) ell(g, w * (0.4 + i * 0.016), y - 15, 6, 6, '#ffe98c'); dome(g, x + 10, y, 76, '255,180,230', r); [x, y] = at(0.6); hut(g, x, y, 62, '#fff', '#ff7a5c', r); [x, y] = at(0.19); hut(g, x, y, 54, '#fff', '#5f9cff', r);
    [x, y] = at(0.7); g.strokeStyle = '#b8bce0'; g.lineWidth = 9; g.beginPath(); g.moveTo(x - 22, y); g.lineTo(x, y - 62); g.lineTo(x + 22, y); g.stroke(); g.save(); g.translate(x, y - 72); g.rotate(0.6); g.fillStyle = lin(g, 0, -40, 0, 26, [[0, '#fff'], [1, '#a8a8dc']]); g.beginPath(); g.ellipse(0, 0, 56, 22, 0, 0, TAU); g.fill(); ell(g, 0, -5, 46, 13, '#c9d2f6'); g.restore(); ell(g, x + 24, y - 104, 7, 7, '#ff6a7a');
    [x, y] = at(0.79); crystal(g, x, y, 84, '#8af0ff', r); [x, y] = at(0.11); crystal(g, x, y, 66, '#ff9ae4', r);
  }), { lo: 0.2, hi: 0.15 });
}

function back(W, H, hz, r) {
  const c = mk(W, H), g = c.getContext('2d'), m = Math.max(W, H);
  g.fillStyle = lin(g, 0, 0, W * 0.3, H, [[0, '#1b1f78'], [0.45, '#3a2a9c'], [0.75, '#5a2fa8'], [1, '#2a2488']]); g.fillRect(0, 0, W, H);
  for (let i = 0; i < 10; i++) puff(g, r() * W, r() * H, m * r.r(0.14, 0.3), m * r.r(0.1, 0.2), r.pick(['18,16,92', '40,110,230', '24,20,110', '120,50,200']), r.r(0.22, 0.36), r, 5);
  const a = r.r(0.2, 0.42) * (r() < 0.5 ? -1 : 1), y0 = H * r.r(0.4, 0.58), Y = (k) => y0 + k * W * a; // the nebula: one bright river from corner to corner
  for (let i = 0; i < 46; i++) { const k = r.r(-0.6, 0.6); puff(g, W / 2 + k * W, Y(k) + r.r(-0.12, 0.12) * H, m * r.r(0.06, 0.16), m * r.r(0.04, 0.09), r.pick(['255,90,170', '90,200,255', '255,150,90', '180,90,255', '80,240,220']), r.r(0.1, 0.22), r, 4); }
  for (let i = 0; i < 10; i++) { const k = r.r(-0.5, 0.5); puff(g, W / 2 + k * W, Y(k), m * 0.07, m * 0.026, '255,236,250', 0.26, r, 4); }
  // aurora curtains hanging from the top
  const au = mk(W / 10, H / 10), q = au.getContext('2d'), w = au.width, h = au.height; q.globalCompositeOperation = 'lighter';
  for (const [col, o, k] of [['60,255,170', r.r(0, 0.15), 1], ['80,190,255', r.r(0.25, 0.45), 0.85], ['255,110,220', r.r(0.5, 0.75), 0.8]]) { const p = r() * 6, x0 = Math.round(w * o), n = Math.round(w * 0.45); for (let i = 0; i < n; i++) { const u = i / n, y = h * (0.07 + 0.05 * Math.sin(u * 7 + p) + 0.02 * Math.sin(u * 15 + p)), l = h * (0.27 + 0.1 * Math.sin(u * 19 + p * 2)) * k, al = 0.52 * Math.sin(u * Math.PI) * (0.72 + 0.28 * Math.sin(u * 30 + p)); q.fillStyle = lin(q, 0, y - l * 0.2, 0, y + l, [[0, `rgba(${col},0)`], [0.22, `rgba(${col},${al})`], [1, `rgba(${col},0)`]]); q.fillRect(x0 + i, y - l * 0.2, 1, l * 1.2); } }
  g.save(); g.globalCompositeOperation = 'lighter'; g.imageSmoothingQuality = 'high'; g.drawImage(au, 0, 0, W, H); g.restore();
  for (let i = 0; i < 780; i++) { const k = r() < 0.5 ? r.r(-0.6, 0.6) : null, x = k == null ? r() * W : W / 2 + k * W, y = k == null ? r() * H : Y(k) + (r() + r() - 1) * H * 0.2, s = m * r.r(0.0004, 0.0014); ell(g, x, y, s, s, r.pick(['rgba(255,255,255,.95)', 'rgba(255,236,160,.95)', 'rgba(180,230,255,.9)', 'rgba(255,190,240,.9)', 'rgba(255,255,255,.5)'])); }
  // far spiral galaxies
  for (let j = 0; j < 3; j++) { const x = W * ((j + r.r(0.2, 0.8)) / 3), y = H * r.r(0.08, 0.9), R = m * r.r(0.025, 0.045), t = r() * 3, c0 = r.pick(['255,180,230', '160,220,255', '255,226,160']); g.save(); g.translate(x, y); g.rotate(t); g.scale(1, 0.45); g.fillStyle = rad(g, 0, 0, R, [[0, 'rgba(255,255,255,.9)'], [0.2, `rgba(${c0},.6)`], [1, `rgba(${c0},0)`]]); g.fillRect(-R, -R, R * 2, R * 2); for (let i = 0; i < 90; i++) { const q = (i / 90) * 5, s = (q / 5) * R * 1.15, an = q + (i % 2) * Math.PI, z = R * 0.24, X = Math.cos(an) * s, Y = Math.sin(an) * s; g.fillStyle = rad(g, X, Y, z, [[0, `rgba(${c0},.3)`], [1, `rgba(${c0},0)`]]); g.fillRect(X - z, Y - z, z * 2, z * 2); } g.restore(); }
  g.globalAlpha = 0.16; g.fillStyle = g.createPattern(grain(), 'repeat'); g.fillRect(0, 0, W, H); g.globalAlpha = 1; return c;
}
// ---------- more things to meet out there ----------
function whale(r) { // a gentle giant made of night sky
  return light(sprite(1000, 520, (g, w, h) => {
    const body = () => { g.beginPath(); g.moveTo(60, 250); g.bezierCurveTo(70, 90, 330, 40, 560, 110); g.bezierCurveTo(700, 150, 790, 215, 860, 205); g.bezierCurveTo(900, 150, 940, 110, 985, 95); g.bezierCurveTo(975, 170, 945, 215, 915, 240); g.bezierCurveTo(950, 262, 975, 300, 980, 350); g.bezierCurveTo(930, 335, 890, 300, 862, 262); g.bezierCurveTo(760, 330, 600, 420, 400, 425); g.bezierCurveTo(200, 430, 55, 380, 60, 250); g.closePath(); };
    body(); g.fillStyle = lin(g, 0, 40, 300, 460, [[0, '#8f7bff'], [0.45, '#5a5bf0'], [1, '#2f8fe0']]); g.fill(); g.save(); body(); g.clip();
    for (let i = 0; i < 16; i++) puff(g, r() * w, r() * h, 120, 60, r.pick(['255,120,210', '110,230,255', '180,120,255']), 0.16, r, 4);
    g.fillStyle = 'rgba(225,240,255,.9)'; g.beginPath(); g.moveTo(40, 300); g.bezierCurveTo(200, 330, 420, 345, 640, 330); g.bezierCurveTo(560, 430, 200, 470, 40, 380); g.fill(); g.strokeStyle = 'rgba(110,130,220,.5)'; g.lineWidth = 5; for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(90 + i * 24, 345 + i * 10); g.quadraticCurveTo(280, 368 + i * 11, 520 - i * 22, 352 + i * 9); g.stroke(); }
    for (let i = 0; i < 90; i++) { const s = r.r(1.5, 4.5); ell(g, r() * w, r() * h * 0.62, s, s, r.pick(['#fff', '#fff2b0', '#bff2ff'])); } g.restore();
    g.fillStyle = lin(g, 330, 330, 420, 480, [[0, '#6a68f4'], [1, '#3a9ae6']]); g.beginPath(); g.moveTo(330, 335); g.bezierCurveTo(360, 420, 440, 480, 520, 490); g.bezierCurveTo(500, 420, 470, 360, 440, 325); g.fill();
    ell(g, 190, 255, 17, 21, '#2a2050'); ell(g, 184, 247, 6, 7, '#fff'); ell(g, 160, 292, 20, 10, 'rgba(255,150,200,.75)'); g.strokeStyle = '#2a2050'; g.lineWidth = 6; g.lineCap = 'round'; g.beginPath(); g.moveTo(82, 292); g.quadraticCurveTo(120, 322, 165, 308); g.stroke();
  }), { lo: 0.25, rim: 0.6 });
}
const wheelStation = () => light(sprite(700, 700, (g) => { // turning ring where space people live
  g.translate(350, 350); g.lineCap = 'butt'; for (const [R, w, c] of [[280, 92, '#8f9ad8'], [280, 78, '#f4f6ff'], [280, 30, '#8fdcff']]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.arc(0, 0, R, 0, TAU); g.stroke(); }
  for (let i = 0; i < 24; i++) { const a = (i / 24) * TAU; ell(g, Math.cos(a) * 280, Math.sin(a) * 280, 10, 10, i % 3 ? '#fff6b8' : '#ffb0d8'); }
  for (let i = 0; i < 4; i++) { g.save(); g.rotate((i * Math.PI) / 2); g.fillStyle = '#dfe4fa'; g.fillRect(60, -17, 185, 34); g.fillStyle = '#ff9a5c'; g.fillRect(130, -17, 22, 34); g.restore(); }
  ell(g, 0, 0, 92, 92, '#a77cff'); ell(g, 0, 0, 74, 74, '#f4f6ff'); ell(g, 0, 0, 44, 44, '#7fe0ff'); ell(g, -14, -16, 14, 10, '#fff'); }), { lo: 0.3 });
const portal = () => sprite(600, 600, (g) => { // a rainbow whirl
  g.fillStyle = rad(g, 300, 300, 300, [[0, 'rgba(255,255,255,.95)'], [0.2, 'rgba(160,240,255,.8)'], [0.5, 'rgba(190,110,255,.5)'], [1, 'rgba(120,60,255,0)']]); g.fillRect(0, 0, 600, 600); g.lineCap = 'round';
  ['#7ff4ff', '#ffe27a', '#ff8ad0', '#9dff9a', '#ffffff', '#b79bff'].forEach((c, k) => { for (let i = 0; i < 46; i++) { const q = i / 46, a = (k / 6) * TAU + q * 5.2, R = 30 + q * 235; g.globalAlpha = 0.85 * (1 - q); g.strokeStyle = c; g.lineWidth = 6 + 20 * q; g.beginPath(); g.arc(300, 300, R, a, a + 0.2); g.stroke(); } }); g.globalAlpha = 1; });
const sat = (c) => light(sprite(420, 200, (g) => { for (const x of [14, 276]) { g.fillStyle = '#3f74e0'; g.fillRect(x, 50, 130, 92); g.strokeStyle = '#a8d4ff'; g.lineWidth = 4; for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(x + i * 32.5, 50); g.lineTo(x + i * 32.5, 142); g.stroke(); } g.beginPath(); g.moveTo(x, 96); g.lineTo(x + 130, 96); g.stroke(); } g.fillStyle = '#cfd6f2'; g.fillRect(140, 90, 140, 12); g.fillStyle = c; g.beginPath(); g.ellipse(210, 100, 42, 56, 0, 0, TAU); g.fill(); ell(g, 210, 92, 18, 18, '#bff2ff'); g.strokeStyle = '#fff'; g.lineWidth = 6; g.beginPath(); g.moveTo(210, 44); g.lineTo(210, 18); g.stroke(); ell(g, 210, 14, 9, 9, '#ff6a7a'); }));

const SLOW = 0.16, TURN = 0.0007; // camera pace, and the fastest turn in radians per frame
const MID = 0.47; // where on the screen the camera points
const V = (a, b, k) => a.map((v, i) => v + b[i] * k), len = (a) => Math.hypot(a[0], a[1], a[2]);
export const space = {
  hz: 0.5, noGround: true, pace: 1.35, vig: ['14,8,70', 0.45], fog: '58,42,156', fogA: 0, far: 4.8, bgm: 'memory', enter: 'twinkle', back,
  build(seed, P) {
    const r = rng(seed), K = skins(r), O = overlay('150,200,255'), OW = overlay('255,210,170'), RG = rings(), rocks = [0, 1, 2, 3].map(() => asteroid(r)), H = ['110,190,255', '255,190,120', '255,140,220'].map((c) => halo(c, 0.42)), out = [], stops = [];
    const px = (o, P) => { const k = P.U / o.d; return { x: P.w / 2 + o.cx * k, y: P.h * MID - o.cy * k, k }; }; // camera space -> screen
    const seen = (q, R, P) => q.x > -R && q.x < P.w + R && q.y > -R && q.y < P.h + R, soften = (o, n = 0.5) => clamp((o.d - n) / 0.7, 0, 1); // things fade as they brush past the lens
    const put = (o) => { Object.assign(o, { x: 0, d: 50, cx: 0, cy: 0, pos: o.pos || [0, 0, 0] }); out.push(o); return o; };
    const glow = sprite(512, 512, (g) => { g.fillStyle = rad(g, 256, 256, 256, [[0, 'rgba(255,240,160,1)'], [0.36, 'rgba(255,200,90,.75)'], [0.6, 'rgba(255,130,90,.28)'], [1, 'rgba(255,90,160,0)']]); g.fillRect(0, 0, 512, 512); });
    const rays = sprite(512, 512, (g) => { for (let i = 0; i < 24; i++) { const a = (i / 24) * TAU, l = i % 2 ? 236 : 206, w = 0.085; g.fillStyle = rad(g, 256, 256, l, [[0.55, 'rgba(255,214,90,.95)'], [1, 'rgba(255,130,60,0)']]); g.beginPath(); g.moveTo(256 + Math.cos(a - w) * 140, 256 + Math.sin(a - w) * 140); g.quadraticCurveTo(256 + Math.cos(a) * 190, 256 + Math.sin(a) * 190, 256 + Math.cos(a + 0.07) * l, 256 + Math.sin(a + 0.07) * l); g.quadraticCurveTo(256 + Math.cos(a + w) * 180, 256 + Math.sin(a + w) * 180, 256 + Math.cos(a + w) * 140, 256 + Math.sin(a + w) * 140); g.fill(); } });
    const core = sprite(256, 256, (g) => { g.fillStyle = rad(g, 128, 128, 128, [[0, 'rgba(255,255,235,.75)'], [0.55, 'rgba(255,246,170,.25)'], [0.85, 'rgba(255,150,40,.15)'], [0.97, 'rgba(255,120,40,.6)'], [1, 'rgba(255,120,40,0)']]); g.fillRect(0, 0, 256, 256); });
    const sun = put({ R: 1.7, draw(g, P) { const s = px(this, P), R = this.R * s.k, t = P.t, q = R * 3 * (1 + 0.04 * Math.sin(t * 0.03)); if (!seen(s, q, P)) return; g.drawImage(glow, s.x - q, s.y - q, q * 2, q * 2); for (const [v, e] of [[0.0016, 1], [-0.0011, 1.12]]) { const a = t * v, z = (R / 150) * e; g.setTransform(Math.cos(a) * z, Math.sin(a) * z, -Math.sin(a) * z, Math.cos(a) * z, s.x, s.y); g.drawImage(rays, -256, -256); } g.setTransform(1, 0, 0, 1, 0, 0); globe(g, K.sun, s.x, s.y, R, t * 0.0005, 0.12); g.drawImage(core, s.x - R * 0.995, s.y - R * 0.995, R * 1.99, R * 1.99); } }); stops.push(sun);
    const orb = (o, tex, spin, tilt, { ring, h = 1, lit = 1 } = {}) => { o.draw = function (g, P) {
      const s = px(this, P), q = this.R * s.k; if (!seen(s, q * (ring ? 2.3 : 1.5), P)) return; if (q < 2) { ell(g, s.x, s.y, 2, 2, '#fff'); return; }
      const L = Math.atan2(sun.cy - this.cy, -(sun.cx - this.cx)), X = q * 2.2, c = Math.cos(tilt), n = Math.sin(tilt), sq = clamp(0.3 + this.cy / Math.max(1, this.d) * -0.5, 0.14, 0.6);
      const half = (k) => { g.setTransform(c, n, -n * sq, c * sq, s.x, s.y); g.drawImage(RG, 0, k * 300, 600, 300, -X, k ? 0 : -X, X * 2, X); g.setTransform(1, 0, 0, 1, 0, 0); };
      if (lit) g.drawImage(H[h], s.x - q * 1.5, s.y - q * 1.5, q * 3, q * 3); if (ring) half(0); globe(g, tex, s.x, s.y, q, P.t * spin, tilt, h ? OW : O, L); if (ring) half(1); }; return put(o); };
    const planet = (tex, a, R, w, spin, tilt, o) => orb({ a, R, th: r() * TAU, w: w * 0.0009, tip: r.r(-0.9, 0.9) }, tex, spin, tilt, o);
    planet(K.merc, 3.3, 0.3, 1.6, 0.0008, 0.05); const ve = planet(K.venus, 4.5, 0.46, 1.2, 0.0006, 0.1), ea = planet(K.earth, 6.1, 0.58, 1, 0.0014, 0.41, { h: 0 }), ma = planet(K.mars, 7.7, 0.42, 0.8, 0.0013, 0.43), ju = planet(K.jup, 12, 1.35, 0.42, 0.0022, 0.06), pk = planet(K.pink, 14.2, 0.6, 0.36, 0.0016, 0.3, { h: 2 }), sa = planet(K.sat, 16.5, 1.05, 0.3, 0.002, -0.38, { ring: 1 }), ur = planet(K.ura, 19.5, 0.75, 0.24, 0.0013, 1.4, { h: 0 }), ne = planet(K.nep, 22, 0.72, 0.2, 0.0014, 0.49, { h: 0 }); stops.push(ea, ma, ju, sa, ve, pk, ur, ne);
    const moon = (p, R, a, w, tex = K.moon) => orb({ of: p, a, R, th: r() * TAU, w, tip: r.r(-0.3, 0.3) }, tex, 0.0005, 0, { lit: 0 });
    moon(ea, 0.17, 1.15, 0.006); moon(ju, 0.16, 2, 0.007, K.venus); moon(ju, 0.19, 2.5, 0.005, K.ura); moon(ju, 0.22, 3.1, 0.0036, K.merc); moon(sa, 0.18, 3, 0.004, K.pink); moon(ma, 0.1, 0.8, 0.009); moon(ne, 0.14, 1.3, 0.005);
    const bill = (o, img, size, { bob = 0.06, spin = 0, flip = 1, near = 0.5 } = {}) => { const ph = r() * 6; o.draw = function (g, P) { const s = px(this, P), z = (size * s.k) / img.height, a = spin * P.t + Math.sin(P.t * 0.011 + ph) * (spin ? 0 : 0.03), R = Math.max(img.width, img.height) * z * 0.6; if (!seen(s, R, P)) return; const al = soften(this, near); if (al <= 0) return; g.globalAlpha = al; const y = s.y + Math.sin(P.t * 0.014 + ph) * bob * s.k, f = this.face || flip; g.setTransform(f * Math.cos(a) * z, f * Math.sin(a) * z, -Math.sin(a) * z, Math.cos(a) * z, s.x, y); g.drawImage(img, -img.width / 2, -img.height / 2); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; }; return put(o); };
    for (let i = 0; i < 90; i++) bill({ a: 9.6 + r.r(-0.9, 0.9), th: (i / 90) * TAU + r.r(-0.06, 0.06), w: 0.0005, tip: 0, lift: r.r(-0.45, 0.45) }, r.pick(rocks), r.r(0.1, 0.24) * (r() < 0.12 ? 2 : 1), { spin: r.r(-0.02, 0.02), bob: 0 });
    // floating islands drift round the sun between the planets, each at its own height
    const k0 = (r() * 3) | 0; [[5.3, 0.9], [8.6, -0.8], [13.1, 1.1], [18, -0.6]].forEach(([a, l], i) => { const o = bill({ R: 0.6, a, th: r() * TAU, w: 0.00035, tip: 0, lift: l }, island(r, k0 + i), 1.25, { bob: 0.07 }); stops.push(o); });
    stops.push(bill({ R: 0.9, a: 10.8, th: r() * TAU, w: 0.0003, tip: 0, lift: -1 }, moonbase(r), 1.5, { bob: 0.04 }), bill({ R: 0.8, a: 7, th: r() * TAU, w: 0.0005, tip: 0, lift: 1 }, wheelStation(), 1.5, { spin: 0.003 }), bill({ R: 0.9, a: 15.3, th: r() * TAU, w: 0.0003, tip: 0, lift: 0.9 }, portal(), 2, { spin: -0.008 }));
    const wh = bill({ R: 1, a: 11.2, th: r() * TAU, w: 0.0011, tip: 0, lift: 0.5, swim: 1 }, whale(r), 1.25, { bob: 0.16 }); stops.push(wh);
    for (const [c, a] of [['#ff9a5c', 6.6], ['#ffd65c', 5], ['#ff8ad0', 8.1], ['#7ee0a0', 12.8]]) bill({ a, th: r() * TAU, w: 0.0013, tip: 0, lift: r.r(-0.7, 0.7) }, sat(c), 0.34, { bob: 0.05 });
    const ct = tail(900, 200, ['150,240,255', '190,170,255', '255,255,255']); // two comets on long loops, tails pointing away from the sun
    for (let i = 0; i < 2; i++) put({ comet: 1, th: r() * TAU, w: 0.0021, tw: r() * TAU, draw(g, P) { const s = px(this, P), dx = this.cx - sun.cx, dy = -(this.cy - sun.cy), a = Math.atan2(dy, dx) + Math.PI, z = (1.6 * s.k) / 900; if (!seen(s, 950 * z, P)) return; g.globalAlpha = soften(this); g.setTransform(Math.cos(a) * z, Math.sin(a) * z, -Math.sin(a) * z, Math.cos(a) * z, s.x, s.y); g.drawImage(ct, -800, -100); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; } });
    // route: the big sights in a shuffled ring, planets and oddities taking turns
    for (let i = stops.length - 1; i > 0; i--) { const j = (r() * (i + 1)) | 0; [stops[i], stops[j]] = [stops[j], stops[i]]; }
    const a = r() * TAU, pos = [Math.cos(a) * 9, 2.6, Math.sin(a) * 9], look = [Math.sin(a) * 2.6, 0, -Math.cos(a) * 2.6];
    this.sys = { bodies: out, solid: out.filter((o) => o.R && !o.of), stops, i: 0, until: 40, t: null, pos, p1: pos.slice(), look, l1: look.slice(), yaw: 0, pitch: 0, r, dust: Array.from({ length: 150 }, () => [r() * 9, r() * 6, r() * 9, r.r(0.5, 1.4)]) };
    P.sys = this.sys; return { props: out, gate: null };
  },
  /** where everything is, then where the camera is, then everything as the camera sees it */
  tick(P, props, t) {
    // space is calm: the camera and the planets live in slow time and the view turns no faster than TURN; only the children's ships are brisk
    const S = P.sys, real = S.t == null ? 1 : clamp(t - S.t, 0, 6); S.t = t; const dt = real * SLOW, now = (S.now = (S.now || 0) + dt);
    for (const o of S.bodies) { if (o.of) continue; const q = (o.th || 0) + (o.swim || o.comet ? t * 0.6 : now) * (o.w || 0);
      if (o.comet) { const e = 13 * Math.cos(q), f = 5 * Math.sin(q), c = Math.cos(o.tw), s = Math.sin(o.tw); o.pos = [(e - 9) * c - f * s, 1.2 * Math.sin(q * 2), (e - 9) * s + f * c]; }
      else if (o.a) o.pos = [Math.cos(q) * o.a, (o.lift || 0) + Math.sin(q + o.a) * o.tip * 0.5, Math.sin(q) * o.a]; }
    for (const o of S.bodies) if (o.of) { const q = o.th + now * 2 * o.w; o.pos = [o.of.pos[0] + Math.cos(q) * o.a, o.of.pos[1] + Math.sin(q) * o.a * o.tip, o.of.pos[2] + Math.sin(q) * o.a]; }
    // the flight: glide to the next sight, swing round it with the sight to one side, go on
    if (now > S.until) { const from = S.pos; let best = 1e9, n = S.i; for (let k = 1; k <= 7; k++) { const j = (S.i + k) % S.stops.length, v = V(S.stops[j].pos, from, -1), h = Math.atan2(v[0], v[2]) - S.yaw, q = len(v) * (1 + Math.abs(Math.atan2(Math.sin(h), Math.cos(h)))); if (q < best) { best = q; n = j; } } if (n !== S.i + 1) { const m = (S.i + 1) % S.stops.length; [S.stops[m], S.stops[n]] = [S.stops[n], S.stops[m]]; } S.i = (S.i + 1) % S.stops.length; const b = S.stops[S.i], v = V(from, b.pos, -1); S.goal = b; S.a0 = Math.atan2(v[2], v[0]); S.t0 = now; S.turn = S.r() < 0.5 ? -1 : 1; S.up = S.r.r(-0.25, 0.6); S.until = now + 820 + best * 22; }
    if (S.goal) {
      const b = S.goal, u = (now - S.t0) / (S.until - S.t0), a = S.a0 + S.turn * 2.1 * u, D = b.R * 1.9 + 1.7, side = [Math.sin(a), 0, -Math.cos(a)], k1 = 1 - Math.exp(-0.011 * dt), k2 = 1 - Math.exp(-0.016 * dt);
      const want = V(b.pos, [Math.cos(a) * D, S.up * (b.R + 0.6), Math.sin(a) * D], 1), at = V(b.pos, side, S.turn * (b.R * 0.75 + 0.35)); let dv = V(want, S.p1, -1), m = len(dv) * k1, top = 0.05 * dt; S.p1 = V(S.p1, dv, m > top ? (k1 * top) / m : k1); S.pos = V(S.pos, V(S.p1, S.pos, -1), k2);
      S.l1 = V(S.l1, V(at, S.l1, -1), k1); S.look = V(S.look, V(S.l1, S.look, -1), k2);
    }
    for (const o of S.solid) { const v = V(S.pos, o.pos, -1), q = len(v) || 1, min = o.R * 1.25 + 0.95; if (q < min) S.pos = V(S.pos, v, (min - q) / q); } // never into a planet: slide round it
    const f = V(S.look, S.pos, -1), L = len(f) || 1; const yaw = Math.atan2(f[0], f[2]); if (!S.aimed) { S.aimed = 1; S.yaw = yaw; } const turn = clamp(Math.atan2(Math.sin(yaw - S.yaw), Math.cos(yaw - S.yaw)) * 0.006, -TURN, TURN), lift = clamp((clamp(Math.asin(f[1] / L), -0.4, 0.4) - S.pitch) * 0.006, -TURN, TURN) * 0.6; S.vy = (S.vy || 0) + (turn - (S.vy || 0)) * 0.02 * real; S.vp = (S.vp || 0) + (lift - (S.vp || 0)) * 0.02 * real; S.yaw += S.vy * real; S.pitch += S.vp * real;
    const cy = Math.cos(S.yaw), sy = Math.sin(S.yaw), cp = Math.cos(S.pitch), sp = Math.sin(S.pitch), cam = P.cam || 0;
    for (const o of S.bodies) { const v = V(o.pos, S.pos, -1), fw = v[0] * sy + v[2] * cy, z = fw * cp + v[1] * sp; o.cx = v[0] * cy - v[2] * sy; o.cy = v[1] * cp - fw * sp; o.d = z; if (o.swim) { const q = o.th + t * o.w; o.face = -Math.sin(q) * cy - Math.cos(q) * sy > 0 ? -1 : 1; } o.x = o.cx + cam; if (o.d < 0.35) { o.d = 99; o.cx = 1e4; } }
  },
  /** the far sky turns with the camera: the picture and its mirror image, joined, go round once per full turn */
  sky(g, P) { const B = P.back, k = 1.24, w = B.width * k, h = P.h * k, S = P.sys, per = 2 * w, o = (((S.yaw / TAU) * per) % per + per) % per, y = -(h - P.h) * (0.5 - S.pitch * 0.8); for (let i = 0, x = -o; x < P.w; i++, x += w) { if (x + w < 0) continue; if (i % 2) { g.setTransform(-1, 0, 0, 1, x + w, y); g.drawImage(B, -1.5, 0, w + 3, h); } else { g.setTransform(1, 0, 0, 1, x, y); g.drawImage(B, -1.5, 0, w + 3, h); } } g.setTransform(1, 0, 0, 1, 0, 0); },
  init(W, H, r) {
    const hl = sprite(128, 128, (g) => { g.fillStyle = rad(g, 64, 64, 64, [[0, 'rgba(235,240,255,.3)'], [0.5, 'rgba(215,222,255,.17)'], [1, 'rgba(200,210,255,0)']]); g.fillRect(0, 0, 128, 128); });
    const star = sprite(64, 64, (g) => { g.fillStyle = rad(g, 32, 32, 22, [[0, 'rgba(255,255,230,1)'], [0.3, 'rgba(255,240,170,.45)'], [1, 'rgba(255,230,170,0)']]); g.fillRect(0, 0, 64, 64); g.fillStyle = '#fffdf0'; g.beginPath(); for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4, q = i % 2 ? 4 : 31; g.lineTo(32 + Math.cos(a) * q, 32 + Math.sin(a) * q); } g.fill(); });
    return { halo: hl, star, met: tail(420, 50, ['255,220,130', '255,140,180', '255,255,255']), s: Array.from({ length: 44 }, () => [r(), r(), r.r(0.5, 1.6), r() * 6]), m: Array.from({ length: 4 }, (_, i) => [r(), r.r(0.0012, 0.0019), i * 0.25 + r() * 0.15, r()]) };
  },
  behind(g, W, H, t, A, _, P) {
    const S = P.sys, u = Math.max(W, H) / 1000, span = W * 1.3, off = S.yaw * P.U * 0.8; for (const [x, y, s, p] of A.s) { const k = 0.5 + 0.5 * Math.sin(t * 0.035 * (0.6 + s * 0.4) + p), w = 26 * s * u * (0.7 + 0.5 * k), X = (((x * span - off) % span) + span) % span - W * 0.15; g.globalAlpha = 0.25 + 0.75 * k; g.drawImage(A.star, X - w / 2, y * H * 1.1 + S.pitch * P.U * 0.6 - w / 2, w, w); } g.globalAlpha = 1;
    const cy = Math.cos(S.yaw), sy = Math.sin(S.yaw), cp = Math.cos(S.pitch), sp = Math.sin(S.pitch), m = (v, n) => (((v % n) + n) % n) - n / 2; g.fillStyle = '#e8f0ff'; // star dust close by: this is what makes it feel like flying
    for (const [a, b, c, s] of S.dust) { const x = m(a - S.pos[0], 9), y = m(b - S.pos[1], 6), z = m(c - S.pos[2], 9), fw = x * sy + z * cy, d = fw * cp + y * sp; if (d < 0.25) continue; const X = W / 2 + ((x * cy - z * sy) * P.U) / d, Y = H * MID - ((y * cp - fw * sp) * P.U) / d, q = Math.min(5, (s * 1.5) / d) * u; g.globalAlpha = clamp((4.5 - d) / 2, 0, 0.8); g.fillRect(X, Y, q + 0.6, q + 0.6); } g.globalAlpha = 1;
    for (const [x, v, o, y] of A.m) { const c = t * v + o, q = (c % 1) / 0.16, n = Math.floor(c); if (q > 1) continue; const X = ((x + n * 0.618) % 1) * W * 0.9 + q * W * 0.3, Y = ((y + n * 0.38) % 1) * H * 0.5 + q * W * 0.17, z = 0.42 * u; g.globalAlpha = Math.sin(q * Math.PI); g.setTransform(0.87 * z, 0.5 * z, -0.5 * z, 0.87 * z, X, Y); g.drawImage(A.met, -395, -25); } g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1;
  },
  front() {},
};
