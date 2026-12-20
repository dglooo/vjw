## TL;DR

This matrix validates picked Set automation A rev 2 across persistence, playback, stage FX, and the II starter.
It has 12 tests: 8 grouped unit cases and 4 measured browser cases.
The browser run uses `two.wav` and `Voltage — Godzilla`; it does not claim device or 30-minute performance coverage.

## Freshness

SET-TA1 · 2026-12-20 · source commit `0a24bb2f4116fbf574465fd4fa23ba569efaded0`.
Inputs: `thoughts/spec_set_automation.md` §§1–3; `thoughts/spec_veejay_wizard.md` TLDR §§2,7; `agents/system-designer/design_set_automation.md` §§2,4–8 rev 2; `agents/architecture-skeptic/challenge_set_automation.md` §4; SDLC §§3,9,11.

## §1 Test matrix

| ID | Kind | Coverage and pass condition | Evidence |
|---|---|---|---|
| T1 | Unit | Round-trip a valid Set through edit, local reload, export/import twice, duplicate rows, reorder and delete. Authored links, row order, timers, masks and FX remain equivalent. | Vitest output + fixture JSON |
| T2 | Unit | Import malformed types, unknown enums, duplicate/dangling/self links, and present-null linked fields: reject that malformed linked Set as one unit while preserving other Sets. Separately import a valid Set whose scene or II target is unavailable: preserve its authored row/link and empty recipe, quarantine only the unavailable action at playback, and retain timer/manual progress. | Vitest output + rejected Set IDs and quarantined action IDs |
| T3 | Unit | With two fires, test held decay, confirmed, mixed-only, Analysis Off, muted visual source, ties, queued jumps, file-seek crossing, Hold, Lock, arm/disarm, one-row wrap, fallback clock, replay from row 1 and manual escape. Assert switch count, reason, destination and clocks. | Vitest output with frame table |
| T4 | Unit | Edit/rearm cases: unrelated notification permits a fire; active reorder vetoes one frame; same- and different-scene hand cuts suppress visuals through row replacement/deletion until real entry or disarm, while Next/away navigation remains unchanged. | Vitest output + state transitions |
| T5 | Unit | On entry to Analysis Off compare outgoing source on frame F with F+1; assert the documented outgoing snapshot boundary and no partial audio-graph resample. | Vitest output |
| T6 | Unit | Seed three shared onsets, request a geometry change, disarm into another mode, and check both consumers at exactly oldest+1 s and just after. With one free slot and simultaneous Chevron Auto, admit once, debit once, and consume only frame-local credit. | Vitest output + onset timestamps |
| T7 | Unit/GL | Compare identical grayscale and green frames for Live, Scanlines and Vignette at two adaptive scales. Scanlines attenuate 2/4 rows by about 42%; vignette center stays clear and corners approach 40%; black gaps remain black. Zero FX skips idle work; FX-only draws once. | Vitest output + pixel samples |
| T8 | Unit/GL | Interrupt a mask ramp, retarget, release, edit menu/row, use a stand-in and disarm. Assert common 1 s rate cap, latest-only retry, native suppression, manual-default preservation, and no more than 3 admitted onsets in any 1 s window. | Vitest output + timing samples |
| T9 | Chrome | With local II library, verify exactly `Clean Drop`, `Original`, `Phaser`; create “Add SLIT VISION II loop”, confirm unique editable Set, arm explicitly, close panel, and verify five rows, bars/masks/FX/actions from design §7. Existing SLIT VISION choices remain unchanged. | `scratchpad/set-show/run.mjs` JSON + screenshot |
| T10 | Chrome | Run `two.wav` from 0 s with the Set armed. Warm the plate, log actual detector fires and row indices, and at each accepted frame inspect incoming mode, eligible source rise, beat zero, and displacement after half a beat. Capture both measured source events near 18.34 s and 44.90 s when present; distinguish detector misses from UI failures. | trace JSON + MP4/stills |
| T11 | Chrome | Repeat T10 from +25.9 s, then test cold plate, held source, already-active 16-beat score, two quiet wraps, manual Next, Hold, Lock, disarm and REC playback with local video beneath slits. Assert no synthesized timed Phaser drop and correct badge/reason. | trace JSON + MP4/stills |
| T12 | Chrome | At adaptive scales, compare Live/Scanlines/Vignette and mask changes over the same II run. Record valid draws, GL/device errors, late frames, rAF p50/p95/p99 and whole-frame p95; verify REC output and no camera requests/settings changes. | trace JSON + captured file + command log |

