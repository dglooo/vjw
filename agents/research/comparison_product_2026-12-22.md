## TL;DR
Seven of ten first interventions match. An eighth pair shares an objective and changes the order of work. Only A3/B3 appears in both top threes.
The lead reproduced a missing filename on stage and in the actual MP4. Contain this first. A real loud-to-loud seek remains an open risk.
Return found 16 of 20 reference attacks at normal level versus eight native at 60 Hz. Separate the option to animate from permission to change rows.
The timing check passed at 60 full and failed at 30 with or without parameter maps. Prototype one directed transition after measuring the actual pair.

## Freshness
2026-12-22 MSK. Local product snapshot `5cf7d3ed44194f3be549b73ee4211da44f7542d3`.
Read alongside `thoughts/spec_veejay_wizard.md` §§1–5, `thoughts/spec_studio.md` §§1–4, `thoughts/spec_scene_builder.md` §§1–3, `thoughts/spec_scene_automation.md` §§1–2, `thoughts/spec_live_controls.md` §§1–4 and `thoughts/spec_world3d.md` §§1–2.

## §1 Comparison rule
Set before reading either ranking. Both reviewers used `gpt-6.3-astra` with maximum reasoning, fresh context, detached worktrees and the same `brief_product_audit_2026-12-22.md` §§1–4. Only the checkout path differed in the dispatch. They could choose different evidence in the same local corpus. No interim recommendations were exchanged. Original reports are preserved separately.

1. Match the ten ranked proposals per reviewer one to one. Keep both original ranks. A direct match requires the same concrete failure or opportunity and substantially the same first intervention at the same scope.
2. Mark a shared problem with a different first intervention or scope as related. Count it separately. A domain alone never qualifies. Leave unpaired items visible. Mentions elsewhere and creative examples never inflate the count.
3. Compare the top three separately. Discuss tradeoffs, contradictions, evidence that could reverse the choice, and the six artistic ideas outside the ranking.
4. Give observed outcomes priority over votes. Distinguish current runner evidence, historical observations, inferences and proposals. A single setup cannot establish hardware performance or live detection accuracy.

Two runs of one model reveal sensitivity to evidence selection and prioritisation. The common context deliberately names important domains and examples. Recurrence alone gives no statistical confidence or independent hardware verification.

## §2 Checks by the lead
Revision `5cf7d3ed`, web tree `5aeb660c5edb55e0424e8a01dc2b8e9eed168e57`. Paths below are relative to `scratchpad/audit-dec22/` unless otherwise indicated.

### What the scenes actually receive
`web/src/store.ts:14,86` starts a session with Return off. `web/src/app.ts:659–665,805–806,874,950,983` keeps navigation and the routed visual trigger distinct. The optional addition in `web/src/audio/liveReturn.ts:21–75,90–105` checks recent percussion, low-end withdrawal, at least 20 s of musical history and about 0.2 s of renewed contrast. It also has refractory windows. Loading a scene and starting the audio stream are different conditions. The main onset, Return, visual envelope, per-frame permission and held artistic state answer different questions.

- Correct one provenance issue when reading `scratchpad/breaks-dec22/RUN.md` §§5, 8. The extra excerpt was separate, but 767.65 s on Micron 2 is explicitly **ambiguous** in `scratchpad/mix-music/markers.json` (SHA-256 `76e35b6f7c26e6a0009cd362bbd334031d6323ba2edd2332ae7bd13cd8dc5b45`). No event on this accent is a useful artistic question. It is outside the 20 high-confidence targets. See `agents/audio-dsp/audio_mixes_music.md` §1.
- The same journal §§8, 13 records two different successes with 30 s of pre-roll. Micron 3 at 371.08 s had no stock event and a Return event at +0.254 s in a paired check. On Micron 2 at 480.89 s the final ТАБЛО take fired automatically at +0.353 s, remained active at +18 s and reached rest at +20.669 s. The latter is just beyond the strict 350 ms matching window. A visually successful take need not earn that metric. These are historical excerpts with their own clocks.

### Particle capacity
The current `native/particles` exposes up to 1,048,576 points, defaults to 65,536, and caps a tile at 4,096. A ready WebGPU device can take requests from 262,144. WebGL2 transform feedback remains available. See `web/src/scenes/particles.ts:1–14,30–51,249–268` and `web/src/scenes/builtin.ts:2026–2027`. The demo deliberately uses 49,152 at half layer resolution. Other point renderers have their own limits. Treat the old M4 timings in `agents/planner/plan_gpu3d.md` S1.5 as historical. A count ceiling alone says little about a composited shot with masks, transition and recording.

