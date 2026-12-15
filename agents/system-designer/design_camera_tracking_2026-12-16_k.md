# Design: camera point tracking — part k: the spike's report, Research gaps

## What the spike reports (the inputs for D1 and D4)
The spike is the probe page with a points arm (a second worker instance, Variant B's wiring only). It merges nothing.

- Worker ms p50 / p95 for each row: hands with 0, 1 and 2 hands in view; face; hands + face; the holistic graph. Each on the CPU and on the GPU delegate.
- Machines: the M4 (profile Light) first. A Full PC (GTX 1070 / RTX 3060) when one is free.
- With points on and with points off: the mask rate, the camera picture rate, the stage frame time (reported, not a gate).
- The init time and the memory of the points worker.
- The L / R label on our unmirrored frame (gap G4).
- Jitter of a still hand and of a still face, before and after the One Euro filter (gap G7).
- By eye, one check: fingertip lines over the camera picture on a fast hand. Do the lines slide off the fingers (lever L1)?

Rules on the numbers:

| result | consequence |
|---|---|
| CPU, 2 hands ≤ 33 ms on the M4 | CPU stays (D4) |
| CPU, 2 hands > 33 ms on the M4 | try GPU. It stays only if the mask keeps its rate. Else `numHands 1` on Light |
| hands + face ≤ 33 ms on the M4 | Light runs the face on every lane frame, as Full |
| 28 ms + L ≤ 33 ms | Variant A is sound after all (not expected) |
| holistic time ≤ hand time + face time | Variant C is worth a second look |
| init time > 1 s | a linger knob (D5), or load by family |

## Research gaps
Facts that this design needs and the research does not hold. The design names a safe default for each.

| # | gap | default in this design |
|---|---|---|
| G1 | hand / face / holistic ms on the M4 and on a Full PC, CPU and GPU, 1 and 2 hands | CPU start; the spike decides |
| G2 | whether two GPU tasks can share one canvas | one canvas per GPU task (research §2) |
| G3 | `WasmFileset` reuse across tasks in our worker (research §2, unverified) | one resolver call per task, as today (`segment.worker.ts:149`, `:159`) |
| G4 | the L / R label on an unmirrored frame | the label is used only for a new hand; slots stick by position (P4) |
| G5 | the face matrix layout; the landmark indices of nose and eyes | `headTurn` / `headTilt` are not in the first id list |
| G6 | the fingertip indices of the hand map; the lengths of the two edge lists | read from the task docs [H] and from the package at build |
| G7 | built-in smoothing of the hand task (research §4, unverified) | One Euro on the hands; knobs tuned in the spike |
| G8 | a fake-camera clip with a face and two hands. The old fixtures were deleted (STATE HEAD L14) | the synthetic points arm for tests; one new clip for the spike (the lead's call) |
| G9 | why the mask host recycles every 30 min, and whether a CPU landmark worker needs it | the points lane keeps RECYCLE through the shared lane code |
| G10 | memory of a second wasm runtime | reported by the spike |
| G11 | the Light profile's camera budget (research §6, unverified) | no budget number; the picture rate is the check |
| G12 | the camera's frame rate on the user's cameras (30 fps assumed from the Osmo's 720p30) | the 33.3 ms period in every rate argument |
| G13 | where the `camera` channel is withheld (AI stills, editor screens) | rule D6 follows those paths once they are read |

## Open levers (named, not built)
- L1: lead each point by its filtered speed × the point delay (part `_d`).
- L2: load the landmark tasks by family (part `_f`).
- L3: `GestureRecognizer` in place of `HandLandmarker` for canned gestures (part `_b`, P2).
- L4: a `pose` family, or the holistic graph (part `_i`).
- L5: a lane per family (part `_i`).
