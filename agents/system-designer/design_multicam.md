# Design — Camera Mixer, release 1 (`design_multicam`)

## TL;DR
- **A · one pipeline, several warm sources.** `camera.ts` keeps its single texture / mask / points pipeline. A map of open sources feeds it. A take re-points the pipeline at another playing source on one frame. Smallest change that meets R1–R8.
- **B · A + matched take.** The cut lands on the first frame + mask pair of the new angle, so cutouts, layer masks and `presence` never dip. Same contracts as A, more logic in `camera.ts`.
- **C · a pipeline per source.** Every source owns its texture and uploads every frame. Ready for release 3, large refactor.
- An angle = source + crop + mirror + mask settings. The crop is applied where the frame leaves the `<video>`, so texture, mask and points all describe the cropped picture. A take is one gated light event, and `cam.live` stays true, so no worker restarts.
- **Recommendation: A now, B as the next checkpoint**, decided on the spec §5 numbers. Every timing and cost figure below is derived or assumed. None is measured.

## Freshness
2026-12-23 · system-designer · source_commit 41ea6ccb · `agents/STATE.md` HEAD read.
Inputs: `thoughts/spec_multicam.md` §§1–5 · `agents/research/_adhoc/multicam_inputs_2026-12-23.md` §§1–4 · `thoughts/spec_camera_frames.md` §3.
Code read at 41ea6ccb: `web/src/camera/{camera,overlay,lane,host,users,points,smooth,frameSettings,xf,segment.worker}.ts`, `web/src/{app,midi,lightGate,recorder}.ts`, `web/src/gl/{engine,post}.ts`, `web/src/audio/sync.ts`, `web/src/scenes/{alterEgo,echoSkin,stereoLensesMotion,camera}.ts`, `web/src/ui/Overlay.tsx`, `web/scripts/overlay-runner.mjs:290–300`.
No camera was opened. No new dependency, so no licence to record. The web was used for two API references only (MDN `VideoFrame()`, W3C WebCodecs). Their behaviour in our pipeline is gap G1.

## Constraints
- **Scope:** `spec_multicam.md` §2 R1–R8, release 1. §3 releases 2–3 stay reachable with no scaffolding. §4 non-goals: network video, per-camera recording, identity, camera audio, native helpers.
- **Kept from `spec_camera_frames.md` §3:** the editor never acquires a device (R1). Cutout modes never expose the background on a missing source or mask (R4). Looks, frame settings, reset and hide survive (R5). One stage composite for live and REC, with C / MIDI / L / G unchanged (R6).
- **Light rules in code that a take must obey:** I-LG1 (`lightGate.ts`: one record, starts ≥ GAP 0.5 s apart), I-OV1 (`overlay.ts:71`), I-PT1 (`points.ts:144–169`), the flash budget `flashOnsets` ≤ 3 per s (`gl/post.ts:45–50`).
- **Measurement (spec §5):** frame time is reported, never a gate. Agents use fake devices or clips only.

