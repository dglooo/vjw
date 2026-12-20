## TL;DR
Ship the visible shutter latch and runnable Set as independent first increments. Keep the portrait moving.
Add heard-time CUE and independent effect timing. Evaluate experimental Return separately with native as default.
Finish the Russian live surface and illustrated rehearsal guide against the integrated app.

## Freshness
LC-P · 2026-12-20 · a0d05da. Contract from thoughts/spec_live_controls.md §§1–4 and thoughts/spec_veejay_wizard.md §§1–2,5–7. See agents/research/research_live_controls.md §§1–5, agents/test-architect/tests_live_controls.md §§1–2 and agents/architecture-skeptic/challenge_live_controls.md §4.

## Chosen variant
Lead picked A rev 2 in STATE on 2026-12-20. Follow agents/system-designer/design_live_controls.md §§2–6 and Skeptic response. Extend current owners. No new dependency, donor copy, Studio, MIDI changes, device access, deployment, audio commit or edits to operator data.

## Checkpoints
Each row is a separate local commit and merge. In web run `npm run dev` with isolated storage and play a local file for each demo.
| CP | Frozen contract | Operator demo |
|---|---|---|
| 1 | Presented MaskFrame, latch priority and shared wall gate | Pin Gaze mid-pattern, watch eyes move, open and restore Auto. |
| 2 | Playable Director status and safe integer bars | Import Start-4, launch, observe row changes, enter 186 and stop. |
| 3 | Heard CuePoint and atomic progress rebase | Seek, mark beat one, nudge, pause and resume. |
| 4 | Local selector and independent FX phase | Hold CHROMA triangle and change motion speed. |
| 5 | Native default and conditional LiveEvent permit | Rehearse two drops, compare eligible mode and rollback. |
| 6 | Russian names and matching PDF paths | Follow the illustrated guide through a blocked row and recovery. |

## Steps
One frontend-coder per step on a fresh worktree. Paths relative to web/src. S1.1 and S2.1 can start together. Merge singly, rerun §7 per merge. Keep edits to named owners and direct type, test or shader seams. Every step includes its own ignored browser probe (§7). Reproduce defects before fixing them.

### §1 [x] S1.1 · Presented geometry · independent · LC-T1,2,10
Invoke the `ponytail` skill (full) before writing code.
- Own scenes/stageMask.ts, gl/engine.ts, app.ts mask path and ui/Overlay.tsx mask controls. Wire gl/live.ts and native slitVision, slitGazeMotion, slitVisionMotion, acidWeave and vectorRush shutter paths per design §3. Preserve tiles, art and exact defaults. Split mask intervals from unscaled motion now.
- Capture only presented frames. Visible stage wins, else outgoing below 50%, incoming from 50%, sole branch fallback. Apply one scene shutter per branch before camera even on Clean, stage after post including REC. Pin opacity, aperture and pattern across changes. Keep clocks running. Offer explicit shapes, open, return to current Auto, adjustable reversible ramps and ½–8× duration. Show scope and pending target.
- Vitest gl/{live,post}.test.ts and scenes/stageMask.test.ts cover 1%/50%, open introduction, stale release, swap through open, strict 10→11 s boundary, one paid opening and latest retry. Use one wall clock even under heat. Run geometry.mjs for actual pixels, movement, fade, camera FILE and REC, ≤3 onsets/s, unchanged 1×. Repeat LC-T2 with §4.

### §2 [x] S2.1 · Launch and custom bars · independent · LC-T3,7,12
Invoke the `ponytail` skill (full) before writing code.
- Own director.ts, setlist.ts and ui/{SetList,Autopilot}.tsx. Keep app.ts and Overlay.tsx free for §1. Use one Director-derived badge and popover status per design §4, selected versus running name, start/stop, new/starter, manual override, authored row, resolved target, elapsed/source and actionable waits. Preserve priorities, shortcuts and legacy storage. Explain 64 bars ≈88 s at 174 BPM.
- Provide «Свои такты» in both editors with presets and separate Hold. Vitest library.test.ts and director.test.ts cover LC-T7 invalid edits/imports, safe ×4 arithmetic, last-valid retention, repeated IDs, unavailable target versus skip/wrap/restart and timed priority. Run set.mjs on disarmed, lock/panel, hold, queue, fade, timecode, analysis, visual mute, manual recovery, missing B, and 128/186/256 edit, duplicate, import, reload and runtime. Finish Safe Start in §6.

