## TL;DR
Put independent sound mappings on the existing fragment timeline. Keep one clock, stage, cue and pad.
Build the codec and draw controls independently. Connect and prove playback before changing the starters.
Finish with visible editable lines in Studio and a separate ignored recording probe.

## Freshness
AP-L · 2026-12-20 · 97151d0. Inputs are thoughts/spec_scene_automation.md §§1–2, thoughts/spec_veejay_wizard.md TL;DR and §§5,7, agents/research/research_donor_scene_automation.md §§1–5, agents/audio-dsp/dsp_scene_automation.md §§2–4, agents/architecture-skeptic/challenge_scene_automation.md §§1–3 (AP-SK), agents/test-architect/tests_scene_automation.md §§1–3 (AP-T), agents/creative-qa/qa_scene_automation.md §§1–3. Prior SB results at 8b65afc and isolated S3 at 00a4b71 establish baselines only.

## Chosen variant
Lead picked A in agents/STATE.md on 2026-12-20. Apply agents/system-designer/design_scene_automation.md §§2,4–7 (AP-D) with AP-SK C1–4. This is software for existing art. S3 creative and S7 creative are inapplicable. Retain human review of the delivered recording.

## Checkpoints
- **CP1 after AP1.3** freezes §1 maps, §2 controls, §3 clock, signals and status. In isolated Chrome with `npm run dev`, import the probe's valid Set. Rehearse its eyes row with two.wav. See one colored phrase track hats then kick at 4 s. Return restores the playlist.
- **CP2 after AP2.1** freezes the starter, detached point edits, playback labels and portable Set. In Студия open Глаза · 32 такта. Move Kick to 6 s, audition fragment and scene, save a copy, reopen and insert into a stopped draft. The row occupies one pad and the original still switches at 4 s.

## Steps
One fresh frontend-coder worktree per step, linked web/node_modules, ~45 min. Graphify first, writes ≤5 KB. Paths relative to web/src except docs and ignored probes. No dependencies, donor copies, AI, DSP changes, production, pushes or committed audio. Commit scoped product/tests only. Each step ends with §6 lead checks and its named probe. Supply failing regressions to lead before fixes.

AP1.1 and AP1.2 may overlap on one base. Neither imports the other's work. Freeze the interfaces below before dispatch. Maximum two agents, serialize if boundaries change. Lead integrates in numbered order with green gates per SHA. AP1.3 requires both, AP2.1 requires CP1, AP2.2 execution requires CP2.

**Changed during implementation:** CP1 now provides the stable API, timing and preset identity for capture. A separate coder may prepare the ignored AP2.2 scripts while the Studio controls are in progress. No edits to product or imports from the other worktree. Evaluate AP2.2 only on integrated CP2. The AP-T10 absolute target remains open for a quiet final repeat. Normal CP1 lint, types, tests, build, signal and rendering probes passed.

### §1 [x] AP1.1 · Data and copies
Lead verified c3d2e74 + 0aa7079. scratchpad/studio/ap-t1-red on 97151d0 showed both key and copy failures. ap-data-0aa7079 lint, types, 1837 tests exit 0. ap-data-1 §6 at 5191 exit 0, zero device requests or corrupt writes.

Invoke the `ponytail` skill (full) before writing code.

Own automation.ts (new), composition.ts:6–12,44–135, setlist.ts:39–50 and tests. Keep starters unchanged. Freeze optional Fragment.maps, target and source lists, shared compatibility/bounds, validator and last-point lookup per AP-D §4. Require stock II phrase + Phaser for eyeOrbit and phaserDepth, exact selected stageFx for scanlines or vignette. Runtime enforces factory identity. No empty maps, arbitrary properties or malformed nested data. Keep indexed scoreError for both routes. Include all descendant names in recipeKey in stable order. Deep-copy repeated fragments and check all existing transfers.

Vitest AP-T1 in composition.test.ts and setlist.test.ts covers AP-D example, every bound, holes, extra fields, unknowns, speed only and required on orbit, speed .05–2, dense 1–128 strictly ordered points, integer ms 0–3599999, safe ticks 0 ≤ at < bars×16, amount 0–1, shrink/mode conflicts, parent sums and atomic rejects. Mutate each copied descendant, compare keys after single-field edits and property reorder. AP-T5 `ap-data.mjs` checks compatible and invalid combinations via both browser parsers, blocked writes and unchanged plain rows. Rerun at CP1 alongside actual draw assertions in §3.

### §2 [x] AP1.2 · Native and stage controls
Lead verified 733215b + 7dc1f63. scratchpad/studio/ap-draw-7dc1f63 lint, types, 1838 tests exit 0. ap-render-1 §6 at 5195 exit 0, mixed alpha delta .051, three admissions, zero large steps in all sampled windows at simulated 30/60. Input levels still modeled.

