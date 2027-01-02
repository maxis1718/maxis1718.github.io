// A drawn animal living in the 3D world: smooth hi-res bake of her colours + motion with depth.
import { ANIMALS, HABITATS } from '../../../../poke-park/source/src/games/zoo/animals.js';
import { getRig, decodeDrawing, finalPaints, cellPaint, drawRig, K_PAGE } from '../../../../poke-park/source/src/games/zoo/model.js';
import { bakePart } from '../../../../poke-park/source/src/games/zoo/shapes.js';
import { pose } from '../../../../poke-park/source/src/games/zoo/motion.js';
import { mk, lin, grain, clamp, lerp, TAU } from './paint.js';
import { start, drive } from './traffic.js';
import { GRASSLAND } from './grassland.js';
import { DINOS } from './dinos.js';
import { POLAR } from './polarpals.js';
import { FARM } from './farmyard.js';
import { VEHICLES } from './vehicles.js';

// one more friend for the sea
if (!ANIMALS.jelly) {
  const part = (id, role, piv, z, regs, o = {}) => ({ id, role, piv, z, regs, parent: id === 'body' ? null : 'body', ...o });
  const eye = (x, y) => [{ s: ['e', x, y, 3, 3.5, 0], fixed: '#3b2a2a', nl: 1, eye: 1 }, { s: ['c', x - 1, y - 1.3, 1.2], fixed: '#ffffff', nl: 1, on: 1, eye: 1 }];
  ANIMALS.jelly = { hab: 'sea', move: 'jet', size: 0.8, voice: 'blub', front: 1, parts: [
    ...[0, 1, 2, 3, 4].map((i) => { const x = 30 + i * 10, b = i % 2 ? 1 : -1; return part('t' + i, 'tent', [x, 46], i % 2 ? -1 : -2, [{ s: ['l', [x, 46, x + b * 9, 70, x - b * 5, 95], i % 2 ? 6 : 4.5], c: '#d9a8ff', g: [['body', 1], ['t' + (i % 2), 3]] }], { ph: i }); }),
    part('body', 'body', [50, 34], 0, [
      { s: ['q', [20, 50, 20, 16, 50, 2, 80, 16, 80, 50, 50, 54]], c: '#b98cff' },
      { s: [[ 'c', 29, 50, 7.5 ], ['c', 43, 52, 7.5], ['c', 57, 52, 7.5], ['c', 71, 50, 7.5]], c: '#ffc0e6', lv: 1, g: [['rim', 9]] },
      { s: [['c', 36, 20, 4], ['c', 52, 13, 4.6], ['c', 66, 21, 3.6]], c: '#e6d0ff', lv: 2, on: 1 },
      ...eye(41, 34), ...eye(59, 34), { s: ['l', [47, 40, 50, 43, 53, 40], 2], ink: 1, on: 1 },
      { s: ['e', 34, 40, 3, 1.9, 0], fixed: '#ffb3c1', nl: 1, on: 1 }, { s: ['e', 66, 40, 3, 1.9, 0], fixed: '#ffb3c1', nl: 1, on: 1 },
    ]) ] };
}
for (const k in VEHICLES) ANIMALS[k] ||= VEHICLES[k];
for (const set of [GRASSLAND, DINOS, POLAR, FARM]) for (const k in set) ANIMALS[k] ||= set[k];
export { ANIMALS };
export const FRIENDS = { sea: [...HABITATS.sea, 'jelly'], savanna: [...HABITATS.savanna, ...Object.keys(GRASSLAND), 'butterfly', 'parrot', 'owl', 'frog'], dino: Object.keys(DINOS), polar: [...Object.keys(POLAR), 'owl', 'rabbit'], farm: [...Object.keys(FARM), 'bee', 'butterfly', 'rabbit'], city: Object.keys(VEHICLES).filter((k) => VEHICLES[k].hab === 'city'), space: Object.keys(VEHICLES).filter((k) => VEHICLES[k].hab === 'space') };
export const NAMES = { lion: '獅子', elephant: '大象', giraffe: '長頸鹿', zebra: '斑馬', rabbit: '兔子', rhino: '犀牛', fish: '小魚', whale: '鯨魚', octopus: '章魚', turtle: '海龜', dolphin: '海豚', kangaroo: '袋鼠', hippo: '河馬', croc: '鱷魚', ostrich: '鴕鳥', flamingo: '紅鶴', peacock: '孔雀', snake: '小蛇', hedgehog: '刺蝟', camel: '駱駝', butterfly: '蝴蝶', parrot: '鸚鵡', owl: '貓頭鷹', frog: '青蛙', trex: '暴龍', trike: '三角龍', brachio: '長頸龍', stego: '劍龍', ankylo: '甲龍', ptero: '翼龍', raptor: '迅猛龍', parasaur: '鴨嘴龍', spino: '棘龍', pachy: '厚頭龍', hatchling: '恐龍寶寶', penguin: '企鵝', polarbear: '北極熊', seal: '海豹', walrus: '海象', arcticfox: '北極狐', reindeer: '麋鹿', snowman: '雪人', mammoth: '長毛象', yeti: '雪怪', husky: '哈士奇', tractor: '拖拉機', cow: '乳牛', pig: '小豬', sheep: '綿羊', hen: '母雞', rooster: '公雞', duck: '小鴨', horse: '馬兒', goat: '山羊', puppy: '小狗', cat: '小貓', scarecrow: '稻草人', bee: '蜜蜂', crab: '螃蟹', jelly: '水母', scooter: '速克達', motorbike: '摩托車', car: '汽車', truck: '卡車', digger: '挖土機', plane: '飛機', bus: '公車', firetruck: '消防車', police: '警車', ambulance: '救護車', dumper: '翻斗車', mixer: '水泥車', train: '火車', jumbo: '大客機', biplane: '雙翼機', heli: '直升機', booster: '回收火箭', jetpack: '噴射太空人', rover: '月球車', lander: '登月小艇', scope: '太空望遠鏡', alien: '外星人', robot: '機器人', mothership: '飛碟母艦', startrain: '銀河列車', racer: '星際賽車', capsule: '返回艙', shootstar: '流星', planetpal: '小星球', rocket: '火箭', ufo: '飛碟', shuttle: '太空梭', station: '太空站', astro: '太空人', starship: '星際飛船' };
const ADJ = ['愛笑', '貪睡', '愛跳舞', '肚子餓', '害羞', '愛唱歌', '超勇敢', '軟綿綿', '圓滾滾', '愛冒險', '好奇', '慢吞吞', '愛打滾', '亮晶晶', '笑咪咪'];
const ADJ_CITY = ['愛兜風', '笑咪咪', '超勇敢', '愛唱歌', '亮晶晶', '愛冒險', '好奇', '慢吞吞', '愛幫忙', '圓滾滾', '力氣大', '跑得快', '愛按喇叭', '肚子餓'];
const ADJ_SPACE = ['亮晶晶', '超勇敢', '愛冒險', '好奇', '愛旅行', '愛轉圈圈', '飛得快', '笑咪咪', '愛唱歌', '慢吞吞', '愛數星星', '圓滾滾', '貪睡', '肚子餓'];
const any = (a) => a[(Math.random() * a.length) | 0];
export const nickname = (hab) => any(hab === 'city' ? ADJ_CITY : hab === 'space' ? ADJ_SPACE : ADJ) + '的' + NAMES[any(FRIENDS[hab] || FRIENDS.sea)];
// any known friend is welcome in any world: a child may finish just after the host changed place
export const valid = (hab, o) => !!o && Object.values(FRIENDS).some((l) => l.includes(o.a));

