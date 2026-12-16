# Plan: camera overlay · part g: steps S1.4–S1.6

### S1.4 [x] `plateUniforms`, the plate shader, the program
Invoke the `ponytail` skill (full) before writing code.
- **Goal:** the look value becomes uniforms and one opaque pass.
- **Files:** `web/src/camera/overlay.ts`, `web/src/camera/overlay.test.ts`.
- **Reads:** design `_b` (table, line 32), `_d` "Reuse", `_f` "Contract"; `_response_b` C7, C8, C9; `scenes/frame.ts:17-53`; `camera/xf.ts`.
- **Behaviour:**
  1. `plateUniforms` (CP1 contract). Frame: `frameUniforms({ ...look.frame, pulse: 0, width: look.line.width }, out)` (C8). Picture: `coverFit` with the plate's box, then the crop `cam.*`. Scene: `sceneUv = (uv − scene.xy) / scene.zoom + 0.5`, slewed by `k` from the identity. `k` scales every light term. A camera size of 0 gives finite values. The function takes no "picture" flag: hiding goes through `k` only (N1).
  2. The FS joins `FRAME_SDF`, the two chunks of S1.3 and the scene read. Pixel order: scene, backdrop, picture, line and glow; with `popout` the person is above the line. An inside test of `c` in [0,1]² multiplies the picture and the mask, after the shared chunk (C9). Outside 0..1 the scene is black. With the identity the scene read is `texture(uScene, gl_FragCoord.xy / uRes)`. The pass is opaque: no GL blend state.
  3. The picture uses the dim term with `limit` 1 and `cam.ref`. The mirror is `cam.xf[0] < 0`.
  4. `program(VS, FS)` at import (C7). The slot's draw function calls `draw(info, uniforms)` with `cam.tex`, `cam.mask`, `cam.ref` and the scene texture.
- **Tests:** T-OV6 (every row × `k` 0, .5, 1 × camera on and off, and a zero-size frame: every value finite). T-OV3b (`picture` turns false at `k = 1`: the picture term changes only as `k` ramps; no jump inside one step).
- **Done:** GATES.
- **Needs:** S1.1, S1.2, S1.3.
- **Changed during implementation:** (1) The slot's draw function is `drawPlate(look, k, uRes, scene)` (exported). The switch state that gives the look and `k` is S1.5's (S1.1 note 4). S1.5 passes `(uRes, scene) => drawPlate(LOOKS[sw.shown], sw.k, uRes, scene)` to `setStageOverlay` and returns at once on a null program (`info`, module-local). (2) "The plate's box" = the frame's box clipped to the stage (`side: 'in'`), or the stage (`'out'`). Unclipped, `cutout` (aspect 4, size 1.2) would fit the person to 4.8 × 1.2 stage heights. Clipped, `half` fits the picture to the visible left half. The box ignores `rotation` (`shortcut:` comment; every row has 0). (3) `cam.x`, `cam.y` = the crop's centre in the shown picture, y up (the look's convention); `zoom` > 1 crops in. With a mirror, the shown left is the camera's right. The type comment says so. (4) Line width 0 sets `uColor.a` to 0: no line and no glow. native/frame's maths alone leaves a hairline of up to 0.5 coverage at width 0. (5) Guards for finite values: the box ≥ 1 px; a camera of size 0 fits with the box's own aspect. (6) T-OV3b stays in S1.1 (E6). Here P-UV1 asserts that the picture's share `uPic` is `k` itself. Plan-local checks: P-UV1 (k 0 = identity with no light, cutout/half fit, the mirror, the crop, the window's scene placement) and P-DRAW1 (`draw` gets `info`, the uniforms, `cam.tex`, `cam.mask`, `cam.ref`, the scene; the mirror from `cam.xf[0] < 0`). Mutants 11/11 killed (scratch `scratchpad/s14/mutants.mjs`). (7) Browser check (scratch `scratchpad/s14/plate-check.mjs`, fake camera, slot set by hand): the FS compiles and links on M4 ANGLE Metal, with 0 console errors. Probes on a flat scene: k 0 = the scene at every pixel; the card's backdrop probe exact (255,0,255); the line core (255,172,223); the window shows the scene inside and the picture outside. Stills of the 5 rows in `scratchpad/s14/`. (8) RUN `pin`: own base `pin --capture` on fd9f1ed exit 0 (5 STABLE). Compare on 9f27fbe exit 0: the 5 STABLE hashes equal the base.

