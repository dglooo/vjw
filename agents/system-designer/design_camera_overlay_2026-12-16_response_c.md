# Design response: camera overlay · part c: §R1 rule I-OV1 (C1)

## §R1 The overlay's light is rate-bounded (rev 2)
Replaces `_b` Control bullet 7 (the `k` slew) and `_d` Flash bullet 5 (the "outside the automatic gate" sentence).

1. One number `k` (0..1) scales every light that the overlay adds: the backdrop, the camera picture, the line and the glow. In B it also scales the scene placement. At `k = 0` the slot is null and the stage is today's frame.
2. `k` changes only in whole linear ramps, 0 → 1 or 1 → 0. One ramp takes `RAMP` = 0.2 s. A running ramp is never stopped and never turned.
3. A ramp starts only when ≥ `GAP` = 0.5 s have passed since the previous ramp started.
4. No caller writes `k`. Every cause changes one boolean `want` (§R2). The causes are: the key, a MIDI pad, the tool-bar button, a look pick, a camera drop, an editor screen.
5. `t` is real time in seconds, not the music clock (the same choice as `toyStep`, `post.ts:86-87`).
6. `RAMP` and `GAP` are module constants, not `OverlayLook` fields. A look row cannot change the bound, so the look stays data.

## The bound
- A run is one maximal monotonic stretch of `k`. Under rule 2, a run is one ramp.
- Four runs, each with a swing ≥ 0.1 inside one closed 1 s window, need the first and the fourth ramp to start within 1.16 s (1 + 0.18 − 0.02). Rule 3 puts these two starts ≥ 1.5 s apart. So every closed 1 s window holds ≤ 3 runs.
- A WCAG flash is a pair of opposing runs, so the switch gives ≤ 1.5 flashes per second. The app's cap is 3 per closed second (`WCAG = 3`, `post.ts:16`; `flashGate`, `post.ts:50-62`).
- The bound does not depend on the look, the scene or the cause.
- `GAP` is a knob with a floor of 0.39 s (3 × `GAP` > 1.16 s). T-OV1 fails below the floor.
- ⚠️ Assumption, needs confirmation: `RAMP` 0.2 s and `GAP` 0.5 s are start values, judged by eye. A look pick takes about 0.7 s: ramp down, 0.3 s of clean scene, ramp up.

## Why not the two other rules
- **The skeptic's example** (ignore a press while 0 < `k` < 1). It bounds the key only. A camera that flaps on USB, a train of G presses and a look pick reach the light by other paths. Under the 125 ms train it also starts a ramp every 0.25 s: 4 to 5 runs per closed second. That is under WCAG's 3 pairs, but over "≤ 3" when a reversal is one direction change. I-OV1 holds on both readings.
- **The scene's `flashGate` budget.** That budget is one `onsets` array per scene (`post.ts:44-46`). The overlay is outside every scene, and a fade has two scenes. A separate, stricter bound needs no access to a scene's state.
- Limit of any per-source rule: the sum of the switch and a scene at its own cap has no app-wide counter today. The heat post (`postFor`) and a scene's ⚡ inputs are separate budgets in the same way. The H2 row in part `_d` measures the sum on the stage.

## State (replaces the diagram in `_c`)
```mermaid
stateDiagram-v2
  [*] --> Clear
  Clear --> Rising: want and GAP passed
  Rising --> Shown: RAMP passed
  Shown --> Falling: not want and GAP passed
  Falling --> Clear: RAMP passed
```
- `Clear`: `k = 0`, the slot is null, and `shown` takes `pick` (§R2 rule 1).
- `WaitMask` and `Masked` stay inside `Shown`, for `person: 'cut'` only.
- A scene change is still not an event in this diagram.
