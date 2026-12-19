## TL;DR

S6 verdict: PASS for the automated additive local-file ADTOF V1 evidence. C1–C4 are supported, including synthetic device-switch coverage; physical line-in QA remains unmeasured. T-R5-REPLAY is PASS for its frozen labelled replay scope, with no DnB accuracy claim.

## Freshness

2026-12-19; reviewed commit `1cb4109` and evidence under `scratchpad/av-v1/`.

## Acceptance review

- **C1 — PASS.** Native mode is explicit and remains the default control. `native-8c8cc19/run.json` reports no preparation/model activity. Enabled mode reports `ADTOF V1` preparation (5695.9 ms) and ready at 5.669 s; failed mode reports zero model events and native playback. Settings/status/provenance are covered by the unit gate.
- **C2 — PASS with measured limits.** The gate command (`lint`, `typecheck`, 1666 tests, build) exited 0 at `1cb4109`; enabled Chrome run exited 0, 1265 draw frames, frame p95 16.8 ms, frame CPU p95 1.3 ms, no late frames/errors. Failure fallback exited 0. Preparation and transfer were exercised by the prior replay/browser evidence. Worker CPU, peak RSS, and physical output continuity remain unmeasured.
- **C3 — PASS for the implemented contract.** `amb-a69b65c/summary.json` records 4,179 suppressions, zero collisions, 78,536 replay frames matching accepted-hit envelopes, and native/model/bindings replay results. Enabled browser evidence reports accepted model hits (kick 10, snare 25, hats 24) and suppressions (0/13/14). This demonstrates additive fusion; it does not establish labelled DnB accuracy.
- **C4 — PASS for automated synthetic coverage; physical QA remains limited.** The earlier summary schema omitted `deviceSwitch`, but `enabled-1cb4109/{run.json,trace.json}` and `bunker-1cb4109/{run.json,trace.json}` contain jobs 8→9 with phase `switching`→`device`, device source frames, and the runner assertion that the ADTOF table is cleared and no obsolete ready job publishes after the switch. This is fake-device Chrome coverage, not a physical line-in run. Pause, seek, replay/replacement, disable, fallback, and native-only paths are also exercised. Native preservation is directly shown by `native-1cb4109/run.json` (17/37/37 native events, zero model events) and the enabled run's native timeline (18/39/36).

## T-R5-REPLAY

**PASS for frozen labelled scope.** `amb-a69b65c/summary.json` is AMB mode, 23 frozen MDB mixes plus the 11-rock subset, exit 0, with SHA/runner hashes and pooled/per-class TP/FP/FN, precision/recall/F1, signed median and absolute p95 timing. All-mix pooled values are A `.507/.608/.553`, M `.842/.760/.799`, B `.555/.828/.664` (precision/recall/F1); B has 5654 matches, 1178 misses and 4540 extras. The replay reports 4,179 duplicate suppressions and zero collisions. These results support opt-in use only; the model's false detections remain material and there is no labelled DnB dataset, hence no DnB accuracy claim.

## Outstanding limits

Worker peak RSS, worklet CPU, physical line-in/audio continuity, and photometric flash measurements remain unknown. The new CPU observer measures browser/renderer/GPU process CPU (including 117.7% renderer during file preparation) but explicitly does not isolate worklet CPU. Synthetic/local browser stats show zero reported underruns, but do not prove physical line-in continuity.

STATE entry: S6 recheck completed; C1–C4 pass for automated scope, with synthetic device-switch coverage confirmed. Physical line-in, worklet CPU and RSS remain unknown. T-R5-REPLAY passes frozen labelled scope; no DnB accuracy claim.
