// shared CSS for kit-b activities (chow / group / win)
export const KIT_CSS = `
.actb { position: absolute; inset: 0; top: 26px; display: flex; flex-direction: column; align-items: center; justify-content: center; }
.actb-fx { position: absolute; inset: 0; pointer-events: none; z-index: 40; overflow: hidden; }
.actb-dots { position: absolute; top: 0; left: 50%; transform: translateX(-50%); display: flex; gap: 6px; z-index: 6; pointer-events: none; }
.actb-dot { font-size: 20px; line-height: 22px; color: rgba(0,0,0,.22); text-shadow: 0 1px 0 rgba(255,255,255,.12); transition: color .3s; }
.actb-dot.on { color: #ffcf4a; text-shadow: 0 2px 0 #3b2a20, 0 0 10px rgba(255,207,74,.7); }
.actb-t { position: relative; flex: none; display: block; touch-action: none; border-radius: 12%; will-change: transform; }
.actb-t > .tile { display: block; filter: drop-shadow(0 4px 0 rgba(0,0,0,.22)); pointer-events: none; }
.actb-t.drag { cursor: grab; }
.actb-t.dragging { z-index: 30; transition: none; }
.actb-t.dragging > .tile { filter: drop-shadow(0 14px 10px rgba(0,0,0,.35)); }
.actb-t.lift { transform: translateY(-14px) scale(1.06); transition: transform .18s ease-out; z-index: 5; }
.actb-t.lift > .tile { filter: drop-shadow(0 12px 6px rgba(0,0,0,.3)) drop-shadow(0 0 10px rgba(255,220,90,.95)); }
.actb-t.glow > .tile { filter: drop-shadow(0 0 10px rgba(255,230,120,1)) drop-shadow(0 0 22px rgba(255,200,60,.85)); }
.actb-t.ghost { opacity: .38; pointer-events: none; filter: grayscale(.2); }
.actb-t.ghost > .tile { filter: none; }
.actb-t.gone { visibility: hidden; }
.actb-slot { position: relative; flex: none; border-radius: 12%; border: 3px dashed rgba(255,247,232,.75); background: rgba(0,0,0,.16);
  box-shadow: inset 0 3px 8px rgba(0,0,0,.25); display: grid; place-items: center; }
.actb-slot.filled { border-color: transparent; background: transparent; box-shadow: none; }
.actb-slot.want { animation: actbWant 1.3s ease-in-out infinite; }
@keyframes actbWant { 50% { border-color: #ffcf4a; background: rgba(255,207,74,.22); transform: scale(1.05); } }
.actb-slot > .actb-t.ghost { position: absolute; inset: 0; margin: auto; }
.actb-q { position: absolute; inset: 0; display: grid; place-items: center; font-weight: 900; color: rgba(255,247,232,.85); pointer-events: none;
  text-shadow: 0 3px 0 rgba(0,0,0,.2); }
.actb-spark { position: absolute; width: 10px; height: 10px; border-radius: 50%; }
.actb-conf { position: absolute; top: 0; border-radius: 2px; }
.actb-bigstar { position: absolute; left: 50%; top: 50%; font-size: 130px; line-height: 1; color: #ffcf4a;
  text-shadow: 0 6px 0 #3b2a20, 0 0 30px rgba(255,220,90,.9); -webkit-text-stroke: 4px #3b2a20; }
.actb-finale { position: absolute; inset: 0; display: grid; place-items: center; background: rgba(20,40,30,.35); animation: fadein .3s both; }
.actb-finale-card { background: #fff7e8; border: 5px solid #3b2a20; border-radius: 30px; box-shadow: 0 10px 0 #3b2a20; padding: 24px 40px 20px;
  text-align: center; animation: actbPop .6s cubic-bezier(.3,1.6,.5,1) both; }
.actb-finale-stars span { display: inline-block; font-size: 66px; color: #ffcf4a; -webkit-text-stroke: 3px #3b2a20; animation: actbPop .5s cubic-bezier(.3,1.6,.5,1) both; }
.actb-finale-stars span:nth-child(2) { animation-delay: .25s; font-size: 84px; } .actb-finale-stars span:nth-child(3) { animation-delay: .5s; }
.actb-finale-txt { font-size: 44px; font-weight: 900; color: #e8544e; text-shadow: 0 3px 0 #3b2a20; letter-spacing: 4px; }
@keyframes actbPop { from { transform: scale(0) rotate(-12deg); opacity: 0; } to { transform: none; opacity: 1; } }
.actb-cands { display: flex; justify-content: center; align-items: flex-end; flex-wrap: nowrap; position: relative; z-index: 3; }
.actb-tray { position: relative; border-radius: 22px; background: linear-gradient(#b97a43, #9a6233); border: 4px solid #3b2a20;
  box-shadow: inset 0 3px 0 rgba(255,255,255,.25), 0 6px 0 #3b2a20; }
.actb-word { position: absolute; left: 50%; top: 42%; transform: translate(-50%,-50%); font-weight: 900; color: #ffcf4a; white-space: nowrap; line-height: 1;
  text-shadow: 4.0px 0.0px 0 #3b2a20, 3.7px 1.5px 0 #3b2a20, 2.8px 2.8px 0 #3b2a20, 1.5px 3.7px 0 #3b2a20, 0.0px 4.0px 0 #3b2a20, -1.5px 3.7px 0 #3b2a20, -2.8px 2.8px 0 #3b2a20, -3.7px 1.5px 0 #3b2a20, -4.0px 0.0px 0 #3b2a20, -3.7px -1.5px 0 #3b2a20, -2.8px -2.8px 0 #3b2a20, -1.5px -3.7px 0 #3b2a20, -0.0px -4.0px 0 #3b2a20, 1.5px -3.7px 0 #3b2a20, 2.8px -2.8px 0 #3b2a20, 3.7px -1.5px 0 #3b2a20, 0 9px 0 #3b2a20, 0 0 34px rgba(255,190,40,.95); z-index: 45; pointer-events: none; letter-spacing: .02em; }
`;
