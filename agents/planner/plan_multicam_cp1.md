# plan_multicam · CP1 — today's defect, fixed and pinned

Part of `agents/planner/plan_multicam.md`. Rules for every step: `plan_multicam_rules.md` §1. Source: spike note §2 rules 2–4 and §3.

## Steps

### S1.1 [x] Grab with an explicit display size (the defect, test first)
Invoke the `ponytail` skill (full) before writing code.
- **Goal.** Face and hand points land on the picture when Chrome scales the track. The step ships alone and holds no multicam code.
- **Files.** `web/src/camera/crop.ts` (new, no imports) · `web/src/camera/crop.test.ts` (new) · `web/src/camera/camera.ts` (`upload()`: the two `new VideoFrame(video)` at :704 and :713) · `web/src/camera/camera.test.ts` (rig `Frame` stub :35–42, additions only).
- **Contract.**
  ```ts
  // camera/crop.ts
  export type Rect = { x: number; y: number; width: number; height: number }
  export type Geom = { visible: Rect; coded: [number, number]; display: [number, number]; rotation: number; flip: boolean }
  export const geomOf: (f: VideoFrame) => Geom             // rotation ?? 0, flip ?? false
  export function grabInit(g: Geom): VideoFrameInit | null // the whole frame
  // camera/camera.ts, module-private
  function grab(v: HTMLVideoElement): VideoFrame
  ```
- **Behaviour.** `grabInit`: rotation 90 or 270 → `null`, the base frame is used as it is. Rotation 0 or 180 → `{ visibleRect: R, displayWidth: R.width, displayHeight: R.height }`. `R` is `g.visible` with x, y, width and height rounded to even (`2 * Math.round(n / 2)`), then clamped inside `g.coded`. `grab(v)`: `base = new VideoFrame(v)`; `init = grabInit(geomOf(base))`; `null` → return `base`; else return `new VideoFrame(base, init)`. The base is closed exactly once on every path, also when `grabInit` or the second constructor throws. Both sites call `grab(video)`. The element upload at :710 and the callback's `catch` at :761 do not change.
- **RED first (D2).** In `camera.test.ts` the rig `Frame` gains `visibleRect`, `codedWidth`, `codedHeight`, `rotation`, `flip` and records its constructor arguments. Model a scaled track: visible 1920 × 1080, display 1280 × 720. Assert: every frame that a worker receives and every uploaded frame has display size = visible size; `open()` is 0 after the callback, also when the second constructor throws. On master the test must fail, because a 1280 × 720 frame reaches the worker.
- **Tests.** D1 in `crop.test.ts`: 1920 × 1080 at 0° → display 1920 × 1080; 180° → display set; 90° and 270° → `null`; an odd visible rect with an offset → every value even and inside `coded`. D2 as above. No existing assertion changes (T30).
- **Commands.** `cd web && npx vitest run src/camera/crop.test.ts src/camera/camera.test.ts`, then the done-check. Browser check: `cd web && node scripts/overlay-runner.mjs smoke` exits 0 (fake camera).
- **Report.** `cam.w × cam.h` and the upload time (`camStat.ms`) before and after. Reported, never a gate.
- **Out of scope.** Crop, sources, UI, both workers. **Depends on:** nothing.
- **Changed during implementation:** `grabInit` also returns `null` for a frame with non-square pixels (display shape differs from the visible shape by more than 1 %). The literal contract squeezed an anamorphic clip; its points stay 12 % off, as before.
- ⚠️ Assumption, needs confirmation: TypeScript 6.0 `lib.dom` may not type `VideoFrame.rotation` and `.flip`. Read both through a local narrowed type.

### S1.2 [x] Runner seed: `multicam-runner.mjs` with the row `cropcolor`, arm `scaled`
Invoke the `ponytail` skill (full) before writing code.
- **Goal.** Prove S1.1 in headless Chrome on a track that Chrome scales. The runner exists from this step on.
- **Files.** `web/scripts/multicam-runner.mjs` (new, in git). No product file.
- **Behaviour.** Copy only the shell of `web/scripts/overlay-runner.mjs`: the `ffmpeg` and fixture pattern (:146–173), `inBrowser` (:2591–2619), the verdict tail (:2621–2648) and the `--control --mutant` rule (header :15–24). Exit codes: 0 PASS, 1 FAIL, 2 BLOCKED, 3 UNKNOWN. Add a `ponytail:` comment: copied shell; make a shared module when a third runner appears. The run is BLOCKED (2) when `enumerateDevices()` lists a video input that is not Chrome's fake device, or when a fixture cannot be remade. The last stdout line is the row's JSON; it is also saved in `scratchpad/multicam-runner/<row>/`.
- **Row `cropcolor`, arm `scaled`.** Fixtures, remade when missing: one still frame with a face, cut by ffmpeg from the tracking fixture (`overlay-runner.mjs:175`), as `scratchpad/cam/face1080.mjpeg` (1920 × 1080, the fake camera) and `scratchpad/cam/face.mp4` (1280 × 720, the file source). The app asks for 1280 × 720 (`cameraConstraints`, `camera.ts:807`), so Chrome scales the fake track. Read the face points on the file source, then on the fake camera. Pass: mean distance ≤ 2 % of the frame width (the T41 threshold).
- **Control.** `--control --mutant noDisplaySize` serves a `crop.ts` whose `grabInit` returns `null`. The row must then fail; the spike saw about 25 %.
- **Tests.** T41, first arm. T42 and T43 get no row (`plan_multicam_rules.md` §3).
- **Commands (lead).** `cd web && node scripts/multicam-runner.mjs cropcolor` → exit 0. `cd web && node scripts/multicam-runner.mjs cropcolor --control --mutant noDisplaySize` → exit 0.
- **Out of scope.** Every other row, two sources. **Depends on:** S1.1.
- **From S1.1:** use frame 540 of `tracking.mjpeg`; the face and one hand lock there.
- ⚠️ Assumption, needs confirmation: the tracking fixture has a frame on which the face points lock (it serves the row `points-rate`).

## Frozen contract (CP1)
- `camera/crop.ts`: `Rect`, `Geom`, `geomOf`, `grabInit(g)`.
- Every `VideoFrame` that leaves `upload()` comes from `grab()`.
- Runner CLI: `node scripts/multicam-runner.mjs <row> [--control [--mutant <name>]]`, exit codes 0 / 1 / 2 / 3.

## Demo (CP1)
`cd web && npm run dev` → Источники → Камера → pick the camera → «Точки рук и лица · вкл.» → the scene Face Cuts. The points sit on the face. On a camera whose track Chrome scales they sat about 25 % of the frame off before. Which real cameras do this is unknown (spike §3), so the proof is the runner row.
