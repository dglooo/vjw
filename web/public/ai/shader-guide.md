# AI shader guide: live-coding VeeJay Wizard's shader editor

> **Для пользователя.** Это инструкция для ИИ (Claude Code и любого другого), который пишет шейдеры прямо в открытый
> редактор G, пока вы смотрите. Откройте приложение в режиме разработки (`npm run dev`), нажмите Start, затем G.
> ИИ присылает код, видит ошибки и кадр сцены, по вашей просьбе переделывает и экспортирует файл в `web/user-shaders/`.
> Свой шейдер вы сохраняете кнопкой Export (файл `.glsl`) и загружаете обратно через Import или перетаскиванием.
> На опубликованном сайте: Start, G, вставьте токен сервера в Remote AI один раз и нажмите Connect (`deploy/README.md`).
> Каждый браузер сам получает свою комнату при первом Connect и помнит её: прочитайте код рядом с Connect и назовите
> его своему ИИ (или `VJW_ROOM`). Так несколько человек работают одновременно, каждый ИИ в своём редакторе.
> Подключить ChatGPT или другой ИИ: страница `ai/chatgpt.md` этого сайта (`<SITE_URL>/ai/chatgpt.md`; `<SITE_URL>` —
> адрес сайта от его владельца, вида `https://<host>/vjw001`).
> Целую сцену (слои, эффекты, привязки к музыке, финиш) ИИ собирает через `POST /__ai/call` (§ 10) и сохраняет как
> «<имя> (AI)» с меткой Rework: автопилот её не играет, пока вы не снимете метку. Сцены, сохранённые вами, ИИ не меняет.

## 1. Connect

