## TL;DR
One checkpoint delivers an editable, opt-in 64-bar Set using the existing Director and SLIT VISION II.
Build linked rows and arbitration, connect the live stage, then expose the editor and verify a recorded loop.
The lead runs all checks. The only media inputs are local files.

## Freshness
SET-P · 2026-12-20 · source_commit `0a24bb2f4116fbf574465fd4fa23ba569efaded0` · planner → frontend-coder, test-architect and lead.
Basis in `thoughts/spec_set_automation.md` §§1–3, `thoughts/spec_veejay_wizard.md` §§2,5–7, `agents/research/research_set_automation.md` §§1–5, `agents/architecture-skeptic/challenge_set_automation.md` §4 and `agents/test-architect/tests_set_automation.md` §§1–3. Recheck on Director, Set parser, detector edge, stage or preset contract changes.

## Chosen variant
§1. Lead pick recorded 2026-12-20 in STATE. Implement A rev 2 from `agents/system-designer/design_set_automation.md` §§2,4–8. Keep one cue clock. No scene, detector, audio graph, camera, dependency or donor changes in any step.

## Checkpoints
§2. **CP1** after S1.3. Freeze the optional Cue fields and single-entry arbitration from S1.1, admitted stage mode and attenuation from S1.2, and editor/recipe behavior from S1.3. Demo from web/ with `npm run dev`. Open Set, add the II loop, arm explicitly, close the panel and play Voltage. Watch the active number, next condition and entry reason. A detected return can jump to Phaser. Timers continue in a quiet passage. Use Next, then disarm to recover live controls.

## Steps
§3. One fresh frontend-coder worktree per step, serial integration after green gates. Paths below relative to web/src. Each step includes its colocated tests and necessary wiring. Ask graphify before code reads. For every step the lead runs `npm run lint && npm run typecheck && npm test -- --maxWorkers=4` from web/ and the listed Chrome check. Record SHA, command, exit, counts and evidence. No new packages or donor copies.

### §3.1 [x] S1.1 · Set model and Director · no dependency
Invoke the `ponytail` skill (full) before writing code.

- Modify setlist.ts, library.ts and director.ts. Preserve legacy parsing and store optional id, onDrop, mask and stageFx through copies. Omission means no link, session mask and untreated output. Validate existing concrete modes, scanlines/vignette, next or a single cueId reference. Reject present nulls. Check authored links before availability. Reject a malformed linked Set as a unit with Set, row and field. Preserve other Sets and legacy dropped-row diagnostics.
- Assign set-local unique nonempty IDs on targeting. Preserve identity on reorder. Duplicate with fresh identity and retained outgoing action. Clear and count affected links on deletion. Reject duplicates of IDs, dangling references and explicit self-targets. Keep missing-scene rows and links in linked documents. Resolve in playable order with authored numbers. An unavailable destination drops only the action, leaving same-frame timer and manual Next valid. Preserve the empty recipe for explicit rearm.
- Freeze Director input as an optional frame-local eligible fire. Expose actual entry reason alongside switch count and index. Preserve arm/manual, reserved jump and file crossing precedence. A following timecode suppresses automatic progress. When settled, armed and unlocked, fire beats a tied timer. Hold has no timer. Ignore stale events. Begin at most once and reset both clocks even on repeated scenes or one-row Next. Keep grid and 240/174 fallback. Veto one frame on cut or changed active values/playable membership, never on unrelated notifications. Preserve clocks and index fallback through edits. Suspend cue visuals separately on every hand cut until true entry or disarm, preserving stand/away navigation.
- Vitest **T1–T5**. Round-trip legacy and linked fixtures through reload and two renamed imports. Exercise every edit and failure above, missing preset, quarantined #3 in a mixed list, and all II rows absent. Table-drive two fires, decay/confirmed/mixed-only, muted source, analysis off, pending jumps/seek, ties, lock, transition, cuts of both identities through replacement/deletion, rearm, replay, wrap and escape. Assert reason, clocks, destination, count and visual suspension. Specify F outgoing eligibility and F+1 incoming analysis in the frame table. Verify actual app sampling in S1.2. Chrome smoke with a legacy Set, reload and Next.

