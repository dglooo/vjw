## TL;DR
Deliver independent finishes and optional wet ground first. Then give the operator a local copy/paste exchange with Codex and one music-cued camera take.
Use the shared World panel in G and L. Preserve original materials, existing presets, manual travel and local asset ownership.
Nine serial steps. The lead verifies the integrated image, recovery, performance and music. S3 approval covers the studies only.

## Freshness
2026-12-18 · feature/world3d at 39a2995. Scope from thoughts/spec_world_direction.md §1–2 and thoughts/spec_veejay_wizard.md TL;DR, §5–6.
Inputs under agents/ are research/research_donor_world_direction.md §1–3, system-designer/design_world_direction.md §1–5, architecture-skeptic/skeptic_world_direction.md §1–3, creative-director/creative_world_direction.md §2–8, creative-qa/critique_world_direction.md §1–3 and test-architect/matrix_world_direction.md §1–3.

## Chosen variant
Lead chose A on 2026-12-17. STATE HEAD records user approval of both studies on 2026-12-18. The selected linear half-float target supersedes design §1 RGBA8. Reference wd-finish fd98f9c and wd-take b26c710 selectively, never merge either branch or expose study globals. Keep existing Three r187 MIT and Wolf CC0 credits. Retain attribution if adapting installed Three Reflector math. No new dependencies, donor copies, detector, relay changes, audio commits, edits to user scenes/ or preset changes.

## Checkpoints
In web/ run `npm run dev` and open localhost in Chrome. Work in a new draft.

- CP1 freezes World v1 optional finish and ground data, stage resource ownership, fallback and shared edits. Add Night Shift in G. Play a local track, switch Lead to Chrome, leave Runner original, choose Wet, then travel. Watch the reflected stride. In L change roughness and compare Copper, Reduced and Original. Undo, save and reopen.
- CP2 freezes request/reply v1, saved direction, camera ownership and operator actions. From that draft copy the request to Codex with creative §4, paste its response and preview silently. Revert, play a track and arm the phrase. Stop during the crossing and travel manually. Apply a freshly checked take, save and reopen idle. Replay without an agent.

## Steps
One fresh frontend-coder worktree per step, in order. Each depends on the previous step. Paths start at web/src/ unless marked web/. New file names are proposed. Query graphify first. Keep each write ≤5 KB. For every step the lead runs `npm run lint && npm run typecheck && npm test` in web/ plus the stated Chrome check on the branch and verifies the integrated revision. Record SHA, command, exit and raw evidence under scratchpad/world-direction/integrated/<sha>/. Use the existing Vite fixture web/scripts/world-fixture.js for early browser checks. Coders supply the probes. Use small ignored runner extensions until the checkpoint runner lands.

### [x] S1.1 Validate edit and storage data
Invoke the `ponytail` skill (full) before writing code.
world/spec.ts and world/world-direction.contract.test.ts. Extend parseWorld v1. Optional instance finish has exactly kind chrome/copper/obsidian, roughness 0.04–1, strength 0–2. Optional ground has exactly mode wet/reduced, roughness and strength 0–1. Absence restores original behavior. Reconstruct fields strictly, retain legacy parsing elsewhere. T3 Vitest covers extra and missing keys, wrong types, nonfinite and boundary values, copy isolation, legacy documents and invalid portable import before mutation via doc.ts and world/portable.ts. Chrome checks a stock Night Shift round-trip and an invalid edit leaving the live draft unchanged.

### [x] S1.2 Own finishes through the first successful draw
Invoke the `ponytail` skill (full) before writing code.
three/finish.ts, three/world.ts and scenes/world.ts. Use wd-finish web/scripts/world-look.js L4–94 as optical reference. First finish lazily builds one cool two-panel and amber rim PMREM per stage. Release temporary objects immediately and the target after the final user. Isolate each actor's Standard-family clones by source including arrays. Preserve original references, skin, alpha, normals, base and roughness maps. Clear dark metalness maps on metal clones. Keep explicit envMap and intensity local. Reuse for scalar changes. Restore original references before disposing clones alone and before releaseTrees. Never restart a mixer for a finish.

