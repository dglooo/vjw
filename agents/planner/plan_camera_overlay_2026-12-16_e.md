# Plan: camera overlay · part e: steps S0.1–S0.3 (the runner)

## Steps

### S0.1 [x] Runner core, fixtures, `selftest`, `smoke`
Invoke the `ponytail` skill (full) before writing code.
- **Goal:** one headless Chrome runner in git that opens the app with the fake camera and the audio fixture.
- **Files:** `web/scripts/overlay-runner.mjs` (new).
- **Reads:** `web/scripts/make-fx.mjs:1-8`; `app.ts:140-200`, `:404-412`; `vite.config.ts:170-185`; plan part `_b` "Runner definitions".
- **Behaviour:**
  1. Server: the Vite JS API on `--root` (default `web/`), `server.hmr: false`, `strictPort`, port 5190, `cacheDir` = `scratchpad/overlay-runner/vite-cache`.
  2. Browser: `playwright-core`, the installed Chrome, headless. Flags: `--use-fake-device-for-media-stream`, `--use-fake-ui-for-media-stream`, `--use-file-for-fake-video-capture=<abs person.mjpeg>`, `--disable-audio-output`. No code path runs without them: the real camera is never opened.
  3. Missing fixtures. `person.mjpeg`: `ffmpeg -i person.mp4 -c:v mjpeg -q:v 3 person.mjpeg` (`/opt/homebrew/bin/ffmpeg`). `person.mp4`: the URL of RG1, with `person.LICENSE.txt` (CC BY-SA 4.0; test asset, never shipped). `dnb174-arr.wav`: `make-fx.mjs` through the runner's Vite server (`ssrLoadModule`), because Node 20 cannot strip types. ⚠️ Assumption, needs confirmation: `ssrLoadModule` runs that script; the fallback is the vitest route in its header. Nothing made: exit 2 with the path.
  4. Helpers: `open` (page `/?debug`, the tripwire), `hold(sceneId)` through the app's own path (`cutTo`, `app.ts:150`), the track load through the app's local-file path, `sample`, `steps`, `probeShare`.
  5. `selftest` (no browser): asserts on `steps` (an 8 Hz square gives > 3 in 1 s; 0.2 s ramps 0.5 s apart give ≤ 3; a .05 dip inside a ramp does not split it) and on the probe match (±8).
  6. `smoke`: open, play the track, hold `builtin:cosmic-portal-hdr`, sample 5 s. PASS: no software renderer, `cam.live`, `cam.w > 0`, mean luma > 0. JSON: the camera's label, the frame interval p50 and p95 (report).
- **Tests:** `selftest`. Vitest includes `src/**/*.test.ts` only (`vite.config.ts:184`).
- **Done:** GATES; RUN `selftest` exits 0; RUN `smoke` exits 0.
- **Needs:** RG1 closed, or `person.mp4` in place.
- **Changed during implementation:** (1) M5: Chrome 159 labels the file-backed fake camera with the file's path (`…/scratchpad/cam/person.mjpeg`), never "fake". The PASS check is label = the mjpeg path that the runner gives Chrome, and the runner opens no other device. (2) RG4: the default headless Chrome (`channel: 'chrome'`) gets the real GPU (`ANGLE … Apple M4`), so no extra flag. (3) The ⚠️ `ssrLoadModule` assumption holds: `make-fx.mjs` writes `scratchpad/fx_audio/`. The person fetch uses `curl`, because Node 20's `fetch` ignores `HTTPS_PROXY`. (4) `--control` writes `<row>.control.json`, so it keeps the row's own JSON. (5) The core adds `maxSteps` (rule (a)'s 1 s windows), because the selftest's ramp case needs it.

### S0.2 [ ] Row `base-8hz`, the jump, the mutant
Invoke the `ponytail` skill (full) before writing code.
- **Goal:** the `exposure-8hz` scene of N2 as a row, with a control that proves the meter.
- **Files:** `web/scripts/overlay-runner.mjs`.
- **Reads:** `gl/post.ts:1-96`; `edit.ts:9-70`; `agents/planner/plan_gpu_engine_2026-12-05.md:567` (the lost row's shape).
- **Behaviour:**
  1. `jump(key, a, b, ms)`: sets one scene input to `a` and `b` in turn every `ms`, through the edit path that the panel uses (the `POST` node path).
  2. `base-8hz`: hold `builtin:cosmic-portal-hdr`, play `dnb174-arr.wav`, jump `post.exposure` every 125 ms for 10 s, sample. PASS: rule (a). JSON: max steps/s, and the ⚡ budget's onsets per second (`__flash`, `app.ts:407`).
  3. `mutant(file, from, to)` as part `_b` defines it.
  4. `base-8hz --control`: a mutant raises `WCAG` (`gl/post.ts:16`), so 8 Hz passes the gate. The check must fail (max steps/s > 3).
- **Open values (RG2):** the coder picks two exposures whose stage luma differs by ≥ .3 and records them. If `WCAG` does not gate this path, the coder mutates the constant that does and reports it. If no ⚡ input of the scene reaches its cap on this track, the coder reports the measured rate.
- **Tests:** the control.
- **Done:** GATES; RUN `base-8hz` exits 0; RUN `base-8hz --control` exits 0.
- **Needs:** S0.1.

### S0.3 [ ] Row `pin`
Invoke the `ponytail` skill (full) before writing code.
- **Goal:** "overlay off = today's stage" as pixels (T-PIN1), with a base that can be made again.
- **Files:** `web/scripts/overlay-runner.mjs`.
- **Reads:** plan part `_b` "Pin"; a grep of `scenes/builtin.ts` for scene ids.
- **Behaviour:** a `PIN` list of ≥ 8 built-in scene ids, recorded in the file: the HDR twin, one plain native scene, one `native/frame` scene, one camera scene, one MilkDrop preset, one vs3 scene, one Shadertoy or ISF scene, and one fade between two of them (mean luma only). `--capture` and the compare rule: part `_b`. `--root` serves another tree. If no fade can be started through the app's own path inside the time box, the coder reports it; T-OFF1's fade case then carries the proof.
- **Tests:** two compare runs on one tree both pass.
- **Done:** GATES; RUN `pin --capture`; RUN `pin` twice, exit 0 both. JSON: the STABLE count.
- **Needs:** S0.2. After the merge the lead tags `overlay-base`.