### §3 [x] S3.1 · Exact CUE · after §2, serialize app.ts with §1 · LC-T8,9,11
Invoke the `ponytail` skill (full) before writing code.
- In app.ts, audio/sync.ts, director.ts and ui/Bpm.tsx with live transport entry implement design §5. Capture heard time once with audible position, generation and transport revision. Show marker, count, unset BPM and disabled reasons. Keep BPM lock, nudge and slope corrections. Reject stale callbacks and phase rewrites. Release on B/Tap, reset, pause, seek, stop or replacement. No persistence, kick or seek.
- Vitest audio/sync.test.ts and director.test.ts exercise unresolved period, true file crossings, pending line, fade, Hold, fallback acquisition, preset cursor and trust age. Preserve fractional progress except on CUE. At 120 BPM after 185.75 of 186 bars require four more beats. Run cue.mjs through LC-T9 with paused and replaced sources, keyboard and simulated live clock. No re-entry or burst.

### §4 [x] S4.1 · Effect pacing and intrinsic geometry · after §1 · LC-T1,2,9,10
Invoke the `ponytail` skill (full) before writing code.
- In gl/live.ts and ui/Overlay.tsx route local accumulated deltas to motion owners in design §3, research §§1–2. Add ¼–2× FX and reset. Separate Ghost grille/banks, Split aperture, TYPE pages and CHROMA selector from continuing effects. Release content pin on look exit only. Keep Phaser heard deltas separate, actual pose times, busy windows, face selection, safety, presets and Set clock unchanged.
- Vitest gl/live.test.ts and affected motion tests cover phase continuity, entry/exit clamps and default parity. Run motion.mjs across all listed looks including Echo Skin, Dead Signal, Infernal Echo and Galaxy Trip V3. Check independent rates while held and released, static stage FX and 1× frame gaps. Repeat geometry.mjs and cue.mjs when integrated.

### §5 [x] S5.1 · Conditional live Return · DSP calibration in hand, serialize shared app/render edits · LC-T5,6,12
Invoke the `ponytail` skill (full) before writing code.
- Reuse the local DSP prototype scratchpad/mix-native/side.mjs as audio/liveReturn.ts with createLiveReturn compatible with trial.mjs. Keep calibration with DSP. Preserve native Auto/Mid, sync, post, cuts and zero analysis work when disabled. Follow design §2 in app.ts, scenes/slitVision.ts and existing audio controls only if §7 supports exposure.
- Vitest audio/liveReturn.test.ts and gl/live.test.ts cover silent, steady and gain-only input, native tie priority, 2 s coalescing, seek/source/mode/analysis invalidation and a single incoming raw/bound permit per generation/event, spent even on veto. Keep visual-only edges separate. Test scene replacement at +0.7 s and muted/busy tails. Run return.mjs and §7 replay. Log raw, accepted, bound, start, cue and admitted pixels separately.
- Require added matches, no baseline losses, new marked negatives or hard-negative advances, identical repeats and billed p95 ≤5 ms. Inspect hot gain and phase sensitivity explicitly. If unsafe or inconclusive keep the experiment isolated, omit selectable routing and document the failed condition. Ordinary stays default and immediate rollback.

### §6a [x] S6.0 · Russian editor controls · LC-T3,4
Invoke the `ponytail` skill (full) before writing code.
- Keep the existing scene editor usable alongside the live bar. Localize Panel, Clips, Presets, MIDI, their titles, accessible names, categories and explanation strings. Include the existing L/G editors and world controls in web/src/editor as separate visible surfaces discovered during localization. Preserve proper names, runtime keys, user text, shader syntax and the original binding contract. Verify actual clicks, legacy values and narrow panels in editor.mjs. This independent presentation step can run alongside §5. It never touches analysis, live bar or app owners. The separate Studio and new assignments remain deferred.

