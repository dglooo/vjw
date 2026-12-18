## TL;DR

Independent S6 AV QA of integrated World places at 81eee95 finds the functional and portability evidence technically PASS.
Editor, recovery, travel, Wet/Reduced, both G/L projections, and three music-file place exports completed with exit 0 and no recorded errors.
T5-R7 is FAIL. Every integrated 3600-frame case exceeds the absolute 5 ms billed-p95 goal. Wet mountain also has repeat late frames.
Human S7 visual acceptance remains UNKNOWN. This report is not production approval.

## Freshness

Reviewed 2026-12-18 against source SHA 81eee95 (docs-only commits after it do not alter runtime), with integrated evidence under `scratchpad/world-environment/editor/81eee95`, `8cb3127`, and `b2e5499`. Scope and IDs are from `thoughts/spec_world_environment.md` §2–4, `thoughts/spec_veejay_wizard.md` §5, and `agents/planner/plan_world_places.md` §Steps L18–73 and Gate record. Chrome 159.0.8154.108, Apple M4, 1280×720, scale 1.

## 1 Matrix results

| Criterion | Result | Evidence and technical result |
|---|---|---|
| T5-R4 | PASS (technical) | `8cb3127/travel/travel.json` completes in G and L with empty errors. The travel matrix is 4×150 frames per editor, while the portable set is 3 places × 2 editors × 2 seed/layout cases. Ordered shifts and matched pose/exposure are recorded. G pixel deltas are bounded to 63/13/33 of 921600, L zero, as documented in the plan. |
| T5-R5 | PASS (technical) | `8cb3127/travel/travel.json` records three ordered marks per place. In G, City depths are 15.48, 28.89 and 43.22, Mountain 15.07, 28.35 and 41.56, and Planet 15.07, 29.41 and 43.20. The wide-view mark samples include both main and mirror eyes with per-eye depth, NDC, margin and visibility. The rendered `travel/worlds.jpg`, `travel/small.jpg`, and the G/L still sheets show the settled travel views. `editor.json`, `direction-editor`, and `direction-recovery` complete with exit 0. This does not replace human look approval. |
| T5-S3 | PASS (technical) | `8cb3127/travel/travel.json` records per-layout counts. City is 2 batches and 1,872 triangles, Mountain 2 and 13,248, Planet 4 and 10,624. Each is within ≤8 batches and ≤16,000 triangles per view. Rebuild statistics show no duplicate resources, with 39/34 created/released for City and 11 geometries/5 textures retained in the travel snapshot. `b2e5499/{city,mountain,planet}/file.json` each has `complete:true`, `clip:true`, `deltaFrames:0`, and empty errors. |
| T5-R7 | FAIL | All 3600-frame timing runs exit 0 with valid timers and zero GL errors/disjoints. Billed p95 is above 5 ms in every case. Off is 8.904/15.231 (Reduced/Wet), City is 8.899/14.116, Mountain is 10.854/13.502, and Planet is 8.914/10.877 ms. Mountain repeats remain unstable. Reduced has 1 late frame and Wet has 8 late frames at 59.82 fps. Main Mountain Wet had 3 late frames at 59.95 fps. |
| T-I1 | PASS (technical) | `8cb3127/editor/editor.json` and `direction-editor`/`direction-recovery` evidence complete with exit 0. Malformed/rejected edits, rollback, recovery, resize, and continuation images are present. No harness errors. |
| T-I2 | PASS (technical) | `8cb3127/travel/travel.json` and editor evidence cover G/L controls, undo/redo, Off, save/reload and portable import. Resource lifecycle in the harness records all 119 tracked objects freed, with 12 geometries and 5 textures retained. No stale growth or GL error was recorded. |
| T-I3 | PASS (technical) | `b2e5499` city, mountain and planet CLIP exports each completed with the same accepted take and zero cue-frame delta. The saved place persisted during file playback. The user judges the resulting reel. |

## 2 Issues

1. HIGH. The captures succeeded and T5-R7 exceeded its budget. All settings including Off missed the absolute 5 ms billed-p95 requirement. Whole-frame cost and place-specific attribution remain unresolved. Most runs sustained about 60 fps. Reproduce with `scratchpad/world-environment/editor/81eee95/perf/places.json` and the paired `bill-*.json` files.
2. HIGH. Wet Mountain is the clearest frame-time risk. It has 3 late frames in the main run and 8 in the repeat. The repeat is 59.82 fps. Reproduce from `scratchpad/world-environment/editor/81eee95/mountain-wet-repeat/`.
3. MEDIUM. The captured b2e5499 reels report additional capture late intervals, 4/3237 City, 8/3231 Mountain, and 8/3233 Planet. These are excluded from matched timing comparison and should remain visible as capture-overhead evidence. Cold file starts vary by about one beat, 14.878 s City, 15.215 s Mountain, and 14.866 s Planet. This is separate from the zero cue-frame delta reported by each saved take.

## 3 Gaps

- Human S7 creative decision is UNKNOWN. The user approved proceeding at S3 (“Го миры”), but no final S7 acceptance of integrated sheets/motion is evidenced here.
- R7 disposition is owned by the lead. Options are a fix, a recorded waiver, or keeping the gate open. Tester does not waive the 5 ms goal.
- This is local dev evidence only. No production approval is given.
- Timing is whole-frame/billed timing. It does not isolate World draw cost. Raw-vs-billed and manual montage/detector variance must remain separate from stable-fps claims.

## 4 Verdict

Technical functionality and integration is PASS for T5-R4, T5-R5, T5-S3, T-I1, T-I2 and T-I3, based on the cited runner evidence. Performance acceptance is FAIL for T5-R7. Creative acceptance is UNKNOWN and owned by the user at S7. R7 remediation or waiver is owned by the lead. Ship/tag decision remains blocked by the open performance gate and S7 decision.

STATE entry: S6 places_av reviewed 81eee95/8cb3127/b2e5499. Functional T5-R4/R5/S3/T-I1/I2/I3 PASS, T5-R7 FAIL, S7 UNKNOWN. R7 disposition is lead-owned. No production approval.
