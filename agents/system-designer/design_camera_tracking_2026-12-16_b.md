# Design: camera point tracking — part b: shared contract 1 (opt-in, models, raw message)

Applies to Variants A, B and C. The variants cite the rule numbers `P1…P10`.

## Terms

| term | meaning |
|---|---|
| family | `hands` or `face`. Bits: `HANDS = 1`, `FACE = 2` |
| need | the OR of the bits of all live claims |
| run | one landmark pass of one family on one camera frame |
| slot | one tracked thing: `handL`, `handR`, `face` |
| on | a slot's 0..1 envelope: 1 = tracked, 0 = lost and faded out |
| camera frame uv | the space of the `camera` and `mask` channels: x right, y down, 0..1, not mirrored (`fx/lib/camera.glsl:5-6`) |
| L | the landmark time per frame in the worker (unmeasured, gap G1) |

## P1 Opt-in
- `camera/users.ts` gains a second pure counter beside `use(mask)` (`users.ts:6-17`):

```ts
export const HANDS = 1, FACE = 2
export function usePoints(need: number): () => void // idempotent release, as use()
export const need = (): number                       // OR of the live claims
```

- Claim sites:
  1. A toy pass that declares `// @channelN hands` or `// @channelN face`. `ChannelSrc` (`fx/toy.ts:7`) gains the two kinds. `readsPoints(passes)` returns the bits, beside `readsCamera` (`toy.ts:137`). The claim is taken where the mask claim is taken (`gl/live.ts:582`), under the same `!own` rule: a library tile claims nothing.
  2. A scene binding whose `source` is in the `hands` or `face` group (part `_c`, P6). ⚠️ Assumption, needs confirmation: the scan sits where `live.ts` builds a node's bindings (`bindInto`); the line is the planner's.
  3. The overlay, while a look that follows the person is shown (part `_d`, P9).
- The landmark models are wanted while `need() > 0 && cam.live`. This is the mask rule's shape (`camera.ts:289`).
- With `need() = 0`: no landmark task, no model fetch. The sources read their idle values and the textures read "off" (P7).
- A take and a release inside one task spawn nothing (`users.ts:1-2`). So a cut between two points scenes keeps the models.
- No linger after the last release (the overlay's D7 is the precedent). The spike reports the init time. A linger knob is added only if a re-init is visible.

## P2 Models and options

| family | task | file (Apache-2.0) | options |
|---|---|---|---|
| hands | `HandLandmarker` | `hand_landmarker.task`, 7.8 MB | `runningMode 'VIDEO'`, `numHands 2`, confidences at the default .5 |
| face | `FaceLandmarker` | `face_landmarker.task`, 3.8 MB | `'VIDEO'`, `numFaces 1`, `outputFaceBlendshapes true` |

- Sizes and defaults: research §2. `numFaces 1` keeps the model's own smoothing (research §2 [F]).
- The files are same-origin under `web/public/models/`, fetched by `scripts/models.mjs` (research §1). They join the `FILE` record (`segment.worker.ts:71`), so a missing file gives "Model missing: run `node scripts/models.mjs`" (`:278-282`).
- Models load at a host's `init`, never inside a frame. A load inside a frame would pass `STUCK_MS` = 1 s, and the watchdog would fail a healthy host (`host.ts:3`, `:17-19`). `INIT_MS` = 10 s covers a load at init (`host.ts:4`).
- One clock: `stampNow()` (`:73`) gives every task rising VIDEO timestamps. Skipped frames are normal: the mask path already sends a frame only to an idle host.
- The input is the full `VideoFrame`, as `poseModel` passes it (`:98-99`). A landmark pass runs before `m.frame.close()` (`:258`).
- Start delegate: CPU. ⚠️ Assumption, needs confirmation (gap G1). CPU needs no canvas, so `:110-111` stay as they are.
- If the spike picks GPU: `canvas` becomes one per GPU task (research §2: each GPU task has its own context). `lost()` then names the task. A lost landmark context rebuilds that family on the CPU in place (the `fallback()` pattern, `:115-123`). It never starts the segmenter's fallback.
- Not loaded: `GestureRecognizer`. It gives the same 21 points (research §2), so it is a one-class swap later.

## P3 Raw message (worker → page)

```ts
type PointsMsg = { type: 'points'; id: number; ms: number
  hands?: Float32Array  // n·21·3, n = 0..2: x, y in camera frame uv, z = the model's depth
  handed?: Uint8Array   // n: 0 left, 1 right (the subject's hands; gap G4)
  score?: Float32Array  // n handedness scores
  face?: Float32Array   // 478·3, or length 0
  mouth?: number        // the `jawOpen` blendshape score, found by its name
}
```

- An absent field = the family did not run on this frame. Length 0 = the family ran and found nothing. Only the second is a loss (P5).
- The buffers are fresh and transferred, as the mask's buffer is (`:22-23`, `:268`).
- One more blendshape later = one more number in the message.
- A synthetic points arm (scripted landmarks, no model) serves node tests and harnesses, as `synthetic` serves the mask (`:223`).