### §6 [x] S6.1 · Russian live surface and guide · final integration · LC-T2,3,4,9,12
Invoke the `ponytail` skill (full) before writing code.
- Audit ui/{Overlay,SetList,Autopilot,Bpm,CameraFrame,SourcesTab,Analysis}.tsx, ui/bar.ts, app.ts warnings and web/index.html language. Finish Safe Start explanation, active blockers, accessible titles and Russian text. Preserve proper names, schema and keys. Extend director.test.ts only for changed status logic. Check 1024 and 1280 wide with a running Set and active source to catch toolbar collisions.
- Run guide.mjs for Russian UI audit and isolated captures. Produce OUT/Live-RU.pdf with readable Cyrillic, «Кадр камеры», «Маска сцены», «Сет», launch, timing, pin/release, seek/CUE, stuck row recovery, two real drops and Start-4.json. Verify every click path, page and label against actual available modes. Lead rehearses before delivery. Operator reviews the guide and look.

## §7 Runner contract
- Lead records integrated SHA, commands, exits and evidence under fresh scratchpad/liveframes/<step>-<sha>/. From web run `npm run lint && npm run typecheck && npm test` for every step, `npm run build` at final integration. Per-step Vitest files above run in this suite.
- These commands replace the matrix's illustrative paths and flags. Each coder provides WT/scratchpad/live-check/<name>.mjs from their step, including any helper it needs. Lead sets absolute ROOT to main checkout, WT to author worktree, OUT to unique evidence directory and PORT to free localhost port. From integrated web run `ROOT="$ROOT" OUT="$OUT" PORT="$PORT" node "$WT/scratchpad/live-check/$name.mjs"` where name is geometry, set, cue, motion, return or guide. Probe starts and closes Vite from cwd, uses fresh Chrome contexts, mocks marks persistence in memory, blocks devices, asserts failures via exit code, saves JSON, screenshots and frame timing. Match duration to the case. The first micron3 return needs over 70 seconds. Avoid real storage. Re-run all probes at final product SHA.
- Reuse patterns in ROOT/.claude/worktrees/set-editor/scratchpad/set-show/{run,cold}.mjs. Fixtures relative to ROOT/scratchpad/liveframes are live-ru/{Start-4,user-sets-read-only}.json (copy in memory), slit-dual-drop-check/two.wav and live-micron3-start/first82.wav (seek before the return with enough history). Compare real-time audio continuity, billed p95 A/B and gaps. Separate synthetics from real fires.
- For §5 use agents/audio-dsp/audio_mixes_{music,native,trial}.md §§1–3. From ROOT verify `shasum -a 256 -c scratchpad/liveframes/live-ru/wav.sha256` and frozen markers against spec §4. Export TARGET="$ROOT", SIDECAR=web/src/audio/liveReturn.ts and fresh absolute OUT per case. Run `FPS=60 LEVEL=native node scratchpad/mix-native/trial.mjs` then `node scratchpad/mix-native/compare.mjs scratchpad/mix-music/markers.json "$OUT/summary.json" > "$OUT/scores.json"`. Repeat twice each at 60/30 Hz, plus 60 Hz low/hot/clip. Compare ordered matches by identity in both windows, first, latency, misses, extra, ambiguous, negatives and CPU per block/frame with frozen mix-base-compare, mix-base-30-compare and live-a60. Keep archives separate with fresh shared OUT and `node scratchpad/mix-native/archive.mjs original` then `node scratchpad/mix-native/archive.mjs dj`. Record 19+5 control timing and advances separately.

