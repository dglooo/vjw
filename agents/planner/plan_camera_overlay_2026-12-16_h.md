# Plan: camera overlay · part h: steps S2.1–S2.4

### S2.1 [x] The AI still fails closed (§R3 layer 2)
Invoke the `ponytail` skill (full) before writing code.
- **Goal:** `still()` never encodes a frame with the overlay in it.
- **Files:** `web/src/editor/Shader.tsx`, `web/src/camera/overlay.ts`, `web/src/editor/Shader.test.ts` (new).
- **Reads:** `Shader.tsx:84-107`; `_response_f` §R3.
- **Behaviour:** a helper beside `camOverlayDrawn` takes `drawn`, `raf` and a callback. It calls the callback inside the first animation-frame callback in which `drawn()` is false. Otherwise it asks for the next frame. `still()` copies the stage through it, inside that same callback (no `await` before the copy). `in3s` (`:103`) still ends the wait: "no still" after 3 s.
- **Tests:** T-OV5c. Flag true on every frame: 0 copies, and the 3 s race answers null. Flag true for 2 frames, then false: 1 copy, in frame 3.
- **Done:** GATES.
- **Needs:** S1.5.

**Changed during implementation:** the helper is `whenOverlayOff(drawn, raf, fn)`. T-OV5c drives it with still()'s copy callback and in3s's 3 s race rebuilt in the test (fake timers, a fake rAF every 16 ms): importing Shader.tsx in Node pulls in the whole app. The unit test therefore does not see still()'s wiring; E1 (S2.5 `overlay-still-ai --control`) does.

### S2.2 [x] The tool-bar button and the look list
Invoke the `ponytail` skill (full) before writing code.
- **Goal:** the one control on screen, and the look pick.
- **Files:** `web/src/ui/Overlay.tsx` (+ its icon or CSS file, only when the button needs one).
- **Reads:** `Overlay.tsx:193-210`, `:252-280`, `:336-344`; design `_b` "Control and persistence".
- **Behaviour:** one `Tool` beside Text (`:339`): label Camera, key C, `aria-pressed` = `camOverlay`, click = `setCamOverlay`. In the Camera menu: the names of `LOOKS`, the current one marked, click = `setCamLook`. No key steps the looks. Nothing is added on the editor screens.
- **Tests:** none: no logic. T-PER1 covers the setters.
- **Done:** GATES; one browser check: steps 1 and 2 of the CP2 demo.
- **Needs:** S1.5.
- **Changed during implementation:** the look names sit under their own heading, "Camera overlay", in the Camera menu (input popover). Why: under the "Camera" heading the five names read as more camera devices (both lists are `.opt` rows with a check).

### S2.3 [x] `KeyC` on the MIDI pads (D9)
Invoke the `ponytail` skill (full) before writing code.
- **Goal:** a pad presses C; a pad train cannot strobe.
- **Files:** `web/src/midi.ts`, `web/src/midi.test.ts`, `web/src/camera/overlay.test.ts`.
- **Reads:** `midi.ts:12-25`, `:50-56`, `:80-90`; `ui/Midi.tsx:25-35`; `_response_d` §R1 "MIDI pads".
- **Behaviour:** `KEYS` gains `KeyC: 'camera overlay on/off'`. The `KEYS` comment says why this pad is not a strobe pad: its light is `k` under I-OV1.
- **Tests:** T-OV7 (`mappingsOf` keeps `{ kind: 'key', code: 'KeyC' }`). T-OV7b (8 pad hits per second for 5 s through the midi path flip `on`; `stepSwitch` runs at 60 steps/s; every closed 1 s holds ≤ 2 ramp starts).
- **Done:** GATES, with T-OV1 green in the same run.
- **Needs:** CP1 passed: S1.1 merged with T-OV1 green, and `overlay-8hz` PASS.