Use the existing GPU owner and guard. Select texture unit 0 before allocations. Count maps, bones, environment and DFG against device and guarded limits per program. Stage changes until a successful draw, roll back assignments and free failed resources. Preserve generation checks through hidden replacement, removal, fade and loss. Record shader errors and reject after render unwinds. Latch unexpected in-render faults against retries until recovery. T1/T7/T12 Chrome compares two actors sharing a mapped GLB with a black metalness channel, three finishes and exact restore under a fixed pose. Verify independent maps, uninterrupted clip and disposal. T3 Vitest extends the contract suite for any pure resource-limit predicate.

### [x] S1.3 Capture one guarded reflection
Invoke the `ponytail` skill (full) before writing code.
three/mirror.ts, three/world.ts and world/hall.ts. Thread the current ground setting to stage.draw through S1.2's stage inputs. Use wd-finish world-look.js L96–254 as reference. Reflect the posed scene once before beauty. Reflect eye, look and up across the actual floor, copy lens/aspect, obliquely clip below it. Hide sampling surfaces. Use a depth-backed linear half-float target without MSAA, half size capped to 640×360 at constant aspect. Keep the former target until replacement succeeds. Reuse the hall or a matching ground-only plane in a plain World. Reject nonpositive w and exterior UVs. Fade edges. Use five normalized taps in target texels with distance from contact and roughness, bounded Fresnel and strength before seam and contact detail. Singular, below-plane and failed frames contribute zero. Reduced retains contact with zero mirror targets or draws. Report unsupported devices as Reduced. Leave global post and flash unchanged.

Restore visibility, uniforms, target, viewport/scissor, clear state, XR, shadows, tone and auto-clear in finally before raw GL restoration including PMREM. Normal teardown releases targets under guard. Loss drops ownership without GL calls. T2/T8/T12/T13 Chrome exercises valid to skipped frames, resize, forced reduced, sampler high water and a true in-draw throw per §1 below. Add Vitest coverage of finite projection, singular and behind-plane cases in world/world-direction.contract.test.ts. Prove Night Shift at fixed exposure before enabling controls.

### [x] S1.4 Edit and verify the integrated look
Invoke the `ponytail` skill (full) before writing code.
editor/World.tsx, web/scripts/world-direction.mjs and web/scripts/world-direction-perf.mjs. Reuse Slider, NumberBox, update and panel.setWorld for G/L. Offer Original and three finishes on the selected actor, Original/Wet/Reduced per stage, bounded roughness and strength, visible fallback reason. Use creative §2 and study values for new selections. Omit original fields. Keep one inverse per gesture, separating consecutive drags even within the existing one-second coalescing window. No history for render fallback. T3 Vitest covers undo/redo, save, reload and portable values including omission. Reuse web/scripts/world3d-editor.mjs and wd-finish world-study.mjs patterns for the two runners. Lead executes §1 CP1 including T1–3, T6–8, T12–13. Archive CP1 for CP2 comparison.

### [x] S2.1 Freeze direction and exchange v1
Invoke the `ponytail` skill (full) before writing code.
world/direction.ts, world/spec.ts and world/world-direction.exchange.test.ts. Implement design §3 with one strict parser shared by persisted optional direction {cue,keys} and exact reply {v:1,ticket,cue,keys}. Reject over 8192 UTF-8 bytes before parsing. Accept manual or phrase8, 4–10 exact {beat,anchor,yaw,lift,distance,fov} keys. Require ascending integer beats from 0 to 32 inclusive of both ends, offered anchors only, finite yaw −60..60°, lift −0.5..1, distance 0.6..12 lead heights and vertical FOV 25..65°. Reject impossible cast references on import. Never store ticket or preview.

