## TL;DR
Ship Wildform Director as one additional library scene using the existing Wildform 2.0 generator.
Port the approved classifier and camera first. Wire flight and the preset together second.
Keep the two existing looks, playback clock, global flash gate and normal editor storage intact.
Run the approved proof on the integrated app with instrumentation confined to the ignored harness.

## Freshness
2026-12-18 · feature/world3d da9716d · thoughts/spec_wildform_direction.md §1–2, thoughts/spec_veejay_wizard.md TL;DR and §5–6.
Use agents/research/research_donor_wildform_direction.md §1–3, agents/architecture-skeptic/challenge_wildform_direction.md §1–3, agents/creative-qa/critique_wildform_direction.md §1–3 and agents/test-architect/tests_wildform_direction.md §2 YAML L7–23.

## Chosen variant
Lead pick B on 2026-12-17, user approved the study for integration on 2026-12-18 (agents/STATE.md HEAD). Follow agents/system-designer/design_wildform_direction.md §1–5 with the approved bounded XY aim from wfdir-spike bc0050f. See scratchpad/wfdir/cam/origin.log for the origin-only miss. Read that commit as a reference, never merge it. No donor copy, npm dependency, network inference, new light, detector, global camera, Night Shift, materials or First Light work.

## Checkpoints
CP1 after S1.2 freezes the existing flight clock plus latched and dropFlight, the per-instance pose controller, native/wildform2 inputs and builtin:wildform-director document below. No storage migration.
Demo from web/ with npm run dev and a playing track. Toggle Space to hold, open L → All → Wildform Director. Watch the point animals over water. Switch AI camera off and on during travel. The viewpoint eases across while the track, animal sequence and lock continue. Both earlier Wildforms remain selectable.

## Steps
One fresh worktree and commit per step, in order. Paths below are relative to web/src/scenes/. Lead runs every check from web/ and records SHA, command and exit. Preserve concurrent library entries.

### [x] S1.1 Local choices and pose controller
Invoke the `ponytail` skill (full) before writing code.

Depends on S4 coverage. Create wildformShots.ts, wildformDirection.ts and wildformDirection.test.ts from bc0050f. Use the complete approved shot keys, cast order, score digest and author. Fit B once to the 96 Codex examples. Keep A comparison in tests only. Use integer ten-thousandths, earliest authored tie and winning IDs, margin and reason. Reject malformed rows and invalid energy.

Keep the approved cameraDirector closure and its structural travel input independent of flight(). Preserve the pending scalar cue, outgoing phase before rebase, acceptance energy, relative eight-bar anchor and reset handling. Keep the approved aspect fit, bounded aim, scatter push, opening and interruptible portraits. Preserve 0.45 s handoff from the visible pose, 0.5/0.25 s silence hysteresis, stock on invalid/zero/Off and Mirror on audible weak positive grid. No trace sink.

Vitest T-R2, T-C4, T-F2 (invalid cases), T-C2 (pose). Adapt spike test L1–65 without flight import, engine mock or console dump. Verify digest, 96/96 replay, monotone sweep, ties ±1 tick, invalid data, .60 panther/stag/jellyfish A/P/M and .65 jellyfish B Descent vs reference A Mirror. Preserve blind comparison separately from fitting. Test independent controllers with explicit travel values, finite pose and eye above water. Defer the real flight rig to S1.2 because main lacks both flags.
Done when npm run lint && npm run typecheck && npm test is green and the lead's stock Chrome smoke via node ../scratchpad/wfdir/proof.mjs check still responds to cues.

### [x] S1.2 Flight, generator and library
Invoke the `ponytail` skill (full) before writing code.

Depends on green S1.1. Adapt bc0050f hunks in wildform2.ts, builtin.ts and wildform2.test.ts. Return latched only on the first accepted pending edge and dropFlight for the active transition. Preserve all durations, priority, hold and queue behaviour. Create one controller lazily per native instance including tiles. Feed stock, path, bound cameraEnergy and scatter, continue stepping through Off. Never-enabled stock bypasses the controller. Apply one translated view and corresponding eye to both passes as approved. Omit the entire window trace block and all debug globals.

Append directed (AI camera, bool, false, non-bindable) and cameraEnergy (Camera energy, float 0–1, default 0). Add one starred Wildform Director document with directed true, unchanged wildBind plus cameraEnergy bound to energy at amount 1, attack/release 0 and limits 0–1. Match v2 layer and finish. Use existing Stack and Panel value edits, undo and Save as. Keep both earlier documents unchanged.

