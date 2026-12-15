# Design: camera point tracking — part c: shared contract 2 (slots, smoothing, hold, sources)

## P4 Slot state: `camera/points.ts` (pure, node-tested as `smooth.ts` is)

```ts
export interface PointsState { /* per slot: filtered points, on, lostAt; the derived scalars */ }
export function step(s: PointsState, m: PointsMsg, now: number, w: number, h: number): void // per message; w, h = cam.tex's size
export function tick(s: PointsState, now: number, dt: number): void     // per render frame: the on envelopes
export function fill(s: PointsState, xf: ArrayLike<number>, out: Sources): void // P6
export function pack(s: PointsState, hands: Float32Array, face: Float32Array): void // P7 texel rows
export function anchor(s: PointsState): { x: number; y: number; size: number; on: number } // P9
```

- Hand → slot (`step`): a hand goes to the slot whose last wrist is nearest, while that slot's `on` > 0. A new hand takes the slot of its label. Two hands with one label: the higher score takes the labelled slot, the other takes the free slot. So L and R do not flip when the label flickers, or when two people show one hand each.
- Smoothing: One Euro on each hand coordinate (2 × 21 × 3 values). The filter uses the real time between two runs of the slot, so an uneven rate is correct.
- Knobs `[R0]`: `fcmin` 1 Hz, `β` 0, `dcutoff` 1 Hz at the start. They are tuned on a clip by the procedure in research §4.
- Face points: no page-side filter. ⚠️ Assumption, needs confirmation: `numFaces 1` smooths in the model (research §2). If a still face jitters in the spike, the same filter runs on the face (one flag).
- Hold-last-valid: a lost slot keeps its last filtered points and scalars. Nothing snaps to 0.

## P5 The `on` envelope

```mermaid
stateDiagram-v2
  [*] --> Off
  Off --> Rising: seen, the filter restarts at the new place
  Rising --> On: on reaches 1
  On --> Grace: lost
  Grace --> On: seen within GRACE
  Grace --> Falling: GRACE passed
  Falling --> Rising: seen, the filter continues
  Falling --> Off: on reaches 0
```

- `on` moves at most 1 per `RAMP` = 0.2 s, both ways. `GRACE` = 0.1 s: a one-run dropout does not dip the effect. ⚠️ Start values `[R0]`.
- Seen again while `on` > 0: the filter continues, so the point glides. Seen at `on` = 0: the filter restarts at the new place. No line sweeps across the stage, and at `on` = 0 nothing is visible.
- A family that did not run changes nothing (P3). Camera off, or `need() = 0`: every slot is lost; at `on` = 0 the state resets.
- This is the "pause on loss" pattern (Lens Studio `PauseSpawn`, TD "active" flags; research §4).

## P6 Named sources
The ids are keys of `Sources` (`bind.ts:15`: open ids). They are plain camelCase, as every id in `SOURCE_IDS` (`bind.ts:34`). ⚠️ A dotted id (`handL.x`, the brief's example) is untested in the panel, the scene JSON and the AI contract, so it is not used.

| group | id | value 0..1 | idle |
|---|---|---|---|
| hands | `hands` | the larger `on` of the two hands | 0 |
| | `handLX` `handLY` `handRX` `handRY` | the palm centre (landmark 9) on the stage as shown: x 0 left … 1 right, y 0 bottom … 1 top. The mirror is applied through `cam.xf` | .5 |
| | `pinchL` `pinchR` | 1 = thumb tip on index tip. Gap between the two tips ÷ the hand's size (wrist 0 → landmark 9), so the distance to the camera cancels | 0 |
| | `gripL` `gripR` | 1 = fist, 0 = open hand. Mean fingertip-to-wrist distance ÷ the hand's size | 0 |
| | `spread` | distance between the two palm centres ÷ the frame diagonal | 0 |
| face | `face` | the face slot's `on` | 0 |
| | `headX` `headY` | centre of the box of the face points, on the stage as shown | .5 |
| | `headSize` | height of that box ÷ the frame height (lean in = larger) | 0 |
| | `mouthOpen` | the `jawOpen` blendshape | 0 |

- Every distance is measured in frame pixels (uv × `w`, `h`), so a turned hand reads the same.
- Landmark 9 as the cursor follows the Codrops demo (research §5). The fingertip indices are not in the research: gap G6.
- Wiring: `SOURCE_IDS` and two `sourceGroups` rows (`bind.ts:34`, `:40-49`); the `.5` list of `IDLE` (`bind.ts:63-65`); one `contract.ts` row each; `fill()` after `camTick(now)`, beside `src.presence` (`app.ts:644-645`).
- These sources are never in an Auto-style map, as `presence` is not (`bind.ts:47`).
- On loss the values hold (P4). `hands` and `face` fall to 0, so a binding can fade the effect.
- Pinch-to-scale: bind `pinchL` or `spread` to a size input. `min > max` inverts (`bind.ts:164`). A binding's `attack` / `release` add smoothing per use (`bind.ts:12`).
- Gesture trigger: bind `pinchL` or `gripL` to a `bool` / `event` input. It fires at the .5 line (`bind.ts:188-191`). No trigger source and no gesture model are needed.
- One id = one line in `fill()` + one contract row. `headTurn` / `headTilt` wait for gap G5.
