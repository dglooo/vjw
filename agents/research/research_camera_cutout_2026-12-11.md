# Research — camera cutout quality: motion, edges, a console in front (delta over the 2026-11-05 camera research)

## TL;DR
- **Our pipeline today:** the worker squeezes the whole frame to 256×144 and runs the selfie landscape model. It reads the mask back to the CPU and uploads it as R8. The main thread applies a 3×3 tent and `mix(ema, raw, k)`, then shows the image only together with its own mask. In that mix, `KEEP = 0.85` is the weight of the **new** mask, so the steady EMA alone lags about one mask frame (τ ≈ 18 ms at 30 masks/s). The slow paths are larger: the jump gate's `HOLD` freeze is 6 masks and `SLOW` (0.15) gives τ ≈ 205 ms (codebase map, §2).
- **Models:** every public MediaPipe segmentation file is unchanged since April/May 2023 (`curl -I`). Meet's own HD model (512×288, 96.9 % IoU vs 94.0 % for the 256×144 one) is not public. The one newer browser option found is **Longpipe** (MIT code + weights, npm 0.0.29, 2026-12-10, one maintainer, "very new"). It has 5 tiers of 384×240–1280×768 mattes. On P3M-500-NP its IoU is .926–.979, against .934 for selfie landscape. Its SDK has a flow-gated temporal stabiliser. All its numbers are published by the vendor itself.
- **Temporal:** MediaPipe's own `SegmentationSmoothingCalculator` blends per pixel, weighted by uncertainty: confident pixels take the new mask and pixels near 0.5 lean on the previous one. Its legacy pose graph uses ratio 0.7. The Tasks API graphs we call contain **no** mask smoothing. Longpipe warps the previous matte by learned optical flow, behind a gate. RVM uses ConvGRU state. NVIDIA Maxine uses a state object plus an `NVVFX_TEMPORAL` mode. Zoom publishes nothing ⚠️.
- **Edges:** the Fast Guided Filter computes its coefficients at mask resolution and runs only `q = ā·I + b̄` at full resolution (He & Sun 2015, s = 4, >10× faster than the full filter). Meet uses a joint bilateral filter plus light wrapping. No published WebGL2 ms figure was found for either at 720p ⚠️.
- **Console in front / evaluation:** no model publishes a desk, hands-over-gear or held-object evaluation ⚠️. Mitigations found in sources: a clean background plate (BGMv2, MIT), class masks (multiclass "others", DeepLab VOC), and prompted trackers (SAM 2 / EdgeTAM). For pseudo-truth on a Mac: SAM 2.1 (Apache-2.0, MPS "preliminary"), RVM ResNet50 (GPL-3.0, torch.hub), BiRefNet-portrait via rembg (MIT). SAM 3 needs CUDA.

## Freshness
- 2026-12-11, researcher, branch `dev` @ f0dc42e. Installed in `web/`: `@mediapipe/tasks-vision` **1.2.2**. Latest on npm: **1.3.0** (2026-12-03, nightly 1.3.1-rc daily), `onnxruntime-web` 1.31.1, `@litertjs/core` 2.6.0, `longpipe` 0.0.29 (2026-12-10), `rembg` 2.0.91 (PyPI, 2026-12-09), `sam2` 1.1.0 (PyPI, 2024-12-21).
- Repos (GitHub API, `pushed_at`):
  - BGMv2: MIT, 2024-06-19.
  - RVM: GPL-3.0, 2024-04-02.
  - BiRefNet: MIT, 2026-12-05.
  - rembg: MIT, 2026-12-10.
  - sam2: Apache-2.0, 2026-05-30.
  - sam3: "SAM License", 2026-12-08.
  - MatAnyone / MatAnyone2: S-Lab 1.0 (non-commercial), 2026-07-28.
  - EdgeTAM: Apache-2.0, 2026-01-27.
  - MODNet: Apache-2.0, 2024-05-06.
  - longpipe: MIT, created 2025-10-28, 2026-12-10.
- Baselines, not repeated here: `research_camera.md` §1, §2, §10 and `research_camera_xplat.md` §1, §4, §6, §7. `./donor/` has no segmentation code (same as the baselines). The user's clips were not opened.
- ⚠️ The MediaPipe selfie and multiclass model-card PDFs downloaded fine, but their text could not be extracted (Google Docs glyph encoding). Their limitation sections remain unread.