## Decisions common to A and B
MC1–MC9 answer the nine points of the brief. C differs in MC1, MC2 and MC4 only.
### MC1 Ownership
- `camera.ts` owns `sources: Map<key, Src>`, with `Src = { video, stream, url, gen, at, live }`: one hidden `<video>` (`hiddenVideo()`, camera.ts:660) and one rVFC chain per open source.
- The pipeline stays single and module-level: `cam`, `paired`, the stamps, both lanes. `on` is the source on air. `video` becomes `export let` and follows `on.video`. Importers read it per call (alterEgo.ts:126, echoSkin.ts:201, camprobe.ts).
- New `camera/angles.ts` owns the angle list, its storage, the pending take and the failure policy. It imports `camera.ts`. `camera.ts` never imports it.
- `cam.*`, `paired`, `clipStatus()`, `pts` and `camGate` keep their meaning: the angle on air.
### MC2 Angle versus device
- Source key = the device id, or `'file'` for the one local video. Two angles with one key share one `Src` and differ by `View = { crop, mirror }`. A take between them runs the same code as a take between devices.
- Crop = `{ zoom, panX, panY }` in `frameSettings.ts` units (`ranges`, lines 5–9). It keeps the device's aspect. `cropRect()` returns even pixel bounds.
- The crop is applied at the two `new VideoFrame(video)` sites (camera.ts:704, 713) as `{ visibleRect }`. The clones for both hosts and the upload into `cam.tex` inherit it. So `cam.w/h`, `cam.xf`, mask uv and point uv are crop-relative, and no consumer changes. A cropped angle always takes the `frame` arm (camera.ts:703–709), because the element upload (:710) cannot crop. An identity crop passes no `visibleRect`: today's path, bit for bit.
- ⚠️ Assumption, needs confirmation (gap G1): `texImage2D`, `createImageBitmap` (segment.worker.ts:98) and MediaPipe `detectForVideo` (:240, :248) honour `visibleRect` in Chrome. Fallback built from calls already in the code: the rect travels in the `frame` message, the worker crops with `createImageBitmap(frame, x, y, w, h, …)`, and the page crops with one blit pass.
- Mirror = `View.mirror` into `coverFit()` (camera.ts:690). Consumers keep reading `cam.xf[0] < 0`.
- The mask model then sees the crop at its full input size (456 × 256), so a "hands" crop gets a full-resolution mask.
- A crop edit commits on slider release. On the angle on air it is a take to itself through the same gate, because old masks and points are in another uv space.
### MC3 The take (A's sequence; B replaces steps 5–7)
1. Press → `takeAngle(i)` stores `pending = { angle, beat: ⌊sync.beat⌋, bar: ⌊sync.bar⌋, at }`. The last press wins. A press for the angle on air does nothing.
2. Each rAF `takeStep` runs as a third `Step` in app.ts `keys` (:568). `turn()` then orders it fairly with the reactions and the overlay (I-LG1 rule 4).
3. Due: timing `now`, or `sync.bpm === 0` → at once. `beat` / `bar` → the frame where `⌊sync.beat⌋` / `⌊sync.bar⌋` changes (`audio/sync.ts:11–12`; a grid reset also counts). A quantised take that a gate refuses waits for the next boundary. After 5 s it is dropped with a UI notice.
4. Admission, in this order. The target is warm (playing, last frame < 250 ms old), else **refused, shot kept**. Then `t − gate.last ≥ GAP`. Then `admitOnset(flashOnsets, t)`. `takeStep` runs at app.ts:939, before `render()` at :1017 where the scene bindings spend the budget, so a saturated ⚡ budget delays a take by ≤ 1 s and cannot starve it.
5. Commit `air(key, view, { t, gate })`, synchronous, same rAF: grab `new VideoFrame(src.video, { visibleRect })` first (it throws → return false, nothing changed) → `++rvcGen`, `take = rvcGen` → `on`, `video`, view → `resetMask()` → `P.cut(pts)` → clones to the hosts that are idle → `uploadTex()` → `refAt = 0`, so `cam.ref` snaps → GL error check, `rawChecked` → `gate.last = t`.
6. First frame on stage = `render()` of the same rAF. After admission the latency is 0 frames. The picture is ≤ 1 capture period old.
7. In between:
   - **Mask:** all-zero at once (the K-4 / N-2 rule). Old replies die on `Stamp.gen` (camera.ts:272, 450). New masks pass the unchanged gate: 6 masks held, then SLOW (smooth.ts:19–21, 36–46). Derived, not measured: empty ≈ 0.2 s, ≈ 94 % after 13 masks ≈ 0.43 s at 30 masks/s. `cam.stats` is EMPTY and `presence` is 0 for that time.
   - **Points:** every `on` is 0 at once and every slot reads never-seen. A reply sent before the take is dropped by a new generation check in `onPoints` (camera.ts:468). They rise only by I-PT1: ≥ GAP + YIELD = 0.55 s after the take, then a 0.2 s ramp.
   - **Overlay:** one new rule in `checkPicture` (overlay.ts:278): a generation change with `take === generation` and a ready picture is not a change. A `full` look therefore cuts at k = 1. A `cut` look falls at once, as today, and ramps back ≥ GAP later.
   - **History scenes:** Stereo Lenses, Black Box and Shadow already key on `clipStatus().generation` (stereoLensesMotion.ts:21, blackBox.ts:97, shadow.ts:67). Alter Ego and Echo Skin switch their `source` key from the stream id to `generation` (alterEgo.ts:126, echoSkin.ts:201), so two crops of one device reset too.
   - **Workers:** `cam.live` stays true and both `wanted()` hold (camera.ts:362, 404). No host retires, no model reloads, and the director's playlist does not churn (app.ts:895).
