# Design: global camera overlay · part c: shared by A and B (1)

## Lifecycle
```mermaid
stateDiagram-v2
  [*] --> Off
  Off --> FadeIn: C pressed, slot set
  FadeIn --> On: k = 1
  On --> FadeOut: C pressed
  FadeOut --> Off: k = 0, slot null
  state On {
    [*] --> WaitMask
    WaitMask --> Masked: first mask
    Masked --> WaitMask: resetMask
  }
```
- `WaitMask` and `Masked` exist only for `person: 'cut'`.
- A scene change is not an event in this diagram. The overlay is engine state, like `fade` and `shots` (research §3.6).
- At `k = 0` the overlay draws the scene unchanged, so setting and clearing the slot is not visible.

## Camera worker lifetime
- The overlay module holds ONE mask user through `camera/users.ts` `use(mask)` (a pure counter, research §1.3). It holds it from `FadeIn` until `Off`, and only when the look has `person: 'cut'`.
- This user lives outside every scene `Live`. While it is held, `count() > 0` (`camera.ts:289`), so a scene change cannot reach the retire branch (`camera.ts:307-312`). The mask does not reset on a scene change (research §3, line 71).
- Switch off in a scene with no camera: the count reaches 0 and the worker retires (`camera.ts:307-312`).
- Switch on again: a new worker spawns (`camera.ts:298-301`). The first-mask delay is unmeasured (gap G1). Until the first mask, the plate and the line show; the person joins them.
- `// ponytail:` no linger on the user. If G1 shows a visible wait, hold the user for N seconds after switch-off.
- `person: 'full'` and `'off'` take no mask user. The picture still uploads without a worker (research §1.2, `camera.ts:489-495`).
- Cost of `'cut'`: every scene now pays what a camera scene pays today: the worker at about 28 ms per mask, about 27 masks/s, and camera GL 2.3 ms p95 (research §6.4; earlier measurements, not re-measured).

## Failure modes
| case | behaviour |
|---|---|
| no camera (`!cam.live` or `cam.w = 0`) | The camera term is 0. Frame, line and backdrop still draw, as `native/frame` does today (research §6.5). If a USB camera drops mid-set, the layout holds |
| "Camera picture hidden" (`cam.video = false`, `camera.ts:152`) | As no camera. One switch hides the picture everywhere (`scenes/camera.ts:51`) |
| `'cut'` with no mask yet, or `resetMask()` after `STUCK_MS` (`camera.ts:285-288`) | `cam.mask` is all-zero (`camera.ts:147`), so the person is absent and the plate stays. The person returns with the next good mask. The whole picture is never a fallback: it would show the room |
| worker recycle | Make-before-break (`camera.ts:290-297`): the mask continues |
| context loss | The overlay owns one program made by `fullscreenProgram` (`engine.ts:85`), like `copy` (`:92`) and `tint` (`:226`). It must follow their restore path (gap G3). `cam.tex` and `cam.mask` belong to `camera.ts` and keep their own path |
| a camera scene under the overlay | The person shows twice: in the scene and in the plate. No rule in this step (Decision D5) |

## Frame order (unchanged)
`tick(now)` (`app.ts:641`) updates `cam.mask` before `render()` (`app.ts:703`). The overlay reads this frame's mask, as a camera scene does (research §1.4, §2.1).
