# Design: hardware profiles Mac Light / PC Full (spec R13)

2026-12-13, system-designer, rev 1. Branch `dev` at `0d50fcc` (the brief: `d8373f2+`). Closes skeptic C13 (five rules); restates C14 and C15.
Terms: **canvas** = the stage's pixel size (the display and the recorder get it). **Draw size** = canvas × scale = the shots' size. **Scale range** = the governor's `[min, max]`.

## TL;DR
- A profile is one stored word, `light` or `full`. It sets the governor's scale range: Mac Light .5–.75, PC Full .6–1. Documents, stars and caps do not depend on it.
- The 60A canvas becomes "at most Full HD's pixel count". Today 60A draws 960×540 on a Full HD output, on either machine.
- Detection reads the GPU's renderer string once. An allow-listed desktop GPU gets Full, anything else gets Light. The result is stored. One badge button switches it.
- One memory cap for every profile. `checkScene` judges it at a fixed 1920×1080. The switch never moves it.
- Recommended: Variant A (resolution only, effort S). Evidence: emerald-gate bills 16.6 ms at scale 1 and 6.2 ms at scale .6; 65 536 against 262 144 points changes the bill by 2 %.

## Freshness
| Input | Used for |
|---|---|
| `thoughts/spec_gpu_engine.md` L53-58 (R13) | scope, the two profiles, Full HD, the show machines |
| `agents/architecture-skeptic/skeptic_gpu_engine_2026-12-05.md` L113-115 (C13, C14, C15), L119-121 (§4.3) | the five rules, the protocol, the benchmark warning |
| `agents/system-designer/design_gpu_engine_2026-12-04.md` L782 (rule 7), L904-911 (C12 stride), L1028-1051 (rev 3) | the cap, the stride rule, "no ms gate" |
| `agents/backlog.md` L36 (resolution per machine), L66-67, L75 (optimisation seeds) | the user's .75 and 1, `HW_PERFORMANCE`, the first-draw stall |
| `scratchpad/gpu-engine/evidence-9.3/counts.json`, `governed.json`; `scratchpad/m0/m0.mjs:1-17`; `scratchpad/gpu-engine/report.mjs`, `pin.mjs:56-58` | the numbers, the protocol's harness |
| Code at `0d50fcc`, cited as F1–F12 | every fact below |
| Web, pattern only: MDN `WEBGL_debug_renderer_info`; ANGLE's string form `ANGLE (Vendor, Renderer, Version)` | the detection input |

Path drift against the brief: the governor is `web/src/quality.ts` (not `gl/`); stars are `library.ts:126-131, 183-189`; rotation is `library.ts:208-222`; the bake is `vite.config.ts:160-172`. `agents/STATE.md` HEAD read (L1-60).

## Constraints
- Spec R13 (L53-58): two profiles, Mac Light and PC Full; capability detection plus a measured profile; auto-detected at start, switchable by hand; output Full HD, one screen plus a projector; machines: the M4 MacBook, a Windows PC with a GTX 1070 or an RTX 3060.
- Rev 3 (design L1033-1037): no ms line gates a stage or a star; frame time is reported; the 256 MB cap stays as a safety limit; the flash gate and the pin tests stay.
- Skeptic C13: all five rules stated, or C13 stays open. C14: every number carries its protocol. C15: a report.
- Non-goals: no server, no new dependency (spec §6: nothing to record), no per-scene tuning UI, no scene optimisation (a later epic, backlog L66).
- Brief: the smallest design that lets one scene play well on both machines; runtime scaling before per-profile document fields; reuse the governor, `caps`, `res` and backlog L36.