## Acceptance mapping
- R1 → CP1/4, LC-T1/2/9/10. R2 → CP2/6, LC-T3/12. R3 → CP6, LC-T4 and operator review.
- R4 → independent frozen analyses + CP5, LC-T5. R5 → CP5, LC-T5/6/12. R6 → CP2/3, LC-T7/8/9/11. C1–2 → LC-T1/10, C3/5 → LC-T8/11, C4/6 → LC-T12.
- Hardware routing, actual desk latency, musical judgments and subjective visuals remain unverified locally.

## Gate record
| Stage | Status | Reviewer | Evidence | Waiver |
|---|---|---|---|---|
| S2 skeptic | PASS | architecture-skeptic | challenge_live_controls.md §4, C1–6 closed at design level | — |
| S3 spike + user | N/A | lead | Existing control and timing extension. The operator requested unchanged artwork. No technical spike needed per skeptic §4. | — |
| S4 coverage | PASS | test-architect | agents/test-architect/tests_live_controls.md §3 | — |
| S6 gates + AV QA | PASS (local) | lead + tester | d1202d7. live-russian-f101d5a, live-guide-5, live-book-1 and agents/tester/test_report_live_controls.md §4. Physical routing and timing remain unverified. | — |
| S7 user | N/A | lead | Control extension with no new scene. Hardware rehearsal and subjective assessment remain separate. | — |

## §8 Lead record

- Final acceptance on d1202d7. The independent review in agents/tester/test_report_live_controls.md §§1–4 supports all twelve local checks. The late native confirmation in LC-I2 matched 7/20 using the wider −0.5 to +1.0 s window and 0/20 within ±350 ms. This confirmation remains separate from the early Set and visual event. The operator needs the ordinary default plus the optional session-only Return setting. Baseline and pilot labels are calibration proxies derived from actual recorded WAVs.
- The lead ran guide.mjs again with PRINT_ONLY=1 on the verified live-guide-5 captures. live-book-1 exited 0 and used the supplied recording from live-pinclip-1 on the first page. The lead rendered and read every page at phone width. docs/VeeJay-Live-RU.pdf contains ten pages. Telegram delivery included this guide, docs/VeeJay-Mixes-RU.pdf, docs/Start-4.json and the local 15.50 s pin demo. The original operator Set data retained its SHA-256 digest cab166ee345b9fdb0eeca51ac43ff2588d0ff381979f7cbb34bb0ee0eb93d4fa. No audio was added to git.

- Full clean replay live-guide-5 on d1202d7 via §7 exited 0. Clicked camera close, E panel, analysis, full editor with bottom transport, bar and masked playback at 1024/1280, compact Set at 390. Demo timer advanced, experiment returned to Ordinary on reload, no page errors, 2,687 draws, p95 billed 1.9 ms. Genuine Set advances at 18.333 and 44.883 s. The two entry frames cost 25.5 and 29.1 ms, above a single 60 Hz interval. Print check passed on ten pages. Actual musical labeling, subjective quality and desk timing remain outside replay evidence.

- At d1202d7 the unchanged set.mjs passed live-set-4. Compact bounds x 12, y 250, width 366, height 418 in 390 × 680 px. Original Set 1 armed, Start-4 advanced by timer, two real transitions 18.333/44.899 s in the hold test. The two real entries were 26.8/24.1 ms billed. The control sample (433 frames) had p95 1.4 ms billed and 16.8 ms interval. These cold changes are separate from the steady-state statistics. live-proof printed 10 pages from live-guide-4 captures. Final all-in guide rerun live-guide-5 started on d1202d7.

- live-guide-3 captured both panel sizes. The previous rehearsal transport caused a replay timeout. A fresh page in live-guide-4 caught both real drops and exposed a PDF margin overflow, addressed separately. At 25f52eb live-set-3 failed on the 390 × 680 compact viewport. The old max-height used a constant offset despite the extra wrapped row. live-russian-f101d5a at 25f52eb + f101d5a used the measured toolbar, lint, types, 1,760 tests and build exit 0.

