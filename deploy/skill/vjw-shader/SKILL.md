---
name: vjw-shader
description: Use when the user asks to write, push, fix or export a shader for VeeJay Wizard (VJW), to build, save or version a whole VJW scene (layers, effects, music bindings, the finish), to live-code its G shader editor over Remote AI, or to make music-reactive Shadertoy-style GLSL visuals on the VeeJay Wizard site.
---

# VeeJay Wizard shaders and scenes

You write Shadertoy-style GLSL into the **G** shader editor open in the user's browser on the VeeJay Wizard site (a
music visualizer), or you build a whole scene: layers of shaders and the app's own generators and effects, bound to the
music, under a finish. The editor compiles and plays it under the music, and answers with the errors (by line, or by
field path) and a PNG still of the stage. The user watches and tells you what to change.

## Setup

1. The user opens the site (its address is `VJW_URL`) → **Start** → **G** → pastes the token
   into **Remote AI** → **Connect** (the dot turns green). That tab stays in view.
2. **Rooms:** each browser gets its own room on its first Connect and keeps it; the user only reads the code off the
   G row (beside Connect) and gives it to you. The room routes your calls to that user's editor, so several people
   live-code at once with one token. One editor a room: a newer tab in the same room takes over.
3. The shell needs `VJW_URL` (the site address, such as `https://<host>/vjw001`) and `VJW_AI_TOKEN` (the token), both
   from the site owner. If one is missing, ask the user to set it (this skill's README.md). Never write the token into a
   file, a shader or a reply.

## Commands

The script is `scripts/vjw.mjs` in this skill's base directory (usually `~/.claude/skills/vjw-shader/`). Node ≥ 18.

`vjw` below stands for `node ~/.claude/skills/vjw-shader/scripts/vjw.mjs`.

| Command | Result |
|---|---|
| `vjw state` | JSON: the code in the editor, its errors, `author` (AI or user), `stats`, `rev` |
| `vjw push my.glsl [name] [--layer i] [--no-still]` | `Playing` + `still: my.png` (open it), or `line N: msg` lines (`B:N msg`: buffer B's line N) and exit 1; `warning: line N: msg` lines either way. `name` titles an unsaved draft; `--layer i`: onto `layers[i]`'s shader; `--no-still`: no PNG |
| `vjw export "Neon tunnel"` | `Neon tunnel.glsl` downloads in the user's browser |
| `vjw guide` | the full guide (also the page `$VJW_URL/ai/shader-guide.md`); § 10 = scenes |
| `vjw contract [ref] [--full]` | what a scene may hold: `limits`, `sources` (each with its `about`: what it follows, its range, where it rests), `blends`, `refs` (`id`, `name`, `kind`), `lib`, `caps` (≈ 45 KB). With a ref id: that ref's inputs in full and its `slot` (`gen`, `fx`, `post`, `none`). `--full`: every ref's inputs (≈ 650 KB: redirect it into a file) |
| `vjw scene get` | the draft: `scene` (the document), `rev`, `saved`, `errors` |
| `vjw scene check scene.json` | a dry run: `<field path>: msg` lines (a shader's: `layers[0].gen.code: B:12 msg`), exit 1 on errors; `warning: …` lines; the stage does not change |
| `vjw scene put scene.json --base R [--no-still]` | the scene plays as the draft (one undo step): JSON `rev`, `stats`, `"still": "scene.png"` (open it); `warning:` lines. On an error nothing changes |
| `vjw scene save [name] --base R [--new]` | the draft into the user's library as `<name> (AI)` under Rework: `sceneId`, `name`, `rotation: false`, `rev` (the next R) |
| `vjw scene list [--mine]` | the scenes: `id`, `name`, `star`, `ai`, `versions` (`--mine`: no built-ins) |
| `vjw scene open <id> --base R` | the editor cuts to that saved scene: as `scene get` |
| `vjw version save [note] --base R` / `version list` / `version restore <n> --base R` | a checkpoint of the draft (`n`, `rev` unchanged) / the checkpoints / checkpoint n plays as the draft (as `scene put`) |
| `vjw stats` | `fps`, `gpuMs`, `jsMs`, `scale`, `late`, `limited`, `points`, `losses` |
| `vjw still [file.png] [--layer i] [--pass A]` | the stage, `layers[i]` alone, or one buffer, as a PNG (default `still.png`) |

Every command but `guide` takes `--room <code>`: the user's room code (else `VJW_ROOM`, else the room `main`). In a
scene file, `"code": "@file:arch.glsl"` is replaced by that file's text (relative to the scene file). The scene
commands print an answer's `errors` and `warnings` as lines, the rest as JSON: no such line, none.

## Work loop

1. **The room first.** If `VJW_ROOM` is not set (`printenv VJW_ROOM` prints nothing) and the user has not given you a
   room code yet, ask them, in one line: «Открой сайт → Start → G → Remote AI: какой там код комнаты (рядом с
   Connect)?». Then pass that code in every call: `--room <code>` (or `export VJW_ROOM=<code>` in your shell).
2. Run `state`. Keep the user's edits unless they ask otherwise.
3. Write the whole shader to a `.glsl` file and `push` it.
4. Errors: fix them by line (the lines of your file) and push again. The last good shader keeps playing.
5. `Playing`: open the still. Check that it is not black, not flat white, not one colour. Tell the user in one or two
   lines what you made or changed.
6. Iterate on the user's words. When they like it, `export "<Name>"` and tell them: "It is in your downloads; press
   **Save as…** in the editor to keep it as a scene."

## Build loop for a whole scene

The scene document, every field and call: the guide's § 10 (`vjw guide`). One rule above all: **every write sends
`--base R`, where R is the `rev` of your own last `scene get` or of your last write's answer.** Without `--base` the CLI
reads `rev` just before the write, and that write replaces a hand edit the user made after your last read.

1. The room first (as above). `vjw scene get`: note `rev` R; start from its `scene` to keep the user's work.
2. `vjw contract > contract.json` once; read `limits`, `sources`, `blends`, `lib` and the refs from the file
   (`node -e 'for (const r of require("./contract.json").refs) console.log(r.kind, r.id, "·", r.name)'`).
   `vjw contract <ref>` shows one ref's inputs (ranges, defaults, `"flash": true` = ⚡) and its slot. Bind a source
   whose `about` moves on the track: `bass` or `kick`; `sub` reads 0 on a steady bass; `beat` needs a `shape`.
3. Write each shader to a `.glsl` file and `scene.json` with `"code": "@file:<name>.glsl"` in its toy nodes.
4. `vjw scene check scene.json` until it prints no error. It is the off-stage path: it compiles and validates, the
   stage does not change. A put plays on the user's stage (`version restore` or their Ctrl+Z brings it back).
5. `vjw scene put scene.json --base R`: it plays. Open `scene.png` (a pulse: 2–3 `vjw still` ≈ 0.5 s apart); read
   `stats` (`limited` under 0.1; `fps` holds, `scale` 1, `late` not growing between two reads; `gpuMs` spreads, so
   compare it before / after a change only: the finish alone costs several ms on a large stage) and every `warning:`.
   Note the answer's `rev` as the new R. `vjw still --layer i` shows one layer alone; a heavy one takes `"res": 0.5`.
6. Iterate on the user's words: change the files, put again with `--base R`. At a good point, `vjw version save
   "<note>" --base R`; `vjw version restore <n> --base R` brings it back.
7. When the user likes it: `vjw scene save "<Name>" --base R`. Tell them: "<Name> (AI) is in L under Rework: the
   autopilot skips it until you remove the mark".
8. A refusal "changed since rev": run `vjw scene get`, keep what the user changed, apply yours again, put with the new R.

A minimal `scene.json` (one shader layer whose `swell` slider follows the bass, its clock on the kicks, under a finish):

```json
{ "v": 1, "id": "any", "name": "Neon arch", "star": false,
  "layers": [{ "gen": { "ref": "toy/arch", "code": "@file:arch.glsl",
                        "bind": { "swell": { "source": "bass", "amount": 1, "attack": 0.05, "release": 0.35, "min": 0, "max": 1 } } },
               "fx": [], "blend": "normal", "opacity": 1, "speed": 1, "res": 1,
               "bind": { "speed": { "source": "kick", "amount": 1, "attack": 0.02, "release": 0.3, "min": 0.6, "max": 2 } } }],
  "post": { "ref": "native/finish", "values": { "exposure": 1.4, "bloom": 0.3, "radius": 1.5 } } }
```

`arch.glsl` declares `uniform float swell; // = 0.0`. More layers go on top (`layers[1]` …) with a `blend`; an effect
is a `filter` ref in `fx` (`native/finish` plays only as `post`; a `transition` ref is the app's fade between scenes,
never in one); the finish's ⚡ `hit` bound to `kick` is the one light on a hit (the guide's § 10.1).

## The contract

A pass in GLSL ES 3.00 (WebGL2). Write only `mainImage`; the app adds `#version`, the uniforms and `main()`. Several
passes and `#include`: **Multipass and the library** below.

- `void mainImage(out vec4 fragColor, in vec2 fragCoord)`: `fragCoord` in pixels, (0,0) bottom left; alpha is forced to 1.
- `vec3 iResolution` (px) · `float iTime` (s) · `iTimeDelta` · `int iFrame` · `iFrameRate` · `vec4 iDate` ·
  `iSampleRate`. `iMouse` is always 0. Buffers A–D are sections of the one code (below); no cubemaps, no keyboard texture.
- **`iTime` runs on the music:** 0.6× between kicks, a leap to 2× on each kick (back in 0.3 s). Animate with `iTime`
  and the picture surges on the beat by itself.
- **`iChannel0` is the sound**, 512 × 2, `.r` only, linear filtering:
  - row 0 (`y = 0.25`): the spectrum, 512 bins from 0 Hz to Nyquist, 0..1 for −100…−30 dB, unsmoothed (it jitters).
    `x` for bass ≈ 0.002–0.008, mids 0.02–0.08, highs 0.15–0.5. One bin: `texelFetch(iChannel0, ivec2(bin, 0), 0).r`.
  - row 1 (`y = 0.75`): the waveform, 512 samples, 0.5 = silence.
- `iChannel1`–`iChannel3`: one 256 × 256 RGBA noise texture, repeating, mipmapped.
- **Sliders:** `uniform float speed; // = 0.5` adds a slider from min(0, 2 × the default) to 2 × |the default|
  (`// = 0.0`: 0..1). Also `int`, `bool` (`// = true`), `vec2` (a point), `vec3` / `vec4` (a colour,
  `// = vec3(1.0, 0.5, 0.2)`). A binding drives a slider from a music source (`contract`'s `sources`, each with its
  `about`); its `min` / `max` are not clamped to the slider's range. In a scene document a node's `bind` holds them;
  after a `push`, ask the user to bind it, naming the source.
- A flash limiter caps the frame-mean brightness change at 0.06 per frame: a strobe turns into a dull grey pulse.

## Multipass and the library

Section lines cut the code into passes, drawn in the order written every frame (the full rules: the guide's § 7):

- `// @common`: text put before every pass (functions, sliders). `// @buffer A` … `// @buffer D`: a pass that draws into
  that buffer (half-float RGBA at the stage's size, or `// @buffer A 640x360`, which ignores the stage's aspect;
  `iResolution` is the size it draws).
  `// @image`: the picture, one (`// @image alpha`: it keeps the alpha you write). `// @points N` / `// @lines N`: N
  points or N/2 lines in 3D (`mainPoint`, `mainLine`: the guide's § 8). `// @channel1 A` inside a pass: its `iChannel1`
  reads buffer A. Sources: `audio`, `noise`, `A`–`D`, `below` (the layers under this one), `input` (the effect before:
  a shader in a layer's effects), `layer:<name>`, the camera's `camera` and `mask` (the guide's § 9); default 0
  `audio`, 1–3 `noise`.
- A buffer read gives its own last frame, an earlier pass's new frame or a later pass's last frame. Size:
  `textureSize(iChannelN, 0)`. Buffers start black; `iFrame == 0` is the first frame. A buffer keeps all four channels.
- Sliders go in `// @common` or inside a section: one above the first section makes a second image pass (an error).
- One shader's buffers hold at most 256 MB (16 bytes a pixel each; 33 MB for one at 1920 × 1080).
- Errors name the pass: `B:12 msg`. A line one letter from a directive (`// @bufer A`) or with bad arguments stays a
  comment and comes back as a `warning:` line; warnings never block.
- `#include <name>` on its own line pastes the library once per pass (do not define its names yourself): `noise`
  (`snoise`, webgl-noise, MIT), `sdf` (hg_sdf's `fBox`, `fTorus`, `pR`, `pModPolar`, …, MIT; `HG_PI`, no `PI`), `line`
  (`lineD`, `lineAA`), `tone` (`PBRNeutralToneMapping`, Khronos, Apache-2.0), `rot` (`rot2`, `rotAxis`, `quat`, `qmul`,
  `qrot`), `raymarch` (you write `float map(vec3 p)`; `raymarch(ro, rd)` → the distance or −1.0, `raymarchNormal(p)`),
  `points` (`latticeUV`, `sheetPoint`, `torusPoint`, `spherePoint`, `shellPoint`, `morphPoints`, `idHash`), `camera`
  (`camUV`, `camPerson`, `camSobel`, `camOutline`).
- The editor's New group (Classic fragment, Multipass, GPU particle scene) and its examples (feedback trails, reaction
  diffusion, points morph, reflection, matte, camera displace, camera points, …) show each of these.
- Tips: `iTime`'s 2× leap moves a near shape tens of px a frame, so a `max` feedback leaves ghost copies (blend with
  `mix`); points are flat discs: a glow needs a big faint sprite under a small bright one, or the finish's bloom.

## Forbidden

- **Light driven by the sound.** Never map the spectrum or the waveform to brightness, exposure, the background colour
  or a full-frame colour. Let the sound move shapes: size, position, rotation, distortion, density. A level source may
  tint a shape's hue (a part of the picture, gliding: attack and release ≥ 0.3 s).
- **Strobes, full-frame flashes, fast black/white alternation**, whatever drives them (time, kicks, `iFrame`).
- **Light on a hit except through a ⚡ input.** A ⚡ input (`"flash": true` in `contract`) is the one path for light on
  a kick, and the app caps it at 3 flashes a second. In a scene with a finish (`post`), that is `post.hit` bound to
  `kick` or `snare`, and the scene binds one ⚡ input at most. A shader's sliders are never ⚡.
- **Over budget.** The stage keeps its frame rate (`stats`): at most ~100 raymarch steps, 8 fractal iterations a
  step, 4 nested loops. Prefer analytic shapes and `smoothstep` to loops; a heavy layer takes `"res": 0.5`.
- **Anything but GLSL:** no textures from files, no network; `#include` takes only the library's names. No secrets or
  personal data in comments.

## Example

```glsl
// Orbit rings: rings orbit the centre; the bass widens them, the light stays. Credit: own work.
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

Open every shader with a comment line that names what it is and its credit (`Credit: own work`, or the author and
licence of what you adapted).

## Errors

| Message | Do |
|---|---|
| `set VJW_URL` | ask the user to set the site address from the site owner (README.md), then run the command again |
| `set VJW_AI_TOKEN` | ask the user to set the token (README.md), then run the command again |
| `the server refused the token (401)` | the token is wrong: ask the user for the right one |
| `no G editor open in room …` | a wrong room code, or G is closed: ask the user for the code beside Connect (site → Start → G → Remote AI → Connect), then run again with `--room <code>` |
| `a bad room code` | a room code is 1 to 16 letters a–z or digits: ask the user for the code beside Connect |
| `did not answer in 20 s` (push, state, export), `in 30 s` (a scene command) | the editor's tab is hidden or asleep: ask the user to bring it into view. After a write the CLI adds a `hint:` with the editor's `rev` now: run `scene get` before you send it again |
| `cannot reach …`, `not the relay` | `VJW_URL` is wrong or the site is down: ask the user |
| `the draft changed since rev N (now M: …)`, `base is missing` | someone edited since your last read: `scene get`, keep their change, send yours again with `--base M` |
| `the user is typing in this shader (G) right now` | wait a second, `scene get`, then retry |
| `holds unsaved hand edits` (scene open) | ask the user to save their edits (Save in G or L), then retry |
| `paused after a GPU loss` | the GPU crashed: ask the user to press "OK, resume remote AI" on the app's notice. Reads still answer |
| `a parked draft` | that shader was on stage at the GPU loss: make it lighter (fewer steps, smaller buffers, fewer points), then retry |
| `the still was too large to send` (a warning) | the call worked; the PNG did not fit: run `still` |
| `the relay is older than this CLI` | ask the site owner to redeploy the relay |
| `what: push, state or export, not …` | the user's tab runs an older build: ask them to reload the page |
