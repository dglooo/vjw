# Design: global camera overlay · part d: shared by A and B (2)

## Flash
- The overlay has no audio-bound input, so it adds no flash source. Its values change only on a key press, and `k` slews that change.
- The camera picture uses the dim-only term of `native/camera` (`limit` = 1 with `cam.ref`, research §1.5, §1.6). A torch into the lens is dimmed as in a camera scene.
- The heat post (`engine.ts:256-266`; capped at 3/s by `postFor`, research §2.4) stays the last pass. It covers the overlay as it covers a camera inside a scene today (Decision D2).
- The `FLASH` branch (`engine.ts:241-246`) returns before the overlay. It is unchanged.
- An operator who presses the key faster than 3 times per second is outside the automatic gate, as with the text switch X today. `k` softens it.

## REC and harness
- REC needs no change. `canvas.captureStream()` reads the stage canvas (`recorder.ts:37-39`). The overlay is drawn on that canvas before the frame is presented.
- Harness: the fake camera of the H2 `camera` run, plus `vjw.camOverlay = '1'` set in init, as `pin.mjs` sets `vjw.profile` (STATE HEAD, HW profiles S2). Never the real camera.
- Overlay off: PIN and H2 give today's results (Constraint 3). This needs runner evidence from the lead.
- The cold-spawn delay (gap G1) is read in the same fake-camera run.

## Reuse and additions
| item | source | use |
|---|---|---|
| shape SDF + uniforms | `FRAME_SDF`, `frameUniforms` (`scenes/frame.ts:17-39`, `:46-52`; "after Inigo Quilez, MIT") | reused as they are. `OverlayLook.frame` has the field names of `native/frame` |
| inside test | `frameIn` (`live.ts:414-418`) | same rule: inside ends at the line's inner edge (`frame.ts:39`) |
| line and glow | the shader of `native/frame` (generator at `scenes/frame.ts:73-107`; the research gives no line range for its shader) | the chunk is exported, not copied (gap G5) |
| camera sample, mask edge, dim term | the shader of `native/camera` (`scenes/camera.ts:17-35`): `smoothstep(.35,.65)`, `limit` | the chunk is exported, not copied (gap G5) |
| cover fit and mirror | `camera/xf.ts:1-13` | called with the plate's aspect instead of the stage's (gap G6) |
| camera textures | `cam.tex`, `cam.mask`, `cam.ref`, `cam.live`, `cam.video`, `cam.w`, `cam.h` (`camera.ts:145-156`) | read only |
| worker hold | `camera/users.ts` `use(mask)` | one user (part `_c`) |
| program helper | `fullscreenProgram` (`engine.ts:85`) | one program |
| switch | the text-switch pattern (`scenes/text.ts:62-70`) | part `_b` |

Added: one fragment shader that joins these chunks; the pure `plateUniforms()`; the `LOOKS` rows; the slot in `engine.ts`.

Not reused in A and B:
- `native/camera`, `native/outline`, `native/frame` as layers, and `LayerDoc.clip`. They work only inside the `live.ts` compositor. Variant C uses them as they are.
- The outline of the person (`scenes/camera.ts:59-80`). It is not in the brief's list. It is one more field and one more exported chunk when the screenshot asks.

Picture and mask are sampled with one UV. A crop or a zoom of the plate cannot split the picture from its mask. This is the risk that `scenes/camera.ts:5-6` names for a zoom on the camera layer.

## Module boundary
```mermaid
flowchart LR
  APP["app.ts<br/>KeyC, start"] --> OV["camera/overlay.ts<br/>look, switch, k, program"]
  UI["ui/Overlay.tsx<br/>button, look list"] --> OV
  OV -->|setStageOverlay| ENG["gl/engine.ts<br/>slot, render"]
  OV -->|fullscreenProgram| ENG
  OV --> FR["scenes/frame.ts<br/>FRAME_SDF, frameUniforms"]
  OV --> CAM["camera/camera.ts<br/>cam"]
  OV --> US["camera/users.ts<br/>use"]
  ENG -.->|calls the slot| OV
```
The engine never imports the overlay module. It calls the function in the slot. That keeps the import graph free of a new cycle: `fullscreenProgram` lives in `engine.ts:85`, so the overlay module must import the engine.
