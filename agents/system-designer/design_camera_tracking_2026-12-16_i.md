# Design: camera point tracking — part i: Variant C (holistic graph), rejected options

## Variant C — summary
Variant B's lane and page side. The points worker loads one `HolisticLandmarker` (13.7 MB, Apache-2.0; research §2) instead of two tasks. One graph run per frame gives pose 33 + face 478 + hands 2 × 21.

```mermaid
flowchart LR
  V["video, rVFC upload()"] -->|"clone of a shown frame, host idle"| PW["points worker: one HolisticLandmarker"]
  PW -->|"points: hands + face + pose, one run"| PS["points.ts"]
  PS --> OUT["cam.hands, cam.face, cam.pose, sources, anchor"]
  V -->|"clone, host idle"| MW["mask worker (unchanged)"]
```

## Delta to Variant B

| topic | C |
|---|---|
| model set | one graph, one file. No hands-only and no face-only run: the `run` bits lose their meaning |
| contract | `PointsMsg` gains `pose?: Float32Array` (33·3). A third family bit and a `pose` channel (33 points + an edge row) appear when a scene asks |
| `:110` | untouched on either delegate: one task per worker, so one `canvas` variable is enough |
| families | hands and face come from the same run, so they belong to one frame |
| cost | not published (research §2 [Ho]). It is the largest model set |
| Light | lower rate only (every 2nd lane frame). "Hands only" does not exist |
| two people | the person count is not documented (research §2, unverified) |
| body | shoulders, elbows and wrists arrive: skeleton effects, and a steadier anchor for the overlay |

Modules, file layout, lane and libraries: as Variant B. The worker has one task instead of two.

## Acceptance
As Variant B (part `_h`), with three differences. Light is met by rate only. The two-people case depends on an undocumented person count. The cost per frame has no published number at all.

## Roadmap
As Variant B. The body is already there, so no later "pose family" step exists.

## Risks
- R-C1: the cost is unmeasured and cannot be cut by family. A face-only overlay follow pays for hands and pose.
- R-C2: the person count, the option set and the hand quality against `HandLandmarker` are not in the research.
- R-C3: every scene that reads one family loads 13.7 MB and the whole graph.

## Effort
L = Variant B + the pose rows; more unknowns than B.

The spike can add one row for this graph at almost no extra work (part `_k`).

## Rejected options

| option | why not |
|---|---|
| keep the points that `poseModel` drops (`segment.worker.ts:98-106`) | 33 body points: no fingertips and no face mesh. The app runs multiclass, not pose-lite (research §1) |
| run the landmark tasks on the page thread (the three.js demo pattern, research §5) | a blocking pass of L per camera frame inside the render thread |
| a pose mask as the cutout, so one model gives mask + points | the bench put a pose model's mask (pose-full) behind multiclass: flicker 8.2 against 2.1, plus keyboard spill (STATE HEAD L43). The holistic mask itself is unmeasured |
| optical flow or learned trackers | drift without re-detection; no browser build (research §3) |
| TF.js models | dormant, and slower than the MediaPipe runtime (research §2) |
| `GestureRecognizer` now | `pinch` and `grip` cover the triggers (P6). Its published GPU time is higher than the hand task's (research §2: 20.9 against 12.3 ms) |
| one worker per family | a third wasm runtime. Only if the spike shows hand time + face time > 33 ms and both must run at 30 fps |
| a native layer per effect (`native/hands`, `native/facemesh`) | toy passes already draw points and lines from a texture (P8). A native is added when a built-in needs it |