## Codebase map (facts for §2–§4)
- `web/src/camera/segment.worker.ts`:
  - L61: `SELFIE = 256×144`.
  - L67: `createImageBitmap(frame, {resizeWidth: 256, resizeHeight: 144})` squeezes the **whole frame**, with no crop to the person.
  - L69–75: `confidenceMasks[0]` → `getAsFloat32Array()`, a GPU→CPU readback every frame.
  - L24: the mask is capped at 320×180, then quantised to u8.
  - L84–92: `pose-lite` passes the full frame.
- `web/src/camera/smooth.ts`:
  - L11: `KEEP = .85`.
  - L14–18: `AREA_MAX .6`, `JUMP .5` (relative area change), `HOLD 6` masks at k = 0 (a freeze), `SLOW .15`.
  - L32–42: `gate()`.
- `web/src/camera/camera.ts`:
  - L33: mask textures sample with LINEAR.
  - L44–56: the EMA shader `v = mix(ema, tent3x3(raw), uK)`, so uK is the **new-mask** weight.
  - L316–317: k is floored at .25 when `EXT_color_buffer_float` is missing (8-bit EMA).
  - L355–366: `camGl` uploads the camera frame only with its own mask ("ALIGN: the image waits for its mask"); ALIGN is a switch (L136), and with it off the newest frame shows at once (L435). The picture is therefore aligned to the mask, and both are late by the mask latency.
  - L79–80: `cam.tex`, the full camera image, is already on the main context and can serve as a guide image.
- Arithmetic on these values:
  - At 30 masks/s, τ = −Δt/ln(1−k): k .85 → 17.6 ms; k .25 → 116 ms; k .15 → 205 ms.
  - `HOLD` = 200 ms at 30 masks/s (250 ms at 24).
  - At 1280×720 one mask texel covers 5×5 camera pixels. A hand 1/10 of the frame tall spans ≈ 14 mask rows.

## §1 Models, 2025–2026 state
| Model | Input → mask | File | Licence | Published speed (browser unless noted) | Scope / distance |
|---|---|---|---|---|---|
| MediaPipe selfie landscape (ours) | 256×144 → 256×144 | 250,177 B | Apache-2.0 | M4 + Chrome 157, full transcode (decode → effect → encode): Tasks GPU 120–123 fps at 360p, 93–97 at 720p; CPU 150 / 81. [1] | "< 2 m", video call |
| selfie_multiclass_256x256 | 256² → 6 classes | 16,371,837 B | Apache-2.0 | Pixel 6 GPU 71 ms (baseline) | ⚠️ card unread; classes include "others (accessories)" |
| PoseLandmarker full / heavy `outputSegmentationMasks` | detector 224², landmarker 256²; mask decoded on the **pose ROI**, then warped to full size [2] | 9,398,198 / 30,664,242 B | Apache-2.0 | ⚠️ none for M + Chrome | "up to 4 m" (baseline). Needs a detected pose (1 pose → 1 mask) |
| DeepLab v3 (MediaPipe) | 257² | 2,780,176 B | Apache-2.0 | Pixel 6 GPU 103 ms (baseline) | general purpose, 21 VOC classes incl. person, chair, diningtable [3] |
| Meet HD segmenter | 512×288 | not public ⚠️ | — | 2018 MBP WebGL 4.3 ms; 96.9 % IoU vs 94.0 % for the 256×144 CPU model (8.7 ms) [4] | EfficientNet-Lite + 1×1-conv MLP decoder; temporal step not described |
| **Longpipe** xs / small / medium / large / xl | base 128×80…320×192 → matte 384×240 / 384×224 / 512×320 / 640×400 / 1280×768 (U-Net wrapper re-injects full-res detail) | matting ONNX 3.6 / 3.6 / 13.0 / 14.2 / 29.2 MB; flow head (large) 12.6 MB | MIT code **and** weights | M4, 360p, SDK as shipped, WebGPU: 344 / 332 / 250 / 158 / 83 fps (WebGL 182 / 188 / 153 / 97 / 59). 720p, network every frame, WebGPU: xs 154–157 … large 129–132 fps [1] | portrait / video-call training (P3M-10k, AISegment, COCO, OpenImages, own webcam set); ⚠️ no distance statement |
| RVM mobilenetv3 | any; `downsample_ratio` | fp16 7,503,483 B / fp32 14,975,696 B ONNX | GPL-3.0 | ⚠️ still no browser fps (native: 1080 Ti HD 104 fps) | "Full-Body" ratio row (baseline); "prefers clear target subjects, simpler backgrounds" [5] |
| MODNet | 512 ref / demo 256 | 25.9 MB fp32 (Xenova) | Apache-2.0 | ⚠️ none | portrait |
| EdgeTAM (SAM 2 class, prompted) | — | — | Apache-2.0 | 16 fps on iPhone 15 Pro Max (native); CoreML export [6] | needs a prompt (point / box / mask); ⚠️ no browser port found |
- P3M-500-NP matte quality (vendor benchmark, single images) [1]:
  - IoU: Longpipe xs .926, small .954, medium .972, large .972, xl .979; MediaPipe selfie square .940, landscape .934.
  - MAD: MediaPipe landscape .0276, Longpipe medium .0102.
  - Caveat: Longpipe trained on the P3M-10k training split.
