// Small ambient decoration shared by the worlds. Each thing is painted once; the worlds only move the sprites about.
import { mk, lin, rad, ell, light, sprite, TAU } from './paint.js';
/** draw img centred on x, y: w wide, mirrored (fx -1), turned (a) */
export function put(g, img, x, y, w, fx = 1, a = 0, sy = 1) { const k = w / img.width, c = Math.cos(a) * k, s = Math.sin(a) * k; g.setTransform(c * fx, s * fx, -s * sy, c * sy, x, y); g.drawImage(img, -img.width / 2, -img.height / 2); g.setTransform(1, 0, 0, 1, 0, 0); }
export const mod = (v) => ((v % 1) + 1) % 1;
export const twinkle = (c = '255,240,170') => sprite(64, 64, (g) => { g.fillStyle = rad(g, 32, 32, 26, [[0, `rgba(${c},.9)`], [0.35, `rgba(${c},.35)`], [1, `rgba(${c},0)`]]); g.fillRect(0, 0, 64, 64); g.fillStyle = '#fffdf0'; g.beginPath(); for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4, q = i % 2 ? 4 : 30; g.lineTo(32 + Math.cos(a) * q, 32 + Math.sin(a) * q); } g.fill(); });
export const glow = (c, a = 0.8) => sprite(96, 96, (g) => { g.fillStyle = rad(g, 48, 48, 48, [[0, `rgba(${c},${a})`], [0.4, `rgba(${c},${a * 0.35})`], [1, `rgba(${c},0)`]]); g.fillRect(0, 0, 96, 96); });
export const balloon = (cols) => light(sprite(200, 290, (g) => {
  g.save(); g.beginPath(); g.moveTo(74, 196); g.bezierCurveTo(-34, 110, 20, 6, 100, 6); g.bezierCurveTo(180, 6, 234, 110, 126, 196); g.closePath(); g.clip(); for (let i = 0; i < 7; i++) { const k = 1 - i / 3.5, rx = 92 * Math.abs(k); g.fillStyle = cols[i % cols.length]; if (k > 0) ell(g, 100, 96, rx, 112, cols[i % cols.length]); } for (let i = 0; i < 7; i++) { g.fillStyle = 'rgba(255,255,255,.9)'; g.beginPath(); g.arc(22 + i * 26, 118 + Math.sin((i / 6) * Math.PI) * 12, 7, 0, TAU); g.fill(); } g.restore();
  g.strokeStyle = '#a8744a'; g.lineWidth = 3; g.beginPath(); g.moveTo(78, 196); g.lineTo(84, 240); g.moveTo(122, 196); g.lineTo(116, 240); g.stroke(); g.fillStyle = lin(g, 0, 238, 0, 276, [[0, '#e0a060'], [1, '#a8683c']]); g.beginPath(); g.roundRect ? g.roundRect(78, 238, 44, 38, 8) : g.rect(78, 238, 44, 38); g.fill(); g.fillStyle = '#ffd98a'; g.fillRect(76, 236, 48, 7);
}), { rim: 0.2 });
export const fish = (a, b) => light(sprite(90, 54, (g) => { g.fillStyle = b; g.beginPath(); g.moveTo(24, 27); g.quadraticCurveTo(4, 2, 3, 10); g.quadraticCurveTo(10, 27, 3, 44); g.quadraticCurveTo(4, 52, 24, 27); g.fill(); g.beginPath(); g.moveTo(40, 12); g.quadraticCurveTo(52, -4, 66, 12); g.fill(); ell(g, 52, 27, 33, 17, a); g.save(); g.globalCompositeOperation = 'source-atop'; g.fillStyle = b; g.fillRect(44, 0, 7, 54); g.fillRect(60, 0, 5, 54); g.restore(); ell(g, 73, 23, 4.4, 4.8, '#fff'); ell(g, 74.4, 23, 2.6, 3, '#3b2a4a'); }), { rim: 0.2 });
export const butterfly = (a, b) => sprite(70, 60, (g) => { for (const s of [-1, 1]) { ell(g, 35 + s * 16, 21, 16, 17, a, s * 0.5); ell(g, 35 + s * 12, 42, 11, 12, b, -s * 0.4); ell(g, 35 + s * 18, 19, 7, 8, '#fff6', s * 0.5); ell(g, 35 + s * 12, 43, 4, 5, '#fff8'); } ell(g, 35, 32, 3, 15, '#5a3a5a'); });
export { mk };

