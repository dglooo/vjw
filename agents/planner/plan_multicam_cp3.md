# plan_multicam · CP3 — camera core: sources, clock, `air()`

Part of `agents/planner/plan_multicam.md`. Rules: `plan_multicam_rules.md` §1. Sources: design MC1, MC4, MC5; response M3, M4, M5, §7; recheck conditions 1, 4, 6; spike §2 rules 4–5. All three steps are lane A and edit `web/src/camera/camera.ts`, so they run one after another.

## Steps

### S3.1 [x] Sources map; `selectCamera` rebuilt on it (MC1, N4)
Invoke the `ponytail` skill (full) before writing code.
- **Goal.** `camera.ts` can hold several open sources. One camera behaves as today.
- **Files.** `web/src/camera/camera.ts` (`hiddenVideo` and `video` :660–667, `resetStream` :735–746, `arm` :753–769, `startCamera` :800–803, `selectCamera` :821–886) · `web/src/camera/crop.ts` (one type) · `web/src/camera/camera.test.ts` (rig :31–105: an optional second video stub).
- **Contract.**
  ```ts
  // camera/crop.ts
  export type Crop = { zoom: number; panX: number; panY: number } // identity { 1, 0, 0 }; mapped in S6.1
  // camera/camera.ts
  type Src = { video: HTMLVideoElement; stream: MediaStream | null; url: string | null; gen: number; live: boolean; starve: number }
  export let video: HTMLVideoElement // the element of the source on air (was const)
  export type SourceRef = { kind: 'device'; id: string; label: string } | { kind: 'file'; name: string }
  export function openSource(ref: SourceRef, file?: File): Promise<string | null> // the key: the device id, or 'file'
  export function closeSource(key: string): void
  export function sourceStatus(key: string): { state: 'opening' | 'warm' | 'stalled' | 'ended'; fail: string | null; starve: number; muted: boolean } | null
  export function sourceVideo(key: string): HTMLVideoElement | undefined
  ```
- **Behaviour.** Each open source has one hidden `<video>` and one rVFC chain. A chain lives while its `Src.gen` holds. Only the chain of the source on air calls `upload()`, with stamp `gen` = `rvcGen`. `openSource` never changes the air; a failure resolves `null` and sets `fail` to the `DOMException` name; a superseded open stops its own tracks (K-7). `closeSource` of the source on air = today's `resetStream()` + `publish({ camera: null })`. `selectCamera(sel)` keeps its signature and its results: close every source, open `sel`, air it cold with today's tail (:879–885). The cold path grabs no frame (N4). `getUserMedia` is called by `openSource` and `allowCameras` only. Here `warm` = opened and playing; `starve` is 0 and `muted` is false until S3.2.
- **Nothing of today's open is dropped.** The constraints and the OSMO upgrade (:866–870), `video.loop` for a clip (:841), the mirror default (:831, :844), `camSource` (:832–834, :860–862), the `publish` calls (:835, :876, :881) and `listCameras()` after a device open (:885) each stay, in `openSource` or in the cold air. Grep every importer of `video`: none may keep a copy at module scope.
- **RED first.** T28a (`-t 'open accounting'`): `getUserMedia` calls = opened devices; a rejected open resolves `null` with `fail` and leaves the air; Off leaves 0 live tracks and an empty map. T23: the `VideoFrame` stub throws at `readyState < 2`; show it failing once with a temporary grab in the cold path.
- **Tests.** T23, T28a. Every existing test in `camera.test.ts` passes with no assertion changed: that is the R8 proof.
- **Out of scope.** The clock, `mute`, `air()`, crop mapping, `angles.ts`. **Depends on:** S1.1.

