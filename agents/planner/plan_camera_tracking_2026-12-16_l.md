# Plan: camera point tracking · part l: steps S4.3, S4.4 (CP4, the page contract 2 of 2)

### S4.3 [x] The two textures, the channel link, the toy claim
Invoke the `ponytail` skill (full) before writing code.
- **Goal:** rule P7 (rev 2 `_response_h` "Textures") and P1 site 1 (the claim). This is the first visible slice.
- **Files:** `web/src/camera/camera.ts`, `web/src/gl/live.ts`.
- **Behaviour:**
  - `glSide()` (:36) makes `cam.hands` (21 × 3) and `cam.face` (1024 × 4): RGBA32F, NEAREST, CLAMP_TO_EDGE, zero-filled. They join the `cam` record (:145) beside `cam.mask`. They always exist at full size.
  - Upload, in the camera's GL tick: `pack()` + two `texSubImage2D` (FLOAT) when a points message arrived since the last frame (S3.3's mark), and also on every render frame in which `points.tick` returned true. So the `a` texels follow `on` to 0 after the lane stops.
  - `live.ts` `link()` (:694-699): the kinds `hands` and `face` give `cam.hands` and `cam.face`.
  - The claim at :582: the mask claim as today, plus `usePoints(!own && tp ? readsPoints(tp) : 0)`. One release frees both. A library tile claims nothing.
- **Tests:** none new in node (`pack` is T-PT12; the parse is P-CH1).
- **Done:** GATES. One browser check with the switch on, on `tracking.mjpeg` or a real camera, in the shader editor (G): a toy with `// @channel1 hands` and `#include <points>` that adds, for each `side`, `t.a` × a small disc at `ptStage(t.xy)`, where `t = ptHand(<channel 1>, side, 8)`. The disc sits on each index fingertip, fades when the hand leaves and fades when the switch goes off. The report holds the toy's full text (the lead pastes it for the CP4 demo) and one frame-time number.
- **Depends:** S4.1, S4.2. **npm deps:** none. **Donor:** none.
- **Changed during implementation:** (1) The upload runs at the head of `tick()`, before its no-camera early return, not inside `camGl()`: `camGl()` runs only on a fresh mask or image, and after the camera stops the `a` texels must still follow `on` to 0. (2) `pack()`'s two arrays live at module level in `camera.ts` and are the zero-filled source of the two textures at creation. (3) The browser check put the toy into G's draft over the AI channel (`scene.put`, one toy layer), not by typing. (4) After the switch goes off, the second hand's disc can wait up to `GAP` (0.5 s) behind the first hand's ramp (I-PT1: one gate for the three slots), so both discs are dark within ≈ 0.7 s, not 0.2 s.

### S4.4 [x] The sources go live: `fill()`, the binding claim, the trigger hysteresis
Invoke the `ponytail` skill (full) before writing code.
- **Goal:** rule P6's wiring, P1 site 2, and the caller's side of C6.
- **Files:** `web/src/app.ts`, `web/src/gl/live.ts`.
- **Behaviour:**
  - `app.ts`: after the `src.presence` line (:650): `fill(pts, cam.xf, src)`.
  - `live.ts` `bindInto` (:607): bits = the OR of `pointBits(b.source)` over the bindings it binds. Each owner (a layer, a node, the post) holds one `usePoints(bits)` claim, under the `!own` rule. A rebind that changes the bits releases and claims again. The owner's dispose releases.
  - The `level()` caller (:855) passes `h` = .1 when `pointBits` of the binding's source is not 0, else 0. So every audio binding keeps today's rule.
  - C9 needs no code: with the analyser off `gain()` idles the point sources (T-PT9). The textures keep tracking.
  - P1 site 3 (the overlay's claim) is not built: no look follows the person in this epic.
- **Tests:** none new in node, unless the bits reduce becomes a helper: then one test for it.
- **Done:** GATES. One browser check with the switch on: (1) bind `handLX` to an input in the Panel: the value follows the hand; (2) bind `pinchL` to a `bool` or `event` input: one event per pinch; (3) remove the binding, with no points toy open: `__cam.idle()[1]` is true within 1 s. One frame-time number.
- **Depends:** S4.3, S2.6. **npm deps:** none. **Donor:** none.
- **Changed during implementation:** (1) `bindAll()` takes every owner's new claim, then releases the previous call's claims (`was`), on every rebind, not only when the bits change: within one task the count never drops to 0, so need() sees the same. Only the bindings that bind count, and an owner with bits 0 holds no claim. (2) L12 lives in `camera/points.ts` `reset()` (stop(), then each slot reads never seen: `last` −∞, pinch, grip, spread, mouth 0), called by `setCamPoints(false)` in `camera/camera.ts`. Three guards come with it: `onPoints` steps no reply while need() is 0 (a reply between the switch-off and the lane's retire at the next tick would undo the reset); `live()` needs `last` > −∞ (a reset slot holds no hand, so its next hand restarts the One Euro filters; else Δt = ∞ gives NaN); `fill()`'s `headSize` reads 0 for a face never seen (the points hold for the textures' fade). T-PT9's switch-off case is in `points.test.ts` (reset and fill live there). (3) The browser check bound a check toy's `bool` uniforms with release 0, so one pinch in `src` is one pinch in the bound value; the events were read off the stage.