Invoke the `ponytail` skill (full) before writing code.

Own frame.ts:24–25, scenes/slitVision.ts:72–113, scenes/slitGaze.frag:116–133, scenes/stageMask.ts:49–65 and stageMask.test.ts. Freeze optional FrameInput fields `portraitLook`, `portraitPitch`, `phaserDepth` (numbers) and final optional `stageMask.step` argument `strength` (default 1). No dependency on maps or app. Timed phrase alone accepts resolved pose instead of scripted yaw/pitch. Set warp multiplier every draw, default 1, only on .37 × ripple.x. Preserve color, crest, blink, shutter, photo and tiles. Scale the selected stage target only, retain common ramp, geometry and shared admission. No new post path.

Vitest AP-T9 covers unmapped, zero, retarget, release, sum ≤1 and per-axis delta ≤ clamp(dt,0,.05). Lead runs `ap-render.mjs` adapted from ignored studio-ap-spike/scratchpad/studio-check/ap-spike.mjs, against actual new controls. Repeat C2 mixed .5/.5 → .45/.45, fixed geometry FX alpha delta ≤1.02 × clamp(dt,0,.05). C3 compare matched native and dense 33 ms fixed/off engraving steps during open waves, including simultaneous orbit and bright flat stage release at 30/60 Hz. Trace RGB, changed area, luminance and sliding 1 s admissions with saturated budget ≤3/s. Return extra flashes to coder before integration. Preserve scratchpad/studio/ap-spike-2 as S3 evidence.

### §3 [x] AP1.3 · Real playback
Lead verified 61d59b6 + 0fcc32a. ap-runtime-0fcc32a lint, types, 1844 tests + build exit 0. ap-data-cp1, ap-render-cp1, ap-old-clock (4742 frames), ap-runtime-2 (1877 frames) exit 0. ap-runtime-1 incorrectly paired the outgoing portrait with a different incoming source. Probe corrected, same threshold. Trial selector switched at 4.0165 s in both files. ap-perf-cp1 read an unfinished test. ap-perf-cp1b at 5196 exit 1. Plain/mapped 60 Hz 0/0 late, p95 2.0/2.2 ms. 30 Hz 3/3 late, p95 2.8/2.8 ms, both with other media work on host. Zero leaks and invalid samples. AP-T10 strict timing still unmet. Repeat in isolation.

Invoke the `ponytail` skill (full) before writing code.

Own director.ts:185–204,310–325,383–385,510–516, programFrame.ts:9–42, app.ts:140–153,602–650,673–723,811–821,877–926, gl/live.ts:779–785,1175–1196 and tests. Limit any needed audio/input.ts transition hook to transport notification. Reuse existing guards for saved and working documents on launch, entry and invalidation.

- Add elapsed monotonic seconds to cue(), anchored fully incoming alongside bars. Track first observed winning ordinal per entry. Restart on solo, repeat or switch. Carry through trust/grid resets, seek and source loss. Compare at/16 to local bars or at/1000 to local seconds independently, no early rounding. Preserve configured behavior until first point. Hold latest mapping without interpolation. Bar boundary wins, skip unseen fragments. Freeze selectors on last in-range sample at final hold (zero for unseen final fragment), continue live samples.
- C1 capture ctx.currentTime on input, pause/resume, seek and analysis transitions, including between draws. Track each drum's fresh hit.t ≥ epoch in the existing heard drain independent of selection. Read clamped held hats/kick/snare after gain and apply(rx,src), before style. Invalid, absent, muted, paused, seeking or disabled gives level zero. Silence decays normally. Fixed/off give 1/0. Multiply by amount, never reset shared detectors.
- C4 seed orbit once. Use successive local seconds, zero through fade, unscaled wall delta on final hold, clamp delta to 0…0.1 s. Apply AP-D §6 radius, speed and ellipse exactly, center and stop for off/zero. Freeze outgoing resolved values through fade only. Scope §2 fields to matching treated draw with finally cleanup. Pass incoming stage strength with wallDt. Clear ownership on stop, disarm, suspension, invalidation, Return and disposal.
- Extend programStatus().active at monitor cadence with local seconds, hold, per-target winning point, actual level/value and input availability. Expose actual ramp weights for pending output. Preserve owner, solo, warning and fallback signals. No per-frame parsing or editor notifications.