- At 7066847 live-geo-4 and live-motion-ui-4 both exited 0. REC 228 draws, p95 interval 16.8 ms. 16 looks, 352 normal draws after warm-up, zero late, billed p95 2.81 ms, max three onsets/s. S6.1 final DOM change 7066847 + d4a86f7 measured the live bar and cleared the camera close target. live-russian-d4a86f7 lint, tsc, 1,760 tests and build exited 0. The guide and final rechecks use this product tree.

- 6d2a264 + 65c404a corrected the misleading “drops” performance badge. live-russian-65c404a lint, tsc, 1,760 tests and Vite build exited 0. live-guide-2 then reached the camera panel and caught a pointer interception by the wrapped bar. Hold final approval until the close action works by click.

- live-editor-ui-2 at 6d2a264 passed E/L/G and World at widths 1024 and 1280 including layer title and visible selectors. Legacy preset and scene text remained literal. Sample MIDI command, clip identifiers and binding values survived round trip. No actual device calls or page errors.

- Additional S6.0 readability changes 307146a integrated against de7113c. live-editor-307146a lint, tsc, 1,760 tests and Vite build exit 0. live-cue-ui-2 at de7113c exit 0, 881 real file draws at p95 16.8 ms, no collisions in 1024/1280 views. Simulated line 117 frames included compilation with p95 49.9 ms. The first guide run stopped at a synchronous DOM assertion after M.

- S6.1 live-ru-partial-13a40c4 passed the 7 targeted bar/source tests and tsc after the obsolete expectation failed. The integrated 434d245 + 6818476 shares the source labels with the binding editor. live-russian-6818476 lint, tsc, all 1,760 tests and Vite build exited 0. The build warns about chunk size and imports which already load statically.

- S6.0 at e7b4125 + c1bfcce. First live-editor-3914fd1 failed ESLint on a non-component refresh export. After acde90a moved labels and c1bfcce adjusted the selector and empty video hints, live-editor-c1bfcce ran lint, tsc and all 1,760 tests, exit 0. The early isolated editor probe on c1bfcce passed E/L/G, World, preset, clips and mock MIDI at two widths. Follow-up for short selector text and labels. In parallel, S6.1 live-russian-271763a found one old English expectation in bar.test.ts.

- At e7b4125 live-return-ui-1 ran all three real Chrome cases with exit 0. Original micron3 prefix, first 78 s. The trial advanced the Set at 70.820862 s, 200 ms after the candidate kick, and started Clean Drop in that frame. Outgoing Gaze did not restart. Native raw was null. Ordinary had zero advances on the same prefix. Billed p95 1.40 ms in both, interval p95 16.8/16.7 ms, 4,561/4,556 measured draws. The two-drop rollback run advanced at 18.333333 s with the trial on and 44.885333 s with it off, zero underruns across all three. The pilot stays optional and resets on reload. No desk or ADC was tested.

- S5.1 product e4fb9bb on 3af53a4. live-return-early ran 14 targeted tests and tsc. live-return-e4fb9bb ran lint, tsc and 1,760 tests, exit 0. Trial selection remains session-only and returns to Ordinary on reload.

- S5.1 core f4faf70 in clean detached live-compare. Run §7 trial with SIDECAR=web/src/audio/liveReturn.ts, folders live-adopted-{60,30,low,hot,clip,60-repeat,30-repeat,archive}. All exits 0. The complete tracks excluding timing match both repeats and the calibrated prototype at both cadences, verified with jq -S and diff. ±350 ms 60 Hz raw 8/20 to 16/20 Set, 30 Hz 5/20 to 16/20, both 3/3 first with 5 unmatched and 0/17 negative. One ambiguous overlap at 60 Hz. Wider native 8/20 to 16/20 both. Hot and clip lose one first return (15/20). Mean detector plus hit lookup 0.070–0.101 µs/frame in Node at 60 Hz. Archives 19 and 5 unchanged counts respectively 32/49+21, 4/9+2. Calibration labels are structural proxies. See audio_mixes_trial.md §§2–3 for offsets and limitations.

