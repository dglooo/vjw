# Design: global camera overlay · part f: Variant B, 1 of 2

## Variant B: stage compositor
**Summary.** B is Variant A's module, look data and shader chunks, with one difference. While the overlay is on, the plate pass IS the stage pass. It reads the mixed scene as a texture and writes the final pixel: the scene at `sceneUv`, the plate over it, then the line. So the look can place and zoom the scene (`scene.x`, `scene.y`, `scene.zoom`).

```mermaid
flowchart LR
  SA["scene A into shot a"] -->|no fade| PL
  SA --> TR["transition into shot c<br/>fade only"]
  SB["scene B into shot b"] --> TR --> PL["plate pass = stage pass"]
  CAM["cam.tex, cam.mask, cam.ref"] --> PL
  LOOK["LOOKS row"] --> PU["plateUniforms"] --> PL
  PL --> HP["heat post<br/>engine.ts:256-266"] --> CV["stage canvas"] --> REC["MediaRecorder"]
```

```mermaid
sequenceDiagram
  participant App as app.ts frame
  participant Cam as camera.ts
  participant Eng as engine.render
  participant Ov as camera/overlay.ts
  App->>Cam: tick(now), app.ts 641
  App->>Eng: render, app.ts 703
  Eng->>Eng: drawScene from into a, to into b, lines 250-251
  alt slot set, overlay on
    opt fade, shot.to is set
      Eng->>Eng: transition of a and b into shot c
    end
    Eng->>Ov: draw(uRes, a or c)
    Ov-->>Eng: final stage pixels
  else slot null, overlay off
    Eng->>Eng: lines 252-255, unchanged
  end
  Eng->>Eng: heat post, lines 256-266
```

**Where it draws.** `engine.ts:252-255`. With the slot set, `render()` does not run `copy` or the stage-size transition. Instead:
1. In a fade, it binds shot `c` and runs the transition call of `:255` with `uRes` = the size of `c`.
2. It binds the stage and calls the slot with the scene texture: `a` without a fade, `c` in a fade.

With the slot null, lines 252-255 run exactly as today.

**Changes on top of A.**
| file | change |
|---|---|
| `web/src/gl/engine.ts` | a third shot-size RGBA8 target beside `shots` (`:124`; resized in `setOutput`, `:173-177`); the branch above |
| `web/src/camera/overlay.ts` | the shader reads `uScene`; `plateUniforms` also returns the scene transform; `OverlayLook.scene` |

**Contract (replaces A's slot type).**
```ts
// gl/engine.ts
/** Set: the overlay writes the stage from `scene` (shot a, or the transition result). null: today's stage pass. */
export function setStageOverlay(draw: ((uRes: number[], scene: WebGLTexture) => void) | null): void
```
- `sceneUv = (uv - scene.xy) / scene.zoom + 0.5`. `k` slews it from the identity, so switching on moves the scene into place instead of cutting.
- Outside 0..1 the scene is black.
- With the identity (`.5, .5, 1`) the read is `texture(uScene, gl_FragCoord.xy / uRes)`. That is the expression of `copy` (`engine.ts:98`), so the uncovered scene is today's picture.
- The pass is opaque. It needs no GL blend state.

**Layout rows that only B can draw.**
| row | values |
|---|---|
| `window`, whole scene | `side: 'out'`, `scene.zoom` = the frame's size: the whole scene sits inside the frame |
| `half` | the frame is one half of the stage and holds the camera; `scene.x` = the centre of the other half |
| `third` | as `half`, split 2 : 1 (research §10.1) |
