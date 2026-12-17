## TL;DR

R1–R6 each have at least one named proof, but the plan does not map every implementation step to a test ID.
The main actionable gaps are S1.1–S1.5 traceability, S2.1/S2.6 security and loss assertions, and S3.1–S3.4 editor integration coverage.
T7/T8 remain UNKNOWN until lead-run production evidence exists; the spike evidence cannot close them.

## Freshness

2026-12-17; source commit d13c6b8. Inputs: thoughts/spec_world3d.md §1–2, agents/planner/plan_world3d.md §Steps, §Acceptance mapping, §Gate record, agents/test-architect/matrix_world3d.md §2–3.

## §3 Coverage

### Requirement coverage

| Requirement | Coverage | Evidence / correction |
|---|---|---|
| R1 | covered | T1 + T9 cover validation, editable pair, depth reversal and visual occlusion. Add explicit R1 assertion to T1 for persisted visibility/transforms and legacy Model/VS3 survival. |
| R2 | covered | T2 + T11 cover lens/shots, cue/manual fallback, continuity and silence. Add explicit T2 checks for near/far/aspect fit and 4-bar latch / 6 s manual unlock. |
| R3 | covered | T3 + T10 cover authored materials, shared lights, grounding and flash cap. T3 must name both colour/direction/intensity mutations and prove audio cannot drive light. |
| R4 | covered | T4 covers embedded GLB, rejection, mapped clip, rollback/relink. Add browser evidence for picker and drop separately, zero external requests, missing-asset recovery and replacement during playback. |
| R5 | covered | T5 + T6 cover storage, reload/delete, assets, old documents and loss recovery. Add explicit portable export/import 128 MiB boundary and local asset lifetime/prune assertions. |
| R6 | covered with pending evidence | T6–T8 plus S6/S7 cover disposal, recovery, scale and visual review. T7/T8 are UNKNOWN until actual M4 Chrome lead runs report all required distributions and counts. |

### Plan-step traceability

| Step | Existing test IDs | Gap / exact plan correction |
|---|---|---|
| S1.1 | T1, T2 | Add to step text: T1 persisted schema rejection; T2 aspect/near-far, latch/unlock, wrapping and silence assertions. |
| S1.2 | T4 | Add T4 boundary cases for every stated GLB budget, PNG/JPEG dimensions, aggregate-instance budget, sparse data and unsupported extensions. |
| S1.3 | T3, T6 | Add explicit T3 shared-light/material contract; add T6 sampler rejection, nested-finally KEYS restoration and next-flat-frame equality. |
| S1.4 | T1, T3, T4, T6 | Covered only by scattered references. Add a step-level T6 lifecycle subcase for reorder, stale decode, failed draw, rollback and exactly-once disposal. |
| S1.5 | T1, T2, T3, T7, T9, T10, T11 | Add T7/T9–T11 acceptance rows to the step, including static light and ≤3 flashes/s; require silent replay and reversal evidence. |
| S2.1 | T6 | GAP: matrix T6 does not cover remote World refusal. Add T12 (contract/integration): get/open/put/save/version/restore with tiny and capped sentinels; expected zero payload, no mutation/dirty change. |
| S2.2 | T5 | Add T5 subcases for shared digest, undo/history lease, concurrent tabs, unreachable pruning and quota abort with unchanged revision. |
| S2.3 | T4, T5 | Add T5 portable round-trip, tamper/hash, unresolved save/export and 128 MiB pre-read/export boundary. |
| S2.4 | T1, T4, T5 | Add browser check ID to prove picker rejects before read and legacy library remains intact; no new ID required if recorded as T4/T5 subcases. |
| S2.5 | T6 | Add T6 marker-first, local→session→URL fallback, 4 KiB cap, matching token, legacy draft and read/cleanup failure subcases. |
| S2.6 | T6 | Add T6 offstage loss with stage IDs + flight: quarantine, no auto-pick/warm-up, AI pause and parked draft. |
| S2.7 | T5, T6, T8 | Add T8 actual storage-mode matrix: control/1/10 scenes, cold reopen/edit/save/export/import, memory and longest stall. Keep UNKNOWN until run. |
| S3.1 | T1, T5, T6 | GAP: add T13 (integration/browser): G creation, live leases, scalar edit without reparse, save race dirty retention, undo/redo and switch reset. |
| S3.2 | T1, T2, T3 | Add browser assertions that G and L mount the same controls and edits survive navigation; include active clip continuity and shader controls. |
| S3.3 | T4, T5, T6 | Add browser assertions for scoped drop propagation, bad replacement rollback, parked recovery, relink and precise missing remedy. |
| S3.4 | T1–T11 | Covered as final aggregation, but require T12/T13 and explicitly record all rows in the runner rather than treating demo-only checks as acceptance. |

### Verdict

GAPS (2): T12 (remote World refusal) and T13 (live editor/history integration) are absent from the matrix. The existing R1–R6 mapping is otherwise present, but T7/T8 and all production visual/editor claims remain UNKNOWN until lead-run evidence is archived. Update the plan acceptance mapping and gate record with T12/T13 before S5; do not mark S4 coverage PASS while these IDs are missing.

STATE entry: Coverage found 2 missing test IDs (T12 remote refusal, T13 editor/history integration) and step-level traceability gaps.
Require plan edits before S5; T7/T8 remain UNKNOWN pending lead M4 Chrome evidence.