### §3.2 [x] S1.2 · Playback and stage · requires S1.1
Invoke the `ponytail` skill (full) before writing code.

- Modify app.ts, gl/post.ts and gl/engine.ts, with scenes/stageMask.ts wiring for Auto credit. After arrangement update snapshot only fired with outgoing analysis enabled. Keep its outgoing visual sources through frame F. Apply incoming analysis on F+1. Preserve mute/gain, detector and playlist logic. Refresh playable membership, release empty automation with a reason, and update targets without replaying entries on edits. Apply the entry preset once before drawing via existing undo/glide behavior. Warn on missing presets. No save or rollback. In Sets using new fields suspend preset cycling while armed and honor manual changes. Restore the existing preference on disarm.
- Resolve one admitted mode before native checks and final draw. Respect Scene, explicit Off, override across blends and latest independent menu default. Lock keeps the look. Stand-in, release, deletion and disarm target live. Debit each automated geometry change including release once against shared flashOnsets. Expire strictly older than t−1 s. Retry latest only once per frame while blocked, including after disarm. Cancel on equality. Only simultaneous Chevron Auto may spend one same-frame credit. Preserve ordinary manual behavior thereafter.
- Freeze two weights starting at zero. Target Live (0,0), Scanlines (1,0), Vignette (0,1). Move by a common fraction limiting either delta to elapsed seconds capped at .05, including interrupted release. In the final black mask draw combine alpha as 1−(1−m)(1−s). Weight .42 on two of four integer framebuffer rows and .60 × smoothstep(.45,1.20,r) for radius in independently centered ±1 axes. Keep idle skip and full black gaps. FX alone needs one draw. Keep tint unchanged.
- Vitest **T5–T8**. Verify outgoing source boundary, shared debit at oldest+1 and just after, Auto competition, rapid retarget, disarm while pending, menu/row edits, stand-in, native suppression, interrupted fades, idle and FX-only draws. Assert ≤3 admitted onsets per rolling second. Chrome check using an imported same-scene fixture. Verify mask release and first-draw mode. Finish T7 real pixels with T12.

### §3.3 [x] S1.3 · Editor, starter and evidence · requires S1.2
Invoke the `ponytail` skill (full) before writing code.

- Modify ui/SetList.tsx, ui/Overlay.tsx and setlist.ts with minimal app badge wiring. Preserve quick Add and existing controls. Expand one numbered row at a time with preset including Keep current, duration, On drop Off/Next/numbered destination, Mask and Stage FX. Retain unavailable values. Explain skipped preset/target, cleared actions, cross-scene transitions, panel lock, waiting timecode, muted source and disabled analysis as applicable. Show active authored row, actual reason, next condition including Hold/Manual, effective mask versus live default and accessible Next.
- Enable “Add SLIT VISION II loop” only with builtin:slit-vision-ii and all three exact presets. Create a uniquely named editable copy of design §7, no auto-arm or replacement. Vitest the five-row table, identities, name collision, unavailable guard, links #3/#3/#4/#3/#3, 64 bars and persistence. **T9–T12** in isolated Chrome per §4. Check fit with panel open and badge after closing. Verify original Journey/Eyes/Gaze, V controls, legacy playlist and shortcuts.

### §4 Runner evidence for CP1
The UI coder supplied the ignored `scratchpad/set-show/run.mjs` in the set-editor worktree. The lead runs it from web/ with ROOT pointing to the main checkout, WT to the absolute UI worktree and PORT to a free local port. The script starts an isolated Vite server. Keep music and captures ignored. No devices or Bunker.

