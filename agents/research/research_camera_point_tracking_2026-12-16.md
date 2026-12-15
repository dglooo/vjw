# Research: camera point tracking (hand + face landmarks) — 2026-12-16

## TL;DR
- The app already ships `@mediapipe/tasks-vision` 1.2.2 in one classic worker; the app's model is selfie-multiclass on GPU. `pose-lite` (PoseLandmarker lite) still lives in the worker as a probe arm, but its 33 landmarks are dropped: only its mask is posted. No hand or face model is loaded, and no landmark reaches scenes. The only camera binding source is `presence`.
- The same package (1.2.2) already exports `HandLandmarker` (21 pts/hand), `FaceLandmarker` (478 pts + 52 blendshapes + a 4×4 head matrix), `GestureRecognizer` (21 pts + 7 canned gestures) and `HolisticLandmarker` (pose 33 + face 478 + 2×21 hands). All have a VIDEO mode with built-in tracking between frames. Model files: hand 7.8 MB, face 3.8 MB, holistic 13.7 MB (Apache-2.0).
- Generic point tracking (LK optical flow, CoTracker3, TAPIR) is a side note. LK runs in a browser through OpenCV.js or jsfeat. The learned trackers have no browser build (they need PyTorch/JAX on a CUDA GPU).
- Stability: the One Euro filter is the common de-jitter (TouchDesigner's Filter CHOP has it). FaceLandmarker smooths on its own when `numFaces = 1`. On a lost hand, VJ tools pause the effect (Lens Studio `PauseSpawn`) or hold the last valid value.
- Precedents: TouchDesigner + torinmb's MIT plugin (this plugin also runs MediaPipe JS in a browser), three.js/Codrops demos, Lens Studio hand VFX, and Notch's AI Face Tracker (MediaPipe models via ONNX). Meta Spark (Instagram) shut down on 2025-01-14.

## Freshness
2026-12-16. Checked: `@mediapipe/tasks-vision` installed 1.2.2 (2026-11-03), latest 1.4.0 (2026-12-11), 1.4.1-rc.20261215 (npm, Apache-2.0). Model `.task` sizes and `last-modified` dates come from HTTP HEAD on `storage.googleapis.com/mediapipe-models` today. Repo state: `dev` @ 9ecea19. Donor: `donor/td-reverse` (TD offline docs dated 2026-01-05).

## §1 Our code today
- Worker models: `ModelId = 'synthetic' | 'multiclass' | 'selfie' | 'pose-lite'` (`web/src/camera/segment.worker.ts:17`). Each model is `(VideoFrame) => {data,w,h}` (`:25`). The worker posts only `mask` messages (`:21-23`). There is no landmark field.
- `pose-lite`: `makePose()` uses `PoseLandmarker` with `runningMode: 'VIDEO'`, `numPoses: 1`, `outputSegmentationMasks: true` (`:157-167`). `poseModel` calls `detectForVideo(frame, stampNow())` on the FULL VideoFrame. It keeps only `segmentationMasks[0]` and drops `res.landmarks` (`:98-106`). Model file: `web/public/models/pose_landmarker_lite.task` (5,777,746 B).
- App default: `camHost = { model: 'multiclass', delegate: 'GPU' }` (`web/src/camera/camera.ts:196`). On any GPU failure the worker falls back to selfie on the CPU (`segment.worker.ts:115-124`).
- Shared plumbing a second task would meet: one `FilesetResolver.forVisionTasks(base+'mediapipe')` per make* call (`:149`, `:159`); a monotonic VIDEO clock `stampNow()` (`:73`); `gpuCanvas()` creates a new OffscreenCanvas per GPU task and stores it in the single module variable `canvas` (`:110`). `lost()` checks only that one canvas (`:111`). The worker blocks foreign fetches (`:185-191`), so every model must be same-origin under `public/models/`. The fetch script is `node scripts/models.mjs` (`:281`).
- History: STATE TAIL L462 (S1.2a, 2026-11-15) pruned the worker to "Selfie CPU worker + Pose lite". Pose full, multiclass, deeplab and RVM were removed. Multiclass came back with the cutout bench. STATE L42 (bench): "pose-full .85 but flicker 8.2 + keyboard spill; pose-heavy .89 at 9 fps".
- Camera data available to scenes: `cam.tex`, `cam.mask`, `cam.xf`, `cam.ref`, and `cam.stats` = last good `MaskStats` (`camera.ts:145-158`). `MaskStats = { area, cx, cy, box }` (`web/src/camera/smooth.ts:3-8`). This is a centroid and a bounding box only.
- Binding source: `presence` only (`web/src/bind.ts:34`, group 'camera' `bind.ts:47`, description `web/src/contract.ts:49`). `app.ts:645` sets it per frame from `presence(camGate.area)`.
- Donor: there is no landmark-tracking module. `donor/vs3/visual_kit/src/scenes/visage.js` uses "landmarks" only for a sculpted SDF head (ICT FaceKit, MIT, `:356`). It has no camera input.
- implication: the landmarks are already computed in `poseModel` and discarded at `:98-106`.

## §2 Hand / face landmark models in the browser
Every row is in `@mediapipe/tasks-vision` (Apache-2.0). The installed 1.2.2 already exports all four classes (`web/node_modules/@mediapipe/tasks-vision/vision.d.ts`: `HandLandmarker`, `FaceLandmarker`, `GestureRecognizer`, `HolisticLandmarker`). Integration mode: import-as-dep (already a dep) + a self-hosted `.task` file. Sizes come from HTTP HEAD on `storage.googleapis.com/mediapipe-models/<task>/<name>/float16/latest/<name>.task`.

| Task | Points | Extra outputs | `.task` size (last-modified) | Published latency |
|---|---|---|---|---|
| HandLandmarker | 21 per hand (0 wrist … 20 pinky tip), image xyz + world metres | handedness L/R + score | 7,819,105 B (2023-04-26) | Pixel 6: CPU 17.12 / GPU 12.27 ms [H] |
| GestureRecognizer | the same 21 per hand | 7 canned gestures: Closed_Fist, Open_Palm, Pointing_Up, Thumb_Down, Thumb_Up, Victory, ILoveYou (+ None); a custom classifier is possible | 8,373,440 B (2023-04-26) | Pixel 6: CPU 16.76 / GPU 20.87 ms [G] |
| FaceLandmarker | 478 (including 10 iris points) | 52 blendshapes 0..1 (`jawOpen`, `eyeBlinkLeft` …); a 4×4 face transform matrix | 3,758,596 B (2023-05-03) | not published [F] ⚠️ unverified |
| HolisticLandmarker | pose 33 + face 478 + hands 2×21 | blendshapes; pose mask | 13,683,609 B (2023-12-21) | not published [Ho] |
| PoseLandmarker lite/full/heavy | 33 | pose mask | 5.78 / 9.40 / 30.66 MB | not published [P] |

- Architecture: the hand bundle = a palm detector (192×192) + a landmark model (224×224), float16. The face bundle = BlazeFace short-range (128×128) + a mesh model (256×256) + a blendshape model (1×146×2) [H][F].
- VIDEO mode tracking: HandLandmarker reuses the previous frame's landmark box. The palm detector re-runs only when presence drops below `minHandPresenceConfidence` or tracking fails [H]. VIDEO mode needs monotonic timestamps and processes every frame in order. FaceLandmarker "temporal smoothing applies when `numFaces` = 1" [F].
- Defaults: `numHands` 1; `numFaces` 1; all detection / presence / tracking confidences 0.5. `outputFaceBlendshapes` and `outputFacialTransformationMatrixes` default to false [H][F].
- Holistic: VIDEO and IMAGE modes on the web. The docs do not state a person count [Ho] ⚠️ unverified (1 person assumed).
- Mirroring: handedness labels mean the subject's hands. A mirrored input swaps them [H].
- Laptop numbers (old runtime, same model family, two hands in view, TF.js blog 2021-11) [TH]. HandPose lite/full, MediaPipe runtime (WASM + GPU): MacBook Pro 15" 2019 (Radeon Pro Vega 20) 62/48 fps; desktop i9-10900K + GTX 1070 136/120 fps. TF.js WebGL runtime: 36/31 and 42/35 fps.
- BlazePose lite/full/heavy, MediaPipe runtime [TB]: MacBook Pro 2019 92/81/38 fps; GTX 1070 desktop 160/140/98 fps.
- No published M-series or tasks-vision 1.x laptop benchmark was found ⚠️ unverified. GTX 1070 is one of the user's show PCs (STATE L104).
- Sharing with our segmenter: every task's `detectForVideo` takes a VideoFrame / ImageBitmap (our `poseModel` already passes the VideoFrame directly, `segment.worker.ts:98-99`). The `WasmFileset` from `FilesetResolver` can be reused across tasks (it is a plain object argument) ⚠️ the reuse itself is unverified in our worker. Each GPU task gets its own GL context through its `canvas` option. In a GPU task, DrawingUtils must use that task's canvas context [DU].
- TF.js alternatives: `@tensorflow-models/hand-pose-detection` 2.0.1, `pose-detection` 2.1.3 (MoveNet 17 pts / BlazePose 33), `face-landmarks-detection` 1.0.6. All Apache-2.0. Last npm modifications: 2023-10-17, 2023-10-17, 2024-10-10 (npm view). Maintenance verdict: dormant. The MediaPipe runtime beat TF.js WebGL in [TH][TB].
- implication: a hand or face task runs as a second graph next to the segmenter in the same worker, and its per-frame time adds to the segmenter's 28 ms.

[H] https://developers.google.com/edge/mediapipe/solutions/vision/hand_landmarker · [G] …/gesture_recognizer · [F] …/face_landmarker · [Ho] …/holistic_landmarker · [P] …/pose_landmarker · [TH] https://blog.tensorflow.org/2021/11/3D-handpose.html · [TB] https://blog.tensorflow.org/2021/05/high-fidelity-pose-tracking-with-mediapipe-blazepose-and-tfjs.html · [DU] https://developers.google.cn/edge/api/mediapipe/js/tasks-vision.drawingutils

## §3 Generic point tracking (short note)
- OpenCV.js: `@techstark/opencv-js` 5.0.0-release.1 (Apache-2.0, npm modified 2026-06-24, 14.7 MB unpacked) ships `calcOpticalFlowPyrLK` and the FAST/ORB detectors (an OpenCV build; CPU WASM). Integration mode: import-as-dep. Bundle cost: large.
- jsfeat 0.0.8: pyramidal LK + FAST/ORB in plain JS. npm modified 2022-06-19, licence field empty on npm (repo says MIT ⚠️ unverified). Git HEAD 4c7b336 (github.com/inspirit/jsfeat). Maintenance verdict: abandoned. Integration mode: vendor/copy.
- A WebGL2 shader LK implementation: no maintained library found ⚠️ unverified.
- Learned trackers have no browser build. Online TAPIR runs at ~17 fps at 480×480 on a Quadro RTX 4000 (JAX/PyTorch, Apache-2.0; https://github.com/google-deepmind/tapnet). CoTracker3 is ~30 % faster than LocoTrack, and the authors recommend a GPU (https://github.com/facebookresearch/co-tracker, HEAD 82e02e8; ICCV 2025 supplement https://openaccess.thecvf.com/content/ICCV2025/supplemental/Karaev_CoTracker3_Simpler_and_ICCV_2025_supplemental.pdf). A third-party fork reports ~160–185 ms per call on an RTX 5060 Ti ⚠️ unverified (https://huggingface.co/fastforks/cotracker).
- implication: LK drifts without re-detection. The body/hand landmarkers re-detect on their own (§2 VIDEO mode).

## §4 Stability: jitter, lost tracking, latency
- One Euro filter: Casiez, Roussel, Vogel, CHI 2012, pp. 2527-2530 (https://gery.casiez.net/1euro/, DOI 10.1145/2207676.2208639). It is a first-order low-pass filter whose cutoff adapts to speed: cutoff = fcmin + β·|speed|. Speed is itself low-passed at a derivative cutoff (`dcutoff`), and the paper fixes that cutoff at 1 Hz (formula from the paper; the 1 Hz from the donor TD Filter CHOP, below).
  - Tuning (site): set β = 0 and fcmin ≈ 1 Hz. Hold still and lower fcmin until the jitter goes, at an acceptable lag. Then move fast and raise β from 0.001 or 0.0001 in ×10 steps until the lag goes.
  - Reference code: JS (BSD), C (MIT), C++ (BSD/MIT) on the same site. Integration mode: copy (≈30 lines).
- TouchDesigner donor: the Filter CHOP has a One Euro type with Cutoff Frequency, Slope Cutoff Frequency ("the research paper implementation fixes this value to 1Hz") and Speed Coefficient (`donor/td-reverse/touchdesigner/extracted/Samples/Learn/OfflineHelp/https.docs.derivative.ca/Filter_CHOP.htm`). The Lag CHOP (`Lag_CHOP.htm`) is the simpler lag.
- Kalman: in this survey only TD's Filter CHOP doc mentions an alternative filter. Neither source compares One Euro with Kalman ⚠️ unverified.
- Built-in smoothing: FaceLandmarker smooths on its own at `numFaces` 1 (§2 [F]). Hand/pose built-in smoothing is not documented on the tasks pages ⚠️ unverified.
- Hold-last-valid: the read-only skill says "Preserve the last valid focus when the target moves behind the camera" (`~/.claude/skills-library/mengto/control-camera-lenses/SKILL.md:13`).
- Lost hand: Lens Studio sets `PauseSpawn` when hand tracking is lost; spawning stops (https://docs.lensstudio.com/develop/capabilities/ar/hand/3d-hand-vfx). The TD pinch-dial tutorial gates on the plugin's per-hand "active" flags, then applies a Lag CHOP of 0.05–0.1 s plus a 30° dead zone (Aristides.Lab, 2026-03-14, https://derivative.ca/community-post/tutorial/mediapipe-finger-pinch-dial-controller/74152).
- Presence signals: per hand, the handedness score; per task, the presence and tracking confidences (§2). An empty `landmarks` array = no hand/face this frame (the same pattern as our `poseModel` empty-mask branch, `segment.worker.ts:100-103`).
- Latency on our path: capture → stage is 45/55 ms p50/p95 with ALIGN on. ALIGN shows a frame as it goes to the idle worker, so the mask trails the image by at most one mask period (STATE L34, camera-lag-1 6510d94; `camAlign`, `camera.ts:205`). Landmarks posted in the same message would share that trail. A One Euro filter adds lag only at low speed (by design).

## §5 VJ and creator precedents
| Tool / demo | How points attach | What it draws | Licence / status |
|---|---|---|---|
| TouchDesigner + torinmb/mediapipe-touchdesigner (https://github.com/torinmb/mediapipe-touchdesigner) | MediaPipe JS in TD's embedded Chromium, GPU WASM. JSON landmarks over a local WebSocket → DATs/CHOPs; masks as binary to a Script TOP. Input ≤720p. TD adds ≥3 frames of browser delay. "Disable any models you aren't using." | face, hands, gestures, pose, segmentation feed the TD network | MIT. Release date not on the page ⚠️ |
| TD pinch-dial tutorial (URL in §4) | thumb tip + index tip → angle −1..+1 + distance channel | a coloured line between the fingertips over the webcam; distance drives effect intensity | community, 2026-03-14 |
| Derivative hand-tracking tags (https://derivative.ca/tags/hand-tracking; master class https://derivative.ca/community-post/tutorial/hand-tracking-master-class-touchdesigner-mediapipe/71352; watercolor brush …/71517; Flex particles asset …/69236) | MediaPipe plugin CHOPs | particle emitters from the hands, brush trails, generative architecture | community tutorials |
| TD native Body/Face Track CHOP (`donor/td-reverse/.../Body_Track_CHOP.htm`, `Face_Track_CHOP.htm`) | NVIDIA Maxine AR SDK; Windows + RTX 20–50 only; persistent person IDs; face → 3DMM mesh (`face_model2.nvf`) | landmark channels, face mesh SOP | proprietary, RTX-only |
| Notch AI Face Tracker (https://manual.notch.one/2026.2/en/docs/reference/nodes/video/feature-tracking/ai-face-tracker/) | imports MediaPipe-format ONNX models; NVIDIA AR Body Tracker is RTX, 1 body (…/nvidia-ar-body-tracker) | face mesh (Face Tracking Mesh node) | commercial |
| Codrops 3D hand controller, Caio Bassetti (https://tympanus.net/codrops/2024/10/24/creating-a-3d-hand-controller-using-a-webcam-with-mediapipe-and-three-js/) | `@mediapipe/hands`; landmark 9 = cursor xy; depth from the wrist→PIP 2D distance; fist = dist(9,12)·4 < .35 | 21 joint spheres + a grab/drag cursor; no smoothing | tutorial |
| collidingScopes/threejs-handtracking-101 (https://github.com/collidingScopes/threejs-handtracking-101) | MediaPipe Hands | left pinch scales a sphere; right index tip touches it to recolour | MIT |
| Lens Studio 3D Hand VFX (URL in §4); Hand Joints, 25 2D points (https://developers.snap.com/lens-studio/features/ar-tracking/hand/hand-tracking-templates/hand-joints) | `HandPositionToVFX`: spawn at the index tip, direction from the index middle joint | flower shooter from the finger; fish swarm / bioluminescence use the hand as a force | Snap, proprietary |
| Instagram (Meta Spark) | — | — | third-party effects shut down 2025-01-14 (https://techcrunch.com/2024/08/27/creators-are-angered-by-metas-spark-ar-shutdown-saying-theyll-be-out-of-work-with-little-notice) |
- Face mesh wireframe: tasks-vision ships `FaceLandmarker.FACE_LANDMARKS_TESSELATION` and `HandLandmarker.HAND_CONNECTIONS` edge lists for drawing (`vision.d.ts:635`, `:974`).
- TikTok Effect House hand-tracking docs: not found in search ⚠️ unverified. Resolume / Wire: no native body tracking found ⚠️ unverified.

## §6 Costs next to what we run; HW profile Light
- Today per mask: multiclass GPU 28 ms, 27 fps (bench, STATE L42). Selfie CPU on the MacBook Air camera measured 18.9/91.9 ms p50/p95 (STATE L227).
- Added model download / disk: hand +7.8 MB, face +3.8 MB, gesture +8.4 MB, holistic +13.7 MB. Present today in `web/public/models/`: 23.4 MB (multiclass 16.4 MB + pose-lite 5.8 MB + selfie 0.25 MB).
- Added inference per frame: Pixel 6 GPU hand 12.3 ms (§2). Old-runtime laptop rates for hands are 62/48 fps on the MacBook Pro 2019 (~16–21 ms) and 136/120 fps on the GTX 1070 (~7–8 ms) [TH]. No face timing was published.
- Profiles: **Mac Light** (M4 Mac) / **PC Full** (GTX 1070 / RTX 3060), auto-detected with a manual switch (STATE L104, spec R13). The Light profile's camera budget is not stated in STATE HEAD ⚠️ unverified.
- MediaPipe's VIDEO-mode hand tracker skips the palm detector while tracking holds, so the steady-state cost is the landmark model only [H].