Generate a 16-byte random lowercase hex ticket with crypto.getRandomValues. Emit only v=1, ticket, anchors, aspect 0.25–4, cast of one or two quantized width/height/depth triples in lead heights clamped 0–32, crossing [8,20] for the staged pair or null. Supply static instructions separately. Use local role and calibrated Wolf identity for eye. T3/T5 Vitest checks exact allowlists, byte limit, forbidden fields, coercion, numeric extremes, ordering, replay, reissue and changed bindings, plus persisted takes round-tripped through portable import. Retain world/remote.test.ts refusals. Chrome inspects the payload and rejects a wrong ticket with zero model reads or network calls from exchange.

### [x] S2.2 Resolve the moving cast and camera
Invoke the `ponytail` skill (full) before writing code.
world/night.ts, world/take.ts and world/take.test.ts. Adapt wd-take web/scripts/world-director.js L12–66 for directed staging only. Preserve the legacy crossing. Resolve Night Shift by role even after reorder, other rigs by order. Use ready visible bounds, live transforms, lead height, pair midpoint and calibrated eye only when supported. Positive yaw goes toward the wolf's muzzle or generic +X from +Z. Sample after staging. Preserve gait, bass and first-drop response. No second animation clock. Interpolate shortest yaw with bounded easing. For equal spatial keys and changed FOV latch position and aim at entry and seed the next segment from that exit. Validate the path including joints against floor, cast and clip limits before accepting it. Hold the last valid shot on runtime failure. T4/T9/T10 Vitest covers transformed, reordered and replaced actors, one generic model, degenerate paths, moving lens joint and fixed-FOV push. Chrome replays the approved key values at frozen times for framing before UI work.

### [x] S2.3 Give the runtime one camera owner
**Changed during implementation:** A cast guard in world/spec.ts is also used by gl/live.ts panel.setWorld. Removing an anchor now clears a committed take within the same undo boundary. Imports stay strict. The live clock uses monotonic time independently of layer speed.
Invoke the `ponytail` skill (full) before writing code.
world/take.ts, world/travel.ts and scenes/world.ts. Connect design §4 ahead of projection. Snapshot visible view and staging including facing. Suspend manual automation during ownership. Glide through preroll. Arm once at a fresh eight-bar crossing with confidence ≥0.3, defer if preroll incomplete. Latch BPM and monotonic start for 32 beats, ignore duplicate boundaries, drift and lock loss. Play now and silent preview run once in 16 s. Ease out the last 500 ms. Stop holds camera and staging with gait alive. Cancel preroll or Revert glides back. A/B takes over from visible values in any state with smooth reversal and fresh crossing history. Refuse overlaps. T4/T6/T11 extend world/take.test.ts with synthetic grid resets, late arm, silence, repeated starts, stop/return and both travel directions. Chrome checks adjacent poses and facing at takeover and unchanged stock A/B.

Bind the S2.1 exchange to ready runtime identity, scene/layer, edit generation, cast, viewport and owner epoch. Recheck at paste, preview, start and apply. Consume only on valid import to pending. Invalidate on reissue, edit including undo, replacement, switch, resize, abort and teardown. Invalid input never interrupts playback. Revalidate saved takes locally before replay. A cast mutation that removes an anchor must invalidate its dependent direction in the same edit, retaining undo and manual travel.

### [x] S2.4 Expose the local workflow in G/L
**Changed during implementation:** Saved playback stays with the live layer after closing the inspector. Transient drafts expire. Stack forwards mute state, editor CSS scopes textarea styling, binding exposes ticket lifetime. No network calls.
Invoke the `ponytail` skill (full) before writing code.
editor/World.tsx, editor/WorldDirection.tsx and world/native.ts. Bind the selected live control to the runtime checks from S2.3. Invalidate stale operations even if the user switches away and back, or resizes back to the same dimensions. Handle busy, missing and replaced casts with actionable messages. Explain that Codex runs outside the app and only the operator transfers text. Show the exact request for copying with the prompt, paste JSON, validate, preview now or arm, stop, revert, apply, replay and remove. Keep travel reachable while directed. Never serialize transient ownership. Apply a checked direction once through panel.setWorld. Undo and redo affect only committed values. Open saved takes idle. T3–5/T11 Chrome runs a real same-tab handoff, stale replay and history through G and L. Extend exchange Vitest for invalidation and no-op failures.

