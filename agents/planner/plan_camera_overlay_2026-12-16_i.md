# Plan: camera overlay · part i: steps S2.5, S3.1, S3.2

### S2.5 [x] Rows `overlay-still-ai`, `overlay-rec`
Invoke the `ponytail` skill (full) before writing code.
- **Goal:** the two readers of the stage: the AI still never holds the plate, the recording holds it.
- **Files:** `web/scripts/overlay-runner.mjs`.
- **Reads:** `vite.config.ts:63-131` (the AI channel runs on the HMR socket); `editor/Shader.tsx:300-424` (the asks); the recorder module (design: `recorder.ts:37-39`); `_response_f` "Evidence".
- **Behaviour:**
  1. `overlay-still-ai` (T-OV5b): look `card`, probe backdrop, a scene without the probe colour. Open G. At once `POST /__ai/call` with `{ what: 'still' }`. Then a `scene.put` that answers with a still. PASS: 0 probe pixels in both PNGs. ⚠️ Assumption, needs confirmation: the AI channel is dead with `server.hmr: false`. If so, this row starts its server with HMR on and imports no app module after a file change.
  2. `overlay-rec` (T-REC1): look `card`, probe backdrop. Record 5 s through the app's own REC path. Decode the file in the page and sample ≥ 20 frames. PASS: ≥ 90 % of the frames hold probe pixels.
  3. `overlay-rec --control`: the same with the overlay off. PASS of the control: 0 % of the frames hold probe pixels.
- **Tests:** the control.
- **Done:** GATES; both rows exit 0; the control exits 0.
- **Needs:** S2.1, S2.4.
- **Changed during implementation:** (1) The assumption is false: with `server.hmr: false`, Vite 8 still sends custom events over the socket and still gives modules `import.meta.hot` (it blocks only update payloads). So `overlay-still-ai` runs with HMR off, like every other row. (2) The still is not asked at once after G. Why: isProbe (±8) sees the plate only at k ≈ 1, and after a settled plate the ramp down starts in the frame after G. So the E1 control's still would land at k < 1 and miss the plate. This comes from `stepSwitch`; that variant was not run. Now: a warm-up G makes the draft (the S2.4 palette), Escape closes it, and G opens again in the frame where the plate's ramp up restarts. I-OV1 then holds k = 1 from about 200 ms to 500 ms after that frame. The page POSTs `still` to `/__ai/call` 300 ms after that frame (same origin, timed on the page's frame clock). Meter: if the plate is not on when the still is asked, or the ask comes after 450 ms, the row is BLOCKED. The `scene.put` sends back the draft from `scene.get`. Both PNGs are written beside the row's JSON. (3) E1 control: the served `Shader.tsx` copies in the next frame without `whenOverlayOff` (1 replacement). It exits 0 when it catches the leak, by the runner's `--control` rule (S2.4 drift note), not 1 as E1 says. (4) M12: the card is patched flat (person off, with `cutout`'s frame and line), then recorded 1 s through KeyR. Error per channel (r / g / b): 0 / 1 / 1, ≤ 8 in 3 of 3 runs. In the `overlay-rec --control` run, the same pre-check runs first, then the overlay turns off for the 5 s take. The take comes from the app's own download (Playwright `download`, a temp file removed when the browser closes). The page decodes it with `requestVideoFrameCallback` while it plays. Runs (coder, M4, port 5194, 3 each): still-ai 0 (asked 300–302 ms, plate off 683–700 ms, still 697–716 ms, 0 probe px in both PNGs); --control 0 (still 330–355 ms, 18 419 probe px); rec 0 (218–286 frames, all with probe); --control 0 (244–277 frames, 0 with probe).

### S3.1 [ ] Rows `overlay-rows`, `overlay-still`
Invoke the `ponytail` skill (full) before writing code.
- **Goal:** each look row sits where its numbers say; the picture leaves no streak (C9).
- **Files:** `web/scripts/overlay-runner.mjs`.
- **Reads:** `camera/overlay.ts` (`LOOKS`, `plateUniforms`); `_response_b` C9.
- **Behaviour:**
  1. The static scene: the coder picks a built-in whose stage is constant at silence (two stills 1 s apart are equal with the overlay off) and records its id in the row.
  2. `overlay-rows` (T-VIS2): for `corner`, `card`, `window`, `half`, `cutout`, each with a probe backdrop. The row takes the box of the pixels that differ between overlay on and overlay off; for `side: 'out'` it takes the box of the unchanged window. PASS: every edge is within 2 px of the box computed from the row's numbers. Output: one downscaled PNG per row.
  3. `overlay-still` (T-VIS1): `card` with `popout`. PASS: 0 pixels differ from the overlay-off still outside the picture's rectangle (+ 2 px) and outside the reach of the line's glow.
- **Tests:** `overlay-rows --control`: the runner shifts one row's `frame.x` by .05 in the page after it computed the expected box. The check must fail.
- **Done:** GATES; both rows exit 0; the control exits 0.
- **Needs:** S2.4.

### S3.2 [ ] The numbers: the plate-pass timer, rows `overlay-cost`, `overlay-g1`
Invoke the `ponytail` skill (full) before writing code.
- **Goal:** the three C2 numbers and the cold-start time, reported.
- **Files:** `web/src/camera/camera.ts`, `web/src/camera/overlay.ts`, `web/src/app.ts`; `web/scripts/overlay-runner.mjs`.
- **Reads:** `camera.ts:196-202`, `:439-452`; `app.ts:188-200`, `:409-412`; `boot.tsx:8-12`; `_response_d` §R4; `_response_b` C10.
- **Behaviour:**
  1. `camera.ts`'s `timed` takes the array to fill (each query remembers its array). Under the flag of `camera.ts:200` only, the plate draw runs inside `timed`; `__cam.plateMs` exposes its array beside `gpuMs` (`app.ts:412`). Without the flag there is no query.
  2. `overlay-cost` (T-COST1): profile Light (`switchProfile`, `app.ts:192`), look `card` on and off, the 3 heaviest non-camera scenes by the engine's billed ms (the coder records the ids), 60 s each. JSON per arm: late frames per 60 s, `gpuMs` p50 and p95, `plateMs` p50 and p95. A missing number: verdict UNKNOWN. A software renderer: exit 2.
  3. `overlay-g1` (T-G1): look `card`. The time from the `KeyC` press to the first frame whose mask mean (`__cam.readMask`) is ≥ 50 % of the settled mean. Three starts: cold, after a visit to G, after camera off and on. JSON: three times in ms.
  4. ⚠️ Assumption, needs confirmation: the app can hold a scene on the `?bench` page. If that page drives the scenes itself, the coder widens the flag test of `camera.ts:200` by one more flag and reports it.
- **Tests:** none new: a dev-only timer; the rows are the check.
- **Done:** GATES; RUN `pin` exits 0; both rows print their JSON. No ms value passes or fails.
- **Needs:** S3.1.
