## TL;DR

Independent S6 recheck of camera frames at fresh evidence from `893ead1`. 14/14 rows pass on the new run; the prior T13 failure is retained below as history. The 1:1 stills show distinct compositions, with minor residual edge/scene artifacts requiring user judgement.

## Freshness

The 2026-12-20 recheck used `893ead1`. The `integration-cf-warm` record identifies the first parent `sha=9fb806f`, second parent `merge_head=e32eca6`, tested tree `tree=101f9bcf4` and merge commit `integration=893ead1`. The lead ran `git diff --exit-code 101f9bcf4 893ead1 -- web` and confirmed exit 0. Only four Markdown files under `agents/` differed. The evidence is in `scratchpad/liveframes/warm-T{1,3,4,6,10,11,12,13}` and `scratchpad/liveframes/integration-cf-warm`. The reviewer used the warm T3 stills and checked `thoughts/spec_camera_frames.md` §§1–3, `agents/test-architect/tests_camera_frames.md` §§2–4, `agents/planner/plan_camera_frames.md` §5 and `agents/creative-director/creative_camera_frames.md` §§7–8.

## §1 Matrix results

| Test | Verdict | Evidence |
|---|---|---|
| T1 | PASS | `warm-T1/T1.json`, exit 0; open/close and hidden reset preserve look/visibility without draw |
| T2 | PASS | T14 integrated contract suite; `web/src/camera/frameSettings.test.ts` |
| T3 | PASS | `warm-T3/T3.json`, exit 0; A/B/C captures distinct; warm T3 stills |
| T4 | PASS | `warm-T4/T4.json`, exit 0; modes and edge/softness probes pass |
| T5 | PASS | T14 integrated contract suite; persistence/legacy cases in `frameSettings.test.ts` |
| T6 | PASS | `warm-T6/T6.json`, exit 0; recording decoded with DOM 0; corner errors <0.05 CSS px |
| T7 | PASS | approved S3 evidence plus warm T3 creative captures |
| T8 | PASS | T14 integrated `overlay.test.ts` contract cases |
| T9 | PASS | T14 integrated `overlay.test.ts` delayed-pair cases |
| T10 | PASS | `warm-T10/T10.json`, exit 0; trim/expand pixels and veto audit present |
| T11 | PASS | `warm-T11/T11.json`, exit 0; resize/letterbox geometry recorded |
| T12 | PASS | `warm-T12/T12.json`, exit 0; lifecycle, shortcuts and stalled fail-closed path pass |
| T13 | PASS | `warm-T13/T13.json`: 60.098 s, 29.003 published Hz, 0 late, 0 unresolved, 1 raw GPU sample missing, billed GPU p95 0.319 ms, 0 invalid lit; `profileSwitch={profile:"full",profilePicked:true}` |
| T14 | PASS | `integration-cf-warm/run.exit` 0; lint, typecheck, 1,680 tests and build completed successfully |

## §2 Issues

- Historical T13 failure (superseded) · the prior `final-T13` run had one 33.4 ms late interval during the cold preset transition. The warm rerun has zero late and zero unresolved queries. It still reports `missingGpu: 1`; this is a raw sample absence, not an unresolved query, and does not by itself fail the current row.
- Visual review · LOW / user judgement · warm T3 contact stills retain slight hair/shoulder edge softness and small dark scene fragments in the comparison contact sheet; no bright rim or blank frame observed. Evidence `scratchpad/liveframes/warm-T3/*.png`.

## §3 Gaps

Physical USB camera cadence, measured rig latency, and 30-minute target-machine soak are not evidenced and remain UNKNOWN per plan §5. Creative acceptance remains subject to the user's S7 review.

## §4 Verdict

PASS — 14 PASS, 0 FAIL, 0 UNKNOWN matrix rows on the fresh warm evidence. Hardware cadence, rig latency, and 30-minute soak remain outside this verdict.
