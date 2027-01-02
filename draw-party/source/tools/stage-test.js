import { Stage } from '../src/world/stage.js';
import { FRIENDS } from '../src/world/beast.js';
import { getRig, demoDrawing, encodeDrawing, K_PAGE } from '../../../poke-park/source/src/games/zoo/model.js';
window.demo = (k, d = 2) => { const r = getRig(k, K_PAGE, d); return encodeDrawing(r, demoDrawing(r)); };
window.mkStage = (hab, seed) => { const c = document.querySelector('canvas'); const s = (window.S = new Stage(c, hab, seed)); return s; };
window.fill = async (n) => { const k = FRIENDS[S.hab]; await S.restore(Array.from({ length: n }, (_, i) => ({ id: 'x' + i, o: demo(k[i % k.length], 1 + (i % 3)) }))); };
window.run = (n) => { const t = performance.now(); for (let i = 0; i < n; i++) S.step(1); const u = performance.now() - t; S.draw(); return [u / n, 0]; };