- **Engine vs model** (same benchmark): the same selfie landscape model runs at 414 fps (360p) / 196–204 fps (720p) on **LiteRT.js WebGPU**, 205–209 / 130–132 on the Longpipe engine, and 120–123 / 93–97 on Tasks GPU. The machine was **not idle**; the vendor marks this. [1]
- **MediaPipe 1.3.0** (2026-12-03) adds "Convert GPU RGBA8 segmentation masks to normalized float32 in `PoseLandmarker` … instead of exposing raw RGBA bytes as float32 values". We run 1.2.2. https://github.com/google-ai-edge/mediapipe/releases/tag/v1.3.0
- **Longpipe integration modes:**
  - `EffectsPipeline` (MediaStream in → MediaStream out, its own worker, `background: 'transparent'` to a canvas via `attachPreview`).
  - The model layer `longpipe/model` (`TierModel`, its own WebGPU/WebGL2 canvas, `backend.readback()`). This layer drops the flow stabiliser: "A bare TierModel is a per-frame model".
  - Weights come from `cdn.longpipe.dev` (self-hostable) or HF `Longpipe/longpipe` (`onnx/<tier>/matting_landscape.onnx`, `flow_landscape.onnx`).
  - Maturity: README says "very new … expect API changes"; 31 stars; npm unpacked 2.75 MB. https://longpipe.dev/docs/model-layer
- **Official URLs** (all `curl -I` 200, 2026-12-11):
  - `https://storage.googleapis.com/mediapipe-models/image_segmenter/{selfie_segmenter_landscape/float16,selfie_multiclass_256x256/float32,deeplab_v3/float32}/latest/<name>.tflite`
  - `https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_{full,heavy}/float16/latest/pose_landmarker_{full,heavy}.task`
  - `https://github.com/PeterL1n/RobustVideoMatting/releases/download/v1.0.0/rvm_mobilenetv3_{fp16,fp32}.onnx` (`rvm_resnet50_fp32.onnx` 107 MB)
  - `https://huggingface.co/Longpipe/longpipe/resolve/main/onnx/<tier>/matting_landscape.onnx`
- implication: our mask is the lowest-resolution one in the table, and it is computed over the whole frame rather than a person crop. The pose mask and the Longpipe/Meet-style models differ on exactly those two points.

Sources: [1] https://github.com/sb2702/longpipe/blob/main/benchmarks/README.md + `results/2026-11-15-apple-m4-v2.md` · [2] `mediapipe/tasks/cc/vision/pose_landmarker/pose_landmarks_detector_graph.cc` L525–550 (master) · [3] http://host.robots.ox.ac.uk/pascal/VOC/voc2012/ · [4] https://research.google/blog/high-definition-segmentation-in-google-meet/ (2022-08-25) · [5] https://arxiv.org/abs/2108.11515 · [6] https://github.com/facebookresearch/EdgeTAM

## §2 Temporal stability under motion
- **Why a uniform EMA ghosts:** every pixel, confident or not, keeps (1−k) of its old value per update. Where the body moved, the old position fades out by (1−k)^n, and that is the trail. In our code the steady k is .85, so the trail is 15 % after one mask and 2 % after two. A 3-to-30-mask lag appears only on the gate's paths: `HOLD` freezes the mask (k = 0) for 6 masks on any relative area change > 50 %, then `SLOW` .15 (τ ≈ 205 ms) and the 8-bit floor .25 (τ ≈ 116 ms) take over. Codebase map above.
- **Uncertainty-weighted blend (MediaPipe `SegmentationSmoothingCalculator`):**
  - Formula: `out = new + (prev − new) · uncertainty(new) · ratio`. Uncertainty comes from the binary entropy H(p), as `1 − (1 − H)²`, approximated by a 5th-order polynomial in (p − .5)².
  - Effect: a pixel at p ≈ 0 or 1 takes the new mask (no ghost); a pixel near .5 leans on the previous one.
  - Ratio: the legacy pose graph uses 0.7 (`pose_segmentation_filtering.pbtxt` L44–47); the example in the header comment uses 0.9.
  - The Tasks graphs (`image_segmenter_graph.cc`, `pose_landmarker_graph.cc`) contain no mask smoothing; grep of master, 2026-12-11.
  - https://github.com/google-ai-edge/mediapipe/blob/master/mediapipe/calculators/image/segmentation_smoothing_calculator.cc