### MC4 Standby cost
A warm off-air source costs, per frame: the browser's capture and decode (unmeasured, G2) and one rVFC callback that stamps `src.at`. No `VideoFrame`, no upload, no worker message. Previews draw only while the camera panel is open.
### MC5 Failure and privacy (R7)
| Event | Rule |
|---|---|
| On-air `ended` (unplug) | The handler only marks the source. The next `takeStep`: main warm and not on air → forced take to main, immediate and prepaid (`flashOnsets.push(t)`, `gate.last = t`). Otherwise today's `resetStream()` + `camera: null` (camera.ts:855–859). |
| On-air stall | No frame for `STALL_MS` (knob, start 1000 ms, unmeasured) or a track `mute` → the same policy. Without a warm main nothing new happens: the raw picture ages out at 250 ms and the overlay falls, as today. The source stays open. The stall clock restarts when the page becomes visible. |
| Standby ended or stalled | Marked in the list. A take to it is refused. If main is lost while another angle is on air, the air does not change. |
| Failed acquisition | `openSource` resolves `null`. The angle shows the `DOMException` name, never thrown (the camera rule at camera.ts:792). The air is untouched. |
| Late reply | Mask: `Stamp.gen`. Points: the new generation check. The old source's rVFC: stamps only. A superseded open stops its own tracks and a late `ended` is ignored, both by a per-key `gen` (as K-7 does at camera.ts:853, :856). |
| Privacy | `getUserMedia` is called only by `openSource` (an enable click, or Start for a persisted `enabled`) and by today's `allowCameras`. Failover never opens a device and targets main only. A re-plugged device is not reopened. Off closes every source and clears every `enabled`. |
### MC6 Storage and migration (R8)
- New key `vjw.camAngles.v1` holds `AngleList`. `parseAngles(raw, legacyId)`: valid → the list. Absent or invalid → one angle built from `vjw.camera` (enabled, identity crop, mirror on, main 0), or an empty list. Migration writes nothing. The first edit writes the list.
- `vjw.camera` keeps being written with the main angle's device id, so an older build still reopens it. `vjw.camFrame.v1`, `vjw.camLook`, `vjw.camOverlay` and `vjw.camPoints` are unchanged.
- `Angle.mask` holds that angle's `edge` and `softness`. The frame editor writes the frame key as today and also the `mask` of the angle on air. A take applies it through a new `applyAngleMask()` in `overlay.ts`, which swaps `requested` and `applied` without a revision, so no fall is forced. No `mask` → the take leaves both values as they are.
- The picker in `Overlay.tsx:303–315` edits angle 1 through `setSource(0, ref)`: close its old source if no other angle uses it, open the new one, air it cold when angle 1 is on air or nothing is. With one angle this is today's sequence.
- `startCamera()` (app.ts:208) opens every angle that has `enabled` and a device, then airs main cold. ⚠️ Assumption, needs confirmation: a persisted `enabled` counts as the operator's explicit enable (today's "decision 7", camera.ts:798, does this for one camera).
### MC7 Flash gate and REC
- One take = one run in the I-LG1 record and one admitted onset. Bounds: ≤ 2 takes per s, and cuts + ⚡ ≤ 3 per s. The picture cut, the mask clear, the points clear and a `cut`-look fall share one frame: one luminance step.
- A forced failover is prepaid: it never waits and it is counted. Its rate is bounded by the number of sources, because a dead source is never reopened automatically.
- REC: `recorder.ts:38` captures the stage canvas. A take creates no canvas and no track. Camera streams never enter the recording.
### MC8 Seams for releases 2 and 3 (nothing is built)
- Release 2: `takeAngle(i)` is the only entry. A cue field `angle` can join `fragmentFields` (composition.ts:59) and fire where cues apply (app.ts:916). Minimum shot length and rules are callers of `takeAngle`.
- Release 3: both sources are already warm in `sources`. Tracking pinned to main = a second pointer beside `on` inside `upload()`. A second picture on stage = `copyFrame()` from `sourceVideo(key)` into a scene-owned texture, as `scenes/video.ts` does for clips. Replay = a frame ring like Stereo Lenses' film.
### MC9 Tests without a camera
- **Vitest, pure:** `parseAngles` (legacy id, invalid JSON, > 4 angles, ranges) · `cropRect` (even, inside) · `stepTake` (now / beat / bar, bpm 0, grid reset, last press wins, not warm, gate closed, budget full, expiry, on-air no-op) · the `fallback` table.
- **Vitest, existing rig** (camera.test.ts:31–105, with one video stub per `createElement`): a warm take spawns no host · an old mask reply and an old points reply are dropped · a throwing grab changes nothing · `videoReady` is true after `air` · today's single-source tests pass unmodified, which is the R8 proof.
- **`overlay.test.ts`:** a `full` look holds k through a take, a `cut` look falls, the gate is charged once. **`midi.test.ts`:** five new codes, one action per press.
- **Headless Chrome, two sources with no new Chrome fact:** source 1 = the file-backed fake camera (overlay-runner.mjs:290–300), source 2 = the local clip as the `file` source, angle 3 = a crop of source 1. Arms: switch-to-frame (`readCam()`), switch-to-valid-mask (`clipStatus().maskReady`), late frames, unplug (dispatch `ended` on the track), stall (pause the clip element), failed open (unknown id), REC through cuts, 8 presses per s → ≤ 2 commits per s and ≤ 3 onsets per s, `getUserMedia` call count = enabled devices.
- The real two-camera check is the user's (spec §5).

