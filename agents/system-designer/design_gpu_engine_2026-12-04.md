# Design: GPU engine (Tier 3, S2)

Epic spec: `thoughts/spec_gpu_engine.md` (R1–R11). Artifact id `design_gpu_engine_2026-12-04`.

## TL;DR
- Three variants. **A (recommended, the simplest):** a user program is a set of **sections inside the toy's one code string** (`// @buffer A`, `// @points 200000`, `// @channel0 below`, `#include <noise>`). The scene stays `SceneDoc v:1` plus optional fields (`post`, `xf`, blend `mask`, 8 layers). **B:** a `v:2` project document with first-class passes and a pass graph. **C:** A's contract with three.js as the runtime for points, lines and meshes.
- **Look track, early in every variant.** A scene opts in with `post` (`native/finish`): RGBA16F compositing, one tone curve (Khronos PBR Neutral), a 13-tap / tent bloom mixed in without a threshold, a dither. A scene without `post` renders today's bytes.
- **Flash gate.** A post scene has one scene limiter after the tone map (today's `limit()`, unchanged). In a legacy scene a multipass or particle toy keeps the node limiter. Light on a hit: only `post.hit` ⚡ and the natives' ⚡ inputs.
- **End goal (scope widened 2026-12-04).** An external AI writes one scene document, validates it (`scene.check`), plays it (`scene.put`), saves it into the user's library (`scene.save`) and restores versions. One generic relay route carries every new call: one relay redeploy for the whole epic. Rooms stay as they are.
- **Stages.** 1 = multipass + channels (3 coder steps). 2 = the look (4 steps). Stages 1 and 2 can run in two lanes. 10 (last) = AI scene authoring; it needs stages 1–6, 8 and 9.

## Freshness
- 2026-12-04, system-designer. Source commit `c1a903b` (branch `dev`).
- Inputs: `thoughts/spec_gpu_engine.md` L1–67 (whole). `agents/research/research_gpu_engine.md` TL;DR, Freshness, §1, §2, §3, §4, §6 (§5 only for the two donors named in §2.7). The lead's scope message of 2026-12-04: the full R1–R11; AI-authored scenes saved into the library; the AI stage last.
- Code seams confirmed on disk (narrow reads): `web/src/doc.ts:1-128`, `gl/live.ts:84-205,207-272,304-348,420-466,504-578,825-842`, `gl/engine.ts:16-18,40,54-68,99-120,230-258`, `fx/catalog.ts:72-84`, `fx/glsl.ts:8-67`, `fx/types.ts:20-35`, `gl/post.ts` (whole), `gl/bloom.ts:1-88`, `gl/scene.ts:9-24`, `gl/view.ts`, `scenes/particles.ts:1-140`, `scenes/frame.ts:1-53`, `scenes/camera.ts:1-94`, `camera/camera.ts:79-90`, `vs3/host.ts:97-119`, `shaderfile.ts` (whole), `editor/Shader.tsx:1-214`, `deploy/ai-relay.mjs` (whole), `deploy/skill/vjw-shader/scripts/vjw.mjs:1-60`, `docs/ai-shader-guide.md:1-110`, `library.ts:341-355,363-369`, `quality.ts:1-36`.
- Measured numbers come from the research §6.1, `agents/STATE.md` HEAD (the vs3 engine gate entries) and `agents/system-designer/design_gpu3d.md:266,484,506,589`. This design measures nothing.
- Web (patterns and reference code only): the Khronos PBR Neutral GLSL (github.com/KhronosGroup/ToneMapping, `PBR_Neutral/pbrNeutral.glsl`) and LearnOpenGL "Phys. Based Bloom" (the source of research §3.3).
- Not read: `thoughts/spec_veejay_wizard.md` (not in the brief). Roadmap items in this file come from `CLAUDE.md` § Stack and STATE HEAD. Context7 is not in this agent's tool set: every platform-API claim outside the research and the code is listed in §11 as a gap.


## §1 Constraints

**Fixed by the spec (`spec_gpu_engine.md`).**
- Scope: R1–R11 (L14–45), all of it (lead 2026-12-04: "the widest possible toolkit"). The user's order of work: L47–49. The done criterion: L51–54.
- End goal (lead 2026-12-04): an external AI builds a complete scene from a text prompt through the relay (passes, particles, layers, masks, post, audio bindings) and saves it into the user's library as a normal scene. Several AIs stay apart by the relay rooms.
- Hard reuse rule (L8–9): no new FFT, BPM or beat detection, no second video capture.
- Kept (L56–58): the app-wide flash gate (at most 3 luma steps > .10 per second) on every new path; light on a hit only through a flash-gated ⚡ input (I-FL1); the frame budget; token-only relay auth and rooms; headless harnesses.
- Backend: WebGL2. WebGPU / WGSL compute is a seam only (R11).
- Licences: any is allowed; each one is recorded; permissive wins when options are equal (`CLAUDE.md` § Constraints).

**Fixed by the brief.**
- Backward compatibility: every mainImage toy, ISF, syn, MilkDrop and vs3 scene and every `SceneDoc v:1` works unchanged. A doc version bump needs a migration rule.
- Reuse first: the ISF / syn multipass loop, half-float targets, the toy compile path with last-good-on-error, bindings, the camera mask and outline, the TF particles, the vs3 chain, `quality.ts`.
- Budget line: billed p95 per scene ≤ 5.0 ms on the M4 at 1728×1118 (research TL;DR, `design_gpu3d.md:266`).

**Facts from the code that shape every variant.**
| # | Fact | Where |
|---|---|---|
| F1 | Shots, temps and scratch are RGBA8. The stage pass is `copy` or the transition, then gain / flash by blending. | `engine.ts:116,120,239-258`, `live.ts:273` |
| F2 | One program per shader def; a pass is picked by the uniform `PASSINDEX`. TARGET pairs swap after each draw, so a pass reads its own last frame and an earlier pass's new frame. | `live.ts:317,326-329,448-460` |
| F3 | The toy limiter sends every pass into `lim.raw` (its comment: "one pass, no TARGET"). | `live.ts:451` |
| F4 | A toy is `NodeDoc { ref: 'toy/<uuid>', code }`, code ≤ 65 536 chars, compiled before the swap (`toyNode`), so the last good one keeps playing. | `doc.ts:12,20`, `live.ts:124-128,835-841` |
| F5 | `parseScene` rejects `v` ≠ 1, clamps numbers and drops unknown keys. Optional fields were added to v:1 before (`mask`, `clip`, `genre`, `created`), and blends too (`difference`, `dodge`). | `doc.ts:9-17,110-118` |
| F6 | Additive blending into RGBA16F ships today: the bloom's up pass. | `bloom.ts:51,67-72` |
| F7 | The limiter measures Rec. 709 frame-mean luma of an RGBA8 mipmapped target and mixes toward the last output: step ≤ .06 per frame. Cost ≈ 1 ms (STATE HEAD, vs3 S3d and S7.1 entries). | `live.ts:140-205`, `post.ts:82-97` |
| F8 | The relay forwards 3 asks (`push`, `export`, `state`) to the room's open G editor. The editor's `answerAsk` is the trust boundary. Limits: body 4 × 65 536 bytes, wait 20 s. The relay stores nothing. | `ai-relay.mjs:18,50,105-111`, `shaderfile.ts:74-91` |
| F9 | A context loss reloads the page. GL objects live at module scope in many files (`const noise = createTexture(…)`, `fullscreenProgram(…)`). | `engine.ts:18`, `live.ts:94,150` |
| F10 | The clip shape is the scene's first `native/frame` layer: an SDF n-gon with 3–12 sides, so a triangle exists. A layer is clipped `inside` or `outside`. | `frame.ts:1-53`, `live.ts:525,552` |
| F11 | The orbit camera and the depth rule exist: `orbitVP`, size and light × `FOCAL / w`, capped at 3×. | `gl/view.ts`, `creatures.ts:98` |
| F12 | A native draws into the bound target and gets the frame input per draw. Particles, swarm and creatures end in a private bloom and `1 − exp(−1.2 x)`. | `gl/scene.ts:9`, `particles.ts:66,135-140` |

**Process limits.** At most two sub-agents at once. One plan step per coder. Merges into `master` one at a time (`CLAUDE.md` § Lead workflow 11).

**Terms used below (one per thing).**
- *post scene*: a scene whose doc has `post`. *legacy scene*: a scene without it.
- *section*: a part of a toy's code that starts at a directive line.
- *pass kinds*: buffer, image, points, lines.
- *node limiter*: today's toy limiter on one node. *scene limiter*: the same code on a post scene's final image.
- *finish*: the scene's final stage: bloom, tone map, grade, scene limiter.
- *toy-class*: a node whose light comes from user code (a toy of any pass kind).

## §2 Variant A — Grow the toy (the simplest thing that meets R1–R11)

### §2.1 Summary
Nothing new is built beside the toy path. A toy's code string may hold sections; each section is one pass with its own program. The scene document keeps its shape and its version: new behaviour hangs on optional fields. The render order stays linear: layers bottom first, passes in the order written. A scene opts into float compositing with `post`.

Rules:
- **A1 One string.** `NodeDoc.code` holds every section. The relay's `push`, the `.glsl` file, the G textarea, `CODE_MAX` and `toyNode`'s compile-then-swap (F4) stay as they are. A code without a directive is one image pass: the same def as today, pinned by a test.
- **A2 One program per pass** for toys (lifts F2): `PassDef.fs` / `PassDef.vs`. ISF and syn keep one program and `PASSINDEX`.
- **A3 Shadertoy order for free.** F2's pair swap already gives "own last frame, an earlier buffer's new frame".
- **A4 The node limiter wraps only the pass that writes the node output** (lifts F3).
- **A5 Geometry is a section with a user vertex stage. Simulation state is a buffer section** (a float texture read by id). No user transform feedback: `design_gpu3d.md:506` measured the texture-state arm level with TF at 1 M points (13.8–14.7 ms against 11.1–14.6); the raster dominates both.
- **A6 Links stay acyclic by order.** `input` = the node before in the layer. `below` = everything composited so far (no extra target, no copy). `layerN` = one lower layer alone (that layer keeps its last target).
- **A7 Float compositing is per scene** (`post`). The shots stay RGBA8, so transitions, the heat post, the recorder and every legacy scene are untouched.
- **A8 The finish is a node** (`native/finish`). Its values, bindings, presets, MIDI, undo and panel UI are the existing node plumbing.

### §2.2 Render graph
```mermaid
flowchart TD
  AUD["Audio engine (unchanged): Sources, audio textures"] --> BIND["bindings: boundStep, flashGate"]
  CAM["Camera (unchanged): cam.tex, cam.mask"] --> CH
  BIND --> U["node and layer uniforms"]
  U --> BUF
  CH["channels 0-3 per pass: audio, noise, A-D, input, below, layerN, camera, mask"] --> BUF
  subgraph NODE["generator node = one toy code string"]
    BUF["buffer passes A-D: RGBA16F or RGBA32F pairs"] --> IMG["image pass"]
    BUF --> GEO["points and lines passes: user vertex stage"]
    IMG --> OUT["node output"]
    GEO --> OUT
  end
  OUT --> Q1{"legacy scene and toy-class?"}
  Q1 -- yes --> NL["node limiter"]
  Q1 -- no --> FX
  NL --> FX["fx chain: ISF, natives, toy filters"]
  FX --> COMP["composite: blend, opacity, xf, person mask, frame clip"]
  COMP --> Q2{"post in the doc?"}
  Q2 -- no --> SHOT["shot RGBA8"]
  Q2 -- yes --> HDR["hdr RGBA16F"]
  HDR -. "below, layerN" .-> CH
  HDR --> BLOOM["bloom: 13-tap down, tent up, mix"]
  BLOOM --> TONE["PBR Neutral, grade, dither"]
  TONE --> SL["scene limiter"]
  SL --> SHOT
  SHOT --> FADE["transition, heat post (unchanged)"]
  FADE --> CANVAS["canvas"] --> REC["MediaRecorder"]
```
Notes: natives, ISF, syn, MilkDrop and vs3 nodes enter at "node output" exactly as today. In a legacy scene `below` reads the shot. A buffer-less toy skips the buffer box.

### §2.3 Pass kinds and their entry points (the user-facing GLSL contract)
| Section line | Pass | Entry point the user writes | Draws into |
|---|---|---|---|
| none, or `// @image` | image | `void mainImage(out vec4 fragColor, in vec2 fragCoord)` (today's) | the node output |
| `// @buffer A` … `D`, options `256x256`, `f32` | buffer | the same `mainImage`; alpha is kept | its own pair: persistent, RGBA16F; `f32` = RGBA32F, nearest (simulation state) |
| `// @points <count>` | points | `void mainPoint(in int id, in int count, out vec3 pos, out float size, out vec4 color)` | the node output, additive |
| `// @lines <count>` | lines | `void mainLine(in int id, in int count, out vec3 pos, out float width, out vec4 color)`; vertices 2k and 2k + 1 make segment k | the node output, additive |
| `// @common` | – | text prepended to every pass | – |
| `// @channel<0-3> <source>` | – | inside a section: that pass's `iChannelN` | – |
| `#include <name>` | – | a library file, once per pass | – |

- `pos` is in scene units (y −1…1 on the z = 0 plane: `gl/view.ts`). `size` and `width` are px at a 1000 px tall target on that plane (the `uSize` convention, `particles.ts:81`).
- The engine's wrapper owns the projection: `orbitVP` from two standard inputs `yaw` and `pitch` (bindable), size and light × `FOCAL / w` capped at 3× (F11), a round anti-aliased sprite, and for lines an instanced quad with a 1 px smooth edge. The sprite's light is divided by its size factor squared, so a size change adds no light (`particles.ts:122`).
- Every pass kind gets today's toy uniforms (`iTime` on the layer's clock, `iResolution` = its target, `iFrame`, `iChannel0` = audio by default) and the node's `// =` sliders. Bindings reach those sliders with every audio source (R7).
- A line that starts `// @` and does not parse is an error with its line number, never ignored.

### §2.4 Document contract (how each thing is stored)
| Thing | Stored as | Change to the doc |
|---|---|---|
| A multipass toy | `NodeDoc { ref: 'toy/<uuid>', code }`: the sections are in `code` | none |
| A user particle system | the same node: a `// @points N` section, plus `// @buffer … f32` sections for its state. Its knobs are `// =` uniforms, stored in `values` and `bind` | none |
| A layer transform | `LayerDoc.xf?: { x, y, scale, rot }`; bound through `LayerDoc.bind` keys `x`, `y`, `scale`, `rot` | optional field |
| A shape mask | today's `LayerDoc.clip` against the scene's first `native/frame` layer (F10). Any other shape: a layer with blend `mask`; its alpha multiplies everything below it, and any generator may draw it | one blend value |
| A person mask | today's `LayerDoc.mask` | none |
| A layer-as-texture link | a `// @channelN below` or `// @channelN layer2` line in the consumer's code. `checkScene` rejects `layerN` when N is not below the consumer | none |
| A global post stage | `SceneDoc.post?: NodeDoc`, ref `native/finish` only | optional field |
| Audio bindings | today's `bind` on nodes and layers; `post.bind` the same way | none |
| Layer count | 1..8 (was 4): the done-criterion scene needs 5–6 | one limit |

**Version rule.** `v` stays 1: every new field is optional, and an absent field renders today's bytes (F5's precedent). So no migration exists and none is needed. An older build that reads a newer file draws the scene without `post` and `xf` and refuses blend `mask` or more than 4 layers with `parseScene`'s message. This is accepted: every user runs the one published build. If a later change alters the meaning of an existing field, the rule is: `parseScene` accepts v:1 forever and upgrades it in memory with a pure `migrate()`; export writes the newest version.