- **One-Euro filter (Casiez et al., CHI 2012):** an EMA whose cutoff rises with speed, `fc = fc_min + β·|dx/dt|`.
  - Authors' tuning: β = 0, fc_min ≈ 1 Hz, lower fc_min until jitter goes, then raise β until lag goes. https://cristal.univ-lille.fr/~casiez/1euro
  - MediaPipe uses it for **landmarks**, not masks: (min_cutoff .05, β 80, d_cutoff 1), "~0.01 alpha static, ~0.94 moving fast", and (.1 / 40), (.01 / 10) for other landmark sets (`pose_landmark_filtering.pbtxt` L115–124, L185–194, L234–239).
  - ⚠️ No source found that applies it per pixel to a mask. Per pixel, |dx/dt| is the mask's own frame difference.
- **Flow-warped previous mask (Longpipe):** "the previous matte is warped along [backward flow] … then blended with the fresh prediction through a gate that backs off where the flow is unreliable (fast motion, occlusion seams)". On skip frames the matte is warped forward rather than frozen. The flow is a learned head on the shared encoder. https://longpipe.dev/docs/architecture
- **Recurrent (RVM):** ConvGRU at several decoder scales. Error falls over the first ~15 frames and then stays stable. The state learns to reconstruct background revealed by motion, and the network "forgets" at shot cuts. Turning recurrence off lowers quality and consistency. [5]
- **NVIDIA Maxine AI Green Screen:** a state object (`NvVFX_StateObjectHandle`) "to track the input video stream to keep the temporal consistency", plus the `NVVFX_TEMPORAL` mode ("Apply temporal filtering"). ⚠️ The cost and the parameters are not stated. https://docs.nvidia.com/maxine/vfx/1.3.0/API/Architecture/CreateandSetStateVariables.html
- **Google Meet:** neither Meet post describes a temporal step ⚠️ [4]. **Zoom:** no official technical source found ⚠️. **OBS** (royshil): EMA 0.85 + a PSNR skip (baseline xplat §6).
- implication: two of the published references gate the blend per pixel (MediaPipe by confidence, Longpipe by flow reliability). The OBS-style EMA we copied is the only one that is uniform.

## §3 Edge refinement (low-res mask → camera frame)
- **Guided filter:** O(N), edge-preserving; the output is locally `q = a·I + b`. https://kaiminghe.github.io/eccv10/
  - **Fast Guided Filter (He & Sun 2015, arXiv 1505.00996, Alg. 2):** subsample I and p by s. Compute the box means of I, p, I·I, I·p, then a, b, and their box means, all at low resolution. Bilinearly upsample ā and b̄ and output `q = ā·I + b̄` with the **full-res** I. Complexity O(N/s²); ">10× speedup with almost no visible degradation"; s = 4 in all examples. Feathering example: r = 60, ε = .001². https://arxiv.org/abs/1505.00996
  - Pass count, inferred from the algorithm (⚠️ not a published WebGL figure): with a grey guide, about 4 low-res passes (2 separable box pairs) plus 1 full-res pass of 2 bilinear taps + 1 FMA. A colour guide needs a 3×3 covariance inverse per low-res pixel.
  - **Deep Guided Filter:** RVM trains it end to end (s = .25 HD, .125 4K). The paper reports better Grad and dtSSD than the Fast GF at small overhead [5].
- **Joint bilateral upsampling (Kopf et al., SIGGRAPH 2007):** each output pixel takes a window of low-res samples, weighted by spatial distance and by guide-colour distance. https://www.johanneskopf.de/publications/jbu
  - Arithmetic: a 5×5 window at 1280×720 = 23 M weighted taps per frame. ⚠️ The paper's window size was not re-read.
