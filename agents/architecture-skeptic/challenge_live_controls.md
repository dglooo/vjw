## TL;DR
Variant A can stay within the current owners. Four HIGH contracts need closure before planning.
Specify who owns a pin through a fade, which clock pays for openings, how CUE rebases playback and how an event survives a scene change.
No additional coordinator, dependency or separate feasibility spike is required.

## Freshness
2026-12-20 · LC-SK · 5ad87f9, web unchanged from af8272a. Static review. Paths below relative to web/src/.
Inputs were thoughts/spec_live_controls.md §§1–4, thoughts/spec_veejay_wizard.md TL;DR, agents/system-designer/design_live_controls.md §§1–8, agents/research/research_live_controls.md §§1–5 and agents/audio-dsp/audio_mixes_native.md §§1–3. Baseline in scratchpad/liveframes/mix-base-compare/scores.json.

## §1 Findings
| ID | Severity | Claim | Evidence | Failure scenario | Falsification | Recommended change |
|---|---|---|---|---|---|---|
| C1 | HIGH | A single last-drawn mask cannot identify the visible native. | Design §§1,3, gl/engine.ts:326–352, scenes/slitGaze.frag:135–144, scenes/slitVision.ts:84–96 | Pin at 1% of Gaze → Acid. The incoming chevron overwrites the visible slits. Original → Clean also bypasses shutters without disposing the native. | Pin half-open fine slits before and during fades, then switch to Clean and a camera overlay. Inspect each branch for missing or doubled slits and verify unchanged camera pixels. | Capture admitted per-shot geometry, exclude skipped draws and name a deterministic visible owner during mixed frames. Carry a native pin once per unmasked branch before mixing and camera, including bypass and fallback. Keep explicit stage pins after post. |
| C2 | HIGH | Shared admission requires an explicit time domain and charge owner. | Design §3, gl/live.ts:750–756,884–886, gl/post.ts:45–65, scenes/stageMask.ts:45–70 | At wall second 10 a fast layer reads 20 and expires three fresh wall credits. Conversely an Acid drop can pay twice, first at its binding and again for the same opening. | Preload 3 onsets at 10.0. Try release at 10.1 and 11.0 on a fast layer. First eligible frame must be after 11.0. With 2 occupied, admit one coincident gated opening. | Use the unscaled application timestamp on every branch. Associate one same-frame credit with its own visible segment only. Hold admitted geometry while denied, including pattern swaps. Retry the latest desired segment only. |
| C3 | HIGH | Rebasing only the cue origin can strand a trusted grid or advance a timer early. | Design §5, director.ts:202–205,228–253,275–302,96 | At 120 BPM and 185.75 of 186 bars, a reset to zero can leave sureSince in the future. Wall fallback at 174 BPM is already past 186. | Set sureSince to bar 100, CUE at 285.75. Expect 185 completed, no entry, then one entry after four new beats. Repeat with pending jump, fade and confidence reacquisition. | Define one atomic rebase of confidence age, previous line, progress in both domains, fade delta and preset cursor. Keep actual seconds timers and file position independent. Preserve elapsed confidence when already trusted. |
| C4 | HIGH | A frame edge and per-instance high latch do not deduplicate the visual tail across replacement. | Design §2, app.ts:739–741,783–789, scenes/slitVision.ts:62,78–81, scenes/slitGazeMotion.ts:61–74, audio/arrange.ts:288–292 | Accept a return, change scene during decay, then get its native fire at +0.7 s. Fresh Phaser sees high raw source even when a bound trigger is inhibited. | Replay that order with a new native, muted drop and a busy scene. Require one eligible Set decision, at most one start, zero deferred starts and unchanged ordinary mode. | Keep consumption history across scene changes within the source generation. Gate both raw and bound start paths, including the original native tail. Keep continuous decay, unrelated consumers and the original visual-only path explicit. |
| C5 | MEDIUM | Pause/resume has no anchor policy. | Design §5, app.ts:250–253,543–552, audio/sync.ts:124–128 | A paused file stays at one position while heard time advances. Resume requests rephase. | Pause for 10 s, try CUE and resume under a manual BPM lock. Inspect displayed point and count. | Define whether pause clears or suspends the point, explain unavailable CUE states and guard resume against stale callbacks. |
| C6 | MEDIUM | An authored drop destination can differ from the playable one. | Design §4, ui/SetList.tsx:22–25,65–78, app.ts:129–137, director.ts:187–200,347–351 | A → missing B → C with next on A. The UI says Next, which means C. Remove C too and Next restarts A with no visual change. | Repeat with an explicit B ID and a timed C. Compare badge, panel and actual advance. | Expose the resolved playable destination and authored row from Director alongside skipped entries. Distinguish an unavailable explicit target from next. |

## §2 Checked and holding
- Fresh arm already disarms first (app.ts:142–146). A same-scene step resets duration without a second draw (director.ts:172–185). Keep both.
- The file cursor runs before Director update (app.ts:709–715). Manual entry already outranks pending jumps and automatic drops (director.ts:244–268).
- Native baseline has 13 fires plus two visual-only accents. No baseline evidence establishes optional event deduplication or physical latency.

## §3 Verdict
BLOCKED pending design responses to C1–C4. Existing shader and transport seams suffice for implementation checks. Require real fade pixels, wall-clock onset logs and deterministic transport/event traces at validation. Keep any inconclusive detector trial disabled.

## §4 Recheck
LC-SK2 · 5ad87f9 · design_live_controls.md rev 2 and Skeptic response. Static contract review against unchanged web sources.
- C1 closed. §3 selects outgoing at 1% and incoming from 50%. Both shot targets exist before camera (gl/engine.ts:326–337), allowing one shutter per branch even on Clean bypass.
- C2 closed. §3 uses wall time and one credit per opening. The strict eviction in gl/post.ts:45–49 keeps the 10.0 onset through 11.0.
- C3 closed. §5 translates sureSince, both progress origins, previous line, fade and preset cursor together (director.ts:228–236,292–302). At 185.75, CUE leaves one full bar.
- C4 closed. §2 consumes a permit per source event in app.ts above both slitVision.ts:62,78–81 paths. A replacement native has no permit at +0.7 s.
- C5 closed. §5 clears on pause and rejects stale callbacks by generation and transport revision, covering the resume regrid in app.ts:547–553.
- C6 closed. §4 distinguishes restart, unavailable target and timecode against the playable row mapping in director.ts:347–351.

PASS at design level. No outstanding technical blocker or required spike. The lead retains variant selection and runtime gate judgment.