- The channel lives in the **dev server** (`npm run dev` in `web/`, default `http://localhost:5173`). The published site reaches it through a relay: see **Remote** below.
- The user opens the app, presses **Start**, then **G** (or the bar's `Shader · G`). Without an open editor every call answers `{ "ok": false, "error": "no G editor open" }`.
- Every call is local HTTP with JSON. POST bodies need `content-type: application/json`. A page of another site is refused.

| Call | Body | Answer |
|---|---|---|
| `POST /__ai/shader` | `{ "code": "<GLSL>", "name"?: "…", "layer"?: 1, "still"?: false }` | `{ "ok": true, "status": "Playing", "errors": [], "warnings": [], "still": "/abs/path.png", "stats": {…}, "rev": 12 }` or `{ "ok": false, "errors": [{ "line": 7, "msg": "'x' : undeclared identifier" }], "warnings": [], "status": "…", "stats": {…}, "rev": 12 }` |
| `POST /__ai/call` | `{ "what": "<call>", … }` | the call's answer: the scene calls of § 10 (`what`: `contract`, `scene.get`, `scene.check`, `scene.put`, `scene.open`, `scene.save`, `scene.list`, `version.save`, `version.list`, `version.restore`, `stats`, `still`), and `push`, `state`, `export` with the bodies above |
| `POST /__ai/export` | `{ "name": "Neon tunnel", "overwrite"?: true }` | `{ "ok": true, "file": "/abs/web/user-shaders/Neon tunnel.glsl" }`; an existing file without `overwrite` answers 409 |
| `GET /__ai/state` | – | `{ "ok": true, "code": "…", "errors": […], "author": "AI" \| "user", "scene": "New shader", "source"?: "<saved scene>" }` |
| `GET /__ai/list` | – | `{ "ok": true, "files": ["Neon tunnel.glsl", …] }`, newest first |
| `GET /__ai/file?name=Neon%20tunnel.glsl` | – | the file's text (header included) |
| `GET /__ai/guide` | – | this file |

- `push` puts the code into the editor field (the user sees it) and compiles it, as if typed. A good shader plays at once; the still is a PNG of the stage (≤ 640 px wide) taken about 1.5 s later. Open it to see what you made. `"still": false`: no still. `"layer": i`: the code replaces the shader of `layers[i]` (G moves to that layer; one that plays no shader is refused). The scene's other layers stay.
- A bad shader answers its errors by line (lines of YOUR code). The last good shader keeps playing. In a code with sections (§ 7) an error also names its pass: `{ "pass": "B", "line": 12, "msg": "…" }`.
- `warnings` (`[{ "line": 3, "msg": "…" }]`, always present): lines that look like a directive but are not one (§ 7). They stay comments and never block the swap; fix them anyway.
- `push`, `state` and `export` also answer `stats` and `rev` (§ 10).
- A push waits for the editor at most 10 s, a `POST /__ai/call` 30 s. `code`: text, 1 to 65 536 characters.
- The CLI (from `web/`; `VJW_URL` changes the server; the scene commands: § 10):

```sh
node scripts/ai-shader.mjs push my.glsl [name] [--layer i] [--no-still]
                                                # prints "Playing" + "still: <path>", or "line N: msg" / "B:N msg" lines (a pass's);
                                                # "warning: line N: msg" lines either way; exit 1 on errors
                                                # name: titles an unsaved draft (Save as… offers it)
node scripts/ai-shader.mjs export "Neon tunnel" [--overwrite]
node scripts/ai-shader.mjs state                # JSON: the code the user sees now, its errors, who wrote it last
node scripts/ai-shader.mjs list
```

**Remote: the published site** (`deploy/ai-relay.mjs` behind the user's nginx; set-up in `deploy/README.md` § Remote AI)

- The same calls at `<SITE_URL>/__ai/…` (`<SITE_URL>`: the site address from its owner, such as `https://<host>/vjw001`). Every call but `GET /__ai/guide` needs `authorization: Bearer <token>`; without it, 401.
- The user opens the site, presses **Start**, then **G**, pastes the token into **Remote AI** once and presses **Connect** (the dot turns green). From then on G connects by itself whenever it opens in that browser.
- **Rooms:** each browser gets its own room on its first Connect and keeps it; the user only reads the code off the G row (beside Connect, with a **Copy** button) and gives it to their AI. The code is 5 letters and digits (typing another, 1 to 16 of `a–z` and `0–9`, is optional). Every call names its room: the header `X-VJW-Room: <code>` or `?room=<code>`. No room = the room `main` (an older CLI). Each room holds one editor (a newer tab in the same room takes over), so several people live-code at once, each AI in its own editor. Rooms route calls; they lock nothing: the one token reaches every room.
- **Ask for the room first.** Unless the user gave you the code (or `VJW_ROOM` is set), ask them in one line before the first call: «Открой сайт → Start → G → Remote AI: какой там код комнаты (рядом с Connect)?». Then send that code in every call.
- No editor in the room: `{ "ok": false, "error": "no G editor open in room <code>: …" }`. A bad code answers 400. A relay with 32 rooms open refuses a 33rd editor.
- The CLI: `VJW_URL=<SITE_URL> VJW_AI_TOKEN=<token> VJW_ROOM=<code> node scripts/ai-shader.mjs push my.glsl` (the same commands).
- Differences from dev (the dev server has no rooms: it ignores the room): the still comes back as base64 (`png`); the CLI saves it beside the shader (`my.glsl` → `my.png`) and prints its path. `export` downloads `<name>.glsl` in the user's browser (Chrome may ask once to allow downloads); nothing is stored on the server and `--overwrite` does nothing. No `list`, no `file`. A push, `state` or `export` waits at most 20 s, a `POST /__ai/call` 30 s.
- `"still": false` in the body of a push (or `?still=0` on `POST /__ai/shader`), a `scene.put` or a `version.restore` answers without `png`: for a client that cannot take an image (a ChatGPT Action, `<SITE_URL>/ai/chatgpt.md`). Then read `stats` and ask the user what they see.
- The skill's CLI (`deploy/skill/vjw-shader/`, `scripts/vjw.mjs`) speaks every call; its `SKILL.md` holds the commands and the build loop.

## 2. What exists: the shader contract

A shader is one code of Shadertoy-style GLSL ES 3.00 (WebGL2). You write the entry points only; the app adds `#version`, the uniforms and `main()`. A code without a section line is one pass: write `mainImage`. Section lines cut one code into passes, drawn in the order written, each with its own entry point: `// @common` (shared text), `// @buffer A`–`D` (`mainImage` into a buffer), `// @image` (`mainImage`, the picture), `// @points N` (`mainPoint`) and `// @lines N` (`mainLine`). Sections, channels, `#include` and the library: § 7. Points and lines in 3D: § 8. The camera and the person: § 9. A whole scene (layers, effects, bindings, the finish): § 10. Everything below holds in every pass.

```glsl
void mainImage(out vec4 fragColor, in vec2 fragCoord)  // fragCoord in pixels, (0,0) bottom left; the image's alpha is 1 (// @image alpha keeps it)
```

- `vec3 iResolution` (px, z = 1) · `float iTime` (s, the layer's clock) · `float iTimeDelta` · `int iFrame` · `float iFrameRate` · `vec4 iDate` · `float iSampleRate`.
- `vec4 iMouse` is always 0. `HW_PERFORMANCE` is defined as 1. Buffers A–D are sections of the one code (§ 7); no cubemaps, no keyboard texture.
- **`iChannel0` = the sound, 512 × 2, one channel (`.r`), linear filtering:**
  - row 0 (`y = 0.25`): the spectrum, 512 bins from 0 Hz to Nyquist; bin `i` is `i · sampleRate / 1024` Hz (≈ 47 Hz at 48 kHz). The value is `0..1` for −100…−30 dB, no smoothing (it jitters frame to frame).
  - row 1 (`y = 0.75`): the waveform, 512 samples, `0.5` = silence.
  - `texture(iChannel0, vec2(x, 0.25)).r` reads bin `x · 512`; exact: `texelFetch(iChannel0, ivec2(bin, 0), 0).r`. Bass ≈ `x` 0.002–0.008, mids 0.02–0.08, highs 0.15–0.5.
- `iChannel1`–`iChannel3`: one 256 × 256 RGBA noise texture, repeating, mipmapped.
- **Sliders:** `uniform float speed; // = 0.5` adds a slider (from min(0, 2 × the default) to 2 × |the default|; `// = 0.0` gives 0..1) in the panel (E) and the editor (L). Also `int`, `bool` (`// = true`), `vec2` (a point), `vec3` / `vec4` (a colour, `// = vec3(1.0, 0.5, 0.2)`).
- **Bound sliders:** a binding drives a slider from a music source: the slider sweeps from `min` to `max` as the source moves 0 → 1 (release 0.15 s by default). Bindings travel in the scene document (§ 10: `bind` on the node, `{ "source": "bass", "amount": 1, "attack": 0.05, "release": 0.35, "min": 0, "max": 1 }`), so `scene.put` binds. A binding's `min` and `max` are not clamped to the slider's range. A `push` carries code only: after a push, ask the user to bind a slider (the dot beside it in E), naming the source. Declare each slider you mean to bind (`uniform float mouth; // = 0.0`, range 0..1). Each of `contract.sources` has an `about`: what it follows, its range, where it rests. Pick one that moves on the track: `bass` rests ≈ .45 and jumps on each kick; `kick`, `snare`, `hats` pulse; `sub`, `reese` and `wobble` follow the bass's rises, so a steady bass reads 0; `beat`, `bar` and `lfo` are counts (bare, `beat` reads 1: give the binding a `shape`); `energy`, `build`, `subBody` move between sections only. Besides the levels, drums and beat grid, the **melody** group has three sources (one 4096-point analyser, ≈ 0.15–0.25 s behind the sound):
  - `tonal`, 0..1: how tonal 300–3000 Hz is (1 − the spectral flatness, smoothed 0.33 s). High with pads, vocals and leads, low in drum-only parts. For glow width, softness, bloom size.
  - `pitch`, 0 to 11/12: the loudest pitch class / 12 (C = 0, C♯ = 1/12, …, B = 11/12), a step value: a new class wins only after it leads for 1 s, so it changes at most once a second (about 0–2 times in 10 s of music). It is often the key root, not each melody note. For a key colour on part of the picture (the shapes' tint, never the whole frame), ask for the binding's attack and release at ≥ 0.3 s: the colour then glides between classes instead of jumping (B → C glides back across the whole wheel). Never swap a saturated red in and out on it (a red flash).
  - `voice`, 0..1: a vocal-activity estimate, about 0.25 = on. **It also opens on synth leads** (on up to two thirds of lead-only passages), so read it as "a singing-like sound", not as words. For a mouth or a face glow; not a gate.
  - With the analysis off (A), a bound slider rests at its own stored value.
- **MUSIC_TIME:** a shader made in the editor runs its layer's clock on the music: `iTime` advances at 0.6× between kicks and leaps to 2× on each kick (back in 0.3 s). Animate with `iTime` and the picture surges on the beat by itself. The user may change it in the editor (L). It is the layer's `speed` binding (§ 10): a scene you put has it only if its layer holds it.
- **The examples menu** (`web/src/editor/shaders/`; each names its author and licence). Its **New** group starts a shader from a mode: Classic fragment (one pass), Multipass (buffer A feeds the image), GPU particle scene (65 536 points). Its **Examples**: apollonian, camera displace, camera points, feedback trails, glitter grove, golden tunnel, matte, menger sponge, points morph, reaction diffusion, reflection, star nest, topologica, treasure. Multipass, feedback trails, reaction diffusion and camera displace use buffers (§ 7); reflection reads `below` and matte writes its alpha (`// @image alpha`, blend `mask`) (§ 7); GPU particle scene, points morph (131 072 points and a line fan) and camera points draw points (§ 8); camera displace and camera points read the camera (§ 9).
- **The flash limiter:** a shader's frame-mean brightness (Rec. 709 luma, 0..1) may change by at most 0.06 per frame at 60 fps (WCAG 2.3.1 safety; the project counts a step over 0.10 as a flash). Faster changes are blended from the last frame, so a strobe turns into a soft grey pulse and a beat flash into a slow swell.

## 3. What you may do

- Write a shader, push it, read the errors and the still, fix, push again. Iterate until the user is happy.
- Read `state` before you change anything: the user may have typed in the field. Keep their edits unless they ask otherwise.
- Export a shader the user liked (`export`). Tell the user its file name; ask them to press **Save as…** to keep it as a scene in their library.
- Build a whole scene (§ 10): read `contract`, `scene.check` it, `scene.put` it, look at the still and `stats`, checkpoint it (`version.save`), save it (`scene.save`: "<name> (AI)" under Rework). Open the user's saved scenes (`scene.list`, `scene.open`) to remix them: a save never writes over them.
- Describe what you changed in one or two lines after each push or put.

## 4. What is forbidden

- **No light driven straight by the sound.** Never map the spectrum or waveform to brightness, exposure, background colour or a full-frame colour change. Let the sound move shapes (size, position, rotation, distortion, density). The limiter cuts such light anyway, and it will look dull. A level source (`bass`, `tonal`) may tint a shape's hue, a part of the picture, gliding (attack and release ≥ 0.3 s; `pitch`: § 2); the whole frame's colour never follows the sound.
- **No strobes, no full-frame flashes, no fast black/white alternation**, whatever drives them (time, kicks, `iFrame`).
- **Light on a hit only through a ⚡ input.** In `contract`'s refs a ⚡ input is marked `"flash": true` (`native/finish`'s `hit`, a native's `hit` or `burst`, …); the app's flash gate caps every ⚡ at 3 flashes a second. In a scene with a finish (`post`) the light on a kick is `post.hit` bound to `kick` (or `snare`), and such a scene binds one ⚡ input at most, layers and finish together (`contract.limits.postFlashBinds`: 1). A shader's sliders are never ⚡: a slider bound to a hit moves a shape, never the light. Better still: let the kicks run the clock (MUSIC_TIME, § 2).
- **Frame budget:** the stage keeps its frame rate (`stats`, § 10.5). At most about 100 raymarch steps, 8 fractal iterations per step, 4 nested loops. Prefer analytic shapes and `smoothstep` to loops. A heavy layer takes `res` 0.5 (§ 10.1): a quarter of the pixels.
- **GLSL only.** No JavaScript, no network, no textures from files. `#include` takes only the library's names (§ 7).
- **Files:** write only through `export` (into `web/user-shaders/`; remote: the user's downloads) and `scene.save` (the user's library, as an AI scene). Never touch other files of the project.
- **The user's scenes:** never ask the user to remove a Rework mark or to star a scene for you; that is their call after they look.
- No secrets, keys or personal data in shader comments.

## 5. The target code

```glsl
// VeeJay Wizard shader
// Name: Orbit rings
// Author: AI
// Date: 2026-11-20T14:03:00.000Z

// Orbit rings: rings orbit the centre; the bass widens them, the light stays. Credit: VeeJay Wizard AI, own work.
uniform float rings; // = 6.0
uniform vec3 tint;   // = vec3(0.2, 0.7, 1.0)

float bass() { return texture(iChannel0, vec2(0.004, 0.25)).r; } // ≈ 50–100 Hz, 0..1

void mainImage(out vec4 fragColor, in vec2 fragCoord) {
    vec2 p = (2.0 * fragCoord - iResolution.xy) / iResolution.y; // -1..1 on the short side
    float r = length(p), a = atan(p.y, p.x);
    float w = 0.02 + 0.03 * bass();                               // the sound moves the shape (ring width) ...
    float d = abs(fract(r * rings - 0.3 * iTime) - 0.5) / rings;
    float ring = smoothstep(w, 0.0, d) * smoothstep(1.4, 0.2, r);
    vec3 col = tint * ring * (0.6 + 0.4 * cos(a * 3.0 + iTime));  // ... the brightness does not follow it
    fragColor = vec4(col, 1.0);
}
```

The header block (the first lines up to the blank line) is written by `export` and the editor's Export; you may leave it out when you push.

## 6. Checklist before export

1. It compiles: `push` answers `"ok": true`, `"status": "Playing"`.
2. You looked at the still (with `"still": false`, the user did): it is not black, not flat white, not a single colour.
3. No brightness, background or full-frame colour on the sound; no strobe.
4. It stays smooth: no raymarch over ~100 steps; the user sees no stutter.
5. A comment line names what it is and its credit (`Credit: own work`, or the author and licence of what you adapted).
6. The sliders (`// = default`) have sensible defaults.
7. The user agreed. Then `export "<Name>"` and tell them: "Saved to web/user-shaders/<Name>.glsl (remote: your downloads); press Save as… to keep it as a scene".
8. A scene (§ 10): `scene.put` answered `ok` with no warning; `stats.limited` is under 0.1; `fps` holds, `scale` stays 1 and `late` does not grow between two reads (§ 10.5); the still and each layer's still (`still { layer: i }`) look right. Then `scene.save` and tell the user its name: "<Name> (AI), in L under Rework".

## 7. Multipass, channels and `#include`

A code without a section line is one pass, as in § 2. Section lines cut it into passes, drawn in the order written every frame:

| Line | Makes |
|---|---|
| `// @common` | text put before every pass: functions, constants, sliders |
| `// @buffer A` … `// @buffer D` | a pass that draws into buffer A–D: half-float RGBA where the GPU allows (values above 1 and below 0 kept), at the stage's size, or at a fixed size: `// @buffer A 640x360`. `iResolution` is the size the pass draws. A fixed size ignores the stage's aspect and the layer's `res`: read at `fragCoord / iResolution.xy`, it stretches to the stage |
| `// @image` | the pass that draws the picture: one, and a code with buffers needs it (or a `// @points` / `// @lines` pass, § 8). `// @image alpha`: the picture keeps the alpha your code writes (straight, not premultiplied), so the layer shows the layers below where alpha < 1 (a cut-out, a matte); without it alpha is 1 |
| `// @buffer A 256x256 f32` | a buffer of exact 32-bit floats (state: positions, velocities): RGBA32F, nearest filtering, always at its declared size (a resize never resamples it). Read it with `texelFetch(iChannelN, ivec2(x, y), 0)`. The size is required (`// @buffer A f32` stays a comment). A GPU without 32-bit float targets refuses the shader: "this GPU has no 32-bit float targets" |
| `// @points N`, `// @lines N` | a pass of N points or N/2 lines in 3D (§ 8) |
| `// @channel0` … `// @channel3` + a source | inside a pass: what its `iChannelN` reads. Default: 0 `audio`, 1–3 `noise`. Sources: `audio`, `noise`, `A`–`D`, and the links `below` (everything drawn under this layer; on the bottom layer, black), `input` (the effect before, for a shader in a layer's effects only) and `layer:<name>` (the last frame of the layer of that name below this one; names are 1–32 of `a–z 0–9 _ -`); the camera's `camera`, `mask`, `hands` and `face` (§ 9) |

- A pass that reads a buffer sees its own last frame, an earlier pass's new frame, or a later pass's last frame (Shadertoy's rule). Read it with `texture(iChannelN, fragCoord / iResolution.xy)` when the sizes match; its size is `textureSize(iChannelN, 0)` (`iChannelResolution` holds only the sound's and the noise's).
- A buffer starts black and `iFrame` is 0 on the shader's first frame: set a start state with `if (iFrame == 0)`. A buffer keeps the alpha your code writes: four channels of state, `.a` included. The image's alpha is 1 unless `// @image alpha`.
- **Feedback trails:** under MUSIC_TIME (§ 2) a near shape jumps tens of px a frame on each kick, so a `max(last, new)` feedback leaves separate ghost copies: blend with `mix(last, new, k)` or keep the shapes slow.
- Text above the first section line is the image pass, unless it holds only comments and blank lines (a header). **Put sliders in `// @common` or inside a section**: a slider above the first section makes a second image pass, an error.
- Only the image pass reaches the stage, through the flash limiter (§ 2). A buffer may hold any light; § 4 still holds for the picture.
- **The 256 MB cap:** one shader's buffers hold at most 268 435 456 bytes, 16 bytes a pixel each (two half-float RGBA copies), an `f32` buffer 32 (two RGBA32F copies). One stage-size buffer at 1920 × 1080 is 33 MB; `// @buffer A 512x512` is 4 MB. Over the cap the shader is refused with the bytes it needs (after a resize: it draws black).
- **Errors** name the pass and the line of your code: `B:12 'x' : undeclared identifier` (push: `"pass": "B"`). Also errors: an unknown include, a buffer named twice, a second image pass, a second `// @points` or `// @lines` pass, a channel that reads a buffer the code does not have.
- **Warnings** never block: a word one letter from a directive (`// @bufer A`), a directive with bad arguments (`// @buffer E`, `// @channel1 video`, `// @points 0`, `// @lines 3`, `// @channel0 layer:Arch`), a `// @channelN` line in `// @common`. Each such line stays a comment. Other `// @…` comments (`// @param`) are plain comments.

`#include <name>` on its own line, in `// @common` or in a pass, pastes a library file once per pass; error lines stay those of your code. Do not define its names yourself. The library (`web/src/fx/lib/`):

| Name | Gives | Source, licence |
|---|---|---|
| `noise` | `snoise(vec2)`, `snoise(vec3)`: simplex noise, −1..1; `snoise(vec3 v, out vec3 g)`: the same and its gradient (curl: `vec2(g.y, -g.x)`); helpers `mod289`, `permute`, `taylorInvSqrt` | webgl-noise (Ian McEwan, Ashima Arts; Stefan Gustavson), MIT |
| `sdf` | hg_sdf: `fSphere`, `fPlane`, `fBox`, `fBox2`, `fCylinder`, `fCapsule`, `fTorus`, `fCircle`, `fDisc`, `fCone`, `fHexagonCircumcircle`, `fOctahedron`, `fDodecahedron`, `fIcosahedron`, …; `pR`, `pR45`, `pMod1`, `pModMirror1`, `pModPolar`, `pMod2`, `pModGrid2`, `pMod3`, `pMirror`, `pMirrorOctant`, `pReflect`, …; `sgn`, `vmax`, `vmin`, `square`; `HG_PI`, `HG_PHI` (no `PI`) | hg_sdf (Mercury), MIT |
| `line` | `lineD(p, a, b)`: the distance to a segment; `lineAA(fragCoord, a, b, widthPx)`: its coverage, a 1 px smooth edge | VeeJay Wizard |
| `tone` | `PBRNeutralToneMapping(col)`: light above ~0.76 rolls off toward 1, hue kept (for a buffer's sums above 1) | Khronos PBR Neutral, Apache-2.0 |
| `rot` | `rot2(a)` (mat2), `rotAxis(axis, a)` (mat3), `quat(axis, a)`, `qmul(a, b)`, `qrot(q, v)` | VeeJay Wizard |
| `raymarch` | you write `float map(vec3 p)`; `raymarch(ro, rd)`: the hit distance or −1.0; `raymarchNormal(p)`. `#define MARCH_STEPS` (100) or `MARCH_FAR` (50.0) above the include to change them | VeeJay Wizard |
| `points` | for § 8: `latticeUV(id, count)` (or `latticeUV(id, count, cols)`): the id's cell, u and v 0..1; layouts of a cell, centred on the origin: `sheetPoint(uv, size)` (z = 0 plane), `torusPoint(uv, R, r)`, `spherePoint(uv, r)`, `shellPoint(uv, r, lobes, depth)` (a sphere with `lobes` lobes); `morphPoints(a, b, mix, t)`: an index-stable morph (each point starts when `mix` passes its own `t`, all land at 1); `idHash(id)`: a fixed value 0..1 per id; for § 9.1: `ptHand`, `ptFace`, `ptEdge`, `ptStage` | VeeJay Wizard |
| `camera` | for § 9: `camUV(cam, uv)` (or `camUV(cam, uv, mirror)`): a stage place → the camera frame's uv `c`; `camPerson(mask, c)`, `camSobel(cam, c)`, `camOutline(mask, c)` | VeeJay Wizard |

```glsl
// Comet: buffer A keeps its last frame, fading; the image shows it. Credit: own work.
// @common
uniform float fade; // = 0.03
// @buffer A
// @channel1 A
#include <line>
void mainImage(out vec4 fragColor, in vec2 fragCoord) {
    vec2 c = 0.5 * iResolution.xy + 0.3 * iResolution.y * vec2(cos(iTime), sin(1.7 * iTime));
    vec3 last = texture(iChannel1, fragCoord / iResolution.xy).rgb * (1.0 - fade);
    fragColor = vec4(last + vec3(0.3, 0.8, 1.0) * lineAA(fragCoord, c, c, 12.0), 1.0);
}
// @image
// @channel0 A
void mainImage(out vec4 fragColor, in vec2 fragCoord) {
    fragColor = vec4(texture(iChannel0, fragCoord / iResolution.xy).rgb, 1.0);
}
```

## 8. Points and lines: `// @points`, `// @lines`

A `// @points N` section draws N round points (1 to 1 048 576); a `// @lines N` section draws N / 2 straight lines (N even). A code holds at most one of each, with or without buffers and an image. Write the entry point; the app adds the projection, the sprite and the blend:

```glsl
void mainPoint(in int id, in int count, out vec3 pos, out float size, out vec4 color) // id 0..count-1, every frame
void mainLine(in int id, in int count, out vec3 pos, out float width, out vec4 color) // ids 2k and 2k + 1 end line k
```

- **Units.** `pos` is in scene units: at the default camera the z = 0 plane fills the stage, y −1..1 (bottom to top) and x ±aspect (`iResolution.x / iResolution.y`); +z comes toward the eye, 2.414 from the origin. `size` and `width` are px at a 1000 px tall stage on that plane; the app scales them to the stage and by the perspective (nearer the eye bigger, at most 3×).
- **Camera.** A code with a points or lines pass gets two sliders: `yaw` (−180..180) and `pitch` (−80..80), in degrees. At 0, 0 the view is the 2D one. The user turns or binds them; your code does not set them.
- **Light.** The colour is added (blend ONE, ONE): `color.rgb × color.a` on every pixel of a point's round sprite (a 1 px smooth edge) or across a line's width. Nearer the eye a point grows and each pixel dims, so its light grows only by its size factor (at most 3×). Under 1 px a point stays 1 px and dims by its area, a line by its width; a point above the GPU's largest sprite is cut to it and keeps its light. Overlaps sum, and without the scene's HDR finish the sum clips at 1: for a dense cloud keep `color.a` low (0.1–0.4) and let the light come from where the surface folds (seen edge on, the points pile up). A point is a flat disc, no falloff: for a glow, draw each point twice at one place (ids 2k and 2k + 1: a big faint sprite and a small bright one), or let the finish's bloom (`post`, § 10.1) spread it. § 4 holds: the sound moves the points, never their light.
- **Order.** Passes draw in the order written. A points or lines pass that draws the picture first clears it to black. An image pass before it is its background (the points add on top); an image pass after it paints over it, so put the image first.
- **Channels** work as in § 7, in these passes too (`texture`, `texelFetch`). State a point keeps from frame to frame lives in an `f32` buffer (§ 7): the buffer pass updates texel `id`, the points pass reads it with `texelFetch(iChannel1, ivec2(id % W, id / W), 0)`.
- The picture goes through the flash limiter (§ 2). 131 072 points of 2 px cost about 2 ms a frame on a laptop GPU.

```glsl
// Breathing sphere: 65 536 points on a sphere; the bass swells it. Credit: own work.
// @points 65536
#include <points>
void mainPoint(in int id, in int count, out vec3 pos, out float size, out vec4 color) {
    float bass = texture(iChannel0, vec2(0.004, 0.25)).r;
    pos = spherePoint(latticeUV(id, count), 0.6 + 0.15 * bass);
    size = 2.0;
    color = vec4(0.3, 0.9, 1.0, 0.3);
}
```

## 9. Video: the camera and the person

Two channel sources bring the live camera into any pass (image, buffer, points, lines): `// @channelN camera` (the picture, RGB) and `// @channelN mask` (the person, `.r` 0..1, from the app's segmentation). Both come from the app's one capture: the user picks the camera in the main UI; your shader opens none. **With no camera picked both read black** (a 1 × 1 texture); with the main UI's Video switch off the picture reads black and the mask keeps working. A pass that names them has no sound unless you give it a channel too (`// @channel3 audio`).

Both arrive in the camera frame's space: row 0 is the frame's top, not mirrored, not cropped to the stage. `#include <camera>` maps a stage place onto it, and its other functions take that frame uv `c`:

| Function | Gives |
|---|---|
| `camUV(cam, uv)`, `camUV(cam, uv, mirror)` | the frame uv `c` under a stage uv (`fragCoord / iResolution.xy`, y up; in § 8 a point's place 0..1), through the app's own fit (the uniform `iCamXf`, as the app's camera layer): the frame covers the stage (the overflow cut equally from both sides), upright. `mirror` true (the default) follows the app: a webcam mirrored left to right as its preview, a clip as filmed; `mirror` false: never mirrored. `cam` stays for the signature (the fit no longer reads its size) |
| `camPerson(mask, c)` | the person at `c`, 0..1, the edge feathered as the app's camera layer. The cut-out: `texture(cam, c).rgb * camPerson(mask, c)`; the room: × `(1.0 - camPerson(mask, c))` |
| `camSobel(cam, c)` | the picture's edge at `c`: the Sobel gradient of its luma, one texel apart; ~0 on flat areas, 0.3–1 at a clear edge, up to 4 |
| `camOutline(mask, c)` | the distance in px of this pass's target from `c` to the person's outline: a line `clamp(0.5 * w + 0.5 - d, 0.0, 1.0)` (w px wide), a halo `exp(-d / k)`; 1e6 with no person |

- Sizes: `textureSize(iChannelN, 0)` (`iChannelResolution` holds only the sound's and the noise's). The mask is 256 × 144.
- The camera's light reaches the stage through the flash limiter like any picture, and § 4 holds: the sound moves the picture (displacement, position, size, a wave through the points), never its light.

```glsl
// Cut-out: the person in colour, the room in dim grey. Credit: own work.
// @channel0 camera
// @channel1 mask
#include <camera>
void mainImage(out vec4 fragColor, in vec2 fragCoord) {
    vec2 c = camUV(iChannel0, fragCoord / iResolution.xy);
    vec3 rgb = texture(iChannel0, c).rgb;
    float grey = 0.2 * dot(rgb, vec3(0.2126, 0.7152, 0.0722));
    fragColor = vec4(mix(vec3(grey), rgb, camPerson(iChannel1, c)), 1.0);
}
```

### 9.1 Points: the hands and the face

Two more sources bring the camera's tracked points: `// @channelN hands` (two hands) and `// @channelN face`. **The points ship off:** they move only while the user turns on "Hand + face points" in the Camera menu, with a camera picked. A shader that reads them plays either way; its points simply stay dark. `#include <points>` reads them, texel by texel (`texelFetch`, 32-bit floats):

| Function | Gives |
|---|---|
| `ptHand(hands, side, i)` | point `i` (0 the wrist; 4, 8, 12, 16, 20 the thumb, index, middle, ring and pinky tips) of hand `side` (0 left, 1 right): texel (`i`, `side`) of the 21 × 3 `hands` texture |
| `ptFace(face, i)` | face point `i` (0..477): texel (`i`, 0) of the 1024 × 4 `face` texture |
| `ptEdge(tex, row, e)` | the two point indices (`ivec2`) of edge `e`, to draw a hand's bones or the face mesh: `row` 2 for the hands (21 edges), 1 for the face (2556 edges, 1024 a row on rows 1–3) |
| `ptStage(c)` | the stage uv (0..1, y up) of a point's `xy`: `camUV`'s inverse, so the point lands on the camera picture |

- A point's texel: `xy` its place in the camera frame (pass it to `ptStage`), `z` the model's depth, `a` 0..1, its hand's or face's presence. `a` fades in about 0.2 s when the hand or face appears and fades out when it leaves or the points go off; a lost one keeps its last place. Multiply the light by `a`.

```glsl
// Fingertips: a small disc on each index fingertip (Camera menu: Hand + face points on). Credit: own work.
// @channel1 hands
#include <points>
void mainImage(out vec4 fragColor, in vec2 fragCoord) {
    vec3 col = vec3(0.0);
    for (int side = 0; side < 2; side++) {
        vec4 t = ptHand(iChannel1, side, 8); // the index fingertip: xy its camera frame uv, a its hand's on (0..1)
        float d = length(fragCoord - ptStage(t.xy) * iResolution.xy) / iResolution.y;
        col += t.a * (1.0 - smoothstep(0.02, 0.025, d)) * (side == 0 ? vec3(0.2, 0.9, 1.0) : vec3(1.0, 0.4, 0.8));
    }
    fragColor = vec4(col, 1.0);
}
```

## 10. Scenes: the whole scene over `POST /__ai/call`

A scene is what L stores and the stage plays: 1 to 8 layers, bottom first, each a generator and its effects, blended over the layers below, and an optional finish. Your shader is one node of it (`toy/…`). Every call below is `POST /__ai/call` with `{ "what": "<call>", … }` (remote: the token and the room as in § 1) and answers JSON with `ok`. The CLIs take the same words: `scene put scene.json`, `version save "note"`, … (`node scripts/ai-shader.mjs` from `web/`, or the skill's `vjw.mjs`; either prints its USAGE when run with no command).

### 10.1 The scene document

```json
{ "v": 1, "id": "any", "name": "Neon arch", "star": false,
  "layers": [{
    "gen": { "ref": "toy/arch", "code": "@file:arch.glsl", "values": { "rings": 8 },
             "bind": { "swell": { "source": "bass", "amount": 1, "attack": 0.05, "release": 0.35, "min": 0, "max": 1 } } },
    "fx": [{ "ref": "own/td-feedback", "values": { "fade": 0.9 } }],
    "blend": "normal", "opacity": 1, "speed": 1, "res": 1,
    "bind": { "speed": { "source": "kick", "amount": 1, "attack": 0.02, "release": 0.3, "min": 0.6, "max": 2 } } }],
  "post": { "ref": "native/finish", "values": { "exposure": 1.4, "bloom": 0.3, "radius": 1.5 },
            "bind": { "hit": { "source": "kick", "amount": 1, "attack": 0, "release": 0.2, "min": 0, "max": 0.5 } } } }
```

`arch.glsl` declares the sliders the scene sets and binds (`uniform float rings; // = 6.0`, `uniform float swell; // = 0.0`); the bass swells the arch (a shape), the kicks run its clock and lift the finish's light (`post.hit`, the one ⚡).

| Field | Holds |
|---|---|
| `v`, `id`, `name`, `star` | required: `v` 1, `id` and `name` non-empty strings, `star` a boolean. A put keeps the draft's own `id`, `star` and `created`; `name` names the draft |
| `layers` | 1 to 8 (`limits.layers`), bottom first |
| `layers[i].gen` | the generator: `{ "ref": "toy/<any name>", "code": "<GLSL>" }` (your shader; its code is its def) or a ref of kind `generator` from `contract` (`native/…`, `milk/…`, `syn/…`, `own/…`) |
| `layers[i].fx` | the effects, in order (`[]`: none): refs of kind `filter` (but `native/finish`, which plays only as `post`), or a toy that reads `// @channelN input`. The refs of kind `transition` are the app's fades between scenes (it picks one at each switch, or a set list's cue does): never in a scene. A ref in the wrong slot is an error at its `ref` ("native/finish (filter) goes in post, not fx"); `contract { "ref" }` answers each ref's `slot` |
| a node's `values` | its inputs' values by name, over their defaults: a number, a boolean, `[r, g, b, a]` (a colour), `[x, y]` (a point). A toy's inputs are its sliders (§ 2), plus `yaw` and `pitch` with a points or lines pass (§ 8) |
| a node's `credit` | optional, a toy's: its credit line. G writes it from a `// … Credit: …` comment of a pushed code; a put keeps what you send |
| a node's `bind` | bindings by input name (`tint.0`: one component): `source` (one of `contract.sources`), `amount` (× the source), `attack` and `release` (s), `min` and `max` (in the input's units: the value sweeps `min` → `max` as the source goes 0 → 1); optional `shape` (`sine`, `tri`, `saw`, `square`, `random`) and `rate`. An input with `"bindable": false` takes none |
| `blend`, `opacity`, `speed`, `res` | required: one of `contract.blends` (`normal`, `add`, `screen`, `multiply`, `max`, `difference`, `dodge`, `mask`); opacity 0..1; the layer clock's speed 0..4 (1: real time); the render scale 0.25..1, the cost lever of a heavy shader (0.5: a quarter of the pixels, upscaled). Out-of-range numbers are clamped |
| `layers[i].bind` | bindings of `opacity`, `speed` and, with `xf`, of `x`, `y`, `scale`, `rot`. `speed` on `kick` from 0.6 to 2 is MUSIC_TIME (§ 2) |
| `name`, `xf`, `mask`, `clip` | optional: `name` (1–32 of `a–z 0–9 _ -`: what `// @channelN layer:<name>` reads); `xf` `{ "x": 0.5, "y": 0.5, "scale": 1, "rot": 0 }` (the layer's centre 0..1, scale 0.1..4, rot −180..180°); `mask` `person` or `background` (the camera's cut-out); `clip` `inside` or `outside` |
| `post` | optional, the finish: `ref` `native/finish` only. The layers then composite in half float (light above 1 kept) and the finish tone-maps them: `exposure`, `bloom`, `radius`, `aber`, `vignette`, `grain`, `contrast`, `saturation`, `tint` and the ⚡ `hit` (`contract { "ref": "native/finish" }`) |

Unknown keys are dropped (`ai` is the app's). In the CLIs, `"code": "@file:arch.glsl"` is replaced by that file's text (the path relative to the scene file): write GLSL files, not escaped strings. Start from `scene.get`'s `scene` to keep what the user has.

### 10.2 The calls

| `what` | Body (besides `what`) | Answer (besides `ok`) |
|---|---|---|
| `contract` | `refs`?: false · `ref`?: "<id>" | `v`, `limits`, `sources` (each `{ name, group, about }`: what it follows, its range, where it rests), `blends`, `refs` (each `{ id, name, kind, inputs }`: an input's `type`, range, `default`, `"flash": true` on a ⚡ one), `lib` (the `#include` names), `caps`. Whole it is ≈ 295 KB (≈ 650 KB as the CLIs print it); `refs: false` gives each ref as `{ id, name, kind }` (≈ 32 KB, the CLIs' plain `contract`); `ref` answers only `refs` (that one ref, in full) and its `slot`: `gen`, `fx`, `post` or `none` (a transition) |
| `scene.get` | – | `scene` (the draft on stage), `rev`, `saved` (no edit since its last save), `errors` (`[{ msg }]`) |
| `scene.check` | `scene` | `errors`, `warnings`, each `{ at, pass?, line?, msg }` (`at`: the field path, such as `layers[0].gen.code`; a shader's: its `pass` and its `line`). Every shader compiles; the stage and `rev` stay |
| `scene.put` | `scene`, `base`, `still`?: false | after 1.5 s of play: `rev`, `stats`, `warnings`, `png`. On an error nothing changes: `errors`, `warnings`, `rev`, `status` |
| `scene.open` | `sceneId`, `base` | as `scene.get`, once the editor has cut to that scene (an id of `scene.list`). Refused over the user's unsaved hand edits |
| `scene.save` | `base`, `name`?, `as`?: "new" | `sceneId`, `name` ("<name> (AI)"), `created`, `rotation`: false, `reason`, `rev` |
| `scene.list` | `mine`?: true | `scenes`: `[{ id, name, star, created?, ai?, versions? }]`; ≈ 240 built-ins among them unless `mine` |
| `version.save` | `base`, `note`? | `n`, `rev` (unchanged) |
| `version.list` | – | `versions`: `[{ n, name, note? }]` |
| `version.restore` | `n`, `base`, `still`?: false | as `scene.put` |
| `stats` | – | `fps`, `gpuMs`, `jsMs`, `scale`, `late`, `limited`, `points`, `losses` (§ 10.5) |
| `still` | `layer`?: i, `pass`?: "A"–"D" | `png`, `layer`? (§ 10.5) |

- **`rev` and `base`.** `rev` counts every edit on the page: the user's typing and clicks, an undo or a redo, every AI write, another scene on stage. Each write (`scene.put`, `scene.open`, `scene.save`, `version.save`, `version.restore`) needs `base`: the `rev` you last read (`scene.get`, or your last write's answer). When the draft changed since, the write is refused with "the draft changed since rev N (now M: …)" and the current `rev`; nothing changes. Then read `scene.get`, keep the user's change, and send yours again with the new `rev`. A missing `base` is refused the same way.
- **Always send `--base` from your own `scene get`** (or your last write's `rev`). A CLI write without `--base` reads `rev` just before it and says so (`base: rev N, read just now`): such a write replaces a hand edit the user made after your last read.
- A put checks and compiles every shader first; then the scene becomes the draft in one undo step (the user's Ctrl+Z takes it back). The draft keeps its `id`, `star` and `created`; G shows its first shader layer. A put warns when the flash limiter held back over 10 % of frames.
- **Off the stage:** `scene.check` validates and compiles a scene and leaves the stage as it is: probe there. A put plays on the user's stage; `version.restore` or the user's Ctrl+Z brings the scene before it back.
- A write while the user types in G is refused ("the user is typing in this shader (G) right now"): wait a second, read `scene.get`, retry.
- The CLIs print an answer's `errors` and `warnings` as lines (`<at>: msg`, `warning: …`) and leave them out of the JSON they print: no such line, none.

### 10.3 What an AI save may write

- `scene.save` writes the draft into the user's library as an AI scene: `"ai": true`, `"star": false`, the name `<name> (AI)` (the suffix once; no `name`: the draft's), and the **Rework** mark. The answer says `"rotation": false` and the `reason`: the autopilot leaves a Rework scene out until the user removes the mark (L, view Rework); a hand pick plays it now.
- Where it writes: a draft that is an AI scene saves over it (the answer's `rev` moves on; `scene.get` then answers `saved: true` and the scene with `"ai": true`). Any other draft (a scene the user saved, a built-in, a New one) saves into an AI copy made for it, the same copy on every later save; `"as": "new"` makes a new scene each time. The editor then moves to the copy; the user's scene stays as they saved it.
- No call deletes, renames, stars or marks another scene, and none writes over a scene the user saved by hand.

### 10.4 Versions

- `version.save` stores the draft as checkpoint `n` (with its `note`) in the ring of its save target: the AI scene that `scene.save` would write. A ring keeps 20; the 21st drops the oldest. Each `scene.save` first stores the AI scene it replaces (note: "the stored AI scene that a scene.save replaced").
- `version.list` lists the ring; `version.restore` plays version `n` as a `scene.put` (one undo step; nothing is saved).
- Deleting a scene deletes its ring. Versions are not exported.

### 10.5 Limits, stats and stills

- `contract.limits`: `codeChars` 65 536 (one node's code), `layers` 8, `bufferBytes` 268 435 456 (one shader's buffers, § 7), `points` 1 048 576 (one points or lines pass), `callBytes` 2 097 152 (a call's JSON), `drawSize` (1920 × 1080, the reference draw size, the same on every machine: a buffer without its own size counts at it), `postFlashBinds` 1 (§ 4), `profile` (`light` or `full`: the hardware profile of the machine that previews; it sets the render scale range and changes no limit, so a scene valid on one machine is valid on the other). An answer holds at most 2 MiB. `caps` is this GPU's: `half` (half-float targets), `f32` (32-bit float buffers), `floatBlend` (blending into them), `pointSize` (the point sprite's px range), `maxTextureSize`, `blend` (whether `normal`, `add`, `max` and `multiply` blend right into a half-float target, a post scene's composite; `mask` uses multiply's blend). `screen` in a post scene, `difference` and `dodge` are drawn by a shader on every GPU. The app swaps no blend that reads false: pick another one for a post scene.
- `stats`, the stage's last half second: `fps`; `gpuMs` (GPU ms a frame; `null` without a GPU timer, never 0; it spreads between calls, so compare it before and after your change only: the finish, `post`, alone costs several ms on a large stage); `jsMs` (the median JS ms a frame); `scale` (the render scale, 1 = full; the app lowers it when frames run late); `late` (the frames the app dropped since its last mode change: a running total, so compare two readings); `limited` (0..1, the share of frames the flash limiters held back: over 0.1, move the sound from light to shape); `points` (points drawn); `losses` (this browser's GPU losses, § 10.6). A scene is light enough when `fps` holds, `scale` stays 1 and `late` does not grow between two reads.
- `still`: a PNG ≤ 640 px wide, drawn off the stage (the user sees nothing). A still is one instant: judge a pulse from 2–3 stills ≈ 0.5 s apart. `{}`: the stage; `{ "layer": i }`: `layers[i]` alone, before its blend; `{ "pass": "A" }`: buffer A of the shader G edits (with `layer`: of that layer's shader), clamped to 0..1, alpha 1. CLI: `still [file.png] [--layer i] [--pass A]`.
- An answer above 2 MiB goes without its `png` and with the warning "the still was too large to send": the call did its work; take a `still` next. Still too large, it is the error "the answer is too large".

### 10.6 After a GPU loss

- When the browser's GPU fails, the app reloads and shows a notice. Until the user presses **OK, resume remote AI** on it, every write answers "paused after a GPU loss: …"; the reads (`contract`, `scene.get`, `scene.check`, `scene.list`, `version.list`, `state`, `stats`, `still`) still answer. Tell the user what ran when it happened; do not retry in a loop.
- After the resume, a shader that was on stage at the loss is refused ("a parked draft"): make it lighter (fewer steps, smaller buffers, fewer points) before you put it again.

### 10.7 The build loop

```sh
vjw scene get                           # the draft and rev 12 (start from its scene to keep the user's work)
vjw contract > contract.json            # once: limits, sources (what each follows), blends, refs (id, name, kind), lib, caps
vjw contract native/finish              # one ref: its inputs in full and its slot (post)
vjw scene check scene.json              # "layers[0].gen.code: B:12 msg" lines, exit 1; fix and check again
vjw scene put scene.json --base 12      # plays: rev 13, stats, warnings; "still": scene.png (open it)
vjw still layer0.png --layer 0          # one layer alone
vjw version save "arch ok" --base 13    # n 1: a checkpoint
vjw scene put scene.json --base 13      # the next change: rev 14 (version restore 1 --base 14 brings n 1 back)
vjw scene save "Neon arch" --base 14    # "Neon arch (AI)", in L under Rework
```

`vjw` stands for `node scripts/ai-shader.mjs` (from `web/`) or `node <skill>/scripts/vjw.mjs`. Over HTTP, each line is one `POST /__ai/call` with the same fields.