## Variant A — one pipeline, several warm sources
**Summary.** MC1–MC9 as written. Raw pictures cut clean. Everything that needs a mask or points hides at the take and returns by today's rules.
```mermaid
flowchart LR
  subgraph ANG["camera/angles.ts"]
    LIST["angle list<br/>vjw.camAngles.v1"] --> TAKE["takeStep<br/>quantise, gates, failure policy"]
  end
  subgraph CAM["camera/camera.ts"]
    SA["source A<br/>video + stream"] --> ON{"on air"}
    SB["source B<br/>video + stream"] -. "stamp only" .-> ON
    ON --> UP["upload()<br/>VideoFrame, visibleRect = crop"]
    UP --> TEX["cam.tex, cam.xf, cam.ref"]
    UP --> MH["mask host"] --> MSK["cam.mask, cam.stats"]
    UP --> PH["points host"] --> PTS["pts, cam.hands, cam.face"]
  end
  KEY["keys + MIDI pads<br/>app.ts key switch"] --> TAKE
  UIA["ui/Angles.tsx<br/>rows + previews"] --> LIST
  TAKE -- "air(key, view)" --> ON
  TEX & MSK & PTS --> USE["overlay, native scenes, layer masks, toys"]
  USE --> STAGE["stage canvas"] --> REC["MediaRecorder"]
  SA & SB -. "drawImage, 10 Hz, panel open" .-> UIA
```
```mermaid
sequenceDiagram
  participant K as key or pad
  participant A as angles.takeStep
  participant C as camera.air
  participant H as mask and points hosts
  participant O as overlay and scenes
  K->>A: takeAngle(i), once per press
  loop every rAF, inside lightFrame
    A->>A: due? warm? gate open? onset admitted?
  end
  A->>C: air(key, view, t)
  C->>C: grab frame, generation++, resetMask, P.cut, upload, ref snap
  C->>H: clones of the new frame, hosts stay alive
  C-->>O: same rAF, new picture, mask 0, points idle
  H-->>C: old-angle replies, dropped by generation
  H-->>C: new masks through the unchanged gate
  O->>O: cut look fell at the take, ramps back after GAP
```
**Modules and files (`web/src/`).**