- live-geo-3 at 3af53a4 exit 0 after combining CUE and FX motion. REC 230 draws, p95 interval 16.8 ms, 3.81 s audio. live-motion-ui-1 covered 16 looks, then UI-2 caught two late Gaze frames in its first second against LC-T2. The initial compiling flag was null before warm-up. live-motion-ui-3 captured startup separately (262 draws, two late, max gap 166.65 ms). After actual compilation and 120 regular draws, the unchanged zero-late gate passed on 352 normal-rate samples with p95 interval 16.8 ms, billed p95 4.44 ms, maximum three onsets/s. live-pinclip-1 captured 932 REC draws p95 interval 16.7 ms. M latched a chevron at 17.334 s, drop and portrait fired at 18.347 s, look spanned −1 to +1, M released at 22.676 s. H.264 720p60 + AAC, 15.50 s, delivered.

- S4.1 on 36ad04c + be4de74. Initial live-motion-12fb484 lint failed prefer-const. motion-target-12fb484 found the duplicate elapsed in the slit effect. After 60024c0 and be4de74 the same five files passed 36 tests in motion-target-be4de74. live-motion-be4de74 passed lint, tsc and 1,753 tests.

- live-cue-ui-1 at d881fb2 exited 0. A simulated line with a 73 ms offset and a real file covered unknown tempo, 120 BPM, back/forward seeks, a ten-second pause, tap, clear, replacement, end and manual navigation. Zero actual device requests. Billed time p95 1.4/1.1 ms, interval p95 50/16.7 ms respectively. The top controls overlapped in the busy 1280 screenshot. Check again after S6.1.

- S3.1 at 0ecac10 + a1a9f47. Two targeted files passed 108 tests in cue-target-a1a9f47. Full lint, tsc and Vitest 1,746 tests exited 0 in live-cue-a1a9f47.

- Browser rechecks on 0ecac10. live-geo-2 exit 0, REC 226 draws, p95 interval 16.8 ms. live-set-2 exit 0 after the probe woke the auto-hidden toolbar with pointer movement. The copied Set 1 armed at 64 bars. Importing Start-4.json yielded a transition after 5.533 s at fallback 174 BPM. The isolated two-drop fixture advanced rows at 18.352 and 44.885 s. The 186-bar export, narrow screen and paused states are in the same folder. No operator write.

- At e86ac14 live-geo-1 exited 0. The synthetic fade and half-open latch survived a switch to Clean. Native pin left the video overlay pixels unchanged. Stage pin affected REC. 227 recorded draws, interval p95 16.7 ms, 3.76 seconds of audio, 3 maximum shared onsets. A subsequent scene should not replay a long-finished release. Added regression and fix d6300c4, full gates exit 0 in live-mask-d6300c4, 1,739 tests.

- S1.1 at d0c57a4 + 5053b51. Initial 63a23e6 failed LC-T2 at frame eight. The second shape compared its start sample again and restarted the fade. 5053b51 fixed the comparison. The unchanged test passed in mask-target-5053b51 (43 tests), then lint, tsc and 1,738 tests exited 0 in live-mask-5053b51.

- S2.1 integrated first as an independent step. 9ccd53c + 3285a3c lint, tsc and 1,733 tests exited 0 in live-launch-3285a3c. While the coder was editing, live-launch-early caught duplicate drop identifiers. The resulting commit passed the targeted 116 tests in launch-preflight.
Evidence folders are relative to scratchpad/liveframes. Each runner saves its source commit, log and exit code. Integrated runs also store the second parent and tested tree. All web gate runs use §7 with Vitest --maxWorkers=4. The baseline at 5ad87f9 passed lint, typecheck and 1,727 tests (live-controls-baseline). Isolated quiet playback via set-editor/scratchpad/set-show/run.mjs CASE=quiet exited 0 in live-before-quiet with 1,014 draws and a 16.8 ms p95 interval. Two quiet wraps and no fired event. Baseline and prototype comparison methods are in thoughts/spec_live_controls.md §4 and agents/audio-dsp/audio_mixes_trial.md §§1–3. The lead repeated the prototype at both cadences in live-a60 and live-a30.
