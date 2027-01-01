// 畫動物 — how each animal lives in its habitat (buffer px). An agent walks / hops / swims / flies / climbs / swings;
// pose() turns its state into per-part transforms (leg swing, tail wag, wing flap, fin flutter, squash & stretch).
import { geo, vineX } from './habitats.js';

const TAU = Math.PI * 2;
const FREE = ['swim', 'fly', 'glide', 'flutter', 'buzz', 'jet'];
const rr = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

export function spawn(ag, G, entry) {
  const mv = ag.def.move, W = G.W, H = G.H;
  ag.t = Math.random() * 500; ag.g = 0; ag.state = 'idle'; ag.timer = rr(30, 90); ag.face = Math.random() < 0.5 ? 1 : -1;
  ag.vx = 0; ag.vy = 0; ag.jump = 0; ag.rot = 0; ag.happy = 0; ag.spin = 0; ag.greet = 0; ag.blink = rr(60, 200);
  ag.sq = 0; ag.flap = 0; ag.lift = 0;
  if (ag.ground) { ag.y = rr(G.band[0], G.band[1]); ag.x = rr(W * 0.2, W * 0.8); }
  else if (mv === 'crawl' && G.hab === 'sea') { ag.y = rr(G.floor[0], G.floor[1]); ag.x = rr(W * 0.1, W * 0.9); }
  else if (mv === 'climb') { ag.vine = (Math.random() * G.vines.length) | 0; const v = G.vines[ag.vine]; ag.y = rr(v.top + (v.bot - v.top) * 0.35, v.bot - 10); ag.x = v.x; }
  else if (mv === 'swing') { ag.vine = (Math.random() * G.vines.length) | 0; ag.y = G.vines[ag.vine].bot; ag.x = G.vines[ag.vine].x; ag.theta = rr(-0.5, 0.5); ag.om = 0; }
  else if (mv === 'perch') { const b = G.branches[(Math.random() * G.branches.length) | 0]; ag.perch = b; ag.x = rr(b.x0 + 14, b.x1 - 14); ag.y = b.y; }
  else { ag.x = rr(W * 0.2, W * 0.8); ag.y = rr(G.band[0], G.band[1]); }
  ag.hx = ag.x; ag.hy = ag.y;
  if (entry) { // arrive from the paper: start at the given point
    ag.x = entry.x; ag.y = entry.y; ag.state = 'arrive'; ag.timer = 120;
    if (ag.ground || mv === 'crawl') ag.y = clamp(ag.y, (G.floor || G.band)[0], (G.floor || G.band)[1]);
  }
}
/** true for animals that stand on the ground (depth-sorted, scaled by y). */
export function isGround(def, hab) { return ['walk', 'hop'].includes(def.move) || (def.move === 'crawl' && hab !== 'sea'); }

function target(ag, G) {
  const W = G.W, mv = ag.def.move, m = Math.min(W * 0.4, Math.max(20, ag.halfW || 20));
  if (ag.ground) return [rr(m, W - m), clamp(ag.y + rr(-30, 30), G.band[0], G.band[1])];
  if (mv === 'crawl') return [rr(m, W - m), ag.y];
  const h = ag.halfH || 0, y0 = Math.max(G.band[0], 40 + h), y1 = Math.max(y0, Math.min(G.band[1], G.H - 24 - h));
  return [rr(m, W - m), rr(y0, y1)];
}