| File | Change |
|---|---|
| `camera/angles.ts` + test (new) | list model, storage, migration, `cropRect`, `stepTake`, `fallback`, `takeAngle`, `takeMain`, `takeStep`, `setSource`, `setAngle` |
| `ui/Angles.tsx` (new) | angle rows: source, enable, name, crop, mirror, main, Take, state badge, preview canvas |
| `camera/camera.ts` | `sources`, `openSource`, `closeSource`, `air`, `sourceStatus`, `sourceVideo`; `video` → `let`; crop in `upload()`; generation check in `onPoints`; `clipStatus().take`; `selectCamera` / `startCamera` rebuilt on these primitives |
| `camera/points.ts`, `camera/overlay.ts` | `cut()`; the accept rule in `checkPicture`, `applyAngleMask()` |
| `midi.ts`, `app.ts`, `store.ts` | 5 `KEYS` codes; 5 `case`s and `takeStep` in `keys`; store fields |
| `ui/Overlay.tsx`, `ui/CameraFrame.tsx` | mount `<Angles />`, picker → `setSource(0, …)`; copy `edge` / `softness` into the angle on air |
| `scenes/alterEgo.ts`, `scenes/echoSkin.ts` | `source` key → `generation`, one line each (20 other scene modules that import the camera stay untouched) |
| `web/scripts/multicam-runner.mjs` (new, in git) | the MC9 browser arms |

**Contracts.**
```ts
// camera/camera.ts — mechanism only
export let video: HTMLVideoElement             // the element of the source on air (was const)
export type SourceRef = { kind: 'device'; id: string; label: string } | { kind: 'file'; name: string }
export type Crop = { zoom: number; panX: number; panY: number }          // identity { 1, 0, 0 }
export type View = { crop: Crop; mirror: boolean }
export function openSource(ref: SourceRef, file?: File): Promise<string | null>   // the key; null + status.fail. Never changes the air
export function closeSource(key: string): void
export function sourceStatus(key: string): { state: 'opening' | 'warm' | 'stalled' | 'ended'; fail: string | null } | null
export function sourceVideo(key: string): HTMLVideoElement | undefined            // previews (R6)
export function air(key: string, view: View, light?: { t: number; gate: LightGate }): boolean  // no `light` = cold; false = nothing changed
// clipStatus() gains `take: number`: the generation made by the last warm take, -1 after a cold change
// selectCamera(sel) stays for the probe, the runners and the tests: close every source, open sel, air it cold

// camera/angles.ts — pure parts node-tested, as frameSettings.ts
export interface Angle {
  name: string                                 // free text (spec §1)
  source: SourceRef | null
  enabled: boolean                             // the operator's explicit enable, persisted (R3, R7)
  crop: Crop
  mirror: boolean                              // default: device true, file false (camera.ts:831, 844)
  mask?: { edge: number; softness: number }    // absent: a take leaves both as they are
}
export type Timing = 'now' | 'beat' | 'bar'
export interface AngleList { v: 1; angles: Angle[]; main: number; timing: Timing }   // ≤ 4 angles
export function parseAngles(raw: string | null, legacyId: string | null): AngleList  // strict, never throws
export function cropRect(c: Crop, w: number, h: number): { x: number; y: number; width: number; height: number }
export type Pending = { angle: number; beat: number; bar: number; at: number }
export interface TakeIn { t: number; sync: Sync; timing: Timing; air: number; warm(i: number): boolean; open: boolean; admit(): boolean }
export function stepTake(p: Pending | null, i: TakeIn): { pending: Pending | null; commit: number | null; refused: boolean }
export function fallback(l: AngleList, air: number, warm: (i: number) => boolean): number | 'off' | null   // MC5
export function takeAngle(i: number): void     // keys, pads, UI; later cues and rules
export function takeMain(): void
export function takeStep(t: number, gate: LightGate, sync: Sync, admit: () => boolean): void   // app.ts wraps it as a Step

// camera/points.ts
export function cut(s: PointsState): void      // reset() + every `on` 0 with no ramp; the take's light event covers it

// store.ts (UiSnapshot)
angles: (Angle & { state: 'off' | 'opening' | 'warm' | 'stalled' | 'missing' | 'failed'; fail: string | null })[]
camAir: number; camMain: number; camPending: number | null; camTiming: Timing
```
**Reuse.** No library, no donor. Reused in place: `hiddenVideo`, `copyFrame`, `coverFit`, the `frameSettings.ts` ranges, both lanes, `admitOnset`, the `lightGate.ts` `Step`, `readCameraSetting` / `saveCameraSetting`, the overlay-runner fixtures.