- **Google Meet (2020):** "a joint bilateral filter to smooth the low resolution mask", optional, and skipped on low-end devices. Background blur uses separable filters, "to remove halo artifacts". **Light wrapping** lets background light spill onto the foreground edge to hide edge error. No per-stage ms. https://research.google/blog/background-features-in-google-meet-powered-by-web-ml/
  - Meet HD (2022) replaced bilinear upsampling with a learned 1×1-conv MLP decoder [4].
  - Longpipe's U-Net wrapper "upsamples the base's output back up while re-injecting high-resolution detail". This is learned refinement inside the model.
- **Matting vs a hard mask:** the matting models (RVM, MODNet, Longpipe) output alpha in [0,1] trained on hair and edges. The selfie output is a confidence map, not alpha. A Google engineer advises the confidence mask over the category mask for smooth edges (baseline xplat §1, #4630). The P3M benchmark scores the selfie confidence as alpha: MAD .0276 vs .0102 for a 512×320 matte [1].
- ⚠️ No published WebGL2 timing at 720p was found for a guided, joint-bilateral or DGF refinement.
- implication: of the refinement methods, only the Fast Guided Filter puts the expensive steps at mask resolution, and our main context already holds both inputs (`cam.tex`, the EMA mask).

## §4 Foreground objects (desk, keyboard, console, hands, held items)
- **Published evaluations: none** for any model, covering a desk or console in front, hands over gear, or held objects ⚠️ (searched MediaPipe issues, the RVM paper, Meet, Longpipe).
- What the sources do say:
  - RVM: "prefers videos with clear target subjects … favors simpler backgrounds" [5].
  - MatAnyone (2025): auxiliary-free human matting "deteriorates in complex or ambiguous backgrounds". https://arxiv.org/abs/2501.14677
  - The ML Kit selfie card (baseline): errors sit at the boundary and lose thin features (fingers).
  - SAM2Matting (arXiv 2606.27339, June 2026, no code): claims to handle "targets with attached objects", but the abstract page does not say so ⚠️.
  - TD/Maxine exposes a "Chair Segment" switch (baseline §10).
- **Mitigations found in sources:**
  - **Clean background plate (BGMv2, MIT since 2020-12-21):** "requires capturing an additional background image". Anything absent from the plate is matted as foreground, so a desk captured in the plate stays background. 4K 30 / HD 60 fps on an RTX 2080 Ti. Its video script "is not meant to be real-time". https://github.com/PeterL1n/BackgroundMattingV2
    - ⚠️ No browser port was found. Lighting-change sensitivity was not re-read; with stage light it is a risk, not a measured fact.
  - **Class masks:** multiclass "others (accessories)" + "body-skin" (hands) (baseline §10). DeepLab VOC has chair / diningtable / tvmonitor classes at 257² [3].
  - **Prompted trackers:**
    - SAM 2 / EdgeTAM take a box or mask prompt and track it. A box around person + gear follows the prompt, not the "person" class.
    - The MediaPipe interactive segmenter (`magic_touch.tflite`, 6,227,884 B, keypoint-prompted) exists. ⚠️ Its input size was not checked.
  - **Hands:** the MediaPipe HandLandmarker gives 21 landmarks per hand and **no** mask. https://developers.google.com/edge/mediapipe/solutions/vision/hand_landmarker
- **Pose-ROI arithmetic:** the selfie model sees the whole frame at 256×144. The pose mask is decoded on a 256² crop around the detected body and then warped back [2], so a person smaller in frame gets more mask pixels on that path.
- implication: the clean-plate route is the only one whose design keeps a static desk out of the cutout by construction, and the only one that depends on a static camera and static light.

## §5 Evaluation without hand labels (local Mac, nothing uploaded)
| Pseudo-truth | Licence | Person-specific? | Mac local | Install (official) |
|---|---|---|---|---|
| **SAM 2.1** video predictor | Apache-2.0 | prompted: 1 click or box on frame 0, then propagated | MPS works; notebook: "Support for MPS devices is preliminary … might give numerically different outputs and sometimes degraded performance" | `git clone https://github.com/facebookresearch/sam2 && cd sam2 && pip install -e . && cd checkpoints && ./download_ckpts.sh` |
| **RVM ResNet50** | GPL-3.0 | yes (human matting, recurrent) | ⚠️ README names only CPU/CUDA; MPS untested; `requirements_inference.txt` pins torch 1.9.0 | `torch.hub.load("PeterL1n/RobustVideoMatting", "resnet50")` + `"converter"` → `convert_video(...)` |
| **BiRefNet-portrait / -matting / _HR-matting** | MIT (HF cards) | portrait-trained; still images, no temporal state | ONNX via rembg CPU, or transformers | `pip install "rembg[cpu,cli]"` then `rembg p -m birefnet-portrait <in_dir> <out_dir>` (folder mode); `-om` = mask only |
| MatAnyone 2 (CVPR 2026) | S-Lab 1.0 (NC) | video matting from a first-frame mask (e.g. SAM 2) | third-party CoreML port "MatAnyone2Kit" | `pip install -e .` in the repo |
| SAM 3 (text prompt "person") | SAM License | yes (concept prompt) | **no**: README requires CUDA 12.6+ | — |
- ⚠️ **Privacy:** rembg also ships `withoutbg` / `atlascloud` models that take an API key, i.e. cloud calls. Only the local ONNX models keep frames on the machine.
- ⚠️ Inference, not tested: a salient-object or "background removal" model (BiRefNet general, rembg defaults) may keep a desk or console as foreground. The portrait / person / prompted ones are scoped to the person.
- **Metrics:**
  - **IoU** at threshold .5 (the Longpipe/P3M convention) [1].
  - **Boundary F-measure:** DAVIS contour accuracy F, the precision/recall of boundary pixels within a tolerance band (Perazzi et al., CVPR 2016). https://davischallenge.org/davis2016/code.html
  - **MAD** and **dtSSD** (temporal coherence: the SSD between temporal derivatives of predicted and GT alpha; Erofeev et al., BMVC 2015), used by RVM [5].
  - **GT-free flicker:** the warping error of Lai et al., ECCV 2018: occlusion-masked difference between frame t and flow-warped frame t+1 of the output. https://arxiv.org/abs/1808.00449
  - Frame-to-frame mask MAD on spans where nothing moves (⚠️ no standard name found).
  - **Latency:** camera frame time → mask arrival. Our `camMask.mainMs` / `?bench` timer already record main and GPU ms (camera.ts L340–352, L372–384).

## §6 Shortlist (facts only, no pick)
| Technique | Expected gain (as published) | Cost | Effort in our stack | Source |
|---|---|---|---|---|
| Uncertainty-weighted blend (MediaPipe calculator, ratio .7) | blend only where p ≈ .5; confident pixels current | same 1 pass at mask res as today | edit `emaPass` shader + the `gate` k | §2 calculator .cc |
| Motion-adaptive k (One-Euro idea per pixel) | less lag on motion, less jitter at rest | 1 pass + prev raw mask texture | shader + 1 texture | §2 Casiez ⚠️ per-pixel use unsourced |
| Fast Guided Filter, `cam.tex` guide | edges follow image edges; >10× faster than full GF | ~4 low-res passes + 1 full-res pass ⚠️ untimed | new passes in camera.ts GL side | §3 He & Sun |
| Joint bilateral upsampling + light wrap (Meet) | Meet's refinement; halo hiding | k² taps per output pixel at full res ⚠️ untimed | 1–2 passes | §3 Meet 2020 |
| PoseLandmarker full/heavy mask (needs 1.3.0 for the GPU mask fix) | "up to 4 m"; ROI-cropped mask | 9.4 / 30.7 MB; ⚠️ no M + Chrome fps | already wired as `pose-lite`; model file swap | §1 |
| LiteRT.js engine, same selfie model | ~2× fps vs Tasks GPU at 720p (vendor bench) | new dep `@litertjs/core` (Apache-2.0) | runtime swap in worker | §1 [1] |
| Longpipe model layer (medium/large) | IoU .972 vs .934 (P3M-NP); 512×320 / 640×400 matte | 13–14 MB; own GPU context; readback | new dep (MIT, 0.0.x); per-frame only | §1 [1] |
| Longpipe full pipeline (flow-gated stabiliser) | temporal stability + flow-warped skip frames | + flow head 12.6 MB (large) | MediaStream in/out, transparent preview canvas | §2 |
| RVM mobilenetv3 via ORT-Web WebGPU | alpha + recurrent memory; DGF edges | 7.5 MB fp16; ⚠️ no browser fps | new runtime, WebGPU→WebGL copy (baseline §3) | §1, §2 |
| Clean-plate matting (BGMv2) | static desk stays background by design | captured plate; ⚠️ no browser port | model port + capture UI | §4 |
| Pseudo-truth set (SAM 2.1 + RVM-R50 locally) | IoU / boundary F / dtSSD / warping error without labels | local Python, MPS preliminary | scratch scripts on clips in `scratchpad/` | §5 |
