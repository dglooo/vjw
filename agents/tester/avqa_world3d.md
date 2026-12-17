## TL;DR

Independent S6 AV QA of World3D at commit `9cf5babb4484e274979ef24647bb4a7de4189f44` finds no evidenced functional or visual failure. T1–T13 are PASS on the supplied rerun, storage/loss, timing, and still evidence. The user S7 approval remains open and is not inferred from this report.

## Freshness

2026-12-17; source commit `9cf5bab`; evidence under `scratchpad/world3d/s6/`, gate `scratchpad/world3d/gates/35.log`. Review was evidence-only; no code, GPU job, STATE, or INDEX changes.

## §1 Matrix results

| Test | Result | Evidence / independent observation |
|---|---|---|
| T1 | PASS | `editor2.log` successful rerun: duplicate/shared World checks, persisted v1 document, two instances; `editor/editor.json` checks. |
| T2 | PASS | `editor/editor.json` travel check plus `editor/travel.json`: 30 s trace, no drops/late frames; travel is present and deterministic state is recorded. |
| T3 | PASS | `editor2.log` mapped draw has authored materials, zero GL error; `editor/editor.json` records static gated light rises. |
| T4 | PASS | `editor/editor.json` checks replacement picker/drop/rollback, mapped draw; no external-fetch error in the successful rerun. |
| T5 | PASS | `editor2.log` and `storage.log`: missing-model relink, quota rollback, concurrent leases, dirty-race and history checks pass. |
| T6 | PASS | `loss/report.json` and `editor2.log`: forced loss quarantines stage/flight, pauses, parks draft, recovers matching World; failed draft path reports truthful missing notice. |
| T7 | PASS | `editor/switch.json` / `editor/metrics.json`: 60 s, 3,601 intervals, 101 swaps, 16 resizes, 0 dropped, 0 late; p95 interval 16.7 ms. |
| T8 | PASS | `storage/report.json`: counts 0/1/10; all playback/edit/save/export/import rows have 0 late and billed p95 below 5 ms. Ten-scene import restores 80 MiB; portable cap evidence is present. |
| T9 | PASS | `editor/sheet.png`, A–C panels: two complete silhouettes in A; B/C show rear-torso occlusion and the visible coat edge changes owner. |
| T10 | PASS | `editor/sheet.png`, A/D panels: grounded paws/contact shadows, amber key, cool rim, preserved faceted material; no blank, NaN-white, or clipping defect observed. |
| T11 | PASS | `editor/travel.json` continuous trace and `editor/sheet.png`: no snap/backwards frame evidence; editor checks report travel and no mixer restart. |
| T12 | PASS | `storage.log` and `storage/report.json`: 44 refusals with zero sentinel bytes/reads; tiny and capped remote cases refuse before payload access. |
| T13 | PASS | `editor2.log`: G/L shared controls, scalar movement, save race, history, duplicate, relink and travel checks all present and successful. |

## §2 Issues

No functional or AV issue found in the successful evidence. The first editor capture at `http://127.0.0.1:5288` failed with Playwright “execution context was destroyed” during navigation (`scratchpad/world3d/s6/editor.log`, `exits`: editor 1); the fresh `5354` rerun (`editor2.log`, exit 0) completed the same checks and is the judged run.

## §3 Gaps and limits

- S7 is a human gate. This report does not substitute for the user confirming the editorial stills.
- Visual judgments are from the supplied 1200 px sheet only; no live audio audition or alternate hardware was performed.
- T8 evidence is a bounded harness sample, not a long-duration soak.

## §4 Verdict

PASS for the recorded S6 automated/editorial evidence: 13 PASS, 0 FAIL, 0 UNKNOWN. Overall World3D acceptance remains pending the user S7 visual gate.
