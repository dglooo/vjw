# Design: camera point tracking — part f: Variant B, points lane (recommended), 1 of 3

## Summary
A second host runs a second instance of the same worker script with `model: 'points'`. It loads only the two landmark tasks. It gets its own clone of each shown camera frame when it is idle. The mask host, its worker and its hot path do not change.

```mermaid
flowchart LR
  V["video, rVFC upload()"] -->|"clone, host idle"| MW["mask worker: multiclass GPU"]
  V -->|"clone of a shown frame, host idle, run bits"| PW["points worker: hand + face tasks"]
  V --> CT["cam.tex"]
  MW -->|mask| ML["mask lane: EMA, FGF"]
  PW -->|points| PS["points.ts: slots, One Euro, on"]
  ML --> CM["cam.mask, cam.stats"]
  PS --> TX["cam.hands, cam.face"]
  PS --> SR["sources: handLX, pinchL, mouthOpen ..."]
  PS --> AN["anchor()"]
  CT --> TP["toy passes"]
  CM --> TP
  TX --> TP
  SR --> BI["bindings, flashGate"]
  BI --> TP
  TP --> ST["stage"]
  AN --> OV["overlay pass"]
  OV --> ST
  US["users.ts: use, usePoints"] -.-> ML
  US -.-> PS
```

```mermaid
sequenceDiagram
  participant U as upload (rVFC)
  participant M as mask worker
  participant P as points worker
  participant T as camera tick
  U->>M: frame k clone
  U->>P: frame k clone + run
  U->>T: cam.tex = frame k
  P-->>T: points k, after L
  Note over T: step (slots, filter), pack, 2 small uploads
  M-->>T: mask k, after 28 ms
  Note over T: each render frame: tick (on), fill (sources)
```

## Frame sharing and rate
- `upload()` already clones the frame per host (`camera.ts:501-502`). The points host gets one more `vf.clone()`. Its worker closes the clone (`:258`).
- Rule: the points host takes a frame only when that frame is shown and the host is idle. So every points result belongs to a picture that was on the stage.
- With no mask host (a scene that reads `hands` only), every frame shows. The branch test `slot?.ready` (`camera.ts:488`) becomes "any ready host", so the `VideoFrame` exists for the points host.
- Point delay = L after its frame shows, not 28 ms + L. Until the reply, the textures hold the previous frame's points.
- The mask period stays 28 ms: the mask worker does no landmark work. On the CPU delegate the GPU does none either.
- Both families asked: they run one after the other in the points worker (period = hand time + face time). Above 33 ms the points fall to 15 fps. The picture and the mask do not.

## The lane (page side)
Today the host life in `camera.ts` is module state for one lane: `slot`, `next`, `failAt`, `nextSpawnAt`, `lastRetryAt` (`:213-222`). `spawn`, `retire`, `fail` and `stalled` already work on one host. The state moves into a record with two instances:

```ts
interface Lane {
  slot: Host | null; next: Host | null
  failAt: number | null; nextSpawnAt: number; lastRetryAt: number | null
  wanted(): boolean                      // mask: count() > 0 && cam.live · points: need() > 0 && cam.live
  init(): ToWorker                       // model + delegate
  onData(h: Host, m: FromWorker): void   // onMask · onPoints
  onStop(): void                         // mask: resetMask() · points: every slot lost
  onFail(why: string): void              // mask: cam.error · points: a notice; cam.error stays the mask's
}
```

- `hostLife(lane, now)` runs for both lanes. `host.ts` is reused as it is (`stalled`, `retryAt`, the four knobs). `leaving` stays one set.
- The mask lane's behaviour stays identical. Its node tests are the guard.
- RECYCLE (30 min, make-before-break, `host.ts:6`) applies to the points lane through the same code. Whether a landmark worker needs it is gap G9.
- The points worker loads both tasks at its init (simplest; no load path for a growing need). The `run` bits choose per frame. Lever L2, not built: load by family, if the spike's init time or memory asks for it.

```ts
type ModelId = 'synthetic' | 'multiclass' | 'selfie' | 'pose-lite' | 'points'
type ToWorker = { type: 'init'; /* today's fields */ } | { type: 'frame'; id: number; frame: VideoFrame; run?: number } | { type: 'close' }
type FromWorker = { type: 'ready'; info: string } | { type: 'error'; msg: string } | MaskMsg | PointsMsg // PointsMsg: P3
```

- The same script is reused because it already holds the wasm loader shim (`:196-205`), the foreign-fetch block, the missing-model check (`:278-282`), the VIDEO clock and the probe faults. The frame branch of `dispatch` forks once on the host's kind.
- One `canvas` variable per worker instance is enough while the points worker has no GPU task (CPU delegate). So `:110-111` do not change.
