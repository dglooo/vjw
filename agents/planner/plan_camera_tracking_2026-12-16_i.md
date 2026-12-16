# Plan: camera point tracking · part i: steps S3.1, S3.2 (CP3, the points lane 1 of 2)

### S3.1 [x] The worker's points arm + the two model files
Invoke the `ponytail` skill (full) before writing code.
- **Goal:** `model: 'points'` in the same worker script (design `_f`; rev 2 §R1).
- **Files:** `web/src/camera/segment.worker.ts`, `web/src/camera/segment.worker.test.ts`, `web/scripts/models.mjs`, `web/THIRD_PARTY.md`.
- **Behaviour:**
  - Types: the CP3 contract (part `_d`). `PointsMsg` is imported as a type from `points.ts`.
  - `init` with `model: 'points'`: load the tasks whose bit is in `fam` (default `HANDS | FACE`). `HandLandmarker`: `runningMode 'VIDEO'`, `numHands 2`. `FaceLandmarker`: `'VIDEO'`, `numFaces 1`, `outputFaceBlendshapes true`. Delegate CPU. Each task gets its own `OffscreenCanvas` as the task's top-level `canvas` option (not inside `baseOptions`). The segmenter's `canvas` variable (:36, :110-111) does not change.
  - Both files join the missing-model check ("Model missing: run `node scripts/models.mjs`"). Models load at `init`, never inside a frame.
  - `ready` carries `edges`: `HandLandmarker.HAND_CONNECTIONS` and `FaceLandmarker.FACE_LANDMARKS_TESSELATION` as flat index pairs (PP6).
  - A frame: before each run, poll `isContextLost()` on each task's context, only after that task's first run (the library makes the context). Lost → answer `error` "points context lost: hands" (or `face`). No rebuild in place.
  - Run the families in `run` (default: all loaded), one after the other, on the full `VideoFrame`, with `stampNow()` (:73). Reply `PointsMsg`: `hands`, `handed`, `score`, `world`, `face`, `mouth` (the `jawOpen` blendshape, found by its name). A family that did not run has no field. Fresh buffers, transferred.
  - The points branch of `dispatch` (:208) stays inside the `try / finally` that closes the frame.
  - Synthetic arm: `init.script` present → no model, no fetch. Each run it answers scripted landmarks: a slot is seen for `seenMs`, lost for `lostMs`, from `phaseMs`; its place jumps at each return. The script's clock is the frame's `timestamp`. ⚠️ Assumption, needs confirmation: the fake camera's timestamps rise through the clip's loop; else use `stampNow()`.
  - Probe: `glloss@N` in a points worker loses the hand task's context at frame N (the :133 pattern).
  - `models.mjs`: two rows in `MODELS` (RG1). `THIRD_PARTY.md`: two rows shaped as the `pose_landmarker_lite.task` row (:26): "downloaded by `postinstall`, git-ignored", Apache-2.0, the model card link. `holistic_landmarker.task` is spike residue: not used, not recorded.
- **Tests:** P-WK1 (`dispatch` in node, synthetic arm): a slot inside its `lostMs` gives a length-0 field; a family outside `run` gives no field; `world` and `mouth` are present; the frame is closed after a throw. The file check names a missing `.task` file.
- **Done:** GATES. `node scripts/models.mjs` reports both files; each byte size equals the file already on disk.
- **Depends:** S2.2 (`PointsMsg`). **npm deps:** none (`@mediapipe/tasks-vision` 1.2.2 is installed, Apache-2.0). **Donor:** none.
- **Spike port:** `git show 18d7e99:web/src/camera/segment.worker.ts`, the block "SPIKE D2 … the points arm" (`makePoints`, `ptCanvas`, `ptLost`). Leave out the GPU delegate, the holistic task, `numHands` as an option and the `probe` message.
- **Changed during implementation:** (1) RG1: the official pages [H], [F] now link Hugging Face (`litert-community`), not MediaPipe's storage; `models.mjs` uses those URLs. Both hosts serve the same bytes (SHA-256 equal to the files on disk). (2) The synthetic arm's `ready` carries `edges` too: it imports the package for the static lists, but loads no model and fetches nothing. The missing-model check skips a scripted init. (3) The ⚠️ holds: Chrome's fake camera timestamps rise through the clip loop, on the wall clock (2 s clip, 8 s, 241 frames, 0 backward steps; `scratchpad/tracking-s31/ts.json`). The script stays on `frame.timestamp`. (4) The lost context answers exactly `points context lost: hands` (no stack). `faulty()` runs before the points branch, so the other probe faults work in a points worker too.

### S3.2 [ ] `route()` + T-LANE7–9
Invoke the `ponytail` skill (full) before writing code.
- **Goal:** the frame rule for two hosts, and the two-lane rules, in node, before `camera.ts` uses them.
- **Files:** `web/src/camera/host.ts`, `web/src/camera/host.test.ts`, `web/src/camera/lane.test.ts`.
- **Behaviour:** `route(mask, points, align)` beside `shows()` (:32):
  - `show`: true with no ready mask host; else `shows(align, mask.inFlight !== 0)`. It reads the mask host only.
  - `mask`: the mask host is ready and idle.
  - `points`: `show` and the points host is ready and idle.
  - `lane.ts` should need no change. If T-LANE8 or T-LANE9 needs one, the report names it.
- **Tests** (rev 2 `_response_e`):

| ID | file | pins |
|---|---|---|
| T-LANE7 | `host.test.ts` | a busy points host never changes `show`; no ready mask host: every frame shows; no points clone of a frame that is not shown |
| T-LANE8 | `lane.test.ts` | not wanted: the lane retires; `idle()` is false while a busy host is leaving and true after its reply |
| T-LANE9 | `lane.test.ts` | two `Lane` records: a points failure calls the points `onFail` only; the mask lane's `slot`, `failAt` and retry window do not change |

- **Done:** GATES. **Depends:** S1.2 merged and CP1 passed. **npm deps:** none. **Donor:** none.