Vitest AP-T2–4 in programFrame.test.ts (new), AP-T3 in director.test.ts. Cover exact boundaries, siblings, held/missing levels, skips, resets, C1 old kick 9.95 vs epoch 10 with heard 9.85, fresh hat then kick, rapid pause/play and C4 paired entry poses. Lead runs `ap-runtime.mjs` for AP-T5–6,9–10. Export a valid Set fixture for CP1. Verify collision-safe import, detached copy/save/reopen/export, malformed input and originals. Trace real worklet hit → heard level → point → resolved value → final uniforms/weights using seeded isolated hats, silence, kick, two.wav, ordinary stage FX and concurrent tracks. Include muted, seek, held, switch, guard failure, reset and C1–4 integrated cases from §§2–3. Compare first fully incoming fixed pose against same-source repeat. Check cleanup and cold plate. Run `--perf` separately per §6.

### §4 [x] AP2.1 · Studio and starters
Lead verified 59e8f20 + 3bea3f2. ap-ui-28ab743 lint fail, ap-ui-types-28 fail. 36e45c1 fixed types. ap-ui-1 and ap-edit-1 exposed test variable order, ap-edit-2 nested select selector. ap-ui-5a1dd10, ap-ui-3bea3f2 lint, types, 1848 tests and build each exit 0. ap-ui-4, ap-edit-4 §6 5193/4 exit 0, 1280×720 and 390×680. Checked live source switch and visible editor.

Invoke the `ponytail` skill (full) before writing code.

Own ui/SceneBuilder.tsx:19,37–123,175–188,249–368, ui/studio.css and point controls/helper as needed. Change composition.ts:19–27 and ui/SetList.tsx:83–84,309–312 together. Use one fresh eyesExample for Builder and the primary generated eyes starter via compositionCue. One 32-bar SLIT II phrase, factory Phaser, mask Off, camera hide, AP-D §4 maps (hats 100% 1.5 turns/s → kick 90% 1.2 at 4 s, fixed distortion 65% tick 0). Require only relevant stock preset, keep collision naming, clear stale menu text and select first fragment. Never rewrite stored material.

**Changed during implementation:** The lead found a second use of the explicit five-row slitLoop factory in scratchpad/mix-native/trial.mjs:51–53 for drop-based transitions. Keep this API, its tests and its optional old button intact. Add the new color starter in the Set menu separately or reuse its existing starter control with a choice. Only the new mapped recipe is the Builder example and Studio-64 first row. Check both starters independently, including names and number of rows, then repeat the original mix replay as a regression.

- Show eligible parameter lines on the existing timeline. Label local bar/tick and separate local seconds rulers, 16 ticks/bar and .001 s precision. Keep bar playhead and elapsed seconds visible. Warn that bar end can precede seconds points. No tempo conversion. Click to add, select marker or item, drag, keyboard or numeric move, edit source, percent and orbit speed, delete. Fix unit after creation, reject collisions and orphaning edits intact. Remove empty track and maps. Keep controls reachable at 1280×720 and 390 px.
- Separate mint selection, held program and amber actual source/level using text. Show absent, fallback, final hold and ramp pending. Use §3 monitor only for matching playback. Keep private fragment/full rehearsal, Return, transport locks, copy, stale destination and explicit stopped insert/replace.
- Vitest AP-T7–8 for edit operations and AP-T12 for starter shape, fresh copies and eligibility. Move legacy tests needing old eyesExample to an explicit test-only factory for Photo 16 / Phaser Grid 8 / Photo 8. Check composition, setlist, library, presetNode, program and director tests. Preserve the prior five-row linked Set as an explicit parse/round-trip fixture. Replace only superseded generator assertions.
- Lead runs `ap-ui.mjs` normal and `--edit` at both sizes for AP-T7–8. Exercise incoming music, no-cut switch, seek, end warning/hold, both auditions, copy/reopen, editing and ordinary stage mapping. Save screenshots with essential controls visible.

### §5 [x] AP2.2 · Ignored delivery and regression checks
Lead recording at a7d8cf4 passed in `scratchpad/studio/ap-capture-3` on 5197. 3493 live draws, 3472 decoded frames, no dark or achromatic frame. Switch at 4.0165 s. Real kicks drive the held pose. The six transitions include all four Wisp looks and the next loop. Stored levels were originally aliased in the observer. Capture #3 uses per-draw copies. Raw FFmpeg frame extraction logged duplicate DTS warnings. The delivered 29.8 s constant-rate clip decoded cleanly. Sent the clip, reimported JSON and eight-page Russian PDF to the user.

Invoke the `ponytail` skill (full) before writing code.

