## TL;DR

Independent review of supplied S6 evidence at `a7d8cf4`: 11 PASS, 1 FAIL. AP-T10 fails the strict timing gate because both 30 Hz runs contain late frames. AP-T11 is technically supported by capture evidence, but human/physical review remains outside this verdict.

## Freshness

2026-12-21 · reviewed commit `a7d8cf48334d27f1bc235e69d75f49d201b61ea5`. Inputs: `thoughts/spec_scene_automation.md` §§1–2, `agents/planner/plan_scene_automation.md` §§1–6, `agents/test-architect/tests_scene_automation.md` §§2,4. No tests or external services were run.

## §1 Matrix results

| ID | Verdict | Evidence |
|---|---|---|
| AP-T1 | PASS | `scratchpad/studio/ap-data-final/ap-data.json` (exit 0; bounds/atomic rejection cases) |
| AP-T2 | PASS | `scratchpad/studio/ap-ui-3bea3f2/run.log`, named `programFrame.test.ts` AP-T2 tests at lines 1795–1796; both passed. |
| AP-T3 | PASS | `scratchpad/studio/ap-ui-3bea3f2/run.log`, named AP-T3 tests at lines 722 and 1797–1798; all passed. |
| AP-T4 | PASS | `scratchpad/studio/ap-ui-3bea3f2/run.log`, named `programFrame.test.ts` AP-T4 test at line 1799; passed. |
| AP-T5 | PASS | `scratchpad/studio/ap-data-final/ap-data.json` (exit 0; compatible and rejected target cases) |
| AP-T6 | PASS | `scratchpad/studio/ap-runtime-final/{ap-runtime,copy,Studio-AP}.json` (exit 0; import/copy/reopen evidence) |
| AP-T7 | PASS | `scratchpad/studio/ap-ui-final/ap-ui.json` (exit 0; 1280×720 and 390×680, starter/hold/switch states) |
| AP-T8 | PASS | `scratchpad/studio/ap-edit-final/ap-edit.json` (exit 0; 1280×720 and 390×680 edit runs) |
| AP-T9 | PASS | `scratchpad/studio/ap-render-final/report.json` (exit 0; 30/60 Hz, ≤3 admissions, bounded axis/release) |
| AP-T10 | FAIL | `scratchpad/studio/ap-perf-final/ap-perf.json` (exit 1; 60 Hz 0 late, but 30 Hz has late frames in both plain and mapped runs) |
| AP-T11 | PASS* | `scratchpad/studio/ap-capture-3/run.log` and capture summary: 3493 live draws, 3472 decoded color frames, 6 transitions, flash max 3, audio present; delivered CFR clip decoded cleanly. |
| AP-T12 | PASS | `scratchpad/studio/ap-sb-render-1/sb-render.json` exit 0 and `scratchpad/studio/ap-sb-ui-2/sb-builder.json` exit 0; SHA a7d8cf4, baseline `sb-builder-full3`, completed true, 9 baseline runs, 390/1024/1280/1440/photo runs with `bad: []`. |

`*` Technical evidence only. Physical devices and human creative approval are unknown, as required by the brief.

## §2 Issues

- AP-T10 · HIGH · strict threshold is not met: 30 Hz late-frame counts are nonzero in both mapped and unmapped perf evidence. Preserve FAIL even though 60 Hz passes.
- AP-T11 · MEDIUM · raw extraction in `ap-capture-3/run.log` contains duplicate/non-monotonic DTS warnings. The delivered CFR clip is independently clean, so this does not overturn the technical verdict but limits raw-VFR evidence.

## §3 Gaps

Physical audio devices, subjective visual review, and user acceptance were not evidenced. No evidence establishes behavior beyond the supplied Chrome/probe environment.

## §4 Verdict

**FAIL** for the supplied S6 evidence set: 11 PASS, 1 FAIL. AP-T10 timing must be re-run/fixed before an overall PASS.

STATE entry: Independent AP-T review at a7d8cf4: 11 PASS, 1 FAIL. AP-T10 fails strict 30 Hz late-frame gate (13 plain, 7 mapped); AP-T12 passes on final ap-sb-ui-2 (exit 0, completed, 9 baseline runs). AP-T11 technical capture passes; raw-VFR DTS warnings and human/device review remain unknown.