### [x] S2.5 Prove the take in playback
**Changed during implementation:** Separate replay, direction, file timing and CLIP=1 capture. The app preloads local Vite script modules independently. The runner records these by origin, method, resource type and path, retaining refusal of all other traffic. The file runner uses operator Hold.
Invoke the `ponytail` skill (full) before writing code.
web/scripts/world-direction.mjs, web/scripts/world-direction-perf.mjs and web/scripts/world-direction-file.mjs. Extend CP1 runners per §1. Use wd-take web/scripts/world-replay.mjs for trace and framing ideas and scratchpad/mantis/file.mjs for read-only app probes. No production debug endpoints. Lead executes §1 CP2, including a live request, unmodified file input, same-renderer control and recovery. Re-run all T1–13 and existing Vitest regressions. Keep assets and raw output ignored.

## §1 Runner evidence
These integrated modes replace the matrix's illustrative s3.mjs and perf.mjs paths. Run from web/ in a clean profile on loopback Vite with a disposable library. Use WORLD_URL for the origin and WORLD_OUT for the SHA directory above. Record fixture, viewport, scale, browser, renderer, command, SHA, exit and JSON for each run. Keep stills and clips alongside. No local audio in git.

**CP1 and CP2**

- Run `node scripts/world-direction.mjs looks` for T1/T2/T7/T8. Match pose, exposure and grade at A/C/D. Show six A/C original, chrome, copper stills at 480 px, obsidian and exact restoration. Inspect dark eyes, cool bands, softer copper, amber edge and seam. Compare ground off, wet extremes and reduced. Trace planted contact and lifted gaps over a stride at 0.1 s intervals, with zero inversions. Compare wet saturated strip color to study byte and half-float references. Reject whiteouts, pumping or stale samples.
- Run `node scripts/world-direction.mjs editor` for T3/T5. Test G and L on Night Shift and a plain mapped World. Capture edit, separate drags, undo/redo, replace, missing/relink, save, reload and portable import into a fresh profile. Compare validated values and asset leases. Bad import leaves playback and history unchanged. Include saved direction and idle state at CP2. Run existing `node scripts/world.mjs editor`, `storage` and `loss` in separate output directories.
- Run `node scripts/world-direction.mjs recovery` for T2/T12/T13. Cycle resize, switch, fades, unsupported target, excessive sampler demand, stale decode, replacement and disposal. Count live targets, clones, programs and draws before and after. Check all GL state including high units, next flat/Model/World layer and zero GL errors. Force shader failure and a real mirror onBeforeRender throw. Probe Three render-list depth over repeated attempts, including a new stage. No retry growth or stale reflection. Capture prior healthy frame, retained resources and restoration to baseline after recovery. Force loss mid-install and playback. Check no GL after abort, safe reload, deliberate draft recovery, rebuilt look and idle owner. Repeat over multiple recovery cycles.
- Run `node scripts/world-direction-perf.mjs compare` for T6/T13. Compare unmodified World3D CP1 (27ca2de runtime fixture), current stock, Reduced and Wet. At CP2 add the directed take against saved CP1. Match Night Shift, renderer, grade, camera inputs for equivalent paths and own/flash tail on M4 Chrome 1280×720 1×. Isolate first compile, upload and replacement latency. Warm 90 frames then measure 3600 frames per mode. Report interval, submit CPU, raw GPU and billed p50/p95 separately, dropped and late (>25 ms per World runner), flash onset times and GL errors. Require 60 fps, zero late, ≤3 flashes in any second and billed p95 ≤5 ms. Missing timer data stays UNKNOWN.

