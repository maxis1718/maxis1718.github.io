// Persistent pet state ('prog.care2'), real-time needs, calendar days, unlocks, clock (with ?careNow= for testing).
import { loadProgress, saveProgress } from '../../core/progress.js';
import { LINES, LINE_KEYS } from './friends.js';

const KEY = 'care2';
export const MAX_PETS = 4;
export const DAILY_WISHES = 10;  // shared by all 4 pets
export const EVO = [{ hearts: 12, days: 3 }, { hearts: 36, days: 8 }];  // per pet; hearts are split across 4 pets

// ---------- clock ----------
let offset = 0;
try {
  let q = new URLSearchParams(location.search).get('careNow'); if (q) q = q.replace(/^ /, '+');
  if (q) {
    if (/^[+-]\d+(\.\d+)?$/.test(q)) offset = parseFloat(q) * 3.6e6;
    else { const t = Date.parse(q); if (Number.isFinite(t)) offset = t - Date.now(); }
  }
} catch (e) {}
export function now() { return Date.now() + offset; }
export function setClock(ms) { offset = ms - Date.now(); }       // test hook
export function shiftClock(hours) { offset += hours * 3.6e6; }  // test hook
export function dayKey(ms = now()) { const d = new Date(ms); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
/** 'morning' 8:00-11, 'day', 'evening' 19-20:30, 'night' 20:30-8:00 (her bedtime / wake-up) */
export function partOfDay(ms = now()) {
  const d = new Date(ms), m = d.getHours() * 60 + d.getMinutes();
  if (m >= 20 * 60 + 30 || m < 8 * 60) return 'night';
  if (m < 11 * 60) return 'morning';
  if (m >= 19 * 60) return 'evening';
  return 'day';
}

// ---------- unlocks (by total hearts) ----------
const BASE_UNL = [[5, 'bed'], [10, 'rug'], [15, 'hats'], [25, 'egg'], [35, 'pot'], [45, 'wall']];
const ROT = ['shades', 'plant', 'egg', 'crown', 'toybox'];
export function unlockAt(i) { if (i < BASE_UNL.length) return { at: BASE_UNL[i][0], k: BASE_UNL[i][1] }; const j = i - BASE_UNL.length; return { at: 55 + j * 10, k: ROT[j % ROT.length], n: j }; }
export function unlockId(u) { return u.n != null ? u.k + '#' + u.n : u.k; }
export function has(S, k) { return S.unlocked.some((u) => u === k || u.split('#')[0] === k); }
/** Returns newly reached unlock entries (and records them). */
export function checkUnlocks(S) {
  const got = [];
  for (let i = 0; i < 200; i++) {
    const u = unlockAt(i); if (u.at > S.totalHearts) break;
    const id = unlockId(u);
    if (!S.unlocked.includes(id)) { S.unlocked.push(id); got.push(u); }
  }
  return got;
}
export function nextUnlock(S) { for (let i = 0; i < 200; i++) { const u = unlockAt(i); if (!S.unlocked.includes(unlockId(u))) return u; } return null; }

// ---------- pets ----------
export function newEgg(line, t) { return { line, stage: -1, hearts: 0, hatchDay: dayKey(t), s: { hun: 80, cln: 90, fun: 80 }, t, outfit: {}, ew: 0, pd: 0, pdl: '' }; }
export function formOf(p) { return p && p.stage >= 0 ? LINES[p.line].forms[Math.min(2, p.stage)] : 0; }
export function eggReady(S, p) { return p.stage === -1 && (dayKey() > p.hatchDay || p.ew >= 3); }
export function freeLines(S) { return LINE_KEYS.filter((k) => !S.pets[k]); }
/** Can this pet evolve now? returns target stage or 0 */
export function canEvolve(p) {
  if (!p || p.stage < 0 || p.stage >= 2) return 0;
  const e = EVO[p.stage];
  return p.hearts >= e.hearts && p.pd >= e.days ? p.stage + 1 : 0;
}
/** Progress 0..1 toward the next evolution (hearts part) */
export function evoProgress(p) {
  if (!p || p.stage < 0) return Math.min(1, (p ? p.ew : 0) / 3);
  if (p.stage >= 2) return 1;
  const lo = p.stage === 0 ? 0 : EVO[0].hearts, hi = EVO[p.stage].hearts;
  return Math.max(0, Math.min(1, (p.hearts - lo) / (hi - lo)));
}

// ---------- load / save / migrate ----------
function fresh(t) { return { v: 2, active: null, days: [], pets: {}, order: [], eggs: 0, room: { items: [], wall: 0 }, today: { date: '', wishes: 0, gift: false, ritual: { am: false, pm: false } }, unlocked: [], totalHearts: 0, last: t, legacy: null }; }
export function loadState(app) {
  const t = now();
  let S = loadProgress(app, KEY);
  if (!S || S.v !== 2 || typeof S.pets !== 'object') {
    S = fresh(t);
    const old = loadProgress(app, 'care');
    if (old && (+old.acts > 0 || old.outfits)) S.legacy = { hearts: Math.min(15, Math.floor((+old.acts || 0) / 3)), outfits: old.outfits && typeof old.outfits === 'object' ? old.outfits : {} };
  }
  // normalise
  S.days = Array.isArray(S.days) ? S.days : [];
  S.unlocked = Array.isArray(S.unlocked) ? S.unlocked : [];
  S.order = Array.isArray(S.order) ? S.order.filter((k) => S.pets[k]) : Object.keys(S.pets);
  for (const k of Object.keys(S.pets)) if (!S.order.includes(k)) S.order.push(k);
  S.today = S.today && typeof S.today === 'object' ? S.today : { date: '', wishes: 0, gift: false, ritual: { am: false, pm: false } };
  S.today.ritual = S.today.ritual || { am: false, pm: false };
  S.room = S.room || { items: [], wall: 0 };
  S.totalHearts = +S.totalHearts || 0;
  for (const p of Object.values(S.pets)) { p.s = p.s || { hun: 80, cln: 80, fun: 80 }; p.outfit = p.outfit || {}; p.hearts = +p.hearts || 0; p.pd = +p.pd || 0; p.ew = +p.ew || 0; p.t = +p.t || t; }
  if (S.active && !S.pets[S.active]) S.active = S.order[0] || null;
  return S;
}
export function saveState(app, S) { saveProgress(app, KEY, S); }

/** Real-time needs: decay since p.t (capped 48 h), never below 25. */
export function tick(S, t = now()) {
  for (const p of Object.values(S.pets)) {
    const h = Math.min(48, Math.max(0, (t - (p.t || t)) / 3.6e6));
    if (h > 0) {
      p.s.hun = Math.max(Math.min(p.s.hun, 25), p.s.hun - 5 * h);
      p.s.cln = Math.max(Math.min(p.s.cln, 25), p.s.cln - 3 * h);
      p.s.fun = Math.max(Math.min(p.s.fun, 25), p.s.fun - 4 * h);
    }
    p.t = t;
  }
}
/** Roll the calendar. Returns true on the first visit of a new day. */
export function rollDay(S, t = now()) {
  const d = dayKey(t);
  if (S.today.date === d) return false;
  S.today = { date: d, wishes: 0, gift: false, ritual: { am: false, pm: false } };
  if (!S.days.includes(d)) { S.days.push(d); if (S.days.length > 90) S.days.splice(0, S.days.length - 90); }
  return true;
}
/** Record that this pet was cared for today (distinct play days). */
export function markPlayed(p) { const d = dayKey(); if (p.pdl !== d) { p.pdl = d; p.pd = (p.pd || 0) + 1; } }
export const clamp100 = (v) => Math.max(0, Math.min(100, v));