const K = 3.2, pause = () => new Promise((r) => setTimeout(r, 0));
/** Hi-res, softly lit part canvases. Works part by part so a new arrival never freezes the scene. */
export async function bake(o) {
  const d = clamp(o.d | 0, 0, 3), hi = getRig(o.a, K_PAGE, d), dr = decodeDrawing(hi, o), dom = finalPaints(hi, dr), rig = getRig(o.a, K, d), out = [];
  for (const p of rig.parts) {
    const pi = p.pi, Pl = p.P, Ph = hi.parts[pi].P;
    const col = (ri, i) => {
      const rid = hi.parts[pi].rid ? hi.parts[pi].rid[ri] : null; if (rid == null) return null;
      const hx = Math.floor(((Pl.gx0 + (i % Pl.gw) + 0.5) / K) * K_PAGE) - Ph.gx0, hy = Math.floor(((Pl.gy0 + ((i / Pl.gw) | 0) + 0.5) / K) * K_PAGE) - Ph.gy0;
      for (let r = 0; r < 3; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) { if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue; const x = hx + dx, y = hy + dy; if (x < 0 || y < 0 || x >= Ph.gw || y >= Ph.gh) continue; const j = y * Ph.gw + x; if (Ph.lbl[j] === ri) return cellPaint(hi, dr, dom, pi, ri, j); }
      return dr.fills[rid] || dom[rid];
    };
    const b = bakePart(Pl, col, (ri) => { const rid = p.rid ? p.rid[ri] : null; return rid != null ? rig.regions[rid].fixed : null; }, 0);
    const shut = p.pd.regs.some((g) => g.eye) ? shutEyes(p, b) : null;
    out.push({ c: soft(b.c, Pl), blink: shut && soft(shut, Pl) }); await pause();
  }
  return { rig, canv: out };
}
function shutEyes(p, b) { // closed eyes: the skin around the eye + a curved lash line
  const P = p.P, c = mk(P.gw, P.gh), g = c.getContext('2d'); g.drawImage(b.c, 0, 0);
  const sh = p.pd.regs.filter((r) => r.eye && (Array.isArray(r.s[0]) ? r.s[0] : r.s)[0] === 'e').map((r) => r.s);
  for (const [, x, y, rx, ry] of sh) { const X = x * K - P.gx0, Y = y * K - P.gy0, px = b.px[clamp(Math.round(Y), 0, P.gh - 1) * P.gw + clamp(Math.round(X + rx * K + 5), 0, P.gw - 1)]; g.fillStyle = px >>> 24 ? `rgb(${px & 255},${(px >> 8) & 255},${(px >> 16) & 255})` : '#fff'; g.beginPath(); g.ellipse(X, Y, rx * K + 3, ry * K + 3, 0, 0, TAU); g.fill(); g.strokeStyle = '#3b2a2a'; g.lineWidth = 4; g.lineCap = 'round'; g.beginPath(); g.arc(X, Y - 2, rx * K, 0.3, Math.PI - 0.3); g.stroke(); }
  return c;
}
function soft(src, P) { // anti-aliased edge, thicker ink line, round volume, rim light, fur grain
  const w = P.gw, h = P.gh, c = mk(w, h), g = c.getContext('2d'); g.imageSmoothingEnabled = true;
  const ink = mk(w, h), q = ink.getContext('2d'); for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1], [0.7, 0.7], [-0.7, 0.7], [0.7, -0.7], [-0.7, -0.7]]) q.drawImage(src, x * 1.5, y * 1.5); q.globalCompositeOperation = 'source-in'; q.fillStyle = '#4a2c2a'; q.fillRect(0, 0, w, h);
  g.drawImage(ink, 0, 0); g.drawImage(src, 0, 0); g.globalAlpha = 0.5; g.drawImage(src, 0.5, 0.5); g.globalAlpha = 1;
  const edge = (dx, dy, col) => { const e = mk(w, h), s = e.getContext('2d'); s.drawImage(src, 0, 0); s.globalCompositeOperation = 'source-in'; s.fillStyle = col; s.fillRect(0, 0, w, h); s.globalCompositeOperation = 'destination-out'; for (let i = 1; i <= 4; i++) { s.globalAlpha = 0.45; s.drawImage(src, dx * i, dy * i); } return e; };
  const m = clamp(Math.min(w, h) * 0.05, 1.5, 6);
  g.globalCompositeOperation = 'source-atop'; g.globalAlpha = 0.3; g.drawImage(edge(-m * 0.6, -m, '#2a1f5a'), 0, 0); g.globalAlpha = 0.5; g.drawImage(edge(m * 0.5, m * 0.8, '#fffbe8'), 0, 0); g.globalAlpha = 1;
  g.fillStyle = lin(g, w * 0.3, 0, w * 0.6, h, [[0, 'rgba(255,252,230,.26)'], [0.5, 'rgba(255,252,230,0)'], [1, 'rgba(40,25,90,.24)']]); g.fillRect(0, 0, w, h);
  g.globalAlpha = 0.45; g.fillStyle = g.createPattern(grain(), 'repeat'); g.fillRect(0, 0, w, h);
  return c;
}