export function update(ag, dt, G, others) {
  const mv = ag.def.move, sz = ag.def.size, spd = (0.35 + sz * 0.15) * G.u;
  ag.t += dt; ag.timer -= dt;
  ag.happy = Math.max(0, ag.happy - dt); ag.greet = Math.max(0, ag.greet - dt);
  ag.blink -= dt; if (ag.blink < -8) ag.blink = rr(90, 260);
  ag.sq *= Math.pow(0.85, dt);
  if (ag.spin > 0) ag.spin = Math.max(0, ag.spin - dt / 40);
  if (ag.flee > 0) ag.flee -= dt;
  let moving = 0;
  if (ag.state === 'leave') {
    const dir = ag.x < G.W / 2 ? -1 : 1; ag.face = dir;
    ag.x += dir * spd * 2.2 * dt; if (!ag.ground && mv !== 'crawl' && mv !== 'climb' && mv !== 'swing' && mv !== 'perch') ag.y -= 0.3 * dt;
    if (mv === 'climb' || mv === 'swing' || mv === 'perch') ag.y -= spd * 2 * dt;
    ag.g += dt * 0.25; moving = 1;
    if (ag.x < -80 || ag.x > G.W + 80 || ag.y < -80) ag.gone = true;
    ag.moving = moving; return;
  }
  if (ag.greet > 0 && ag.greetX != null && mv !== 'climb' && mv !== 'swing') ag.face = ag.greetX > ag.x ? 1 : -1;
  // fright: tapped nearby -> dart away a little
  if (ag.flee > 0 && ag.fleeDir) { ag.x += ag.fleeDir * spd * 3 * dt * (ag.flee / 30); ag.face = ag.fleeDir; moving = 1; ag.g += dt * 0.35; }
  if (mv === 'walk' || mv === 'crawl') {
    if (ag.state === 'go' || ag.state === 'arrive') {
      if (ag.state === 'arrive' && !ag.tx) { [ag.tx, ag.ty] = target(ag, G); }
      const dx = ag.tx - ag.x, dy = ag.ty - ag.y, d = Math.hypot(dx, dy), v = spd * (mv === 'crawl' ? 0.45 : ag.state === 'arrive' ? 1.6 : 1);
      if (d < 3) { ag.state = Math.random() < 0.4 && ag.def.hab === 'savanna' && ag.key !== 'lion' ? 'graze' : 'idle'; ag.timer = rr(80, 240); ag.tx = null; }
      else { ag.x += (dx / d) * v * dt; ag.y += (dy / d) * v * dt * 0.6; if (!ag.def.front) ag.face = dx > 0 ? 1 : -1; ag.g += dt * v * 0.17 / G.u; moving = 1; }
    } else if (ag.timer <= 0) { ag.state = 'go'; [ag.tx, ag.ty] = target(ag, G); }
  } else if (mv === 'hop') {
    if (ag.jump > 0) { ag.jump -= dt / 26; ag.x += ag.vx * dt; ag.y += ag.vy * dt; if (ag.jump <= 0) { ag.jump = 0; ag.sq = 1; } moving = 1; }
    else if (ag.timer <= 0 || ag.state === 'arrive') {
      if (!ag.tx || Math.abs(ag.tx - ag.x) < 14) [ag.tx, ag.ty] = target(ag, G);
      const dx = ag.tx - ag.x; ag.face = dx > 0 ? 1 : -1;
      ag.jump = 1; ag.sq = -0.6; ag.vx = clamp(dx / 26, -1.4, 1.4) * G.u * 1.2; ag.vy = clamp((ag.ty - ag.y) / 26, -0.4, 0.4);
      ag.timer = Math.random() < 0.3 ? rr(90, 200) : rr(10, 30); if (ag.state === 'arrive') ag.state = 'idle';
    }
  } else if (mv === 'swim' || mv === 'fly' || mv === 'glide' || mv === 'flutter' || mv === 'buzz' || mv === 'jet') {
    if (!ag.tx || ag.timer <= 0 || Math.hypot(ag.tx - ag.x, ag.ty - ag.y) < 10) { [ag.tx, ag.ty] = target(ag, G); ag.timer = rr(200, 500); if (ag.state === 'arrive') ag.state = 'go'; if ((mv === 'fly' || mv === 'glide') && Math.random() < 0.25) ag.loop = 1; }
    const k = mv === 'glide' ? 0.55 : mv === 'buzz' ? 1.3 : mv === 'flutter' ? 0.8 : mv === 'jet' ? 0.6 : 1;
    let ax = ag.tx - ag.x, ay = ag.ty - ag.y; const d = Math.hypot(ax, ay) || 1;
    const v = spd * k * (ag.state === 'arrive' ? 1.6 : 1) * (mv === 'jet' ? (Math.sin(ag.t * 0.05) > 0.6 ? 3 : 0.3) : 1);
    ag.vx += ((ax / d) * v - ag.vx) * 0.03 * dt; ag.vy += ((ay / d) * v - ag.vy) * 0.03 * dt;
    if (mv === 'flutter') ag.vy += Math.sin(ag.t * 0.12) * 0.06 * dt;
    if (mv === 'buzz') { ag.vy += Math.sin(ag.t * 0.3) * 0.05 * dt; }
    ag.x += ag.vx * dt; ag.y += ag.vy * dt + (mv === 'swim' ? Math.sin(ag.t * 0.05) * 0.12 * dt : 0);
    if (!ag.def.front && Math.abs(ag.vx) > 0.05) ag.face = ag.vx > 0 ? 1 : -1;
    ag.rot += (clamp(ag.vy / (Math.abs(ag.vx) + 0.6), -0.5, 0.5) * 0.6 - ag.rot) * 0.08 * dt;
    if (ag.loop > 0) { ag.loop -= dt / 70; if (ag.loop <= 0) ag.loop = 0; }
    ag.g += dt * (mv === 'swim' ? 0.12 : 0.1); moving = 1;
  } else if (mv === 'climb') {
    const v = G.vines[ag.vine % G.vines.length];
    if (ag.state === 'arrive') { ag.x += (v.x - ag.x) * 0.05 * dt; if (Math.abs(v.x - ag.x) < 2) ag.state = 'idle'; ag.ty = ag.y; moving = 1; }
    else {
      if (ag.timer <= 0) { ag.state = ag.state === 'go' ? 'idle' : 'go'; ag.timer = ag.state === 'go' ? rr(150, 300) : rr(100, 260); ag.dir = Math.random() < 0.5 ? -1 : 1; }
      if (ag.state === 'go') { ag.y += ag.dir * 0.12 * G.u * dt; if (ag.y < v.top + 40 * G.u || ag.y > v.bot - 4) ag.dir *= -1; ag.y = clamp(ag.y, v.top + 30 * G.u, v.bot); ag.g += dt * 0.05; moving = 1; }
      ag.x = vineX(v, ag.y, ag.t0 || ag.gt || 0, G.u);
    }
  } else if (mv === 'swing') {
    if (ag.state === 'air') {
      ag.jt += dt / 50; const k = Math.min(1, ag.jt);
      ag.x = ag.jx0 + (ag.jx1 - ag.jx0) * k; ag.y = ag.jy0 + (ag.jy1 - ag.jy0) * k - Math.sin(k * Math.PI) * 50 * G.u;
      ag.theta = 0; moving = 1;
      if (k >= 1) { ag.state = 'idle'; ag.timer = rr(150, 300); ag.om = 0.03 * (ag.jx1 > ag.jx0 ? 1 : -1); }
    } else {
      const v = G.vines[ag.vine % G.vines.length];
      ag.om += -Math.sin(ag.theta) * 0.0016 * dt; ag.theta += ag.om * dt;
      if (Math.abs(ag.theta) < 0.15 && Math.abs(ag.om) < 0.02) ag.om += (Math.random() < 0.5 ? -1 : 1) * 0.006;
      ag.x = vineX(v, v.bot, ag.gt || 0, G.u); ag.y = v.bot;
      if (ag.state === 'arrive') { ag.state = 'idle'; ag.timer = 100; }
      if (ag.timer <= 0 && G.vines.length > 1) {
        let n = ag.vine + (Math.random() < 0.5 ? -1 : 1); if (n < 0) n = 1; if (n >= G.vines.length) n = G.vines.length - 2;
        const nv = G.vines[n]; ag.state = 'air'; ag.jt = 0; ag.jx0 = ag.x; ag.jy0 = ag.y; ag.jx1 = nv.x; ag.jy1 = nv.bot; ag.vine = n;
      }
    }
  } else if (mv === 'perch') {
    if (ag.state === 'air' || ag.state === 'arrive') {
      if (ag.state === 'arrive' && !ag.dest) { const b = G.branches[(Math.random() * G.branches.length) | 0]; ag.dest = [rr(b.x0 + 14, b.x1 - 14), b.y]; }
      const [tx, ty] = ag.dest, dx = tx - ag.x, dy = ty - ag.y, d = Math.hypot(dx, dy);
      ag.face = dx > 0 ? 1 : -1; ag.g += dt * 0.1; moving = 2;
      if (d < 3) { ag.state = 'idle'; ag.x = tx; ag.y = ty; ag.timer = rr(200, 420); ag.dest = null; }
      else { const v = Math.min(d, spd * 2.2 * dt); ag.x += (dx / d) * v; ag.y += (dy / d) * v - Math.sin(Math.min(1, d / 200) * Math.PI) * 0.4 * dt; }
    } else if (ag.timer <= 0) { const b = G.branches[(Math.random() * G.branches.length) | 0]; ag.dest = [rr(b.x0 + 14, b.x1 - 14), b.y]; ag.state = 'air'; }
    else if (Math.random() < 0.004) ag.face *= -1;
  }
  if (ag.ground || (mv === 'crawl')) { const bd = G.floor && mv === 'crawl' ? G.floor : G.band; ag.y = clamp(ag.y, bd[0], bd[1]); }
  if (!['climb', 'swing', 'perch'].includes(mv)) { const m = Math.min(G.W * 0.45, ag.halfW || 20); ag.x = clamp(ag.x, m, G.W - m); }
  if (!ag.ground && FREE.includes(mv)) { const h = ag.halfH || 0; ag.y = clamp(ag.y, Math.min(40 + h, G.H / 2), Math.max(G.H / 2, G.H - 20 - h)); }
  // say hello when two friends meet
  if (others && ag.greet <= 0 && Math.random() < 0.002 * dt) {
    for (const o of others) if (o !== ag && !o.gone && Math.hypot(o.x - ag.x, o.y - ag.y) < 40 * G.u) { ag.greet = 60; ag.greetX = o.x; o.greet = 60; o.greetX = ag.x; ag.hello = o.hello = 1; break; }
  }
  ag.moving = moving;
}

