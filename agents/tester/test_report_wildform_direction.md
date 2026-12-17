## TL;DR

Integrated Wildform Director at `f3ad1bd` passes all 12 matrix IDs from the supplied evidence. The six-animal framing, offline choices, handoff controls, real-file drop, regression gates, and both stock/Director cadence runs are evidenced. Overall verdict: PASS, with the existing global-drop flash retained as a comfort watch.

## Freshness

2026-12-18 · tester · commit `f3ad1bdf27a146795d6f46990f41a8894e0db181`. Evidence reviewed offline from `scratchpad/wfdir/integrated/f3ad1bd/` and `scratchpad/wd-live/final/stock/commands.log`. Scope follows `thoughts/spec_wildform_direction.md` §1–2 and the matrix in `agents/test-architect/tests_wildform_direction.md` §2.

## §1 Matrix results

| ID | Result | Evidence and finding |
|---|---|---|
| T-R1-C1 | PASS | `frames169/framing.json`, `frames43/framing.json`, sheets and stock byte-diff: six distinct animals, water/reflection poses, both aspects; stock PNG diff exit 0. |
| T-R2 | PASS | `lead/focused.log`: 96-row replay test passed; `control/*.json` records auditable IDs, energy, phase, reason and shot. |
| T-R3-C2 | PASS | `frames169/measure.log` and `frames43/measure.log`: wolf span 1.748×/2.276×, panther eye shift 15.78%/15.08% W, inset 11.82%/13.71%, eyeYMin −0.415. |
| T-R3-C3 | PASS | Both framing runs report yaw difference 39.84°; motion/sheet evidence shows distinct pursuit framing and separated paws. |
| T-R3-C4 | PASS | `frames169/motion.jpg`, `frames43/motion.jpg`, sheets and `film/timeline.jpg` show approach/burst staging and continuous landing; no blank or NaN frame observed. |
| T-R4-C5 | PASS | `ui/ui.json`, `control/handoff.json`, `queued.json`, `corrected.json`: Off/on toggles retain ID, instance, source and Space lock; Stack/Panel/Undo/Redo states recorded. |
| T-R5 | PASS | `locked/file.json`, `locked/file-trace.json`: 44 s `dnb174-arr.wav`, 2342/2342 active and locked, one wolf arrival at 36.380665 s; `locked/commands.log` exit 0. |
| T-C2 | PASS | `frames169/framing.json`, `frames43/framing.json`, `locked/file-trace.json`: finite projection evidence and eye clearance above the required margin. |
| T-C4 | PASS | `lead/focused.log`: held-out A/B comparison passed; energy sweep and expected panther/stag/jellyfish choices are recorded in the focused test output. |
| T-C6 | PASS | `cadence/perf.json` has both `stock` and `A`, each 1440 intervals, M4 ANGLE Metal, GL error 0, p95 16.7 ms, max 16.8 ms, late 0. `proof-live.mjs` lines 79–84 explicitly runs both kinds; `proof-frame-clean.mjs` `reset()` selects `director` for kind `A`. |
| T-F1 | PASS | `lead/focused.log`: queued late cue, wrap/correction, acceptance-energy and single-rebase test passed. |
| T-F2 | PASS | `lead/focused.log`, `locked/file-trace.json`, stock diff: invalid/disabled and weak-grid fallback tests passed; 24 stock PNGs unchanged. |

## §2 Issues

No reproducible product failure is established by the supplied evidence.

1. Existing bright global flash at the real drop remains a comfort watch, not a new Director light. It is explicitly outside this check; no unsupported severity is assigned. Evidence: `locked/file.json` around `firstDrop: 34.466525`.

## §3 Gaps

- Line-in behavior is not covered by this file-mode evidence, as required by the brief unknowns.
- S7 user visual acceptance remains outside independent AV QA.

## §4 Verdict

**PASS** — 12 PASS, 0 FAIL, 0 UNKNOWN. The directed cadence is the `A` key: `reset('A')` selects the Director preset, and the harness runs both `stock` and `A` for 1440 intervals. No product code, tests, or scripts were changed.
