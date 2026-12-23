## TL;DR
S1 (crop) and S2 (two software sources) PASS on Chrome 159, MacBook Air M4, fake devices and clips only. The planner must apply §2; it overrides design_multicam_response.md M5. Two physical cameras stay unproven.
## Freshness
2026-12-24 at 3e89b659, frontend-coder spike. Scripts and JSON: `scratchpad/multicam-spike/` (disposable). See `thoughts/spec_multicam.md` §5.
## §1 Measured
- Crop through `visibleRect`: page upload, worker bitmap and MediaPipe agree with a reference crop, max 1/255; landmarks ≤ 1.1 % of the width. Only zoom 2 was measured.
- Standby ≥ 28.18 fps, longest gap 83 ms. Mask rate change −0.1 % and −0.2 %. One earlier run read −14.1 %; judged disturbed (thermal state inferred) and repeated under balanced order. A 640×360 standby did not help.
## §2 Rules for the plan
1. Map the crop with the frame's `rotation` and `flip`, never by comparing sizes: 180° and mirrored sources have equal sizes. Rotated sources can be cropped.
2. Set an explicit display size on every 0° / 180° grab, uncropped ones too. Set none at 90° / 270°.
3. Read the geometry from the frame being cropped. Round x, y, width and height to even, then clamp to the coded size: an odd origin or a rect past it throws; a wrong rect inside it is silent.
4. Close the base, the crop and every clone once, also on errors. The fake camera stopped at 15 unclosed frames and recovered only through a new `getUserMedia`, with the track still `live` and no `mute` / `ended`.
5. A source is warm at its first `requestVideoFrameCallback`; an earlier grab throws `InvalidStateError`.
6. After a crop take the first points reply can miss the face; the second (about 80 ms) is right.
7. Working helper (`er` = the crop in shown pixels), copied from `scratchpad/multicam-spike/s1.page.js:349`:
```js
const info = (f) => ({ visible: f.visibleRect, display: [f.displayWidth, f.displayHeight], rotation: f.rotation, flip: f.flip })
const even = (x) => 2 * Math.round(x / 2)
function cropInit(probe, er) {
  const [W, H] = probe.display, v = probe.visible
  let [u0, v0, u1, v1] = [er.x / W, er.y / H, (er.x + er.width) / W, (er.y + er.height) / H]
  if (probe.flip) [u0, u1] = [1 - u1, 1 - u0] // shown = the coded picture turned, then mirrored
  const [s0, t0, s1, t1] = { 0: [u0, v0, u1, v1], 90: [v0, 1 - u1, v1, 1 - u0], 180: [1 - u1, 1 - v1, 1 - u0, 1 - v0], 270: [1 - v1, u0, 1 - v0, u1] }[probe.rotation]
  const width = even((s1 - s0) * v.width), height = even((t1 - t0) * v.height)
  const visibleRect = { x: v.x + even(s0 * v.width), y: v.y + even(t0 * v.height), width, height }
  // 90 / 270: no explicit size. Chrome 159 reads it as the coded orientation, the spec's text as the shown one (s1c variants)
  return probe.rotation % 180 ? { visibleRect } : { visibleRect, displayWidth: width, displayHeight: height }
}
```
## §3 Existing defect, not fixed
`web/src/camera/camera.ts:713` grabs without a display size. On a track that Chrome scales (fake 1920×1080-only camera, app's own request) face and hand points land about 25 % of the frame off. Rule 2 fixes it (mean error 0.02–0.04 %). Which real cameras trigger it is unknown.
## §4 Not proven
Two physical cameras (USB, `NotReadableError`), `mute` / `ended` on unplug, native pixel formats, phone rotation on a live track, hidden windows, Windows, other machines.
