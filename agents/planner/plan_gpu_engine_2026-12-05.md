# Plan: GPU engine, Variant A rev 3 (stage 0, stages 1-10, stage S)

## TL;DR
- 50 coder steps (49 + 1 conditional) in 7 checkpoints. One step = one `frontend-coder` dispatch of 45-60 min, at most about 3 product files.
- Order: 0.1 harnesses; stage 1 (multipass) beside stage 2 (the look); stage S (safety) beside stage 2's last steps and before stage 3; then 3 (points, lines), 4 (compositor), 5 (video), 6 (grade), 7 (G editor), 8 (export), 9 (regression), 10 (AI authoring).
- No frame-time gate exists anywhere. Frame time is measured with the C14 protocol and reported. Gates: lint, typecheck, Vitest; the flash gate H2; the back-compat pin; stage S safety; the AI-save rules.
- Two user looks in the app, no images sent: after stage 2 (Cosmic Portal against its HDR twin) and at the end (the done-criterion scene, driven from G and from the Remote AI API).
- This run has Write only. The plan is this file plus `.p01.md` ... `.p24.md`. Join them in number order.

## Freshness
- 2026-12-05, planner (Fable 5.2). Source commit `870efc3` (branch `dev`).
- Inputs of the brief, read in full: `agents/STATE.md` HEAD; `thoughts/spec_gpu_engine.md` (whole); `agents/system-designer/design_gpu_engine_2026-12-04.md` L1-272, L392-570, L604-635, L682-1051; `agents/architecture-skeptic/skeptic_gpu_engine_2026-12-05.md` L87-154.
- Read outside the brief's ranges, with the reason:
  - Design L571-603 (§9): rev 2 and rev 3 name M0-M3 and "the §9 levers" without restating them.
  - `agents/planner/plan_vs3_engine_2026-11-21.md` L1-75: the plan shape the lead already uses.
  - Declaration-level greps (no bodies) to confirm the design's seams at `870efc3`: `web/src/gl/live.ts`, `gl/engine.ts`, `gl/post.ts`, `doc.ts`, `edit.ts`, `library.ts`, `app.ts`, `shaderfile.ts`, `fx/glsl.ts`, `fx/catalog.ts`, `fx/types.ts`, `gl/scene.ts`, `quality.ts`, `deploy/ai-relay.mjs`, `web/vite.config.ts`; `web/src/main.tsx` (whole, 19 lines).
  - Harness heads: `scratchpad/vs3-engine/h2.mjs` L1-40, `scratchpad/m0/m0.mjs` L1-30, the header of `scratchpad/donor-mode/lib.mjs`.
  - One grep of `agents/research/research_gpu_engine.md` for the donor paths (L100-101).
- Not read: the design's §3, §4, §12-§14 and L636-681 (variants B and C, the rev 1 decision text); the research beyond that grep; product function bodies; `thoughts/spec_veejay_wizard.md` (not in the brief, so § Acceptance mapping covers the epic spec only).
- No product code, no `STATE.md`, no `INDEX.md` and no existing artifact was changed.

## Chosen variant
- **Variant A, rev 3.** Design §2 (L62-272) as changed by `## Skeptic response` (rev 2, L682-1026) and by `## R13 addendum` (rev 3, L1028-1051). Where they differ, rev 3 wins, then rev 2.
- Picked by the lead on 2026-12-05: `agents/STATE.md` HEAD, "LEAD PICK (final): Variant A rev 3, D1-D14 as the designer's (D3/D8/D14 report-only)"; commit `870efc3`.
- "Design L N" below means `agents/system-designer/design_gpu_engine_2026-12-04.md`, line N. "Skeptic L N" means `agents/architecture-skeptic/skeptic_gpu_engine_2026-12-05.md`, line N.


## Conventions (every step)
- One step = one `frontend-coder` dispatch in its own git worktree. First command: `git merge dev`. The coder commits on its branch. The lead merges into `dev`, one merge at a time.
- Every step text starts with the ponytail line. It also covers tests and scratch scripts.
- **GATES** = `cd web && npm run lint && npm run typecheck && npm test`, all exit 0. Every step ends with GATES plus its own check.
- A planned test's name starts with its ID: `test('T-C7 directive rule: ...')`. Then `npx vitest run -t "T-C7 "` selects it. "Vitest" = runs in `npm test`. "Headless" = a script under `scratchpad/gpu-engine/` (git-ignored) run against the coder's dev server.
- Paths are under `web/src/` unless they start with `web/`, `deploy/`, `docs/`, `scratchpad/` or `agents/`.
- Headless harnesses only: Chrome through `scratchpad/donor-mode/lib.mjs` (`open`, `load`, `hold`), the dev server with HMR off (the `serve.mjs` pattern, STATE HEAD "Empty marks"). Camera steps use the fake camera flags of `scratchpad/m0/m0.mjs` L21. The real camera is never opened.
- One browser check per step, on the coder's own port (`:5175` or `:5177`), never the user's `:5173`.
- Every coder report holds one frame-time number for the thing it built (scene, billed p95 or gpuMs, drawn size). It is a report, never a pass or a fail.
- No step adds an npm dependency. No audio file and no secret is committed. The site URL never enters the tree or the public skill repo.
- Donor or third-party text is copied only where a step has a **Donor** line. The original licence header stays.
- Plan against reality: the coder writes `**Changed during implementation:** <what and why>` in its report.
- A step that changes what reaches the stage runs its H2 row before its report (§ Gates). The lead's stage gate reruns it on the merged build; that rerun is the evidence of record.
- Read first with graphify (`graphify query "<question>"`), then the lines a step names. Line numbers are those of `870efc3`; a coder re-locates by name if they moved.
- Step status: `[ ]` open, `[x]` merged with green gates (the lead ticks).

## Decisions carried (lead, STATE HEAD 2026-12-05)
| # | Decision | Effect in this plan |
|---|---|---|
| D1 | Variant A | all steps |
| D2 | Two lanes; stage S beside stage 2's later steps | § Lanes |
| D3 | Report only: no budget line | no ms gate; REPORT runs at stage gates |
| D4 | The stage 2 showcase is a Cosmic Portal twin | 2.7; it replaces the original only after H2 and the user's ok (2.9) |
| D5 | Versions: a ring in the `vjw-ai` database, AI documents only | S.2, 10.4 |
| D6 | Context loss: a reload to a normal start; suspects marked and parked | S.1-S.4 |
| D7 | 8 layers | 4.1 |
| D8 | Report only: the user approves the point count | 3.5 and 9.3 report each count tried and its cost |
| D9 | Stage S merges before stage 3 starts | § Lanes |
| D10 | An AI save gets the `rework` mark | 10.3 |
| D11 | An AI save writes AI documents only, else a new scene | 10.3 |
| D12 | One frame, one flash slot, behind an H2 run | 6.1 |
| D13 | The 256 MB buffer cap stays as a safety limit | 1.1, 1.3, 8.1, 10.2 |
| D14 | Report only: M1's margin and M3's line | G2 reports both |

Also carried:
- Hardware profiles (spec R13) are out of scope. No profile, detection or per-profile value appears in any step.
- The test-architect is waived. The design's list (L968-985) is the matrix; this plan adds IDs where a step has logic that the list does not name.
- The user's creative gates are two looks in the app: U2 after stage 2, U10 at the end. No still is sent to him.
- Optimisation is a later epic. Moved there by rev 3: the §9 levers, the adaptive point count, budget tuning.


## Deviations and contract deltas (planner's calls; the lead may veto each)
1. **Step 0.1 is new: the gate harnesses.** The design names a pin, H2 rows and the C14 report, and no step builds them. The lead captures the baselines with them before the first `gl/live.ts` step merges.
2. **Smaller dispatches, the same content.** Stage 1 has 5 steps (design: 3). Stage 2 has 8 and 1 conditional (5). Stage S has 4 (2). Stage 3 has 5 (4). Stage 4 has 5 (3-4). Stage 10 has 7 (5). Reason: one dispatch is 45-60 min and about 3 files.
3. **`splitToy` returns `warnings` beside `issues`.** Rev 2's C7 needs two severities: an issue stops the compile, a warning does not. The design's contract (L161) has one list.
4. **The grammar grows by stage; nothing is silent.** The 8 keywords are known from 1.1. A keyword line outside the forms that the build accepts is a C7 rule-2 warning ("not available in this build" or the nearest valid form). Accepted forms: 1.1 `common`, `image`, `buffer A-D [WxH]`, `channelN audio|noise|A-D`. 3.1 adds `points`, `lines`, `f32`. 4.3 adds `below`, `layer:<name>`, `input`, `image alpha`. 5.1 adds `camera`, `mask`.
5. **The scene limiter is called from `gl/live.ts` `render()`**, right after the finish draws. `gl/finish.ts` does not import `live.ts` (design L185 says it calls `limit()`): `limit()` is private to `live.ts`, and the import would be a new cycle.
6. **`native/finish` is not in `catalog`.** The layer picker never offers it. `parseScene` accepts it at `post` only.
7. **`scratchF` is named** (recheck condition 6a): a module-level RGBA16F target, fit at use, for the old-acc copy of `screen`, `dodge` and `difference` in a post scene. It follows `scratch`'s rule (`gl/live.ts:273`).
8. **T-C2 and T-C6a run twice.** Toy forms at 2.5 (the float chain). Particles forms at 2.6, where the natives get `f.hdr`. In the design both sit in step 2, before the natives can write a value above 1.
9. **`checkScene`'s `known` gains `size`** (a draw size). The memory cap needs it.
10. **The twin is `builtin:cosmic-portal-hdr`**, unstarred, placed after Infernal Echo: `scenes/echo.test.ts:50` pins Echo right after Portal.
11. **M1 and M3 are report arms**, written at 2.7 and run by the lead at G2. The design put the M1 harness in step 2.1, where no post path exists yet.
12. **No pose step.** The `pose` channel waits for U7 (design L634). § Research gaps.
13. **No adaptive point count.** Rev 3 moved it out. C12's stride rule is not built.
14. **The slew of `exposure` and `bloom` lives in `gl/finish.ts`** (2.3) and reuses the vs3 look slew. So a hand jump is safe before any panel exists.
15. **`ai` is stripped in the hand paths at 8.2** (Save, Save as, Import), where the field enters the document. T-C5b proves it at 10.3.

