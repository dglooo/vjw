# Design: camera point tracking — part g: Variant B, points lane, 2 of 3 (layout, rate, failure modes)

## File layout (`web/`)

| file | change |
|---|---|
| `src/camera/points.ts` (new) + `points.test.ts` | P4–P6, `pack`, `anchor`, `runBits` |
| `src/camera/users.ts` | `usePoints`, `need` (P1) |
| `src/camera/segment.worker.ts` | model `'points'`: the two tasks, a synthetic arm, the `points` reply |
| `src/camera/camera.ts` | the `Lane` record × 2, the clone in `upload()`, `onPoints`, `cam.hands` / `cam.face`, the uploads in the tick |
| `src/fx/toy.ts`, `src/gl/live.ts` | channel kinds `hands` / `face`, `readsPoints`, the claim at `live.ts:582` |
| `src/fx/lib/points.glsl` (new) | P7 |
| `src/bind.ts`, `src/contract.ts`, `src/app.ts` | P6 |
| `public/models/` | two `.task` files through `scripts/models.mjs` |

`camera/host.ts` does not change. Libraries: as Variant A.

## Rate and the Light profile
`runBits(need, profile, k)` is pure (`Profile` from `quality.ts:152`). It gives the families to run on lane frame k.

| | Full | Light |
|---|---|---|
| delegate | CPU at the start. GPU only if the spike shows it faster with the mask rate kept | CPU always: the GPU is Light's scarce part (scale .6–.75, STATE HEAD L24) |
| hands | every lane frame, 2 hands | the same. `numHands 1` if 2 hands pass 33 ms on the M4 |
| face alone | every lane frame | every lane frame |
| face with hands | every lane frame | every 2nd lane frame: a face moves slower, and the model smooths it |

- ⚠️ Assumption, needs confirmation: every cell is a start value until the spike (gap G1).
- Back-pressure does the rest. A slow lane takes fewer frames, and only the points slow down.
- A hands-only scene and a face-only scene each load one family's work on Light. This is the brief's "hands only, lower rate".

## Failure modes

| case | behaviour |
|---|---|
| no hand in view | both hand slots are lost: hold, `on` → 0 (P5). The palm detector then runs on every frame (research §2 [H]), so the idle cost is not zero |
| one hand | one slot on, the other off |
| two people | `numFaces 1`: one face, the model's choice. `numHands 2`: any two hands. Slots stick by wrist distance (P4). These models give no person identity (research §5). A face switch shows as a fast glide of the anchor |
| a hand leaves and returns | GRACE, RAMP, filter restart at `on` = 0 (P5) |
| the points worker throws, hangs or crashes | the points lane's watchdog and `fail()`: terminate, then a respawn at most once per `RETRY_MS` (`host.ts:5`). The mask lane keeps serving. The slots are lost meanwhile |
| a model file is missing | the points lane reports "Model missing…". Scenes run with points off. The mask is not affected |
| the worker's GL context is lost | CPU delegate: there is no context. GPU: P2 |
| the page's GL context is lost | `cam.hands` / `cam.face` are rebuilt with the camera's GL side. `PointsState` survives, and the next message refills them. ⚠️ The restore hook is the planner's |
| camera off or dropped | the lane is not wanted: it is retired; the slots are lost |
| scene change | P1: a cut between two points scenes keeps the lane. A cut to a scene without points retires it |
| mirrored picture | the points stay in camera frame uv. `ptStage` and the sources apply the mirror. L / R mean the subject's hands (gap G4) |