**CP2**

- Run `node scripts/world-direction.mjs direction` for T4/T5/T9–11. Keep the tab alive. Save request.json and creative §4 prompt. A separate Codex agent gets only these and the schema and writes reply.json. Paste the real reply, keep ticket checks enabled. Reject wrong, replayed and stale tickets, modified cast, malformed and colliding paths without mutation or network. Exercise all invalidations and manual fallback. Save a continuous 16 s replay plus 2/7/9/12/14/16 s sheet. Check both heads through the 8–10 s crossing, seam and ≥20% below paws, departure at 12 s, physical push then lens-only hold. Require head ≥⅓ width and ≥5% ear/muzzle clearance. Record framewise view, facing, gait, stops during preroll and crossing, revert, takeover and exposure with zero jumps or restarts.
- Run `WAV=../scratchpad/mantis/bunker.wav node scripts/world-direction-file.mjs` for T4/T6/T9/T11. Load the accepted phrase8 take in the app, hold the scene and arm early. Use actual file playback and untouched analysis. Log player time, bar, confidence, BPM, bass, drop, owner, beat, starts and pose. Compare the first eligible boundary to beat zero within one rendered frame. Require one start only, stable duration despite later cues, uninterrupted handoff and normal flash limiting. Inspect crossing beats 16–20 against observed events. No forced drop. If lock never arrives, retain the trace and repeat with a known locking local track. Silence proves Play now separately.

## Open evidence
The study's Wet billed p95 was 8.04 ms vs 8.05 stock and 5.09 scaled. See scratchpad/world-direction/lead-perf/. T6 remains open even with zero late frames. Recheck under matched conditions. On failure isolate one cost at a time and rerun. Report failure to the lead for disposition. Never substitute scaled output, a relative result or a relaxed target silently. An unexpected r187 throw retained a private list. Prove bounded containment and full release on recovery. Any sustained growth, broken next layer or unavailable evidence prevents a recovery PASS.

## Acceptance mapping
| Requirement | Steps | Proof |
| --- | --- | --- |
| R1, C1 | S1.1–4 | T1, T3, T7 and matched user stills |
| R2, C2 | S1.2–4 | T2, T8, T13 and user contact review |
| R3 | S1.1–4, S2.1, S2.3–5 | T3, T12 in both editors |
| R4, C3–5 | S2.1–5 | T4, T9–11 and user motion review |
| R5 | S2.1, S2.3–5 | T5, T4, remote refusal regressions |
| R6 | S1.2–4, S2.2–5 | T6, T11–13 including real file and controls |

## Gate record
The lead updates the record with actual command, SHA, exit and evidence path. S7 reviews the integrated G/L results.