/** a bird seen from the side, three wing positions: [down, level, up]. kind: 0 parrot, 1 crane, 2 toucan, 3 swallow */
export function flier(kind, [a, b, c2, beak]) {
  return [1, 0.1, -1].map((v) => sprite(240, 200, (g) => {
    const wing = (x, col, k) => { g.fillStyle = col; g.beginPath(); g.moveTo(x + 24, 98); g.quadraticCurveTo(x + 6, 98 + v * 50 * k, x - 34, 98 + v * 84 * k - 6); g.quadraticCurveTo(x - 46, 98 + v * 40 * k, x - 22, 104); g.closePath(); g.fill(); g.strokeStyle = 'rgba(60,40,80,.28)'; g.lineWidth = 3; g.stroke(); };
    wing(132, c2, 0.85); const long = kind === 1;
    if (long) { g.strokeStyle = '#ff8f6a'; g.lineWidth = 5; g.lineCap = 'round'; for (const y of [106, 112]) { g.beginPath(); g.moveTo(80, 106); g.lineTo(14, y); g.stroke(); } }
    g.fillStyle = kind === 3 ? a : c2; g.beginPath(); g.moveTo(86, 96); g.lineTo(kind ? 46 : 10, kind === 3 ? 78 : 96); g.lineTo(kind === 3 ? 66 : 30, 104); g.lineTo(kind ? 46 : 14, 116); g.lineTo(88, 110); g.fill();
    ell(g, 118, 102, 42, 19, a, -0.06); ell(g, 124, 110, 30, 9, b, -0.06);
    if (long) { g.strokeStyle = a; g.lineWidth = 11; g.beginPath(); g.moveTo(150, 98); g.quadraticCurveTo(178, 96, 196, 84); g.stroke(); }
    const X = long ? 200 : 164, Y = long ? 82 : 90, R = long ? 12 : 20; ell(g, X, Y, R, R, a); if (kind === 2) ell(g, X + 6, Y + 2, 12, 12, b);
    g.fillStyle = beak; g.beginPath(); if (kind === 2) { g.moveTo(X + 12, Y - 12); g.quadraticCurveTo(X + 52, Y - 16, X + 56, Y + 8); g.quadraticCurveTo(X + 30, Y + 14, X + 12, Y + 10); } else { g.moveTo(X + R * 0.7, Y - 7); g.lineTo(X + R + (long ? 26 : 16), Y + 3); g.lineTo(X + R * 0.7, Y + 8); } g.fill();
    ell(g, X + 5, Y - 3, 4, 4.6, '#33233a'); ell(g, X + 3.8, Y - 4.6, 1.5, 1.5, '#fff'); ell(g, X - 4, Y + 7, 4.5, 3, 'rgba(255,140,170,.7)'); wing(122, kind === 1 ? '#ffffff' : b, 1);
  }));
}
export const kite = (a, b) => sprite(220, 300, (g) => { g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 3; g.beginPath(); g.moveTo(110, 130); g.bezierCurveTo(90, 190, 150, 220, 112, 296); g.stroke(); [[106, 178], [128, 214], [124, 252]].forEach(([x, y], i) => { g.fillStyle = i % 2 ? b : a; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(x, y); g.lineTo(x + s * 20, y - 9); g.lineTo(x + s * 20, y + 9); g.fill(); } }); const P = [[110, 8], [186, 66], [110, 136], [34, 66]]; for (let i = 0; i < 4; i++) { const [p, q] = [P[i], P[(i + 1) % 4]]; g.fillStyle = i % 2 ? a : b; g.beginPath(); g.moveTo(110, 66); g.lineTo(...p); g.lineTo(...q); g.fill(); } ell(g, 92, 62, 6, 7, '#33233a'); ell(g, 128, 62, 6, 7, '#33233a'); g.strokeStyle = '#33233a'; g.lineWidth = 4; g.beginPath(); g.arc(110, 72, 11, 0.3, Math.PI - 0.3); g.stroke(); });
