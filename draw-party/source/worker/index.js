// draw-party rooms. One Durable Object per room: meta, players, drawings. The web pages live on GitHub Pages.
import { DurableObject } from 'cloudflare:workers';

const HABS = ['sea', 'savanna', 'city', 'space', 'dino', 'polar', 'farm'];
const ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ';
const MAX_MSG = 200000;      // one encoded drawing is a few KB; this only stops junk
const MAX_DRAWINGS = 1000;   // per room
const KEEP = 24 * 3600e3;    // a room is one gathering: it deletes itself a day after the last activity
const okOrigin = (o, env) => (env.ORIGINS || '').split(',').includes(o);
const clean = (s, n) => String(s || '').replace(/[\u0000-\u001f\u007f<>]/g, '').trim().slice(0, n);

export default {
  async fetch(req, env) {
    const url = new URL(req.url), origin = req.headers.get('Origin') || '';
    if (!okOrigin(origin, env)) return new Response('forbidden', { status: 403 });
    const cors = { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Methods': 'GET,POST', 'Access-Control-Allow-Headers': 'content-type', Vary: 'Origin' };
    const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { ...cors, 'content-type': 'application/json' } });
    if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
    const room = (c) => env.ROOMS.get(env.ROOMS.idFromName(c));
    if (req.method === 'POST' && url.pathname === '/rooms') {
      let b; try { b = await req.json(); } catch { return json({ error: 'bad json' }, 400); }
      if (!HABS.includes(b && b.hab)) return json({ error: 'bad hab' }, 400);
      for (let i = 0; i < 4; i++) {
        const r = crypto.getRandomValues(new Uint32Array(6));
        const code = [...r.slice(0, 5)].map((v) => ABC[v % ABC.length]).join('');
        const made = await room(code).create({ hab: b.hab, seed: r[5] >>> 0, key: crypto.randomUUID() });
        if (made) return json({ code, ...made });
      }
      return json({ error: 'busy' }, 503);
    }
    const m = url.pathname.match(/^\/rooms\/([A-Z]{5})(\/ws)?$/);
    if (!m) return json({ error: 'not found' }, 404);
    if (m[2]) { if (req.headers.get('Upgrade') !== 'websocket') return json({ error: 'websocket only' }, 426); return room(m[1]).fetch(req); }
    const info = await room(m[1]).info();
    return info ? json(info) : json({ error: 'no room' }, 404);
  },
};