const AIR = { glide: 1, fly: 1, flutter: 1, buzz: 1 }; // up in the sky
const rr = (a, b) => a + Math.random() * (b - a);
/** Motion. World: x (sideways), d (distance, 1 = at the glass), y (height above the ground). */
export class Beast {
  constructor(o, baked, W, fresh) {
    Object.assign(this, baked); this.born = W.t || 0; this.o = o; this.key = o.a; this.def = ANIMALS[o.a]; this.W = W;
    const mv = this.def.move; this.mv = mv; this.floor = !W.S.noGround && (mv === 'walk' || mv === 'hop' || mv === 'crawl' || mv === 'drive');
    this.size = W.sizeOf(this.def); this.roll = 0; this.wheel = 0.01;
    // fields read by the shared pose()
    Object.assign(this, { t: rr(0, 500), g: 0, u: 1, vx: 0, vy: 0, rot: 0, jump: 0, sq: 0, happy: 0, spin: 0, loop: 0, greet: 0, moving: 0, state: 'go', ground: this.floor });
    this.turn = Math.random() < 0.5 ? 1 : -1; this.face = this.turn; this.wait = 0; this.blink = rr(60, 200); this.v = 0; this.trail = 0;
    if (mv === 'drive' && W.S.traffic) { this.d = 1; start(this, fresh, o.side === -1 || o.side === 1 ? o.side : Math.random() < 0.5 ? -1 : 1); this.goal(this.tx, this.d); return; }
    if (fresh) { const s = o.side === -1 || o.side === 1 ? o.side : Math.random() < 0.5 ? -1 : 1; this.d = rr(1.35, 2.1); this.x = s * (W.vis(this.d) + this.size * 0.7); this.y = this.floor ? 0 : this.freeY(this.d, 0.5); this.goal(rr(-0.35, 0.35) * W.vis(1.7), rr(1.35, 2)); this.turn = this.face = -s; }
    else { const p = this.openSpot(); this.x = p.x; this.d = p.d; this.y = p.y; this.next(); }
  }
  /** in town planes keep to the sky: never lower on the screen than this, whatever the distance (cars on the flyover stay below) */
  floorY(d) { const W = this.W; return AIR[this.mv] && W.S.sky0 ? ((W.groundY(d) - W.h * W.S.sky0) * d) / W.U + this.size * 0.5 : this.size * 0.5; }
  freeY(d, k = Math.random()) { const W = this.W, top = W.topY(d) - this.size * 0.75, lo = W.S.sky0 && AIR[this.mv] ? this.floorY(d) : this.size * 0.55 + (AIR[this.mv] && !W.S.noGround ? 0.45 * top : 0); return lo + Math.max(0, top - lo) * clamp(k, 0.04, 0.96); }
  /** of several random places take the one farthest (on screen) from everybody else's place and plan */
  openSpot() {
    const W = this.W; let best = null, bs = -1;
    // keep about half of the friends close enough to enjoy from the sofa
    let near = 0, all = 0; for (const o of W.beasts) if (o !== this && !o.leaving) { all++; if ((o.td ?? o.d) < 2.15) near++; }
    const u = Math.random(), band = near < all * 0.55 || u < 0.25 ? 0 : u < 0.72 ? 1 : 2, [d0, d1] = [[1.25, 2.1], [2.1, 3.2], [3.2, W.far]][band];
    for (let i = 0; i < 16; i++) {
      const d = Math.min(W.far, rr(d0, d1)), x = rr(-0.84, 0.84) * W.vis(d), y = this.floor ? 0 : this.freeY(d), a = W.screen(x, d, y);
      let s = 1e9; for (const o of W.beasts) { if (o === this || o.leaving) continue; for (const q of [W.screen(o.x, o.d, o.y), W.screen(o.tx ?? o.x, o.td ?? o.d, o.ty ?? o.y)]) s = Math.min(s, Math.hypot(a.x - q.x, a.y - q.y) / ((this.size / d + o.size / o.d) * W.U)); }
      if (s > bs) { bs = s; best = { x, d, y }; }
    }
    return best;
  }
  goal(x, d, y, next) { this.tx = x; this.td = d; this.ty = this.floor ? 0 : y ?? this.freeY(d); this.then = next || null; this.life = 2400; }
  next() {
    if (this.road) return; // traffic.js steers cars
    const W = this.W, k = Math.random();
    if (this.then) { const f = this.then; this.then = null; f(); return; }
    if (k < 0.13) { // wander off past the edge, then come back from there
      const d = Math.min(W.far, rr(1.5, 4.2)), s = this.x > 0 ? 1 : -1, out = W.vis(d) + this.size * rr(0.55, 1); this.goal(s * out, d, undefined, () => { this.wait = rr(30, 120); const p = this.openSpot(); this.goal(p.x, p.d, p.y); }); return;
    }
    if (k < 0.22) { this.goal(rr(-0.7, 0.7) * W.vis(W.far), W.far * rr(0.88, 1)); return; } // far, far away
    if (k < 0.42 && W.gate && !this.floor && this.size < 0.5 * W.fitA) { // through the cave
      const q = W.gate, s = this.x < q.x ? -1 : 1; this.goal(q.x - s * 0.02, q.d + 0.9, q.y * 1.6, () => this.goal(q.x, q.d, q.y, () => { this.wait = rr(40, 130); this.goal(q.x + rr(-0.1, 0.1), q.d - 1, q.y * 1.1); })); return;
    }
    if ((this.key === 'plane' || this.key === 'biplane') && Math.random() < 0.4) this.loop = 1;
    const p = this.openSpot(); this.goal(p.x, p.d, p.y);
  }
  leave() { if (this.leaving) return; this.leaving = 1; this.wait = 0; if (this.road) return; const d = Math.min(this.W.far, clamp(this.d, 1.4, 3.2)), s = this.x >= 0 ? 1 : -1; this.goal(s * (this.W.vis(d) + this.size * 1.4), d, this.y); }
  poke() { this.happy = 50; if (!this.floor) this.spin = 1; this.wait = 0; }
  update(dt) {
    const W = this.W, mv = this.mv; this.t += dt; this.happy = Math.max(0, this.happy - dt); if (this.spin > 0) this.spin = Math.max(0, this.spin - dt / 45); this.sq *= Math.pow(0.85, dt);
    this.blink -= dt; if (this.blink < -8) this.blink = rr(90, 300);
    if (this.road) { drive(this, dt); return; }
    const pace = { swim: 0.0044, jet: 0.0027, walk: 0.0034, hop: 0.0046, crawl: 0.0024, drive: 0.0056, glide: 0.0062, fly: 0.0052, flutter: 0.0036, buzz: 0.0042 }[mv] * W.fit * (this.leaving ? 0.8 : 1) * (W.S.pace || 1);
    let dx = this.tx - this.x, dd = (this.td - this.d) * 0.55, dy = this.ty - this.y; const L = Math.hypot(dx, dd, dy); this.life -= dt;
    let want = 0;
    if (this.wait > 0 && !this.leaving) this.wait -= dt;
    else if (L < 0.05 || this.life < 0) { if (this.leaving) { this.gone = true; return; } this.wait = Math.random() < 0.55 ? rr(40, 200) : 0; this.next(); }
    else want = 1;
    if (mv === 'jet') want *= Math.sin(this.t * 0.05) > 0.35 ? 2.3 : 0.45;
    if (this.loop > 0) this.loop = Math.max(0, this.loop - dt / 110);
    if (mv === 'hop') { if (this.jump > 0) { this.jump -= dt / 28; if (this.jump <= 0) { this.jump = 0; this.sq = 1; this.rest = rr(6, 26); } } else if (want && (this.rest = (this.rest || 0) - dt) <= 0) { this.jump = 1; this.sq = -0.6; } want = this.jump > 0 ? 1.7 : 0; }
    this.v += (want - this.v) * (mv === 'hop' ? 0.5 : 0.045) * dt;
    const sp = (pace * this.v * dt) / Math.max(L, 1e-4); this.roll += (pace * this.v * dt) / (this.size * 0.11); this.x += dx * sp; this.d += (dd / 0.55) * sp; this.y += dy * sp;
    // keep a little room from the others
    if (!this.leaving) for (const o of W.beasts) { if (o === this || o.leaving || o.road || Math.abs(o.d - this.d) > 0.9) continue; const ax = this.x - o.x, ay = this.floor ? 0 : this.y - o.y, q = Math.hypot(ax, ay) || 0.01, near = (this.size + o.size) * 0.62; if (q < near) { const f = (1 - q / near) * (mv === 'drive' ? 0.014 : 0.0026) * dt; this.x += (ax / q) * f || f; if (mv === 'drive') continue; if (!this.floor) this.y = Math.max(this.size * 0.5, this.y + (ay / q) * f); this.d = clamp(this.d + (this.d >= o.d ? 1 : -1) * f, 1.1, W.far + 0.3); } }
    if (!this.floor && W.S.sky0) this.y = Math.max(this.y, this.floorY(this.d));
    this.moving = this.v > 0.12 ? 1 : 0;
    const side = dx / Math.max(L, 1e-4); if (!this.def.front && Math.abs(side) > 0.16 && want) this.face = side > 0 ? 1 : -1;
    this.turn += (this.face - this.turn) * 0.075 * dt; if (Math.abs(this.turn) < 0.45) this.turn = 0.45 * (this.face || 1); // never a paper-thin sliver: jump through the edge-on part
    this.away = lerp(this.away || 0, Math.min(1, Math.abs(dd) / Math.max(Math.hypot(dx, dd), 1e-4)) * this.moving, 0.03 * dt);
    this.g += dt * (mv === 'swim' ? 0.05 + 0.09 * this.v : mv === 'walk' ? 0.16 * this.v / this.def.size ** 0.5 : 0.11 * this.v);
    const tilt = this.floor ? 0 : clamp(-dy / Math.max(Math.hypot(dx, dy), 0.05), -1, 1) * 0.32 * this.v; this.rot += ((mv === 'jet' ? clamp(side, -1, 1) * 0.25 * this.v : tilt) - this.rot) * 0.03 * dt;
  }
  draw(g) {
    const W = this.W, s = W.screen(this.x, this.d, this.y), px = (this.size * W.U) / this.d; if (this.loop > 0) { const a = (1 - this.loop) * TAU; s.x += Math.sin(a) * px * 0.55 * this.face; s.y -= (1 - Math.cos(a)) * px * 0.55; } if (s.x < -px * 1.5 || s.x > W.w + px * 1.5) return;
    const k = px / (100 * K), { P, base } = pose(this, this.rig), b = this.rig.box;
    if (VEHICLES[this.key]) this.rig.parts.forEach((p, i) => { const q = P[i], t = this.t; switch (p.pd.role) { case 'wheel': q.rot = this.roll; break; case 'body': q.dy = this.mv === 'drive' ? Math.sin(t * 0.3) * 0.9 * (0.3 + this.v) : 0; break; case 'boom': q.rot = Math.sin(t * 0.03) * 0.16 - 0.06; break; case 'stick': q.rot = Math.sin(t * 0.03 + 1.1) * 0.24; break; case 'bucket': q.rot = Math.sin(t * 0.03 + 2.2) * 0.4; break; case 'flame': q.sx = 0.8 + 0.22 * Math.sin(t * 0.9) * Math.sin(t * 0.37) + 0.3 * this.v; break; case 'jet': q.sy = 0.8 + 0.22 * Math.sin(t * 0.9) * Math.sin(t * 0.37) + 0.3 * this.v; break; case 'dish': q.rot = Math.sin(t * 0.025) * 0.3; break; case 'prop': q.sy = Math.cos(t * 0.9); break; case 'rotor': { const k = Math.cos(t * 0.55); q.sx = (k < 0 ? -1 : 1) * (0.34 + 0.66 * Math.abs(k)); break; } case 'siren': q.sy = 1 + 0.16 * Math.sin(t * 0.25); break; case 'drum': q.rot = Math.sin(t * 0.04) * 0.05; break; case 'tray': q.rot = -Math.max(0, Math.sin(t * 0.011) - 0.35) * 0.62 - (this.happy > 0 ? 0.15 : 0); break; case 'smoke': q.dy = Math.sin(t * 0.06) * 3; q.sx = q.sy = 1 + 0.14 * Math.sin(t * 0.09); break; case 'ladder': q.rot = -Math.max(0, Math.sin(t * 0.012)) * 0.22 - (this.happy > 0 ? 0.2 : 0); } });
    else if (this.mv === 'drive') this.rig.parts.forEach((p, i) => { if (p.pd.role === 'wheel') P[i].rot = this.roll; }); // the farm's tractor
    const near = 1 - this.away * 0.24, sx = (this.def.front ? 1 : this.turn) * near, bob = this.floor ? 0 : Math.sin(this.t * 0.035) * px * 0.025;
    const rot = ((base.rot || 0) + (this.slope || 0) * (this.road ? this.dir : 0)) * (this.def.front ? 1 : Math.sign(this.turn)) || 1e-4, ax = b.x + b.w / 2, ay = this.floor ? Math.min(100 * K, b.y + b.h - 6) : b.y + b.h / 2;
    g.imageSmoothingEnabled = true;
    drawRig(g, this.rig, this.canv, P, { x: 0, y: 0, rot, sy: base.sy, ax, ay, blink: this.blink < 0, m0: [sx * k, 0, 0, k, s.x, s.y + (base.dy || 0) * (px / 90) + bob] });
    this.at = { x: s.x, y: this.floor ? s.y - px * 0.4 : s.y, r: px * 0.55 };
  }
}

/** a friend as a small picture, freshly coloured: says hello when somebody joins */
export async function portrait(key, px = 150) {
  const c = mk(px, px), o = { a: key, d: 1, f: Array.from({ length: 40 }, () => (Math.random() * 11) | 0), b: {} }, W = { S: { noGround: true }, sizeOf: () => 1, vis: () => 1, topY: () => 1, far: 2, U: px * 0.72, w: px, beasts: [], screen: () => ({ x: px / 2, y: px / 2 }) };
  const b = new Beast(o, await bake(o), W); Object.assign(b, { d: 1, x: 0, turn: 1, face: 1, away: 0, blink: 99, loop: 0 }); b.draw(c.getContext('2d')); return c;
}
export const friendOf = (name, hab) => Object.keys(NAMES).filter((k) => name.endsWith(NAMES[k])).sort((a, b) => NAMES[b].length - NAMES[a].length)[0] || any(FRIENDS[hab] || FRIENDS.sea);