**Acceptance.**

| ID | How A meets it |
|---|---|
| R1 | ≤ 4 `Angle`s in `vjw.camAngles.v1`, each with its crop, mirror and mask. One `Src` per key serves several angles. A device id missing from `enumerateDevices()` shows state `missing`; so does a file angle after a reload, until the file is picked again. |
| R2 | `AngleList.main`; `takeMain()`. |
| R3 | `enabled` → `openSource`. On a warm take the new angle's current frame is uploaded on the commit frame (no black), `resetMask()` runs (no previous cutout), `P.cut` and the generation check run (no stale pose). Limit: a picture made only of the person is empty until the new mask arrives (R5 "hide"). |
| R4 | `KeyU` / `KeyI` / `KeyO` / `KeyJ` = angles 1–4, `KeyK` = main. All five are free today. ⚠️ Assumption, needs confirmation: the codes are the lead's pick. `e.repeat` is ignored (app.ts:344) and a pad fires on note-on only (midi.ts:38–45). `timing` is in the list. |
| R5 | The lanes are untouched: one mask host and one points host, fed by the source on air only. |
| R6 | `ui/Angles.tsx`: one 2D canvas per enabled angle, `drawImage(sourceVideo(key), …cropRect)` at ≤ 10 Hz while the panel is open. DOM only, outside the stage canvas. `camAir` marks the angle on air. |
| R7 | MC5. |
| R8 | One angle with an identity crop runs today's code path. The storage keys keep their meaning. Scenes and sets hold no camera id. MC7 covers the flash gate and REC. |
| Frames §3 | No call path from the editor to `openSource` (R1). Mask 0 at the take, so no background shows in cutout modes (R4). Look and frame keys untouched (R5). One stage composite (R6). |

**Roadmap.** MC8. **Risks.** Open risks 1–4 and 6–9; risk 2 is A's own. **Effort.** M.

## Variant B — A + matched take
**Summary.** A plus a two-phase take. The air changes only when the new angle has its first matched frame + mask pair. Raw pictures, cutouts, layer masks, `cam.stats` and `presence` then switch together on one frame.
```mermaid
stateDiagram-v2
  [*] --> Idle
  Idle --> Pending: press, last press wins
  Pending --> Idle: not warm or expired, shot kept
  Pending --> Preroll: T0, due and admitted, gate charged
  Preroll --> OnAir: T1, first matched pair, atomic commit
  Preroll --> OnAir: 250 ms cap or no mask user, commit as A
  OnAir --> Idle
  note right of Preroll
    Old angle stays on air, frozen.
    Hosts are fed by the new angle.
  end note
```
**Delta to A.**
- T0 = A's admission. The gate is charged and the onset admitted at T0, so nothing else starts a ramp during the pre-roll.
- Pre-roll: `upload()` feeds both hosts from the incoming source, keeps the RGB companion of each request (as `pairing` does, camera.ts:717) and uploads nothing. The outgoing source only stamps. So the old angle stays on air with its last frame, mask and points, frozen for ≈ 1 mask period + ≤ 1 capture period (unmeasured), capped by `PREROLL_MAX` = 250 ms.
- T1 = the first incoming mask in `camGl()`. Atomic commit: `++rvcGen` → `on`, `video`, view → the companion frame becomes `cam.tex` and `paired.tex` → the EMA is seeded at k = 1 through a new pure `seed()` in `smooth.ts` → `cam.stats` → `cam.ref` snap → `P.cut(pts)`. A first mask with area > AREA_MAX is not seeded: commit as A.
- No mask user (`count() === 0`), the cap reached, or a host failure: commit as A.
- Overlay: the same accept rule now also holds a `cut` look at k = 1, because `maskReady` is true at T1.
- Points behave as in A (I-LG1 rule 4).