### AP-T10 repeated against the current tree
Lead ran `node "$ROOT/.claude/worktrees/studio-ap-runtime/scratchpad/studio-check/ap-runtime.mjs" --perf` from `web`, ROOT set to this checkout, PORT 5196, OUT at `perf`. Exit 1. **FAIL** under the zero-late requirement in `agents/planner/plan_scene_automation.md` §6. See `perf/ap-perf.json` and each run's rows. Headless Chrome at 1280×720, full scale, local audio file, Slit Vision II in rehearsal, one 60 s run per condition. No devices, page errors, invalid rows or post-release leaks observed by this probe.

| Mode | Parameter maps | Frames | Late | Worst interval (ms) | Billed p95 (ms) |
|---|---|---:|---:|---:|---:|
| 60 full | off | 3,602 | 0 | 16.8 | 1.6 |
| 60 full | on | 3,602 | 0 | 16.8 | 1.7 |
| 30 | off | 1,793 | 17 | 50.1 | 2.3 |
| 30 | on | 1,793 | 17 | 50.1 | 2.1 |

The test counts gaps above 20 or 40 ms. Each 30-mode run had one late interval during the first 2 s and sixteen later. All measured late gaps were 49.9–50.1 ms. The billed time immediately before each gap was at most 2.2 ms. That timing excludes asynchronous GPU work and presentation. The in-app counter uses 1.5× the recent median (`web/src/quality.ts:39,82–105`), so it can disagree with the test. The 30 mode skips alternate callbacks (`web/src/app.ts:737–751`). Check callback spacing, skipped callbacks and actual presentation together on a real display before attributing the stalls to that policy. Maps are unnecessary for reproduction. The result cannot establish 30 min endurance, camera/REC performance or causation.

### Five fresh detector replays
Lead verified all three file hashes with `shasum -a 256 -c scratchpad/liveframes/live-ru/wav.sha256`. Exit 0. From the project root ran `node scratchpad/mix-native/trial.mjs` then `node scratchpad/mix-native/compare.mjs scratchpad/mix-music/markers.json "$OUT/summary.json"` for each row. All exited 0. TARGET was the main checkout, SIDECAR was `web/src/audio/liveReturn.ts`, OUT was `audio-<FPS>-<LEVEL>`. See `wav-check.log`, each `scores.json`, `run.exit` and `summary.json`. Full WAVs at 44.1 kHz, Auto/Mid, Node 20.20.2. Simulated frame cadence, no live interface. Scoring uses an ordered one-to-one match within ±350 ms, 20 structural targets, 37 ambiguous and 17 negative controls. These mixes informed calibration. No independent holdout or operator labels.

| FPS | LEVEL | Native fires on target | With Return on target | Median offset with Return | Extra combined events | Negative hits |
|---|---|---:|---:|---:|---:|---:|
| 60 | native | 8 | 16 | +247 ms | 5 | 0 |
| 30 | native | 5 | 16 | +252 ms | 5 | 0 |
| 60 | low (−12 dB) | 8 | 16 | +247 ms | 5 | 0 |
| 60 | hot (+6 dB) | 8 | 15 | +247 ms | 5 | 0 |
| 60 | clip (+6 dB, clipped) | 8 | 15 | +247 ms | 5 | 0 |

Compare `totals.label.fires` with `totals.label.live`. The latter already includes native events. At 60 Hz and normal level the three files respectively went 3→4 of 4, 4→8 of 9 and 1→4 of 7. All three first targets were hit with Return, none with native alone. Combined misses were Micron 2 at 811.71 s and Micron 3 at 511.86, 614.26 and 636.10 s. All five unmatched combined events were on Micron 2. One overlapped an ambiguous window. Unlabelled time is incomplete. These are potential surprises for automated cuts. The harness' simulated visual threshold crossed seven extra times, and Set events five times. No claim about individual scenes rendered or global precision.

The full 60 Hz replay includes a native event at 768.65 s, a second after the 767.65 accent and outside its ±0.70 s window. The 30 s pre-roll clip had no event at all. Preserve both contexts. The higher-gain loss is consistent with `agents/audio-dsp/audio_return_misses.md` §2. The replay supports offering the existing optional `Источники → Дроп → Возврат (тест)` deliberately and protecting navigation from unwanted changes. It does not establish a live default.

### Assertions and blind spots
Lead ran `npm run lint && npm run typecheck && npm test -- --maxWorkers=4 --reporter=verbose && npm run build` in `web`. Exit 0, 1,978 tests in 171 files, build completed with warnings. See `gates/{sha,run.exit,lint.log,typecheck.log,test.log,build.log}`. The separate AP-T10 result above still stands.

One covered case is a discontinuous **audio clock** in `web/src/scenes/sustainedPoses.test.ts:35–49`, where time changes from 3.36 to 1. The on-screen state in `web/src/scenes/musicTail.ts:14–50` uses the heard clock, typically from `web/src/audio/input.ts:107–111` and `web/src/app.ts:263–266,768`. The media playhead can jump while this clock continues advancing. The app does reset drums, Return, arrangement and grid paths on valid seeks (`app.ts:651–706`). A still-latched scene after a real seek between two loud sections is **unverified**. Check the visible pose and a fresh drop separately from the detector reset. The project rule in `agents/scene_drop_rule.md` §1 protects a short fill. Keep that as a negative control.