```sh
npm run build
OUT="$ROOT/scratchpad/set-show/pair" WAV="$ROOT/scratchpad/liveframes/slit-dual-drop-check/two.wav" PORT="$PORT" FROM=0 DURATION=53.8 CASE=pair node "$WT/scratchpad/set-show/run.mjs"
OUT="$ROOT/scratchpad/set-show/replay" WAV="$ROOT/scratchpad/liveframes/slit-dual-drop-check/two.wav" PORT="$PORT" FROM=25.9 DURATION=27.9 CASE=replay node "$WT/scratchpad/set-show/run.mjs"
OUT="$ROOT/scratchpad/set-show/voltage" WAV="$ROOT/scratchpad/liveframes/drops/voltage.wav" PORT="$PORT" FROM=0 DURATION=27.5 CASE=voltage node "$WT/scratchpad/set-show/run.mjs"
```

- **T9–T10 pair**. Verify creation, arm, reload, duplicate import and explicit restart. Warm the plate. Trace actual fires around 18.34/44.90 s in the 54.55 s mix. Log frame and source time, switches, row, reason, preset, mode, source rise above .25, beat zero and displacement after half a beat. Judge each destination from its outgoing row including intervening timers. Separate missed detections from missed actions.
- **T11 replay**. Re-arm on seek. Separately exercise cold plate, held source, busy 16-beat score, Hold, Next, Lock, cuts and disarm. Run quiet playback independently from the clip until two timer wraps. Verify badge reasons and no synthesized Phaser rise. **Voltage** supplies the short musical example. Save trace JSON, screenshots and playable recording with sound.
- **T7/T12**. Include matched Live and FX samples in the harness at two adaptive scales on identical gray and green frames. Check paired rows near 58/100%, clear center, corners near 40%, zero RGB in gaps, unchanged saved scene and camera settings. Verify REC with local video under slits and no UI. Record draws, GL errors, device requests, late frames, rAF p50/p95/p99, whole-frame p95 and quality selection. No real hardware or 30-minute claim.

## Acceptance mapping
§5. All rows converge at CP1.

| Requirement | Step | Evidence |
|---|---|---|
| R1 | S1.1, S1.3 | T1–2, T9 |
| R2 | S1.1–2 | T3–5, T10–11 |
| R3 | S1.2–3 | T6–8, T12 |
| R4 | S1.3 | T9–11 |
| R5 | S1.1–3 | T1–12 |
| R6 | S1.2–3 | T11–12, research §4 and lead report |
| Pilot §7.1–2 | S1.2–3 | T5, T10 file and analysis only |
| Pilot §7.3–5 | S1.3 | T9–12 short-run regression |
| Pilot §7.6 | All | §3 gates |

For R6 show a local Video file with overlay, custom centered full rectangle, softness 0, reset crop and Camera background. The stage mask covers the combined scene, transition and camera before REC. Camera-only masking would require separate coverage before mixing in camera/overlay.ts plus coordinate, edge and popout rules.

## Gate record
§6. Lead records applicability for skipped nonvisual gates and attaches runner evidence before acceptance.

| Stage | Status | Reviewer | Evidence | Waiver |
|---|---|---|---|---|
| S2 skeptic | PASS | architecture-skeptic | agents/architecture-skeptic/challenge_set_automation.md §4 closed C1–C7 for rev 2 | — |
| S3 spike + user | N/A | lead | Playback extension. No technical spike indicated in §4. The separate Tier S looks are in 0a24bb2 | — |
| S4 coverage | PASS | test-architect | agents/test-architect/tests_set_automation.md §5 covered T1–T12 | — |
| S5 per-step gates | PASS | lead | Runner evidence for all three worktrees below | — |
| S1.3 | PASS | lead | 0a12a23 + 6b34ab5, integrated tree 57d2193. Lint, types, 1,727 tests and build exited 0. See §7. | — |
| S1.2 | PASS | lead | 92ba761 + a97a047. See scratchpad/liveframes/integration-set-stage, set-stage-measured, camera-mask-stage. Lint, types, 1,726 tests, real drop, pixel and REC probes exited 0. | — |
| S1.1 | PASS | lead | 1c7aa87 + db8be03. See scratchpad/liveframes/integration-set-playback and set-s11-legacy. Lint, types, 1,721 tests and legacy reload, arm, Next exited 0. | — |
| S6 gates | PASS | lead | integration-set-editor-r3 exit 0 at 0a12a23 + 6b34ab5. Lint, typecheck, 1,727 tests and build. The web tree matches 462d494. | — |
| S6 AV QA | CONDITIONAL PASS | tester | agents/tester/test_report_set_automation.md §§3–4. All tested automation cases passed. One missed detector event after seek and short capture duration limit the evidence. | — |
| S7 user | N/A | lead | Playback controls in the existing Set UI. See thoughts/spec_set_automation.md §3 | — |