**Channel defaults.** No `@channel` line: channel 0 = audio, 1–3 = noise (today's, `live.ts:95-97`). `input` is legal only on a toy in `fx`. `camera` and `mask` hold one camera user while the node lives (the `native/camera` rule, `scenes/camera.ts:46`).

**Error lines.** The wrapper emits a `#line` directive at each section start and after each include, so a compile log names the line of the code as written (gap G1: confirm on ANGLE; the fallback is today's prefix arithmetic, `live.ts:113-119`).

### §2.5 Key TypeScript contracts
```ts
// doc.ts — v stays 1
export type Blend = 'normal' | 'add' | 'screen' | 'multiply' | 'max' | 'difference' | 'dodge' | 'mask'
export interface Xf { x: number; y: number; scale: number; rot: number } // x, y: the centre, 0..1 of the stage (native/frame's); rot: degrees
export interface LayerDoc { /* today's fields */ xf?: Xf
  bind?: Partial<Record<'opacity' | 'speed' | 'x' | 'y' | 'scale' | 'rot', Binding>> }
export interface SceneDoc { v: 1; /* today's fields */ layers: LayerDoc[] /* 1..8 */; post?: NodeDoc }

// fx/toy.ts — new, pure: a code string → its passes
export type ChannelSrc = 'audio' | 'noise' | 'A' | 'B' | 'C' | 'D' | 'input' | 'below' | 'camera' | 'mask' | `layer${number}`
export interface ToyPass {
  kind: 'buffer' | 'image' | 'points' | 'lines'; name: string
  code: string; line: number // its text and its first line in the code as written
  channels: readonly [ChannelSrc, ChannelSrc, ChannelSrc, ChannelSrc]
  size?: readonly [number, number]; f32?: boolean; count?: number }
export interface Issue { at?: string; pass?: string; line?: number; msg: string } // at: a field path, as parseScene's
export function splitToy(code: string, lib: ReadonlyMap<string, string>): { passes: ToyPass[]; issues: Issue[] }

// fx/types.ts — PassDef grows; ISF and syn leave the new fields unset
export interface PassDef { /* today's */ vs?: string; fs?: string; channels?: readonly ChannelSrc[]
  draw?: { mode: 'points' | 'lines'; count: number }; f32?: boolean }

// frame.ts — true: the bound target is float and the scene's finish follows.
// A native that knows it skips its own bloom and tone map (F12); every other native ignores it.
export interface FrameInput { /* today's */ hdr?: boolean }

// check.ts — new, pure: the one validator, for Import, the relay and the AI
export function checkScene(x: unknown, known: { refs: ReadonlyMap<string, EffectDef>; sources: readonly string[] }):
  { doc?: SceneDoc; errors: Issue[]; warnings: Issue[] }
```
`native/finish` is a `NativeDef` (`gl/scene.ts:22`). Stage 2 inputs: `exposure`, `bloom` (the mix, start value .04), `radius`. Stage 6 adds `aber`, `vignette`, `grain`, `contrast`, `saturation`, `tint` and the ⚡ `hit` (`flash: ['hit']`). `exposure` and `bloom` are `bindable: false`, as vs3's `bloomMul` and `brightness` are (STATE HEAD, vs3e-S2.2).

### §2.6 Modules and file layout (under `web/src/` unless a path says otherwise)
| File | State | Responsibility |
|---|---|---|
| `fx/toy.ts` | new, pure | `splitToy`: sections, channels, includes, issues with lines; each pass's source (a header per kind, `#line`) |
| `fx/lib/*.glsl` | new | the include library (R6): `noise`, `sdf`, `line`, `points` (parametric layouts, morph), `tone`, `rot`, `raymarch`, `camera`. Loaded with `import.meta.glob` (the pattern of `catalog.ts:63`) |
| `fx/catalog.ts`, `fx/glsl.ts` | changed | `toyDef` calls `splitToy`; a wrapper per pass kind; `toyErrors` gains `pass` |
| `gl/live.ts` | changed | `node()`: one program per pass. `run()`: channels per pass, the limiter on the output pass, the geometry draws. `render()`: the hdr path, `xf`, blend `mask`, `below` / `layerN`, the post node in `bindAll` |
| `gl/geo.ts` | new | two draws: points (N vertices by `gl_VertexID`, no buffers) and lines (an instanced quad); GL state through `gl/glstate.ts` |
| `gl/finish.ts` | new | `native/finish`: the hdr target, bloom v2, PBR Neutral, grade, dither, a NaN guard; it calls live.ts's `limit()` |
| `gl/bloom.ts` | changed | a second kernel set: 13-tap down (Karis average on level 0), 3×3 tent up, a mix. Today's dual filter stays for the natives |
| `gl/caps.ts` | new, small | one probe at start: half-float, RGBA32F, float blend, point size range, max texture size |
| `doc.ts`, `check.ts` | changed, new pure | the optional fields; `checkScene` |
| `shaderfile.ts`, `editor/Shader.tsx` | changed | `answerAsk` grows (§5); tabs over sections, channel pickers, buffer preview, layer target, a stats line |
| `ui/` panel, `library.ts` | changed | `xf` sliders, blend `mask`, the Look block; single-scene export, the versions ring |
| `scenes/particles.ts`, `points.ts`, `creatures.ts` | changed | `f.hdr`: skip the private bloom and tone map |
| `deploy/ai-relay.mjs` | changed once | the generic route (§5.1) |
| `deploy/skill/vjw-shader/`, `web/scripts/ai-shader.mjs`, `docs/ai-shader-guide.md`, `web/public/ai/*.md` | changed | CLI commands and the contract text |

### §2.7 Reuse list
| Reused | From | For |
|---|---|---|
| TARGET pairs, the swap order, the persistent `fit` | `live.ts:326-329,448-460`, `engine.ts:99-113` | buffers A–D |
| Compile-then-swap, last good, error lines | `live.ts:113-128,835-841`, `fx/glsl.ts` | every pass kind |
| `// =` sliders → inputs → bindings, presets, MIDI | `fx/glsl.ts:39-61`, `live.ts:353-371` | uniforms and audio in every pass (R7) |
| The toy limiter | `live.ts:140-205`, `post.ts:82-97` | node limiter, scene limiter |
| `flashGate`, `heatStep` | `post.ts:50-62,108-114` | `post.hit` ⚡ |
| Orbit camera, the depth rule | `gl/view.ts`, `creatures.ts:98` | points and lines |
| The pcg id hash, light ÷ size², the round sprite | `particles.ts:87-94,122,131-133` | the points wrapper |
| Instanced quads | `spectrum.ts:134`, `serpent.ts:776` (research §1) | anti-aliased lines |
| The frame SDF clip, the person mask | `frame.ts:19-40`, `live.ts:221-235` | the triangle mask, cut-outs |
| Half-float targets; the bloom's chain and `fit` | `engine.ts:99-100`, `bloom.ts:47-88` | hdr, buffers, bloom v2 |
| The vs3 FINISH text: aberration, vignette, grain, NaN guard | `vs3/host.ts:101-119` (used with permission, 2026-11-19) | the finish's grade |
| Camera textures and users | `camera/camera.ts:79-90`, `scenes/camera.ts:46` | `camera` / `mask` channels |
| The governor, timer queries | `quality.ts`, `engine.ts:174-213` | stats, adaptive count |
| `parseScene`; library put / export / import | `doc.ts:110`, `library.ts:341-355` | `checkScene`, `scene.save`, export |
| The relay's ask, rooms and token; `answerAsk` | `ai-relay.mjs`, `shaderfile.ts:74` | every new call |
| webgl-noise (MIT), hg_sdf (MIT OR CC-BY-NC-4.0) | `donor/` (research §5) | the library; original headers kept |
| Khronos PBR Neutral (Apache-2.0) | research §4 | copied with its header |
| Jimenez bloom | research §4 | the technique, rewritten |

Not reused, on purpose: lygia (Prosperity licence; the MIT donors cover the same ground), the syn preamble (no provenance header, research §5), user transform feedback (A5), three.js for the new kinds (that is Variant C).

### §2.8 How each requirement is met (Variant A)
| R | How | Stage (§8) |
|---|---|---|
| R1 | Sections give multipass, FBO pairs, ping-pong, Buffers A–D and `iChannel0–3` with a source table. Pass dependencies: the written order inside a node, `below` / `layerN` / `input` across nodes. Targets: RGBA16F, RGBA32F for `f32`, by `caps`. A user vertex stage: the points and lines sections. A mainImage toy is unchanged (A1) | 1, 3 |
| R2 | `@points`: GL_POINTS by vertex id. `@lines`: instanced quads. State: `f32` buffers. Shapes, morphing, curl / simplex / FBM: the library. Size, colour, alpha: the entry point's outputs. Additive blend. Perspective and depth attenuation: the wrapper. Count: 10 000 up to the measured ceiling (§9); the fixed natives keep the 1 M splat path | 3 |
| R3 | 8 layers in one canvas. Own shaders, targets, uniforms and textures per layer (today's nodes plus sections). Opacity, order, the 7 blends plus `mask`. `xf`. The frame clip and the person mask. `below`, `layerN`, `input` | 4 |
| R4 | Channels `camera` and `mask` from the one capture. Previous frame: an own buffer. Background removal: `mask`. Sobel and outline: the library, `native/outline`. Displacement and feedback: toys. Video-to-particles: a points section that reads `camera`. Pose: a channel `pose` after unknown §6.7 is measured | 5 |
| R5 | Final image: the finish (HDR, bloom, tone map, aberration, grade, vignette, grain). Per layer: the fx chain (blur, trails, feedback exist: research §1) plus toy filters through `input`. DoF: a non-goal (§10) | 2, 6 |
| R6 | `#include <name>` from `fx/lib`. Fluid, reaction-diffusion and particle morphing are pass structures, so they ship as multipass examples in the editor's menu | 1, then each stage |
| R7 | Bindings on `// =` sliders in every pass kind, on layers and on `post`. `iChannel0` = the audio texture in every pass, the vertex stage included | 1 |
| R8 | The four modes are the sections a code holds. Tabs, channel pickers, a buffer preview and a layer target are views over the one string. Hot reload, errors by line and last good are kept | 7 |
| R9 | §5: `contract`, `scene.check / put / save / list / open`, `version.*`, `stats`, `still` | 10 |
| R10 | `SceneDoc v:1` is the project file: metadata, shaders and passes (code), textures (channels), uniforms (`values`), particle systems (sections), layers, masks, bindings, post, clocks (`speed`). One JSON file out and in; `checkScene` validates it | 8 |
| R11 | Adaptive resolution: kept. New: adaptive point count, `caps` with fallbacks, toy program eviction, async compile, stats. Context loss: reload with a session restore (§10). WebGPU seam: the directive namespace and the native path `gpu/splat.ts` | 9 |

### §2.9 The done-criterion scene in this variant
| Layer (bottom first) | Node | Doc fields |
|---|---|---|
| 1 | a toy with a `// @points` section: green points on parametric surfaces (`#include <points>`) | `clip: 'outside'`, bindings on its sliders |
| 2 | a raymarch toy: the 3D architecture, shapes morphing (`#include <sdf>`) | `clip: 'inside'` |
| 3 | `native/frame`, 3 sides: the white triangle line and the clip shape (F10) | – |
| 4 | `native/camera`, cut = person: the live person without background | – |
| 5 | `native/outline`: the white outline | – |
| 6 | a toy that reads `below`: the floor reflection and spatial effects | `blend: 'normal'` |
| – | `post`: bloom, tone map | `post.bind.hit` ⚡ on the kick |

Layers 3, 4 and 5 exist today. Layer 2 runs today as a single-pass toy. Layer 1 needs stage 3, layer 6 stage 4, `post` stage 2. The scene is assembled by hand in the E panel after stage 4; it is driven from G after stage 7 and from the relay after stage 10. Its frame time is unknown (§9, M0 and M2).

### §2.10 What it leaves open (roadmap not blocked, nothing built for it)
- **Electron desktop** (`CLAUDE.md` § Stack): the engine needs WebGL2 only; the relay's answerer stays the open editor.
- **WebGPU / WGSL** (R11): a `// @compute` section name is free, and a native can already host WebGPU work (`gpu/splat.ts`, `noteWebgpuMs`). No code for it.
- **Backlog 6–10** (text layer, MIDI, video files, set list, Rekordbox: STATE HEAD): layers and nodes keep their contracts; the `post` node is MIDI-able as any node.
- **A node-graph UI or a v:2 document later:** `splitToy` already yields the pass list a graph would hold; the §2.4 version rule covers the bump.

### §2.11 Risks (Variant A)
| # | Risk | Mitigation or lever |
|---|---|---|
| RA1 | `gl/live.ts` is the hot shared file. Stages 1, 2, 3 and 4 change it, and 242 built-ins run through it. | Each stage ships a pin test: a doc without the new fields renders the same bytes. The H2 and P harnesses run at each stage gate. One `live.ts` step is in flight at a time. |
| RA2 | The finish and the scene limiter may take most of the 5.0 ms line (§9). | Measure M1 before any scene is tuned. Levers in §9. |
| RA3 | On a limited frame the scene limiter mixes the whole frame toward the last output, so a moving camera layer ghosts for that frame. Toy-class layers in a post scene share one limiter. | Authored scenes follow the guide's §4 (sound moves shapes, not light). Lever: limit a rise by gain, keep the mix for a fall. |
| RA4 | A typo in a directive comment changes the picture without a message. | An unparsed `// @` line is an error with its line (§2.3). |
| RA5 | Half-float state stalls slow particles: a per-frame step below the format's resolution is lost. | `f32` buffers, read with `texelFetch`. No blending or linear filtering of RGBA32F is used (research §4, EXT_float_blend row). |
| RA6 | Shadertoy ports: no cubemap, keyboard, mouse, sound tab, media textures, or per-channel filter and wrap. The buffer format of the site is unverified (§6.3). | The guide lists the differences. `nearest` and `repeat` options on `@buffer` when a port needs them. |
| RA7 | `screen` and `dodge` are defined for 0..1. With float operands the fixed-function factor `1 − dst` goes negative. | In a post scene both run through `compositeDst` with operands clamped to 0..1: one scratch copy, as `difference` today (`live.ts:553-563`). |
| RA8 | N programs compile on the main thread at each edit. | Lever: `programAsync` (`engine.ts:64`) for editor compiles; the last good one plays meanwhile. |
| RA9 | A legacy layer inside a post scene loses some highlight: PBR Neutral compresses a peak above .76 (white 1.0 lands near .87). | Opt-in per scene; the author tunes; no shipped scene has `post`. |
| RA10 | A post scene's library tile needs float targets at tile size. | The `tmp` rule (`live.ts:293`): a tile owns its targets at its size. |
| RA11 | 8 layers double the worst-case composite passes. | The governor is the backstop. `stats` shows the cost to the author. |
| RA12 | A shader with a very long loop freezes one draw; the governor cannot interrupt it. This exists today for every toy. | `scene.put` answers `gpuMs`; `scene.save` warns above the line (§5.3). No sandbox: a non-goal. |
| RA13 | User code can write NaN or Inf into a float buffer; the bloom then spreads it. | The finish drops NaN / Inf to black (the vs3 N4 rule, `vs3/host.ts:117`). A buffer keeps what the user wrote. |

### §2.12 Effort (Variant A)
**L in total, in 10 shippable stages** (§8). Stage 1: S–M, 3 coder steps. Stage 2: M, 4 steps. Stages 3 and 4: M each. Stage 5: S. Stage 6: S. Stage 7: M. Stage 8: S. Stage 9: M. Stage 10: M. New files: 5 small modules and the library folder. No new dependency.

## §3 Variant B — Project document v:2 and a pass graph

### §3.1 Summary
R10 read literally. The scene becomes a project: programs, targets, passes, particle systems, layers and post steps are entities with ids. A scheduler orders the passes from their reads and writes. A pool hands out render targets by size and format. Every existing kind (toy, ISF, syn, native, MilkDrop, vs3) runs behind one "node pass" adapter. A v:1 doc is migrated in memory at parse.

### §3.2 Render graph
```mermaid
flowchart TD
  V1["SceneDoc v:1"] --> MIG["migrate, pure, at parse"]
  MIG --> DOC["SceneDoc v:2: programs, targets, passes, particles, layers, post"]
  DOC --> SCHED["scheduler: passes in topological order of reads and writes, a back edge reads the last frame"]
  POOL["target pool: by size and format"] --> EXEC["executor"]
  SCHED --> EXEC
  EXEC --> P1["fullscreen pass"]
  EXEC --> P2["points / lines pass"]
  EXEC --> P3["node pass: toy, ISF, syn, native, milk, vs3"]
  P1 --> T["targets"]
  P2 --> T
  P3 --> T
  T --> P4["composite pass: blend, xf, mask"]
  P4 --> P5["post passes: bloom, tone map, grade"]
  P5 --> LIM["scene limiter"] --> SHOT["shot RGBA8"] --> STAGE["transition, canvas, recorder"]
```

### §3.3 Document contract
```ts
export interface SceneDoc2 { v: 2; id: SceneId; name: string; star: boolean
  programs: Record<string, { stage: 'fragment' | 'vertex' | 'common'; code: string }>
  targets: Record<string, { size: 'stage' | readonly [number, number]; format: 'rgba8' | 'rgba16f' | 'rgba32f'; persistent: boolean }>
  passes: { id: string; kind: 'fullscreen' | 'points' | 'lines' | 'node'; program?: string; vertex?: string; ref?: string
    reads: Record<string, string>; writes: string; count?: number; values?: Record<string, Value>; bind?: Record<string, Binding> }[]
  particles: { id: string; count: number; state: string[]; update: string; draw: string }[] // target ids, pass ids
  layers: { source: string; blend: Blend; opacity: number; xf?: Xf; mask?: { kind: 'person' | 'frame' | 'target'; of?: string } }[]
  post: { kind: 'bloom' | 'tonemap' | 'grade' | 'program'; values?: Record<string, Value>; bind?: Record<string, Binding> }[] }
```
| Thing | Stored as |
|---|---|
| A multipass toy | `programs` entries plus one `passes` entry per buffer and image |
| A user particle system | a `particles` entry that names its state targets, its update pass and its draw pass |
| A layer transform, a shape mask | `layers[i].xf`, `layers[i].mask` |
| A layer-as-texture link | a pass whose `reads` names another layer's `source` target |
| A global post stage | the ordered `post` list |

**Migration rule.** `parseScene` accepts v:1 and v:2. `migrate(v1)` is pure and total: each v:1 node becomes one node pass, each layer one layer entry. Export writes v:2. A v:1 file loads forever. An older build cannot read a v:2 file.

### §3.4 Relay growth
The calls of §5, plus `scene.patch { path, value }` (the doc is larger, so whole-doc puts cost more tokens). Today's `push { code }` maps to "the program of the pass under edit", so the old CLIs work.

### §3.5 Reuse
Kept: the GL primitives (targets, the program cache, the limiter, the bloom, camera textures, the binding math), the audio engine, the relay, and every item of §6 and §7. Not kept as they are: `live.ts`'s build, run, render and edit paths (`create`, `node`, `run`, the `panel` operations and their undo, tiles). They are rewritten onto the graph.

### §3.6 Requirements
As Variant A, with these differences. R1: pass dependencies are a real graph; any pass reads any target. R3: each layer owns a target by construction. R10: the doc matches the spec's list item by item. R11: render-target reuse is a real pool. The look track (§6), the flash rule (§7) and the stage order (§8) are the same, but stage 1 is "the graph runs every v:1 scene unchanged".

### §3.7 Risks
| # | Risk |
|---|---|
| RB1 | A rewrite of the hot path under 242 built-ins and 168 vs3 presets (STATE HEAD). The planner must run both paths side by side for a time. |
| RB2 | The first visible result comes late: the graph must run before a new look ships. Building stage 2 on the old path first means porting it afterwards. |
| RB3 | An AI must write ids and cross-references. Dangling references are a new class of invalid document. |
| RB4 | Panel paths (`{ layer, node }`), presets, MIDI `*`, set lists and tiles address layers and nodes. Each needs a mapping. |
| RB5 | The migration is permanent maintenance. |
| RB6 | The pool saves memory, not frame time: the budget physics of §9 are unchanged. |

### §3.8 Leaves open, effort
The best base for a node-graph UI and for a WebGPU executor: a pass list is backend-neutral. **Effort: XL** (⚠️ Assumption, needs confirmation: about twice Variant A; the `live.ts` rewrite alone is L).

## §4 Variant C — Variant A's contract, three.js as the geometry runtime

### §4.1 Summary
The document, the sections and the relay are Variant A's. The difference is who draws geometry. three.js (0.187.0, MIT, already a dependency: research Freshness) draws the points, lines and a new `mesh` section from the user's vertex and fragment code, into a target of ours, through the bridge that `vs3/host.ts` already has. Buffer and image passes stay on our loop. The finish stays ours.

### §4.2 Render graph
```mermaid
flowchart TD
  CODE["toy code string: sections, as Variant A"] --> SPLIT["splitToy"]
  SPLIT --> OURS["buffer and image passes: our loop (live.ts)"]
  SPLIT --> THREE["points, lines, mesh sections: three.js objects with shader materials"]
  OURS -- "buffer textures as uniforms" --> THREE
  THREE --> BR["bridge: GL state snapshot and restore (vs3/host.ts, gl/glstate.ts)"]
  BR --> RT["node output: half-float target with depth"]
  OURS --> RT
  RT --> COMP["composite, as Variant A"]
  COMP --> HDR["hdr RGBA16F"]
  HDR --> FIN["finish: our bloom v2 and PBR Neutral, as Variant A"]
  FIN --> LIM["scene limiter"] --> SHOT["shot RGBA8"] --> STAGE["transition, canvas, recorder"]
```

### §4.3 Document contract
§2.4 unchanged: a multipass toy, a particle system, `xf`, the masks, the links and `post` are stored exactly as in Variant A, and `v` stays 1. One more pass kind: `// @mesh <shape> [count]` (an instanced primitive). The geometry entry points follow three's shader-material names for attributes and matrices instead of `mainPoint` / `mainLine` (⚠️ Assumption, needs confirmation: three API details beyond research §3–§4 were not checked; Context7 was not available).

### §4.4 Relay growth
Identical to Variant A (§5).

### §4.5 What it adds over Variant A
- A depth buffer per geometry node: opaque meshes and occlusion. R5's "DoF (if depth exists)" gets a path later.
- Instancing, wide anti-aliased lines and perspective point sizes from a maintained library (research §3.5 cites its point-size rule) instead of `gl/geo.ts`.
- On paper a stronger WebGPU seam: research §4 lists three's GPGPU and TSL compute paths. A user's GLSL does not port to them by itself.

### §4.6 Reuse
Variant A's list without `gl/geo.ts`, plus the `vs3/host.ts` bridge and the `gl/glstate.ts` snapshot (GPU3D S1-T).

### §4.7 Requirements
As Variant A. R2 "instancing" and R5 "DoF" gain a real path. The look track (§6), the flash rule (§7) and the stage order (§8) are the same; stage 3 is larger.

### §4.8 Risks
| # | Risk |
|---|---|
| RC1 | Two render stacks in the hot path. Each geometry node pays a GL-state snapshot and restore per frame (`glstate.ts` lists the enables, blend, depth, stencil, pixel stores, bindings and 16 texture units × 5 targets). Its cost is not in the research (gap G5). |
| RC2 | Timing attribution. STATE HEAD (vs3e-S3.2) recorded +6.2 ms on a three-hosted native, "not scaling with px, 0 late frames". The billed p95 gate is harder to trust for such nodes. |
| RC3 | Uniforms twice: our bindings write the node's uniform record; three materials hold their own uniform objects. A sync step per node per frame. |
| RC4 | three's bloom is the thresholded kind that research §3.3 calls dated, and three applies no tone map into render targets (research §3.1). So bloom v2 and the tone map are written by us in this variant too. |
| RC5 | The user contract leaks three's names. A later move off three breaks saved scenes. |
| RC6 | Every scene with a geometry section loads three. Whether three is lazy-loaded today is not in the research (gap G5). |
| RC7 | Flash: as Variant A; the limiters sit on our side of the bridge. |

### §4.9 Leaves open, effort
Meshes and depth arrive early; the roadmap items of §2.10 are not blocked. **Effort: L** (⚠️ Assumption, needs confirmation: Variant A's size; fewer own GL lines, more bridge and gate work).

## §5 The scene-document contract and the relay (R9 + R10, all variants)

### §5.1 One contract
The contract an AI writes is the scene document itself: `SceneDoc` (§2.4; in Variant B the v:2 form). Wiring is JSON: layers, blends, masks, `xf`, `post`, bindings. Programs are text: GLSL with sections in `code`. An AI validates the document, plays it, saves it and restores versions through the calls below. No second format exists.

### §5.2 The route
Today's routes stay as they are (`POST shader`, `POST export`, `GET state`, `GET guide`). **One generic route is added: `POST /__ai/call { what, … }`.** The relay checks the token, the room and the body size, then forwards `what` and the body to the room's editor (`ask`, `ai-relay.mjs:57-66`). The relay does not know the calls. The editor's `answerAsk` holds the whitelist and checks every field (F8). So the relay is redeployed once for the epic; later calls need a site build only. The dev channel (`vite.config.ts`) forwards the same way.

Knobs for the planner: the body limit of `call` (a scene holds up to 8 layers of nodes with 65 536 chars each; answers already allow 2 MiB) and its wait (many passes compile, then the 1.5 s still).

### §5.3 The calls
Every answer has `ok` and `id`. An answer with `ok: false` has `error` or `errors`.
| `what` | Body | Answer | Effect |
|---|---|---|---|
| `contract` | – | `v`, `limits`, `sources[]`, `blends[]`, `refs[]` (id, kind, inputs with type, range, default, ⚡), `lib[]`, `caps` | None. Built at run time from the catalog, `SOURCE_IDS` (`bind.ts:34`) and `doc.ts`, so it cannot drift |
| `scene.get` | – | `scene`, `rev`, `saved`, `errors[]` | None |
| `scene.check` | `scene` | `errors[]`, `warnings[]` | None: a dry run. The stage does not change |
| `scene.put` | `scene`, `base?`, `still?` | `errors[]`, `warnings[]`, `rev`, `png?`, `stats` | Check, then the scene plays as the editor's draft: one undo step. On any error nothing changes and the last good scene keeps playing |
| `scene.save` | `name?`, `as?: 'new'` | `id`, `name`, `warnings[]` | The draft goes into the user's library: the Save / Save as path |
| `scene.list` | – | `scenes[]` (id, name, star, created, versions) | None |
| `scene.open` | `id` | as `scene.get` | The editor cuts to that saved scene |
| `version.save`, `version.list`, `version.restore` | `note?`, –, `n` | `n`, `versions[]`, as `scene.put` | §5.5 |
| `stats` | – | `fps`, `gpuMs`, `jsMs`, `scale`, `late`, `limited`, `points` | None |
| `still` | `layer?`, `pass?` | `png` | None: the stage, one layer alone, or one buffer |
| `push`, `state`, `export` | as today; `push` gains `layer?` | as today, plus `stats` and `rev` | as today |

`contract` is the machine-readable half of "the full engine contract" (R9). The guide (`GET guide`) is the prose half: the section grammar, the entry points, the library, the flash rules and examples.

### §5.4 Validation: `scene.check`
```ts
export interface Issue { at?: string; pass?: string; line?: number; msg: string }
// at: a field path as parseScene writes it ("layers[1].gen"); pass: "A" … "D", "image", "points", "lines"; line: of the code as written
```
| Step | Checks | Where |
|---|---|---|
| 1 Shape | `parseScene`: types, ranges, lists; its message is `<field path>: <problem>` (`doc.ts:29-31`) | pure |
| 2 Refs | each `ref` is `toy/…` with `code`, or a catalog id; `post.ref` is `native/finish` | pure |
| 3 Values | an input name the def does not have: a warning (a typo) | pure |
| 4 Bindings | the source is in `SOURCE_IDS`; the input exists and is bindable (the rule of `live.ts:360`) | pure |
| 5 Links | `layerN` is below the consumer; `input` only in `fx`; a section issue from `splitToy` | pure |
| 6 Code | every pass compiles into the program cache, as `toyNode` does (`live.ts:124-128`); GLSL errors carry `pass` and `line` | GL |

Steps 1–5 are `check.ts` (pure, Vitest). Step 6 needs the page. The Import button uses the same function.

Run-time findings come from `scene.put` only, after about 1.5 s of play. `stats.gpuMs` above the budget line and `stats.limited` (the share of frames the limiter held back) return as warnings that name the fix, for example "the flash limiter held 40 % of frames: move the sound from light to shape".

The error list is not promised complete: step 1 stops at the first problem of a layer. An AI iterates: check, fix, check.

### §5.5 Save and versions
- **Save.** `scene.save` calls the library's put, the path of the Save button and of Import (`library.ts:348-351`). The scene lands in that browser's IndexedDB as a user scene: named, listed in L, played by the director, exported by `exportLibrary` and by the new single-scene export. A document that carries a built-in's id is saved under a new id (the Import rule). The call always stores `star: false`: the user stars by hand, so the starred set stays the user's. A scene over the budget line is saved with a warning.
- **Versions.** A ring per scene id in a second IndexedDB object store, `versions`, keyed by `[id, n]`. The database goes to version 2; the `scenes` store is not touched (`library.ts:363-369`). Ring size: a knob, start 20. A version is written on each `scene.save` (the document it replaces) and on `version.save` (the draft, with a note). `version.restore n` is a `scene.put` of that snapshot: one undo step, nothing saved until `scene.save`. Deleting a scene deletes its ring. Versions are not exported.
- Why not library copies as versions: each copy would be listed and played as a scene of its own.

### §5.6 Rooms and writers
Rooms are unchanged: a room routes to one editor (`ai-relay.mjs:53,87-94`); an editor is one browser with its own library and its own version rings. So two AIs in two rooms never share a document or a library.

`rev` is the draft's edit counter. A `scene.put` whose `base` differs from `rev` is refused with `error: "the scene changed since rev N"` and the current `rev`. This keeps an AI from overwriting the user's hand edit, or a second AI in the same room. A put without `base` overwrites, as `push` does today.

### §5.7 The flow
```mermaid
sequenceDiagram
  participant AI as AI agent (skill CLI)
  participant R as relay (one room)
  participant G as G editor (browser)
  participant E as engine (live.ts)
  participant L as library (IndexedDB)
  AI->>R: call contract
  R->>G: event
  G-->>AI: sources, refs, limits, caps (through R)
  AI->>R: call scene.check with the scene
  R->>G: event
  G->>E: checkScene, compile every pass into the cache
  G-->>AI: ok false, errors with at, pass, line
  AI->>R: call scene.put with the scene and base
  R->>G: event
  G->>E: check, then swap as one undo step
  E-->>G: plays, then after 1.5 s the still and the stats
  G-->>AI: ok, rev, png, stats, warnings
  AI->>R: call scene.save with a name
  R->>G: event
  G->>L: ring the old document, put the new one
  G-->>AI: ok, id, name
```

### §5.8 Compatibility
| Client | Relay | Editor | Result |
|---|---|---|---|
| old CLI or skill | new | new | Works: the same routes and keys; extra answer keys are ignored |
| new CLI | old | any | A new call gets the relay's 404 with the guide pointer (`ai-relay.mjs:112`); the CLI prints "ask the site owner to redeploy the relay" |
| new CLI | new | an old tab | The editor's own answer: `what: push, state or export, not …` (`shaderfile.ts:87`) |

A multipass or particle toy needs no new call at all: it travels in `push { code }` (A1). So single-layer AI authoring grows with stages 1 and 3, long before stage 10.

### §5.9 The skill and the CLIs
- `deploy/skill/vjw-shader/scripts/vjw.mjs` and `web/scripts/ai-shader.mjs` gain: `contract`, `scene check | put | get | save | list | open`, `version save | list | restore`, `stats`, `still`. Old commands and exit codes are unchanged.
- A CLI convenience, not a format: in `scene put scene.json`, a value `"code": "@file:arch.glsl"` is replaced by that file's text before sending. The AI writes GLSL files, not escaped strings. The wire format stays one JSON document.
- `SKILL.md` and `docs/ai-shader-guide.md` describe the whole contract. The public copies under `web/public/ai/` keep their drift test (STATE HEAD, ai-connect). The guide's §2 ("a single pass") and its "you cannot bind through the channel" line are rewritten at stage 10.
- The relay stays stateless and token-only. The public skill repo is updated by the lead after stage 10.

### §5.10 Variant deltas
Variant B adds `scene.patch { path, value }` (§3.4). Variant C adds nothing. The validation steps, save, versions, rooms and `rev` are the same in all three.

## §6 The look upgrade track (answers research §3; the same in every variant)

| Research §3 cause | Answer | Lands |
|---|---|---|
| 1. 8-bit compositing, no global tone map | In a post scene the layers composite into RGBA16F. One curve runs once, at the end. The finish dithers its 8-bit output. | **L1**, stage 2 |
| 2. A different tone curve per native | **Khronos PBR Neutral** is the one curve of a post scene. A native that reads `f.hdr` skips its own bloom and curve; first: particles, swarm / scatter, creatures (F12). | **L1**, stage 2 |
| 3. Bloom | Bloom v2 on the HDR image: a 13-tap downsample, no threshold, a Karis average on the first level, a 3×3 tent upsample, then `mix(scene, bloom, k)`, k from .04 (research §3.3; LearnOpenGL). | **L1**, stage 2 |
| 5. Flat sprites | The points wrapper: size and light × `FOCAL / w`, a round sprite with a smooth edge, light ÷ size² (§2.3). | L2, stage 3 |
| 6. Unstructured layouts | `#include <points>`: a lattice id → a parametric surface (sheet, torus, sphere, lobed shell) and an index-stable morph between two layouts (the creatures rule, research §1 R2). | L2, stage 3 |
| 4. Aliased 1 px lines | (a) Fragment passes: `#include <line>`, the distance to a segment with a 1 px smooth edge; `native/frame` and `native/outline` draw this way today (`frame.ts:69`, `camera.ts:77`). (b) Geometry: the lines section's quads. (c) `scope` and `plexus` move onto (b) as Tier 2 refinements, outside this epic. | L3: (a) stage 1, (b) stage 3 |
| 7. Counts and resolution | The measured point ceiling at res 1 with sprites ≤ 2 px (§9). | stages 3, 9 |
| 8. No final grade | The finish gains vignette, grain, aberration, contrast, saturation and tint (the vs3 FINISH text). | L4, stage 6 |

**What lands first: L1.** Float compositing, the one curve and bloom v2 are one mechanism (the finish), so they ship together, on one showcase scene. Then L2 and L3 (b) with the particle stage, L4 with the post stage.

**Why PBR Neutral.** It works on the peak channel. Below a peak of .76 it returns the colour unchanged apart from a small toe offset. Above, it compresses the peak and moves toward white by a small factor (.15). So a saturated neon keeps its hue, which answers cause 2 ("a per-channel curve drifts the hue toward white"). AgX is "less saturated" (research §3.2). Licence: Apache-2.0; copied with its header (research §4).

**Why the bloom mixes.** A mix between the image and its blur keeps the frame mean, so bloom v2 adds no luma step of its own. The Karis average stops single very bright points from pulsing.

**Scope rule.** HDR is per scene. No shipped scene gets `post` without a scene step that tunes it. **Capability rule.** Without `EXT_color_buffer_float` (`HALF`, `engine.ts:40`) a post scene composites in RGBA8 and the finish runs on clamped values; `caps` and a warning report it.

**Showcase for L1.** Cosmic Portal (the user's reference, `scratchpad/cosmic-portal/ref.jpg`) if its native is on `dev` by then (it was not at `c1a903b`); else a copy of `builtin:particles`. The lead picks (§13).

## §7 The flash gate on every new path

| Path | Rule | Existing mechanism |
|---|---|---|
| A multipass toy in a legacy scene | The node limiter on the pass that writes the node output. Buffers are not limited: they never reach the stage directly. | `limit()`, `live.ts:189-205`, with F3 lifted |
| A points or lines toy in a legacy scene | Toy-class: the node limiter. | the same |
| A toy filter (`input`); a toy that reads `below`, `layerN`, `camera` | Toy-class: the node limiter. | the same |
| Any node in a post scene | No node limiter. **One scene limiter after the tone map**, on the finish's RGBA8 output. | the same `limit()` |
| The finish's own light | `exposure` and `bloom`: not bindable, slewed on a hand move. `hit` ⚡: `flashGate` (≤ 3 per second, the scene's shared budget) and `heatStep`. The scene limiter stands behind both. | `post.ts:50-62,108-114` |
| A native's ⚡ input | Unchanged. | `flashGate`, `heatStep` |
| A layer `xf` bound to audio | Motion. Its luma effect is under the limiter of its scene or node. | – |
| A library tile | No limiter, as today (`live.ts:329`). | – |

**Why after the tone map.** The gate counts what the stage shows (Rec. 709 luma, `live.ts:158`). A limit on linear HDR values does not bound the displayed step: the curve is not linear, so a small bright area and a large dim area can trade places with no change of the HDR mean and a large change of the displayed mean.

**Why the margin holds.** The heat post's gain is at most 1.4, and .06 × 1.4 = .084 < .10 (`post.ts:82-84`): today's margin, unchanged.

**I-FL1.** Light on a hit comes only from `post.hit` ⚡ and the natives' ⚡ inputs. User code that drives light from the sound is slowed by a limiter in every scene kind.

**Gate per stage.** The H2 harness (flash steps and pairs) runs on each stage's showcase with a stress row: a strobing toy inside a post scene, and a point burst on every kick.

## §8 Stage order (mapped to the user's order of work, `spec_gpu_engine.md` L47–49)

| Stage | User's item | Content | Coder steps | Needs | The user sees after it |
|---|---|---|---|---|---|
| 0 | Audit | Done: `research_gpu_engine.md`. Plus M0 (§9), a lead-run bench. | – | – | – |
| 1 | Multipass + channels | Sections `@buffer`, `@common`, `@channel` (audio, noise, A–D); one program per pass; the limiter on the output pass; `#include` with `noise`, `sdf`, `line`; two multipass examples; guide text. | 3 | – | In G: a multipass shader (feedback trails, reaction-diffusion) typed or pasted. An AI pushes one through today's `push`. |
| 2 | Post, pulled forward: the look (L1) | `SceneDoc.post`, `native/finish` (hdr, bloom v2, PBR Neutral, dither, scene limiter), `caps`, `f.hdr` in three natives, one showcase built-in, the Look block in E. | 4 | – | The showcase with a tight glow, no white-out, no banding. |
| 3 | Vertex shaders + particles | `@points`, `@lines` (`gl/geo.ts`), `yaw` / `pitch`, `f32` buffers, `#include <points>`; a particle example and built-in. | 4 | 1; 2 for the look | 100 000+ round points on a torus that morphs into a sheet, in perspective; thin clean line fans. |
| 4 | Compositor | `xf`, blend `mask`, 8 layers, `below`, `layerN`, `input`; panel controls. | 3–4 | 1 | A layer moved and scaled; a shader that reflects everything under it; a shader as a matte. The done-criterion scene assembled by hand (M2). |
| 5 | Video textures | Channels `camera`, `mask`; `#include <camera>` (person, Sobel); a video-to-points example. Pose after unknown §6.7. | 2 (+2 pose) | 1; 3 for points | The person inside a user shader: displacement, feedback, a body made of points. |
| 6 | Post, the rest (L4) | Finish: aberration, vignette, grain, contrast, saturation, tint, `hit` ⚡; look presets. | 2 | 2 | A scene-wide grade with presets; a legal kick glow. |
| 7 | G editor | Tabs over sections, channel pickers, buffer preview, layer target, a stats line, mode templates in the examples menu. | 3–4 | 1, 3, 4 | Tabs Image / A / B / Points; a click shows a buffer; any layer's shader opens. |
| 8 | Scene export / import | `check.ts`, single-scene export and import in L, the document contract frozen (a test pins its fields). | 2 | 1–6 | One scene as one JSON file, out and in, with clear import errors. |
| 9 | Backward compatibility + performance | The full regression run (H2, P, tiles) over the built-ins; adaptive point count; toy program eviction; async compile; fallbacks by `caps`; context loss = reload with a session restore; the done-criterion built-in tuned to the budget. | 4–5 | 1–8 | The done-criterion scene as a built-in at 60 fps, or its measured ceiling and the lever. |
| 10 | Remote AI: AI scene authoring (last: lead 2026-12-04) | The generic route; `contract`, `scene.*`, `version.*`, `stats`, `still`; the versions store; CLIs, `SKILL.md`, the guide. Acceptance: an external AI builds the done-criterion scene from a text prompt, fixes its own errors and saves it. | 4–5 | see below | An AI in a room builds a full scene from a prompt and saves it; it is in the library; versions restore. |

**What stage 10 needs.** Stages 1, 3, 4 and 5: the features its document exposes (passes, particles, layers, masks, links, video channels). Stages 2 and 6: `post`. Stage 8: `checkScene`, the frozen contract and the export path. Stage 9: `stats`, `caps` and the async compile that a large put needs. It does not need stage 7's UI: the editor is already the relay's answerer (F8).

**Lanes.** Stages 1 and 2 touch different functions and can run side by side (two agents at most). Their `live.ts` steps (1.2 and 2.2) are never in flight together. Later pairs: 4 ‖ 6, 5 ‖ 7. Stage 3 follows 1.

**Stage 1 in steps.**
1. `fx/toy.ts` (`splitToy`, the wrappers per pass kind, `#include`) with its tests. Pure.
2. `gl/live.ts`: a program per pass, channels per pass, the limiter on the output pass, compile-all-then-swap in `toyNode`; the pin test "a code without directives gives the same def".
3. Pass names in G's error list, two multipass examples, the guide's §2; one browser check.

**Stage 2 in steps.**
1. `gl/finish.ts`, bloom v2, `gl/caps.ts`; the M1 harness.
2. `doc.ts` `post`; `gl/live.ts`: the hdr path, RA7, the scene limiter, tile targets; the pin test "no `post`, the same bytes".
3. `f.hdr` in `particles.ts`, `points.ts`, `creatures.ts`.
4. The showcase built-in and the Look block in E. Then the lead's H2 and P runs.

**Variant deltas.** B: stage 1 becomes "the graph runs every v:1 scene unchanged" (L), and the user sees nothing new after it. C: stage 3 grows by the bridge work and its gates.

## §9 Budget, and what is measured first

**Facts (measured before this design; M4, 1728×1118 = 1.93 MP, billed p95).**
- The line: ≤ 5.0 ms per scene (research §2, `design_gpu3d.md:266`). A frame is 16.7 ms at 60 fps.
- Points (research §6.1): 65 536 at 5.3–5.9 ms; 1 M TF 14.9 ms at res 1; the WebGPU splat path 5.4–8.2 ms for 256 K–1 M plus a 1.05 ms snapshot; swarm 131 072 at 5.6 ms (res .75); scatter ≈ 120 K at 2.65 ms.
- Bare points in the GPU3D spike S1-P (its pass line names sprites ≤ 2 px, `design_gpu3d.md:266`): 131 072 at 4.67 ms; 196 608 fails (≥ 6.18) (`:484,589`). At 1 M the medians are raster 7.7, vertex 1.6, sim 0.7, fixed 1.2 ms (`:506`).
- Passes (STATE HEAD): the toy limiter ≈ +1.04 ms (vs3e-S3d); one extra full-res half-float 3-tap pass ≈ .63 ms (vs3e-S5.1). The particles' own look on top of the bare points ("the arm-0 look") is +2.6 ms at res 1 at 1 M points (`design_gpu3d.md:484`).
- Full HD has ≈ 7 % more pixels than 1728×1118 (research §6.1): every pixel-bound cost grows by about that.

**Assumption per stage** (each is ⚠️ Assumption, needs confirmation, until its gate measures it).
| Stage | Frame-time assumption | Derived from | Measured at |
|---|---|---|---|
| 1 Multipass | A buffer pass costs its shader's work plus one target write. A trivial pass is about .2–.6 ms. A whole toy, buffers included, must fit the line; the guide's rule stays "about 5 ms". | the .63 ms pass | stage 1 gate: the two examples, P harness |
| 2 Look | The finish with the scene limiter costs about 2–3.5 ms: float composite, bloom v2, the finish pass, the limiter. This may be more than half the line. | 1.04 + .63 + (≤ 2.6 for a bloom and a curve) | **M1**, the first step of stage 2 |
| 3 Particles | The cost per visible point equals the TF natives'. About 131 072 small points fit the line alone; "hundreds of thousands" on WebGL2 do not. In a post scene the points skip their private bloom and curve: a swap, not an addition. | `design_gpu3d.md:484,506,589` | stage 3 gate: counts 65 536 … 524 288 × sizes 1, 2, 4 px |
| 4 Compositor | `below`: no pass. `layerN`: no pass, one more target. `xf` or `mask` on layer 0: one more composite pass (the fast path is off, `live.ts:536`). 8 layers: up to 8 composite passes. | the code | stage 4 gate, M2 |
| 5 Video | Texture reads only. The segmentation cost (research §6.2) is not changed by this epic. | – | the camera metrics probe |
| 6 Grade | No new pass: arithmetic and two more taps inside the finish pass, as the vs3 FINISH pass does. | `vs3/host.ts:101-119` | P harness, A/B |
| 9 Done-criterion scene | Unknown (research §6.1). | – | M2, then tuning |

**What is measured first.**
- **M0, before stage 1, no code change.** The lead benches a stand-in for the done-criterion scene from today's parts, as one scene JSON with 4 layers (today's limit): `native/particles` clipped outside at 65 536, 131 072 and 262 144 points; a raymarch example toy clipped inside; `native/frame` with 3 sides; `native/camera` cut to the person. `native/outline` alone in a second run. Result: how much of the line the content takes before any finish exists. It settles half of research §6.1.
- **M1, the first step of stage 2.** The finish alone, with the interleaved ABBA block protocol (`scratchpad/vs3-engine/p.mjs`; STATE HEAD, vs3 baselines). Four deltas: float against RGBA8 composite; bloom v2; the finish pass; the scene limiter.
- **M2, after stage 4.** The real done-criterion scene assembled by hand: billed p95, late frames, the governor's scale. It settles research §6.1.

**Levers if M1 is over what the lead allows** (one hypothesis per change, SDLC §7), in this order:
1. The limiter's mean from a 64² probe draw instead of full-resolution mips (the vs3 servo's probe, STATE HEAD vs3e-S3b.1).
2. Bloom v2 one level shorter at the top (its first level at ¼ size).
3. The bloom chain in a packed float format (half the bytes; gap G2).
4. A separate line for post scenes. The precedent is the L-class rule for large point counts (`particles.ts:7-8`). This is the lead's call (§13, D3).

**Levers for points** (stages 3 and 9): sprite size ≤ 2 px, the layer's `res`, the adaptive count (the governor at its floor halves the drawn count; the layout gets the drawn count as `count`, so a lattice re-tessellates). The 1 M splat path stays with the fixed native: it runs WGSL, which user GLSL cannot reach (§10).

## §10 Non-goals (explicit)
1. **DoF without a depth buffer.** R5 says "if depth exists"; no depth texture exists outside `serpent.ts` (research §1). Variant C would open it.
2. **User compute on WebGPU / WGSL.** A seam only (R11). No `@compute` code is written.
3. **One million user particles on WebGL2.** Measured: 11–15 ms at 1 M (`design_gpu3d.md:506`). The target is the measured ceiling at the budget. 1 M stays the fixed native's splat path.
4. **Restoring a lost WebGL context in place.** GL objects live at module scope across the code (F9). The epic delivers a reload with a session restore: the scene on stage, the unsaved draft, the editor's code, the settings. Its frequency is unknown (U5): a counter comes first.
5. **Global MSAA.** Lines and sprites are smoothed analytically.
6. **Shadertoy's other inputs:** cubemaps, keyboard, mouse, the sound tab, the site's media textures.
7. **User JavaScript, network or file access from a scene.** GLSL only (the guide's §4).
8. **A node-graph UI; a code-editor component with syntax highlighting** (a new dependency).
9. **Moving the 242 built-ins to `post`.** Opt-in per scene.
10. **A new audio analysis or a second capture** (the spec's hard rule).
11. **Sorted or alpha-blended particles.** Additive only.
12. **A sandbox for runaway shaders** (RA12). **LUT colour grading.**

**Deferred inside the epic (planned, not dropped).**
- Image files as channels (R1, R3, R10 "textures"): at stage 8, `SceneDoc.assets?: Record<string, string>` (data URLs, size-capped) and a channel source `image:<name>`, embedded in the one export file. Built when the first scene needs one.
- The `pose` channel (R4): after U7.
- `scope` and `plexus` on the anti-aliased lines: Tier 2 refinements after stage 3.

## §11 Unknowns and research gaps

**The research's unknowns (§6), each with its settle-by step. No number is invented here.**
| # | Unknown | Settle by |
|---|---|---|
| U1 (§6.1) | The done-criterion budget | M0 before stage 1; M2 after stage 4 |
| U2 (§6.2) | The segmentation cost on the main GPU frame | The `camera/metrics.ts` probe inside M0 (it has the camera layer) and at the stage 5 gate |
| U3 (§6.3) | Shadertoy's buffer format and Common tab | Stage 1 does not depend on it: our buffers are RGBA16F, `f32` on request, and `@common` is prepended. If a port differs, the researcher reads one public multipass JSON through the Shadertoy API (an app key from the user) |
| U4 (§6.4) | RGBA16F blending on the M4 in Chrome | The `gl/caps.ts` probe and stage 2 step 2's pin run. Evidence so far: F6 (`ONE, ONE`). Not exercised yet: `ONE_MINUS_SRC_ALPHA`, `MAX`, `DST_COLOR` |
| U5 (§6.5) | Context-loss frequency | Stage 9: a `webglcontextlost` counter in localStorage, shown in `stats`. An in-place restore is considered only from its numbers |
| U6 (§6.6) | lygia's licence fit | Not needed: the library uses the MIT donors. Reopen only if a function exists nowhere else |
| U7 (§6.7) | Pose landmark volume and cost | A worker spike before stage 5's pose steps |

## Research gaps
Facts this design needs and the research does not hold. None blocks the variant pick.
| # | Gap | Who, when |
|---|---|---|
| G1 | Does ANGLE's info log honour `#line` in GLSL ES 3.00? | Coder, stage 1 step 1: one check. The fallback is today's arithmetic |
| G2 | Are RGBA32F and a packed float format colour-renderable on the M4 in Chrome? | The `caps` probe, stage 2 step 1 |
| G3 | The largest point sprite (`ALIASED_POINT_SIZE_RANGE`) on the M4 | The `caps` probe; stage 3 |
| G4 | Compile and link times of multi-pass toys (the bench's G1 data is not among this design's inputs) | Stage 1 gate; it decides RA8's lever |
| G5 | Variant C only: the per-frame cost of the GL-state bridge; whether three is lazy-loaded | Researcher, only if the lead picks C |
| G6 | Does an unstarred user scene enter the autopilot? It decides how an AI-saved scene plays | Researcher, before stage 10's plan |
| G7 | Is there a single-scene export in the UI today? `library.ts:342` exports every user scene | Planner, stage 8 |
| G8 | What a page reload keeps of the audio permission and the Start click (non-goal 4's restore) | Stage 9 spike |
| G9 | The cost of a texture read per vertex at 500 000 vertices | Stage 3 gate |

## §12 Comparison
| Criterion | A — Grow the toy | B — Project v:2 + pass graph | C — A's contract + three.js runtime |
|---|---|---|---|
| Meets R1–R11 | Yes. Pass dependencies are linear, plus `below`, `layerN`, `input` | Yes, most literally (R10's list, a graph, a pool) | Yes. Adds meshes and depth (a DoF path) |
| Document | `SceneDoc v:1` + 2 optional fields, 1 blend, 1 limit; programs are sectioned text | A new `v:2` with entity ids; a migration kept forever | As A, plus `@mesh` |
| Backward-compatibility risk | Low: an absent field renders today's bytes; pin tests | High: the hot path is rewritten under 242 built-ins | Low to medium: a bridge per geometry node |
| Relay and skill | One generic route, deployed once; `push` already carries multipass | The same, plus `scene.patch`; `push` remapped | As A |
| AI authoring | One JSON and GLSL files; few cross-references | Ids and references to keep consistent | As A, with three's names in the shaders |
| First visible result | Stage 1 (3 steps) or stage 2 (4 steps) | After the graph runs every old scene (L) | As A |
| Flash gate | Today's limiter; one rule per scene kind (§7) | The same rule, proved again on a new executor | As A |
| Frame budget | Unknown until M0–M2; no new fixed cost | The same; the pool saves memory only | Plus the bridge cost per geometry node (G5) |
| WebGPU seam | The directive namespace and the native path | The strongest: a pass list is backend-neutral | three's renderer; user GLSL does not port |
| New dependencies | None | None | None (three is in) |
| Effort | L, 10 stages | XL | L |
| Main risk | `live.ts` churn (RA1), the finish's cost (RA2) | Regressions and late value (RB1, RB2) | Two render stacks (RC1–RC3) |

## §13 Decision needed
The lead picks; these are technical gates. The user's gates stay the creative stills: the stage 2 showcase before and after `post` (S3), and the done-criterion scene (S7).
| # | Pick | Options | Designer's pick |
|---|---|---|---|
| D1 | The variant | A, B, C | A |
| D2 | Lanes | Stage 1 ‖ stage 2 in two lanes; or strictly the user's order (the look waits for item 6) | Two lanes |
| D3 | The budget line for post scenes | Keep 5.0 ms with levers 1–3 of §9; or a separate line | Decide from M1. Run M0 now: it needs no code |
| D4 | The stage 2 showcase | Cosmic Portal; a copy of `builtin:particles` | Cosmic Portal if it is on `dev` |
| D5 | Versions | The IndexedDB ring (§5.5); library copies | The ring |
| D6 | Context loss | Reload with a session restore; an in-place restore (L, every GL module) | Reload with restore |
| D7 | Layer limit | 8; keep 4 and fold content into fewer nodes | 8 |

## §14 Recommendation
Pick **Variant A**. It meets every requirement with the smallest change. The multipass loop, the compile path with last good, the limiter, the bindings, the masks and the relay exist; A removes the three limits that keep toys out of them: one program per def (F2), one limited pass (F3) and 8-bit compositing (F1). It keeps one document, JSON wiring plus GLSL text, so the end goal (an AI writes, validates and saves a scene) needs no second format and one relay redeploy; multipass and particle toys even travel in today's `push`. It shows the user a new capability after three coder steps and a new look after four, where B shows nothing until its graph runs every old scene. B is the right shape if a node-graph UI or a WebGPU executor becomes a goal, and A does not block it: `splitToy` yields the pass list and the version rule is written (§2.4). C is worth reopening only if opaque 3D meshes with depth become a requirement; until then it buys two render stacks for features nobody ordered. Start with M0 (no code), then stage 1 and stage 2 in two lanes, and decide the post-scene budget line from M1.