### Confirmed audience-facing defect
Both reviewers identified the missing-file path in `web/src/scenes/video.ts:142–169`. The first test runner `four-motion.mjs video-clip` exited 1 because it requires a drop binding. It did not test this defect. See `empty-clip/run.log`.

The lead used a fresh headless Chrome profile via the installed Playwright CLI and a separate Vite instance on 127.0.0.1 port 5297, after both reports were preserved. Tree B was still at the same revision and had no scene marks. From its `web` directory the lead opened G and ran the existing `node scripts/ai-shader.mjs scene check` and `scene put` against the local server with `clip/missing.json`. Both returned 0. The fixture used one opaque normal `native/video` layer, no other effects, and the deliberately absent `VJW-TEST-ONLY-72.mp4`. Schema validation alone accepted it. The lead saved only in this isolated profile, closed the editor, used R, F, Esc and R, then inspected the actual saved MP4.

**Reproduced.** The filename and the Russian troubleshooting hint were legible in the editor still, the clean 1280×720 output and the decoded frame 3 s into a 9.836 s H.264 recording. Local evidence is in `clip/{check.log,put.log,missing.png,output.png,rec-3.png}` and `clip/.playwright-cli/veejay-2026-12-22T23-23-57.mp4`. No physical projector, real user file, camera or live audio was involved. This establishes the visible generator path. A separate Set import test should cover each supported dependency and recovery mode. The test browser and isolated server were closed.

## §3 Paired decisions
Each rank appears once. See `product_review_a_2026-12-22.md` and `product_review_b_2026-12-22.md` §2. Ranges are each author's rough developer-days for one experienced contributor under local conditions. Scope varies. They should never be added across the two reviews.

| A | B | Classification and shared work | Difference that matters | A / B days |
|---|---|---|---|---|
| 3 | 3 | Direct. Instrument both render branches and actual delivered intervals on expensive transitions. | A would test cadence and scale around REC. B would start with a warning and a manually reduced scene. | 4–8 / 3–6 |
| 4 | 1 | Direct. Test media seeks and reset stale visual state on actual transport changes if reproduced. | A includes delayed images. B adds line loss and reconnection. Allow authored easing, clear the old trigger immediately. | 2–4 / 2–4 |
| 5 | 7 | Direct. Expose independent rate, intensity and release on selected fragment tracks. | A starts with ЖАБРЫ, B with ТАБЛО and СТЕРЕО. Keep the preset's behavior with no track. | 4–7 / 5–9 |
| 6 | 8 | Direct. Expose picture visibility independently of the overlay, masks and tracking. | A favors MIDI Learn, B a performance control, keyboard access and framing help. Test the two-beat history. | 2–4 / 2–4 |
| 7 | 10 | Direct. Report real recorder state, part number, handoff and errors. | A targets <50 ms skew per part. B targets one 30 fps frame at boundaries. Measure both. | 2–4 / 2–4 |
| 8 | 9 | Direct. Add optional clip in-point restart and prime a single decoder. | B specifies a safe still when late. Require 29/30 starts within a source frame and no stale image. | 4–7 / 4–7 |
| 10 | 6 | Direct. Test a muted second window mirroring the final canvas. | A makes live browsing the condition. B values steering during the show. Both keep F and explicitly exclude private audition from a mirror. | 2–4 / 4–8 prototype |
| 1 | 5 | Related. Keep missing media and private names off stage. | A hides the message first. B starts with a row-level dependency check. The reproduced leak makes containment necessary even after a clean check. | 3–5 / 3–6 |
| 2 | — | Independent. Explain vetoes and replay Return using timestamped hits through stalls. | B4 shares event telemetry but changes routing. Different failure and remedy. | 5–9 / — |
| 9 | — | Independent. Match the outgoing and incoming silhouettes with a particle transition. | A reusable graphic mechanism with a low-resolution fallback. | 5–9 / — |
| — | 2 | Independent. Inspect final-frame brightness changes and trace unexplained windows. | Eight historical VS3 warnings in `agents/hardening.md:146` need rechecking. An input cap alone cannot certify the image. | — / 2–5 |
| — | 4 | Independent. Offer visual-only recovery on Return while ordinary navigation retains control. | Existing sources expose Ordinary and Return. A new third choice would have distinct navigation semantics. | — / 3–5 |

The difference in rankings has practical value. A concentrated on what must never reach the screen and whether the detector repeats. B concentrated on unintended state surviving a jump or changing a row. One additional navigation policy cannot recover an undetected attack. A more reliable detector alone cannot tell which cuts the artist wants. They can be tested independently on the same trace.

