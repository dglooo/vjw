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

## 1. Connect

- The channel lives in the **dev server** (`npm run dev` in `web/`, default `http://localhost:5173`). The published site reaches it through a relay: see **Remote** below.
- The user opens the app, presses **Start**, then **G** (or the bar's `Shader · G`). Without an open editor every call answers `{ "ok": false, "error": "no G editor open" }`.
- Every call is local HTTP with JSON. POST bodies need `content-type: application/json`. A page of another site is refused.

| Call | Body | Answer |
|---|---|---|
| `POST /__ai/shader` | `{ "code": "<GLSL>", "name"?: "…" }` | `{ "ok": true, "status": "Playing", "errors": [], "warnings": [], "still": "/abs/path.png" }` or `{ "ok": false, "errors": [{ "line": 7, "msg": "'x' : undeclared identifier" }], "warnings": [], "status": "…" }` |
| `POST /__ai/export` | `{ "name": "Neon tunnel", "overwrite"?: true }` | `{ "ok": true, "file": "/abs/web/user-shaders/Neon tunnel.glsl" }`; an existing file without `overwrite` answers 409 |
| `GET /__ai/state` | – | `{ "ok": true, "code": "…", "errors": […], "author": "AI" \| "user", "scene": "New shader", "source"?: "<saved scene>" }` |
| `GET /__ai/list` | – | `{ "ok": true, "files": ["Neon tunnel.glsl", …] }`, newest first |
| `GET /__ai/file?name=Neon%20tunnel.glsl` | – | the file's text (header included) |
| `GET /__ai/guide` | – | this file |

- `push` puts the code into the editor field (the user sees it) and compiles it, as if typed. A good shader plays at once; the still is a PNG of the stage (≤ 640 px wide) taken about 1.5 s later. Open it to see what you made.
- A bad shader answers its errors by line (lines of YOUR code). The last good shader keeps playing. In a code with sections (§ 7) an error also names its pass: `{ "pass": "B", "line": 12, "msg": "…" }`.
- `warnings` (`[{ "line": 3, "msg": "…" }]`, always present): lines that look like a directive but are not one (§ 7). They stay comments and never block the swap; fix them anyway.
- The answer waits for the editor at most 10 s. `code`: text, 1 to 65 536 characters.
- The CLI (from `web/`; `VJW_URL` changes the server):

```sh
node scripts/ai-shader.mjs push my.glsl [name] # prints "Playing" + "still: <path>", or "line N: msg" / "B:N msg" lines (a pass's);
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
- Differences from dev (the dev server has no rooms: it ignores the room): the still comes back as base64 (`png`); the CLI saves it into `scratchpad/ai/stills/` and prints its path. `export` downloads `<name>.glsl` in the user's browser (Chrome may ask once to allow downloads); nothing is stored on the server and `--overwrite` does nothing. No `list`, no `file`. An answer waits at most 20 s.
- `"still": false` in the push body (or `?still=0`) answers without `png`: for a client that cannot take an image (a ChatGPT Action, `<SITE_URL>/ai/chatgpt.md`). Then ask the user what they see.

## 2. What exists: the shader contract

A Shadertoy-style pass in GLSL ES 3.00 (WebGL2). Write only `mainImage`; the app adds `#version`, the uniforms and `main()`. Several passes (buffers A–D), `#include` and the library: § 7. Points and lines in 3D: § 8. The camera and the person: § 9.

```glsl
void mainImage(out vec4 fragColor, in vec2 fragCoord)  // fragCoord in pixels, (0,0) bottom left; alpha is forced to 1
```

- `vec3 iResolution` (px, z = 1) · `float iTime` (s, the layer's clock) · `float iTimeDelta` · `int iFrame` · `float iFrameRate` · `vec4 iDate` · `float iSampleRate`.
- `vec4 iMouse` is always 0. `HW_PERFORMANCE` is defined as 1. Buffers A–D are sections of the one code (§ 7); no cubemaps, no keyboard texture.
- **`iChannel0` = the sound, 512 × 2, one channel (`.r`), linear filtering:**
  - row 0 (`y = 0.25`): the spectrum, 512 bins from 0 Hz to Nyquist; bin `i` is `i · sampleRate / 1024` Hz (≈ 47 Hz at 48 kHz). The value is `0..1` for −100…−30 dB, no smoothing (it jitters frame to frame).
  - row 1 (`y = 0.75`): the waveform, 512 samples, `0.5` = silence.
  - `texture(iChannel0, vec2(x, 0.25)).r` reads bin `x · 512`; exact: `texelFetch(iChannel0, ivec2(bin, 0), 0).r`. Bass ≈ `x` 0.002–0.008, mids 0.02–0.08, highs 0.15–0.5.
- `iChannel1`–`iChannel3`: one 256 × 256 RGBA noise texture, repeating, mipmapped.
- **Sliders:** `uniform float speed; // = 0.5` adds a slider (0 to 2 × the default) in the panel (E) and the editor (L). Also `int`, `bool` (`// = true`), `vec2` (a point), `vec3` / `vec4` (a colour, `// = vec3(1.0, 0.5, 0.2)`).
- **Bound sliders:** the dot beside a slider in E binds it to a music source; the slider then sweeps its range as the source moves 0 → 1 (release 0.15 s by default). You cannot bind through the channel: declare the slider (`uniform float mouth; // = 0.0`, range 0..1) and ask the user to bind it, naming the source. Besides the levels, drums and beat grid, the **melody** group has three sources (one 4096-point analyser, ≈ 0.15–0.25 s behind the sound):
  - `tonal`, 0..1: how tonal 300–3000 Hz is (1 − the spectral flatness, smoothed 0.33 s). High with pads, vocals and leads, low in drum-only parts. For glow width, softness, bloom size.
  - `pitch`, 0 to 11/12: the loudest pitch class / 12 (C = 0, C♯ = 1/12, …, B = 11/12), a step value: a new class wins only after it leads for 1 s, so it changes at most once a second (about 0–2 times in 10 s of music). It is often the key root, not each melody note. For a key colour on part of the picture (the shapes' tint, never the whole frame), ask for the binding's attack and release at ≥ 0.3 s: the colour then glides between classes instead of jumping (B → C glides back across the whole wheel). Never swap a saturated red in and out on it (a red flash).
  - `voice`, 0..1: a vocal-activity estimate, about 0.25 = on. **It also opens on synth leads** (on up to two thirds of lead-only passages), so read it as "a singing-like sound", not as words. For a mouth or a face glow; not a gate.
  - With the analysis off (A), a bound slider rests at its own stored value.
- **MUSIC_TIME:** a shader made in the editor runs its layer's clock on the music: `iTime` advances at 0.6× between kicks and leaps to 2× on each kick (back in 0.3 s). Animate with `iTime` and the picture surges on the beat by itself. The user may change it in the editor (L).
- **Examples** in the editor's menu: new, apollonian, feedback trails, glitter grove, golden tunnel, menger sponge, points morph, reaction diffusion, star nest, topologica, treasure, camera displace, camera points (`web/src/editor/shaders/`; each names its author and licence). Feedback trails and reaction diffusion are multipass (§ 7); points morph draws 131 072 points and a line fan (§ 8); camera displace and camera points read the camera (§ 9).
- **The flash limiter:** a shader's frame-mean brightness (Rec. 709 luma, 0..1) may change by at most 0.06 per frame at 60 fps (WCAG 2.3.1 safety; the project counts a step over 0.10 as a flash). Faster changes are blended from the last frame, so a strobe turns into a soft grey pulse and a beat flash into a slow swell.

## 3. What you may do

- Write a shader, push it, read the errors and the still, fix, push again. Iterate until the user is happy.
- Read `state` before you change anything: the user may have typed in the field. Keep their edits unless they ask otherwise.
- Export a shader the user liked (`export`). Tell the user its file name; ask them to press **Save as…** to keep it as a scene in their library.
- Describe what you changed in one or two lines after each push.

## 4. What is forbidden

- **No light driven straight by the sound.** Never map the spectrum or waveform to brightness, exposure, background colour or a full-frame colour change. Let the sound move shapes (size, position, rotation, distortion, density). The limiter cuts such light anyway, and it will look dull.
- **No strobes, no full-frame flashes, no fast black/white alternation**, whatever drives them (time, kicks, `iFrame`).
- **Frame budget:** under about 5 ms per frame at 1080p on a laptop GPU. At most about 100 raymarch steps, 8 fractal iterations per step, 4 nested loops. Prefer analytic shapes and `smoothstep` to loops.
- **GLSL only.** No JavaScript, no network, no textures from files. `#include` takes only the library's names (§ 7).
- **Files:** write only through `export` (into `web/user-shaders/`; remote: the user's downloads). Never touch other files of the project.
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

## 7. Multipass, channels and `#include`

A code without a section line is one pass, as in § 2. Section lines cut it into passes, drawn in the order written every frame:

| Line | Makes |
|---|---|
| `// @common` | text put before every pass: functions, constants, sliders |
| `// @buffer A` … `// @buffer D` | a pass that draws into buffer A–D: half-float RGBA where the GPU allows (values above 1 and below 0 kept), at the stage's size, or at a fixed size: `// @buffer A 640x360`. `iResolution` is the size the pass draws |
| `// @image` | the pass that draws the picture: one, and a code with buffers needs it (or a `// @points` / `// @lines` pass, § 8). `// @image alpha`: the picture keeps the alpha your code writes (straight, not premultiplied), so the layer shows the layers below where alpha < 1 (a cut-out, a matte); without it alpha is 1 |
| `// @buffer A 256x256 f32` | a buffer of exact 32-bit floats (state: positions, velocities): RGBA32F, nearest filtering, always at its declared size (a resize never resamples it). Read it with `texelFetch(iChannelN, ivec2(x, y), 0)`. The size is required (`// @buffer A f32` stays a comment). A GPU without 32-bit float targets refuses the shader: "this GPU has no 32-bit float targets" |
| `// @points N`, `// @lines N` | a pass of N points or N/2 lines in 3D (§ 8) |
| `// @channel0` … `// @channel3` + a source | inside a pass: what its `iChannelN` reads. Default: 0 `audio`, 1–3 `noise`. Sources: `audio`, `noise`, `A`–`D`, and the links `below` (everything drawn under this layer; on the bottom layer, black), `input` (the effect before, for a shader in a layer's effects only) and `layer:<name>` (the last frame of the layer of that name below this one; names are 1–32 of `a–z 0–9 _ -`); the camera's `camera` and `mask` (§ 9) |

- A pass that reads a buffer sees its own last frame, an earlier pass's new frame, or a later pass's last frame (Shadertoy's rule). Read it with `texture(iChannelN, fragCoord / iResolution.xy)` when the sizes match; its size is `textureSize(iChannelN, 0)` (`iChannelResolution` holds only the sound's and the noise's).
- A buffer starts black and `iFrame` is 0 on the shader's first frame: set a start state with `if (iFrame == 0)`. A buffer keeps the alpha your code writes: four channels of state, `.a` included. The image's alpha is 1 unless `// @image alpha`.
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
| `points` | for § 8: `latticeUV(id, count)` (or `latticeUV(id, count, cols)`): the id's cell, u and v 0..1; layouts of a cell, centred on the origin: `sheetPoint(uv, size)` (z = 0 plane), `torusPoint(uv, R, r)`, `spherePoint(uv, r)`, `shellPoint(uv, r, lobes, depth)` (a sphere with `lobes` lobes); `morphPoints(a, b, mix, t)`: an index-stable morph (each point starts when `mix` passes its own `t`, all land at 1); `idHash(id)`: a fixed value 0..1 per id | VeeJay Wizard |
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
- **Light.** The colour is added (blend ONE, ONE): `color.rgb × color.a` on every pixel of a point's round sprite (a 1 px smooth edge) or across a line's width. Nearer the eye a point grows and each pixel dims, so its light grows only by its size factor (at most 3×). Under 1 px a point stays 1 px and dims by its area, a line by its width; a point above the GPU's largest sprite is cut to it and keeps its light. Overlaps sum, and without the scene's HDR finish the sum clips at 1: for a dense cloud keep `color.a` low (0.1–0.4) and let the light come from where the surface folds (seen edge on, the points pile up). § 4 holds: the sound moves the points, never their light.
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
| `camUV(cam, uv)`, `camUV(cam, uv, mirror)` | the frame uv `c` under a stage uv (`fragCoord / iResolution.xy`, y up; in § 8 a point's place 0..1): the frame covers the target (the overflow cut equally from both sides, as the app's camera layer), upright, mirrored left to right as a webcam preview (`mirror` false: a clip as filmed). `cam` is the camera channel: its size sets the aspect |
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