| Stage | Status | Reviewer | Evidence | Waiver |
| --- | --- | --- | --- | --- |
| S2 skeptic | PASS | architecture-skeptic | agents/architecture-skeptic/skeptic_world_direction.md §3, findings C1–6 tracked | — |
| S3 spike + user | PASS | creative-qa, user | agents/creative-qa/critique_world_direction.md §3. User accepted the look and camera for integration on 2026-12-18. See STATE HEAD, scratchpad/world-direction/{lead-finish,take}. T6 remains open. | — |
| S4 coverage | PASS | test-architect | agents/test-architect/coverage_world_direction.md, nine steps mapped. Runtime evidence pending. | — |
| S5 CP1 materials | PASS | lead | 232492c web/ npm run lint && npm run typecheck && npm test, node scripts/world-direction.mjs looks, recovery and editor (fresh 5357), exit 0. Context loss corrections at fe5beb4 and 32b5583. See integrated/232492c, fe5beb4 and 32b5583 under scratchpad/world-direction. | — |
| S5 T6 budget | FAIL | lead | 2550f50 web/ node scripts/world-direction-perf.mjs compare, exit 0 for data capture. See integrated/2550f50/compare/compare.json. M4 stock, Reduced and Wet billed p95 8.276, 13.918 and 14.762 ms, 0 late per 3600 each. | — |
| S5 T12 repeat | UNKNOWN | lead | 9d9cd59 web/ node scripts/world-direction.mjs recovery exit 1 with GL 1281. Same command eight times and 17 traced checks exit 0. See integrated/9d9cd59/{recovery,repeat-*,wdgl*,cold-*,gl-*}.log. Retain the first failure. | — |
| S6 gates | PASS | lead | 85b180a web/ npm run lint && npm run typecheck && npm test, exit 0. 125 files and 1592 tests. See scratchpad/world-direction/integrated/85b180a/gates.log. | — |
| S6 T6 performance | FAIL | lead | 85b180a compare/compare.json. Chrome M4 at 1280×720 1×. Stock, Reduced, Wet, directed billed p95 8.570, 13.839, 9.354, 9.138 ms. Late intervals 1, 9, 0, 1 per 3600. The live file also recorded 2 late out of 3239. | — |
| S6 AV QA | FAIL | tester | agents/tester/test_report_world_direction.md §1–4. T6 and T13 missed performance targets. Functional evidence present. | — |
| S7 user | UNKNOWN | user | Materials, six shot views and 13 s clip sent in Telegram. Visual decision and performance disposition requested separately. | — |

## §2 Integrated run at 85b180a
The lead ran the following commands from web/ against a fresh loopback Vite on port 5356. Each mode ran separately. Evidence lives in scratchpad/world-direction/integrated/85b180a. WORLD_OUT selected the named subdirectory and WORLD_URL was http://127.0.0.1:5356. For CP2 checks WORLD_TAKE pointed to direction/take.json. Each process exited 0. Timing targets are judged separately.

| Command | Evidence and observation |
| --- | --- |
| node scripts/world-direction.mjs direction | direction/. An isolated author received request.json, schema.txt and prompt.txt. A new ticket reproduced the eight keys from preflight/wd25-ticket2. Replayed and malformed replies were rejected. Only same-origin module preloads were observed. |
| node scripts/world-direction.mjs replay | replay/. The fixed 60 Hz camera study covers the 16 s silent fallback. See sheet.jpg and crossing-grid.jpg. Final head width 39.2%, minimum zoom margin 10.9%. |
| node scripts/world-direction.mjs looks | looks/. See finishes.jpg and stride frames. A/C/D restoration, mirror, material and format checks succeeded. |
| node scripts/world-direction.mjs editor | editor/. Reload, portable import, gestures, fallback and idle playback. Earlier G/L controls at f7c4961/wd24-fresh. |
| node scripts/world-direction.mjs recovery | recovery/. GL error 0. Both forced losses during playback recovered the draft to Manual with zero starts. The prior 9d9cd59 single failure remains unexplained. |
| WAV=../scratchpad/mantis/bunker.wav node scripts/world-direction-file.mjs | file/. Bar 8 at 14.8666 s, 174.046 BPM. One start in the same frame and a take of 11.0327 s. Beats 16–20 spanned 20.399–21.751 s. The drop came at 22.465 s. The cue is phrase-bound. Flash checks count gated onsets and post rises. |
| node scripts/world.mjs loss, storage, editor | world-loss/, world-storage/, world-editor/. Recovery, 44 refusals with zero asset reads, 1801 travel and 3601 switch frames, zero late. |
| node scripts/world-direction-perf.mjs compare | compare/. WORLD_BASELINE=../scratchpad/world-direction/integrated/27ca2de/cost/bill-stock.json and WORLD_CP1=../scratchpad/world-direction/integrated/232492c/compare/bill-wet.json. Three explicit replays exercised the directed path. See T6 failure above. |

The phone clip in integrated/preflight/wd25-clip/stage.mp4 came from a separate CLIP=1 run at 943f124, before the scripts-only commit. Capture uses canvas frames with the source excerpt aligned by file time. No media is checked in.
