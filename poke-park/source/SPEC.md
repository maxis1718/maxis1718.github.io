# 寶可夢遊樂園 (poke-park) — SPEC / contracts

A small game park for a girl who is almost 3 (very good at games already, can't read). Phone portrait first.
Live at https://maxis1718.github.io/poke-park/ . Personal, non-commercial. Sibling game: ../guess-poke/ (do not edit it).

## Look & feel (different from guess-poke!)
guess-poke is a dark-navy Game Boy "who's that" screen. poke-park is a **bright pastel toy box**: cream paper
background, chunky rounded pixel panels with warm brown ink outlines (`PAL.ink #4a2c2a`), candy colours, soft drop
shadows, everything bouncy and squishy. Pixel art but *refined*: clean 1px outlines, 2-tone shading, dithering only
for soft light, no muddy colours. Integer pixel grid only (Math.round every coordinate). Cute > busy.

## Toddler UX rules (apply everywhere)
- Huge targets (≥ 44 buffer px when possible), forgiving hit boxes, no fail states, no timers that punish.
- Every touch gets instant feedback (squish, sound, sparkle). Wrong = gentle wiggle + soft sound, never a buzzer.
- No reading required: voice clips + icons. Short rounds, big celebration at the end of each round, then auto-next.
- Only the newest finger matters; a resting palm must not block play. Multi-touch must never crash or soft-lock.
- Keep the top 34 px free of important interaction (shell draws HOME at top-left, SOUND at top-right).
- 60 fps on a mid phone: cache static art on offscreen canvases; ≤ ~300 particles.

## Tech
- Plain ES modules, bundled by esbuild (`node tools/build.mjs` -> `dist/index.html`, single file). Deployed as
  `poke-park/index.html`; voice clips live in `poke-park/voice/*.mp3` (served next to it).
- One canvas. Buffer W x H (portrait: W ≈ 250–300, H ≈ 2.1·W), integer-upscaled. `app.CW`/`app.x0` = centred
  play column (use it for layout so iPad/desktop look right). `ctx.imageSmoothingEnabled = false`.
- Logic in update(dt, events) only (dt = 1 at 60 fps, may be 0..3). draw(ctx) must not change state.

## Files & owners
| path | owner |
|---|---|
| `src/main.js` (shell), `src/hub.js`, `src/core/*` | lead |
| `src/ui/kit.js`, `src/ui/fx.js`, `src/ui/text.js`, `src/ui/font.js` (baked), `tools/cjk.py` | art agent |
| `src/audio/engine.js` | audio agent |
| `src/games/color.js` (+ `src/games/color/*`) | colouring agent |
| `src/games/balls.js` (+ `src/games/balls/*`) | balls agent |
| `src/games/memory.js` (+ `src/games/memory/*`) | memory agent |
Only edit your own files (plus new files under your own folder and your own tools/tmp dirs). If you need something
from another module, use what exists or ask in your final report. Never edit guess-poke.

## Scene contract (games)
```js
export class ColorGame {            // BallGame, MemoryGame — same shape
  constructor(app, opts) {}
  enter() {}                        // start music: app.bgm('paint'|'balls'|'memory'); preload clips
  exit() {}                         // stop timers etc.
  resize(W, H) {}                   // re-layout (can be called any time, even mid-drag)
  update(dt, events) {}             // events: {t:'down'|'move'|'up'|'cancel', id, x, y} buffer px; {t:'key', key}
  draw(ctx) {}
}
```
The shell already removed events that hit the HOME / SOUND buttons. Back to the park = shell (hold HOME).

## `app` (passed to scenes)
```
app.W, app.H, app.CW, app.x0, app.t (frames), app.safeTop (34)
app.sfx(name, opts)      // see Audio
app.bgm(name)            // 'park' | 'paint' | 'balls' | 'memory' (null = stop)
app.say(key, onend?)     // voice clip. key 'p:<id>' = "是<寶可夢名>！" (e.g. 'p:25'); other keys = voice/<key>.mp3
app.preload([keys])      // warm clips (call in enter())
app.store.get(k)/set(k,v)  // localStorage (namespaced)
app.home()               // go back to the hub
```
Voice keys available now (tools/voice-lines.json): hello menu_color menu_balls menu_memory menu_guess
c_red c_orange c_yellow c_green c_blue c_purple c_pink c_brown c_black c_white c_gray
great wow yay again almost remember who_was find_same where put_same more all_done.
Need a new line? Add `"key": "中文句子"` to tools/voice-lines.json and run `python3 tools/voices.py <key>` (offline
TTS, ~1 s per line; writes ../voice/<key>.mp3). Keep lines short and warm.

## Pokémon (src/core/poke.js — read only)
`ROSTER` (320 × {id, name, color, group?}), `BY_ID`, `prepare(id, [N...])` (async: loads official artwork at runtime and
builds pixelated sprites), `pixelSprite(id, N)` -> `{img, sil, rim, w, h}` canvases (img = colour pixel art with 1px
ink outline, max(w,h) = N), `loadImage(id)` (raw full-res Image, crossOrigin ok -> you may getImageData it).
Pick kid-friendly ones; favourites: 25 Pikachu, 1/4/7 Gen-1 starters, 393 Piplup, 235 Smeargle, 702 Dedenne.

## UI kit (src/ui/kit.js) — stable API (art agent improves the look, never the signatures)
```
PAL {ink, inkSoft, paper, paper2, white, red, orange, yellow, green, teal, blue, purple, pink, brown, black, gray,
     mint, peach, lavender, sky, lemon, rose}
roundRect(ctx,x,y,w,h,r,color)
drawBg(ctx,W,H,t,theme)                 // theme: 'park'|'paint'|'balls'|'memory'|'paper' (subtle, animated)
drawPanel(ctx,x,y,w,h,{color})          // card/panel with ink outline + shadow
drawTile(ctx,x,y,w,h,{color,press,hl}) -> inner rect {x,y,w,h}   // big pressable tile
drawIconButton(ctx,x,y,size,icon,{press,color,iconColor,progress})
drawIcon(ctx,name,cx,cy,color)          // 'home','sound_on','sound_off','star','heart','check', ... (art agent adds more)
drawStar(ctx,cx,cy,scale,color)
```
`src/ui/fx.js`: `new FX()` .burst(x,y,n,cols,speed) .stars(x,y,n) .sparkle(x,y,n,spread) .confetti(W,n) .ring(x,y,r)
.update(dt) .draw(ctx) .clear().
`src/ui/text.js`: `drawText(ctx,str,x,y,{scale,color,align,outline,shadow,alpha})`, `measure(str,scale)`. Chinese
glyphs are baked: after adding new Chinese strings run `python3 tools/cjk.py`.

## Audio (src/audio/engine.js) — WebAudio synth, soft mix (parents said the last game was too loud)
`app.sfx(name)`: existing: tap pick drop nope snap reveal pop twinkle whoosh cheer big question levelup score.
Audio agent adds: select (menu choose), paint (soft splat when a region fills, small random pitch), brush (tiny tick),
bounce (ball bounce, opts.v 0..1 loudness, opts.size), plop (ball lands in basket), flip (card flip), match (pair
found), nomatch (gentle), done (round complete jingle ~2s), bubble (soft pop).
`app.bgm()`: park, paint, balls, memory — original, gentle, toy-piano / music-box / marimba flavour.

## Testing
`node tools/build.mjs` then `tools/harness.mjs` (Playwright; see header) — e.g. `node tools/shot.mjs color /tmp/c.png 90`.
Pokémon art is served from `.cache/art/<id>.png` (all 320 present). Write your own scripts under /tmp/<you>/ and
Read your screenshots; iterate until it looks and feels genuinely polished on `iphone` and `se`.
