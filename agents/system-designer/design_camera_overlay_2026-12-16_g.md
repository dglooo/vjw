# Design: global camera overlay · part g: Variant B, 2 of 2

**Acceptance.**
| criterion | how |
|---|---|
| any scene, scene changes | as A: engine state, outside every scene `Live` |
| fades | the transition result is a texture first (shot `c`). The overlay is drawn once on it. The transition never warps the camera |
| scene behind / inside the frame | `side` + `scene.*`: a crop (`zoom` 1), the whole scene in the window (`zoom` = the frame's size), a re-centred scene for `half` and `third` |
| cost per frame, no fade | 0 extra passes: the plate pass replaces `copy`. That one pass has 3 more texture reads and the SDF |
| cost per frame, fade | +1 pass at shot size (the transition into `c`). The plate pass replaces the stage-size transition |
| memory | +1 RGBA8 target at shot size |
| worker lifetime, failure modes | part `_c` |
| flash, REC, harness | part `_d`. The heat post still runs after the plate pass |
| the one control | part `_b` |
| Light | as A. The plate and the line are drawn at stage size, not at the governor's scale |
| overlay off | lines 252-255 untouched; PIN and H2 unchanged |
| look is data | `LOOKS` rows, with `scene` |

**Failure modes added by B.**
- Resize and context loss: target `c` must follow `shots` (the same create, resize and restore path; gap G3).
- `// ponytail:` `c` is allocated with `shots`, always. Make it lazy only if VRAM matters. Gap G4 asks whether a `temps` target is already free at that point; then B allocates nothing.
- While the slot is set, the overlay owns the stage pass. If the plate program fails to link at start, the module must leave the slot null, so the stage keeps today's pass.

**Risks.**
- In a fade, the transition runs at shot size, not at stage size. The shape edges of iris and wipe transitions are softer when the governor's scale is below 1. This happens only in a fade and only with the overlay on.
- ⚠️ Assumption, needs confirmation: the transition draws correctly into a shot-size target when `uRes` is that target's size. `copy` computes `gl_FragCoord.xy / uRes` (`engine.ts:98`) and scenes already draw into shot targets. The transition wrapper itself was not read (gap G2).
- `render()` is the hottest function in the app. The branch is about 8 lines, and the off path keeps today's code.
- A zoomed-out scene is minified without mipmaps: shimmer on fine detail. Same lever as A (a 4-tap box).
- Switching on in the middle of a fade moves that fade's transition from stage size to shot size. At `k = 0` the picture is otherwise the same.
- The three risks of A (part `_e`).

**Roadmap.**
- As A: plain functions for MIDI, set-list cues and the director.
- The scene is a texture in the last pass. A later look that treats the scene (a blurred scene behind the person; research §10.3 "blur only the plate") needs no new target. Nothing is built for that now.
- B to C stays open: an `OverlayLook` row converts to one frame layer and one camera layer.

**Effort.** M: Variant A, plus the third target and the branch in `render()`.

**Order of work if the lead wants the smallest first step.** A is a strict subset of B: the same module, the same data without `scene`, the same shader chunks. A can ship first and B is a delta on it. The slot type changes once (one more argument).
