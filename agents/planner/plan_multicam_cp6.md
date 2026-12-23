# plan_multicam · CP6 — crop angles, previews, per-angle mask, remaining evidence

Part of `agents/planner/plan_multicam.md`. Rules: `plan_multicam_rules.md` §1. Sources: design MC2, MC6, MC9, R6; spike §2 rules 1–3, 6; matrix §2b. S6.1 is lane B: it can start after S3.3 and merges before S5.4. The runner steps need S5.4.

## Steps

### S6.1 [ ] Crop mapping and the cropped grab (MC2, ruling P1)
Invoke the `ponytail` skill (full) before writing code.
- **Files.** `web/src/camera/crop.ts` · `crop.test.ts` · `web/src/camera/camera.ts` (`grab`, its two calls in `upload()`, the arm test at :703, `air()` phase 1) · `camera.test.ts` · `web/scripts/multicam-runner.mjs` (arm `zoom2`).
- **Contract.**
  ```ts
  export function cropRect(c: Crop, w: number, h: number): Rect      // upright display pixels; also the previews
  export function grabInit(g: Geom, c?: Crop): VideoFrameInit | null // c omitted or identity = S1.1
  ```
- **Behaviour.** `cropRect`: width `w / zoom`, height `h / zoom`; left `(w − width) · (1 + panX) / 2`; top `(h − height) · (1 − panY) / 2`, the convention of `transform()` (`frameSettings.ts:91–97`). `grabInit` with a crop: `er = cropRect(c, W, H)`, `[W, H] = g.display`, `v = g.visible`, then the spike's table. It is our own code (`scratchpad/multicam-spike/s1.page.js:349–358`), repeated here because scratchpad is disposable:
  ```
  u0 = er.x / W, v0 = er.y / H, u1 = (er.x + er.width) / W, v1 = (er.y + er.height) / H
  flip: [u0, u1] = [1 − u1, 1 − u0]
  [s0, t0, s1, t1] = 0°: [u0, v0, u1, v1] · 90°: [v0, 1 − u1, v1, 1 − u0] · 180°: [1 − u1, 1 − v1, 1 − u0, 1 − v0] · 270°: [1 − v1, u0, 1 − v0, u1]
  visibleRect = { x: v.x + even(s0 · v.width), y: v.y + even(t0 · v.height), width: even((s1 − s0) · v.width), height: even((t1 − t0) · v.height) }, then clamped inside g.coded
  display size = the rect's width × height at 0° and 180°; none at 90° and 270°
  ```
  `camera.ts`: `grab(v, crop)`. `upload()` passes the crop of the view on air. A view with a crop always takes the frame arm, because the element upload at :710 cannot crop. `air()` phase 1 grabs with the new view's crop. Spike rule 6 needs no code: the 0.55 s points gate hides the first reply after a crop take.
- **RED first.** T20: a mapping that ignores `rotation` returns the opposite corner at 180°.
- **Tests.** T20 in `crop.test.ts`: four rotations × flip, every value even and inside `coded`, display size only at 0° and 180°, identity = the S1.1 output. `camera.test.ts`: a cropped view never uses the element arm; every worker frame and every upload carries the crop's `visibleRect`. Runner arm `zoom2` (the rest of T41): `air()` with zoom 2 on the fake camera; the face points, mapped back by the crop rect, lie within 2 % of the frame width of the whole-frame points. Mutant `offsetSwap`.
- **Out of scope.** UI. **Depends on:** S3.3, S1.2.
- ⚠️ Assumption, needs confirmation: `panY` +1 moves the window up, as the frame editor shows. The coder checks one value against the editor.

### S6.2 [ ] Crop controls, mirror, previews (R1, R6)
Invoke the `ponytail` skill (full) before writing code.
- **Files.** `web/src/ui/Angles.tsx` · `web/src/camera/angles.ts` · `angles.test.ts`.
- **Behaviour.** Each row gains `Масштаб` (1–4), `Сдвиг X` and `Сдвиг Y` (−1 … 1), with the labels of `ui/CameraFrame.tsx:226–228` and the ranges of `frameSettings.ts:7–8`, and a `Зеркало` button. An edit commits on slider release through `setAngle(i, { crop })` or `setAngle(i, { mirror })`. On the angle on air, a crop or mirror edit stores a pending take to that same angle, so the change passes the same gates (old masks and points are in another uv space). Previews: one 2D canvas per enabled angle with a warm source, `drawImage(sourceVideo(key), …cropRect(crop, videoWidth, videoHeight), …)` at ≤ 10 Hz, only while the camera panel is open. The canvases live in the panel, never in the stage container. The row on air is marked from `camAir`.
- **RED first.** A2 in `angles.test.ts`: a crop edit on the angle on air must create a pending take to it; on a standby angle it creates none.
- **Tests.** A2. S6.4 checks the previews in Chrome.
- **Out of scope.** The frame editor. **Depends on:** S6.1, S5.2.