### S3.2 [x] Source clock, track events, `holdAir()` (M5, C9, N1)
Invoke the `ponytail` skill (full) before writing code.
- **Files.** `web/src/camera/camera.ts` (`tick` :564–568, `expires` :271, the `clipStatus` ages :284–290, the `onended` handler :855–859) · `camera.test.ts`.
- **Contract.** `Src.starve` in seconds, `Infinity` until the first rVFC callback (spike rule 5). `export function holdAir(): void`.
- **Behaviour.** `tick` adds `min(dt, 0.05)` to the `starve` of every open source. Each source's rVFC callback sets its own `starve` to 0. `warm` = opened, playing, not muted, `starve < 0.25`. `stalled` = muted, or `starve ≥ 0.25`. `ended` = the device track ended, or the file element raised `error`. The listeners (device track `mute`, `unmute`, `ended`; file element `error`) only mark the source.
- **Close rule (N1, binding; P5, P10).** The source on air closes through today's `resetStream()` + `publish({ camera: null })` only on `ended` (device) or `error` (file), and only when no other source is open. `mute`, `unmute` and any stall close nothing: the tracks stay live and the source stays open. With another source open the handler only marks; S4.4 decides.
- **`holdAir()`.** It freezes the clock that `expires()` and the `clipStatus()` ages read. `air()`, `resetStream()` and the next upload end the hold.
- **RED first.** T25: a `mute` handler that calls `resetStream()` (the trigger list of response M3) must fail. The file `error` arm is red today, because no listener exists.
- **Tests.** T18 (a 1.2 s rAF gap adds 0.05 ± 0.001 s; 20 capped frames without rVFC reach ≥ 1 s) · T25 · T27 (two warm sources, 300 frames: 0 uploads and 0 worker messages from the standby) · H1 (held: `videoReady` stays true 1 s after the last frame; not held: false after 250 ms).
- **Out of scope.** Forced takes, `air()`. **Depends on:** S3.1.

### S3.3 [ ] `air()`: the warm take in two phases (M4, C12, N7)
Invoke the `ponytail` skill (full) before writing code.
- **Files.** `web/src/camera/camera.ts` (`resetMask` :427, `onPoints` :468, `refPass` :543, `uploadPts` :554, `uploadTex` :683–695) · `camera.test.ts`.
- **Contract.**
  ```ts
  export type View = { crop: Crop; mirror: boolean } // the crop is not mapped until S6.1
  export function air(key: string, view: View, light?: { t: number; gate: LightGate }): boolean // false = nothing changed
  ```
- **Behaviour.** No `light` = a cold change: today's open path, no grab (N4); it sets `take` to −1.
  With `light`, **phase 1, nothing published:** read out old GL errors until `NO_ERROR` (N7) → `grab(src.video)`; a throw returns false → upload by the copy rule → `gl.getError()`. On an error or a lost context: undo the texture swap and the size record (:684–689), close the frame, return false.
  **Phase 2, same call:** `++rvcGen`, `take = rvcGen` → the source on air, `video`, mirror, `cam.xf` → `resetMask()` → `P.cut(pts)` → `uploadPts()` → `refPass(now)` with `refAt = 0` → clones to the idle hosts → stamps, `rawChecked = true` → `light.gate.last = light.t`.
  From then on the old source's chain only resets its `starve`. `onPoints` drops a reply from an older generation. An error after phase 1 follows D7 (`invalidateUpload()`).
- **RED first.** T22: a commit before the GL check changes the generation on an upload error.
- **Tests.** T21 · T22 (also the lost-context arm) · T24 · T26 (frame id on the commit frame, no host spawned, no `getUserMedia`, mask zero, `cam.stats` EMPTY until the first valid mask).
- **Out of scope.** Crop mapping (S6.1), `angles.ts`. **Depends on:** S3.2, S2.6.

## Frozen contract (CP3)
`Crop`, `SourceRef`, `openSource`, `closeSource`, `sourceStatus`, `sourceVideo`, `export let video`, `View`, `air(key, view, light?)`, `holdAir()`. `selectCamera`, `startCamera`, `clipStatus`, `cam`, `pts` and `paired` keep their meaning: the angle on air.

## Demo (CP3)
`cd web && npm run dev`, one camera: pick it, «Выключить», «Видеофайл…», reload and Start, pull the cable. Everything behaves as before and nothing new is on screen. One accepted difference: a video file that raises a decode error now closes the camera (T25); before, the camera stayed open.