/** Per-part transforms (rig cells) + base transform. scale = buffer px per rig cell * display scale. */
export function pose(ag, rig) {
  const t = ag.t, g = ag.g, mv = ag.def.move, P = [];
  const walk = ag.moving && (mv === 'walk' || mv === 'crawl') ? 1 : 0;
  const happy = ag.happy > 0 ? ag.happy / 50 : 0;
  const air = mv === 'hop' && ag.jump > 0 ? Math.sin(ag.jump * Math.PI) : 0;
  const flying = mv === 'fly' || mv === 'glide' || mv === 'flutter' || mv === 'buzz' || ag.state === 'air' && mv === 'perch';
  let flap = t * (mv === 'buzz' ? 1.2 : mv === 'flutter' ? 0.35 : mv === 'glide' ? 0.12 : 0.28);
  const glide = mv === 'glide' ? (Math.sin(t * 0.02) > 0 ? 1 : 0) : mv === 'fly' && ag.vy > 0.2 ? 1 : 0;
  for (const p of rig.parts) {
    const role = p.pd.role, ph = p.pd.ph || 0, o = { rot: 0, dx: 0, dy: 0, sx: 1, sy: 1 };
    switch (role) {
      case 'legA': case 'legB': {
        const s = role === 'legA' ? 1 : -1;
        if (mv === 'hop') o.rot = air ? (role === 'legB' ? -0.7 : 0.5) * air : 0;
        else if (mv === 'crawl' && ag.def.front) o.rot = walk ? Math.sin(g * 1.4 + ph) * 0.25 * s : 0;
        else o.rot = walk ? Math.sin(g) * 0.38 * s : 0;
        break;
      }
      case 'tail': o.rot = Math.sin(t * (0.12 + happy * 0.3)) * (0.18 + happy * 0.25) + (mv === 'swim' ? Math.sin(g * 2) * 0.2 : 0); break;
      case 'head': o.rot = ag.state === 'graze' ? 0.35 + Math.sin(t * 0.15) * 0.05 : Math.sin(t * 0.04) * 0.05 + (walk ? Math.sin(g * 2) * 0.03 : 0) - happy * 0.15; break;
      case 'neck': o.rot = ag.state === 'graze' ? 0.55 : Math.sin(t * 0.03) * 0.05; break;
      case 'ear': o.rot = Math.sin(t * (ag.key === 'elephant' ? 0.08 : 0.05)) * (ag.key === 'elephant' ? 0.15 : 0.08) + (Math.sin(t * 0.013) > 0.97 ? 0.2 : 0); break;
      case 'trunk': o.rot = Math.sin(t * 0.05) * 0.18 - happy * 0.6; break;
      case 'wing': { if (!flying) { o.sy = 1; break; } const c = Math.cos(flap * TAU * 0.5 + ph * TAU); o.sy = glide ? 0.75 : 0.2 + 0.8 * c; if (o.sy < 0) o.sy *= 0.8; break; }
      case 'wingE': { const c = Math.cos(flap * TAU * 0.5 + ph * TAU); o.sy = glide ? 0.9 + 0.05 * c : 0.1 + 0.9 * c; break; }
      case 'wingS': o.sy = 0.55 + 0.45 * Math.cos(t * 1.6 + ph * 3); break;
      case 'wingL': case 'wingR': { const c = 0.5 + 0.5 * Math.cos(flap * TAU * 0.5); o.sx = 0.25 + 0.75 * c; break; }
      case 'wingL2': case 'wingR2': { const s = role === 'wingL2' ? -1 : 1; o.rot = flying ? s * (0.3 + 0.5 * Math.sin(flap * TAU * 0.5)) : s * 0.05; break; }
      case 'fluke': o.rot = Math.sin(g * 2.2) * 0.35; break;
      case 'fin': o.rot = Math.sin(g * 2.2 + 1 + ph) * 0.25; break;
      case 'tent': o.rot = Math.sin(t * 0.07 + ph * 0.9) * 0.22 + (mv === 'jet' ? Math.max(0, Math.sin(ag.t * 0.05)) * (ph < 3 ? 0.25 : -0.25) : 0); break;
      case 'arm': o.rot = Math.sin(t * 0.08 + ph * 3) * 0.12 + (happy ? Math.sin(t * 0.5 + ph) * 0.3 : 0); break;
      case 'stalk': o.rot = Math.sin(t * 0.05) * 0.08; break;
      case 'shell': o.dy = walk ? Math.sin(g * 2) * 0.6 : 0; break;
      case 'armL': case 'armR': case 'legL': case 'legR': {
        const s = role.endsWith('L') ? 1 : -1, arm = role.startsWith('arm');
        if (mv === 'climb') o.rot = ag.moving ? Math.sin(g * 3 + (arm ? 0 : Math.PI)) * 0.2 * s : 0;
        else if (mv === 'swing') o.rot = ag.state === 'air' ? (arm ? s * -0.3 : s * 0.4) : arm ? (role === 'armL' ? 0 : Math.sin(t * 0.06) * 0.3) : Math.sin(t * 0.06 + (s > 0 ? 0 : 1)) * 0.25;
        break;
      }
    }
    P.push(o);
  }
  // body: bob / squash; blink handled by the caller (blink canvases)
  const bi = rig.parts.findIndex((p) => p.pd.role === 'body');
  const base = { rot: 0, sy: 1, dy: 0 };
  if (walk) base.dy = -Math.abs(Math.sin(g)) * 1.2;
  if (mv === 'hop') { base.dy = -air * 26 * ag.u; const s = ag.sq; base.sy = 1 - s * 0.18; }
  if (mv === 'swim' || mv === 'fly' || mv === 'glide' || mv === 'jet') base.rot = ag.rot;
  if (flying && mv !== 'glide') base.dy += Math.sin(flap * TAU * 0.5) * 1.5;
  if (mv === 'jet') base.sy = 1 + Math.sin(ag.t * 0.05) * 0.08;
  if (mv === 'swing') base.rot = ag.theta || 0;
  if (ag.loop > 0) base.rot += (1 - ag.loop) * TAU * ag.face * -1;
  if (ag.spin > 0) base.rot += (1 - ag.spin) * TAU;
  if (happy) base.dy -= Math.abs(Math.sin(happy * Math.PI * 2)) * 10 * ag.u;
  if (ag.greet > 0 && ag.moving === 0) base.dy -= Math.abs(Math.sin(ag.greet / 60 * Math.PI * 3)) * 5 * ag.u;
  if (bi >= 0 && !walk && mv !== 'hop' && mv !== 'swing') P[bi].sy = 1 + Math.sin(t * 0.05) * 0.015;
  return { P, base };
}
export { geo };