### S6.3 [ ] Per-angle person mask (R1, design MC6)
Invoke the `ponytail` skill (full) before writing code.
- **Files.** `web/src/camera/overlay.ts` (`requested`, `applied`, `revision` :223–224; `setFrame` :254–259) · `web/src/ui/CameraFrame.tsx` (:49) · `web/src/camera/angles.ts` · `overlay.test.ts` · `angles.test.ts`.
- **Contract.** `export function applyAngleMask(m: { edge: number; softness: number }): void`.
- **Behaviour.** `applyAngleMask` puts `edge` and `softness` into `requested` and `applied` together and makes no new `revision`, so no fall is forced. `takeStep`: after a commit, `if (angle.mask) applyAngleMask(angle.mask)`; without `mask` both values stay. `CameraFrame.tsx:49`: after `setFrame(delta)`, when `delta` holds `edge` or `softness`, also `setAngle(camAir, { mask: { edge, softness } })`. The frame key is written as today.
- **RED first.** A1: a mask applied through `setFrame` raises `revision` and the look falls.
- **Tests.** A1 in `overlay.test.ts -t 'angle mask'`: the new `edge` and `softness` are in `requested` and `applied`, `revision === appliedRevision` as before, k unchanged. `angles.test.ts`: a commit to an angle with a mask applies it once; without a mask, 0 calls.
- **Depends on:** S5.2.

### S6.4 [ ] Runner rows `preview` and `rec` (T32, T36)
Invoke the `ponytail` skill (full) before writing code.
- **Files.** `web/scripts/multicam-runner.mjs`.
- **Row `preview`.** Two enabled angles, the camera panel open. A page-side wrapper on `CanvasRenderingContext2D.prototype.drawImage` counts the draws. Pass: one preview canvas per enabled angle; ≤ 11 draws in any 1 s; 0 draws after the panel closes; 0 preview canvases inside the stage container. Mutants `stagePreview`, `drawClosed`.
- **Row `rec`.** REC on, started as the row `overlay-rec` of `overlay-runner.mjs` starts it. 5 takes and 1 failover. Pass: the recorder state is `recording` throughout, no `error` event, one recorder instance. Mutant `recRestart`.
- **Depends on:** S5.5, S6.2.

### S6.5 [ ] Runner rows `faceCuts` and `ghost` (T37, T38)
Invoke the `ponytail` skill (full) before writing code.
- **Files.** `web/scripts/multicam-runner.mjs`.
- **Row `faceCuts`.** Scene Face Cuts. Angle 1 = the fake camera on `face1080.mjpeg`, angle 2 = `face.mp4`. One take. Pass: mean stage luma at +0.1 … +0.5 s ≥ 50 % of the mean before the take. Mutant `dimOnCut` (today's rule).
- **Row `ghost`.** Scenes Infernal Echo and DJ ghost. Angle 1 = the fake camera with the person, angle 2 = a flat-colour clip made by ffmpeg (`scratchpad/cam/empty.mp4`). Take at t0. Pass: at +0.5 s the old-silhouette pixels are ≤ 5 % of the silhouette before the take. Mutant `ringNoCut`. No row uses a shader with persistent buffers (ruling P9).
- **Depends on:** S5.4, S2.3, S2.4.

### S6.6 [ ] Runner row `frametime`: the reported numbers (T40, T44, T45)
Invoke the `ponytail` skill (full) before writing code.
- **Files.** `web/scripts/multicam-runner.mjs`.
- **Behaviour.** 60 s autopilot at 1.00× with a take every 8 s, against the same run without takes, in balanced order. Reported: late frames (`app.governor.drops`); billed p95 A/B with the own / flash tail (as `overlay-runner.mjs:1450–1490`); take → person visible and → full mask, p50 and p95; the longest rAF gap and the count of frames ≥ 0.1 s; the standby source's fps and longest gap. Threshold: none. A missing number gives UNKNOWN (exit 3).
- **Tests.** T40, T44, T45, and the two numbers kept from T43. The lead reads the rAF numbers for Q6.
- **Depends on:** S5.4.

## Frozen contract (CP6)
`cropRect(c, w, h)`, `grabInit(g, c?)`, `applyAngleMask(m)`. Runner rows: `cropcolor`, `keys`, `failover`, `busy`, `preview`, `rec`, `faceCuts`, `ghost`, `frametime`.

## Demo (CP6)
`cd web && npm run dev`, one camera. Add angle 2 with the same camera, set `Масштаб` to 2 and move `Сдвиг X`. Press I and U: the picture cuts between wide and close on one cable. Both rows show a small live preview, and the row on air is marked. Open «Кадр камеры…», change «Контур» on each angle and cut again: each angle keeps its own value. Press REC and cut: the recording runs through.