## §2 Browser harness and evidence

The UI coder must write the ignored harness `scratchpad/set-show/run.mjs`, based on `.claude/worktrees/slit-phase/scratchpad/slit-phase/clean.mjs`. It must expose controls for Set creation/arm, preset/mask/FX selection, Next, Hold, Lock, disarm, seek, REC and evidence capture. It must use local files only, emit structured JSON with source time, frame time, row, preset, mode, reason, switch count, draw count, errors and frame timings, and save raw captures under `scratchpad/set-show/`. No device permission is requested.

Run commands from the repository root. Start the integrated localhost dev server first and pass its port. The harness controls are environment variables:

```sh
cd web && npm run lint && npm run typecheck && npm test -- --maxWorkers=4 && npm run build
ROOT="$PWD/.." OUT="$ROOT/scratchpad/set-show/pair" WAV="$ROOT/scratchpad/liveframes/slit-dual-drop-check/two.wav" PORT="$PORT" FROM=0 DURATION=53.8 CASE=pair node "$WT/scratchpad/set-show/run.mjs"
ROOT="$PWD/.." OUT="$ROOT/scratchpad/set-show/replay" WAV="$ROOT/scratchpad/liveframes/slit-dual-drop-check/two.wav" PORT="$PORT" FROM=25.9 DURATION=27.9 CASE=replay node "$WT/scratchpad/set-show/run.mjs"
ROOT="$PWD/.." OUT="$ROOT/scratchpad/set-show/voltage" WAV="$ROOT/scratchpad/liveframes/drops/voltage.wav" PORT="$PORT" FROM=0 DURATION=28 CASE=voltage node "$WT/scratchpad/set-show/run.mjs"
```

The lead records SHA, command, exit code, test count, browser duration, actual fire times, and evidence paths. A short file run cannot certify the pilot's 30-minute target or hardware input. `two.wav` is the lead-owned Voltage + Andy C mix; do not substitute Bunker. The pair window covers the measured 18.34 s and 44.90 s events; replay starts at +25.9 s; Voltage is the short R5 example. The separate ignored camera-only script `.claude/worktrees/slit-camera-check/scratchpad/cam-mask/run.mjs` covers file-REC and R6, and is not a substitute for T12. Resolve all three II presets before T10.

## §3 Acceptance mapping

R1: T1–T2. R2: T3–T5. R3: T6–T8 and T12. R4: T9. R5: T10–T11. R6: T9–T12. C1: T2; C2: T6; C3: T4; C4: T4; C5: T5; C6: T10–T11; C7: T9–T10.

## §5 Coverage and verdict

T1–T2 cover persistence, rejection, unavailable targets and preservation (R1). T3–T5 cover deterministic arbitration, clocks, cuts, seek and the F/F+1 analysis boundary (R2). T6–T8 cover shared admission, Auto credit, attenuation, ramps and flash safety (R3). T9 covers the exact II starter and unchanged legacy scene (R4). T10–T11 cover real file playback, measured fires, timing guards and recording (R5). T12 plus the camera-only harness covers stage-before-REC behavior, matched pixels and runtime evidence (R6).

**Verdict: PASS for S4 coverage, execution pending.** The 12 tests match planner steps S1.1–S1.3 and CP1 commands. No measured result is claimed. A missing detector event is reported as a source/detector observation, not converted into an automation pass.

## §4 Gate record

| Stage | Status | Reviewer | Evidence |
|---|---|---|---|
| S2 test matrix | PENDING | test-architect | this artifact |
| S4 coverage review | PENDING | planner/test-architect | planner artifact |
| S6 execution | PENDING | lead | command log and scratchpad evidence |

STATE entry: SET-TA2 aligned 12 tests with the plan, clarified malformed linked-Set rejection versus missing-scene preservation, and matched CP1 timing/env commands. No tests or code were run or changed.