## Facts the design stands on
- **F1 Governor.** One instance with defaults (`app.ts:183`). Range .6–1; ×.85 after more than 3 late frames in 2 s while the median JS time is under 10 ms; ×1.1 after 10 calm seconds (`quality.ts:34-36, 85-104`). It starts at `max` (`quality.ts:61, 107`), takes `Partial<GovernorOpts>` (`quality.ts:40-41`), has no ms target, acts only in 60A (`app.ts:473`) and is not reset at a scene cut (only at `app.ts:331`).
- **F2 Canvas.** 60A = half the base per side; 60F and 30 = the base; base = CSS size × DPR (`quality.ts:129-134`, `app.ts:191-193`). So a Full HD output draws 960×540 in 60A. The M4 panel draws 1728×1118 (skeptic C14).
- **F3 Scale.** `setOutput(w, h, scale)` sets the canvas and fits shots and temps to canvas × scale (`engine.ts:173-177`). Bloom v2's 4 levels are sized from their source (`bloom.ts:95, 108`). A point sprite's size follows `iResolution.y` and keeps its light (`glsl.ts:62-64`). So post and sprite fill shrink with the scale.
- **F4 Mode.** `vjw.quality` lives in localStorage; only `app.ts` reads and writes it (`app.ts:44, 184-185, 327-334`). Q is ignored during REC (`app.ts:328`). The badge: `ui/Overlay.tsx:345-348`, `quality.ts:124-127`.
- **F5 Caps.** `BUFFER_BYTES_MAX` (256 MiB per node) and `POINTS_MAX` (2^20) are constants (`fx/toy.ts:26-29`). Readers: create (`gl/live.ts:185-186`), resize (`gl/live.ts:658-665`, black while over), `checkScene` (`check.ts:81-82`), `contract.limits` (`contract.ts:81`).
- **F6 `checkScene`'s size is live.** `appKnown().size = shotSize()` (`library.ts:119-121`, `gl/engine.ts:126`). It changes with the window, the mode and the governor. Its only readers are `check.ts:81-82` and `contract.ts:81`.
- **F7 Stars.** One boolean per scene: the user's, else the build's baked default, else the built-in's own (`library.ts:126-131, 183-189`). The bake: `web/scene-marks.json` → `__VJW_MARKS__` (`vite.config.ts:160-172`, `library.ts:471`). The mirror file holds marks, stars, presets, MIDI and sets (`library.ts:163-167`), not the quality mode. `playlist()` reads no cost (`library.ts:208-222`).
- **F8 Layer `res`.** A document field, .25–1 (`doc.ts:104`), live in the panel (`ui/Panel.tsx:486`, `gl/live.ts:883, 897`).
- **F9 Detection.** None in the app. `camprobe.ts:104-105` and `report.mjs:98-99` read `UNMASKED_RENDERER_WEBGL`. `caps` is read once (`gl/caps.ts:93`), and the contract sends it whole (`contract.ts:86`).
- **F10 Evidence 9.3** (M4, 1728×1118, under outside load: an upper bound). Scale 1: billed p50 16.6 / p95 19.2 ms, 59.9 fps, 1 late frame of 479 (`counts.json` ab.full). Scale .6: p50 6.24 / p95 9.32 ms (`governed.json` ab.full.any). 65 536 points: p50 16.25 ms; 524 288 points: 17.76 ms (`counts.json`). The governed pass: 44 late of 351, JS p95 32 ms (`governed.json` cost).
- **F11 Harnesses.** PIN runs 60-full at 1920×1080, DPR 1 (`pin.mjs:56-58`). `report.mjs` records renderer, timer, canvas, mode, DPR, draw size and a clock-class arm (`report.mjs:9-12, 94-112`); `FULL=1` is 60-full at 1920×1080 (`report.mjs:13, 77-78`).
- **F12 `HW_PERFORMANCE`** is always 1 (`fx/toydef.ts:16`). One shader reads it (`editor/shaders/menger-sponge.glsl:21`).

## Rules common to every variant
Rules 1, 4 and 5 are the same in A, B and C. Rules 2 and 3 differ: see each variant. The recommended answers are Variant A's.

### Rule 1 — detection (C13 rule 1)
1. Input: the renderer string (`UNMASKED_RENDERER_WEBGL`, else `RENDERER`, else empty), read once beside `caps`. It stays out of `Caps`, because the contract sends `caps` to a remote AI (F9).
2. `profileOf(renderer)` is pure. It returns `full` only when the string names an allow-listed GPU family. Seed: `GeForce RTX` and `GeForce GTX 1xxx` (spec L57). Any other string, a masked string, a missing extension or a software renderer gives `light`. So unknown hardware gets Mac Light.
3. At the first start the app writes the result to `localStorage['vjw.profile']`. Every later start reads the key and does not detect. So one machine keeps one profile, also across builds that change the allow-list.
4. The manual switch flips the key. A hand pick is stored the same way and stays.
5. The key is machine-local. `app.ts` owns it as it owns `vjw.quality` (F4). It never enters the mirror file, the bake, an export or a document (F7).
6. No start-up benchmark: the M4's clock state swings ×1.57, so two starts could pick two profiles (skeptic L120).