Vitest T-F1, T-F2, T-R4-C5, T-C2 and R1 regression. Update the exact flight assertion and move the spike test rig L66–137 into wildform2.test.ts. Cover queued 7.9 wrap and backward correction, early/late wolf at .40, duplicate and held edges, acceptance energy, rebase once, toggles mid-flight, grid loss/recovery and silence. Retain real 174 BPM drop tests. Check native defaults and preset binding against stock.
Done when npm run lint && npm run typecheck && npm test is green and the lead runs CP1 demo and §1 below.

## §1 Lead integration proof and acceptance mapping
S1.2 coder prepares an ignored copy of scratchpad/wfdir/proof.mjs beside the original for lead execution. In its createServer options use a test-only Vite pre-transform restricted to wildform2.ts for sheet, handoff, movie, ui and file. Insert only the bc0050f trace block immediately before the unique main setUniforms call. Fail on anchor mismatch or missing rows. Leave perf and check completely uninstrumented. Keep the same trace fields for proof-frame, proof-file, proof-ui and proof-measure. Save fresh OUT per mode and aspect under scratchpad/wfdir/integrated/<SHA>/, preserve S3 originals. No audio in git.

| Spec / creative | Step and matrix IDs | Lead evidence required |
|---|---|---|
| R1, C1 | S1.2 T-R1-C1, T-F2 | Repeat wildform2/run.mjs sheet against baseline/frames, 24 identical stock PNGs. Confirm all three library entries and six readable animals, water in five poses. |
| R2 | S1.1 T-R2, T-C4 → S1.2 | Verify offline decisions and log cue, acceptance, phase, energy, reason, IDs, shot and transition. Fixture takes A/B both run model B. Change only energy .86 to .14 at 6 s. |
| R3, C1–4 | CP1 T-R3-C2, T-R3-C3, T-R3-C4, T-C2 | Run sheet and proof-measure.mjs on each OUT at 1280×720 and 960×720. Compare approved frames169/frames43 and creative_wildform_direction.md §7–8. Require ≥4% inset, wolf span ≥1.4×, panther shift ≥10% W, parallax, paws apart and ≥20° difference. Inspect push, side clearance, landing and finite projection with eye.y > −.515 throughout including toggles. |
| R4, C5 | S1.2 T-R4-C5, T-F1, T-F2 | Run handoff and ui. Check two toggles within .45 s, one widening, no replay on reset or return. Verify same instance, source and Space lock on toggle. Additionally exercise L and E, undo/redo, Save as with Off, reload copy and enable again. Original stays On, binding survives, independent tiles cannot advance the stage. |
| R5, C5 | CP1 T-R5 | Run movie for the controlled 24 s at 120 BPM through wolf return. Separately run file with dnb174-arr.wav for 44 s locked. Align to detected fire, distinguish scene dt from file time and require one wolf arrival. Review the existing bright global flash separately, no light changes. |
| R5, cadence | CP1 T-C6 | Run perf on M4 Chrome at 1280×720 after warmup, 1440 intervals per preset with no captures. Report p95 and counts >21 ms against stock and 60 fps, flag late frames or sustained increase. |

S6 independent tester reviews runner outputs. S7 send matched downscaled stills across moments for user review. Preserve existing flash comfort watch. No line-in claim from file evidence.

## Gate record
| Stage | Status | Reviewer | Evidence | Waiver |
|---|---|---|---|---|
| S2 skeptic | PASS | architecture-skeptic | agents/architecture-skeptic/challenge_wildform_direction.md §3, no blocker or high finding | — |
| S3 spike + user | PASS | creative-qa, lead, user | bc0050f · scratchpad/wfdir/lead, agents/creative-qa/critique_wildform_direction.md §3 · user explicitly requested integration of item 1 on 2026-12-18 | — |
| S4 coverage | PASS | test-architect | agents/test-architect/tests_wildform_direction.md §3 · all 12 matrix entries mapped | — |
| S6 gates + AV QA | PASS | lead, tester | f3ad1bd · web/ npm run lint && npm run typecheck && npm test exit 0, 1509 tests. 18 focused checks passed. See scratchpad/wfdir/integrated/f3ad1bd/lead and commands.log per mode, scratchpad/wd-live/final/stock/commands.log and agents/tester/test_report_wildform_direction.md §1–4. All 12 IDs passed. | — |
| S7 user | UNKNOWN | user | Sent scratchpad/wfdir/integrated/f3ad1bd/frames169/sheet.jpg via Telegram on 2026-12-18. Awaiting the visual verdict. | — |