Ignored files only. Adapt studio-capture/scratchpad/studio-check/sb-capture.mjs into `ap-capture.mjs`. Produce the validated Studio-64 Set via existing export with §4 first row and unchanged Wisp row. Reimport detached. Record real canvas and audio with two.wav from eyes entry through hold using rehearsal, check the full Set separately. Trace first visible frame, both sides of 4 s and tail, tint/plate, actual movement, camera veto and flash. AP-T11 requires no unintended black/photo frame, ≤3 admissions/s and decoded audio/video. Lead inspects recording and supplies user review. Do not claim hardware or subjective approval.

AP-T12 adapt ignored copies of studio-render and studio-builder probes as `regress/sb-render.mjs` and `regress/sb-builder.mjs`. Feed the explicit §4 old recipe via isolated fixture or opened saved row for photo checks. Preserve SB assertions and report counts against scratchpad/studio/sb-render-2 and sb-builder-full3. Run real new starter separately in AP-T7–8,11. No product fixture switches. Lead copies verified export to docs/Studio-64.json, updates docs/Studio.md in Russian with authoring, units, hold, validation, import/audition/insert, complete example link for future AI authors and sends file, video and instructions.

### §6 Lead checks
For each product step lead runs `cd web && npm run lint && npm run typecheck && npm test` on integrated SHA, plus its targeted probe. Repeat full gates and build at final integration. Record SHA, command, port, viewport, exits, failures and raw outputs in fresh scratchpad/studio directories. Isolate Chrome, mock or disable devices and storage mirrors. Never alter personal Sets or MIDI. From integrated web, use absolute paths and the owning worktree for each ignored script.

```sh
ROOT="$main" WT="$tree" OUT="$out" PORT="$port" node "$tree/scratchpad/studio-check/$probe.mjs" "$@"
```

Use AP-T §2 ports 5191 ap-data, 5192 ap-runtime, 5193 ap-ui, 5194 ap-ui --edit, 5195 ap-render, 5196 ap-runtime --perf, 5197 ap-capture, 5198/5199 regress/sb-render and regress/sb-builder. Pass only indicated flags. Keep probes in their worktrees through S6. AP-T10 compare identical mapped/unmapped 60 s 1.00×, billed p95 ≤5 ms, zero late frames and zero leaks. Report cold/warm timing distributions and 30/60 Hz separately. Preserve prior ST-T16 failures as context. Any miss stays FAIL. At S6 run both regressions then AP-T5–8 on final SHA, repeat safety, performance and capture there. Independent AV QA receives paths and counts.

## Acceptance mapping
| Requirement | Steps | Checks |
|---|---|---|
| A1 color, old programs | AP2.1–2.2 | AP-T11–12 |
| A2 points, time, audition | AP1.1,1.3,2.1 | AP-T2–4,7–8,10 |
| A3 reusable targets | AP1.1–1.3,2.1 | AP-T5,9 |
| A4 data and authoring handoff | AP1.1,1.3,2.1–2.2 | AP-T1,6,8,12 |
| A5 evidence | CP1, CP2, AP2.2 | AP-T3–4,7,9–12 |
| C1, C2, C3, C4 respectively | AP1.2–1.3,2.2 | AP-T3 / 9 / 9+11 / 10+11 |

## Gate record
Lead records verdicts. UNKNOWN indicates no verdict entered here. S3 and S7 creative reviews are outside this software scope.

| Stage | Status | Reviewer | Evidence | Waiver |
|---|---|---|---|---|
| S2 skeptic | PASS | architecture-skeptic | AP-SK §§1–3. C1–4 retained. | — |
| S3 technical | PASS | lead + creative-qa | 00a4b71 scratchpad/studio/ap-spike-2 exit 0 after fixing the test framebuffer, AP-PQA §§1–3. Simulated times only. | — |
| S4 coverage | PASS | test-architect | AP-T §§2,4 versus AP-L §§1–6 | — |
| S6 product gates | PASS | lead | a7d8cf4 matches the integrated web tree in scratchpad/studio/ap-ui-3bea3f2. Lint, types, 1848 tests across 143 files and build exited 0. | — |
| S6 integration | PASS | lead | a7d8cf4, §6 command. Under scratchpad/studio, ap-{data,render,runtime,ui,edit}-final, ap-sb-render-1, ap-sb-ui-2 and ap-capture-3 all exited 0. Legacy Builder retained 9 runs. See §5. | — |
| S6 timing and AV QA | FAIL | lead + tester | AP-T10 in scratchpad/studio/ap-perf-final exited 1. Plain/mapped p95 2.3/2.3 ms with 0/0 late at 60 Hz. At 30 Hz p95 2.6/2.8 ms with 13/7 late. No leak or invalid sample. See agents/tester/test_report_scene_automation.md §§1–4 and agents/hardening.md. | None |
| S7 user | N/A | user | Existing art controls. AP-T11 recording review separate. | — |