⚠️ Assumption, needs confirmation: Chrome's strings carry the model name in the form `ANGLE (Vendor, Renderer, Version)` (web, pattern only). Gap G1.

### Rule 4 — the cap for a scene that can be starred, exported or baked (C13 rule 4)
1. One cap on every profile: `BUFFER_BYTES_MAX` and `POINTS_MAX`, unchanged (F5). PC Full has no larger cap.
2. `checkScene` judges at the reference draw size 1920×1080 on every machine, window, mode and profile: `appKnown().size` becomes that constant (F6). `contract.limits.drawSize` reports it (`contract.test.ts:38` already expects it).
3. `create` and `resize` keep judging at the actual draw size, with the same constant (F5).
4. Result: a scene that passes `checkScene` creates on both profiles at every draw size of at most 2 073 600 px. Under the canvas rule that is every 60A draw size. So a starred, exported, AI-saved or baked scene never goes black on the projector because of the cap.
5. Arithmetic: a node's four node-sized RGBA16F pairs need 4 × 16 × 1920 × 1080 bytes = 127 MiB of the 256 (`fx/toy.ts:123-129`).
6. Unchanged: 60F or 30 on a canvas above Full HD's pixel count (the M4 panel at 3456×2236) can put a node over the cap. It draws black with one warning (`gl/live.ts:662-665`). Those modes are a hand choice outside the profile.

⚠️ Assumption, needs confirmation: the code's cap is per node (`fx/toy.ts:26`), while design L782 says per scene. This design keeps the code's rule. Gap G5.

### Rule 5 — the manual switch and the cap (C13 rule 5)
The switch changes the scale range and nothing else. It never moves a cap or the reference size. Light → Full on the M4 raises the draw size to at most the canvas, a size `checkScene` already judged. So the crash path of skeptic L119 does not exist.

