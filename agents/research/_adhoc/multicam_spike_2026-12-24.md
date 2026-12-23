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
7. Working helper: `cropInit` in `scratchpad/multicam-spike/s1f.mjs`.
## §3 Existing defect, not fixed
`web/src/camera/camera.ts:713` grabs without a display size. On a track that Chrome scales (fake 1920×1080-only camera, app's own request) face and hand points land about 25 % of the frame off. Rule 2 fixes it (mean error 0.02–0.04 %). Which real cameras trigger it is unknown.
## §4 Not proven
Two physical cameras (USB, `NotReadableError`), `mute` / `ended` on unplug, native pixel formats, phone rotation on a live track, hidden windows, Windows, other machines.