## §4 Creative choices and constraints
The two lists of three moments in §3 of the originals are distinct. All six are proposals. Preserve approved originals, independent manual controls and the existing flash gate. Each reviewer implicitly designs around an image that survives a change.

| Author | Scenes | What persists | Low-cost path |
|---|---|---|---|
| A | 01 ТАБЛО → 07 СТЕНА ГЛАЗ | Letter flecks settle into eye highlights. Hats move the hinges. The real drop starts the peeks. | Grid wipe with stills |
| A | 04 ЖАБРЫ → 03 СДВИГ | Veins stretch into two city horizons. Keep the same center and let the canyon ride the groove. | Freeze the outgoing frame, slit wipe |
| A | 02 МОЛНИЯ → 05 СТЕРЕО | Cue a recorded glance, let the real performer answer two beats later. | Existing portrait |
| B | 01 ТАБЛО × 05 СТЕРЕО | Two eyes from the same performer cross the letters on different beats. Keep two lower letters readable. | Two still crops |
| B | 08 ЧЁРНАЯ ГРАВИТАЦИЯ × 03 СДВИГ | A reversed skyline turns upright inside a falling bead. Sustain the cord on bass. | Distort a small cached still |
| B | Night Shift × 04 ЖАБРЫ | Pass through the ribs into a reflected animal silhouette on the kick. | Flat aperture over a reduced floor |

My first graphic trial would be A's lettering-to-eyes transition. The endpoints already work on their own. Test 16,384 samples on a fixed grid against a plain dissolve and a cheaper masked wipe. Weight by edge and use a short travel field. Avoid expensive point-to-point matching and CPU readbacks. Freeze one source only when needed. Require exact start and end frames, added warm billed p95 below 2 ms at 720p, no new late frames or unexplained brightness jumps and an artist preference in at least three of five matched pairs. Reject it if it only adds noise. B's refracted city is the next experiment for a single well-defined image with a cheap fallback. Both choices are reversible.

The highest-value authoring experiment is a 16-bar fragment. First use hats on speed, then kicks on depth. Change only the release time and keep the weak-beat threshold intact. The four existing fragment targets are eye orbit, phaser depth, scanlines and vignette. The five source choices include fixed, off, hats, kick and snare (`web/src/automation.ts:1–22`). General bindings already have attack and release. Try one explicit extension for 04 before making a catalogue-wide promise. Compare old saved poses exactly, including copy and re-import.

## §5 Proposed order, pending artist choice
1. **Contain the reproduced failure.** Ensure no private filename or instruction can enter output or REC from a video layer. Preserve diagnostic help in the editor. Pick a fallback image or known underlying scene, then inspect the entire Set before launch. Keep the user's pad numbers. Confirm on a corrupt clip, duplicate name, missing file, denied folder and a mid-show loss.
2. **Prove the two disputed transitions.** Compare continuous play, a half-second fill and 20 real seeks at both rates. Check for stale automatic holds after release and false triggers. Separately compare callback timing, actual presentation, camera on/off and REC on/off across 03→19. Keep the 60-full evidence limited to its one scene. Check final mixed-frame brightness before enabling a new transition.
3. **Make sound decisions legible.** Log trigger source, reject reason, visual permission, actual onset, state and Set navigation in a rehearsal trace. Start from existing controls. Recheck 197.82, 371.08, 480.89 and 767.65 s with continuous and 30 s starts. Triggering cannot be forced in these tests. Compare the optional visual-only policy without changing the default. Require identical ordinary navigation and zero additional marked negatives on a fresh hour labelled by the performer before promoting it.
4. **Then unlock a new visual.** Trial the narrow 04 timeline extension or 01→07 transition depending on whether the artist first wants control or a showpiece. The smaller two-week scope for one developer is containment plus row warnings, the two baseline tests and the beginning of the trace. Defer the rest if a test exposes a show stopper. Keep camera visibility and recorder health in the live-readiness queue. A second display is a future opt-in experiment under the original one-screen scope.

No runtime files changed in this review. No code, migration, new scene or launch policy has been approved by this report. Preserve the current bindings, prior looks and four MIDI banks. A different rig, gain structure, artist-labelled mix or a failed physical rehearsal can change the order.

## §6 Provenance
Original submissions match the isolated files byte for byte. SHA-256 A `fa36662e8eaa6e287ab90865f9ab2c3c5ce3796213cf7ce3be65e52052801b48`, B `a6292b642b0aac4bdb95e52516fb37900982c5c477ec83f1b57efade8e818857`. The portable package includes both reports, this analysis, the original common brief and a Russian artist-facing summary. Video, pictures, source code, audio, local profiles and raw logs stay out of the package.
