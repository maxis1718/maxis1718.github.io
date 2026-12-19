// kit-a CSS (injected once). Classes prefixed .ka- (shared by .act-same / .act-pairs / .act-pung).
export const CSS = `
.ka-layer, .ka-fx { position:absolute; inset:0; }
.ka-layer { z-index:2; touch-action:none; }
.ka-fx { z-index:6; pointer-events:none; overflow:hidden; }
.ka-t { position:absolute; z-index:3; will-change:transform; }
.ka-t[data-hit] { cursor:pointer; }
.ka-t[data-hit]::before { content:""; position:absolute; inset:-10px; }
.ka-t.ka-top { z-index:20; }
.ka-in { width:100%; height:100%; transform-origin:50% 90%; transition:transform .18s cubic-bezier(.3,1.6,.5,1), filter .18s;
  filter: drop-shadow(0 calc(var(--w) * .05) 0 rgba(40,20,5,.28)) drop-shadow(0 calc(var(--w) * .06) calc(var(--w) * .06) rgba(0,0,0,.18)); }
.ka-in > .tile { width:100% !important; height:100% !important; display:block; pointer-events:none; }
.ka-lift .ka-in { transform: translateY(-14%) scale(1.1); filter: drop-shadow(0 calc(var(--w) * .2) calc(var(--w) * .1) rgba(0,0,0,.3)); }
.ka-t.ka-gone { pointer-events:none; }
.ka-t.ka-pressed .ka-in { transform: scale(.95); }

/* soft halo behind a tile */
.ka-glow { position:absolute; z-index:1; border-radius:22%; pointer-events:none;
  background: radial-gradient(closest-side, rgba(255,236,140,.85), rgba(255,215,80,.35) 60%, rgba(255,215,80,0));
  animation: ka-pulse 1.6s ease-in-out infinite; }
@keyframes ka-pulse { 50% { transform:scale(1.08); opacity:.7; } }

/* the target "well" for same */
.ka-well { position:absolute; z-index:1; border-radius:20px; border:4px dashed rgba(255,240,190,.75);
  background: rgba(255,255,255,.10); box-shadow: inset 0 0 30px rgba(255,230,150,.25); }

/* trays */
.ka-tray { position:absolute; z-index:1; border-radius:22px;
  background: linear-gradient(#c98b52, #a86d3c); border:4px solid #3b2a20; box-shadow: 0 6px 0 #3b2a20, inset 0 3px 0 rgba(255,255,255,.35); }
.ka-tray::after { content:""; position:absolute; left:10px; right:10px; bottom:8px; height:6px; border-radius:3px; background:rgba(59,42,32,.25); }
.ka-slot { position:absolute; z-index:2; border-radius:16%; border:3px dashed rgba(255,247,232,.85); background: rgba(59,42,32,.18); }
.ka-slot.ka-hot { border-color:#ffe066; background: rgba(255,224,102,.3); box-shadow: 0 0 18px rgba(255,224,102,.8); }
.ka-tray.ka-hot { box-shadow: 0 6px 0 #3b2a20, 0 0 26px 6px rgba(255,224,102,.75), inset 0 3px 0 rgba(255,255,255,.35); }
.ka-pairbox { position:absolute; z-index:1; border-radius:14px; background: rgba(255,247,232,.22); border:3px solid rgba(255,247,232,.55); }

/* progress pips */
.ka-pips { position:absolute; z-index:5; top:6px; left:50%; transform:translateX(-50%); display:flex; gap:8px; pointer-events:none; }
.ka-pip { width:26px; height:26px; border-radius:50%; background: rgba(0,0,0,.18); border:2px solid rgba(255,247,232,.45);
  display:grid; place-items:center; font-size:18px; line-height:1; color: rgba(255,247,232,.25); }
.ka-pip.on { background:#fff3c4; border-color:#3b2a20; color:#f0a500; animation: ka-pipin .45s cubic-bezier(.3,1.8,.5,1); }
@keyframes ka-pipin { from { transform:scale(.3); } }

.ka-spark { position:absolute; z-index:7; pointer-events:none; text-shadow: 0 0 6px rgba(255,255,255,.8); line-height:1; }
.ka-conf { position:absolute; width:11px; height:15px; border-radius:3px; }
.ka-bigstar { position:absolute; z-index:8; font-size:130px; line-height:1; color:#ffd23f;
  text-shadow: 0 6px 0 #c98a00, 0 0 30px rgba(255,230,120,.9); -webkit-text-stroke: 4px #3b2a20; }

/* finale */
.ka-final { position:absolute; inset:0; z-index:9; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:8px;
  background: radial-gradient(circle at 50% 42%, rgba(255,240,170,.55), rgba(0,0,0,.25) 70%); animation: fadein .3s ease-out both; }
.ka-rays { position:absolute; left:50%; top:42%; width:150vmax; height:150vmax; transform:translate(-50%,-50%); pointer-events:none;
  background: repeating-conic-gradient(rgba(255,240,170,.28) 0 10deg, transparent 10deg 20deg); animation: ka-spin 14s linear infinite;
  -webkit-mask: radial-gradient(circle, #000 0, transparent 60%); mask: radial-gradient(circle, #000 0, transparent 60%); }
@keyframes ka-spin { to { transform:translate(-50%,-50%) rotate(360deg); } }
.ka-trophy { position:relative; font-size:min(46vmin, 240px); line-height:1; color:#ffd23f; -webkit-text-stroke: 6px #3b2a20;
  text-shadow: 0 10px 0 #c98a00, 0 0 50px rgba(255,230,120,.95); animation: ka-pop .7s cubic-bezier(.3,1.7,.5,1) both, ka-float 1.8s .7s ease-in-out infinite; }
.ka-cheer { position:relative; font-size:min(12vmin, 64px); font-weight:900; color:#fff7e8; letter-spacing:4px;
  -webkit-text-stroke: 3px #3b2a20; paint-order: stroke fill; text-shadow: 0 5px 0 #3b2a20; animation: ka-pop .6s .25s cubic-bezier(.3,1.7,.5,1) both; }
@keyframes ka-pop { from { transform:scale(0) rotate(-20deg); opacity:0; } }
@keyframes ka-float { 50% { transform: translateY(-12px) rotate(4deg); } }

/* finger hint */
.ka-hand { position:absolute; z-index:8; font-size:54px; pointer-events:none; filter: drop-shadow(0 4px 2px rgba(0,0,0,.3)); }
`;
