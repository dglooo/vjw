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


## Skeptic response

Answer to `agents/architecture-skeptic/skeptic_gpu_engine_2026-12-05.md` §1 (C1–C12) and its LOW list (L1–L8). 2026-12-05, system-designer. Source commit `e3103a1` (branch `dev`): Cosmic Portal is merged.

**How to read it.** The lead's instruction: the main text above is not rewritten. Each change is stated here as **rev 2** of a named section. Where rev 2 and the text above differ, rev 2 wins. Every change names a contract, a stage step, a test id (T-…) or a measured gate.

**Code read again for this answer.** `scenes/portal.ts:1-24,265-346`, `scenes/particles.ts:1-14,133-140`, `gl/live.ts:40-99,286-295,398-436,512-552`, `gl/engine.ts:12-68,98-120`, `gl/post.ts:36-114`, `gl/scene.ts:14-24`, `library.ts:181-205,262-279,326-355`, `edit.ts:9,148-167`, `editor/Shader.tsx:76-131`, `main.tsx`, `app.ts:92-109`, `vite.config.ts:82-89`, and a grep for lines that start `// @`. No measurement was run: this role has no runner. Every number below is cited from a file, or it is named as a gate that the lead runs.

**Result: 12 of 12 findings accepted, none rebutted.** Four details differ from the skeptic's text, each with evidence: C1 (the cost per point is not a constant), C2 (a fade does not double the float pair), C7 (a near-miss is a warning, not an error), C8 (the bottom layer keeps the fast path). Variant A stays the designer's pick; the skeptic's §2 agrees.

| ID | Sev | Answer | The change in one line |
|---|---|---|---|
| C1 | HIGH | accept | The measured point ceiling is the commitment; "hundreds of thousands" is a stretch. The 5.0 ms line stays. `portal.ts` joins stage 2. The showcase ships as a twin behind a measured gate. |
| C2 | HIGH | accept | A post scene's targets are named: `hdr`, a float `tmpF` pair, float `small`. The engine's `temps` stay RGBA8. M1 gets a fifth delta. |
| C3 | HIGH | accept | The app never replays a suspect: a stored suspect gets the `rework` mark, a draft is parked, relay writes pause. A null-context boot path. A buffer memory cap. |
| C4 | HIGH | accept | A buffer preview replaces the node's output before the limiters. `still` draws off the stage. |
| C5 | HIGH | accept | No relay call writes a document that a hand saved: an AI save writes AI documents only, else a new scene. The ring holds AI documents only. `base` is required on every new call that writes. |
| C6 | MED | accept | The composite clamps colour to ≥ 0 and alpha to 0..1. `mask` reads alpha; a toy keeps its alpha with `// @image alpha`. |
| C7 | MED | accept | Only a complete directive is a directive. A doubtful line is a comment with a warning. Any other `// @word` line is a comment. |
| C8 | MED | accept | `below` on the bottom layer reads black. A link names its layer: `layer:<name>`. |
| C9 | MED | accept | One frame, one slot: onsets in the same frame share one slot of the flash budget. |
| C10 | MED | accept | An AI save gets the existing `rework` mark: out of rotation until the user removes it. |
| C11 | MED | accept | `vjw` stays at version 1. Versions and parked drafts live in a second database, `vjw-ai`. |
| C12 | MED | accept | An `f32` buffer must declare a size. The adaptive count thins by a stride and skips passes that hold state. |

**The skeptic's §2 caveat on the bloom: accepted.** Rev 2 of §6 "Why the bloom mixes": the mix keeps the HDR mean; after the curve the displayed mean can still move, and the scene limiter gates it. So stage 2's gate reports **M3**: `stats.limited` on the showcase with a DnB track. Above 10 % of frames (a proposal, D14), RA3's lever is built: limit a rise by gain.


### C1 (HIGH) — accept

**Evidence added.** `scenes/portal.ts:19-22`: 121 760 points; the scene's GL timer p95 is 4.5–5.0 ms in 11 of 12 runs (5.7 in one) while another app shared the GPU; "The points cost .8 ms, the stage .7, the bloom and the tone map the rest". So the private bloom and curve take about 3 ms of that scene. `portal.ts:343-346`: `bloom.apply`, then `composite`.

**One correction, to both documents.** §9 (L585) assumed "The cost per visible point equals the TF natives'", and the skeptic's scenario bills ≥ 6.18 ms for 196 608 points. Portal draws its points the way the `@points` section will (positions from `gl_VertexID`, no buffers: `portal.ts:4-5`), and its header gives them .8 ms for 121 760 points. The GPU3D spike billed 4.67 ms p95 for 131 072 bare points (`design_gpu3d.md:589`). The two numbers are not the same measure (a cost split against a billed p95). Together they still show that the cost is not a constant per point: the sprite's size matters. So the stretch is open: not proven, not excluded.