export class Room extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
  }
  // tables exist only in rooms that were really created, so guessing codes stores nothing
  has() { return this.sql.exec("SELECT 1 FROM sqlite_master WHERE name='meta'").toArray().length > 0; }
  meta() { return this.has() ? this.sql.exec('SELECT hab, seed, key FROM meta').toArray()[0] || null : null; }
  async touch() { await this.ctx.storage.setAlarm(Date.now() + KEEP); }
  async create(m) {
    if (this.has()) return null;
    this.sql.exec('CREATE TABLE meta (hab TEXT, seed INTEGER, key TEXT)');
    this.sql.exec('CREATE TABLE players (pid TEXT PRIMARY KEY, name TEXT)');
    this.sql.exec('CREATE TABLE drawings (n INTEGER PRIMARY KEY AUTOINCREMENT, id TEXT UNIQUE, pid TEXT, hab TEXT, data TEXT)');
    this.sql.exec('INSERT INTO meta VALUES (?,?,?)', m.hab, m.seed, m.key);
    await this.touch();
    return m;
  }
  info() { const m = this.meta(); return m && { hab: m.hab }; }
  async fetch(req) {
    const q = new URL(req.url).searchParams, [client, ws] = Object.values(new WebSocketPair()), m = this.meta();
    const end = (code, why) => { ws.accept(); ws.close(code, why); return new Response(null, { status: 101, webSocket: client }); };
    if (!m) return end(4004, 'no room');
    const host = q.get('role') === 'host';
    if (host) {
      if (q.get('key') !== m.key) return end(4003, 'bad key');
      this.ctx.acceptWebSocket(ws, ['host']);
      ws.send(JSON.stringify({ t: 'init', ...this.scene(m), players: this.sql.exec('SELECT name FROM players').toArray().map((p) => p.name) }));
      this.toPlayers({ t: 'tv', on: true });
    } else {
      const pid = clean(q.get('pid'), 40), name = clean(q.get('name'), 12) || '小畫家';
      if (!pid) return end(4000, 'no pid');
      this.ctx.acceptWebSocket(ws, ['player']);
      ws.serializeAttachment({ pid });
      const known = this.sql.exec('SELECT 1 FROM players WHERE pid=?', pid).toArray().length > 0;
      this.sql.exec('INSERT OR REPLACE INTO players VALUES (?,?)', pid, name);
      ws.send(JSON.stringify({ t: 'init', hab: m.hab, tv: this.ctx.getWebSockets('host').length > 0 }));
      if (!known) this.toHost({ t: 'join', name });
    }
    await this.touch();
    return new Response(null, { status: 101, webSocket: client });
  }
  /** what the big screen shows: the place, its layout seed and the animals living there */
  scene(m) { return { hab: m.hab, seed: m.seed, drawings: this.sql.exec('SELECT id, data FROM drawings WHERE hab=? ORDER BY n DESC LIMIT 12', m.hab).toArray().reverse().map((d) => ({ id: d.id, o: JSON.parse(d.data) })) }; }
  toPlayers(o) { const s = JSON.stringify(o); for (const w of this.ctx.getWebSockets('player')) { try { w.send(s); } catch {} } }
  async end() {
    this.toPlayers({ t: 'end' });
    for (const w of this.ctx.getWebSockets()) { try { w.close(4004, 'room ended'); } catch {} }
    await this.ctx.storage.deleteAlarm(); await this.ctx.storage.deleteAll();
  }
  toHost(o) { const s = JSON.stringify(o); for (const w of this.ctx.getWebSockets('host')) { try { w.send(s); } catch {} } }
  async webSocketMessage(ws, raw) {
    if (typeof raw !== 'string' || raw.length > MAX_MSG) return;
    let d; try { d = JSON.parse(raw); } catch { return; }
    if (!d) return;
    if (this.ctx.getTags(ws).includes('host')) {
      const m = this.meta(); if (!m) return;
      if (d.t === 'end') return this.end();
      if (d.t === 'hab' && HABS.includes(d.hab) && d.hab !== m.hab) {
        this.sql.exec('UPDATE meta SET hab=?', d.hab); m.hab = d.hab;
        this.toHost({ t: 'scene', ...this.scene(m) }); this.toPlayers({ t: 'hab', hab: d.hab }); await this.touch();
      }
      return;
    }
    if (d.t !== 'draw') return;
    const id = clean(d.id, 40), o = d.o;
    const nope = (why) => ws.send(JSON.stringify({ t: 'nope', id, why }));
    if (!id || !o || typeof o !== 'object' || typeof o.a !== 'string' || !Array.isArray(o.f) || !o.b || typeof o.b !== 'object') return nope('bad');
    if (!this.has()) return nope('gone');
    if (!this.sql.exec('SELECT 1 FROM drawings WHERE id=?', id).toArray().length) {
      if (this.sql.exec('SELECT COUNT(*) c FROM drawings').one().c >= MAX_DRAWINGS) return nope('full');
      const keep = { a: o.a.slice(0, 20), d: o.d | 0, f: o.f.slice(0, 200).map((v) => v | 0), b: o.b };
      const { n } = this.sql.exec('INSERT INTO drawings (id, pid, hab, data) VALUES (?,?,?,?) RETURNING n', id, ws.deserializeAttachment().pid, this.meta().hab, JSON.stringify(keep)).one();
      this.toHost({ t: 'draw', n, id, o: keep });
      await this.touch();
    }
    ws.send(JSON.stringify({ t: 'ack', id })); // only after it is stored
  }
  /** the big screen went away (closed, locked, lost its wifi): phones show it, drawings keep being stored for its return */
  tvOff(ws) { if (this.ctx.getTags(ws).includes('host') && !this.ctx.getWebSockets('host').some((w) => w !== ws && w.readyState === 1)) this.toPlayers({ t: 'tv', on: false }); }
  webSocketClose(ws, code) { this.tvOff(ws); try { ws.close(code === 1005 || code === 1006 ? 1000 : code); } catch {} }
  webSocketError(ws) { this.tvOff(ws); }
  async alarm() {
    await this.end();
  }
}
