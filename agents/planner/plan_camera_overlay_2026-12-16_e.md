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

### S0.2 [x] Row `base-8hz`, the jump, the mutant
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
- **RG2 (measured 2026-12-16, Apple M4, track playing, camera on, slew off, 1 s means):** exposures **0.25 and 4**, the finish's whole range (`finish.ts` EXPOSURE). Stage luma: 0.25 → .076 / .100 · 0.35 → .116 · 0.5 → .158 · 0.7 → .205 · 1 → .252 · 1.2 → .275 · 1.6 → .314 · 2 → .347 · 3 → .412 · 4 → .465 / .457. The gap between 0.25 and 4 is .36–.39. The gap between 0.5 and 4 is only .30.
- **Changed during implementation:** (1) `WCAG` does not gate this path. With the plan's mutant (`const WCAG = 1e9;`, 1 replacement), the row still gives max 0 steps/s, so that control exits 1. `WCAG` caps ⚡ onsets only. The gate of the exposure path is the finish's light slew: `finish.ts` `slew()` moves exposure by at most ×/÷ `KNOBS.LIGHT_X` (4) per s (`vs3/chain.ts:25`). The control mutates `LIGHT_X: 4,` → `LIGHT_X: Infinity,` in `/src/vs3/chain.ts`. Each value then lands in one frame, and only the scene limiter's per-frame step (`TOY_STEP` .06) remains: max 9 steps/s, 80 steps for 80 sets. (2) `jump(page, input, a, b, ms, seconds)`: `input` is an input of the finish (the POST path only), and `seconds` bounds the run. It runs at the same time as `sample()` and a new `flashes()` (it reads `__flash` every frame). (3) `base-8hz` also opens the fake camera, because the portal draws the person. So `overlay-8hz` = this stage + the overlay. (4) ⚡ does not reach its cap on this track: 14 onsets in 10 s = 1.40/s, max 2 in a 1 s window. This is the fixture's kick rate: DnB two-step, kicks on 16th steps 0 and 6 = 1.45/s, max 2 per 1 s. (5) Mono vs stereo: the ⚡ path (the onset worklet, `analysis.ts:71-75`) averages the channels it receives. So the mono wav gives it the same signal as a stereo file with L = R. Only the splitter (`input.ts:18`, 2 discrete channels) reads R as silence. That silence goes to `waveLR` and the meter, and this scene reads neither. No stereo fixture is needed. (6) `--control` reaches the row as `control`. `smoke` now shares `frameMs()` and `mean()` with the new row. `SMOKE_SCENE` → `SCENE`.

### S0.3 [ ] Row `pin`
Invoke the `ponytail` skill (full) before writing code.
- **Goal:** "overlay off = today's stage" as pixels (T-PIN1), with a base that can be made again.
- **Files:** `web/scripts/overlay-runner.mjs`.
- **Reads:** plan part `_b` "Pin"; a grep of `scenes/builtin.ts` for scene ids.
- **Behaviour:** a `PIN` list of ≥ 8 built-in scene ids, recorded in the file: the HDR twin, one plain native scene, one `native/frame` scene, one camera scene, one MilkDrop preset, one vs3 scene, one Shadertoy or ISF scene, and one fade between two of them (mean luma only). `--capture` and the compare rule: part `_b`. `--root` serves another tree. If no fade can be started through the app's own path inside the time box, the coder reports it; T-OFF1's fade case then carries the proof.
- **Tests:** two compare runs on one tree both pass.
- **Done:** GATES; RUN `pin --capture`; RUN `pin` twice, exit 0 both. JSON: the STABLE count.
- **Needs:** S0.2. After the merge the lead tags `overlay-base`.
