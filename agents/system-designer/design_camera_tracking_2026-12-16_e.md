# Design: camera point tracking — part e: Variant A, same worker (the simplest)

## Summary
The landmark tasks live in the mask worker. Each frame message carries `run` bits. The worker runs the segmenter, then the asked families on the same `VideoFrame`. It answers once: the mask message with the points fields added.

```mermaid
flowchart LR
  V["video, rVFC upload()"] -->|"clone + run bits"| W["mask worker: segmenter, then hand + face tasks"]
  W -->|"mask + points, one message"| C["camera.ts onMask"]
  C --> ML["mask: EMA, FGF"]
  C --> PS["points.ts: slots, One Euro, on"]
  PS --> OUT["textures, sources, anchor (parts b-d)"]
```

```mermaid
sequenceDiagram
  participant U as upload (rVFC)
  participant W as mask worker
  participant T as camera tick
  U->>W: frame k clone + run
  Note over W: segmenter 28 ms, then hands, then face (L)
  U--xW: frame k+1 not sent and not shown (host busy)
  W-->>T: mask k + points k, after 28 ms + L
  U->>W: frame k+2 clone + run
```

## Modules (delta to parts b–d)

| file | change |
|---|---|
| `camera/segment.worker.ts` | `init` loads the landmark tasks when `need` > 0 (P2). The frame branch runs the asked families before `m.frame.close()` (`:258`). The `mask` message gains P3's fields |
| `camera/camera.ts` | `send()` adds `run`. `onMask()` calls `points.step()`. The host is wanted while `count() > 0` or `need() > 0`. A need that appears under a serving host starts a RECYCLE (`:303-306`), so the new host loads the tasks at its init |
| shared | `points.ts`, `users.ts`, `toy.ts`, `live.ts`, `bind.ts`, `contract.ts`, `points.glsl`, `app.ts` |

```ts
type ToWorker = { type: 'init'; model: ModelId; delegate: 'CPU' | 'GPU'; base: string; fault?: string; need?: number }
  | { type: 'frame'; id: number; frame: VideoFrame; run?: number } | { type: 'close' }
type MaskMsg = { type: 'mask'; /* today's fields */ } & Partial<Omit<PointsMsg, 'type' | 'id' | 'ms'>>
```

Libraries: `tasks-vision` 1.2.2 (Apache-2.0), two `.task` files (Apache-2.0), the One Euro copy (BSD / MIT).

## Cost
- Worker period = 28 ms (multiclass GPU, research §6) + L.
- A frame goes to the host only when the host is idle at a camera frame. With ALIGN on, a frame that the busy host cannot take is not shown either: "the image runs at the mask rate" (`camera.ts:500-503`, `host.ts:27-32`).
- One camera period is 33.3 ms at 30 fps. Today's 28 ms leaves 5 ms.
- So for any L > 5 ms the host takes every second frame. The camera picture, the mask and the points then run at 15 fps while points are on. Published hand times are 7–21 ms (research §6), so this is the expected case.
- A scene that reads `hands` only (no `camera` / `mask` channel) still pays the segmenter. Avoiding that needs a "no mask" frame flag and an empty-mask path through `onMask`.

## Acceptance (the brief's list)

| item | A |
|---|---|
| where the models run | the mask worker. CPU delegate: `:110` untouched. GPU: one canvas per task (P2) |
| frame sharing | the same `VideoFrame`; no extra clone. The mask and the points come from one frame |
| rate | every frame that the host takes; 15 fps expected |
| smoothing, hold, contract | P4–P7 |
| drawing, overlay | P8, P9 |
| cost | 28 ms + L per frame in one worker |
| opt-in | P1; the tasks load at the init of a host spawned under the need |
| Light | the same 15 fps picture. Face on every 2nd run saves half of the face time |
| no hands, two people | P4, P5 |
| context loss | CPU: nothing new. GPU: a lost landmark context must not start the segmenter's `fallback()` (`:248`) |
| flash | P10 |

## Roadmap
Electron, recording and MIDI are untouched. A later move to Variant B keeps parts b–d; only the worker wiring changes.

## Risks
- R-A1 (high): the picture runs at 15 fps whenever a points scene or a following overlay is on. It undoes the rate that the cutout and camera-lag work reached (tags `camera-cutout-1`, `camera-lag-1`).
- R-A2: the mask hot path (`dispatch`, `onMask`) gains branches. The harnesses that guarded it were deleted (STATE HEAD L14).
- R-A3: a landmark throw or hang fails the mask host too: one watchdog, one `fail()` (`camera.ts:247-260`).
- R-A4: L is unmeasured (gap G1). A is sound only if 28 ms + L ≤ 33 ms.

## Effort
M = the shared contract (M) + the wiring (S).
