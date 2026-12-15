# Skeptic: camera point tracking, part e: claim check, §3 Verdict, Sources

## Claim check (design file:line against a42ade8)
**Confirmed:**
- `segment.worker.ts`: `:17`, `:21-23`, `:71`, `:73`, `:98-106` (pose landmarks dropped), `:110-111` (one `canvas` variable), `:115-123`, `:149` / `:159` (one resolver per task), `:185-191`, `:196-205` (the shim starts at `:193`), `:223`, `:248`, `:258`, `:268`, `:278-282`.
- `camera.ts`: `:196`, `:205`, `:213-222`, `:216`, `:247-260`, `:289`, `:303-306`, `:339`, `:488`, `:500-503`, `:501-502`.
- `host.ts:3-6`, `:17-19`, `:27-32`; `users.ts:1-2`, `:6-17`.
- `fx/toy.ts:7`, `:137`. `gl/live.ts:582`, `:788`, `:852`; `bindInto` exists at `:607`, so the P1.2 assumption holds.
- `bind.ts:12`, `:15`, `:34`, `:40-49` (group `camera` at `:47`), `:63-65`, `:164`. `level()` is at `:195-198` (design: `:188-191`, line drift only).
- `gl/post.ts` `flashGate` at `:50-62` (design: `:44-62`); `quality.ts:152`; `camera.glsl:5-7`, `:13-17`; `geo.ts:2`; `smooth.ts:3-8`; `contract.ts:49`; `app.ts:644-645`.
- Research §2: 1.2.2 ships the task classes and the two edge lists (`vision_bundle.mjs`).

**Wrong or incomplete:**
- `_f` "On the CPU delegate the GPU does none"; `_g` "CPU delegate: there is no context" (C1).
- `_f` "Its node tests are the guard"; R-B2 (C2).
- P10.2 "≤ 2.5 pairs / s" (C3).
- `_j` "extra wasm runtime: A no"; `_i` "one worker per family: a third wasm runtime" (C4).
- R-B4 / D6 premise "paths that withhold the `camera` channel" (C7).
- Research §6 "the steady-state cost is the landmark model only" (C8).
- `_g` "the page's GL context is lost: … `PointsState` survives; the restore hook is the planner's": the page reloads (`app.ts:102-112`). Moot.
- `_j` "a `hands`-only scene skips the segmenter": only when the scene reads neither `camera` nor `mask`. `readsCamera` is true for `camera` alone (`toy.ts:137`), so fingertip lines over the camera picture still spawn the mask host.

## §3 Verdict
**BLOCKED.** Open HIGH: C1, C2, C3. No BLOCKER. MEDIUM: C4–C7. LOW: C8–C12.

- **B vs A:** B stays the pick. A's halving of the picture is a mechanism in the code (§2). C1 and C4 shrink B's stated edge: both variants add 2 wasm runtimes, and CPU landmarks still use the GPU. Neither flips the pick.
- **D2 spike:** required before the plan. Minimum outputs:
  1. L p50 / p95 for 0, 1 and 2 hands, face, and hands + face (in one worker and in two workers), on the M4, with a heavy scene on stage (C1, C4, C8).
  2. Mask fps and picture fps, points off vs on, against the C1 rule.
  3. Init time; worker memory with 1 and 2 tasks (C4).
  4. One lost CPU-task context through an own canvas (C1).
  5. Arrival Δ vs send-time Δ per run (C5).
  6. β tuned before the L1 look (C12).
- **What closes each HIGH:**
  - C1: the corrected rows in `_f`, `_g`, `_j`; the spike rule; an own canvas per task.
  - C2: a pure lane module with node tests as the plan's first step, or named browser rows that pin the mask lane before the refactor.
  - C3: the `Rising` + lost edge; a swing bound that holds at every amplitude ≥ .2; P10.4 as a sweep with an accumulated-transition count.

## Sources
- MediaPipe Hands solution docs (palm detection re-runs until `max_num_hands` are tracked): https://github.com/google-ai-edge/mediapipe/blob/master/docs/solutions/hands.md
- Gesture Recognizer task guide (the same hand bundle; detection runs again when the model "could no longer identify enough required number of hands"): https://developers.google.com/edge/mediapipe/solutions/vision/gesture_recognizer
- Hand Landmarker task guide: https://developers.google.com/edge/mediapipe/solutions/vision/hand_landmarker
- Library source as installed: `web/node_modules/@mediapipe/tasks-vision/vision_bundle.mjs` and `wasm/vision_wasm_internal.js` (1.2.2).