## Knobs the design left to the planner
| Knob | Start value | Where |
|---|---|---|
| `call` body limit | 2 MiB, the same number as `RESULT_MAX` (`deploy/ai-relay.mjs:19`) | 10.1 |
| `call` wait, one constant for the relay and the dev channel | 30 s (today 20 s; more passes compile) | 10.1 |
| Version ring size | 20 (design L442) | 10.4 |
| Parked drafts kept | 5 (design L777) | S.2 |
| `BUFFER_BYTES_MAX` | 256 x 2^20 bytes. ⚠️ Assumption, needs confirmation: the design writes "256 MB" | 1.1 |
| `POINTS_MAX` per pass | 1 048 576. ⚠️ Assumption, needs confirmation: spec R2's top of range; the design gives no parser limit | 3.1 |
| `xf` ranges | `x`, `y` 0..1 (design L148). `scale` .1..4 and `rot` -180..180. ⚠️ Assumption, needs confirmation for both | 4.1 |
| The `stats.limited` warning | above 10 % of frames (D14's M3 number, here a hint and not a gate). ⚠️ Assumption, needs confirmation | 10.3 |

## Terms (one per thing; the design's L54-60 plus these)
- *twin*: `builtin:cosmic-portal-hdr`. *stand-in*: the M0b four-layer scene with `post`, a harness scene and not a built-in.
- *suspect*: a scene named in the loss record `vjw.lost`. *parked*: a draft stored in `vjw-ai` and never replayed by code.
- *STABLE entry*: a pin entry whose hash is equal in two runs of one build.
- *stage gate* (G0 ... G10): the lead's run on the merged build. *user look* (U2, U10): the user in the app.


## Folded conditions

### The recheck's conditions (Skeptic L134-144)
| # | Condition | Status here |
|---|---|---|
| 1 | C13: no per-profile value before the R13 rules | **VOID** after rev 3 (R13 deferred). No step holds a per-profile value. |
| 2 | C14: one measurement protocol | Kept as the REPORT protocol (§ Gates). Report only. A missing GL timer = UNKNOWN. |
| 3 | C15: audit starred scenes against 5.0 ms | **VOID** as a gate after rev 3. Kept as a report at G9; it unstars nothing. |
| 4 | C16: the warm-up case in the suspect rule | S.2 (`restorePlan`, T-C3a with a `warm()` record); S.3 (the one-scene-in-flight marker). |
| 5 | C3 (b): the cap after a resize | 1.3: `resize()` re-checks the cap (rev 3 item 6). |
| 6 | C2 (a, b): the old-acc copy target; `n.lim` in a post scene | 2.5 (`scratchF`); 2.4 (no node limiter in a post scene, T-C2b). |
| 7 | C1 (a): do L-class scenes rotate under Ours and Mine | No L-class rule exists after rev 3. The fact stays: an unstarred scene rotates under groups Ours and Mine (`library.ts:189`). So an unstarred built-in of this epic (twin, points, done-criterion) merges only after its H2 row passes. AI saves stay out through `rework` (C10). |
| 8 | H2 under both profiles | **VOID** after rev 3. |
| 9 | S7 stills name the profile | **VOID** in the profile part. Kept: "hundreds of thousands" is a stretch; 9.3 reports each count tried (D8). |
| 10 | The rev 2 test list goes into the gate record unchanged; S before 3 | § Gate record; § Lanes. |

### Rev 2 findings (design L692-913) and where they land
| ID | Lands in | Tests |
|---|---|---|
| C1 | 2.6 (`portal.ts` under `f.hdr`), 2.7 (twin), 2.9 (swap). Rules 2 and 6 withdrawn by rev 3 | T-TW1, T-TW2; H2 row `post`; U2 |
| C2 | 2.4, 2.5 (the target table, L734-741) | T-C2a, T-C2, T-C2b, T-A7 |
| C3 | S.1-S.4; rule 7 (the cap) in 1.1, 1.3, 8.1, 10.2 | T-C3a, T-C3b, T-C3c, T-C3d, T-C3n |
| C4 | 7.3 (preview = the node's output pass); 10.5 (`still` off the stage) | T-C4, T-STILL1 |
| C5 | 8.2 (`ai` strip), 10.3 (save target, `base`), 10.4 (ring) | T-C5a, T-C5b, T-C5c |
| C6 | 2.5 (composite clamp), 2.6 (alpha 1), 3.2 (geometry blend), 4.3 and 4.4 (`image alpha`, `mask`) | T-C6a, T-C6b |
| C7 | 1.1 (the rule), 1.4 (warnings in G and in `push`) | T-C7, T-ASK1 |
| C8 | 4.1 (`LayerDoc.name`), 4.3 (resolve), 4.4 (`below`, black on the bottom layer) | T-C8a, T-C8b |
| C9 | 6.1 | T-C9; H2 on built-ins with 2 or more ⚡ inputs |
| C10 | 10.3 | T-C10 |
| C11 | S.2 (`vjw-ai`: `ring`, `parked`) | T-C11 |
| C12 | 3.1 (`f32` needs a size), 3.3 (never resampled). The stride rule is not built (rev 3) | T-PT2, T-C12 |

### LOW items (design L916-923)
| ID | Lands in |
|---|---|
| L1 | 9.1 (`programAsync` for editor compiles); 10.2 and 10.3 (check and put compile through it); 10.1 (one wait constant) |
| L2 | 10.1 (`deploy/README.md`: the relay file and one nginx line); 10.2 (answer above `RESULT_MAX` = an error) |
| L3 | 10.1 (the dev channel builds `{ ...data, id, what }`) |
| L4 | 3.2 (a node without an image pass clears to (0, 0, 0, 1)) |
| L5 | 2.3 (T-FIN1, the node alone), 2.5 (T-L5, through a scene) |
| L6 | 2.5 (`multiply` clamps its source; `difference` through `compositeDst`) |
| L7 | 2.8 (`NodePath` gains `post`) |
| L8 | 7.2 and 7.4 (three modes are sections; "Composite scene" is the layer stack, edited through the layer target) |

### Gaps of the design and where they settle
| Gap | Settles in |
|---|---|
| G1 `#line` on ANGLE | 1.3, T-G1. Fallback: per-pass prefix arithmetic from `ToyPass.line` |
| G8 sound after a reload with no click | S.3 reports `ctx.state` |
| G10 Chromium's block rule | blocks nothing; rule 6's retry is correct either way |
| G11 memory per hardware tier | VOID (R13 deferred); the 256 MB cap stays |
| U4 float blending modes | 2.1 (the `caps` probe) |
| U5 loss frequency | S.4 (the counter); shown in `stats` at 10.5 |
| U7 pose | no step (§ Research gaps) |


## Checkpoints
Each checkpoint closes with the lead's stage gate (§ Gates), a commit and a tag.

### CP1 — a multipass shader reacts to the music (0.1, 1.1-1.5; gates G0, G1)
The thinnest end-to-end slice: audio in, a two-buffer shader on the stage, typed in G or pushed by an AI through today's `push`.

**Frozen contract**
- The section grammar v1 with the C7 rule: 8 keywords; a complete directive is a directive; a near-miss is a comment with a warning.
- `fx/toy.ts`: `ChannelSrc`, `ToyPass`, `Issue` (design L154-160; `ChannelSrc` with `layer:${string}`, L861), `splitToy(code, lib): { passes, issues, warnings }`, `bufferBytes(passes, size)`, `BUFFER_BYTES_MAX`.
- `fx/types.ts`: `PassDef` gains `vs?`, `fs?`, `channels?`, `draw?`, `f32?` (design L164-165). ISF and syn leave them unset.
- A1: a code without a directive gives today's def and today's bytes (T-A1, PIN).
- A4: the node limiter wraps only what writes the node output.

**Demo (the user runs `cd web && npm run dev`, plays a track, presses G)**
- Examples menu: "Feedback trails" and "Reaction-diffusion" play and follow the music.
- He types `// @bufer A`: a warning with its line appears, and the picture stays.
- He breaks a line in buffer B: the list names pass B and that line, and the last good picture keeps playing.
- Every older example looks as before.

### CP2 — the look (2.1-2.9; gate G2; user look U2)
**Frozen contract**
- `SceneDoc.post?: NodeDoc`, ref `native/finish` only; `v` stays 1.
- `FrameInput.hdr?: boolean`: true for every node of a post scene.
- `native/finish`, stage 2 inputs: `exposure`, `bloom` (start .04), `radius`; the first two are not bindable and are slewed.
- The post-scene targets (design L734-741) plus `scratchF`. The engine's `temps`, `scratch` and shots stay RGBA8.
- One scene limiter after the tone map; no node limiter in a post scene.
- `gl/caps.ts`: `caps` (half-float, RGBA32F, float blend, point size range, max texture size).
- `NodePath` has a `post` kind.

**Demo**
- L: he picks "Cosmic Portal", then "Cosmic Portal HDR". The twin has a tight glow, no white-out and no banding.
- E: the Look block shows `exposure`, `bloom`, `radius`; a slider jump ramps, it never steps.
- **U2:** he says ok or not ok. Ok: 2.9 moves `post` into the starred original. Not ok: his fix list goes to the 2.7 coder, and the original stays as it is.

### CP3 — safety (S.1-S.4; gate GS)
**Frozen contract**
- localStorage `vjw.lost = { ids, draft?, t }`; `restorePlan` (pure).
- Database `vjw-ai`, version 1, stores `ring` (key `[id, n]`) and `parked` (the newest 5). `vjw` stays at version 1.
- No code path replays a suspect. Relay writes answer `error: "paused after a GPU loss"` until the user confirms the notice; a document equal to a parked one stays refused.
- A null WebGL2 context at boot loads no engine module.

**Demo (dev build; the lead or the user)**
- With a draft playing in G, he runs this in the console (the stage canvas has the id `stage`, `gl/engine.ts:16`): `document.getElementById('stage').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext()`.
- The page reloads to a normal scene from the playlist. A notice names what was marked and parked. G is closed. The scene is in the Rework view.
- T-C3c, once, by the lead: `chrome://gpucrash` twice. The black stage shows the one-line notice; a hand reload brings the stage back.

### CP4 — points and lines (3.1-3.5; gate G3)
**Frozen contract**
- Entry points `mainPoint(in int id, in int count, out vec3 pos, out float size, out vec4 color)` and `mainLine(...)` (design L114-115); units as design L120-121.
- Standard inputs `yaw`, `pitch` on a node with a geometry pass.
- A geometry pass adds colour and keeps alpha: `blendFuncSeparate(ONE, ONE, ZERO, ONE)`. A node without an image pass clears to (0, 0, 0, 1).
- `// @buffer A 256x256 f32`: RGBA32F, nearest, a size is required, never resampled.
- `#include <points>`.

**Demo**
- G, example "Points morph": 100 000 or more round points on a torus that turns into a sheet, in perspective, with a thin clean line fan.
- The `yaw` and `pitch` sliders turn the view. A slider bound to the kick moves the shape.
- L: the new points built-in plays.


### CP5 — compositor, video, grade (4.1-4.5, 5.1, 5.2, 6.1-6.3; gates G4, G5, G6)
**Frozen contract**
- `doc.ts` (design L147-151): `Blend` gains `'mask'`; `Xf { x, y, scale, rot }`; `LayerDoc.xf?`, `LayerDoc.name?` (1-32 characters of `a-z`, `0-9`, `_`, `-`); `bind` keys `x`, `y`, `scale`, `rot`; 1..8 layers; one `LAYERS_MAX`, exported from `doc.ts`.
- Channel sources: `below` (black on the bottom layer, with a warning), `layer:<name>` (a lower layer by name; none = black and a warning), `input` (a toy in `fx` only), `camera`, `mask`.
- `// @image alpha` keeps the code's alpha as straight alpha. Blend `mask` reads alpha.
- `native/finish`, complete: plus `aber`, `vignette`, `grain`, `contrast`, `saturation`, `tint`, and `hit` ⚡ (`flash: ['hit']`).
- `flashGate`: onsets in one frame share one slot. The cap stays 3 allowed frames in any second.

**Demo**
- E: he moves, scales and turns a layer with the `xf` sliders; he names a layer; he adds up to 8 layers.
- G examples: "Reflection" (a toy that reads `below`), "Matte" (a toy with `// @image alpha` under blend `mask`), "Camera displace" and "Body of points" (with his camera on).
- Look block: a grade with presets; `hit` bound to the kick glows on kicks, at most 3 per second.
- The lead assembles the done-criterion scene by hand in E (design L234-245) and reports M2. The user may look at it early.

### CP6 — editor, export, regression (7.1-7.4, 8.1, 8.2, 9.1-9.3; gates G7, G8, G9)
**Frozen contract**
- The document contract: every field of `SceneDoc`, `LayerDoc`, `NodeDoc`, `Xf`, with `SceneDoc.ai?: true`, pinned by T-DOCPIN.
- `check.ts`: `checkScene(x, known: { refs, sources, size }): { doc?, errors, warnings }` (design L172-173 plus `size`).
- A buffer preview is the node's output pass; it has no draw path of its own.
- Editor compiles go through `programAsync`; the last good program plays meanwhile.

**Demo**
- G: tabs Image / A / B / Points over the one code; a click on a buffer tab's eye shows that buffer on the stage; a channel picker rewrites the `// @channelN` line; any layer's shader opens; a stats line shows fps, GPU ms, scale, limited frames, points.
- L: "Export scene" writes one JSON file. "Import" reads it back, or answers with `<field path>: <problem>`.
- L: the done-criterion built-in plays (unstarred): the person without background, a white outline, architecture inside the triangle, green points outside it, bloom, a reflection.

### CP7 — AI scene authoring (10.1-10.7; gate G10; user look U10)
> **User 2026-12-06: Remote AI RESUMED** («давай лучше для AI сделаем таску, чтобы с кайфом»): 10.2–10.7 + G10 back in scope; 9.3 stays deferred, so U10 = the user drives an AI-built scene (not the done-criterion one). Earlier: **⏸ User 2026-12-05: Remote AI (10.2–10.7, G10) and the done-criterion scene (9.3, U10) DEFERRED to the backlog.** The epic now ends at G9 after 9.2 (G9 without 9.3's T-DC1 / H2 `done`). 10.1 (the relay route) stays merged.
**Frozen contract**
- Route `POST /__ai/call { what, ... }`. The relay checks the token, the room and the size. The editor's `answerAsk` holds the whitelist.
- Calls (design L404-416 with rev 2, L803-809): `contract`, `scene.get`, `scene.check`, `scene.put`, `scene.save`, `scene.list`, `scene.open`, `version.save`, `version.list`, `version.restore`, `stats`, `still`; `push` gains `layer?`; answers gain `stats` and `rev`.
- `base` is required on every new call that writes. A stale or missing `base` is refused with the current `rev`.
- An AI save writes an AI document or a new scene `<name> (AI)`: `ai: true`, `star: false`, the `rework` mark, `rotation: false` in the answer.
- Old routes, old CLI commands and their exit codes are unchanged.

**Demo**
- The user redeploys the relay once (`deploy/README.md`) and rebuilds the site.
- From a terminal: `node scripts/ai-shader.mjs contract`, then `scene put scene.json`, then `scene save`. The scene plays, a still comes back, and the scene is in L as "<name> (AI)" under Rework.
- An AI agent with the skill, in its own room, builds the done-criterion scene from a text prompt, fixes its own compile errors and saves it. `version restore` brings an earlier version back.
- **U10:** he looks at the done-criterion scene in the app, driven from G and from the Remote AI API, and says ok or not ok. He also approves the point count (D8).


## Lanes
Rules:
- At most two coders at once (the user's rule). Merges into `dev` go one at a time; the lead runs GATES after each merge.
- **Two steps that change the same hot file are never in flight together.** Hot files and their steps:

| Hot file | Steps |
|---|---|
| `gl/live.ts` | 1.3, 2.4, 2.5, 2.8, 3.2, 3.3, 4.2, 4.4, 5.1, 7.3, 9.1, 9.2, 10.5 |
| `fx/toy.ts`, `fx/glsl.ts` | 1.1, 1.2, 3.1, 4.3, 5.1 |
| `editor/Shader.tsx`, `shaderfile.ts` | 1.4, S.4, 7.1-7.4, 9.1, 10.2-10.5 |
| `scenes/builtin.ts` | 2.7, 2.9, 3.5, 9.3 |
| `doc.ts`, `edit.ts` | 2.4, 2.8, 4.1, 7.4, 8.1 |
| `ui/Panel.tsx` | 2.8, 4.1, 4.5, 6.3 |
| `library.ts`, `app.ts` | S.2-S.4, 8.2, 10.3 |
| `docs/ai-shader-guide.md` and its public copy | 1.5, 3.4, 5.2, 10.7 |

- A REPORT run needs an idle GPU: no coder browser check runs during it.
- A row below is a pair that may run side by side. A lane with "-" is free: the lead may give it a Tier S or Tier 2 task from another epic.

### The order (lane A | lane B)
| Phase | Lane A | Lane B | Sync point |
|---|---|---|---|
| 1 | 1.1 | 0.1 | **G0:** the lead captures the baselines with 0.1's scripts before 1.3 merges |
| 2 | 1.2 | 2.1 | - |
| 3 | 1.3 (`live.ts`) | 2.2, then 2.3 | 2.4 starts only after 1.3 is merged |
| 4 | 1.4 | 2.4 (`live.ts`) | - |
| 5 | 1.5 | 2.5 (`live.ts`) | **G1** after 1.5: CP1 |
| 6 | S.1 | 2.6 | - |
| 7 | S.2 | 2.7 | The lead runs H2 row `post` on 2.7's branch before the merge |
| 8 | S.3 | 2.8 (`live.ts`) | **G2**, then **U2**; 2.9 after the user's ok |
| 9 | S.4 | 6.1 | **GS** after S.4: CP3. Stage 3 starts only now (D9) |
| 10 | 3.1 | 6.2 | - |
| 11 | 3.2 (`live.ts`) | 6.3 | **G6** after 6.3 |
| 12 | 3.3 (`live.ts`) | 4.1 | - |
| 13 | 3.4 | 4.3 (after 3.1 is merged) | - |
| 14 | 3.5 | 4.5 | **G3** after 3.5: CP4 |
| 15 | 4.2 (`live.ts`) | 7.1 | - |
| 16 | 4.4 (`live.ts`) | 7.2 | **G4** after 4.4: M2 by hand |
| 17 | 5.1 (`live.ts`) | 7.4 | - |
| 18 | 5.2 | 8.1 | **G5** after 5.2: CP5 |
| 19 | 7.3 (`live.ts`) | 8.2 | **G7**, **G8** |
| 20 | 9.1 (`live.ts`) | 9.3 | The lead runs H2 row `done` on 9.3's branch before the merge |
| 21 | 9.2 (`live.ts`) | 10.1 | **G9** after 9.2: CP6 |
| 22 | 10.2 | 10.6 | 10.6 needs only the call names, which are frozen in CP7's contract |
| 23 | 10.3, then 10.4, then 10.5 | - | one lane: all three change `shaderfile.ts` and `Shader.tsx` |
| 24 | 10.7 | - | **G10**, then **U10**: CP7 |

### Why this order is safe
- Stage 1 and stage 2 share only `gl/live.ts`. Phases 3-5 keep 1.3, 2.4 and 2.5 apart.
- Stage S changes `main.tsx`, `app.ts`, `gl/engine.ts:18`, `library.ts`, `shaderfile.ts`, `Shader.tsx` and no `live.ts` (design L964). S.4 follows 1.4 in the same lane.
- Stage 6 needs stage 2 only. 6.1 changes `gl/post.ts`, 6.2 `gl/finish.ts`, 6.3 the presets and `ui/Panel.tsx`: none is a stage 3 file.
- 4.1 (pure `doc.ts`, `edit.ts`) must be merged before 4.2, 4.5 and 8.1. 4.3 (pure) must be merged before 4.4.
- 7.3 follows 7.4 and 7.2: all three change `Shader.tsx`.
- 9.3 needs 4.4, 5.1 and 6.2. 10.2 needs 8.1 and 9.1. 10.3 needs S.4 and 8.2. 10.4 needs S.2.

### If a lane stalls
The other lane continues with its next step whose "Needs" are merged and whose hot files are free. A step never starts on an unmerged dependency.


## Gates
A gate counts only from a command that was run: commit SHA, command, exit code (CLAUDE.md § Constraints). UNKNOWN is never PASS. Evidence goes to `scratchpad/gpu-engine/<gate>/`.

### The four checks
| Check | Command (after `scratchpad/gpu-engine/serve.mjs <port>` on the build under test) | Pass rule |
|---|---|---|
| **GATES** | `cd web && npm run lint && npm run typecheck && npm test` | all exit 0 |
| **PIN** (back-compat) | `node scratchpad/gpu-engine/pin.mjs <port> <label>` with `BASE=pin.pre.json` | every STABLE entry: the same hash as the baseline. Every other entry: mean luma within .01 of the baseline (the luma check of `h2.mjs` L7). Exit 0 |
| **H2** (flash) | `ARGS=--disable-audio-output ANALYSER=ours node scratchpad/vs3-engine/h2.mjs <port> <track> scratchpad/gpu-engine/rows/<row>.json` | rule (a): no 1 s window holds more than 3 luma steps above .10. Rule (b), rows with a `BASE`: the steps total is not above the baseline's. Exit 0 |
| **REPORT** (C14) | `FULL=1 node scratchpad/gpu-engine/report.mjs <port> <arms.json> [blocks] [sec] [tag]` | none: a report. It never passes or fails |

- `<track>` for H2: the DnB fixture that `m0.mjs` loads (`dnb174-arr`, `m0.mjs` L2). Fixtures serve metrics; the user's looks use his real tracks.
- REPORT records, per run: the renderer string, the quality mode, the drawn size (1920x1080 in 60F at DPR 1), whether the GL timer answered, and the clock class per block. Per arm: billed p50 and p95, late frames, the governor's lowest scale. No timer samples = UNKNOWN. Bills compare only inside one clock class and one drawn size (design L1039-1042).

### H2 rows of this epic (each written by the step named)
| Row | Entries | Written in |
|---|---|---|
| `legacy` | 12 existing built-ins: Cosmic Portal, Infernal Echo, `builtin:particles`, 2 MilkDrop, 2 vs3, 1 ISF, 1 syn, 3 toys | 0.1 |
| `multipass` | the two examples; a buffer that strobes on every kick | 1.3, 1.5 |
| `post` | the twin; the stand-in with `post`; a strobing toy inside a post scene; `exposure` jumped 8 times per second | 2.4, 2.7 |
| `points` | the points example; a point burst on every kick | 3.2, 3.5 |
| `xf` | a layer with `x` and `scale` bound to the kick; the reflection and matte examples | 4.2, 4.4 |
| `camera` | the two camera examples on the fake camera | 5.2 |
| `hit` | the twin with `post.bind.hit` on the kick; every built-in with 2 or more ⚡ inputs | 6.1, 6.2 |
| `preview` | reaction-diffusion with buffer A previewed, in a legacy scene and in a post scene | 7.3 |
| `done` | the done-criterion built-in | 9.3 |

### The lead's stage gates
| Gate | When | Runs | Reports (never a fail) |
|---|---|---|---|
| G0 | after 0.1 | PIN twice on `dev` (the A/A run names the STABLE set) -> `pin.pre.json`; H2 `legacy` 3 runs -> the baseline | REPORT on `legacy` -> `report.pre.json` |
| G1 | after 1.5 | GATES; PIN; H2 `legacy` (b), `multipass` (a) | REPORT: the two examples |
| G2 | after 2.8 | GATES; PIN; H2 `legacy` (b), `post` (a); T-C2, T-C6a, T-A7, T-L5 rerun | M1 (five deltas), M3 (`limited` share on the twin), the twin against M0a |
| GS | after S.4 | GATES; T-C3a; T-C3b and T-C11 headless; T-C3c by hand, once | G8: `ctx.state` after the reload |
| G3 | after 3.5 | GATES; PIN; H2 `points`; T-C12 | counts 65 536 ... 524 288 x sizes 1, 2, 4 px |
| G4 | after 4.4 | GATES; PIN; H2 `xf`; T-C8a, T-C6b | **M2:** the done-criterion scene assembled by hand, per count tried |
| G5 | after 5.2 | GATES; H2 `camera` | U2 of the design: the `camera/metrics.ts` probe |
| G6 | after 6.3 | GATES; T-C9; H2 `hit` (a) and (b) | the grade's cost on the twin |
| G7 | after 7.3 | GATES; H2 `preview` (T-C4) | - |
| G8 | after 8.2 | GATES; T-DOCPIN | - |
| G9 | after 9.2, 9.3 | GATES; PIN; H2 on **every** row; library tiles of the post built-ins draw | C15: the starred built-ins (scene, billed p95, clock class, late frames); M2 final |
| G10 | after 10.7 | GATES; T-C5a-c, T-C10; `scratchpad/gpu-engine/e2e-ai.mjs` through the dev channel, exit 0; one real AI session builds and saves the done-criterion scene | `stats` of that scene |

**If H2 fails:** the step's coder gets the failing entry and window. Levers, one per run: move the sound from light to shape in the example; lower the example's gain. A failing unstarred built-in is not merged. For 6.1 the stated fallback applies (design L885): revert the line, allow one ⚡ per post scene.


## Steps
Fields: **Goal · Files · Reads · Behaviour · Tests · Gate · User sees · Needs**. A **Donor** line appears only where copying is authorised.

### Stage 0 — harnesses

#### 0.1 [x] Gate harnesses (scratch only)
Invoke the `ponytail` skill (full) before writing code.
- **Goal:** the lead can run PIN, H2 and REPORT for this epic.
- **Files (git-ignored, no merge):** `scratchpad/gpu-engine/serve.mjs`, `pin.mjs`, `pin.json`, `report.mjs`, `rows/legacy.json`.
- **Reads:** `scratchpad/donor-mode/lib.mjs` header and `open`, `load`, `hold`; `scratchpad/vs3-engine/h2.mjs` L1-40, `row.mjs`, `serve.mjs`; `scratchpad/m0/m0.mjs` (whole); this plan § Gates.
- **Behaviour:** `serve.mjs` = the vs3 one (HMR off). `pin.mjs`: for each entry of `pin.json` it holds the scene, fixes the clock and the audio input through an init script or a served-file rewrite (no product change), draws frame 120, and stores the SHA-256 of `readPixels`, plus the mean luma of 5 s of play. With `BASE` it prints the pin rule and sets the exit code (0, 1, 2 = UNKNOWN). `pin.json`: every `editor/shaders/*.glsl` file as a one-layer scene (8 at `870efc3`: 7 examples and `new.glsl`), 2 ISF, 2 syn, one two-layer scene per blend (7), `native/frame` with `clip` inside and outside, and the 12 `legacy` built-ins. `report.mjs` = `m0.mjs` with its arm list read from a JSON file; the C14 fields stay.
- **Tests:** the script's own A/A run: two runs of one build; an entry with equal hashes is STABLE. At least the toys, ISF, syn and blend entries must be STABLE; if not, the coder reports why.
- **Gate:** the A/A run exits 0; `report.mjs` on `rows/legacy.json` prints every C14 field. No GATES (no product code).
- **User sees:** nothing.
- **Needs:** nothing.

### Stage 1 — multipass and channels

#### 1.1 [x] `splitToy` and `bufferBytes` (pure)
Invoke the `ponytail` skill (full) before writing code.
- **Goal:** one pure function turns a toy's code string into passes, issues and warnings.
- **Files:** `fx/toy.ts` (new), `fx/toy.test.ts` (new).
- **Reads:** design L109-123, L140-142, L153-161, L782 (rule 7), L841-851 (C7); this plan § Deviations 3 and 4; `fx/glsl.ts:45-76`.
- **Behaviour:** the contract of CP1. A code without a directive = one image pass whose `code` is the input and whose `line` is 1. `// @common` text goes before every pass. `#include <name>` is replaced once per pass from `lib`; an unknown name is an issue with its line. Channel defaults: 0 `audio`, 1-3 `noise`. Issues: a buffer named twice, a second image pass, a channel that reads a buffer the code does not have. `bufferBytes`: RGBA16F 8 bytes per texel, pairs counted, a buffer without a size counted at the `size` argument. Nothing is wired.
- **Tests (Vitest):** **T-C7** (the 12 `// @color|param|range` lines of the transition files inside a `mainImage` toy give 0 issues, 0 warnings and one image pass; `// @bufer A` and `// @buffer E` give one warning each and no pass). **T-C3d** (two `4096x4096` buffers = 536 870 912 bytes, above `BUFFER_BYTES_MAX`). T-TOY1 no directive. T-TOY2 the order and each `line`. T-TOY3 `@common`. T-TOY4 channels. T-TOY5 includes. T-TOY6 the three issues. T-TOY7 `// @points 100` is a warning in this build.
- **Gate:** GATES.
- **User sees:** nothing (not wired).
- **Needs:** nothing.

> **Drift from 1.1 (merged 911c52b, tag gpu-1.1), read before 1.2 / 1.3:** `splitToy` writes `#line N` itself at every joint (start of each sectioned pass, after each include); a code with no section and no include comes back byte-equal. So the 1.2 wrapper only prepends its header, and `toyLog`'s prefix subtraction applies only to a pass whose code does not start with `#line`. Text before the first section line = the image pass. A 4th issue "no pass" exists. Open for 1.3: a code with buffers and no image pass gives no issue today — decide what live.ts draws (L4).

#### 1.2 [x] A toy def with one program per pass (pure plumbing)
Invoke the `ponytail` skill (full) before writing code.
- **Goal:** `toyDef` builds one `PassDef` per pass; a code without a directive gives today's def.
- **Files:** `fx/glsl.ts`, `fx/catalog.ts`, `fx/types.ts`; `fx/lib/line.glsl` (new, own code with a credit line: the distance to a segment with a 1 px smooth edge); tests in `fx/glsl.test.ts`.
- **Reads:** design L68-71 (A1-A4), L142, L164-165, L503 row (a); `fx/glsl.ts:8-76`; `fx/catalog.ts:60-90`; `scenes/frame.ts:60-75`.
- **Behaviour:** first commit = T-A1 alone, green on today's code. Then: `PassDef` grows; `toyDef` calls `splitToy` with the library map (`import.meta.glob` over `fx/lib/*.glsl`, the pattern of `catalog.ts:63`); each pass gets its own `fs` from one wrapper (today's header, then `#line` at each section start and after each include); buffer passes are persistent float targets with their declared size; the `// =` sliders are read from the whole code, so every pass shares them; `toyErrors` returns `pass` too. ISF and syn defs do not change.
- **Tests (Vitest):** **T-A1** (for every `editor/shaders/*.glsl` file and 2 slider toys, `toyDef` deep-equals a stored copy of today's def). T-DEF1 (two buffers and an image: 3 passes in the written order, targets and channels right). T-DEF2 (`toyErrors` on a log with `#line` numbers gives `{ pass, line, msg }`). T-DEF3 (`#include <line>` once per pass).
- **Gate:** GATES.
- **User sees:** nothing new; every toy plays as before.
- **Needs:** 1.1.


> **Drift from 1.2 (merged 72087d8, tag gpu-1.2), read before 1.3 / 1.5:** `PassDef` += `fs?`, `channels?` only (`vs`, `draw`, `f32` wait for 3.1). Buffer pass = `{target A–D, persistent, float, width?, height?}` + own `fs`; image pass uses `def.fs`. `toyErrors` reads the pass from GL's source-string slot (`ERROR: B:12: msg`), so 1.3's `toyLog` must write the failing pass's name into that slot; prefixLines is 0 for code with `#line`. Issues / warnings are NOT on the def yet: 1.3 fails the node on issues (an unknown `#include` is empty text until then). A buffer pass's wrapper `main()` sits one past its last line (a missing `mainImage` in A shows the next section's line). Interim on dev: sectioned code pasted into G compiles its image pass with the old channels. **For 1.5:** T-A1 globs `editor/shaders/*.glsl`; narrow it to code without sections when the multipass examples land (`glsl.test.ts` is then in 1.5's files). Harnesses (0.1): `scratchpad/gpu-engine/` (serve, pin, report, rows/legacy.json); G0 baselines `pin.pre.json`, `../vs3-engine/h2.legacy.pre.json`, `report.pre.json` — the lead runs PIN g1 + H2 against them before 1.3 merges.

#### 1.3 [x] `gl/live.ts`: run a toy pass by pass
Invoke the `ponytail` skill (full) before writing code.
- **Goal:** a multipass toy plays; a single-pass toy draws the same bytes.
- **Files:** `gl/live.ts`; scratch `scratchpad/gpu-engine/mp.mjs`, `rows/multipass.json`.
- **Reads:** design L68-73 (A1-A6), L521 with its rev 2 wording (L764), L782; Skeptic L139 (condition 5); `gl/live.ts:113-128` (`toyLog`, `toyNode`), `:189-205` (`limit`), `:304-348`, `:398-466` (node create, resize, run); `gl/engine.ts:99-113`.
- **Behaviour:** `toyNode` compiles every pass, then swaps; one failed pass keeps the last good node. One program per toy pass; ISF and syn keep `PASSINDEX`. Per pass the four channels bind: audio, noise, or a buffer A-D (its own last frame, or an earlier buffer's new frame: today's swap order). The node limiter wraps only the pass that writes the node output; buffers are not limited. At create, `bufferBytes` above `BUFFER_BYTES_MAX` fails the node as a compile error does, and the message names the bytes. `resize()` runs the same check before it fits: over the cap, the buffers are not fitted and the node draws black with one warning; under it again, the node draws.
- **Tests (headless, `mp.mjs`):** T-MP1 (a buffer that adds .1 of its last frame: frame n holds frame n-1). T-MP2 (two `4096x4096` buffers: refused, the last good toy keeps playing, no allocation). T-MP3 (a resize that puts a node over the cap: black, then back). **T-G1** (an error on line N of buffer B reports pass B, line N; if ANGLE ignores `#line`, switch to prefix arithmetic from `ToyPass.line` and say so in the report).
- **Gate:** GATES; PIN (all STABLE entries equal); H2 `multipass` rule (a).
- **User sees:** a multipass code pasted into G plays.
- **Needs:** 1.2; G0 baselines captured.

> **Drift from 1.3 (merged c52a353):** live.ts runs a toy pass by pass (per-pass program + channels; the node limiter on the image pass only; buffers into their own pairs). `toyPasses()` refuses a toy before allocating on: an issue, NO image pass ("no image pass: draw the picture in a // @image section"; 3.2 replaces this line), buffers over `BUFFER_BYTES_MAX` (message names the bytes), a pass that fails to compile. Issues fail the node as `ERROR: <pass>:<line>: <msg>` lines — 1.4 shows the pass name from these. `catalog.ts` exports `lib`. `resize()` re-checks the cap (over → black + one warn). Open: the 1.2 wrapper forces alpha 1 in every pass (buffer alpha not kept; design §2.3 says kept); `warm()` compiles only a toy's main program; `iChannelResolution` holds audio/noise sizes for buffer channels; a slider above the first section → "second image pass" (1.5's guide: put it in `// @common`). H2 rows may now hold `scenes: {id: LayerDoc[]}` (row.mjs patched by the lead). **H2 baseline re-taken at AT=2** (G0's AT=52 ran past the 45.6 s fixture, in silence): `scratchpad/vs3-engine/h2.legacy.pre.json`; stage gate = `scratchpad/gpu-engine/gate.sh <tag> [rows…]`.

#### 1.4 [x] Pass names and warnings in G and in `push`
Invoke the `ponytail` skill (full) before writing code.
- **Goal:** the author sees which pass failed, and every warning.
- **Files:** `editor/Shader.tsx`, `shaderfile.ts`, `shaderfile.test.ts`.
- **Reads:** design L841-845 (C7 rule 4); `shaderfile.ts:40-91`; `editor/Shader.tsx:76-131`.
- **Behaviour:** G's list shows `<pass>:<line> <message>` for errors, and the warnings under them in a second style. A warning never blocks the swap. The `push` answer gains `warnings: Issue[]`; old clients ignore the key.
- **Tests (Vitest):** **T-ASK1** (`answerAsk` for a `push` whose code holds `// @bufer A`: `ok: true` and one warning with its line). T-ASK1b (an error answer carries `pass`).
- **Gate:** GATES; one browser check: the CP1 demo's typo and broken-line cases.
- **User sees:** "B:12 ..." in the error list; a warning for a mistyped directive.
- **Needs:** 1.3.

> **Drift from 1.4 (merged):** G lists multipass errors as `B:16 msg` and warnings in amber under them (never blocking); push answers always carry `warnings: Issue[]` (`shaderfile.ts` `toyWarnings(code)` = `splitToy(code, new Map()).warnings`; it imports `./fx/toy.ts` with the suffix for nodenext). **Add to 1.5:** `web/scripts/ai-shader.mjs push` prints errors as `line N: msg` (drops the pass) and prints no warnings → print `<pass>:<line>` and the warnings (2 lines); `docs/ai-shader-guide.md` + `web/public/ai/shader-guide.md` (drift test) describe `pass` and `warnings` in the push answer, the section grammar, `#include`, and "put sliders in `// @common` or inside a section" (a slider above the first section makes a second image pass). Also mirror in `deploy/skill/vjw-shader/SKILL.md` (no site URL).

#### 1.5 [x] The library, two multipass examples, the guide
Invoke the `ponytail` skill (full) before writing code.
- **Goal:** `#include <noise>` and `<sdf>` work; G offers two multipass examples; an AI can read the grammar.
- **Files:** `fx/lib/noise.glsl`, `fx/lib/sdf.glsl` (new); `editor/shaders/feedback-trails.glsl`, `editor/shaders/reaction-diffusion.glsl` (new); `docs/ai-shader-guide.md` and its copy `web/public/ai/shader-guide.md`; `fx/toy.test.ts`.
- **Donor:** `donor/webgl-noise/src/` (MIT, Ashima / McEwan): the simplex and gradient-noise files, headers kept. `donor/hg_sdf/hg_sdf.glsl` (MIT OR CC-BY-NC-4.0; recorded as MIT): the primitives and domain operators, header kept.
- **Reads:** `agents/research/research_gpu_engine.md` L100-101; design L181, L543; the guide's §2 and §4; how `Shader.tsx` lists `editor/shaders/*.glsl`.
- **Behaviour:** each library file compiles when it is included alone. The two examples move shapes with the sound and keep the light steady (the guide's §4). The guide gains one section: the directives of this build, the channel sources, `#include`, the 256 MB cap, the warning rule.
- **Tests:** T-LIB1 (Vitest: every `fx/lib/*.glsl` starts with a licence or credit header; headless: each compiles alone). T-EX1 (Vitest: each new example gives 0 issues and 0 warnings from `splitToy`). The existing drift test `ai-docs.test.ts` stays green.
- **Gate:** GATES; H2 `multipass` with the two examples added, rule (a).
- **User sees:** the CP1 demo.
- **Needs:** 1.3.


### Stage 2 — the look (L1)

#### 2.1 [x] `gl/caps.ts`: one capability probe
Invoke the `ponytail` skill (full) before writing code.
- **Goal:** the engine knows what the GPU can do; U4 gets its evidence.
- **Files:** `gl/caps.ts` (new), `gl/caps.test.ts` (new).
- **Reads:** design L187, L513, L631 (U4); `gl/engine.ts:36-45`; the recording fake used by `gl/glstate.test.ts`.
- **Behaviour:** `capsOf(gl)` reads once: half-float renderable, RGBA32F renderable, float blend, the point size range, the max texture size. On the real context it also draws into a 1x1 RGBA16F target with the blends `ONE, ONE`, `ONE, ONE_MINUS_SRC_ALPHA`, `MAX` and `DST_COLOR, ZERO`, reads FLOAT back and stores which ones gave the expected value. `export const caps` = the result for the app's context. `engine.ts` is not changed.
- **Tests (Vitest, fake context):** T-CAPS1 (no extension: every flag false, no throw). T-CAPS2 (parameters pass through).
- **Gate:** GATES; one browser check: `caps` logged on `?debug`; the four blend results go into the report.
- **User sees:** nothing.
- **Needs:** nothing.

#### 2.2 [x] Bloom v2 kernels
Invoke the `ponytail` skill (full) before writing code.
- **Goal:** a second bloom: 13-tap down, 3x3 tent up, mixed in without a threshold.
- **Files:** `gl/bloom.ts`, `gl/bloom.test.ts` (new); scratch `scratchpad/gpu-engine/bloom.mjs`.
- **Reads:** design L186, L500, L511, L707; `agents/research/research_gpu_engine.md` §3.3; `gl/bloom.ts:1-88`.
- **Behaviour:** `createBloom2(gl)`: an RGBA16F chain from half size down (the levels and `fit` as today's chain); a 13-tap downsample with the Karis average on level 0 only; a 3x3 tent upsample; the caller mixes `mix(scene, bloom, k)`. The weights are TS constants written into the GLSL. Today's `createBloom` and its callers do not change. The technique is rewritten from the description; no code is copied.
- **Tests:** T-BL1 (Vitest: the 13 weights and the 9 tent weights each sum to 1). T-BL2 (Vitest: the level sizes for 1920x1080 and for a 3x3 target). T-BL3 (headless: a flat .5 field keeps its mean within .002; one texel at 100.0 gives no NaN).
- **Gate:** GATES.
- **User sees:** nothing (no caller yet).
- **Needs:** nothing.

> **Drift from 2.1 + 2.2 (merged ec05dcc, tag gpu-2.2; PIN g2a PASS 33/33):** `gl/caps.ts` `caps` {half, f32 (= half), floatBlend, pointSize, maxTextureSize, blend{normal, add, max, multiply}}; M4: all true, points [1, 511], texture 16384; logged on ?debug (app.ts +2 lines). Bloom v2: `createBloom2(gl).apply(src, w, h, radius = 1)` returns a HALF-SIZE RGBA16F texture = the 4 levels averaged (Karis normalised + a NaN/neg guard on level 0); it leaves its own target bound and BLEND off — the caller re-binds and mixes `mix(scene, bloom, k)`. `createBloom` untouched. G0 baselines: `scratchpad/gpu-engine/pin.pre.json`, `../vs3-engine/h2.legacy.pre.json`, `report.pre.json`; PIN gate = `scratchpad/gpu-engine/pin-gate.sh <tag>`.

#### 2.3 [x] `gl/finish.ts`: the `native/finish` node
Invoke the `ponytail` skill (full) before writing code.
- **Goal:** one node turns an HDR image into the displayed image.
- **Files:** `gl/finish.ts` (new), `gl/finish.test.ts` (new); scratch `scratchpad/gpu-engine/finish.mjs`.
- **Donor:** Khronos PBR Neutral, `PBR_Neutral/pbrNeutral.glsl` from github.com/KhronosGroup/ToneMapping (Apache-2.0): copied with its header. The NaN / Inf guard of `vs3/host.ts:117`: reused with the vs3 credit line.
- **Reads:** design L175, L185, L498-513, L525, L824, L920 (L5); `gl/scene.ts:9-24`; `vs3/host.ts:97-119`; the vs3 look slew (`vs3/look.ts`, STATE HEAD vs3e-S2.2); this plan § Deviations 5, 6, 14.
- **Behaviour:** a `NativeDef` with id `native/finish`, exported and not added to `catalog`. Inputs: `exposure`, `bloom` (default .04), `radius`; `exposure` and `bloom` have `bindable: false` and are slewed inside the node with the vs3 look slew. `draw` reads the source texture: bloom v2, the mix, `max(c, 0)` and the NaN / Inf guard, exposure, PBR Neutral, a dither, alpha 1, into the bound target. No encode follows the curve. It does not call the limiter.
- **Tests:** T-FIN3 (Vitest: the def's inputs, defaults and `bindable` flags). T-FIN1 (headless, the L5 pin on the node: a flat colour with a peak below .76 and `bloom` 0 changes by at most .04 per channel). T-FIN2 (headless: NaN, Inf and negative inputs give finite values of 0 or more). T-FIN4 (headless: `exposure` set from 1 to 2 changes the frame mean by less than .06 per frame).
- **Gate:** GATES.
- **User sees:** nothing (no scene has `post` yet).
- **Needs:** 2.2.


> **Drift from 2.3 (merged ca73d63):** `gl/finish.ts` `finish: NativeDef` ('native/finish', filter, NOT in catalog): inputs exposure (.25..4, default 1, not bindable), bloom (0..1, default .04, not bindable), radius (0..4, default 1); `slew()` via vs3 `KNOBS` (first draw takes the values; then ×4^(1/60)/frame exposure, 1/30 bloom). `draw(f, v, src)`: bloom v2 → re-binds the caller's framebuffer + viewport f.width×f.height → `mix(src, bloom, k) × exposure` → NaN/Inf guard + max 0 → PBR Neutral → static ±½-LSB dither → clamp, alpha 1. No limiter call, no live.ts import. With bloom > 0 BLEND is left off; with bloom 0 the caller's BLEND state is untouched. Pass the STAGE's `f` (not a layer's speed-scaled dt). Static dither keeps PIN deterministic. ~.92 ms at 1080p (bloom .04). S.1 merged (857f561): `main.tsx` probes a scratch context; null → notice «WebGL недоступен — перезапусти браузер / вкладку», no engine module; `boot.tsx` = the old main body.

#### 2.4 [x] `SceneDoc.post` and the hdr path, part 1: the destination, the finish, the scene limiter
Invoke the `ponytail` skill (full) before writing code.
- **Goal:** a scene with `post` composites into a float target, passes the finish and one scene limiter; a scene without `post` draws the same bytes.
- **Files:** `doc.ts`, `doc.test.ts`, `frame.ts`, `gl/live.ts`; scratch `scratchpad/gpu-engine/post.mjs`, `rows/post.json`.
- **Reads:** design L74-75 (A7, A8), L134, L167-169, L513, L524-532, L734-746, L920; Skeptic L96 (C2 b), L140; `doc.ts:60-118`; `gl/live.ts:140-205`, `:278-300`, `:504-578`; `gl/engine.ts:99-120`.
- **Behaviour:**
  - `doc.ts`: `post?: NodeDoc`; its `ref` must be `native/finish`; values and bindings parse as a node's do. Absent = absent on output.
  - `frame.ts`: `hdr?: boolean`.
  - `gl/live.ts`, for a doc with `post`: a module-level `hdr` target (RGBA16F, stage size) is the composite destination; `f.hdr` is true for every node; the post node is created, bound in `bindAll` and drawn from `hdr` into the shot; then `limit()` runs on that RGBA8 result with the scene's own limiter state (`raw` with mips, `hist`). No node of a post scene uses its node limiter (`n.lim` is skipped). Node chains still use `temps` in this step.
  - Without half-float targets: `hdr` is RGBA8, the finish runs on clamped values, and one warning says so.
  - Both limiters count the frames they held back in one integer per `Live` (`limited`); M3 and `stats` read it.
- **Tests:** T-POST1 (Vitest: `post` parses; another ref fails with `post.ref: ...`; a doc without `post` round-trips byte-equal). **T-A7** (PIN: every STABLE entry equal; `git diff dev -- web/src/gl/engine.ts` is empty). T-SL1 (headless: a toy that strobes at 8 Hz inside a post scene gives at most 3 luma steps above .10 in any second, and `limited` > 0). **T-C2b** (headless: a hot vs3 node in a post scene runs 0 node-limiter passes. ⚠️ Assumption, needs confirmation: the pass counter of the vs3e-S3d check is reachable from a harness).
- **Gate:** GATES; PIN; H2 `post` (the strobing-toy entry), rule (a).
- **User sees:** nothing (no shipped scene has `post`).
- **Needs:** 2.3; 1.3 merged.

> **Drift from 2.4 (merged 358c40d):** `SceneDoc.post?: NodeDoc` (ref must be `native/finish`); `Frame.hdr?`; `Live.limited` (read back in batched 64-slot pixel-pack pages, ≤ ½ s lag — never per frame, it cost .3 ms). A post scene composites into a module-level RGBA16F `hdr`, every native gets `f.hdr = true`, `n.lim` is skipped, the finish (built with its def passed to `node(x, fixed)`) draws from `hdr` into the scene limiter's `raw`, `limit()` writes the shot. **Already done here (2.5 lists them):** a tile of a post scene gets its own lazy `hdr` at its size and no scene limiter. No half-float → `hdr` RGBA8 + one warning. A doc with a wrong `post.ref` that skipped parseScene renders as legacy. H2 rows may hold `{ layers, post }` (row.mjs patched by the lead); `rows/post.json` has the strobe toy only (the exposure-jump entry waits for 2.7's panel path). **Open for 2.7:** `warm()` does not compile `native/finish` / bloom v2 (catalog only). Strobe swing still reads 9 WCAG pairs/s at luma .63–.87 (the limiter caps the step, not the swing: backlog swing limiter). Post path ≈ +.81 ms wall at 1728×1118 (bloom .04).

#### 2.5 [x] The hdr path, part 2: the float chain, the clamps, the blends, tiles
Invoke the `ponytail` skill (full) before writing code.
- **Goal:** no value of a post scene is clamped to 1 or rounded to 8 bits before the finish.
- **Files:** `gl/live.ts`; scratch `scratchpad/gpu-engine/post.mjs` (grows).
- **Reads:** design L262 (RA7), L265 (RA10), L734-752, L818-824 (C6 a), L921 (L6); Skeptic L96 (C2 a); `gl/live.ts:207-300`, `:525-565`; this plan § Deviations 7, 8.
- **Behaviour, in a post scene only:**
  - Node chains use a module-level RGBA16F pair `tmpF` in place of `temps`. A layer with `res` < 1 gets a float `small`.
  - The composite programs clamp what they sample: `max(rgb, 0)`, `clamp(a, 0, 1)`. For an RGBA8 source this is the identity.
  - `screen`, `dodge` and `difference` run through `compositeDst` with both operands clamped to 0..1; their old-acc copy goes into `scratchF` (RGBA16F, module level, fit at use). `multiply` clamps its source to 0..1 in the composite shader.
  - A tile's `Live` owns its own small `hdr`, `tmpF` and limiter targets at the tile's size (the rule of `live.ts:293`). A tile has no limiter, as today.
  - `temps`, `scratch` and the shots are not touched.
- **Tests (headless):** **T-C2a** (a toy that writes `vec4(4.)`, once through a two-node chain and once on a `res` .5 layer: a FLOAT `readPixels` of `hdr` shows a value above 1.0). **T-C6a**, toy form (a toy that writes colour -1 and alpha 2 over a lit layer, off the fast path: `hdr` holds no value below 0 and no alpha above 1). **T-L5** (a flat .5 grey toy in a post scene with `bloom` 0: the stage differs from the legacy stage by at most .04 per channel). T-RA7 (`screen`, `dodge`, `difference`, `multiply` over a 4.0 layer: finite, 0 or more, `gl.getError()` = `NO_ERROR`). T-TILE1 (a post scene's tile draws at 320x180 with no GL error). **T-A7** again (PIN).
- **Gate:** GATES; PIN; H2 `post`, rule (a).
- **User sees:** nothing yet.
- **Needs:** 2.4.


> **Drift from 2.5 (merged after 43c88b5):** post scenes only: node chains use a module-level RGBA16F pair `tmpF`; a tile gets its own float pair; a `res` < 1 layer gets a float `small`. The composite clamp is switched by a `uHdr` uniform (post only; always-on would change legacy bytes of an ISF with a FLOAT last pass). screen joins difference/dodge in `compositeDst` (mode 2), old-acc copy in `scratchF`. `hdr` is exported from `gl/live.ts` for harnesses. `post` is built before the layers (a bad `post.ref` error now comes first). **Open for 2.6:** layer 0 on the fast path writes straight into `hdr`, unclamped: the natives must end with alpha 1 and colour ≥ 0 themselves. Toys force alpha 1 (`wrapToy`). T-L5 uses T-FIN1's rule .04 + 1/255. Unused node limiters of hot vs3 / video natives are still allocated (1×1) in a post scene.

#### 2.6 [x] `f.hdr` in four natives
Invoke the `ponytail` skill (full) before writing code.
- **Goal:** in a post scene these natives give linear light and leave the curve to the finish.
- **Files:** `scenes/particles.ts`, `scenes/points.ts`, `scenes/creatures.ts`, `scenes/portal.ts` (one pattern, four files).
- **Reads:** design L50 (F12), L720 (C1 rule 4), L822; `scenes/particles.ts:128-142`; `scenes/portal.ts:330-357`; the same block in the other two.
- **Behaviour:** with `f.hdr` true the native skips its private bloom and its tone map, and writes its half-float result into the bound target with alpha 1. `portal.ts` skips `bloom.apply` and `composite`. With `f.hdr` unset, no line of today's path changes.
- **Tests (headless, `post.mjs`):** **T-C2** (a post scene with a particles layer `clip: 'outside'`: `hdr` holds a sprite-core value above 1.0). **T-C6a** (an `f.hdr` particles layer off the fast path over a lit layer: no value below 0, no alpha above 1). T-HDR1 (PIN: the legacy entries of these four natives hold the pin rule).
- **Gate:** GATES; PIN.
- **User sees:** nothing yet.
- **Needs:** 2.5.

> **Drift from 2.6 (merged after 120f1d1):** `LINEAR_FS` (exported from `scenes/particles.ts`: `vec4(max(rgb, 0), 1)`) replaces the private bloom + `COMPOSITE_FS` under `f.hdr` in particles, swarm (`points.ts`), creatures and portal; two lines per native became ternaries on `f.hdr` (legacy calls unchanged, PIN identical). `post.mjs` now passes a full idle frame (`window.__frame`) so natives render; new checks T-C2, T-C6a (particles), FAST (each native as layer 0: max particles 4.08, swarm 3.13, creatures 11.71, portal 18.61, alpha 1); `pin26.json` pins swarm/spirit/abyss. **Not covered (backlog):** echo, scope, spectrum, plexus, orb, wireform, vortex, isobars still apply their own curve in a post scene (two curves). The twin uses only `native/portal`, so 2.7 is covered. **Open from 2.4 for 2.7:** `warm()` does not compile `native/finish` / bloom v2. PIN `builtin:milk-fed-slowfast-1-1` is bimodal (two hashes on the same code): `pin.pre.json` holds both, so it takes the luma rule.

#### 2.7 [x] The twin and the stand-in
Invoke the `ponytail` skill (full) before writing code.
- **Goal:** the user can compare Cosmic Portal with and without `post`.
- **Files:** `scenes/builtin.ts`, `scenes/portal.test.ts`; scratch `rows/post.json` (grows to the entries of § Gates), `scratchpad/gpu-engine/m1.json`.
- **Reads:** design L719-721 (rules 3-5), L749-752, L593 (M1's four deltas), L707 (M3); `scenes/builtin.ts:1630-1660`; `scenes/echo.test.ts:45-52`; `scratchpad/m0/m0.mjs` L8-11.
- **Behaviour:** a new built-in `builtin:cosmic-portal-hdr`, "Cosmic Portal HDR": the original's layers, plus `post` tuned by eye against `scratchpad/cosmic-portal/ref.jpg` on a real DnB track; `star: false`; placed after Infernal Echo. `builtin:cosmic-portal` is not edited. The stand-in is the M0b scene with `post`, as a harness scene. `m1.json` holds the report arms: the twin and the original; the stand-in with and without `post`; and the arms that isolate M1's five deltas through served-file rewrites.
- **Tests (Vitest):** T-TW1 (the twin's layers deep-equal the original's; the original deep-equals a stored copy; `post.ref` is `native/finish`; `star` false; Echo still follows Portal).
- **Gate:** GATES; the lead runs H2 `post` on this branch before the merge (the twin and the stand-in, rule (a)).
- **User sees:** "Cosmic Portal HDR" in L.
- **Needs:** 2.6.

> **Drift from 2.7 (merged after c466e2a; lead H2 `post` on its branch 35cf0c9: twin, stand-in, strobe rule (a) PASS, `evidence-2.7/lead.h2.post.log`):** `builtin:cosmic-portal-hdr` "Cosmic Portal HDR" = `COSMIC_PORTAL.layers` + `post` (`native/finish`: exposure 1.2, bloom .3, radius 1.5), unstarred, after Infernal Echo; T-TW1 in `scenes/portal.test.ts`. `warm()` adds `finish` to its defs when a warmed scene has `post` (compiles the finish + bloom v2 DOWN2/UP2). `rows/post.json` = the twin (`ids`) + `post:strobe-8hz` + `post:standin` (M0b at 131 072 points with the twin's `post`); backup `rows/post.json.bak-2.6`. **The `exposure`-jump entry is 2.8's:** it needs the `post` NodePath (row.mjs `__put` only writes layer 0's generator). M1 report (`m1.json`, `m1.mjs` = report.mjs + scenes + `RUN=<i>` served-file rewrites): twin p95 6.85 vs original 5.12 ms; chain2 + post +4.7 ms p50 over chain2 (float chain ruled out by chain8) — G2 looks; nofinish / nolimit UNKNOWN (shared GPU) → G2 reruns on an idle GPU. Wall: twin 1.87 vs 1.43 ms. Harness note: `__media.currentTime` does nothing on a dropped FLAC (`look27.mjs` waits for media time).

#### 2.8 [x] The Look block in E and the `post` path
Invoke the `ponytail` skill (full) before writing code.
- **Goal:** the finish is edited, undone and learned by MIDI like any node.
- **Files:** `edit.ts`, `edit.test.ts`, `gl/live.ts`, `ui/Panel.tsx`.
- **Reads:** design L75 (A8), L922 (L7); `edit.ts:9-70`; `gl/live.ts:35-50`, `:754-880` (`panel`); the node block of `ui/Panel.tsx`.
- **Behaviour:** `NodePath` gains a `post` kind. `setValue`, `setBinding`, `Live.set`, glide, undo and presets accept it. Every compile error from the wider union is fixed here, with no behaviour beyond what a node path has today. The Look block in E: a switch that adds or removes `post` (one undo step) and the finish's sliders from its def. `exposure` and `bloom` show no bind control.
- **Tests (Vitest):** T-PATH1 (a value set through the `post` path lands in `doc.post.values`; undo restores; a binding on `exposure` is refused; removing `post` restores a byte-equal document).
- **Gate:** GATES; one browser check on the twin: the CP2 demo's slider jump.
- **User sees:** the Look block.
- **Needs:** 2.7. Then **G2** and **U2**.

> **Drift from 2.8 (merged after 585dd8a):** `edit.ts`: `NodePath.node` += `'post'`, `POST = {layer: 0, node: 'post'}`, `nodeAt` handles it, `setPost(doc, n | undefined)`; `setBinding` returns `false` on a refusal (exposure / bloom on post), no clone. `gl/live.ts`: a `nodeAt(p)` helper behind `set` / `glide` / `read`; `buildPost()` pulled out; `Live.setPost()` rebuilds only the finish (frees finish + scene limiter, switches `tmp` between `tmpF` and `temps`, frees `small`, `bindAll()`); `op.setPost`, `panel.setPost(on)` = one undo step. `ui/Panel.tsx`: the Look block after "+ layer" (checkbox "HDR finish"; on → a fresh finish at defaults; sliders from the def; bind dot on `radius` only). MIDI: `midi.ts` `ParamTarget.node` += `'post'`, `Midi.tsx` learns from `data-midi` (a knob waits while the scene has no post). Harness: `row.mjs` learns `post.<input>` keys and a per-entry `jump: {key: {id, a, b, swapMs}}` (backup `row.mjs.bak-2.7`); `rows/post.json` += `post:twin-exposure-8hz` (backup `.bak-2.7`); `look28.mjs` (12 checks). **Noticed:** `gl.getError()` = 1282 pending after load + settle on the twin, before any Look action (source unknown → hardening); a 125 ms flip at 60 Hz is 7/8 frames (slewed value drifts; matters for rule (b) / 6.3's preset row); `panel.presetNode()` does not list the finish (6.3).

#### 2.9 [⏸ parked by the user 2026-12-06: «потом»] (after the user's ok at U2) The twin takes the original's place
Invoke the `ponytail` skill (full) before writing code.
- **Goal:** the starred Cosmic Portal carries `post`.
- **Files:** `scenes/builtin.ts`, `scenes/portal.test.ts`.
- **Reads:** design L721 (the twin rule) with L1033 (rev 3: after H2 and the user's ok); `scenes/builtin.ts:1630-1660` and the twin's entry; `scenes/echo.test.ts:45-52`.
- **Behaviour:** `builtin:cosmic-portal` gains the twin's `post`, with the values the user approved; the twin entry is removed. Nothing else changes.
- **Tests (Vitest):** T-TW2 (the original has `post`; the twin's id is gone; Echo still follows Portal).
- **Gate:** GATES; H2 `post` and `legacy` on the merged build.
- **User sees:** Cosmic Portal with the new look in the rotation.
- **Needs:** 2.8; H2 `post` PASS; U2 = ok. With "not ok" this step does not run.


### Stage S — safety (merged before stage 3 starts)

#### S.1 [x] A blocked WebGL context shows a notice
Invoke the `ponytail` skill (full) before writing code.
- **Goal:** a null context loads no engine module and tells the user what to do.
- **Files:** `main.tsx`, `boot.tsx` (new: today's body of `main.tsx`); scratch `scratchpad/gpu-engine/safe.mjs`.
- **Reads:** design L781 (rule 6); `main.tsx` (whole); `gl/engine.ts:17,40`.
- **Behaviour:** `main.tsx` asks for a WebGL2 context first, in a way that cannot change the stage context's attributes (`engine.ts:17`): one shared attributes constant or a scratch canvas. A context: `import('./boot')`. Null: a black stage and the line "Graphics are blocked after GPU crashes. Reload the page (Cmd+R)."; every 10 s it tries a scratch canvas and reloads when a context arrives.
- **Tests (headless):** **T-C3n** (an init script makes `getContext` return null: the notice shows, the console holds no exception, no request for an engine module is made; the stub is then removed: the page reloads within 10 s).
- **Gate:** GATES. **T-C3c** stays with the lead at GS.
- **User sees:** nothing in a normal start.
- **Needs:** nothing.

#### S.2 [x] `restorePlan` and the `vjw-ai` database
Invoke the `ponytail` skill (full) before writing code.
- **Goal:** the boot rule is pure and tested; parked drafts and the ring have a store.
- **Files:** `restore.ts` (new), `restore.test.ts` (new), `aidb.ts` (new: the two stores behind an injected interface, the pattern of `createLibrary(db, kv, ...)`).
- **Reads:** design L776-779, L900, L1046 (C16, rev 3); `library.ts:110-200`, `:262-279`, `:363-372`.
- **Behaviour:** `restorePlan(record, state)` returns the marks to set, the draft to park, the view, the notice text. Suspects: the scenes on stage, plus at most one user scene whose create or `warm()` compile was unfinished. A built-in that was only being warmed is never a suspect. The view becomes All. `aidb.ts`: `vjw-ai` version 1 is created whole at first use with `ring` (key `[id, n]`) and `parked`; `park()` keeps the newest 5. `vjw` is not opened with another version.
- **Tests:** **T-C3a** (Vitest: a record with a draft, a user scene and a built-in, the view on Rework: no suspect in the start scene or the playlist, the view All, the draft parked; and a record written during `warm()` marks at most the stage's scenes plus one). T-PARK1 (Vitest: a 6th draft drops the oldest). **T-C11** (headless: with `vjw-ai` present, `indexedDB.open('vjw', 1)` succeeds and the library lists its scenes).
- **Gate:** GATES.
- **User sees:** nothing.
- **Needs:** nothing.

> **Drift from S.2 (merged):** the loss record is `Lost { stage: SceneId[]; flight?: SceneId; draft?: SceneDoc }` in localStorage `vjw.lost` (rev 3 C16 shape, not rev 2's `{ids, draft?, t}`); S.3 writes this shape. `restorePlan(lost, lib)` → `{ marks, park?, view: 'all', notice }` (`lib` = the LOADED library); a built-in in `flight` is ignored. `aidb.ts`: `vjw-ai` v1 with stores `ring` (keyPath ['id','n'], API is stage 10's) and `parked` (autoInc, newest 5); exports `aidb.park()` / `aidb.parked()`. `library.ts` exports `isBuiltin`. Notice text is English today («The graphics restarted after a GPU crash. Marked rework: …») — S.3 may switch it to Russian like S.1's notice.

#### S.3 [x] The loss handler and the boot wiring
Invoke the `ponytail` skill (full) before writing code.
- **Goal:** after a context loss the app starts normally and never replays a suspect.
- **Files:** `app.ts`, `gl/engine.ts` (line 18 leaves), `library.ts`, `library.test.ts`; the notice in the existing overlay.
- **Reads:** design L776-780; Skeptic L116 (C16); `app.ts:92-140`; `library.ts:180-200`; `gl/live.ts:883-924` (`prepare`, `warm`).
- **Behaviour:** the `webglcontextlost` handler lives in `app.ts`: it writes `vjw.lost`, then reloads. A one-key marker names the user scene in flight during create and `warm()`. At boot with a record: apply `restorePlan` (marks, park, view All), skip the compile-all once, start on the playlist, keep G closed, show the notice. `playlist()`'s last fallback (`library.ts:196`) honours marks while one unmarked built-in remains. A suspect plays again only by the user's hand: a pick in L, a removed mark, or "Open anyway" on a parked draft.
- **Tests:** T-PL1 (Vitest: the fallback rule). **T-C3b** (headless: `loseContext()` while a draft plays in G; after the reload a stored non-suspect scene draws, G is closed, `parked` holds the draft). The log states `ctx.state` after the reload (G8).
- **Gate:** GATES; H2 `legacy` on 3 entries (the boot path changed).
- **User sees:** the CP3 demo.
- **Needs:** S.1, S.2.

> **Drift from S.3 (merged after 1ce6ee7):** the handler is in `app.ts` (writes `vjw.lost`, reload in a `finally`); `gl/engine.ts` line 18 is gone. The in-flight marker is an `app.ts` variable (not a localStorage key), set around `prepare()` and around each user scene's own `warm([id])` (built-ins warm in one call). Boot after a loss: view All, first pick leaves out the on-stage scenes, compile-all skipped; marks / park / notice applied after `library.load()` (dev marks file wins at load). The notice is a `store.notice` string shown in `ui/Overlay.tsx` with an OK button (closes it). `playlist()` last fallback skips rework **and trash** while an unmarked built-in remains. Harness `scratchpad/gpu-engine/lost.mjs` (cwd = the build's `web/`, `node lost.mjs <port>`; scenarios N/B/D/C). **For S.4:** the "Resume remote AI" confirm goes on that notice's OK; the loss handler in `app.ts` is where `vjw.losses` grows. **Not covered (backlog):** a loss inside an editor tile preview marks the on-stage scenes, not the tile's; a dev marks-file write before `load()` could overwrite a hand edit.

#### S.4 [x] The relay pause and the loss counter
Invoke the `ponytail` skill (full) before writing code.
- **Goal:** an AI's retry cannot cause the second loss.
- **Files:** `shaderfile.ts`, `shaderfile.test.ts`, `editor/Shader.tsx`, `app.ts`.
- **Reads:** design L780 (rule 5), L632 (U5); `shaderfile.ts:71-91`.
- **Behaviour:** after a loss, `push` answers `ok: false, error: "paused after a GPU loss"` until the user confirms the notice. After that, a code equal to a parked draft's is still refused. The handler adds 1 to a localStorage counter `vjw.losses`.
- **Tests (Vitest):** T-S5a (paused: refused, the draft unchanged). T-S5b (confirmed: a parked code is refused, another code is accepted). T-U5 (the counter). **T-C3b**'s last line now holds: a relay `push` is refused.
- **Gate:** GATES. Then **GS**.
- **User sees:** the notice has a "Resume remote AI" confirm.
- **Needs:** S.3, 1.4.


### Stage 3 — vertex stage, points, lines

> **Drift from S.4 (merged faa7d9a) and GS (PASS):** `shaderfile.ts` `answerAsk` refuses a push with `"paused after a GPU loss"` until `resumeAi()` (`app.ts`: `aiPaused` / `resumeAi`), then refuses a parked draft's exact code (`"this code was on stage at a GPU loss (a parked draft): push a changed one"`); `countLoss(localStorage)` → `vjw.losses`. The S.3 OK button is the confirm, labelled "OK, resume remote AI". `lost.mjs` B pushes through the dev channel `POST /__ai/shader`. **For 10.7:** the guide and SKILL.md must name both refusals. **Not covered (backlog):** the notice is hidden while G is open (`Overlay.tsx:190`); "Open anyway" for a parked draft (design rule 4) has no step. CP3 complete; stage 3 starts.

#### 3.1 [x] Grammar and defs for `@points`, `@lines`, `f32` (pure)
Invoke the `ponytail` skill (full) before writing code.
- **Goal:** a geometry section becomes a `PassDef` with a wrapped vertex stage.
- **Files:** `fx/toy.ts`, `fx/glsl.ts`, `fx/catalog.ts`; tests in `fx/toy.test.ts`, `fx/glsl.test.ts`.
- **Reads:** design L110-122, L501, L909 (C12); `gl/view.ts` (whole); `scenes/particles.ts:81-94,122,131-133`; `scenes/creatures.ts:98`; the instanced quad of `scenes/spectrum.ts:134`.
- **Behaviour:** `// @points <count>` and `// @lines <count>` (1 .. `POINTS_MAX`; lines take an even count). `// @buffer A 256x256 f32`: `f32` true; without a size it is a warning and no buffer. `bufferBytes` counts `f32` at 16 bytes per texel. The wrappers own the projection: `orbitVP` from `yaw` and `pitch`; size and light x `FOCAL / w`, capped at 3x; a round sprite with a smooth edge; light divided by the size factor squared; for lines a quad per segment with a 1 px smooth edge. The user writes `mainPoint` or `mainLine` only. A def with a geometry pass gains the inputs `yaw` and `pitch` (bindable). Every pass kind gets today's toy uniforms, `iChannel0` in the vertex stage too.
- **Tests (Vitest):** T-PT1 (the grammar and the count bounds). **T-PT2** (`f32` without a size: one warning, no buffer). T-PT3 (`draw` on the def; `yaw` and `pitch` only with a geometry pass; T-A1 stays green). T-PT4 (bytes of an `f32` buffer).
- **Gate:** GATES.
- **User sees:** nothing (no draw yet); a `@points` line stops being a warning.
- **Needs:** 1.5; GS done.

> **Drift from 3.1 (merged after a41e002):** `POINTS_MAX = 2**20`; one `@points` or `@lines` section per code (a second is an issue: unique pass names `points` / `lines` for the `ERROR: <pass>:<line>` slot). `wrapGeo({mode, count}, code) → {vs, fs}` in `fx/glsl.ts`; the user's code is in `vs` only, the `fs` is the fixed sprite / line shader. `PassDef` += `vs?` (only where it differs from `def.vs`), `draw?: {mode, count}` (count = vertices; lines = count/2 instanced quads), `f32?`. `yaw` / `pitch` inputs in **degrees** (yaw ±180, pitch ±80, default 0 = today's 2D framing) only with a geometry pass. `bufferBytes`: an `f32` pair = 32 B/texel. `gl/view.ts` exports `NEAR`. **For 3.2 (`gl/live.ts`):** set `uniform mat4 _vp` = `orbitVP(yaw·π/180, pitch·π/180, aspect)` each frame; points `drawArrays(POINTS, 0, count)`, no attributes; lines `drawArraysInstanced(TRIANGLE_STRIP, 0, 4, count/2)`; blend `blendFuncSeparate(ONE, ONE, ZERO, ONE)` (fs writes alpha 1); clamp `gl_PointSize` (= size + 1 px) to the `caps` range; `live.ts:144` must compile `program(p.vs ?? def.vs, p.fs ?? def.fs)`; `live.ts:145` reads the error log from the fragment shader and names the pass `bad.target ?? 'image'` — a geometry pass's error is in the vertex shader, its name `points` / `lines`. **Interim on dev:** image + `@points` → "failed to link" (varying `_c`); points-only → "no image pass". Light rule (for 3.4's guide): point light/px = `rgb × a × (s/ps)² / near`; line = `rgb × a × (s/pw)`; ≤ 3× nearer; below 1 px dims by area / width. Evidence `evidence-3.1/` (`geo31-compile.mjs`). **For 3.4:** `docs/ai-shader-guide.md:149` + `web/public/ai/shader-guide.md:149` still call `@points` "a form this build lacks"; T-A1's example filter (`glsl.test.ts`) needs `points|lines`. Not ours: `scenes/vortex.ts` `pitch` reaches π, `orbitVP` lookAt breaks at π/2.

#### 3.2 [x] `gl/geo.ts` and the geometry draws
Invoke the `ponytail` skill (full) before writing code.
- **Goal:** points and lines reach the node output, additive, under the limiter.
- **Files:** `gl/geo.ts` (new), `gl/geo.test.ts` (new), `gl/live.ts`; scratch `scratchpad/gpu-engine/geo.mjs`, `rows/points.json`.
- **Reads:** design L184, L821 (C6 a), L919 (L4), L522; `gl/glstate.ts:75-110`; `gl/live.ts` `run()` as 1.3 left it.
- **Behaviour:** `geo.ts` has two draws: points (`count` vertices by `gl_VertexID`, no buffer) and lines (`count / 2` instanced quads). GL state goes through `gl/glstate.ts` and is restored. In `run()` a geometry pass draws into the node output with `blendFuncSeparate(ONE, ONE, ZERO, ONE)`. A node without an image pass first clears its output to (0, 0, 0, 1); this holds on the fast path and inside the limiter's target. In a legacy scene the node limiter wraps everything that writes the node output. The point size is clamped to `caps`' range.
- **Tests:** T-GEO1 (Vitest, recording fake: the draw calls for 1000 points and 500 segments; the GL state diff is empty after each). T-GEO2 (headless: a points-only node over a lit layer, on the fast path and off it: the cleared area is (0, 0, 0, 1) and alpha stays 1 after 3 additive passes). T-GEO3 (headless: 131 072 points draw with `NO_ERROR`).
- **Gate:** GATES; PIN; H2 `points` (a point burst on every kick), rule (a).
- **User sees:** a `@points` code pasted into G draws.
- **Needs:** 3.1.

> **Drift from 3.2 (merged after 1c6674d):** `gl/geo.ts` `drawGeo(gl, info, u, {mode, count})` (empty module-level VAO; restores blend, program, VAO, texture units 0–3 + `ACTIVE_TEXTURE`; a code's own sampler on unit ≥ 4 is not restored — `ponytail:` note). `live.ts`: `_vp` = `orbitVP(yaw·π/180, pitch·π/180, to.width/to.height)` each frame; the first pass that writes the node output in a frame clears it to (0, 0, 0, 1) when it is a geometry pass; `program(p.vs ?? def.vs, p.fs ?? def.fs)`; `toyLog` takes the shader stage (geometry errors name `points` / `lines`, even as the only pass); the "no image pass" refusal is gone; toy uniforms += `_ps` = `caps.pointSize[1]`. `fx/glsl.ts` `pointMain`: `uniform float _ps`, size clamped `min(max(_x, 1), _ps − 1)` (light kept). Harnesses: `geo.mjs` (T-GEO2 ×4, T-GEO3, LINES, BURST, G), `rows/points.json` (`points:burst-kick`); any harness calling `wrapGeo` directly must set `_ps` (e.g. 511). 131 072 points: 1.27 ms wall. **Still open:** `warm()` compiles only a toy's main program (since 1.3); `gl.getError()` 1282 pending after load (hardening).

#### 3.3 [x] `f32` state buffers
Invoke the `ponytail` skill (full) before writing code.
- **Goal:** a simulation keeps exact state in RGBA32F.
- **Files:** `gl/engine.ts` (`renderTarget` gets an RGBA32F, nearest form), `gl/live.ts`; scratch `geo.mjs` (grows).
- **Reads:** design L113, L260 (RA5), L906-913 (C12); `gl/engine.ts:99-113`; `gl/caps.ts`.
- **Behaviour:** an `f32` pass gets a persistent RGBA32F pair at its declared size, nearest, no blending. It is fitted to that size only, so a resize or a governor step never resamples it. Without RGBA32F in `caps` the node fails as a compile error does: "this GPU has no 32-bit float targets".
- **Tests (headless):** **T-C12** (a `256x256 f32` buffer whose pass copies its own last frame; one forced governor step; a FLOAT `readPixels` before and after is equal texel by texel). T-F32a (with `caps.f32` forced false: the message, and the last good toy keeps playing).
- **Gate:** GATES; PIN.
- **User sees:** nothing new by itself.
- **Needs:** 3.2, 2.1.


#### 3.4 [x] `#include <points>`, the points example, the guide
Invoke the `ponytail` skill (full) before writing code.
- **Goal:** an author gets structured layouts and a morph without writing the maths.
- **Files:** `fx/lib/points.glsl` (new), `editor/shaders/points-morph.glsl` (new), `docs/ai-shader-guide.md` and its public copy, `fx/toy.test.ts`.
- **Reads:** design L501-502, L545; the lattice and morph rule of `scenes/creatures.ts` (research §1 row R2); the pcg hash of `scenes/particles.ts:87-94`.
- **Behaviour:** `points.glsl`: a lattice id to a point on a sheet, a torus, a sphere and a lobed shell; an index-stable morph between two layouts; the pcg id hash. Own code with a credit line. The example: 131 072 round points, torus to sheet on a slider, plus a line fan; the sound moves the shape. The guide gains the geometry section: the two entry points, the units, `yaw` and `pitch`, `f32` state.
- **Tests:** T-LIB1 and T-EX1 now cover the new files. The drift test stays green.
- **Gate:** GATES; H2 `points` with the example, rule (a).
- **User sees:** the CP4 demo's example.
- **Needs:** 3.2.

> **Drift from 3.3 (merged after 9a8d4af):** `gl/engine.ts` `renderTarget(hdr: boolean | 'f32', …)`: `'f32'` = RGBA32F / FLOAT, `minMag: NEAREST`. `live.ts` `node()`: a `p.f32` pass gets `renderTarget('f32', p.persistent, …)` at its declared size (fit once from 1×1, never resampled after); `toyPasses` refuses an `f32` code without `caps.f32` ("this GPU has no 32-bit float targets") after the issues check, before the byte cap and the compile (G and build paths). `geo.mjs` += T-C12 (bit-exact across a governor step, no realloc) and T-F32a; it finds RGBA32F textures by wrapping `texImage2D` (backup `geo.mjs.bak-3.2`). C12 scene .92 ms wall. **Open (assigned to 4.4):** `wrapToy` forces alpha 1 in **every** pass incl. buffers (L423; design §2.3 says buffer alpha is kept), so `f32` state is r, g, b only. `iChannelResolution` still gives buffer channels the audio / noise sizes.

> **Drift from 3.4 (merged after 8b6fe9c):** `fx/lib/points.glsl`: `latticeUV(id, count[, cols])` (one helix, any count fills), `sheetPoint`, `torusPoint`, `spherePoint` (equal-area rows), `shellPoint(uv, r, lobes, depth)`, `morphPoints(a, b, mix, t)` (index-stable, `shapes.ts` stagger, smoothstep), `idHash` (pcg). Example `editor/shaders/points-morph.glsl` ("points morph"): `// @buffer A 64x1` (smoothed spectrum) + 131 072 points torus → wave sheet (`morph`, `dotSize`, `tint`, `yaw`, `pitch`) + a 64-line fan; light from edge-on folds only, no ⚡; 1.66 ms wall, billed p95 3.41. Guide § 8 "Points and lines" + § 7 rows (`@image alpha`, `f32`, `@points` / `@lines`, link sources). **4.4 must delete the guide's "This build parses the links; until it binds them they read black."** `rows/points.json` += `points:morph`, `points:morph-lfo` (backup `.bak-3.4`; `rows-34.py` rebuilds it); `look34.mjs`. Public `deploy/skill/vjw-shader/SKILL.md` is stale vs the guide (10.7).

#### 3.5 [x] The points built-in and the count report
Invoke the `ponytail` skill (full) before writing code.
- **Goal:** one shipped scene shows the new points; the lead knows what each count costs.
- **Files:** `scenes/builtin.ts` and its test; scratch `scratchpad/gpu-engine/counts.json` (REPORT arms).
- **Reads:** design L585 (the stage 3 measure), L1034 (D8); how `scenes/builtin.ts` holds an inline toy node, if it does (if no built-in holds one, the coder reports it and stops: the lead decides the storage).
- **Behaviour:** a built-in with one points toy and `post`, `star: false`. The arms: counts 65 536, 131 072, 262 144, 524 288 at sprite sizes 1, 2 and 4 px.
- **Tests (Vitest):** T-BI1 (the built-in parses; `splitToy` gives 0 issues).
- **Gate:** GATES; H2 `points` with the built-in, on the branch, before the merge. Then **G3**; the count table is a report.
- **User sees:** the new built-in in L.
- **Needs:** 3.4, 2.8.

### Stage 4 — compositor

#### 4.1 [x] The document: `xf`, blend `mask`, `name`, 8 layers (pure)
Invoke the `ponytail` skill (full) before writing code.
- **Goal:** the document holds the compositor's new fields.
- **Files:** `doc.ts`, `edit.ts`, `ui/Panel.tsx` (the import only); tests in `doc.test.ts`, `edit.test.ts`.
- **Reads:** design L130-138, L147-151, L860-864; `doc.ts:9-118`; `edit.ts:9-12,120-150`; this plan § Knobs (`xf` ranges).
- **Behaviour:** `Blend` gains `'mask'`. `LayerDoc.xf?` (clamped), `LayerDoc.name?`, the four new `bind` keys. `LAYERS_MAX` is 8 and is exported once from `doc.ts`; the copies in `edit.ts:10` and `ui/Panel.tsx:25` are deleted. `edit.ts` gains `setXf` and `setName`. `v` stays 1; an absent field stays absent.
- **Tests (Vitest):** T-XFD1 (parse and clamp). T-NAME1 (the charset and the length). T-L8 (8 layers pass, 9 fail). T-MASKD1. T-V1PIN (a stored copy of 5 shipped built-ins round-trips byte-equal). **T-C8b**, part 1 (a name survives `addLayer` and `moveLayer`).
- **Gate:** GATES.
- **User sees:** "+ layer" allows 8 layers.
- **Needs:** 2.8 merged (`edit.ts`).

> **Drift from 4.1 (merged after 96a0889):** `doc.ts`: `LayerDoc.xf? {x, y, scale, rot}` (all four required, clamped x/y 0..1, scale .1..4, rot −180..180), `name?` (`/^[a-z0-9_-]{1,32}$/`), bind keys `opacity, speed, x, y, scale, rot`, `export LAYERS_MAX = 8` (Panel, Stack, edit import it); `edit.ts` `setXf` / `setName` (return the old value; `undefined` deletes). Fixture `doc.v1pin.jsonl` (T-V1PIN). **Blend `'mask'` is NOT on dev:** it waits on branch **`gpu-4.1-mask`** (3ddbf99: `Blend` + parser + T-MASKD1) because `live.ts:288` `BLENDS` is a `Record<Blend…>` (typecheck fails) and `live.ts:729` would throw on `BLENDS.mask`. **4.2 merges `gpu-4.1-mask` first** and draws the matte. Until 4.2: `xf` / `name` are ignored by the renderer; binds on x/y/scale/rot are refused softly (`layer: cannot bind x`). Stale 4-layer strings for 4.2: `live.ts:1022` ("The scene has 4 layers…"), `:936` comment, `ui/Clips.tsx:93` comment; `ui/Panel.tsx:27` blend list lacks `mask` (4.5). `setName` does not validate (Save does via `parseScene`).

#### 4.2 [x] `gl/live.ts`: `xf`, blend `mask`, 8 layers
Invoke the `ponytail` skill (full) before writing code.
- **Goal:** a layer is placed, scaled and turned at the composite; a layer can be a matte.
- **Files:** `gl/live.ts`; scratch `scratchpad/gpu-engine/comp.mjs`, `rows/xf.json`.
- **Reads:** design L130-131, L527, L586, L826-830; `gl/live.ts:207-272`, `:504-578`; `scenes/frame.ts:1-53` (the 0..1 centre convention).
- **Behaviour:** a layer with `xf` leaves the fast path and is drawn through the composite with its transform; its four keys follow their bindings. Blend `mask`: the layer's alpha multiplies everything below it; its opacity fades the mask toward no mask. Both work in legacy and post scenes. A doc without the new fields takes today's path.
- **Tests (headless):** T-XF1 (a layer at `scale` .5, `x` .25: its pixel centroid sits at a quarter of the width). T-MASK1 (a half-plane matte hides half of the layers below; at opacity 0 it hides nothing).
- **Gate:** GATES; PIN; H2 `xf` (`x` and `scale` bound to the kick), rule (a).
- **User sees:** nothing until 4.5 (no control yet); a hand-edited JSON works.
- **Needs:** 4.1, 3.3.


#### 4.3 [x] Link grammar: `below`, `layer:<name>`, `input`, `// @image alpha` (pure)
Invoke the `ponytail` skill (full) before writing code.
- **Goal:** a code can name what it reads from the layer stack, and can keep its alpha.
- **Files:** `fx/toy.ts`, `fx/glsl.ts`; tests in `fx/toy.test.ts`, `fx/glsl.test.ts`.
- **Reads:** design L73 (A6), L133, L140, L826-830 (C6 b), L855-864 (C8); `gl/scene.ts:19-24`; `fx/glsl.ts:60-70`.
- **Behaviour:** the channel sources `below`, `layer:<name>` and `input` parse. `// @image alpha`: the image pass keeps the alpha its code wrote, and the def carries `alpha: 'straight'`. Without the option a toy still forces alpha 1 (T-A1). New pure function `resolveLink(doc, layerIndex, name)`: the layer of that name below the consumer, or none.
- **Tests (Vitest):** **T-C8b** (after `addLayer` and `moveLayer` a toy that reads `layer:arch` resolves to the same layer document; moved above the consumer it resolves to none). T-LNK1 (`layer:` with a bad name is a rule-2 warning). T-ALPHA1 (the def with and without the option).
- **Gate:** GATES.
- **User sees:** nothing (no binding yet).
- **Needs:** 3.1, 4.1.

> **Drift from 4.3 (merged after 44691f0):** `fx/toy.ts`: channel sources `below`, `input`, `layer:<name>` (`LAYER_NAME` = `/^[a-z0-9_-]{1,32}$/` now lives in `fx/toy.ts`, imported by `doc.ts` — `toy.ts` must stay import-free, Node runs it via `shaderfile.ts`); a bad name = comment + rule-2 warning; `// @image alpha` → `ToyPass.alpha`, `wrapToy(code, alpha?)` drops `_o.a = 1.0`, `toyDef` sets `alpha: 'straight'` (read by `gl/scene.ts` `straight()`); `resolveLink(doc, i, name)` typed by shape, returns the lowest same-name layer below `i`. Until 4.4: link channels bind `undefined` → read black, no error; `input` on a generator raises no issue yet (T-LNK3). **[DONE in 4.2] MUST-FIX (flash safety, I-FL1):** in a legacy scene the node limiter (`live.ts` ≈ 440, the `LIMIT` program ≈ 186-193) measures the rgb of the raw image only; a `// @image alpha` toy's visible light is rgb × a after the composite, so an alpha-only flicker escapes it. Post scenes are covered by the scene limiter. Fix: measure premultiplied (rgb × a) for a straight-alpha def, with a headless T-test (alpha-only 8 Hz flicker → limited). No push to master before this lands. Also: buffer passes force alpha 1 (`wrapToy`) — a Shadertoy buffer keeping state in `.a` loses it (note for 3.4 / the guide); the guide's `@channel` list is stale (3.4 / 10.7).

> **Drift from 4.2 (merged after 4a25f8a; `gpu-4.1-mask` merged in and deleted):** `live.ts`: a layer with `xf` leaves the fast path; both composites place it through `placed()` in the shared shader snippet (centre x, y 0..1 of the stage, y up; `rot` degrees CCW; `scale` in height units, `frame.ts` convention, aspect kept; 1 px AA edge; outside the box the layer is absent for every blend — a placed matte hides everything outside its box); `x/y/scale/rot` are bindable layer inputs (a bound `scale` clamps .1..4); a bind without an `xf` stays refused softly. Blend `mask` = mode 4: `dst × mix(1, a, op)`, alpha too. The camera person mask follows a moved picture. **I-FL1 fix:** a straight-alpha toy's node limiter measures by blend: normal → rgb × a (premultiplied mipped copy `pm`, freed in `freeLim`); `mask` → alpha; other blends → rgb as before (FLASH 17 → 0 steps/s; FLASH-MASK, FLASH-ADD). Harness `comp.mjs` (11 checks), `rows/xf.json` (`xf:kick`, `xf:kick-post`), `rows/xf-stress.json`. **For 4.4 (add to its scope):** (1) `wrapToy` keeps buffer-pass alpha (design §2.3; today `_o.a = 1.0` in every pass, so `f32` state is 3 channels) — check the two multipass examples still look the same; (2) a straight-alpha toy under add / screen / max / multiply ignores alpha (transparent pixels add colour) → premultiply it for those blends, as `native/model` does; (3) delete the guide's "This build parses the links; until it binds them they read black." in both copies. **For 4.5:** `Live` has no `setXf` (the renderer reads all four keys or none; `panel.setValue` of `x` alone on a layer without `xf` gives NaN) → write all four keys or delete them, then rebind; `ui/Panel.tsx:27` blend list lacks `mask`. **Hardening:** in a legacy scene no limiter sees light from a bound `xf` / `opacity` (composite-stage light; `xf-stress` 22 steps / 15 s, ≤ 2/s at the fixture's kick rate; post scenes 0); an ISF / native matte has no node limiter.

#### 4.4 [x] `gl/live.ts`: bind `below`, `layer:<name>`, `input`
Invoke the `ponytail` skill (full) before writing code.
- **Goal:** one shader's output is another shader's input texture.
- **Files:** `gl/live.ts`; `editor/shaders/reflection.glsl`, `editor/shaders/matte.glsl` (new); scratch `comp.mjs`, `rows/xf.json` (grow).
- **Reads:** design L73, L107, L133, L739, L855-864; Skeptic L102; `gl/live.ts:99`, `:525-565`.
- **Behaviour:** `below` binds everything composited so far: the shot in a legacy scene, `hdr` in a post scene; on the bottom layer it binds the 1x1 black texture and warns once. `layer:<name>` binds the last target of that lower layer, which is kept for it (float in a post scene); none = black and one warning. `input` binds the node before, and is legal only for a toy in `fx`; on a generator it is an issue. No pass ever samples the target it draws into. Toy-class nodes that read links keep the node limiter in a legacy scene.
- **Tests (headless):** **T-C8a** (a post scene whose layer 0 toy has `// @channel0 below`: `NO_ERROR`, the stage keeps drawing). **T-C6b** (a matte toy with `// @image alpha` and `fragColor = vec4(0.)` under blend `mask` hides the layers below). T-LNK2 (a toy that reads `below` shows the lower layers flipped; `layer:arch` shows that layer alone). T-LNK3 (`input` on a generator: an issue, the last good node plays).
- **Gate:** GATES; PIN; H2 `xf` with the two examples, rule (a). Then **G4** (M2 by hand).
- **User sees:** the "Reflection" and "Matte" examples.
- **Needs:** 4.2, 4.3.

> **Drift from 4.4 (merged after 7222bae):** `live.ts`: `below` binds acc (shot legacy / `hdr` post; bottom layer → `black` + one warning per node build); `layer:<name>` resolved **every frame** through `resolveLink`, the linked layer's last node draws into its own `kept` target (float in post) and that layer leaves the direct path (a `kept` target stays until its layer is freed or `setPost`); `input` binds `src`; a generator reading `input` is an issue (`toyPasses(…, gen)` from `toyNode`, `buildLayer`, `setGen`). `uPremul` in both composites: a straight-alpha toy is premultiplied under every blend except normal / mask (multiply: transparent → black, native/model's N3 rule); node limiter `seen = 'premul'` for those. `fx/catalog.ts` `wrapPass`: buffers keep alpha (the multipass examples are byte-identical). Examples `reflection.glsl` (synthwave water mirror + its own stand-in sky, `sun 0` turns it off) and `matte.glsl` (neon rose; under `mask` the layers show through it). Guide: link sentence + buffer-alpha line rewritten. Harness `comp.mjs` 22 checks (backup `.bak-4.2`), `rows/xf.json` 6 entries (`.bak-4.2`), `row44.mjs`, `stills44.mjs`. **For 4.5:** no panel op to name a layer yet (`edit.setName` exists) — links only via JSON / AI until 4.5. **For 5.1:** `ChannelSrc` lists `camera` / `mask` but `directive()` does not parse them; `link()` needs its own branch or it binds black with a misleading "no layer of that name". G shows only the bottom layer, so `below` / `mask` are visible only in a multi-layer scene built in E.

#### 4.5 [x] Panel controls for the compositor
Invoke the `ponytail` skill (full) before writing code.
- **Goal:** the user reaches `xf`, `mask` and the layer name without JSON.
- **Files:** `ui/Panel.tsx`, `editor/Stack.tsx` (only if the layer head lives there).
- **Reads:** `ui/Panel.tsx` `LayerParams` and `LayerHead`; `edit.ts` `setXf`, `setName`, `setBlend`.
- **Behaviour:** four `xf` sliders with bind controls in the layer's parameters; `mask` in the blend select; a name field in the layer head that accepts only the allowed characters. Each change is one undo step through the existing `panel` calls.
- **Tests:** none new (the logic is 4.1's); the existing `editor/layers.test.ts` stays green.
- **Gate:** GATES; one browser check: the CP5 demo's first line.
- **User sees:** the `xf` sliders, the `mask` blend, the name field.
- **Needs:** 4.1.

### Stage 5 — video textures

> **Drift from 4.5 (merged 2bcbc07):** the name field is the first row of the layer's params, not in the head (the head is full in E); the head title shows `N · <name> · <generator>` read-only. `live.ts`: `Live.setXf(layer)` (all four keys or none, then `bindAll()`); `op.setXf`; `panel.setXf(layer, xf | undefined, key?)` (slider drags keyed `${i}/layer/${k}` = one undo step, no re-render; the switch re-renders); `op.setName` / `panel.setName` via `act` + `restructure`. No MIDI on the xf sliders (MIDI goes through `panel.setValue`). Open (backlog): E has no undo key; transform off with x…rot bound leaves a stale "cannot bind x" error (`live.ts` never clears old errors). Evidence `evidence-4.5/`, harness `e45.mjs`.

#### 5.1 [x] Channels `camera` and `mask`
Invoke the `ponytail` skill (full) before writing code.
- **Goal:** a user shader reads the live video and the person mask from the one capture.
- **Files:** `fx/toy.ts`, `gl/live.ts`; tests in `fx/toy.test.ts`; scratch `scratchpad/gpu-engine/cam.mjs`.
- **Reads:** design L140, L209, L225; `camera/camera.ts:79-90`; `scenes/camera.ts:40-50`; `camera/users.test.ts`; `scratchpad/m0/m0.mjs` L18-22 (the fake camera).
- **Behaviour:** the sources `camera` and `mask` parse. A node with either holds one camera user while it lives and releases it at dispose (the `native/camera` rule). The channels bind `cam.tex` and `cam.mask`; with the camera off they bind black. No second capture is opened.
- **Tests:** T-CAM1 (Vitest: the grammar; the user count is 1 per node and 0 after dispose). T-CAM2 (headless, fake camera: a toy that shows `camera` x `mask` draws the person; `getUserMedia` was called once).
- **Gate:** GATES; PIN; H2 `camera` (one entry), rule (a).
- **User sees:** a toy that reads `camera` shows him.
- **Needs:** 4.4.


> **Drift from 5.1 (merged add4050):** `fx/toy.ts` `directive()` parses `camera` / `mask`; pure `readsCamera(passes)`. `live.ts` `link()` has its own branch for them (ahead of the layer lookup): `camera` binds `cam.tex` only when `cam.live && cam.video && cam.w` (the main UI's Video switch off → black, like native/camera), `mask` binds `cam.mask` when `cam.live`; a toy node holds one camera user (`users.use(!own && readsCamera(tp))`, none on a tile), released in `freeNode()` via `n.release?.()`. Harness: `h2.mjs` opt-in `CAM=1` (needs the fake-device flags in `ARGS`, else exit 2), `cam.mjs` (T-CAM2), `rows/camera.json`; `gate.sh` runs a `camera` row with the fake camera (lead patch). **For 5.2:** `cam.tex` is in frame space (row 0 = top, not mirrored, not cover-fitted) and a toy has no uniform for `cam.xf` → the include must supply the flip / cover-fit / mirror (or a uniform is added); `iChannelResolution` keeps fixed values for these channels → use `textureSize()`. Worktree camera steps need the `web/public/mediapipe` symlink (git-ignored). **For 7.3:** G's channel pickers (`Shader.tsx` ~L315) do not offer `camera` / `mask` yet.

#### 5.2 [x] `#include <camera>` and two camera examples
Invoke the `ponytail` skill (full) before writing code.
- **Goal:** background removal, edges and video-to-points are one include away.
- **Files:** `fx/lib/camera.glsl` (new), `editor/shaders/camera-displace.glsl`, `editor/shaders/camera-points.glsl` (new), `docs/ai-shader-guide.md` and its public copy, `fx/toy.test.ts`; scratch `rows/camera.json`.
- **Reads:** design L225, L547; the outline and Sobel code of `scenes/camera.ts:60-94` (in-repo reuse); `camera/metrics.ts`.
- **Behaviour:** `camera.glsl`: the person cut-out, a Sobel edge, an outline distance, the cover-fit UV. "Camera displace": the video displaced and fed back through an own buffer. "Body of points": a points section that reads `camera` and `mask`. The guide gains the video section.
- **Tests:** T-LIB1 and T-EX1 cover the new files; the drift test stays green.
- **Gate:** GATES; H2 `camera` with both examples on the fake camera, rule (a). Then **G5**; the `camera/metrics.ts` probe is a report.
- **User sees:** the two camera examples.
- **Needs:** 5.1, 3.4.

### Stage 6 — the grade (L4)

> **Lead call 2026-12-05:** 6.1 runs before the U2 verdict (pure flash logic in `gl/post.ts`, no look in it); 6.2 / 6.3 likewise (the grade defaults equal 2.3's output). Only 2.9 (the twin replaces the original) waits for U2.

#### 6.1 [x — fallback taken, no code merged] `flashGate`: one frame, one slot
Invoke the `ponytail` skill (full) before writing code.
- **Goal:** two ⚡ inputs that rise in one frame count as one flash.
- **Files:** `gl/post.ts`, `gl/post.test.ts`.
- **Reads:** design L870-887 (C9); `gl/post.ts:42-62`; `gl/live.ts:76-84`, `:514`; `audio/history.ts` where it reads `flashOnsets`.
- **Behaviour:** an onset in a frame that already holds an allowed onset (the newest entry of `onsets` equals `t`) is allowed and spends no slot. The cap stays 3 allowed frames in any second. No wider time window. After the change the history's `flash` lane counts frames, not inputs; its comment says so.
- **Tests (Vitest):** **T-C9** (two `FlashState`s on one array with a 2 Hz kick for 10 s: both are allowed on all 20 kicks; at 4 Hz at most 3 frames are allowed in any second). The existing flash tests stay green.
- **Gate:** GATES; the lead runs H2 `hit` on every built-in with 2 or more ⚡ inputs, rules (a) and (b). If it fails: revert the line; 8.1 then allows one ⚡ per post scene.
- **User sees:** scenes with two ⚡ inputs flash together instead of taking turns.
- **Needs:** 2.9 or the U2 verdict.

> **Result of 6.1 (2026-12-05, lead call: the plan's fallback):** the line (`if (onsets.at(-1) === t) return …`) made T-C9 green but **H2 `hit` failed** on 30 built-ins with ≥ 2 ⚡ inputs (base = the unchanged build, `scratchpad/vs3-engine/h2.hit.c61-pre.json`, 30/30 (a) PASS): rule (a) FAIL bloom-glitch 4/1 s, vs3-limitless 6/1 s; rule (b) FAIL 10/30 (led-grid / logo-grid-pulses 22 vs 11). Cause: today the per-input count half-lights the second DnB kick of each bar; one slot per frame lights both kicks fully, and two inputs lit together cross .10 on 2–3 frames in a row. The design premise "two inputs in one frame = one step" does not hold for H2's per-frame luma. **Branch dropped, nothing merged; the per-input rule stays** (the `live.ts` L100-102 comment stays true). **For 8.1:** allow one ⚡ per post scene (the plan's fallback). **For 6.2:** `rows/hit.json` (30 built-ins, from `evidence-6.1/hit-list.mjs`) + the base `h2.hit.c61-pre.json` are ready; the twin with `post.bind.hit` joins the row; `gate.sh` runs extra rows without BASE, so pass BASE by hand. Evidence `evidence-6.1/`.

> **Drift from 5.2 (merged 65d137e):** `fx/lib/camera.glsl`: `camUV(cam, uv[, mirror])` (stage uv → frame uv: v flip, cover fit by `textureSize(cam)` vs `iResolution`, mirror by default), `camPerson(mask, c)` (.35–.65 feather), `camSobel(cam, c)` (new, not reused: `scenes/camera.ts:60-94` holds only the mask-gradient outline), `camOutline(mask, c)` (px distance to the .5 line; exact for 16:9, `ponytail:` note for 4:3); no `dFdx`, vertex-safe. Examples "camera displace" (A feedback + curl flow + Sobel cyan) and "camera points" (129 600 points, file-stem label, not "Body of points"). Guide § 9 Video + § 7 rows. **For 9.1 (owns `live.ts`):** add `uniform vec4 iCamXf` = `cam.xf` to the toy uniforms (camUv = stageUv·xf.xy + xf.zw, stage y down) and let `camUV` use it: a clip stops showing mirrored, the fit holds with Video off, `camOutline` exact for any aspect. Open: the app's drop flash (`post.ts` `postFor`) fires at dnb174 33.59 s and lands in whichever H2 camera entry covers it (entry step counts depend on the slot); SKILL.md / guide § 2 / THIRD_PARTY.md lag (backlog).

#### 6.2 [x] The finish's grade and `hit` ⚡
Invoke the `ponytail` skill (full) before writing code.
- **Goal:** a scene-wide grade, and one legal way to light a hit.
- **Files:** `gl/finish.ts`, `gl/finish.test.ts`; scratch `rows/hit.json`.
- **Donor:** the FINISH text of `vs3/host.ts:101-119` (aberration, vignette, grain), used with permission (2026-11-19): its credit line stays.
- **Reads:** design L175, L505, L525, L588; `gl/post.ts:50-62,108-114`; how a native declares `flash` (`fx/types.ts:17`).
- **Behaviour:** new inputs `aber`, `vignette`, `grain`, `contrast`, `saturation`, `tint`, and `hit` with `flash: ['hit']`. All run inside the finish pass: no new pass. At the defaults the output equals 2.3's. `hit` goes through `flashGate` and `heatStep` on the scene's shared budget; the scene limiter stands behind it.
- **Tests:** T-FIN5 (Vitest: the def). T-FIN6 (headless: at the defaults the twin holds the pin rule against the build before this step). T-FIN7 (headless: `hit` bound to a 4 Hz kick lights at most 3 frames in any second).
- **Gate:** GATES; PIN; H2 `hit` (the twin with `post.bind.hit` on the kick), rule (a).
- **User sees:** the grade sliders and a kick glow in the Look block.
- **Needs:** 6.1, 2.8.

> **Drift from 6.2 (merged b93e449):** `native/finish` inputs `aber` 0–4, `vignette` 0–.8, `grain` 0–2, `contrast` .5–2, `saturation` 0–2, `tint` colour (alpha = amount), `hit` 0–1 with `flash: ['hit']`; one pass: aberration taps → bloom + `bloom × hot` → exposure → contrast / saturation / tint → NaN guard + curve → vignette / grain → dither; bloom passes also run while `hot > 0`; a full hit adds 1× bloom (fixed). The Look block lists the new inputs by itself (no `Panel.tsx` change). T-FIN6 uses its own pin `fin6.pin.json` + A/A base `pin.fin6pre.json`. T-FIN7 binds `release: .05` (KICK_HIT's .2 holds a 4 Hz kick half lit: one long onset). `rows/hit.json` += `hit:cosmic-portal-hdr` (`post.bind.hit` = KICK_HIT). **H2 hit base widened by the lead** → `vs3-engine/h2.hit.base.json` (c61-pre + 2 runs on pre-6.2 dev + the coder's pre-build noise runs + vs3-synapse's 6 legacy runs); 6.2's (b) then passes 30/30; `gate.sh` passes `h2.<row>.base.json` as BASE when present. Pre-existing: bloom-glitch and vs3-limitless hit 4 steps/s in 1 of 3 runs on the pre-6.1 build (→ `agents/hardening.md`). **For 6.3:** presets hold finish inputs only; the 6.2 inputs are presettable.

#### 6.3 [x] Look presets
Invoke the `ponytail` skill (full) before writing code.
- **Goal:** the user picks a look in one click.
- **Files:** the file that holds the node presets (graphify: "node presets"; `presets.ts` has the test `presets.test.ts`), `ui/Panel.tsx`.
- **Reads:** design L75 (A8), L548; the presets code as found.
- **Behaviour:** 5 named presets for `native/finish` through the existing node-preset plumbing, shown in the Look block. A preset holds finish inputs only. A preset change glides through the node's slew; it never steps.
- **Tests (Vitest):** T-LP1 (every preset key is a finish input and every value is in range).
- **Gate:** GATES; H2 `post` with a preset switched 8 times per second, rule (a). Then **G6**.
- **User sees:** look presets.
- **Needs:** 6.2.


> **Drift from 6.3 (merged ceec1ae):** `presets.ts` `LOOKS` (Clean = the finish defaults, Film, Neon punch, Bleach, Dream; each holds the same 8 keys bloom / radius / aber / vignette / grain / contrast / saturation / tint; no `exposure`, no `hit`), merged into `factory('native/finish')`, hidden from the Presets browser; `presetOf` compares colours item by item; `Panel.tsx` `Looks` picker in the Look block (`panel.setValues(POST, values, true)`: 1.8 s glide, one undo step, "custom" after a slider move). `row.mjs` opt-in key `post.preset` (backup `.bak-6.3`); `rows/post.json` += `post:twin-look-8hz` (pins `post.exposure 1.2`). Open (backlog): `live.ts` keeps one glide per scene, so a scene-preset pick during a look's glide makes the look's grade jump (and the reverse); the scene limiter stands behind it.

### Stage 7 — the G editor

#### 7.1 [x] Tabs over the sections
Invoke the `ponytail` skill (full) before writing code.
- **Goal:** the author edits one pass at a time; the code stays one string.
- **Files:** `editor/sections.ts` (new, pure), `editor/sections.test.ts` (new), `editor/Shader.tsx`.
- **Reads:** design L189, L229 with L923 (L8), L549; `editor/Shader.tsx` (whole); `fx/toy.ts` `splitToy`.
- **Behaviour:** `sections(code)` lists the tabs (Common, A-D, Image, Points, Lines) with each one's line range. `replaceSection(code, tab, text)` and `addSection(code, kind)` return a new code. The textarea shows the active tab's text; an error click jumps to its tab and line. A code without a directive has one tab, as today.
- **Tests (Vitest):** T-TAB1 (replacing one section leaves every other byte equal). T-TAB2 (`addSection` appends a valid directive; `splitToy` on the result has 0 issues). T-TAB3 (a single-pass code round-trips byte-equal).
- **Gate:** GATES; one browser check.
- **User sees:** tabs Image / A / B / Points in G.
- **Needs:** 3.1.

> **Drift from 7.1 (merged after cdc6e4c):** `editor/sections.ts`: `sections(code) → {name, line, text}[]`, `replaceSection(code, tab, text)`, `addSection(code, name)` (name 'common' | 'image' | 'A'–'D' | 'points' | 'lines'); uses `splitToy`'s exported `directive()`, no second parser. Open / load (example, import, AI push) shows the **whole** code, every tab lit (keeps Cmd+Z of a load); a tab click narrows the field to that tab in a **new textarea element** (Chrome's page undo crossed tabs). Error and warning clicks jump to tab + line. "+" offers only missing names; new sections come with starter code that compiles (Points / Lines: a ring). Harness `evidence-7.1/tabs71.mjs`; `g14.mjs` refreshed for the 3.1 form text (backup `.bak-3.1`). A harness `page.fill` into G replaces only the open tab once a tab is clicked. Pre-existing: the title stays "Shader · New shader" after an example loads.

#### 7.2 [x] Channel pickers and mode templates
Invoke the `ponytail` skill (full) before writing code.
- **Goal:** channels are picked, not typed; a new shader starts from a mode.
- **Files:** `editor/sections.ts`, `editor/sections.test.ts`, `editor/Shader.tsx`; `editor/shaders/template-multipass.glsl`, `template-points.glsl` (new).
- **Reads:** design L117, L140, L549, L923; the examples menu in `Shader.tsx`.
- **Behaviour:** per tab, four pickers list the sources that are legal there. `setChannel(code, tab, n, src)` writes or replaces the `// @channelN` line; a default source removes the line. The examples menu gains a "New" group: Classic fragment (today's starter), Multipass, GPU particle scene. "Composite scene" is the layer stack and gets no template.
- **Tests (Vitest):** T-CH1 (`setChannel` sets, replaces and removes; other bytes stay). T-TPL1 (each template: 0 issues, 0 warnings).
- **Gate:** GATES; one browser check.
- **User sees:** channel pickers; three starting modes.
- **Needs:** 7.1, 4.3.

> **Drift from 7.4 (merged 96e0d08):** `edit.ts` `toyCode(d, layer = 0)` (missing / non-toy layer → `undefined`). `Shader.tsx`: a "Layer N" picker (layers that play a toy, with names; G opens on the bottom toy layer); Apply on layer 0 still goes through `panel.setToy`, on a higher layer the code is checked in a throwaway stage-size `tile()` and written with `panel.setGen` (one undo step) — `live.ts` was off-limits; the Channels row offers `layer:<name>` for each named lower layer; a stats line refreshed at 2 Hz (`fps = 1000 / governor.refreshMs` · GPU ms from `gpuMs` or "no timer" · `store.scale` · limited % from `Live.limited` deltas · `@points` counts; natives' points are not counted, no native exposes them). AI parked-draft check reads every layer. **For 7.3 (owns `live.ts`):** give `panel.setToy` a `layer` parameter (≈3 lines) and delete the tile helper in `Shader.tsx` (≈15 lines, marked `ponytail:`). Open (backlog): `engine.ts` `program()` treats a cached failed compile (`null`) as a miss (`if (!info)`), so a bad compile recompiles + logs again; a Run click during a pending compile compiles twice; `Open` is not keyed by scene id (an autopilot cut keeps the old field).

#### 7.3 [x] Buffer preview through the node's output
Invoke the `ponytail` skill (full) before writing code.
- **Goal:** the author looks at a buffer, and the flash gate still holds.
- **Files:** `gl/live.ts`, `editor/Shader.tsx`; scratch `rows/preview.json`.
- **Reads:** design L756-768 (C4); `gl/live.ts` `run()` as 3.2 left it; `:189-205`.
- **Behaviour:** `Live` gets one call that names a buffer of a node to preview, or none. While it is set, the node's output pass is a copy of that buffer, clamped to 0..1 with alpha 1. Nothing else draws to the stage. So the preview passes the node limiter in a legacy scene and the scene limiter in a post scene. Closing G or changing the scene clears it.
- **Tests:** **T-C4** (H2 row `preview`: the reaction-diffusion example with buffer A previewed, in a legacy scene and in a post scene: no luma step above .10).
- **Gate:** GATES; PIN; H2 `preview`. Then **G7**.
- **User sees:** an eye on each buffer tab shows that buffer on the stage.
- **Needs:** 7.2, 7.4, 2.5.

> **Drift from 7.2 (merged after eaae134):** `editor/sections.ts` `setChannel(code, tab, n, src)` rewrites the tab's `// @channelN` line in place or inserts it after the tab's last directive line; the default (0 `audio`, 1–3 `noise`) removes it; an earlier duplicate in the same tab is merged. `Shader.tsx`: the examples menu has a **New** group (Classic fragment = `new.glsl`, Multipass = `template-multipass.glsl`, GPU particle scene = `template-points.glsl`, 65 536 points seed pod) above **Examples** (`aria-label="Load an example"` unchanged); a **Channels** row (four pickers: audio, noise, the code's buffers, below, layer… → name field; no `input`, since G edits a generator) shows only when one pass tab is alone in the field; a pick goes in through `insertText` (one undo step). Harness `evidence-7.2/ch72.mjs`. **For 7.4:** offer lower-layer names in the `layer:` picker once G has a layer target. **For 10.7:** guide L76 still lists "new" and does not mention the New group; `new.glsl`'s header still says buffer tabs do not run.

#### 7.4 [x] The layer target and the stats line
Invoke the `ponytail` skill (full) before writing code.
- **Goal:** G opens any layer's shader, and shows what the scene costs.
- **Files:** `edit.ts`, `edit.test.ts`, `editor/Shader.tsx`.
- **Reads:** design L189, L414, L549, L923; `edit.ts:159-172` (`newShader`, `toyCode`); `gl/engine.ts:173-213` (the timer medians); `quality.ts:4-20`.
- **Behaviour:** `toyCode(doc, layer)` and a layer picker in G that lists the layers whose generator is a toy; Apply writes that layer's node as one undo step. The default is layer 0, as today. One stats line under the editor, refreshed twice per second: fps, GPU ms (or "no timer"), the governor's scale, the limited share, the drawn points. It reads existing numbers; it adds no measurement.
- **Tests (Vitest):** T-LT1 (`toyCode` per layer; a non-toy layer gives `undefined`; a write to layer 2 leaves the other layers byte-equal).
- **Gate:** GATES; one browser check.
- **User sees:** a layer picker and a stats line in G.
- **Needs:** 7.2, 4.1.


### Stage 8 — scene export and import

#### 8.1 [x] `check.ts`: `checkScene`, and the frozen document
Invoke the `ponytail` skill (full) before writing code.
- **Goal:** one pure validator for Import, the relay and the AI.
- **Files:** `check.ts` (new), `check.test.ts` (new), `doc.ts`, `doc.test.ts`.
- **Reads:** design L172-173, L420-438, L782, L829, L863, L945; `doc.ts:24-118`; `bind.ts:30-46` (`SOURCE_IDS`); the bindable rule at `gl/live.ts:353-371`.
- **Behaviour:** `doc.ts`: `SceneDoc.ai?: true`. `checkScene` runs steps 1-5 of design L425-431 and adds: the buffer cap at `known.size`; link names (missing, not below the consumer, used twice = errors); "this mask hides nothing" (a warning); the `splitToy` warnings. An unknown input name is a warning. No GL.
- **Tests (Vitest):** T-CHK1 ... T-CHK5 (one per step, error text with its field path). T-CHK6 (the cap). T-CHK7 (the three link errors). T-CHK8 (the mask warning). **T-DOCPIN** (a fixture that holds every field of the document round-trips byte-equal; an unknown key is dropped; the fixture's key list is the frozen contract).
- **Gate:** GATES.
- **User sees:** nothing yet.
- **Needs:** 4.3, 5.1, 6.2.

> **Drift from 8.1 (merged c11da71):** `check.ts` `checkScene(x, known: { refs, sources, size })` → `{ doc?, errors, warnings }` (each `{ at, pass?, line?, msg }`, `at` = `parseScene`'s field path; `doc` only without errors); `doc.ts` `fail()` attaches the path; `SceneDoc.ai?: true` (other values dropped); T-DOCPIN fixture `doc.pin.json` + a typed key list. `toyDef` / `lib` moved verbatim to pure `fx/toydef.ts` (catalog re-exports). ⚡ rule = the design's "one ⚡ per post scene", counted over every node incl. the finish. "Name used twice" errors only when a link reads a name two layers carry. The binding rule is duplicated in `check.ts` `unbindable` ("kept alike" with `live.ts` `bindInto`). Not checked: texture-size limit (GPU), `below` on the bottom layer. 246 built-ins: 0 errors, 0 warnings. **For 8.2:** `known.refs = new Map([...catalog, [finish.id, finish]])`; `known.sources = [...SOURCE_IDS, ...custom band ids]` (else a custom-band scene is refused).

#### 8.2 [x] One scene as one file, out and in
Invoke the `ponytail` skill (full) before writing code.
- **Goal:** export and import of a single scene with clear errors.
- **Files:** `library.ts`, `library.test.ts`, the L panel file that holds the Export button (graphify: callers of `exportLibrary`).
- **Reads:** design L231 (R10), L441, L804 (C5 rule 1); `library.ts:199-205`, `:326-355`.
- **Behaviour:** "Export scene" downloads one `SceneDoc` as JSON. Import accepts a library file or a single scene, runs `checkScene`, and shows `<field path>: <problem>` on an error; warnings do not block. A built-in's id is saved under a new id (today's rule). Save, Save as and Import store the document without `ai`.
- **Tests (Vitest):** T-EXP1 (export then import: deep-equal but the id rule). T-EXP2 (a broken file: the message, nothing stored). T-AISTRIP (the three hand paths drop `ai`).
- **Gate:** GATES; one browser check. Then **G8**.
- **User sees:** "Export scene" and a single-file Import in L.
- **Needs:** 8.1.

> **Drift from 8.2 (merged 24b44c1):** `library.ts` `exportScene(doc)` (`<safeName>.json`); `importFile` runs `parseLibrary`, then `checkScene` on every scene, the first error refuses the whole file (path relative to the scene, no `scenes[i].` prefix), warnings to the console; `put` drops `ai` (Save, Save as, Import, star toggle); `createLibrary(…, known = appKnown)` (`appKnown`: catalog + finish, `SOURCE_IDS` + custom bands, `shotSize`, dynamic `import()` → build prints INEFFECTIVE_DYNAMIC_IMPORT notes, harmless). "Export scene" button in `editor/Editor.tsx` (L header), not in the P panel. Open (backlog): one bad scene refuses a whole library file and the message does not name the scene; an exported starred built-in imports starred (plays twice in the autopilot); L's header wraps "Save as…" / "Export scene".

### Stage 9 — backward compatibility and resources

> **Drift from 7.3 (merged 91d2b50):** `Live.preview(p?, buffer?)`: the toy's first output pass draws a copy of the buffer (stretched, clamped 0..1, alpha 1), other output passes draw nothing; G: an eye beside each buffer tab (A–D), cleared by a new scene, a layer pick or closing G (eye state kept per scene + layer). `panel.setToy(code, credit, layer = 0)`; 7.4's tile helper deleted. `camera` / `mask` in G's pickers. `nodeAt()` returns nothing for a gone layer. `editor.css` +2 rules. Harness: `vs3-engine/row.mjs` optional row key `"preview": "A"` (backup `.bak-7.3`); `rows/preview.json` 4 entries (RD legacy / post + two 8 Hz strobe controls); `evidence-7.3/pv73.mjs`. Open: with the eye on, the AI's still reads the buffer (stage 10, deferred); the toy limiter caps per-frame change, not the multi-frame swing (8 Hz strobe → 5–9 WCAG pairs/s on either path; the existing swing-limiter backlog item).

#### 9.1 [x] Async compile for the editor
Invoke the `ponytail` skill (full) before writing code.
- **Goal:** a many-pass edit does not freeze the stage.
- **Files:** `gl/live.ts`, `editor/Shader.tsx`.
- **Reads:** design L263 (RA8), L916 (L1); `gl/engine.ts:56-68`; `gl/live.ts:124-128`, `:835-842`.
- **Behaviour:** an async form of `toyNode` compiles every pass through `programAsync`, then swaps. The last good node plays meanwhile. A newer edit wins over an older compile that finishes late. `warm()` keeps its path.
- **Tests (Vitest, fake `programAsync`):** T-ASY1 (two edits, the first resolves last: the second one is on stage). T-ASY2 (a failed compile leaves the last good node).
- **Gate:** GATES; PIN.
- **User sees:** typing in a 5-pass shader stays smooth.
- **Needs:** 7.3.

> **Drift from 9.1 (merged 5979bc6):** `setToy` is async, one lane per layer (`gl/newest.ts`, GL-free "newest edit wins", T-ASY1/2); `toyPasses` / `toyNode` take `compile = false` to run the checks first (refused code never compiles); `engine.ts` `programAsync` shares a compile already running for the same pair; Save / Save as wait for compiles in flight; a cut during a compile drops the edit; a superseded AI push answers "a newer edit replaced this code before it compiled". `iCamXf` (= `cam.xf`) declared in `camera.glsl`; `camUV(…, mirror)` true follows the app (webcam mirrored, clip as filmed); cam52 fit mismatch 0. **Not met in full:** the compile is off the main thread, but the first draw of the new programs still stalls (5 passes × 64 lines: max gap 367 ms vs 383 sync; × 256 lines: 1683 vs 1750) — probably the Metal pipeline build at first draw → optimisation backlog (no ms gates). Clip mirror / Video-off fit / 4:3 outline: UNKNOWN (not measured). Guide L221 still describes the old `camUV` (docs-lag backlog).

#### 9.2 [x] Toy program eviction and the `caps` fallbacks
Invoke the `ponytail` skill (full) before writing code.
- **Goal:** a long editing or AI session does not grow GPU memory without bound.
- **Files:** `gl/engine.ts`, `gl/live.ts`, a test beside the cache.
- **Reads:** design L232 (R11), L513, L1035; the program cache behind `gl/engine.ts:56-68`.
- **Behaviour:** toy programs sit in a bounded cache (64, a knob), evicted by last use; a program of a live node is never evicted. A sized buffer side above `caps`' max texture size fails the node with a message. The step also lists each `caps` fallback with its test (half-float 2.4, RGBA32F 3.3, point size 3.2) in its report.
- **Tests (Vitest, fake):** T-EV1 (80 distinct toys leave 64 programs). T-EV2 (a live node's program survives). T-CAPS3 (the side limit).
- **Gate:** GATES; PIN.
- **User sees:** nothing.
- **Needs:** 9.1.

> **Drift from 9.2 (merged c11da71^2 side: 9673b2e):** bounded toy cache in pure `gl/programs.ts` (`programCache(max, make, makeAsync, free)`: `get` / `getAsync` / `hold`), `TOY_PROGRAMS` 64; built-ins keep an unbounded cache (natives hold programs in closures); `program(vs, fs, toy)` / `programAsync(…, toy)` / `holdToy`; evicted programs deleted with their shaders; failed compiles cached (7.4 bug fixed; the first try of a bad G edit still compiles twice by 9.1's design); a late async duplicate is freed. `caps.sideLimit` refuses a sized side above `maxTextureSize`. `editor/tiles.ts` passes the toy flag. ev92: 80 G edits → 64 toy programs (83 compiled). caps fallbacks: half-float + RGBA32F headless-tested only; the point-size clamp has no test (UNKNOWN). Any new toy compile must pass `toy = true`.

#### 9.3 [x] (RESUMED by the user 2026-12-13; was ⏸ deferred 2026-12-05) The done-criterion built-in (a scene step; the lead may run it on the Fable scene coder)
Invoke the `ponytail` skill (full) before writing code.
- **Goal:** the user's done criterion as one shipped scene.
- **Files:** `scenes/builtin.ts` and its test; scratch `rows/done.json`, `done-counts.json`.
- **Reads:** spec L64-67; design L234-245 (the six layers), L1034 (D8).
- **Behaviour:** the layers of design L237-243 plus `post` with `hit` on the kick; `star: false`. The report states each point count tried and its REPORT numbers.
- **Tests (Vitest):** T-DC1 (`checkScene` gives 0 errors; 6 layers; a 3-sided frame; `post`).
- **Gate:** GATES; H2 `done` on the branch before the merge. Then **G9**.
- **User sees:** the done-criterion scene in L.
- **Needs:** 4.4, 5.1, 6.2, 8.1.

> **Changed during implementation (9.3, Fable scene coder, 2026-12-13):** `builtin:emerald-gate` «Emerald Gate», unstarred, after Emerald Drift; four inline toys (`toy/gate-field` 262 144 points in 384 lines on halo → funnel → shell → valley; `toy/gate-hall` raymarch on `<sdf>`; `toy/gate-floor` reads `below`; `toy/gate-white`). (1) **A 4th toy:** `native/outline` draws a cyan-white line and has no colour input, so the outline layer's `fx` holds `toy/gate-white` (reads `input`, writes its brightest channel): the white outline without a change to the native. (2) **One ⚡:** `post.hit` ← kick; the frame's `hit` and the outline's `glow` stay unbound (`POST_FLASH_MAX` 1). (3) **The hall's `res` is 0.75** and its toy marches only the frame's triangle (`cut`, the frame's place written into the toy: size 1, y 0.45): a frame moved or resized in E needs `cut` off. (4) **`library.test.ts`:** the scene holds `native/camera` + `native/outline`, so `needsCamera` puts it in the `camera` group (5 built-ins, was 4; it sits out of the rotation with no live camera, plays empty on a hand pick); two expectations updated. (5) T-DC1 lives in `scenes/builtin.test.ts` with `contract.test.ts`'s four import mocks. (6) Camera layer: `values.cut` 1 (design L240), not the layer `mask`. REPORT (never a gate; measured under outside load, another lane's camera harness on the same GPU): billed GL ms at scale 1, 1728×1118, dnb174-arr, fake camera: 262K p50 16.6 / p95 19.2–21.6; 65K 16.3 / 18.9 · 131K 17.1 / 25.2 · 524K 17.8 / 23.8 (the count is not the cost; the six half-float layers and the finish are); the governor settles at scale 0.6 (GL p50 6.2 / p95 9.3). Same session: Emerald Drift p50 6.1 / p95 10.1. H2 `done` on the branch: exit 0, (a) PASS, steps 0 (max 0 / 1 s), luma .280; the 8 Hz exposure stress 2 steps (max 2 / 1 s).


### Stage 10 — AI scene authoring

#### 10.1 [x] The generic relay route (the epic's one relay change)
Invoke the `ponytail` skill (full) before writing code.
- **Goal:** one route carries every new call; the relay is redeployed once.
- **Files:** `deploy/ai-relay.mjs`, `web/vite.config.ts`, `ai-relay.test.ts`, `deploy/README.md`.
- **Reads:** design L397-400, L476-483, L916-918 (L1-L3); `deploy/ai-relay.mjs` (whole); `web/vite.config.ts:76-120`; `deploy/README.md:50-60`.
- **Behaviour:** `POST /__ai/call { what, ... }`: the relay checks the token, the room and the body size (`CALL_MAX`), then forwards `what` and the body to the room's editor. It knows no call name. One exported wait constant serves `call` in the relay and in the dev channel, which builds `{ ...data, id, what }` as the relay does. The four old routes do not change. The README names the one nginx line.
- **Tests (Vitest):** T-RL1 (a call without a token, with a bad room, or above the size is refused; a good one reaches the editor with its `what`; an unknown route still answers 404 with the guide pointer). T-RL2 (the dev channel forwards the same shape). The existing relay tests stay green.
- **Gate:** GATES.
- **User sees:** nothing until he redeploys the relay (after G10).
- **Needs:** nothing.

> **Drift from 10.1 (merged after 96a0889):** `deploy/ai-relay.mjs` exports `CALL_MAX` (2 MiB) and `CALL_WAIT` (30 s); `POST /__ai/call {what, …}`: token 401 → room 400 → size 413 → not-an-object 400; forwards `{...body, id, what}` (the relay's `id` wins); no call names (the editor's `answerAsk` holds the whitelist; today an unknown `what` answers `what: push, state or export, not <what>`). Dev channel `POST /call` in `vite.config.ts` (403 other-site Origin, 415 non-JSON), same shape; the dev `ask` spread is now `{...data, id, what}`. `deploy/Dockerfile` copies `deploy/ai-relay.mjs` (vite.config imports it). No new nginx line (`client_max_body_size 3m` fits). **For 10.5:** a `call` does not honour `still:false` / `?still=0` as `POST shader` does — a png answer can pass ChatGPT's 100 000-char limit. **For 10.6 / 10.7:** the guide, CLI and skill do not name `/__ai/call` yet.

#### 10.2 [x] Read-only calls: `contract`, `scene.get`, `scene.check`
Invoke the `ponytail` skill (full) before writing code.
- **Goal:** an AI reads the engine's contract and validates a scene without touching the stage.
- **Files:** `contract.ts` (new, pure), `contract.test.ts` (new), `shaderfile.ts`, `shaderfile.test.ts`, `editor/Shader.tsx`.
- **Reads:** design L402-438, L448, L782, L917 (L2); `shaderfile.ts:63-91`; `bind.ts:30-46`.
- **Behaviour:** `answerAsk` holds the whitelist and checks every field; an unknown `what` lists the calls. `contract`: `v`, `limits` (code chars, layers, `BUFFER_BYTES_MAX`, `POINTS_MAX`, the call size), `sources`, `blends`, `refs` (id, kind, inputs with type, range, default, ⚡), `lib`, `caps`; built at run time from the catalog, `SOURCE_IDS` and `doc.ts`. `rev` = the draft's edit counter. `scene.get`: `scene`, `rev`, `saved`, `errors`. `scene.check`: `checkScene`, then every pass compiles through the async path; GLSL errors carry `pass` and `line`; the stage does not change. An answer above `RESULT_MAX` becomes `error: "the answer is too large"`.
- **Tests (Vitest):** T-CON1 (every catalog id and every source is in `contract`). T-ASK2 (the whitelist). T-ASK3 (the size rule). T-CHKASK (a check never changes the draft or `rev`).
- **Gate:** GATES.
- **User sees:** nothing.
- **Needs:** 8.1, 9.1.

> **Drift from 10.2 (merged bbca2c9):** `contract.ts` (pure): `{ v: 1, limits: { codeChars 65536, layers 8, bufferBytes, points, callBytes, drawSize, postFlashBinds: 1 }, sources, blends, refs[{ id, name, kind, inputs[… flash?] }], lib, caps }` (285 KB, 273 refs). `scene.get` → `{ scene, rev, saved, errors }`; `scene.check` → checkScene + `live.ts` `checkToy(n, gen)` (async compile of every pass, no swap), errors `{ at, pass?, line?, msg }`; compiles even when bindings fail (one answer holds both). `edit.ts` `rev()` = ONE page-wide edit counter (+1 in `editable()`, undo/redo included). `shaderfile.ts` mirrors `RESULT_MAX` / `CALL_MAX` (pinned to the relay by a test). Read-only calls answer while paused. Exports: `library.ts` `appKnown`, `doc.ts` `BLENDS`, `check.ts` `POST_FLASH_MAX`. **For 10.3:** a page-wide `rev` does not identify the scene → `base` should pair `rev` with the draft's `scene.id`. **For 10.5:** a too-large push answer hides that the push played → drop the PNG, keep the rest. **For 10.7:** `contract` is 285 KB, ≈ 3× ChatGPT's 100 000-char Action limit → a slim form (e.g. `contract { refs: false }` or per-kind) for ChatGPT. Pre-existing: `warm()` compiles only a toy's main image program, not every pass (first-draw stall backlog).

#### 10.3 [x] Writing calls: `scene.put`, `scene.open`, `scene.save`, `scene.list`
Invoke the `ponytail` skill (full) before writing code.
- **Goal:** an AI plays and saves a scene, and cannot change a scene that a hand saved.
- **Files:** `aisave.ts` (new, pure), `aisave.test.ts` (new), `shaderfile.ts`, `editor/Shader.tsx`.
- **Reads:** design L409-412, L436, L441, L448, L803-809 (C5), L894 (C10), L1033; `library.ts:185-205`, `:262-279`; `edit.ts:145-170`.
- **Behaviour:** `base` is required on all three writing calls; stale or missing: refused with the current `rev`, nothing changes. `scene.put`: check, compile, then one undo step; any error changes nothing; after 1.5 s of play it answers `rev`, `png?`, `stats`, `warnings` (the limited-share warning of § Knobs; no ms warning). The S.4 pause covers it. `scene.open` is refused over unsaved hand edits. `scene.save`: the save target of design L805; sets `ai: true`, `star: false` and the `rework` mark; answers `id`, `name`, `created`, `rotation: false` and the reason. No call deletes, renames, stars or marks another scene.
- **Tests (Vitest):** **T-C5b**, **T-C5c**, **T-C10** (design L813-814, L896). T-PUT1 (an error leaves the draft and `rev`). T-PAUSE2 (a put while paused is refused).
- **Gate:** GATES; one headless check: a put through the dev channel plays and returns a still.
- **User sees:** an AI-saved scene appears in L under Rework as "<name> (AI)".
- **Needs:** 10.2, S.4, 8.2.

> **Drift from 10.3 (merged 847c495):** pure `aisave.ts` (`scenePut`, `saveTarget`, `aiName`, `handEdits`, `playWarnings`, `REWORK`, `KEPT`); `shaderfile.ts` CALLS = 10 (+ `staleBase`, `PAUSED_WRITE`, `BUSY`, `PARKED_PUT`); `live.ts` `panel.setDoc(doc)` (whole doc, one undo step); `edit.ts` `setDoc()` + `nextScene()` (rev +1 on every change of the edited scene, called once in `app.ts`); `library.ts` `putAi()` (keeps `ai`, star false, rework mark, refuses a hand-saved or built-in id; the hand `put` still strips `ai`). Answers: put `{ rev, stats, warnings, png? }` (stats = 7.4's line: fps, gpuMs|null, scale, limited, points); open `{ sceneId, base }` → as scene.get; save `{ sceneId, name "(AI)", created, rotation: false, reason, rev }`; list `{ scenes[{ id, name, star, created, ai? }] }` (≈ 249 scenes, 18 KB, answers while paused). Extra refusals: busy (typing in G / compile in flight), a put with a parked code. A put keeps the draft's id / star / created, drops `ai`. G follows an opened scene. **For 10.4 (must fix):** after an AI put + save on a hand-saved scene S, S's in-memory draft still holds the AI's content (stored doc unchanged) → a later hand Save on S would write the AI's work over his scene. After `scene.save` lands in a new AI scene, the editor moves to that scene and S's draft reverts to its stored doc (as Save as does). **For 10.7:** `scene.list` holds ≈ 240 built-ins → a slim form (e.g. `mine: true`) for ChatGPT. Harness host: Vite binds `localhost` (::1); use `localhost`, not 127.0.0.1.

#### 10.4 [x] Versions on the ring
Invoke the `ponytail` skill (full) before writing code.
- **Goal:** an AI checkpoints and restores its own work.
- **Files:** `aidb.ts`, `aisave.ts`, `aisave.test.ts`, `shaderfile.ts`.
- **Reads:** design L413, L442, L806; `aidb.ts` (S.2).
- **Behaviour:** `version.save { note?, base }` stores the draft in the ring of the save target. Each `scene.save` first stores the AI document it replaces. The ring keeps 20 per id. `version.list`. `version.restore { n, base }` = a `scene.put` of that snapshot: one undo step, nothing saved. Deleting a scene deletes its ring. Versions are not exported.
- **Tests (Vitest):** **T-C5a** (design L812). T-RING1 (the 21st save drops the oldest). T-RING2 (delete cascade; restore is one undo step).
- **Gate:** GATES.
- **User sees:** nothing in the UI.
- **Needs:** 10.3, S.2.


> **Drift from 10.4 (merged 1914eb2):** `aidb.ts` `createRing` over the `vjw-ai` `ring` store (`[id, n]`, `RING = 20`, `save` → n / `list` / `get` / `drop`); `aisave.ts` `versionSave` (fixes the draft's save target), `aiSave` (stores the replaced AI doc first, note `REPLACED`; reverts the hand scene's draft = the 10.3 must-fix, test fails without it); `saveTarget` reuses a reserved, not-yet-stored copy; `live.ts` `panel.forget(id)` (out of `saveAs`); `library.ts` `del()` drops the ring (7th `createLibrary` param `drop`). Answers: `version.save` → `{ n }`; `version.list` → `{ versions[{ n, name, note? }] }`; `version.restore { n, base, still? }` → as `scene.put`. A save that cannot move a hidden tab within 3 s answers ok + `status`. **For 10.7:** design L408 + the CLI USAGE (`vjw.mjs` L20) promise `versions` in `scene.list` entries; 10.3 has none → add the count in 10.5 or drop it from USAGE. Open: an AI save into the draft's own AI scene leaves `dirty` (scene.get `saved: false`); two concurrent `version.save` on one id could share an n (`ponytail:`); `put103.mjs` not rerun since (G10 runs it).

#### 10.5 [x] `still`, `stats`, and `push` with a layer
Invoke the `ponytail` skill (full) before writing code.
- **Goal:** an AI sees one layer or one buffer and reads the render numbers, without drawing to the stage.
- **Files:** `gl/live.ts`, `shaderfile.ts`, `shaderfile.test.ts`, `editor/Shader.tsx`; scratch `scratchpad/gpu-engine/still.mjs`.
- **Reads:** design L414-416, L762 (C4), L632 (U5); `gl/live.ts:668-682` (`tile`); 7.4's stats line.
- **Behaviour:** `still { layer?, pass? }` draws the stage picture, one layer alone, or one buffer (clamped to 0..1, alpha 1) into a private target, reads it back and answers `png`. It never draws to the stage. `stats`: `fps`, `gpuMs` (null without the timer), `jsMs`, `scale`, `late`, `limited`, `points`, `losses`. `push` gains `layer?` (7.4's target). The answers of `push`, `state` and `export` gain `stats` and `rev`; their old keys stay.
- **Tests:** T-STATS1 (Vitest: the shape; `gpuMs` null without a timer, never 0). T-STILL1 (headless: during `still { pass: 'A' }` the H2 recorder sees no luma step on the stage, and the png shows buffer A).
- **Gate:** GATES; PIN.
- **User sees:** nothing in the UI.
- **Needs:** 10.4, 7.4.

> **Drift from 10.5 (merged 60a26f9):** `live.ts` `Live.still(layer, buffer, w, h)` copies the live layer's picture (before its composite) or a generator buffer (clamped, alpha 1) into a private target `box` at the next frame and reads it back (blocking `readPixels`, `ponytail:` → PBO + fence if it ever shows late); a tile was rejected (it restarts the layer's clock / buffers). `still {}` / `{ layer }` / `{ pass }` → `{ png, layer? }`; `stats` → `{ fps, gpuMs|null (never 0: < .005 → .01), jsMs, scale, late (governor drops since the last mode reset: a running total), limited, points, losses }` from the stats line's last 0.5 s sample; push / state / export + `stats` + `rev`; too large → png dropped first + warning "the still was too large to send"; `scene.list` AI entries + `versions`; `push { layer }` moves G to that layer; `still` / `stats` answer while paused. CLI: `push --layer <i>` (skill `vjw.mjs`). **Harness warning:** `still.mjs` LIST calls `scene.save`, which writes the served root's `web/scene-marks.json` → back up the user's file before running it on the main checkout (as `lost.mjs` / `put103.mjs`). **For 10.7:** `web/scripts/ai-shader.mjs` has its own `push` (not through `main()`), so `--layer` is taken as the shader name there → route it through `main()` or parse it; `push --no-still` is ignored by the editor (pre-existing); document `push --layer`, the still's `layer`, `stats.losses`, the too-large warning, `late` as a running total.

#### 10.6 [x] The CLIs
Invoke the `ponytail` skill (full) before writing code.
- **Goal:** the skill's CLI and the repo's CLI speak every new call.
- **Files:** `deploy/skill/vjw-shader/scripts/vjw.mjs`, `web/scripts/ai-shader.mjs`, `vjw-skill.test.ts`; scratch `scratchpad/gpu-engine/e2e-ai.mjs`.
- **Reads:** design L476-489; both CLIs (whole); `scratchpad/ai/e2e.mjs`.
- **Behaviour:** new commands: `contract`, `scene check | put | get | save | list | open`, `version save | list | restore`, `stats`, `still`. In `scene put <file>` a value `"code": "@file:<path>"` is replaced by that file's text before sending. Old commands and exit codes do not change. A new call against an old relay prints "ask the site owner to redeploy the relay". After a timeout the CLI reads `scene.get` for `rev`. `VJW_URL` stays required; no default host. `e2e-ai.mjs`: contract, a check with one planted error, a put, a save, a version save and a restore, through the dev channel; exit 0 on success.
- **Tests (Vitest):** T-CLI1 (`@file:` is replaced; a missing file is an error before any request). T-CLI2 (the 404 message). The existing skill tests stay green, the "no site URL" one included.
- **Gate:** GATES. `e2e-ai.mjs` runs at G10, when 10.5 is merged.
- **User sees:** nothing until the docs land.
- **Needs:** 10.1; the call names of CP7.

> **Drift from 10.6 (merged 7d945e5) + lead contract calls:** both CLIs speak `contract`, `scene check|put|get|save|list|open`, `version save|list|restore`, `stats`, `still [--layer i] [--pass A-D]` through `POST /__ai/call`; the repo CLI runs the skill's `main()` (one copy; stand-in token `dev` for the dev server); `@file:` in check + put (relative to the scene file); a write without `--base` reads `rev` first and prints a `base:` notice; old relay 404 → "ask the site owner to redeploy the relay"; flags anywhere in the line; `scene put` / `version restore` send `still: true|false`. **Lead calls (sent to the 10.3 coder):** `id` is the transport's ask id (relay + dev channel + answerAsk) → `scene.open` reads `sceneId`, `scene.save` answers `sceneId`; `base` stays a plain number and `rev` also +1 when the draft changes scene; a stale base error contains "changed since rev" + the current rev; `still` defaults true. **For 10.5:** `push { layer }` needs one CLI line (`--layer` already parsed); the dev channel's `checkPush` keeps only `code` + `name`. **For 10.7:** SKILL.md must tell the AI to pass `--base` from its own `scene get` (the automatic base can overwrite a later hand edit); `deploy/skill/vjw-shader/README.md:6` lists only the old commands (add it to 10.7's files); the SKILL.md error table says 20 s, a call waits 30 s. `e2e-ai.mjs` (scratch) runs at G10: `node serve.mjs 5178` from the build's `web/`, then `node e2e-ai.mjs 5178`.

#### 10.7 [x] SKILL.md and the Remote AI docs
Invoke the `ponytail` skill (full) before writing code.
- **Goal:** an external AI learns the whole contract from the skill and the guide.
- **Files:** `deploy/skill/vjw-shader/SKILL.md`, `docs/ai-shader-guide.md`, `web/public/ai/shader-guide.md` (its copy), `docs/ai-chatgpt.md` and `web/public/ai/chatgpt.md` only if they name a changed call.
- **Reads:** design L418, L485-489; the current SKILL.md and guide (whole); § Folded conditions of this plan.
- **Behaviour:** the guide's §2 ("a single pass") is rewritten for sections. Its line "you cannot bind through the channel" is rewritten: bindings travel in the scene document. New text: the scene document, the calls, the flow check - put - save, `base` and `rev`, what an AI save may write, the `rework` mark, versions, the limits, the pause after a GPU loss, the flash rules (sound moves shapes; light on a hit only through `post.hit` ⚡). SKILL.md: the new commands and the build loop for a whole scene. No site URL and no token appear in any file.
- **Tests:** the drift test `ai-docs.test.ts` and `vjw-skill.test.ts` stay green.
- **Gate:** GATES. Then **G10** and **U10**. After U10 the lead updates the public skill repo by hand, without the site URL.
- **User sees:** the CP7 demo.
- **Needs:** 10.5, 10.6.


> **Drift from 10.7 (merged 6c4a57d):** guide §2 rewritten for sections, bindings travel in the scene document, examples list + `camUV` (9.1) fixed, flash rules in §4 (one ⚡ per post scene, light on a hit through `post.hit`), new §10 (scene document, calls table + `rev` / `base`, AI save rules, versions, limits / stats / still, the pause, a worked loop); SKILL.md: every command, the build loop (always `--base` from your own `scene get`), a minimal `scene.json`, error table (20 s push / state / export, 30 s scene calls, every refusal); README.md updated; ChatGPT schema `sceneCall` (`POST /__ai/call`), `Answer` + `warnings` / `rev`, `Issue` + `at` / `pass`. Code: `contract { refs: false }` (≈ 21 KB, `{ id, name, kind }`) / `contract { ref }`; `scene.list { mine: true }`; push honours `still: false`; the repo CLI's push runs through the skill's `main()`; CLI `contract [ref]`, `scene list --mine`. `ai-docs.test.ts` checks the §10.2 calls table against `CALLS` and the example scenes through `checkScene`. `THIRD_PARTY.md` + `new.glsl` header fixed. Open: long `scene.get` / `state` answers can exceed ChatGPT's 100 K chars (no slim form); an AI save over its own AI scene leaves `saved: false`. After U10: update the public skill repo (SKILL.md, README.md, vjw.mjs; no site URL).

#### 10.8 [x] Fixes from the real AI session (G10)
- **Why:** the G10 session (`scratchpad/gpu-engine/g10/ai-session/`) built a scene with 0 errors but met doc and contract gaps: sources are bare names, the gpuMs < 5 rule is unreachable, a re-save over its own AI scene answers `saved: false` without `ai`, `contract <ref>` prints the whole envelope, the size note is wrong, transitions have no slot.
- **Gate:** GATES + the G10 harnesses (`g10.sh`) rerun by the lead.

> **Drift from 10.8 (findings a–n of `findings.md`):** **(c)** `aisave.ts` `aiSave`: after the store the draft's scene always goes back to its stored doc (`docs` / `dirty` out; a New draft stays), so a re-save over the draft's own AI scene leaves `scene.get` at `saved: true`, `ai: true` and the new content, and `nextScene()` moves `rev` +1 when the target is the draft's own id (RED test "10.8: a re-save …" failed on rev 11 vs 12 before the fix). `version.save` also answers `rev` (unchanged; `Shader.tsx`). **(b)** `contract.sources` = `{ name, group, about }` (`contract.ts` `about()`; `group` = `bind.ts` `sourceGroups` label, a custom band `custom`; ≈ 11 KB). `beat` reading 1 = meaning, not a bug: a count (`bind.ts` `evaluate` clamps a bare count to 1; `beat` / `bar` / `lfo` need a `shape`). `energy` flat ≈ .6 = meaning: the section level (`arrange.ts`, 3 s against the 60 s mean), it moves between sections. Both said in `about`. **(e)** `contract { ref }` answers `{ ok, refs: [that ref], slot: gen | fx | post | none }`, no envelope. CLI `contract` sends `refs: false` (≈ 45 KB printed), `contract <ref>` one ref, `contract --full` everything (≈ 650 KB printed); sizes from the G10 `contract.json`: whole 285 → ≈ 295 KB as sent, slim 21 → ≈ 32 KB. **Docs** (guide + public copy, SKILL.md, README.md): (a) the gpuMs rule → `limited` / `fps` / `scale` / `late`, gpuMs only before vs after, the finish costs several ms on a large stage; § 4's frame budget the same, plus `res`. (d) 2–3 stills ≈ 0.5 s apart. (f) `native/finish` plays only in `post`; `transition` refs = the app's fades between scenes, never in a scene; a ref in the wrong slot is an error (below). (h) the `caps` keys; `screen` in a post scene, `difference` and `dodge` are drawn by a shader; `mask` = multiply's blend; the app swaps no blend. (i) slider range min(0, 2d) .. 2|d| (0..1 for 0); a binding's min / max are not clamped (`evaluate`, `live.ts`). (j) the hue rule in § 4. (k) a `credit` row in § 10.1; the CLIs print `errors` / `warnings` as lines and leave them out of the JSON (the CLI's behaviour kept: documented). (l) `res` as the cost lever; a fixed-size buffer ignores the stage's aspect and `res` (`toydef.ts` fixed width / height). (m) the feedback ghosts and flat point discs. (n) `scene.check` = the off-stage path; `version.restore` / Ctrl+Z bring the stage back. Example sources `sub` → `bass` (SKILL.md, guide § 2 and § 10.1). `ai-docs.test.ts`: the contract row names every `contract()` key and a source's keys. **Skipped (g):** the app holds no ref descriptions (`EffectDef`: name, category, tags, credit; 49 ISF files carry a `DESCRIPTION` the catalog does not parse), so the contract has none. GATES on the branch: lint 0, tsc 0, vitest 1159/1159 (3b1e056). **Follow-up (lead, same branch): the kind ↔ slot check.** `check.ts` `checkScene` step 2: `gen` takes a generator, `fx` a filter but `native/finish`, `post` `native/finish` (parseScene already refuses any other post ref), a `transition` no slot; a toy fits `gen` and `fx`. Error at the node's `ref`, one per node (its other checks skipped): "native/finish (filter) goes in post, not fx", "isf/f (filter) goes in fx, not gen", "gl/fade (transition) is the app's fade between scenes: it goes in no slot". RED test T-CHK9 failed before (no error for `native/finish` in `fx`). Nothing broke: all 246 built-ins pass `checkScene` with the catalog + finish (new guard in `contract.test.ts`); `doc.pin.json` is parse-only (T-DOCPIN, its `isf/x` is not a catalog ref); the guide's and SKILL.md's example scenes pass (ai-docs.test.ts); the panel's pickers already put filters only in fx and never a transition, so a hand-made scene meets the rule. Guide § 10.1's fx row + public copy updated. GATES: lint 0, tsc 0, vitest 1161/1161.

## Acceptance mapping
Source: `thoughts/spec_gpu_engine.md` L14-71. "Look" = the user in the app.

| ID | Criterion (short) | Steps / CP | Proof |
|---|---|---|---|
| R1 | Multipass, FBO pairs, ping-pong, Buffers A-D, `iChannel0-3`, float targets | 1.1-1.3, 3.3; CP1 | T-TOY1-7, T-DEF1, T-MP1, T-C12 |
| R1 | User vertex stage | 3.1, 3.2; CP4 | T-PT1, T-PT3, T-GEO1 |
| R1 | Full back-compat with `mainImage` shaders | 1.2, 1.3 | T-A1, PIN at G1 |
| R2 | GL_POINTS, instancing, GPU simulation state, shapes and morphing, additive, perspective | 3.1-3.5 | T-GEO1-3, T-C12, T-LIB1; look at CP4 |
| R2 | 10 000 ... 1 000 000, scaled to the GPU | 3.5, 9.3 | the count report at G3 and G9. **Not proven by this plan:** scaling to the GPU (rev 3 moved the adaptive count out) |
| R3 | Layers: own shaders, targets, opacity, mask, position and scale, order, blends, output as input | 4.1-4.5; CP5 | T-XF1, T-MASK1, T-C6b, T-C8a, T-C8b, T-LNK2 |
| R4 | Live video, mask, previous frame, background removal, Sobel, outline, displacement, feedback, video-to-particles | 5.1, 5.2 | T-CAM1, T-CAM2; look at CP5 |
| R4 | MediaPipe pose | **no step** | § Research gaps (U7) |
| R5 | HDR, bloom, tone map on the final image | 2.2-2.6; CP2 | T-C2, T-FIN1, T-BL3, T-L5; U2 |
| R5 | Aberration, grade, vignette, grain | 6.2, 6.3 | T-FIN5, T-FIN6; look at CP5 |
| R5 | Blur, trails, feedback per layer | exist (design L226); toy filters through `input` 4.4 | T-LNK3 |
| R5 | DoF | non-goal 1 (design L605) | - |
| R6 | GLSL library, includable | 1.2, 1.5, 3.4, 5.2 | T-LIB1, T-DEF3. **Partly:** `noise`, `sdf`, `line`, `points`, `camera` ship; `tone`, `rot`, `raymarch` (design L181) get a file when a scene step needs one |
| R7 | Audio in every shader kind, pass, particle system, layer | 1.2 (shared sliders), 3.1 (`iChannel0` in the vertex stage), 4.1 (`xf` bindings), 2.4 (`post.bind`) | T-DEF1, T-PT3, T-XFD1, T-PATH1 |
| R8 | Vertex and fragment editing, passes, channels, preview, hot reload, error lines, last good | 1.4, 7.1-7.4; CP6 | T-ASK1, T-G1, T-TAB1-3, T-CH1, T-C4, T-LT1 |
| R8 | The four modes | 7.2, 7.4 (L8) | T-TPL1; look at CP6 |
| R9 | Contract, scenes, passes, layers, errors, stills, stats, versions; SKILL.md and docs | 10.1-10.7; CP7 | T-RL1, T-CON1, T-ASK2, T-C5a-c, T-STILL1, T-STATS1, drift test; G10 |
| R10 | Versioned JSON project, one file out and in | 4.1, 8.1, 8.2 | T-DOCPIN, T-EXP1, T-EXP2 |
| R10 | Textures as image files | deferred inside the epic (design L619): no step until a scene needs one | - |
| R11 | Shader compile cache, target reuse, monitoring, capability detection, fallback, context-loss recovery | 2.1, 7.4, 9.1, 9.2, S.1-S.4 | T-CAPS1-3, T-EV1, T-ASY1, T-C3a-c |
| R11 | Full HD at 60 fps; adaptive particle count | **report only** (rev 3): REPORT at every stage gate, C15 at G9 | no pass or fail |
| R11 | WebGPU seam | no code (design L249) | - |
| R12 | Any AI builds, validates and saves a full scene; versions; rooms | 10.1-10.7 | G10: `e2e-ai.mjs` and one real AI session; T-C5a-c, T-C10 |
| R13 | Hardware tiers | deferred to the backlog (spec L53) | - |
| Done | One scene: the person, a white outline, architecture in a triangle, green points outside, morphing, bloom, reflections | 9.3; driven from G (7.x) and the relay (10.x) | T-DC1, H2 `done`; **U10** |
| Kept | The flash gate on every new path | 1.3, 2.4, 3.2, 4.4, 6.1, 6.2, 7.3 | H2 rows; T-SL1, T-C9, T-C4, T-FIN7 |
| Kept | Light on a hit only through a ⚡ input | 6.2 | T-FIN5, T-FIN7 |
| Kept | Token-only relay auth and rooms | 10.1 | T-RL1 |
| Kept | Headless harnesses only | § Conventions | - |
| Kept | The frame budget | **report only** (user 2026-12-05) | REPORT |
| Brief | Every existing scene and `SceneDoc v:1` unchanged | every `live.ts` and `doc.ts` step | T-A1, T-A7, T-V1PIN, PIN at G1, G2, G3, G4, G9 |
| Brief | No new FFT, BPM, beat detection, or capture | no step adds one | T-CAM2 (one `getUserMedia` call) |

Three rows are not fully covered and are the lead's to route: R2 "scaled to the GPU", R4 pose, R6's three unlisted library files.


## Research gaps and assumptions
No gap blocks the first steps (0.1, 1.1, 1.2, 2.1-2.3, S.1, S.2). Each row names the step that it blocks, or the step that settles it.

### Open: needs a decision or research from the lead
| # | Gap | Blocks | Who |
|---|---|---|---|
| Q1 | **Pose (R4).** The `pose` channel waits for U7: the landmark volume and cost of a worker (design L634, L620). No number exists, so no step is planned | R4's pose line only | the lead: a `researcher` or `audio-dsp`-style spike, then 2 steps, or the backlog |
| Q2 | **R6: `tone`, `rot`, `raymarch` library files.** Design L181 lists them; its stage table gives them no stage and no donor | nothing; 9.3 may need `raymarch` | the lead: add to 9.3's brief, or one Tier 2 step |
| Q3 | **`BUFFER_BYTES_MAX`:** 256 x 2^20 or 256 x 10^6 bytes | 1.1 (a default is set) | the lead or the designer |
| Q4 | **`POINTS_MAX`:** 1 048 576 is the planner's start value | 3.1 | the lead |
| Q5 | **`xf` ranges** for `scale` and `rot` | 4.1 | the designer |
| Q6 | **The `stats.limited` warning line** (10 %) | 10.3 | the lead |
| Q7 | **Does a built-in hold an inline toy node today?** `scenes/builtin.ts` was not read | 3.5 and 9.3 (each stops and reports if not) | the 3.5 coder's first read |
| Q8 | **AV QA at S6** (`tester`): the brief waives the test-architect only | the gate record's S6 row | the lead |

### Settled inside a step (the step reports the answer)
| # | Assumption | Step |
|---|---|---|
| A1 | ⚠️ A harness can fix the app's clock and audio input without a product change (the `lib.mjs` init-script pattern). If an entry is not byte-stable, the A/A run moves it to the mean-luma rule | 0.1 |
| A2 | ⚠️ `#line` is honoured by ANGLE's compile log (G1). Fallback: prefix arithmetic | 1.3 |
| A3 | ⚠️ The node-limiter pass counter of the vs3e-S3d check is reachable from a harness. If not, T-C2b counts draws into the limiter's target through the `__gl`-style hook | 2.4 |
| A4 | ⚠️ `EXT_color_buffer_float` state and the four blend modes on RGBA16F on the M4 (U4) | 2.1 |
| A5 | ⚠️ The vs3 look slew is exported or can be exported from `vs3/look.ts` without a cycle. If not, the finish gets the same rule in 3 lines | 2.3 |
| A6 | ⚠️ The sound runs after a reload without a click (G8). If `ctx.state` is `suspended`, the notice carries the app's existing start prompt; no audio code is added | S.3 |
| A7 | ⚠️ The node presets live in one file with a per-ref table | 6.3 |

### Numbers chosen by the planner (knobs, not facts)
- T-FIN4's .06 per frame = `TOY_STEP` (`gl/post.ts:84`): a hand jump must stay under the limiter's own step.
- The toy program cache holds 64 programs (9.2). The look presets are 5 (6.3). The pin draws frame 120 (0.1). The `legacy` row holds 12 built-ins (0.1).
- The values of § Knobs.

### What the planner did not verify
- Function bodies. The greps confirmed declarations only: `toyNode` `gl/live.ts:124`, `limit` `:189`, `scratch` `:273`, `warm` `:899`; `gl/engine.ts:17-18,40,64,99,120`; `gl/post.ts:50,84`; `doc.ts:9-22,110-114`; `edit.ts:9-10,170`; `library.ts:185-199,369`; `shaderfile.ts:74-87`; `deploy/ai-relay.mjs:18-19,78,112`; `web/vite.config.ts:82-116`; `main.tsx` (whole). Every other line number in a "Reads" field is the design's or the skeptic's, at commits `c1a903b`, `e3103a1` and `78562d4`.
- `agents/research/research_gpu_engine.md` §3.3 (bloom) and §5 (donors): cited by the design; the 1.5 and 2.2 coders read them.
- The existing harness scripts beyond their headers.

### Void after rev 3 (kept here so nobody reopens them)
G11 (memory per hardware tier); the 5.0 ms line; the M1 line; the L-class rule; the relay's over-the-line warning; C12's stride rule; the recheck's conditions 1, 3, 8 and the profile part of 9.


## Gate record
The lead fills this table. A status is PASS, FAIL, BLOCKED or UNKNOWN. UNKNOWN is never PASS. A PASS needs the commit SHA, the command and the exit code in the evidence file. Evidence root: `scratchpad/gpu-engine/`. The planner set no status and granted no waiver: the Waiver column repeats only what STATE HEAD (2026-12-05) and the design's rev 3 already state.

### SDLC stages
| Stage | Status | Reviewer | Evidence | Waiver |
|---|---|---|---|---|
| S2 skeptic (C1-C12; C13 by de-scoping) | UNKNOWN | architecture-skeptic | `agents/architecture-skeptic/skeptic_gpu_engine_2026-12-05.md` § Recheck; design L1028-1051 | - |
| S2 test matrix | UNKNOWN | test-architect | design L968-985 serves as the matrix | **WAIVED** (lead, STATE 2026-12-05) |
| S3 spike + user | UNKNOWN | the user (U2, in the app); `creative-qa` if the lead runs it | `g2/` and his verdict in STATE. This plan has no separate spike step: the twin (2.7) is what U2 looks at | - |
| S4 coverage | UNKNOWN | test-architect | this plan § Acceptance mapping | **WAIVED** (lead, STATE 2026-12-05) |
| S6 gates + AV QA | UNKNOWN | lead; `tester` if the lead runs it | `g9/`, `g10/` | - |
| S7 user | UNKNOWN | the user (U10, in the app) | his verdict in STATE | - |

### The lead's stage gates (§ Gates)
| Gate | Status | Reviewer | Evidence | Waiver |
|---|---|---|---|---|
| G0 baselines (PIN A/A, H2 `legacy` x3) | PASS | lead | eb2af74: `pin.pre.json` (A/A STABLE 33/33; `milk-fed-slowfast` later found bimodal → both hashes held, luma rule); `vs3-engine/h2.legacy.pre.json` retaken at AT=2 (`h2-base.sh`; the silent AT=52 file kept as `evidence-0.1/h2.legacy.pre.SILENT-AT52.json`) | - |
| G1 stage 1 (GATES, PIN, H2 `legacy`, `multipass`) | PASS | lead | 43c88b5 `gate.sh g1b multipass post` → `gate.g1b.log`: H2 legacy / multipass / post exit 0; PIN 32/33 (milk-fed 2nd hash) → rerun `pin.g1b-r2` 33/33 exit 0; vitest 1082/1082 | - |
| G2 stage 2 (GATES, PIN, H2 `legacy`, `post`) | PASS | lead | 96a0889 `g2/run.sh`: vitest 1094/1094; `gate.g2.log` PIN 33/33 exit 0, H2 legacy (b) exit 0, H2 post (twin, stand-in, strobe, exposure-jump 8 Hz) exit 0; `g2/post.log` post.mjs PASS (T-C2, T-C6a, T-L5, T-RA7, T-TILE1, FAST…). REPORT (not a gate): M1 twin p95 6.43 vs Portal 3.55 ms; bloom 0 → 5.35; nofinish (RUN 3) 6.49 = the finish pass costs ~0; rgba8 (2.7) 6.52; stand-in + post VOID (governed); chain2 + post 12.4–15.7 vs chain2 4.5 (not the float chain, finish or limiter → optimisation epic) | - |
| U2 the look: Cosmic Portal against the twin | PASS | the user | STATE 2026-12-06: «стало лучше» (the twin at exposure 1.2 / bloom .3 / radius 1.5) | - |
| GS stage S (T-C3a, T-C3b, T-C3c, T-C11) | PASS | lead | faa7d9a: vitest 1086/1086 (T-C3a); `gs/lost.out.txt` (T-C3b + S.4 lines, N/B/D/C, exit 0); `gs/c11.out.txt` (T-C11 PASS, exit 0); `gs/gpucrash.out.txt` (T-C3c headless via CDP `Browser.crashGpuProcess` ×2, since chrome://gpucrash is unreachable from automation: crash 1 → reload + notice + stage draws; crash 2 → Chrome blocks WebGL → the S.1 notice; hand reload → stage back, luma .32; no page exception). G8: `ctx.state` running only under the autoplay flag → a real browser = UNKNOWN (the user's look) | - |
| G3 stage 3 (GATES, PIN, H2 `points`, T-C12) | PASS | lead | 7222bae: vitest 1109/1109; `g3/gate.g3.log` PIN 33/33 exit 0, H2 legacy / points (4 entries incl. Emerald Drift) / post / xf exit 0; `g3/geo.log` T-C12 + T-F32a PASS (exit 0). Count table (report): `evidence-3.5/` + STATE | - |
| G4 stage 4 (GATES, PIN, H2 `xf`, T-C8a, T-C6b) | PASS | lead | eaae134: vitest 1110/1110; `g4/gate.g4.log` PIN 33/33 exit 0, H2 legacy / points / post / xf (6 entries) exit 0; `g4/comp.log` T-C8a, T-C6b (+post), 22 checks PASS (exit 0). M2 (report) deferred to 9.3 / G9 (no ms gates) | - |
| G5 stage 5 (GATES, H2 `camera`) | PASS | lead | 65d137e: vitest 1114/1114, lint 0, tsc 0; `gate.sh g5 camera` → `gate.g5.log`: PIN 33/33 exit 0, H2 legacy exit 0, H2 camera person / displace (2 steps = the app drop flash at 33.59 s) / points all (a) PASS. Report: `camera/metrics.ts` minWindowFps 29.3 (5.2 coder) | - |
| G6 stage 6 (GATES, T-C9, H2 `hit`) | PASS | lead | 24b44c1 (6.3 in): `gate.g9.log` + `g9b.log`: H2 hit 4 runs of 31 entries; (b) vs `h2.hit.base.json`; (a) PASS in 3 of 4 runs, the 4th had bars / bloom-glitch / vs3-limitless at 4/1 s = the pre-existing edge (seen on the pre-6.1 build; `agents/hardening.md`); 6.3's H2 post 8 Hz look PASS | T-C9 waived: 6.1 dropped by its fallback (H2 `hit` FAIL), see the note before 6.2 |
| G7 stage 7 (GATES, H2 `preview` = T-C4) | PASS | lead | 91d2b50: vitest 1114/1114, lint 0, tsc 0; `gate.sh g7 multipass post points xf camera preview` → `gate.g7.log`: PIN 33/33 exit 0, H2 legacy / multipass / post / points / xf / camera / preview all exit 0, no FAIL line | - |
| G8 stage 8 (GATES, T-DOCPIN) | PASS | lead | 24b44c1: lint 0, tsc 0, vitest 1134/1134 (T-DOCPIN, T-CHK1-8, T-EXP1-2, T-AISTRIP inside), `npm run build` exit 0 | - |
| G9 regression (GATES, PIN, H2 on every row, tiles) | PASS | lead | 24b44c1: `g9.sh` → `gate.g9.log`: PIN 33/33 exit 0; H2 legacy (b on) / multipass / post / points / xf / camera / preview all PASS; hit see G6; post.mjs (FINISH tiles, T-SL1, T-C2b) exit 0; geo.mjs exit 0; comp.mjs 22/22 after a harness fix (`await panel.setToy`, async since 9.1) in `g9b.log` | 9.3 (T-DC1, H2 `done`) deferred by the user |
| G10 stage 10 (GATES, T-C5a-c, T-C10, `e2e-ai.mjs`, one real AI session) | PASS | lead | `scratchpad/gpu-engine/g10/` | 6c4a57d: GATES (lint 0, tsc 0, vitest 1158/1158, build 0); e2e-ai, put103, ver104, still.mjs exit 0; ask102 exit 0 after a harness fix (WHAT used `scene.put` as the unknown call); marks byte-identical; PIN 33/33; H2 legacy / post / preview / camera PASS. Real AI session (Fable, SKILL.md + guide only, headless G): "Neon Pulse Tunnel (AI)" built, checked, put, 3 versions, saved; 82 CLI calls, 0 errors; `stats` fps 60, gpuMs 10-22 (spread), points 12000, losses 0, limited 0. Its doc / contract findings → 10.8 |
| U10 the done-criterion scene, from G and from the relay; the point count | UNKNOWN | the user | STATE | - |

### Rev 2's test list, unchanged (design L968-981; recheck condition 10)
| Kind | Ids | Where | Status | Evidence | Waiver |
|---|---|---|---|---|---|
| Measurements | M0a, M0b | before stage 2 | UNKNOWN | `scratchpad/m0/` | **report only** |
| Measurements | M1 with five deltas; the M1 line; M3 | G2 | UNKNOWN | `g2/report.*.json` | **report only**; the M1 line is withdrawn (rev 3) |
| Measurement | M2: the point ceiling | G4, G9 | UNKNOWN | `g4/`, `g9/` | **report only**; the user approves the count (D8) |
| Vitest | T-C7; T-C3d | 1.1 | UNKNOWN | GATES log | - |
| Headless, Vitest | T-C2, T-C6a, T-A7, the L5 pin | 2.4-2.6 | UNKNOWN | `g2/` | - |
| Vitest, headless, hand | T-C3a, T-C3b, T-C3c; T-C11 | S.1-S.4 | UNKNOWN | `gs/` | - |
| Headless | T-C12 | 3.3 | UNKNOWN | `g3/` | - |
| Headless, Vitest | T-C8a, T-C8b, T-C6b | 4.1, 4.3, 4.4 | UNKNOWN | `g4/` | - |
| Vitest, H2 | T-C9; H2 on every built-in with 2 or more ⚡ inputs | 6.1 | UNKNOWN | `g6/` | - |
| H2 | T-C4 | 7.3 | UNKNOWN | `g7/` | - |
| Vitest | T-C5a, T-C5b, T-C5c; T-C10 | 10.3, 10.4 | UNKNOWN | GATES log | - |

### Frame time (rev 3: measured, reported, never a gate)
| Report | Status | Evidence | Waiver |
|---|---|---|---|
| REPORT at G0-G6, G9, G10 (C14 protocol: renderer, mode, drawn size, timer, clock class) | UNKNOWN | `g*/report.*.json` | **report only** |
| C15: the starred built-ins (billed p95, clock class, late frames) | UNKNOWN | `g9/c15.json` | **report only**; unstars nothing |
| One frame-time number in every coder report | UNKNOWN | the step's report | **report only** |
| The 5.0 ms line, the L-class rule, per-profile lines (recheck conditions 1, 3, 8, 9) | - | - | **VOID** (rev 3; user 2026-12-05) |


## Lead decisions on Q1–Q8 (2026-12-05)
- **Q1 Pose (R4):** in scope as a late step **5.3** (pose landmarks from the already-running `pose-lite` worker → a `pose` channel / uniform array). No ms gate (rev 3), so U7's cost is reported, not a blocker. The 5.3 coder measures and reports the landmark volume and cost.
- **Q2 R6 `tone` / `rot` / `raymarch`:** added to step **1.5**'s brief (the library step), written from scratch (Khronos PBR Neutral reference, Apache-2.0, for `tone`; quaternion helpers for `rot`; a minimal sphere-tracing helper for `raymarch`).
- **Q3 `BUFFER_BYTES_MAX`:** 256 × 2^20 bytes.
- **Q4 `POINTS_MAX`:** 1 048 576 (accepted).
- **Q5 `xf` ranges:** `scale` .1..4, `rot` −180..180 (accepted).
- **Q6 `stats.limited` warning:** 10 % (accepted).
- **Q7 Inline toy in a built-in:** YES. `scenes/builtin.ts:159` holds a Shadertoy node fixture with inline `mainImage` code (lead read, 2026-12-04).
- **Q8 Independent roles:** `tester` (S6) and `creative-qa` (S3) are WAIVED by the lead. The user checks the look himself in the app (U2, U10); the lead's runner evidence (gates, H2, PIN) stands for S6. Same pattern as the vs3 engine epic.
- Planner's deviations 1–6 (§ Deviations): accepted.