**Changes.**
1. **The done criterion's point count (rev 2 of §2.9, §9, §10 item 3; D8).** Committed: the done-criterion built-in ships with the largest `count` at which the whole scene bills p95 ≤ 5.0 ms in M2. The stage 9 report states this measured ceiling as a number. Not promised: "hundreds of thousands". It is the upper range of the `count` slider, under today's L-class rule (`particles.ts:7-8`: a built-in with a count above the shipped one is never starred).
2. **D3 (rev 2).** No second budget line. The 5.0 ms line stays for every starred scene, post scenes included. A scene above it is L-class: never starred, so it is out of the default rotation (view All, group All: `library.ts:189`). This rule needs no measurement. The lead confirms it before the stage 2 plan.
3. **M0 (rev 2 of §9): no code, lead-run, idle GPU, ABBA blocks.** M0a: `builtin:cosmic-portal` as merged (its header's numbers had a second app on the GPU). M0b: the 4-layer stand-in of §9 at 65 536, 131 072 and 262 144 points. Both results go into the stage 2 plan as the content's cost.
4. **`portal.ts` joins stage 2 step 3.** Under `f.hdr` it skips `bloom.apply` and `composite`, and copies its half-float target to the bound one with alpha 1. One curve, never two. So D4 = Cosmic Portal.
5. **The twin rule (rev 2 of §6 "Showcase").** Stage 2 does not edit `builtin:cosmic-portal`. It adds a twin built-in with `post`. The twin takes the original's place only after three passes: the H2 flash gate; the M1 line below; the user's ok on the before / after stills (S3). Until then the starred scene is untouched.
6. **The M1 line (a measured gate).** The twin's billed p95 ≤ M0a's p95 + 0.5 ms (a proposal, D14), and ≤ 5.0 ms. In words: the finish with its limiter may cost no more than the private bloom and curve it replaces. If it fails: levers 1–3 of §9, one per run. If it still fails: the twin ships unstarred as L-class, and stage 9 returns to it.

**Why the conflict is closed before the build.** The budget rule (2) and the criterion's wording (1) are fixed before the stage 2 plan. What stays measured is a number, not a decision: the ceiling (M2) and the twin's gate (M1).

**What the recheck can verify.** Rules 1, 2, 4, 5 and 6 are design text. M0a and M0b are measurements the lead runs: they need no code, and this role cannot run them.


### C2 (HIGH) — accept

**Evidence.** As the skeptic's: `live.ts:293,533,536,546`, `engine.ts:120`. §6 row 1 named `acc` only.

**Change: the targets of a post scene (rev 2 of §2.6 `gl/live.ts`, §6 row 1).**
| Target | Format | Owner | Used for |
|---|---|---|---|
| `hdr` | RGBA16F, stage size | module level, one | the composite destination; what `below` reads |
| `tmpF` × 2 | RGBA16F | module level, one pair | every node chain of a post scene, in place of `temps` |
| `small` | RGBA16F | per layer with `res` < 1 | as today |
| a kept layer target | RGBA16F | per linked layer | `layer:<name>` (C8) |
| the bloom v2 chain | RGBA16F, from ½ size down | module level | the finish |
| the scene limiter: `raw` with mips, `hist`, state | RGBA8 | per post scene, at most 2 on stage | after the curve |

- The engine's `temps`, `scratch` and the shots are not touched: RGBA8, legacy scenes only. The pin "no `post`, the same bytes" holds.
- `f.hdr` is set once per scene render (rev 2 of §2.5): true for every node of a post scene, because every target above is float.
- **Correction on memory.** The skeptic counts the float pair twice in a fade. Module-level targets are shared by both scenes of a fade, as `temps` are today (the scenes draw one after the other, `engine.ts:242-243`). At 1728×1118 and 8 bytes per pixel: `hdr` 15.5 MB + `tmpF` 30.9 MB + the bloom chain ≈ 5.2 MB = 51.6 MB, once. Each post scene on stage adds ≈ 18 MB for its limiter (4 bytes per pixel, with mips). A fade between two post scenes: ≈ 88 MB. Each `small` or kept target: up to 15.5 MB.
- A tile's live owns small copies of these (the rule of `live.ts:293`).

**Gates.**
- M1 gets a fifth delta: the float node chain (`tmpF`, `small`) against RGBA8, on a two-node layer off the fast path.
- **T-C2** (stage 2 step 2, headless; the skeptic's falsification): a post scene with a particles layer `clip: 'outside'`; a FLOAT `readPixels` of `hdr` shows a sprite-core value above 1.0.
- **T-A7** (the same step): a scene without `post` gives the same bytes as before the step, with `temps` still RGBA8.
- Cosmic Portal is one direct layer, so it cannot see this path. Stage 2 adds a second gate scene: the M0b stand-in with `post`. Its frame time is reported, not gated.

### C4 (HIGH) — accept

**Evidence.** As the skeptic's: G shows the stage itself (`engine.ts:19-35`, `Shader.tsx:96`), and §7 had no row for the preview.

**Change: rev 2 of §7 (two new rows, one reworded) and of stage 7.**
| Path | Rule | Existing mechanism |
|---|---|---|
| A buffer preview in G (stage 7) | While the preview is on, a copy of the buffer (clamped to 0..1, alpha 1) is the node's output pass. So the preview passes every limiter that the node's own picture passes: the node limiter in a legacy scene (A4), the scene limiter in a post scene. | `limit()`, `live.ts:189-205` |
| `still { pass }`, `still { layer }` (stage 10) | Drawn into a private target and read back. Never on the stage. | – |

Row 1 of §7, reworded: "Buffers are not limited. A buffer reaches the stage only as the node's output, through the preview row."

**Why this closes it.** No draw path to the stage exists beside the node output. The preview does not add one: it swaps what the output pass draws. A coder cannot build the preview "around" the limiter, because the limiter wraps the output pass itself.

**Gate. T-C4** (stage 7, the H2 harness; the skeptic's falsification): the reaction-diffusion example with buffer A previewed, once in a legacy scene and once in a post scene. Pass: no luma step above .10.


### C3 (HIGH) — accept

**Evidence.** `engine.ts:17-18,40` as the skeptic's. Added: `main.tsx:3` imports `./app` statically, so a null context throws before any UI exists. `edit.ts:148-153`: a draft lives in memory until it is saved, so today a reload drops it and never replays it. The replay came from this design's own restore (§10 item 4). `library.ts:189`: a scene with the `rework` mark is out of the rotation. `app.ts:98-109`: the show starts at load when the audio context runs.

**Change: rev 2 of §10 item 4, D6, RA12 and stage 9. The lead's guidance is applied: the app never replays a suspect.**
1. **Suspects.** At `webglcontextlost` the handler (moved from `engine.ts:18` to `app.ts`) writes one record to localStorage, then reloads: `vjw.lost = { ids, draft?, t }`. `ids`: the scenes on stage, plus the scene whose programs or targets were built in the last 10 s (a warm-up, a tile, a scene about to fade in). `draft`: the document of an unsaved draft among them.
2. **The boot plan** (`restorePlan`, pure). With a record: every stored suspect gets the `rework` mark (`library.ts:271`), a built-in too. The draft goes into a `parked` store (database `vjw-ai`, C11; the newest 5 are kept). The show then starts as a normal start, on the playlist. G stays closed. A notice names what was marked and parked.
3. **Two lines of `playlist()` need care.** The Rework view rotates marked scenes (`library.ts:189`), so the boot plan sets the view to All. The last fallback ignores marks (`library.ts:196`), so it gets the same filter while one unmarked built-in remains.
4. **Hand confirmation only.** A suspect plays again only when the user picks it in L, removes its mark, or opens the parked draft ("Open anyway"). No code path does it.
5. **The relay after a loss.** Relay writes (`push` today, `scene.put` later) are refused until the user confirms the notice: `error: "paused after a GPU loss"`. After that, a document equal to a parked one is still refused. So an AI's retry cannot cause the second loss by itself.
6. **A blocked context.** `main.tsx` asks the stage for its WebGL2 context first. Today's body moves behind a dynamic `import()` (the pattern of `main.tsx:9-10`). Null: no engine module loads, so `engine.ts:17,40` never run. The page shows a black stage and one line: "Graphics are blocked after GPU crashes. Reload the page (Cmd+R)." It tries a scratch canvas every 10 s and reloads when a context arrives.
7. **Caps (rev 2 of §5.3 `contract.limits`, §5.4 step 5).** `bufferBytes()` (pure, `fx/toy.ts`): RGBA16F 8 bytes per texel, RGBA32F 16, pairs counted, a node-sized buffer counted at the stage's draw size. Two limits. Size: each side of a sized buffer ≤ the GL texture limit (from `caps`). Memory: a scene's buffers ≤ 256 MB in total. ⚠️ Assumption, needs confirmation: the 256 MB should follow the hardware tiers of spec R13, which are not among this design's inputs (gap G11). One function, three callers: `live.ts` at create (the node fails as a compile error does, and the last good one keeps playing), `checkScene`, `contract.limits`. The skeptic's 2 GB case is refused before any allocation. It lands with `@buffer` in stage 1.

**What stays true.**
- Rules 1–5 remove the replay. They cannot stop two different crashing documents that a hand confirms one after the other. Then rule 6 holds a black stage with a notice until a human reloads. This is the floor without a shader sandbox (non-goal 12).
- The cost: a loss that the system caused also marks the scenes then on stage. The notice lists them; the user removes a mark in the Rework view. The counter of U5 shows how often it happens.

**Stage.** A new **stage S**, 2 coder steps: (1) rules 6, 1–4 and the sound check of gap G8; (2) rule 5 and the counter of U5. It replaces the "context loss" item of stage 9. It is merged before stage 3 starts (D9), because stage 3 adds `f32` state and user geometry.

**Tests.**
- **T-C3a** (Vitest): `restorePlan` for a record with a draft, a user scene and a built-in, with the view on Rework. The start scene and the playlist hold no suspect; the view is All; the draft is in `parked`.
- **T-C3b** (headless): `WEBGL_lose_context.loseContext()` while a draft plays in G. After the reload the stage draws a stored scene that is not a suspect, G is closed, `parked` holds the draft, and a relay `push` is refused.
- **T-C3c** (the lead, by hand, once; the skeptic's falsification): chrome://gpucrash twice with the app open. Pass: the notice shows, the console holds no exception, a hand reload brings the stage back.
- **T-C3d** (Vitest, stage 1): a toy with two `4096x4096` buffers (537 MB as RGBA16F pairs) is refused, and the message names the bytes.

**Gaps.** G8 stays (sound after a reload with no click). New G10: when Chromium's block ends without a user reload. Rule 6's retry is correct either way.


### C5 (HIGH) — accept

**Evidence.** As the skeptic's. Added: `library.ts:199-205` is the one `put` behind Save, Save as and Import (`library.ts:346-351`). `edit.ts:148-153`: a draft is in memory until it is saved.

**Change: rev 2 of §5.3, §5.5, §5.6. One invariant: no relay call changes or removes a stored document that a hand saved.**
1. **`SceneDoc.ai?: true`** (optional, so `v` stays 1; library data in the document, as `star` and `created` are). The relay's save sets it. Every hand path (Save, Save as, Import) stores the document without it. So it means: written by the relay, and not saved by hand since.
2. **The save target.** For a draft whose stored document has `ai`: its own id. For every other draft (a hand-made scene, an imported one, a built-in, a scene the user saved by hand after an AI): a new id, made once per draft, with the name `<name> (AI)`. `scene.save` writes the save target only and answers `id` and `created`. `as: 'new'` stays. No option overwrites a hand-saved document.
3. **The ring holds AI documents only.** It is keyed by the save target. It takes each `version.save`, and the document that an AI save replaces, which rule 2 makes an AI document. So 20 checkpoints evict 20 AI checkpoints. The user's last hand-saved document is the stored scene itself, outside every ring.
4. **`base` is required** on every new call that writes: `scene.put`, `scene.open`, `version.restore`, `version.save`, `scene.save`. A missing or stale `base` is refused with the current `rev`, and nothing changes. So an AI reads (`scene.get`) before it writes, and it sees a hand edit before it replaces one. `scene.open` is also refused while the draft holds unsaved hand edits. `push` keeps today's rule for old CLIs: no `base`, one undo step in the field (`Shader.tsx:118-127`).
5. **No relay call deletes, renames, stars or marks another scene.**
6. "The token reaches every room" stays (`ai-relay.mjs:10-11`). Under rules 1–5 a foreign caller can replace a draft (only with the current `rev`, and undoable) and add scenes (out of rotation, C10). It cannot change a stored hand-made scene.

**Tests (Vitest, stage 10).**
- **T-C5a** (the skeptic's scenario): `scene.open` S (hand-made), one `scene.save`, 20 `version.save`. S's stored document is byte-equal to before. The saved scene has a new id.
- **T-C5b**: a hand Save of an AI scene clears `ai`; the next relay save makes a new id.
- **T-C5c**: `scene.put` with a stale or missing `base` is refused, and the draft is unchanged. `scene.open` over unsaved hand edits is refused.

### C6 (MED) — accept

**Change: the alpha rule (rev 2 of §2.3, RA7, RA13).** In a post scene a node output holds colour ≥ 0 and alpha in 0..1.

(a) Float accumulation.
- A geometry pass adds colour and keeps the destination's alpha: `blendFuncSeparate(ONE, ONE, ZERO, ONE)`.
- A native's `f.hdr` path ends with alpha 1, as its composite does today (`particles.ts:140`).
- The composite programs clamp what they sample: `max(rgb, 0)`, `clamp(a, 0, 1)`. This is the one place every layer passes. For an RGBA8 source it is the identity, so legacy bytes do not change (T-A7 proves it).
- The finish applies `max(c, 0)` before the curve, next to the NaN / Inf guard (RA13). PBR Neutral never gets a negative input.

(b) Which channel `mask` reads: alpha.
- A toy keeps forcing alpha 1 (`glsl.ts:63`, A1's pin).
- New option `// @image alpha`: the image pass keeps the alpha its code wrote, as straight alpha. The rule of `gl/scene.ts:19-24` applies: the layer is off the fast path, and the normal composite premultiplies it.
- `checkScene` warns when the generator of a `mask` layer always writes alpha 1: "this mask hides nothing".
- Layer opacity fades the mask toward no mask.

**Tests.**
- **T-C6a** (stage 2 step 2, headless; the skeptic's falsification a): an `f.hdr` particles layer off the fast path over a lit layer. A FLOAT `readPixels` of `hdr` holds no value below 0 and no alpha above 1.
- **T-C6b** (stage 4; falsification b): a toy matte with `// @image alpha` and `fragColor = vec4(0.)` under blend `mask` hides the layers below it.


### C7 (MED) — accept, with one difference from the recommended change

**Evidence.** My grep of `web/src` and `web/public` confirms the count: 12 lines in 7 transition files. Their words are `color`, `param` and `range`. No line holds a directive keyword.

**Change: rev 2 of §2.3 (L123) and RA4.**
1. A directive is a line whose text is `// @`, a directive keyword and valid arguments. The keywords: `common`, `image`, `buffer`, `points`, `lines`, `channel0`–`channel3`.
2. A line with a keyword and bad arguments (`// @buffer E`), or with a word one edit away from a keyword (`// @bufer A`), is a comment. It gives a **warning** with its line and the nearest valid form.
3. Any other `// @word` line is a comment. No issue.
4. Warnings show in G's list and in every relay answer (`push`, `scene.check`, `scene.put`).

**The difference.** The skeptic makes a near-miss an error. An error would stop a stored toy that holds a comment such as `// @point light`: the same break the finding names (§1 L32). A warning keeps that toy's bytes, and RA4 is still met: a typo gives a message.

**Residual.** A stored toy that holds a complete, valid directive line changes meaning. No such line exists in our files.

**T-C7** (Vitest, stage 1 step 1; the skeptic's falsification): `splitToy` over a `mainImage` toy that holds the 12 lines gives 0 issues and today's def. `// @bufer A` and `// @buffer E` give one warning each and no pass.

### C8 (MED) — accept

**(a) `below` on the bottom layer** (rev 2 of §2.4 "Channel defaults"). It is the engine's 1×1 black texture (`live.ts:99`), with a warning.

**Correction.** The layer does not need to leave the fast path. A feedback loop exists only when a pass samples the texture it draws into. With black bound, the fast path's `dst = acc` (`live.ts:546`) is legal. On every other layer `below` is `acc` or `hdr`, and the nodes draw into `tmp`, `tmpF` or `small`: `acc` is a destination only when `direct`, and `direct` needs layer 0 (`live.ts:536,546`).

**(b) Named links** (rev 2 of §2.4 link row, §2.5 `ChannelSrc`, A6).
- `LayerDoc.name?: string`: optional, 1–32 characters of `a-z`, `0-9`, `_`, `-`.
- The link line is `// @channelN layer:<name>`. `layerN` is dropped before it ships. `ChannelSrc` holds `` `layer:${string}` `` in its place.
- At render the link resolves to the layer of that name below the consumer. None: black and a warning.
- `checkScene`: an error for a missing name, a name that is not below the consumer, or a name used twice.
- The panel's `addLayer`, `removeLayer` and `moveLayer` (`live.ts:46`) rewrite no code.

**Tests (stage 4).**
- **T-C8a** (headless): a post scene whose layer 0 toy has `// @channel0 below`. `gl.getError()` is `NO_ERROR` and the stage keeps drawing.
- **T-C8b** (Vitest; the skeptic's falsification): after `addLayer` and `moveLayer`, a toy that reads `layer:arch` resolves to the same layer document. Moved above the consumer, it resolves to none, with one warning.

### C9 (MED) — accept

**Evidence.** `live.ts:514`: every bound input of a frame passes the same `f.time` to `flashGate` (`post.ts:50-62`). The comment at `live.ts:79-82` calls per-input counting "stricter, harmless": a simplification, not the rule.

**Change: one frame, one slot (rev 2 of §7; `flashGate`).** An onset in a frame that already holds an allowed onset (the newest entry of `onsets` equals `t`) is allowed and spends no slot. This is the skeptic's first option.
- Why it is the gate's own rule: the gate counts luma steps of the stage. Two inputs that rise in one frame make one step.
- The cap does not change: 3 allowed frames in any second.
- No wider time window is used. Onsets in adjacent frames are separate steps.
- Guide rule: ⚡ inputs that fire together use one binding (the same source and smoothing), so they rise in the same frame.

**Stage.** Stage 6 step 1, before `post.hit` exists.

**Gates.**
- **T-C9** (Vitest; the skeptic's falsification): two `FlashState`s on one array, a 2 Hz kick for 10 s. Both are allowed on all 20 kicks. At 4 Hz at most 3 frames are allowed in any second.
- An H2 run on every built-in with two or more ⚡ inputs.
- Fallback if H2 fails: revert the line and allow one ⚡ per post scene, checked by `checkScene`.

**Planner note.** `audio/history.ts:10` counts `flashOnsets`. After the change it counts frames, not inputs.


### C10 (MED) — accept

**Evidence.** `library.ts:185-190`, as the skeptic's. It closes gap G6: an unstarred scene rotates under groups Ours and Mine.

**Change (rev 2 of §5.5 "Save").** The relay's save sets the existing `rework` mark on the saved id (`library.ts:271`). The scene is named, listed and exported, and it plays on a hand pick. It rotates only after the user removes the mark, or picks the Rework view. The answer carries `rotation: false` and the reason. A scene over the budget line is saved the same way, with the warning. `star: false` stays.

**T-C10** (Vitest, stage 10; the skeptic's falsification): `playlist()` for view All with groups All, Ours and Mine holds no relay-saved scene.

### C11 (MED) — accept

**Change (rev 2 of §5.5 "Versions").** `vjw` stays at version 1; `library.ts:369-370` is not touched. A second database `vjw-ai`, version 1, is created whole at first use with two stores: `ring` (key `[id, n]`) and `parked` (C3). Stage S creates both, so stage 10 needs no upgrade. Rule for later: a new store goes into a new database, never a version bump. An older build never opens `vjw-ai`.

**T-C11** (headless, stage S): with `vjw-ai` present, `indexedDB.open('vjw', 1)` succeeds and the library lists the user's scenes.

### C12 (MED) — accept

**Evidence.** `live.ts:408-410` with `engine.ts:104`: a pass with a declared size is fitted to that size at every resize, and `fit` returns at once when the size is unchanged. So a sized buffer is never resampled.

**Change (rev 2 of §2.3 and of §9 "Levers for points").**
- `f32` needs a size: `// @buffer A 512x512 f32`. Without one the line is a warning and no buffer (C7 rule 2).
- A node-sized RGBA16F buffer keeps the persistent resample. That is right for image-space state: trails, reaction-diffusion.
- The adaptive point count (stage 9) is restated. It draws every m-th id, passes the full `count` to the code and multiplies the light by m. So a lattice keeps its shape, and the step adds no luma step. It never applies to a pass that reads a buffer of its node.

**T-C12** (headless, stage 3 gate; the skeptic's falsification): a `256x256 f32` buffer whose pass copies its own last frame. One forced governor step. A FLOAT `readPixels` of the buffer before and after is equal, texel by texel.

### LOW L1–L8 — all accepted, for the planner
- **L1.** `scene.check` and `scene.put` compile through `programAsync` only (`engine.ts:64-68`): stage 10 step 1, after stage 9 builds that path for the editor. One wait for the relay and the dev channel (`ai-relay.mjs:50`, `vite.config.ts:87`). After a timeout the skill reads `scene.get` for `rev`.
- **L2.** "One redeploy" means the relay file and one nginx line (`deploy/README.md:57`). The editor measures its answer before it sends it; above `RESULT_MAX` (`ai-relay.mjs:19`) it answers `error: "the answer is too large"`.
- **L3.** `vite.config.ts:89` builds `{ ...data, id, what }`, as the relay does.
- **L4.** A node without an image pass clears its output to (0, 0, 0, 1) before its first geometry pass. This holds on the fast path and in `lim.raw`. Stage 3.
- **L5.** No encode follows the curve. The finish maps display-referred values to display-referred values, as the composite holds them today. A stage 2 test pins it: a legacy layer with a peak below .76 changes by no more than the toe offset (.04).
- **L6.** RA7 is widened. In a post scene `multiply` clamps its source to 0..1 in the composite shader. `difference` runs through `compositeDst` with clamped operands, as `screen` and `dodge` do. Stage 2 step 2.
- **L7.** `NodePath` (`edit.ts:9`) gains a `post` kind. `Live.set`, `glide`, undo, presets and MIDI follow it. This is its own step: stage 2 has 5 steps, not 4.
- **L8.** The R8 row of §2.8 is reworded. Three of R8's modes are sections of one code. "Composite scene" is the layer stack: G edits it through the layer target, E through the panel.

### Research gaps, rev 2
- **G6: closed** by the skeptic's read of `library.ts:187-189`.
- **G10 (new).** Chromium's block rule after GPU-process losses: its counts, its window, and whether it ends without a user reload. Who: the skeptic or the researcher, at the stage S plan. It blocks nothing.
- **G11 (new).** The GPU memory of each hardware tier (spec R13), for the 256 MB cap. Who: the researcher, before stage 1 step 2.


### Stage order, rev 2 of §8

Only the changes are listed. A stage that is not named keeps its text.

| Stage | Change | Coder steps |
|---|---|---|
| 0 | M0 splits into M0a (Cosmic Portal alone) and M0b (the stand-in at three counts). The lead confirms D3 and D8 before the stage 2 plan. | – |
| 1 | The directive rule (C7) and `bufferBytes()` in step 1. The memory cap at create (C3) in step 2. Warnings in G's list in step 3. | 3 (as before) |
| 2 | Five steps, listed below. `portal.ts` joins. The showcase is a twin. | 5 (was 4) |
| **S (new)** | The safety stage (C3, C11). Merged before stage 3 starts. | 2 |
| 3 | The geometry blend rule (C6a). The clear rule (L4). `f32` needs a size (C12). | 4 (as before) |
| 4 | `LayerDoc.name` and `layer:<name>` in place of `layerN` (C8b). `below` on the bottom layer (C8a). `mask` reads alpha; `// @image alpha` (C6b). | 3–4 (as before) |
| 6 | Step 1 is "one frame, one slot" in `flashGate` (C9), before `post.hit`. | 3 (was 2) |
| 7 | The buffer preview is the node's output pass (C4). | 3–4 (as before) |
| 8 | `checkScene` also holds the memory cap, the link names, the mask warning and the directive warnings. `SceneDoc.ai` and `LayerDoc.name` join the frozen contract. | 2 (as before) |
| 9 | The context-loss item moves to stage S. The adaptive count is the stride rule (C12). | 4 (was 4–5) |
| 10 | The save target and `ai`; `base` on every new call that writes (C5). The `rework` mark on save (C10). The ring in `vjw-ai` (C11). The limits in `contract` (C3). `still` off the stage (C4). L1, L2, L3. | 5 (was 4–5) |

**Stage 2 in steps (rev 2).**
1. `gl/finish.ts`, bloom v2, `gl/caps.ts`; the M1 harness with five deltas.
2. `doc.ts` `post`; `gl/live.ts`: `hdr`, `tmpF`, float `small`, the composite clamp (C6a), RA7 widened (L6), the scene limiter, tile targets. Tests: T-C2, T-C6a, T-A7, the L5 pin.
3. `f.hdr` in `particles.ts`, `points.ts`, `creatures.ts` and `portal.ts`. Each path ends with alpha 1.
4. The twin built-in and the stand-in gate scene.
5. The Look block in E and the `post` path kind (L7).

Then the lead's gates: H2, the M1 line, M3. Then the user's before / after stills (S3).

**Stage S in steps.**
1. `main.tsx`: the null-context path with its notice and retry. `app.ts`: the loss record and the reload. `restorePlan`, the marks, the view rule, the two `playlist()` lines. The `vjw-ai` database with `ring` and `parked`. The G8 sound check. Tests: T-C3a, T-C3b, T-C3c, T-C11.
2. The relay pause and the refusal of a parked document, on `push`. The loss counter of U5.

**What stage 10 needs (rev 2).** As before, plus stage S: the `vjw-ai` database, the relay pause and the parked store.

**Lanes (rev 2).** Stage 1 ‖ stage 2, as before; their `live.ts` steps (1.2 and 2.2) are never in flight together. Stage S touches `main.tsx`, `app.ts`, `engine.ts:18` and `library.ts`, and no `live.ts`: it can run beside stage 2's steps 3–5. Two agents at most at any time (the user's rule).

**Effort (rev 2 of §2.12).** Variant A stays L. Rev 2 adds 4 coder steps: one in stage 2, two in stage S, one in stage 6.

### New tests and gates, in one list
| Kind | Ids | Where |
|---|---|---|
| Measurements (the lead) | M0a, M0b | before the stage 2 plan |
| Measurements (the lead) | M1 with five deltas; the M1 line; M3 | the stage 2 gate |
| Measurement (the lead) | M2: the measured point ceiling | after stage 4 |
| Vitest | T-C7; T-C3d | stage 1 |
| Headless and Vitest | T-C2, T-C6a, T-A7, the L5 pin | stage 2 step 2 |
| Vitest, headless, by hand | T-C3a, T-C3b, T-C3c; T-C11 | stage S |
| Headless | T-C12 | stage 3 |
| Headless and Vitest | T-C8a, T-C8b, T-C6b | stage 4 |
| Vitest and H2 | T-C9; H2 on every built-in with two or more ⚡ inputs | stage 6 step 1 |
| H2 | T-C4 | stage 7 |
| Vitest | T-C5a, T-C5b, T-C5c; T-C10 | stage 10 |

The test-architect turns this list into the matrix after the lead's pick.


### For the recheck: C1–C5 against evidence
| ID | Rev 2 text | Evidence in code | Test or measurement |
|---|---|---|---|
| C1 | C1 rules 1–6 | `portal.ts:19-22,343-346`; `particles.ts:7-8`; `library.ts:189` | M0a, M0b; the M1 line; M2 |
| C2 | the target table | `live.ts:293,533,536,546`; `engine.ts:120,242-243` | T-C2; T-A7; M1's fifth delta |
| C3 | C3 rules 1–7 | `engine.ts:17-18,40`; `main.tsx:3,9-10`; `edit.ts:148-153`; `library.ts:189,196,271` | T-C3a, T-C3b, T-C3c, T-C3d |
| C4 | the two new rows of §7 | `engine.ts:19-35`; `Shader.tsx:96`; `live.ts:189-205` | T-C4 |
| C5 | C5 rules 1–6 | `library.ts:199-205,346-351`; `edit.ts:148-153`; `Shader.tsx:118-127` | T-C5a, T-C5b, T-C5c |

**Open before the recheck.** M0a and M0b are not run. They need no code: one P-harness run each, by the lead. The skeptic's table asks for M0's numbers under C1. The rules of C1 do not depend on them; the stage 2 plan does.

### Decision needed (rev 2 of §13)
The lead picks; these are technical gates. The user's gates stay the creative stills: the twin showcase before and after `post` (S3), and the done-criterion scene (S7).

| # | Pick | Options | Designer's pick |
|---|---|---|---|
| D1 | The variant | A, B, C | **A.** The skeptic agrees (its §2 and §3) |
| D2 | Lanes | Stage 1 ‖ stage 2; or strictly the user's order | Two lanes. Stage S runs beside stage 2's steps 3–5 |
| D3 | The budget line for post scenes | Keep 5.0 ms; or a separate line | **Keep 5.0 ms** for every starred scene. Above it: L-class. Decided now, not from M1 (C1) |
| D4 | The stage 2 showcase | Cosmic Portal; a copy of `builtin:particles` | **Cosmic Portal, as a twin.** It replaces the original only after H2, the M1 line and the user's ok (C1) |
| D5 | Versions | The ring; library copies | **The ring, in the `vjw-ai` database**, AI documents only. `vjw` stays at version 1 (C5, C11) |
| D6 | Context loss | A reload; an in-place restore (L) | **A reload to a normal start.** Suspects are marked and parked, relay writes pause, a blocked context shows a notice on a black stage (C3) |
| D7 | Layer limit | 8; keep 4 | 8 |
| D8 (new) | The done criterion's point count | The measured ceiling; a fixed promise | **The measured ceiling (M2).** "Hundreds of thousands" is a stretch, not a promise (the lead's guidance) |
| D9 (new) | Where stage S goes | Before stage 3; before everything; inside stage 9 | **Before stage 3** |
| D10 (new) | AI saves and the autopilot | The `rework` mark; rotate when under the line | **The `rework` mark** (C10) |
| D11 (new) | What an AI save may write | AI documents only, else a new scene; or in place, with a kept hand copy | **AI documents only** (C5) |
| D12 (new) | The shared flash budget | One frame, one slot; or one ⚡ per post scene | **One frame, one slot**, behind the H2 run (C9) |
| D13 (new) | The buffer memory cap | 256 MB per scene; or a number per hardware tier (R13) | 256 MB until gap G11 is answered (C3) |
| D14 (new) | Two gate numbers | The M1 line's margin (+0.5 ms); M3's line (10 % of frames) | As proposed. The lead may move either before the stage 2 plan |

**No waiver is asked.** Every HIGH is answered by a design change. None is argued away.

### Recommendation (rev 2 of §14)
Pick **Variant A** with the rev 2 changes. Order of work: M0a and M0b now (no code); then stage 1 and stage 2 in two lanes; then stage S before stage 3. The point count of the done criterion is the measured ceiling. The showcase is a twin of Cosmic Portal until it passes its gates.

### STATE entry
SKEPTIC RESPONSE written, GPU engine → `agents/system-designer/design_gpu_engine_2026-12-04.resp1.md` … `.resp9.md` (9 parts, append in order): 12/12 findings accepted as rev 2, none rebutted; new stage S (safety, 2 steps, before stage 3); stage 2 = 5 steps with a Cosmic Portal twin; decisions D1–D14.
Key rules: the app never replays a suspect (`rework` mark, parked draft, relay pause, null-context notice); post-scene float targets named; an AI save writes AI documents only (`SceneDoc.ai`, ring in `vjw-ai`) and is `rework`-marked; named layer links; one frame = one flash slot.
Next: the lead runs M0a / M0b (no code) and picks D1–D14; then the skeptic rechecks C1–C5.


## R13 addendum (profiles deferred)

2026-12-05, system-designer. **Rev 3**: it wins over rev 2. Sources: the user's two scope changes of 2026-12-05, the recheck §4.2, M0 (`scratchpad/m0/`).

1. **R13 is deferred to the backlog.** No profile, detection, switch or per-profile value. C13 is closed by de-scoping.
2. **No ms line gates any stage.** Withdrawn: the 5.0 ms gate (C1 rule 2, D3), the M1 line (C1 rule 6), D14, the L-class rule for content over the budget, the relay's over-the-line warning. A star is a creative choice. The twin showcase replaces the original after H2 and the user's ok.
3. **Frame time is measured and reported in each stage's evidence, never as pass or fail.** M0–M3 stay as reports. D8: the user approves the point count; the report states each count tried and its cost. "Hundreds of thousands" stays a stretch, not a promise.
4. **Optimisation is a later epic, with R13.** Moved there: the §9 levers, the adaptive point count (C12's stride), stage 9's budget tuning. Stage 9 keeps the regression run, the `caps` fallbacks, toy program eviction and the async compile (stage 10 needs it).
5. **Gates that stay:** the flash gate (≤ 3 luma steps > .10 per second, I-FL1; H2 per stage); backward compatibility (the pin tests); stage S (never replay a suspect); the AI-save rules; lint, typecheck, tests.
6. **D3, D8, D14: report only. D13: the 256 MB cap stays as a safety limit** (a black layer is better than a GPU crash). Condition 5 of the recheck: `resize()` re-checks the cap, and a node over it fails as at create.

**C14, the protocol (report only).** Reference: `scratchpad/m0/m0.mjs:1-17`.
- A run records the renderer string, quality mode, drawn size, GL timer, and the clock class per block (same-session reference scene).
- An arm reports billed p50 / p95, late frames and the governor's lowest scale. No timer samples: UNKNOWN.
- Bills compare only within one clock class and drawn size. A bill is not frame occupancy: M0b billed 21.8–23.9 ms p95 with 0 late frames in 2400.

**C15.** The audit of starred scenes is a report (scene, billed p95, clock class, late frames). It unstars nothing.

**C16.** Stage S rule 1, rev 3: a loss marks the scenes on stage plus at most one user scene in flight (its create or `warm()` compile is unfinished; `warm()` compiles user toys one at a time). A warm-up never marks a built-in def; the next boot skips the compile-all once. The 10 s window is dropped. T-C3a gets a record written during `warm()`.

### STATE entry
R13 NOTE (rev 3) → `agents/system-designer/design_gpu_engine_2026-12-04.r13.md`: profiles deferred (C13 closed by de-scoping); no ms gate in this epic, frame time report-only (C14 protocol); the 256 MB cap stays.
Gates left: flash (H2), back-compat pins, stage S, AI-save rules, lint / typecheck / tests. C15 = report; C16 = marks ≤ on stage + 1.
Next: planner, stage 1. Optimisation + R13 = a later epic.