## §7 CP1 runner record
All paths below are relative to scratchpad/liveframes. Each run has sha, run.exit and run.log. Integration runs also pin merge_head, tree and integration. Lead ran the commands from §3 and npm run build in web for the final integrated tree. See integration-set-editor-r3. The first draft failed lint on an extra brace. Commit 9af73ca corrected it. Final changes 6b34ab5 are confined to Set labels and layout.

The ignored scripts run from web, start an isolated Vite server on PORT, and write to absolute OUT. No user devices or persisted user preferences. Use the respective worktree's scratchpad/ directory for each script. Use the environment in §4 with DURATION=27.5 for the 28 s Voltage fixture. All logs below represent actual runs.

- T1–8. set-cp1-units records 192 focused tests at 9af73ca. set-editor-legacy and set-editor-stage at the same SHA exercised legacy reload, arrows, the analysis boundary, release and 24 GL pixel combinations at scales 1 and .65. See set-playback/check.mjs and set-stage/check.mjs.
- T9–11. set-editor/scratchpad/set-show/run.mjs at 6b34ab5. set-pair-ui2 passed creation, 1280 and 390 px views, rename, export, reload, two imports and two real drops. set-quiet-ui2 exercised two timed wraps with shortened rows, Hold, lock, manual Next, switching, edits and disarm. set-voltage-ui2 recorded the 64-bar preset on Voltage with audio.
- Replay. set-replay-ui2 observed a delayed mask and failed an immediate-visibility assertion. The updated probe checks the actual shared safety window on all frames up to admission. set-replay-guard observed no source event after a seek and reported a miss. set-replay-solo passed the same seek. It logged a fire at 44.909 s and mask release 699.9 ms later at the first permitted frame. This measures the existing detector and does not guarantee detection.
- Additional authoring. CASE=custom, FROM=0, DURATION=53.8. set-custom edited the loop through real controls, changed #3 to 32 bars and #4 to Vertical, exported Double-Drop.json and captured REC. The two real fires at 18.332 and 44.875 s reached #3 and #4. The first mask change was immediate. The second waited 716.7 ms while the flash budget was full. Both gaze reactions started at beat zero.
- T12 and R6. camera-mask-r2, camera-mask-stage and camera-mask-editor compare FILE/REC on the same performer clip and Voltage WAV before and after stage integration. See slit-camera-check/scratchpad/cam-mask/run.mjs. No sensor calls. Median and p95 intervals are short-run browser observations. A few intervals exceeded 21 ms during capture. No live hardware or 30-minute performance certification.
- T11 replay at 462d494. set-replay-master used the §4 replay command. The detector fired at 44.881333 s. Cue #3 and the eye trigger started at beat zero on that frame. The mask changed on the first eligible frame after 716.7 ms of wall time. The probe checked prior onsets for all 43 delayed frames. Exit 0. Separately, set-miss-inspection checked 1,673 frames in set-replay-guard. There were no fires, the peak source was zero and the timer advanced at 36.972 s. Detector behavior is unchanged.
- T11 cold start at 462d494. The lead ran `OUT="$ROOT/scratchpad/liveframes/set-cold-master" PORT=5543 node "$WT/scratchpad/set-show/cold.mjs"` from web/. Exit 0, 552 draws. A synthetic edge triggered once on a black frame while the portrait loaded. The score continued after decode. A held signal, a preset switch, a new rise during the score and its expiry at beat 16 caused no duplicate trigger. Disarm restored Fine slits and cleared the effects.