**Files.** A's list, plus `camera/smooth.ts` (`seed`) and more of `camera/camera.ts` (`upload`, `onMask`, `camGl`, `current`). No contract changes for consumers.
**Acceptance.** As A. R3 holds without A's limit: a person-only picture holds the old pair, then shows the new one.
**Roadmap.** As A. **Risks.** Open risk 5. B works inside the pairing and gate rules (K-4, N-2, D2), the most delicate part of `camera.ts`, so its R8 regression risk is medium. **Effort.** A + M.

## Variant C — a pipeline per source
**Summary.** Each open source owns a small pipeline (element, texture, `ref`, stamps) and uploads every frame, on air or not. Each enabled angle gets its own texture from a GL crop blit. `cam` becomes a facade that follows the angle on air. The mask lane and the points lane stay single (R5) and are re-pointed on a take.
```mermaid
flowchart LR
  D1["device 1"] --> S1["Source 1<br/>tex, ref, stamps<br/>uploads every frame"]
  D2["device 2"] --> S2["Source 2<br/>tex, ref, stamps<br/>uploads every frame"]
  S1 & S2 --> AT["angle textures<br/>GL crop blit"]
  AT --> BUS{"program bus"}
  BUS --> FAC["cam facade<br/>tex, xf, ref, mask, points"]
  BUS --> TR["one mask lane<br/>one points lane"] --> FAC
  FAC --> USE["overlay, scenes, layer masks"]
  AT -. "release 3, second texture" .-> USE
```
**Modules.** New `camera/source.ts` (the per-source pipeline). `camera/angles.ts` and `ui/Angles.tsx` as in A. `camera/camera.ts` is rebuilt as bus + facade + lanes.
**Contracts.** `interface Source { key: string; video: HTMLVideoElement; tex: WebGLTexture; w: number; h: number; stamp: Stamp; close(): void }` and `interface AngleTex { tex: WebGLTexture; w: number; h: number; xf: Float32Array }`. `cam` keeps its fields, copied from the on-air `AngleTex` each tick. The `angles.ts` contracts are A's.
**Acceptance.** R1–R8 as A. The page-side crop needs no `visibleRect` (the workers still need the rect). Mask and points after a take behave as in A, or as in B if its pre-roll is added.
**Roadmap.** Release 3 reads a second `AngleTex` directly.
**Risks.** Standby cost = one upload per source per frame (unmeasured). The module state of `camera.ts` and its rules (K-1…K-11, N-2, D2) move into objects: the highest R8 risk, and every test rig changes. It builds release-3 structure now, which the ponytail rule forbids.
**Effort.** L.

## Comparison
| | A | B | C |
|---|---|---|---|
| R1–R8 | met (R3 by "hide") | met (R3 by "hold") | met, as A or B |
| Raw picture on a take | same rAF | T1, ≈ 1–3 frames later (unmeasured) | same rAF |
| Cutout, layer mask, `presence` | empty ≈ 0.2–0.45 s; `cut` look back after ≥ 0.5 s | continuous | as A or B |
| Points after a take | idle ≥ 0.55 s + ramp | same | same |
| Standby work per frame | one stamp | one stamp | one upload per source |
| `camera.ts` change | 4 functions + primitives | A + pairing and gate path | rebuilt |
| R8 regression risk | low | medium | high |
| Release 3 | seams (MC8) | seams (MC8) | ready |
| Depends on gaps | G1, G2 | G1, G2, G6 | G2 |
| Effort | M | M + M | L |

