# Design: global camera overlay (camera over any scene)

## TL;DR
- The engine draws the camera overlay, not a scene: one pass in `gl/engine.ts render()` at the stage pass (`:252-255`), before the heat post (`:256-266`). No scene owns it, so cuts, drops, fades and `prepare()` cannot remove it.
- The look is one flat `OverlayLook` value (8 fields, part `_b`). Layouts are named rows of that type. The user's screenshot becomes one more row.
- **A, blended plate (S):** the plate is blended over the finished stage pass. Simplest. The scene cannot move: "scene inside" is a crop, and half / third layouts leave the scene's centre on the seam.
- **B, stage compositor (M, recommended):** while the overlay is on, its pass is the stage pass. It reads the mixed scene and the camera and writes the final pixel, so the scene can be placed and zoomed. No extra pass without a fade; one shot-size pass and one target more in a fade.
- **C, overlay scene (L):** the look is a scene document drawn by the `live.ts` compositor (the vs3 "layer"). Audio bindings come free; 6 extra passes, a data-model mark, changes in `live.ts` and `library.ts`.

## Freshness
2026-12-16 · source_commit c928066 (dev) · brief `design_camera_overlay_2026-12-16`.

Read:
- `agents/STATE.md` HEAD (lines 1-55).
- `agents/research/research_camera_overlay_2026-12-16.md` TL;DR, §1-§7, §9, §10 (lines 1-135, 173-200). §8 is outside the brief's range; only TL;DR line 8 is used for the pop-out.
- `web/src/gl/engine.ts:230-275`; `web/src/camera/camera.ts:140-160`, `:280-320`.
- One extra narrow read: a grep of `engine.ts` for `gl_FragCoord|uRes|fullscreenProgram` (hits `:85`, `:92-98`, `:116`, `:226`).

Not read: `thoughts/spec_*.md`, `live.ts`, `scenes/*.ts`, `app.ts`, `camera/users.ts`, `camera/xf.ts`, `ui/Overlay.tsx`. Every fact about them is quoted from the research with its file:line. The brief names no spec section, so the acceptance list is the brief's.

## Parts
| file | content |
|---|---|
| this file | TL;DR, Freshness, Constraints, Terms |
| `_b.md` | Look data; control and persistence |
| `_c.md` | Shared by A and B (1): lifecycle, worker lifetime, failure modes |
| `_d.md` | Shared by A and B (2): flash, REC and harness, reuse and additions |
| `_e.md` | Variant A: blended plate |
| `_f.md`, `_g.md` | Variant B: stage compositor |
| `_h.md` | Variant C: overlay scene |
| `_i.md` | Comparison, Rejected, Recommendation |
| `_j.md` | Decision needed, Research gaps |

## Constraints
1. The stack is locked (CLAUDE.md § Stack): WebGL2, MediaRecorder, Chrome-first. No variant adds a dependency.
2. From the brief:
   - The overlay switches on over any scene and survives every scene change.
   - The app-wide flash gate (3 flashes/s, `post.ts`) applies.
   - REC records the overlay.
   - HW profile Light stays usable.
   - Harnesses use the fake camera only.
   - The look is data.
3. Overlay off = today's frame, bit for bit. PIN and H2 depend on it (STATE HEAD).
4. No ms value in this design is measured. Costs are pass counts. The coder's report carries the frame-time number.
5. Licence (CLAUDE.md § Constraints): record provenance only. `FRAME_SDF` is already in the repo ("after Inigo Quilez, MIT", `frame.ts:10-11`). Variant C follows the vs3 layer by analogy; vs3 is proprietary early access (research §7), so no code is copied.
6. Not in this step: a look editor panel, automatic show / hide by the director, a second camera, audio bindings in A and B.

## Terms (one term per thing)
- **scene**: the mixed show picture: scene A, or the transition of A and B.
- **frame**: the shape from `FRAME_SDF`, with its line and glow.
- **plate**: the area that holds the backdrop and the camera picture. It is the inside of the frame (`side: 'in'`) or the outside (`side: 'out'`).
- **stage pass**: `engine.ts:252-255`, the pass that writes the scene to the stage canvas.
- **slot**: one module variable in `engine.ts` that holds the overlay's draw function, or null.
- Code prefix `camOverlay`: `ui/Overlay.tsx` and Auto-style's "overlay" (`engine.ts:236`) already use the bare word.
