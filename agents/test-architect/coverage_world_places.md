## TL;DR

Coverage for chat 5 (places) is defined by the approved plan, the existing world matrix, and the prior isolated places study. The study covers only bounded geometry, repeatability, visible parallax, and measured whole-frame cost; it does not cover safe editor publication, portable persistence, or final creative acceptance. C9 safe install and C10 parallax remain explicit integration obligations.

## Freshness

2026-12-18. Sources: `thoughts/spec_world_environment.md` §2–4; `agents/planner/plan_world_places.md` §Steps, §Acceptance mapping, §Gate record; `agents/system-designer/design_world_environment.md` §1, §5–7; `agents/creative-director/creative_world_environment.md` §7–8; `agents/test-architect/tests_world_environment.md` §2–3; `agents/tester/world_environment_s3_runs.md` §3, §5–6. User approval of places is recorded in `agents/STATE.md` HEAD. No performance waiver is assumed.

## Plan coverage table

| Plan step / acceptance | Planned test or review check | Verdict | Actual mapping gap |
|---|---|---|---|
| Geometry and settings (`S1.1`) | `places.test.ts`: strict records, legacy omission, uint32 extremes, repeated ordered geometry, alternate silhouettes, clearance, finite bounds, batch/triangle caps; browser digest comparison. IDs: T5-R4, T5-S3, T-I1. | COVERED | None. |
| Safe draw/replacement (`S1.2`, C9) | Guarded first draw, candidate failure injection, rollback, unchanged-settings no-op, exact disposal, loss/resize/replacement recovery, and hall restoration. IDs: T-I1, T-I2, T5-R5. | COVERED | None. |
| Editor controls and transactions (`S1.3`, R6) | Planned Vitest/browser checks cover G/L controls, seed extremes, Vary wrap, invalid drafts, undo/redo, stale-owner guards, remote refusal, and history. IDs: T-I1, T-I2. | COVERED | None. |
| Portable persistence (`S2.1`, R4/R6) | Library/session/real Wolf codec export/import, reload, malformed bundles, legacy copies, direction/ground/finish preservation, and digest comparison. IDs: T-I1, T-I2. | COVERED | None. |
| Parallax and clipping (`S2.1`, C10, R5/C5) | Translation-only displacement with rotation removed, near > middle > far, both eyes, horizon/seams/perimeter, actor clearance, and close clipping. IDs: T5-R5, T5-S3, T-I3. | COVERED | None. |
| Cost and output (`S2.2`, R7) | Separate places performance mode, stock/off and each place, Reduced/Wet, explicit tags, 90+3600 frames, timing/resource/flash reporting. IDs: T5-R7, T-I3. | COVERED | None; the plan correctly retains the 5 ms overrun as a future result, not a waiver. |
| Final creative proof (`T-I3`, §4) | Actual G/L reimport, unlabeled 360 px sheets, motion, both projections, Wet, phone-size recognition, repeated seed, alternate silhouette, clear subject, stable horizon/clipping, and user S7 review. | COVERED | None. |

## Gate conclusion

Plan-mapping verdict: COVERED (0 actual mapping gaps). S1.1–S2.2 each map to explicit test IDs or the planned S7 review. R4–R7, C5–C6, C9–C10, and §4 are all represented. Future S6 runner results, the known T5-R7 performance outcome, and human S7 approval remain UNKNOWN and are deliberately not used as S4 coverage gaps.

STATE entry: Corrected places S4 coverage to plan mapping: S1.1–S2.2 and R4–R7/C5–6/C9–10/§4 are COVERED by planned checks; future S6/S7 outcomes remain separate UNKNOWNs.
