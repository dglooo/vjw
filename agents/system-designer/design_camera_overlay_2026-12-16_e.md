# Design: global camera overlay · part e: Variant A

## Variant A: blended plate
**Summary.** The stage pass stays as it is. One new pass blends the plate and the line over the stage, before the heat post. This is the simplest thing that meets the brief.

```mermaid
flowchart LR
  SA["scene A into shot a"] --> SP["stage pass<br/>engine.ts:252-255"]
  SB["scene B into shot b"] --> SP
  SP --> PL["plate pass<br/>blended over the stage"]
  CAM["cam.tex, cam.mask, cam.ref"] --> PL
  LOOK["LOOKS row"] --> PU["plateUniforms"] --> PL
  PL --> HP["heat post<br/>engine.ts:256-266"] --> CV["stage canvas"] --> REC["MediaRecorder"]
```

**Where it draws.** `engine.ts`, between line 255 and line 256: after `copy` / the transition, before `const g = post.gain - 1`.
- It runs before the early return at `:257`.
- The slot function enables the premultiplied blend of `engine.ts:264` and disables blend before it returns, because `render()` can return at `:257` with blend off.

**Modules and files.**
| file | change |
|---|---|
| `web/src/camera/overlay.ts` (new) | `OverlayLook`, `LOOKS`, the switch, `plateUniforms()`, the plate program, the mask user, `k` |
| `web/src/gl/engine.ts` | the slot + `setStageOverlay()`, in the style of `setTransition` (`:166-170`); one call in `render()` |
| `web/src/app.ts` | `KeyC`; restore the switch at start |
| `web/src/ui/Overlay.tsx`, store | the button, the look list; fields `camOverlay`, `camLook` |

`live.ts`, the scene documents, `recorder.ts` and `camera.ts` do not change.

**Contracts.**
```ts
// gl/engine.ts
/** Called between the stage pass and the heat post. null = nothing is drawn. */
export function setStageOverlay(draw: ((uRes: number[]) => void) | null): void

// camera/overlay.ts
export function setCamOverlay(on: boolean): void
export function setCamLook(name: string): void
export function plateUniforms(look: OverlayLook, k: number, stage: { w: number; h: number },
  camera: { w: number; h: number; live: boolean; video: boolean }): Record<string, number | number[]>
```

**Reuse.** Part `_d`. No donor code. No new dependency.

**Acceptance.**
| criterion | how |
|---|---|
| any scene, scene changes | the pass is engine state; no scene `Live` owns it |
| fades | it draws once, over the transition result. The transition never warps the camera |
| worker lifetime, failure modes | part `_c` |
| flash, REC, harness | part `_d` |
| the one control | part `_b` |
| cost per frame | +1 blended pass at stage size: 3 texture reads (picture, mask, `cam.ref`) + the SDF. No target. `'cut'` adds the worker cost (part `_c`) |
| Light | `'full'` and `'off'` run no worker. The plate is drawn at stage size, so the governor's scale (.6 to .75, STATE HEAD) does not soften the line |
| look is data | `LOOKS` rows, without `scene` |

**Ceiling.** The scene cannot move or scale.
- `side: 'out'` shows the part of the scene under the window (a crop). The whole scene is never inside the frame.
- `half` and `third` leave the scene's centre on the seam between scene and camera.

**Roadmap.** `setCamOverlay` and `setCamLook` are plain functions. MIDI, a set-list cue or the director can call them later (backlog 7 and 9, STATE HEAD line 7). Nothing is built for that now. Electron is not affected: the overlay is canvas pixels.

**Risks.**
- A small plate minifies the picture without mipmaps: shimmer on fine detail. Lever: a 4-tap box in the plate shader.
- The pass covers the stage even for a small plate. `// ponytail:` scissor to the plate's bounding box if the pass shows in the frame-time report.
- The overlay shows on the E and G screens too: they show the same canvas (research §2.6; Decision D6).

**Effort.** S.