### The canvas rule (folds in backlog L36)
- 60A canvas = the base, scaled down to at most 2 073 600 px (Full HD's count), aspect kept, sides even. 60F and 30 keep today's rule and ignore the profile.
- Why: without it a profile scales a 960×540 canvas on the show output (F2).

| Display (base) | 60A canvas today | 60A canvas new | Light draw size (.5–.75) | Full draw size (.6–1) |
|---|---|---|---|---|
| Full HD output, any DPR (1920×1080) | 960×540 | 1920×1080 | 960×540 … 1440×810 | 1152×648 … 1920×1080 |
| M4 panel (3456×2236) | 1728×1118 | 1790×1158 | 895×579 … 1343×869 | 1074×695 … 1790×1158 |

- Backlog L36 asks for a scene's `res` live in the UI (it exists, F8) and a per-machine multiplier (.75 on the Mac, 1 on Windows: this rule plus the scale range). The item closes with this epic.

### C14 — the measurement protocol (report only)
Harness: `scratchpad/gpu-engine/report.mjs` (F11), plus one recorded field (`profile`) and one arm.
1. Reference arm: 60-full, a 1920×1080 CSS viewport at DPR 1. Draw size 1920×1080, scale pinned at 1. It reports billed p50 / p95 and late frames. Void unless the lowest scale is 1 (`m0.mjs:6`).
2. Profile arm: 60A with `vjw.profile` set by the harness. It reports the settled scale, the lowest scale, late frames and fps.
3. Each block records: the renderer string, profile, mode, canvas, draw size, DPR, the GL timer and its sample count, the refresh median, and on the M4 the clock class from the same-session reference scene (`report.mjs:9-12, 94`).
4. A block counts only when the refresh median is 16.7 ± .3 ms (a 60 Hz output), JS p95 is under 10 ms (an idle machine) and the timer has samples. Else UNKNOWN. Bills compare within one clock class and one draw size (design L1042).
5. Machines: the M4 (lead) and the GTX 1070 / RTX 3060 PC (the user's run). The 9.3 numbers are an upper bound, not a baseline: the governed passes ran with JS p95 30–50 ms, and no block records the clock class (F10).
6. The run confirms or changes the table values of rule 2. It passes or fails nothing.

**C15.** The audit of starred scenes is the profile arm over the starred built-ins, per machine: scene, settled scale, late frames, clock class. It unstars nothing (design L1044).

### One control, and the AI contract
- UI: the status badge reads `Light · 60A · 0.75× · 0 drops` (`quality.ts:124-127`). The profile word is a button in the status group (`ui/Overlay.tsx:345-348`): one click flips the profile. Key: Shift+Q (⚠️ Assumption, needs confirmation: free). Ignored during REC, as Q is (F4). A flip stores the key and resets the governor to the new range. The canvas does not change.
- AI: a document has no profile field, so an AI-authored scene reports no profile. `contract.limits` gains `profile` and `scale: [min, max]` of the machine that previews. Every validity limit (`bufferBytes`, `points`, `layers`, `drawSize`) is the same on both profiles, so a scene saved on one machine is valid on the other. The guide gets one rule: `stats.scale` at `limits.scale[0]` with late frames (`editor/Shader.tsx:756-763`) means "too heavy for this profile". No save is gated on it (rev 3).

## Variant A — the profile is a scale range (the simplest)
**Summary.** Rule 2: only the governor's scale range follows the profile. Rule 3: a star has one meaning.

**Rule 2 — which values follow the profile, and where they live (C13 rule 2).**

| Value | Mac Light | PC Full | Where it lives |
|---|---|---|---|
| Scale range `[min, max]` | .5–.75 | .6–1 (today's) | one table in `quality.ts` |
| Point counts, layer `res`, post inputs, caps, stars | the document's, unchanged | the same | the document and constants |

- .75 and 1 are the user's numbers (backlog L36). Light's floor .5 is 960×540 on a Full HD output: today's 60A draw size there at scale 1 (F2).
- Post and sprite fill follow the draw size (F3). So "cheaper post" holds with no post setting.
- Point counts stay. F10: a quarter of the points changes the bill by 2 %; scale .6 changes it by 62 %.
- The governor has no ms target and gets none (rev 3). It starts at the range's `max` (F1).
- ⚠️ Estimate, not a measurement (linear in pixels through F10's two points): emerald-gate on the M4 bills about 10 / 13 ms p50 / p95 at Light's ceiling and about 5 / 8 ms at its floor.

**Rule 3 — a star across profiles (C13 rule 3).** A star means "in the rotation" on every machine: one boolean, as today (F7). The profile never reads or writes it, and no cost gates it (rev 3). For a starred scene the profile guarantees two things: it creates (rule 4), and it plays inside the scale range. It does not promise 60 fps: a scene late at Light's floor shows in the drops counter and in the C15 report, and the user decides. Per-machine curation exists already: stars and marks live in each machine's localStorage, and the bake only sets a visitor's defaults (F7).

```mermaid
flowchart LR
  GPU["gl/caps.ts: renderer string"] -->|"first start only"| PO["quality.ts: profileOf()"]
  PO --> KEY[("localStorage vjw.profile")]
  BTN["Overlay badge button, Shift+Q"] -->|"flip"| KEY
  KEY --> APP["app.ts: profile"]
  APP -->|"reset(range)"| GOV["governor: scale inside min..max"]
  APP --> STORE["store.profile"]
  STORE --> BTN
  STORE --> LIM["contract.limits: profile, scale"]
  OUT["quality.ts: outputFor(), 60A canvas at most Full HD px"] --> SET["engine.setOutput(w, h, scale)"]
  GOV -->|"scale, 60A only"| SET
  SET --> TGT["shots + temps: layers, bloom chain, point sprites"]
  REF[["DRAW_REF 1920x1080 + BUFFER_BYTES_MAX, one for all"]] --> CHK["checkScene, contract.limits.drawSize"]
  REF -.->|"same constant, actual size"| CRE["live.ts create / resize"]
```

```mermaid
stateDiagram-v2
  [*] --> Stored: key holds light or full
  [*] --> Detect: no key
  Detect --> Stored: allow-list hit, write full
  Detect --> Stored: anything else, write light
  Stored --> Stored: hand switch (flip, write, governor.reset)
```

**Modules (no new file).**
- `web/src/quality.ts`: `Profile`, the table, `profileOf`, the 60A canvas rule in `outputFor`, the badge's word. Tests in `quality.test.ts`.
- `web/src/gl/caps.ts`: the renderer string, beside `caps`.
- `web/src/app.ts`: resolves the profile before `createGovernor`, owns the key, handles the switch.
- `web/src/store.ts`, `web/src/ui/Overlay.tsx`: `profile` in the snapshot; the badge button.
- `web/src/fx/toy.ts`, `web/src/library.ts`, `web/src/contract.ts`: the reference size constant; `appKnown().size`; `limits.profile` and `limits.scale`.
- Harness side: `report.mjs` records `profile`; 60A harnesses set `vjw.profile` in their init script.

**Contracts.**
```ts
// quality.ts
export type Profile = 'light' | 'full'
export const PROFILES: Record<Profile, Pick<GovernorOpts, 'min' | 'max'>>   // light .5–.75, full .6–1
export function profileOf(renderer: string): Profile                        // allow-list hit: 'full', else 'light'
export interface Governor { reset(range?: Pick<GovernorOpts, 'min' | 'max'>): void } // plus today's members
export function outputFor(mode: QualityMode, baseW: number, baseH: number)  // 60A: at most 1920 * 1080 px
// gl/caps.ts
export const renderer: string
// fx/toy.ts
export const DRAW_REF: readonly [1920, 1080]
// contract.ts: limits += { profile: Profile; scale: [min: number, max: number] }
```
**Reuse.** The governor, `setOutput`, the badge, the `vjw.quality` storage pattern, `report.mjs`. No dependency and no donor code.
**Leaves open.** A per-scene remembered scale (the governor is not reset at a cut, F1: a heavy scene leaves the next one soft for up to 50 s under Light); the point stride; `HW_PERFORMANCE`. Each is one more column in the same table. Electron runs the same Chromium path.
**Risks.**
1. The canvas rule moves every 60A draw size. A Full HD output goes from a 960×540 canvas to 1920×1080 (REC files too); a DPR-2 panel grows 7 %. Baselines taken in 60A move (gap G4). PIN runs 60-full and stays (F11).
2. Headless Chrome on the M4 detects Light. Every 60A harness sets `vjw.profile`, as it sets `vjw.quality` (`report.mjs:77`).
3. Light's floor is above today's lowest 60A draw size on a Full HD output (960×540 against 576×324). A machine weaker than the M4 loses that range. Mode 30 stays, and the floor is a table value.
4. The table values are unmeasured on both machines (gaps G2, G3).
5. The governor counts sporadic JS stalls as GPU-bound while the JS median is low (`quality.ts:101`; F10's governed pass). A profile does not fix that; a higher floor bounds it.
6. A stored profile goes stale after a GPU change or a first start on a software renderer. One click fixes it.

**Effort.** S: about 3 plan steps plus the C14 runs.

## Variant B — A plus run-time thinning
**Summary.** Rule 2 adds two profile values, still outside the document. Rule 3 as A.
- `stride` (Light 2, Full 1): a `// @points` or `// @lines` pass above 131 072 draws every m-th id, passes the full count to the code and multiplies the light by m. Never on a pass that reads a buffer of its node (design L911). A uniform, so the switch compiles nothing.
- `hw` (Light 0, Full 1): the value of `HW_PERFORMANCE` (F12). A compile-time define, so the switch recompiles every toy on stage (a first-draw stall up to 1.7 s, backlog L75).

**Modules.** A's, plus `fx/glsl.ts` (`pointMain`), `gl/geo.ts` (`drawGeo`), `gl/live.ts` (which passes thin), `fx/toydef.ts` (`hw`). **Contracts.** `PROFILES` rows gain `stride: 1 | 2` and `hw: 0 | 1`; `contract.limits` gains `stride`. **Reuse.** As A, plus the C12 stride rule.
**Meets.** R13's words "fewer points" literally. Rules 1, 4, 5 as common. **Leaves open.** As A, less the stride and the define.
**Risks.** The look changes under Light (a sparser lattice; aliasing with `hw` 0), so the user's stills gate applies. Light × m keeps the HDR mean, not the displayed mean (skeptic L119), so H2 runs per profile. Pins of toys that read `hw` differ per profile. Gain on the done-criterion scene: about 2 % (F10).
**Effort.** M.

## Variant C — per-profile fields in the document
**Summary.** `SceneDoc` gains an optional `light` block: per-layer `res`, a count per `@points` pass, post inputs and its own star. Rule 2: the values live in the document. Rule 3: a star per profile.
**Modules.** `doc.ts` (`parseScene`), `check.ts` (both sets judged; rule 4 puts the common cap on each, so a per-profile cap buys nothing), `contract.ts` and the AI guide (an AI authors two sets), `ui/Panel.tsx` (a second control: which profile is edited), `library.ts` (stars per profile in marks, mirror and bake), export and import, `gl/live.ts`. **Contracts.** `SceneDoc.light?`, a star per profile in the marks file, `limits` per profile. **Reuse.** As A.
**Meets.** Everything. It is the only variant where a scene differs by design per machine. **Leaves open.** Nothing more than A.
**Risks.** Two looks per scene to keep flash-safe and pinned. Drift between the two sets. The bake carries per-profile stars: C13's own scenario, doubled. 246 built-ins (STATE L21) need a decision each, or a default.
**Effort.** L.

## Comparison
| | A scale range | B + thinning | C document fields |
|---|---|---|---|
| R13 "different budgets" | scale range | scale range | fields |
| R13 "particle counts" | not thinned (a 2 % lever, F10) | stride | per-profile count |
| R13 "post quality" | follows the draw size (F3) | as A | per-profile inputs |
| R13 detection + measured profile | rule 1; the governor measures inside the range; C14 sets the table | as A | as A |
| R13 two profiles, hand switch, Full HD | rule 1, one control, the canvas rule | as A | as A + an edit control |
| C13 rules 1, 4, 5 | common | common | common; rule 4 judged twice |
| C13 rule 2 (where the values live) | one table in code | one table in code | the document |
| C13 rule 3 (a star) | one meaning | one meaning | per profile |
| C14 runs | 2 arms × 2 machines | × stride on and off | × 2 looks |
| Document, export, bake | unchanged | unchanged | all change |
| AI contract | + 2 `limits` fields | + 3 | two sets to author |
| Look change | resolution only | points, aliasing: stills gate | by design: stills gate |
| Flash and pins | H2 once under Light | H2 per profile | H2 and pins per profile |
| Effort | S | M | L |

## Recommendation
Variant A. The scene that triggered the epic is fill-bound: scale .6 cuts its bill by 62 %, while a quarter of the points cuts 2 % (F10). So one number per profile, the scale range, lets one document play on both machines, and no C13 rule forces a per-profile field: rule 2 is a table in code, rule 3 keeps one star, rules 4 and 5 keep one cap. A states honestly that it does not thin points; B adds that later as two more columns in the same table, when a C14 run shows a scene that resolution cannot save. C is justified only if the user wants hand-tuned Light looks.

## Decision needed
1. The variant: A (recommended), B or C.
2. Two technical calls inside A: the start values (Light .5–.75, Full .6–1), and the 60A canvas rule, which changes 60A for every user.
3. No user gate for A: nothing changes in a look except resolution. B and C change a look, so they need the S3 stills gate.
4. The user's part in every variant: the PC run of the C14 protocol, and the renderer strings of the PC's GPUs (G1).

## Research gaps
- **G1.** The real renderer strings of the three GPUs in Chrome. `?camprobe` (`camprobe.ts:104-105`) or `report.mjs:98-99` prints them.
- **G2.** No PC measurement exists. Full's range is the governor's default, unverified on the GTX 1070 at 1920×1080.
- **G3.** No idle M4 measurement at a Full HD canvas under Light. The 9.3 numbers are under load at 1728×1118.
- **G4.** The mode, viewport and DPR of the H2 harness and of `lib.mjs open()` (`m0.mjs:2-3`: 60-adaptive at 1728×1117). Needed to keep their baselines.
- **G5.** Cap per node (code) against per scene (design L782). The M4's GPU memory headroom is unmeasured.

## STATE entry
HW PROFILES design → `agents/system-designer/design_hw_profiles_2026-12-13.md`: recommends A (profile = one stored word → governor scale range, Light .5–.75 / Full .6–1; 60A canvas ≤ Full HD px; renderer-string detection, unknown → Light, cached; one cap, `checkScene` at a fixed 1920×1080; the switch never moves it). C13's five rules stated; C14 = `report.mjs` + `profile`.
Gaps: G1 renderer strings, G2 no PC numbers, G3 no idle M4 run, G4 H2 harness mode, G5 cap per node vs per scene.
Next: lead picks A / B / C → architecture-skeptic rechecks C13 → planner.
