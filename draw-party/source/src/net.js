// Talks to the room server. Reconnects by itself; a drawing is kept and re-sent until the room says it is stored.
export const API = location.hostname === 'localhost' ? 'http://localhost:8787' : 'https://draw-party.maxis-kao.workers.dev';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function call(path, opt) {
  let err;
  for (let i = 0; i < 3; i++) { // short blips are retried; a real "no" from the server is not
    try {
      const c = new AbortController(), to = setTimeout(() => c.abort(), 8000);
      const r = await fetch(API + path, { ...opt, signal: c.signal }); clearTimeout(to);
      if (r.status === 404) return null;
      if (r.ok) return await r.json();
      err = new Error('server ' + r.status); if (r.status < 500) break;
    } catch (e) { err = e; }
    await wait(500 * (i + 1));
  }
  throw err;
}
export const createRoom = (hab) => call('/rooms', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ hab }) });
export const roomInfo = (code) => call('/rooms/' + code);

/** on: { msg(o), up(), down(), gone() } */
export function connect(code, params, on) {
  let ws = null, tries = 0, dead = false, seen = 0, timer = 0;
  const out = new Map();
  const url = API.replace(/^http/, 'ws') + '/rooms/' + code + '/ws?' + new URLSearchParams(params);
  const send = (o) => { try { if (ws && ws.readyState === 1) ws.send(JSON.stringify(o)); } catch (e) {} };
  function open() {
    clearTimeout(timer); if (dead) return;
    const w = (ws = new WebSocket(url)); seen = Date.now();
    w.onmessage = (e) => {
      if (w !== ws) return;
      seen = Date.now(); if (e.data === 'pong') return;
      const d = JSON.parse(e.data);
      if (d.t === 'init') { tries = 0; on.up && on.up(); for (const o of out.values()) send(o); }
      if (d.t === 'ack' || d.t === 'nope') out.delete(d.id);
      if (d.t === 'end') { dead = true; on.gone && on.gone(); return; }
      on.msg(d);
    };
    w.onclose = (e) => {
      if (w !== ws || dead) return;
      if (e.code === 4004 || e.code === 4003) { dead = true; on.gone && on.gone(); return; }
      on.down && on.down(); timer = setTimeout(open, Math.min(8000, 500 * 2 ** tries++));
    };
  }
  const beat = setInterval(() => {
    if (!ws || ws.readyState !== 1) return;
    if (Date.now() - seen > 35000) { const w = ws; w.onclose({ code: 1006 }); ws = null; try { w.close(); } catch (e) {} return; }
    try { ws.send('ping'); } catch (e) {}
  }, 15000);
  const wake = () => { if (!document.hidden && !dead && (!ws || ws.readyState > 1)) { tries = 0; open(); } };
  document.addEventListener('visibilitychange', wake); addEventListener('online', wake);
  open();
  return {
    draw(id, o) { const m = { t: 'draw', id, o }; out.set(id, m); send(m); },
    send,
    get pending() { return out.size; },
    close() { dead = true; clearInterval(beat); clearTimeout(timer); document.removeEventListener('visibilitychange', wake); removeEventListener('online', wake); try { ws.close(); } catch (e) {} },
  };
}