## Recommendation
Pick A, and plan B as a separate later checkpoint. A delivers the whole mixer (list, warm standby, quantised takes, previews, failover, migration) while the pipeline changes in four functions only, and its one visible weakness is known in advance: mask-derived pictures are empty ≈ 0.2–0.45 s after a take and a `cut` look returns after ≥ 0.5 s. Whether that reads as a cut is a look question that needs a real take in the app, and its size depends on numbers that spec §5 has not produced yet. B removes it inside `camera.ts`, `smooth.ts` and `overlay.ts`, behind the same `air()` call, so nothing in A is thrown away. C buys release 3 early at the price of the highest regression risk and one upload per standby source per frame; release 3 can start from A's seams.

## Decision needed
1. **Variant:** A (recommended), A with B as a planned second checkpoint, or C.
2. **Spike before the plan:** G1 (`visibleRect` at three sinks) and G2 (two sources on the fixtures, the spec §5 numbers). Recommended: yes, one dispatch. Its result fixes the crop mechanism and gives B's go / no-go number.
3. **Two assumptions to confirm:** a persisted `enabled` reopens cameras at Start (MC6); the five key codes (R4 row).
4. **The user's gate, if the lead wants one:** whether A's cutout dip on a take reads as a cut. It needs a real take in the app, not stills.

## Open risks, ranked
1. **HIGH · unmeasured.** Two 720p30 captures at once: USB bandwidth rejection, decode load, frame pacing. If too costly, warm standby (R3) is not affordable on that machine. Knob: a lower `ideal` size for non-main sources in `cameraConstraints()`.
2. **HIGH · A only.** Cut looks, layer masks, `native/camera` cut, `presence` and the `cam.stats` scenes are empty ≈ 0.2–0.45 s per take. A scene made only of the person reads black for that time (R3 "never black" against R5 "hide safely"). B removes it.
3. **HIGH · every variant.** Points-driven looks are idle ≥ 0.55 s + a 0.2 s ramp after every take (I-LG1 rule 4). Shortening it means changing I-LG1. Release 3's "tracking stays on main" is the real fix.
4. **MED.** G1: `visibleRect` at three sinks. The fallback costs one blit and one bitmap per frame.
5. **MED · B only.** `seed` puts one bad first mask on air for 1–2 masks. The pre-roll freezes the old shot for up to 250 ms on a slow host.
6. **MED.** Stall thresholds and `mute` behaviour on real devices (Continuity Camera, USB) are unmeasured. A false failover is possible. Knob: `STALL_MS`.
7. **MED.** A saturated ⚡ budget delays a take by ≤ 1 s. A forced failover can be a fourth onset in one second.
8. **LOW.** `export let video`: an importer that caches the element goes stale. None does today.
9. **LOW.** Preview cost (4 × `drawImage` at 10 Hz) is unmeasured. It runs only while the panel is open.

## Research gaps
- **G1** Chrome: does `texImage2D` upload only the `visibleRect` of a `VideoFrame`; do `createImageBitmap(frame)` and MediaPipe `detectForVideo(frame)` honour it; does a `VideoFrame` built from a playing hidden `<video>` outside rVFC hold the current frame. Known from the references: `visibleRect` is a constructor option and its offset must be even for I420 / NV12.
- **G2** Cost of two simultaneous 720p30 captures and of decoding a hidden second `<video>` (spec §5).
- **G3** Chrome fake devices: `--use-fake-device-for-media-stream=device-count=N` for two device sources in one run (seen in Chromium source only). Not blocking: fake camera + clip already give two sources.
- **G4** `MediaStreamTrack` `mute` and frame stalls on real USB and Continuity cameras.
- **G5** Cost of the 2D-canvas previews.
- **G6** Switch-to-valid-mask with a real device: inference time plus the gate's HOLD (needed for B's go / no-go).