### S1.5 [ ] Wiring: store, persistence, the per-frame call, key C
Invoke the `ponytail` skill (full) before writing code.
- **Goal:** the CP1 demo.
- **Files:** `web/src/camera/overlay.ts` (+ its test), `web/src/store.ts`, `web/src/app.ts`.
- **Reads:** `scenes/text.ts:62-70`, `scenes/text.test.ts:75-85` (the pattern); `store.ts:40-55`; `app.ts:257-280`, `:640-646`, `:704-707`; `_response_e`.
- **Behaviour:**
  1. `store`: `camOverlay`, `camLook`. `setCamOverlay` and `setCamLook` follow the text switch. At import the store takes `vjw.camOverlay` (`'1'` = on; default off) and `vjw.camLook` (an unknown name = the first row).
  2. `camOverlayFrame(t)`: it returns at once when the program is null. Else it reads `on`, `pick`, `editing` (`store.editor || store.shader`) and `picture` (`cam.live && cam.video && cam.w > 0`), then calls `stepSwitch` and `hold`. It calls `setStageOverlay(draw)` when `k` leaves 0 and `setStageOverlay(null)` when `k` returns to 0. `camOverlayDrawn` answers that state.
  3. `app.ts`: the call after `camTick(now)` (`:644`), with real seconds. `case 'KeyC'` flips the switch through `setCamOverlay`. The key never opens a camera prompt.
  4. `KeyC` does NOT enter `midi.ts` in this step (D9).
- **Tests:** T-PER1 (4 cases; the module is imported again on a `localStorage` stub). T-FAIL1 (`program` mocked to null: no slot set through a whole on ramp, `camOverlayDrawn()` false, the mask count stays 0).
- **Done:** GATES; RUN `pin` exits 0 with the switch off. One browser check in `npm run dev`: the CP1 demo, and the browser takes no default action on C (D3, G9).
- **Report:** one frame-time number on one scene, overlay on and off.
- **Needs:** S1.4.

### S1.6 [ ] Rows `overlay-8hz`, `overlay-survive`
Invoke the `ponytail` skill (full) before writing code.
- **Goal:** the flash bound and the survival, measured on the real stage.
- **Files:** `web/scripts/overlay-runner.mjs`.
- **Reads:** the runner's `base-8hz`; `_response_d` "H2 row"; skeptic recheck `_b` :11 (N2).
- **Behaviour:**
  1. `overlayOn(look, patch)`: an init script sets `vjw.camOverlay = '1'` and `vjw.camLook`; the patch is written into `LOOKS[look]` in the page (a probe or a white backdrop).
  2. `overlay-8hz` (T-OV-8HZ, N2): the `base-8hz` run (the track, the `post.exposure` jump), look `window` with a white backdrop, and key `KeyC` every 125 ms for 10 s through the keyboard. PASS: rule (a). JSON: max steps/s, ramp count, `__flash` onsets/s.
  3. `overlay-8hz --control`: a mutant sets `RAMP` and `GAP` near 0 in `/src/camera/overlay.ts`. The check must fail.
  4. `overlay-survive` (T-SURV1): look `card`, probe backdrop. After `k = 1` settles (0.7 s): one cut, one fade, one `prepare()` of another scene; sample every frame. PASS: the probe is in 100 % of the frames.
  5. `overlay-survive --control`: the runner switches the overlay off one frame after the cut. The check must fail.
- **Tests:** the two controls.
- **Done:** GATES; both rows exit 0; both controls exit 0.
- **Needs:** S1.5.
