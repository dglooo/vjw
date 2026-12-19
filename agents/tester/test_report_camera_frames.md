## TL;DR

Independent S6 AV QA of camera frames at `9fb806f`. 13/14 rows pass; T13 fails its zero-late-frame requirement. The 1:1 stills are usable and show distinct compositions, with minor residual edge/scene artifacts requiring user judgement.

## Freshness

2026-12-20 · source commit `9fb806f54363b970e6a7998e1c304cbe6f112e16`. Evidence reviewed from `scratchpad/liveframes/final-T1`, `T3`, `T4`, `T6`, `T10`, `T11`, `T12`, `T13`, `final-rec`, `final-rec-off`, and `integration-cadence`; visual references from `scratchpad/camera-frames/camera-review`. Basis: `thoughts/spec_camera_frames.md` §§1–3, `agents/test-architect/tests_camera_frames.md` §§2–4, `agents/planner/plan_camera_frames.md` §5, `agents/creative-director/creative_camera_frames.md` §§7–8.

## §1 Matrix results

| Test | Verdict | Evidence |
|---|---|---|
| T1 | PASS | `final-T1/T1.json`, exit 0; open/close and hidden reset preserve look/visibility without draw |
| T2 | PASS | T14 integrated contract suite; `web/src/camera/frameSettings.test.ts` |
| T3 | PASS | `final-T3/T3.json`, exit 0; A/B/C captures distinct; `final-T3/*.png` |
| T4 | PASS | `final-T4/T4.json`, exit 0; modes and edge/softness probes pass |
| T5 | PASS | T14 integrated contract suite; persistence/legacy cases in `frameSettings.test.ts` |
| T6 | PASS | `final-T6/T6.json`, exit 0; recording decoded with DOM 0; corner errors <0.05 CSS px |
| T7 | PASS | approved S3 evidence `scratchpad/camera-frames/camera-review` and `final-T3` |
| T8 | PASS | T14 integrated `overlay.test.ts` contract cases |
| T9 | PASS | T14 integrated `overlay.test.ts` delayed-pair cases |
| T10 | PASS | `final-T10/T10.json`, exit 0; trim/expand pixels and veto audit present |
| T11 | PASS | `final-T11/T11.json`, exit 0; resize/letterbox geometry recorded |
| T12 | PASS | `final-T12/T12.json`, exit 0; lifecycle, shortcuts and stalled fail-closed path pass |
| T13 | FAIL | `final-T13/T13.json`: 60.064 s, 29.418 published Hz, 0 invalid, billed GPU p95 0.356 ms, but `late: 1` at 36.717 s during cold `milk-royal-mashup-307`; one missing GPU sample |
| T14 | PASS | `integration-cadence/run.exit` 0; lint, typecheck, 1,679 tests and build completed successfully |

## §2 Issues

- T13 · HIGH for gate acceptance · one 33.4 ms interval violates the required zero late frames; timestamp `sinceStartMs=29998.9` / event `t=36717`, cold preset transition `builtin:milk-royal-mashup-307`; evidence `final-T13/T13.json`. One cold-preset late frame remains under investigation.
- Visual review · LOW / user judgement · `ABC-contact.png` and `D-contact.png` retain slight hair/shoulder edge softness and small dark scene fragments in the comparison contact sheet; no bright rim or blank frame observed. Evidence `/tmp/cfqa/ABC-contact.png` and `/tmp/cfqa/D-contact.png` (downscaled copies of camera-review stills).

## §3 Gaps

Physical USB camera cadence, measured rig latency, and 30-minute target-machine soak are not evidenced and remain UNKNOWN per plan §5. Creative acceptance remains subject to the user's S7 review.

## §4 Verdict

FAIL — 13 PASS, 1 FAIL, 0 UNKNOWN matrix rows. T13 must be rerun after the cold-preset late-frame investigation; all other reviewed evidence passed.