### S2.4 [x] Rows `overlay-G`, `overlay-ctx`, `overlay-fail`
Invoke the `ponytail` skill (full) before writing code.
- **Goal:** the editor-screen rule, the context loss and the failed link, on the real page.
- **Files:** `web/scripts/overlay-runner.mjs`.
- **Reads:** the runner's `overlayOn` and `mutant`; `app.ts:100-112` (the context-loss reload).
- **Behaviour:**
  1. `overlay-G` (T-OV5d): look `card`, probe backdrop, overlay on. Press `KeyG`. From 0.7 s after it, sample 1 s. PASS: 0 probe pixels on the stage.
  2. `overlay-ctx` (T-CTX1): look `card`, probe backdrop, overlay on. Lose the stage's context with `WEBGL_lose_context`. PASS: the page reloads, and the probe plate is back within 2 s of the reload.
  3. `overlay-fail` (T-FAIL1b): a mutant breaks the plate's FS in `/src/camera/overlay.ts`; overlay on. PASS: over 2 s the stage's luma changes in ≥ 1 sample per second, and no probe pixel shows. Nothing of the broken FS is committed.
- **Tests:** `overlay-G --control` (no key press: the probe stays, so the check must fail).
- **Done:** GATES; the three rows exit 0; the control exits 0.
- **Needs:** S1.6.
- **Changed during implementation:** (1) E3: `overlay-G --control` serves `overlay.ts` with `editing: false` (1 replacement). Its check is `probeStays` (≥ 1 read after G holds the probe), so a caught control exits 0, by the plan's `--control` rule (§ Conventions), not 1 as E3 wrote. Why: with exit 1 = caught, a crash or a timeout (also exit 1) would read as a catch. (2) E3's no-press run is the first second of every `overlay-G` run, the control's included: 1 s of reads with no key, and each read must hold the probe, else BLOCKED (exit 2). So every PASS carries its own meter proof. (3) G on a scene with no Shadertoy cuts to a new draft (`Shader.tsx:180`). The draft's palette (`new.glsl`, cos phases 0 / 2.1 / 4.2) cannot reach the probe: r and b are never both ≥ 247. (4) `overlay-ctx` puts the probe into the served `overlay.ts` (`Object.assign(LOOKS.card, …)` before `export const RAMP`), because a patch at run time is lost on the reload. The overlay goes on through the app's setters (`setCamLook`, `setCamOverlay`), so the reloaded page reads what the app wrote, not what an init script wrote. The 2 s run from the reload's navigation start (the new document's `performance.now()`). Headless Chrome runs the audio context at load, so the app restarts and reopens the saved camera with no Start click. `backAt` = the first read with the probe and the slot set, so it is an upper bound. (5) `overlay-fail` (M4): scene `builtin:cosmic-portal-hdr` with the fake camera live, so a linked FS would draw the probe. The mutant changes `mix(` to `mixx(` in the FS's last statement. "Luma changes in ≥ 1 sample per second" = `movesPerS`, the least count of changed samples over each whole second; `selftest` checks it. (6) `open()` is split: `ready()` is its part after the navigation, reused after the reload.
  - Runs (M4 ANGLE Metal, `39070ab`, port 5194): `overlay-G` exit 0: 47 reads with no key, min probe share .0787 of the stage; from 0.7 s after G, 60 reads, 0 with the probe. `overlay-G --control` exit 0: mutant 1, 49 of 49 reads after G hold the probe (max .0802). `overlay-ctx` exit 0: probe .0803 before the loss; a new document; `camOverlay` true, `camLook` card; reads from 418 ms; plate back at 685 ms after the reload's navigation start. `overlay-fail` exit 0: mutant 1; overlay off: 112 frames, ≥ 51 luma moves per s; overlay on: 120 frames, ≥ 58 moves per s, slot never set, 71 reads with 0 probe; the twgl log shows the `mixx` compile error. Frame time (reported): p50 16.7 ms, p95 16.7 ms. Evidence: `scratchpad/overlay-runner/overlay-G/`, `overlay-ctx/`, `overlay-fail/`.
