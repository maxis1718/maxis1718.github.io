# 小小麻將 (mahjong-kids) — SPEC / contracts

Teach mahjong *basics* to a girl who is not yet 3 and has zero mahjong knowledge. iPad (often landscape on a stand)
and phone portrait. Live at https://maxis1718.github.io/mahjong-kids/ (siblings ../guess-poke, ../poke-park — don't touch).
Personal, non-commercial.

## Teaching approach (everyone must respect it)
Tiny steps, always winnable, lots of praise, no reading needed (voice + pictures), no fail states, no timers.
Order (see src/lessons.js): recognise tiles (筒 → 條 → 萬, numbers 1–3 first, then 1–5, later 1–9) → 對子 (two the
same) → 碰 (three the same) → 吃 (1-2-3 in a row, same suit) → split tiles into groups → 胡 (a tiny winning hand:
one pair + one set). Each correct action: the tile name is spoken (app.sayTile) and the rule word is said
(對子！/碰！/吃！/胡啦！). Wrong: gentle wiggle + soft sound + a visual hint, never a buzzer. One lesson ≈ 1–3 minutes.

## Look & feel (different from the pixel-art sibling games)
Crisp **vector** (SVG/CSS) at full device resolution: a warm wooden table with a green felt mat, chunky
cream mahjong tiles with a thick ink outline, soft 3D edge (tile body + darker side), playful but clean.
Tiles must be BIG (≥ 64 css px wide on phones, ~90–120 on iPad) and the **centre pattern must dominate**: the parent
says 1條/2條/3條 look too alike, so make counts unmistakable (large, well-separated symbols, distinct colours per
count, and the 1條 is a cute bird). Optional tiny corner numeral as a learning aid (opts.hint).

## Tech
- Vanilla ES modules + DOM/SVG/CSS, bundled by esbuild: `node tools/build.mjs` -> `dist/index.html` (single file, CSS
  from src/style.css inlined). No frameworks, no external assets except voice clips `voice/<key>.mp3`.
- Touch: Pointer Events (`pointerdown/move/up/cancel`), `touch-action:none` already set globally. Handle multi-touch
  safely (only the first active pointer drags; others ignored). Big hit areas.
- Animations: CSS transitions / Web Animations API; 60 fps on iPad/iPhone.

## Files & owners
| path | owner |
|---|---|
| src/main.js (shell, hub/lesson map, app API), src/lessons.js, src/style.css base | lead |
| src/tiles/* (tile art) + tools/tile-sheet.mjs | tile artist |
| src/engine.js (WebAudio music+sfx), tools/voice-lines.json additions | audio agent |
| src/activities/same.js, pairs.js, pung.js (+ src/activities/kit-a/*) | activity agent A |
| src/activities/chow.js, group.js, win.js (+ src/activities/kit-b/*) | activity agent B |
Only edit your own files. Activity CSS: inject a `<style>` from your module (prefix classes `.act-<name>-`), or put
shared helpers in your kit folder. Don't edit src/style.css (ask the lead).

## Tile API (src/tiles/tiles.js)
Codes: d1–d9 筒 (dots), b1–b9 條 (bamboo), c1–c9 萬 (characters), wE wS wW wN 東南西北, rC 中, rF 發, rP 白.
```
tileSVG(code, {hint:false}) -> string      // full tile face, viewBox 0 0 100 136 (w:h = 100:136)
tileBackSVG() -> string
tileEl(code, {width=72, back=false, hint=false}) -> HTMLElement  // div.tile[data-code] sized width x width*1.36
```

## App API (passed to activities)
```
app.say(key, onend?)   // voice/<key>.mp3, one line at a time. Keys: tools/voice-lines.json
app.sayTile(code)      // 't_'+code  e.g. 一筒
app.sfx(name, opts)    // engine sfx; existing: tap pick drop nope snap pop twinkle whoosh cheer big levelup select
                       // paint brush bounce plop flip match nomatch done bubble (audio agent adds tile sounds: clack, slide)
app.bgm(name)          // 'hub' | 'lesson'
app.preload([keys]); app.store.get/set; app.TILE_NAMES; app.tileEl(code, opts)
app.done(lesson.id)    // lesson finished -> star + back to the map (call after your celebration)
```
Voice keys now: t_<code> for all 34 tiles; l_same_d l_same_b l_same_c l_same_5 l_pairs l_pung l_chow l_group l_win;
find_same pair pung chow win great yay wow again almost which_next count all_done.
Need more? add `"key": "中文"` to tools/voice-lines.json and run `python3 tools/voices.py <key>` (offline TTS).

## Activity contract
```js
export class SameActivity { constructor(stage, app, lesson) {} start() {} destroy() {} }
```
`stage` = flex container below the top bar (fills the rest of the screen; read its size; handle window resize).
`lesson` fields: see src/lessons.js (rounds, pool, choices, pairs, missing, intro). Play `lesson.intro` at start.
Clean up all listeners/timers in destroy().

## Testing
`node tools/build.mjs`, then tools/harness.mjs (Playwright; real touch via page.touchscreen). `node tools/shot.mjs 0 /tmp/x.png iphone`
opens lesson index 0. Test iphone, se, ipad, ipadland. Read your screenshots; iterate until polished. No console errors.
