# Skeptic response — Camera Mixer, variant A (`design_multicam_response`)
## TL;DR
- **10 accepted (C1–C3, C6–C12), 0 disputed.** C4 and C5 are B-only and B is dropped. C2, C3 and C12 are widened by what the code shows.
- **One cut signal:** `clipStatus().generation`. Every history holder compares it. `air()` raises it on every take, crop takes included.
- **The take is rewritten (MC3 rev 2):** no expiry, one flash slot held while a take is pending, the light gate held for the last 0.5 s. Pressed ≥ 1 s ahead, a take lands on its boundary; else no later than the first boundary ≥ 1 s after the press. Only another light move that already closed the gate can hold it longer.
- **A failover is a pending take** through the same gates. The picture on air is frozen and stays valid until the cut (MC5 rev 2).
- Variant A grows from 12 to 20 product files. Each added edit is ≤ 10 lines. One class is left to the lead: decaying feedback after a camera node (§3 E).
## Freshness
2026-12-24 · system-designer (Fable 5.2) · checked at acabc233 · no product file changed, no camera opened.
Inputs: `agents/architecture-skeptic/challenge_multicam.md` (whole) · `agents/system-designer/design_multicam.md` ("D") · `agents/STATE.md` HEAD · the lead's six rulings. Code paths are relative to `web/src/`.
**This file overrides D where they differ.** "rev 2" marks a replaced decision. Every other part of D's variant A stands.
## Lead rulings applied
1. **A only.** C4 and C5 get no design change. The seam stays: `air()` is one synchronous commit with no timing inside, so a pre-roll can call it later.
2. **Hide wins for a person-only picture; the scene under it keeps drawing.** A scene must not dim because of a take: C1. Numbers: §4.
3. **Failover through the gate, last frame held:** M3.
4. **Predictable quantised take:** M2, with the worst case.
5. **No old-angle picture in a ring:** M1 and the full list in §3.
6. **Keys U / I / O / J and K; enabled cameras reopen at Start.** Both ⚠️ marks in D (MC6, the R4 row) are closed. `midi.test.ts:212–214` pins 28 keys.
## §1 Findings
| ID | Verdict | Checked in code | Design change | Replaces | Proof |
|---|---|---|---|---|---|
| C1 | accepted | `scenes/faceCuts.ts:88–89, 141`: light × (.08 + .92 · `follow`), and `follow` is 0 after `P.cut`. `faceCutsMotion.ts:20, 27`: `ready` needs `on` = 1. | `faceCutsMotion` takes the generation and returns the light factor. A generation change sets `fresh`; `follow` = 1 clears it. While `fresh`: factor 1, the motion reads no face (`ready` true, `join` × 1), and the framing still follows `on`, so it blends from manual to tracked over the 0.2 s rise. After the first lock today's rule holds: a lost lock dims to 8 %. An instance starts not `fresh`. | D risk 3; MC3.7 "Points" | `faceCutsMotion.test.ts`: generation change with `on` 0 → light 1 and a drop opens the portrait; `on` 1 then 0 → .08. Runner: constant face, one take, mean stage luma at +0.1 … +0.5 s ≥ 50 % of before. |
| C2 | accepted, widened | `scenes/echo.ts:367–376`: the copies loop draws `r.filled` slots, and a push happens only on a new copy. So the ring must empty at the check, not at the next push. `:382`: `uWas` is the old figure. `history.ts:63`: readers clamp to `uFilled − 1`. | M1. Infernal Echo: `if (r.cut(generation))` also clears both `fig` and both `trail` targets and sets `gone = Infinity` (C7). The three ring natives call `r.cut(generation)` first in `draw`. That fixes DJ ghost's ring layer (`builtin.ts:1970–1983`). | MC3.7 "History scenes"; "20 other scene modules stay untouched" | `history.test.ts`: new key → `filled` 0, same key → unchanged. `echo.test.ts` (GL stub): after a generation change no copy is drawn and the four targets were cleared. Runner: clip with a person → clip without, no old silhouette at +0.5 s in Infernal Echo and DJ ghost. |
| C3 | accepted, widened | `gl/post.ts:45–50`: 3 per closed 1 s. Every admission goes through `admitOnset` (`post.ts:62`, `scenes/stageMask.ts:159–180`). `camera/points.ts:159–166`: the points start runs on their own and write `gate.last`, so the light gate can starve a take too. D MC3.4's "≤ 1 s, cannot starve" is withdrawn. | M2. | MC3.1, MC3.3, MC3.4 | `angles.test.ts` with the real `admitOnset`, `flashGate`, `turn`, points `tick` and overlay step, the skeptic's pattern (kick × 2 + snare × 1; 174 and 128 BPM): 200 presses ≥ 1 s before the line → 0 dropped, 0 late. 200 presses at any phase → 0 dropped, none later than the first boundary ≥ 1 s after the press. Onsets ≤ 3 in every 1 s. With a held gate the three other starters start nothing. |
| C4, C5 | no change (ruling 1) | — | B is dropped. | — | — |
| C6 | accepted | `camera/camera.ts:432`: `resetMask()` empties the stats. `:627`: the first valid mask restores them. D MC3.7 was wrong on this. | No code. §4 holds the numbers and ruling 2. | MC3.7 "Mask" numbers | The runner reports take → person visible and → full, p50 / p95. Reported, not a gate. |
| C7 | accepted | `scenes/echo.ts:335–342`, `scenes/portal.ts:394–401`: the box snaps only when `gone > 1`. | Both set `gone = Infinity` on a generation change, so the first seen box snaps. Iris Core, Short Circuit and Black Gravity need nothing in A. | MC3.7 (the stats line) | `echo.test.ts`, `portal.test.ts`: stats of angle 1, 3 empty frames, stats of angle 2 with a new generation → box error ≤ 5 % on the first frame. |
| C8 | accepted | `scenes/echoSkinMotion.ts:36–44`: the `source` branch also resets `age`, `high`, `swap`, `travel`. `echoSkin.ts:201`, `alterEgo.ts:126`: `source` holds the stream id, so a take between devices hits that branch even without D's re-key. | `echoMotion` gets a last argument `cut`. A changed `cut` clears only `ring`, `i` and `sampled`. Echo Skin and Alter Ego pass the generation there, drop the stream id from `source` and stop reading `video` for it. | MC3.7 "History scenes" (the re-key) | `echoSkinMotion.test.ts`: the skeptic's trace, take at +0.1 / +0.3 / +0.6 / +0.9 s → one exchange, one-frame `swap` step ≤ .1, no pose from before the take comes back. |
| C9 | accepted | D MC5 compares a wall-clock limit with a stamp written on the main thread. Today's picture ages (`camera/camera.ts:271, 284–290`) stay wall-clock; M3 only pauses them during a held failover. | M5: no `STALL_MS`. A device fails over on `ended` or `mute` only. Every new freshness test on a source reads `Src.starve`, counted in capped rAF time. | MC5 "On-air stall"; MC3.4 "last frame < 250 ms old"; `Src.at` | `camera.test.ts`: a 1.2 s rAF gap adds 0.05 s to `starve`: no stall, no refused take. Runner: angle 2 on air, main warm, 1.2 s busy loop × 20 → the angle on air never changes. |
| C10 | accepted | `camera/camera.ts:873–884`: a clip pick and a failed pick leave `vjw.camera` as it is. | M6: storage holds device sources only, written after a successful open. | MC6 bullets 1, 2, 4; "`missing` after a reload" | `angles.test.ts`, storage stub: camera X → clip → reload → Start opens X. Camera X → failed pick → reload → Start opens X. |
| C11 | accepted, second option | Not checkable without a browser ([S] in the challenge). | M5: the crop rect comes from a grabbed frame's `visibleRect`. A rotated source has no crop. | MC2 bullets 2–3 | S1 arm 5. `angles.test.ts`: `cropRect` stays inside a visible rect that has an offset. |
| C12 | accepted, a–d | `camera/camera.ts:564–568`: `uploadPts()` runs only on a moved ramp or a reply. `:616–619`: `refPass` runs only in the tick. `points.ts:134–142`: `reset()` leaves `on` and `dir`. `camera.ts:579–581, 590–595`: a GL error ends in `invalidateUpload()`. | M4. | MC3.5 | `camera.test.ts` (GL stub): after `air()` the points textures were uploaded, the ref pass ran, every slot has `on` 0 and `dir` 0. A GL error in the upload returns false and leaves the generation, the picture, the mask and the points as they were. |
## §2 Mechanisms (rev 2)
### M1 One cut signal: the generation
- `clipStatus().generation` (`camera/camera.ts:292`) is the only cut signal. Black Box, Stereo Lenses and Shadow already key on it.
- New `Ring.cut(key): boolean` in `scenes/history.ts`. It returns true when `key` differs from the last call, and then sets `filled = 0`. Readers already clamp to what the ring holds (`history.ts:51–52, 63`), so the next frame shows the live input, never black. Every ring owner calls it once per draw, before it reads.
- `ponytail:` the three ring natives empty on every take, also on a layer with no camera node (starred: RGBA delay, Time machine, Slit scan ring). The effect restarts as it does on a scene change. Upgrade path: a per-layer key through the layer's `FrameInput` copy (`gl/live.ts:800`). A layer cannot tell today that it reads the camera: Black Box, Stereo Lenses, Negative Type, Split Flap and Unzip take no `users` claim.
### M2 The take (MC3 rev 2; replaces MC3.1, MC3.3, MC3.4)
1. **Pending.** A press stores the take; the last press wins. A press for the angle on air clears it. There is no expiry. `store.camPending` shows it until it commits, is replaced, is cleared, or its target is not warm when due (refused, the row shows the source state, the shot stays: R7).
2. **Slot.** While a take is pending, `gl/post.ts` holds one slot back: every other admission sees `cap − 1` (2 of 3; 1 of 2 in donor mode). The take admits its own onset against the full cap. Flashes + takes stay ≤ 3 in any 1 s. `ponytail:` the slot is held for the whole wait, up to one bar; narrow it to the last second before the predicted boundary if the thinner flashes are seen.
3. **Gate.** From `HOLD_AHEAD` = 0.5 s before its predicted boundary (a `now` or forced take: from the press) the take writes `gate.last = max(gate.last, t − TAKE_GAP)` on every frame, with `TAKE_GAP` = 0.4 s. This is rule 3's form (`lightGate.ts:9, 38`). The other starters need 0.5 s (`reactions.ts:85`, `camera/overlay.ts:91`) or 0.55 s (`camera/points.ts:159`), so they wait and resume 0.5 s after the cut. The take commits when it is due and `t − gate.last ≥ TAKE_GAP`. Prediction = beats to the boundary × 60 / `sync.bpm`. The 0.1 s between the two constants absorbs its error and one frame of `turn()` order.
4. **Due** as D MC3.3: `now` or `bpm` 0 → at once; else the frame where ⌊beat⌋ or ⌊bar⌋ changes.

| Case | The take lands |
|---|---|
| Pressed ≥ 1 s before its boundary | on that boundary |
| Pressed later, budget full at the boundary | on the first boundary ≥ 1 s after the press. Wait < 1 s + one period: bar < 2.4 s at 174 BPM and < 2.9 s at 128; beat < 1.4 s and < 1.5 s |
| Timing `now` | ≤ 0.4 s for the gate and ≤ 1 s for the budget |
| The gate is closed by another light move | on the first boundary after it opens. Causes: a reaction, overlay or points run that started before the press and < 0.4 s before the boundary; a vs3 analyser switch < 1.2 s before it (`reactions.ts:31, 89`); a moving vs2 mix (+ 0.2 s); the overlay's forced fall on a lost picture (`overlay.ts:282`). Not bounded while the mix keeps moving: the take stays pending and shown. |

Why row 1 holds: with the slot held since the press, two admitted flashes inside [b − 1, b] refuse a third, so the take's onset fits at b. No other run can start inside the last 0.5 s, and an older start is ≥ 0.5 s old at b. So neither flashes nor points can delay such a take, and after a late press they cost one boundary at most.
### M3 Failover (MC5 rev 2; replaces MC5 rows 1–2 and MC7 bullet 2)
- Trigger: the source on air gets `ended` or `mute` (device), `ended` or `error` (file), or `starve ≥ 1 s` (file).
- Main warm and not on air → a **forced pending take** to main, timing `now`. It passes the same warm test, slot and gate as a pressed take. It replaces a pending take; a later press replaces it; it is cleared if the source on air recovers first. Nothing is prepaid.
- While it waits, `holdAir()` stops the validity clock of the picture on air (`expires()` and the `clipStatus()` ages, `camera/camera.ts:271, 284–290`). `cam.tex`, the mask and the points stay as they are and stay valid, so nothing falls before the cut. The gate hold of M2.3 also keeps the points from starting their fall. `air()`, `resetStream()` and the next upload end the hold.
- Worst-case hold: 1 s (the budget) with the gate free; longer only by M2's last row. Known limit: after 0.5 s of hold `trackedFace` (`scenes/faceKit.ts:5`) reads the face as lost, so The Choir, Wall of Eyes, Membrane and Alter Ego go neutral before the cut.
- After `ended` the picture is still fresh, so the hold is seamless. After `mute` or a file stall the picture expired 250 ms after its last frame, as today, and the overlay fell by its own rule; the take to main is then the one counted step.
- No warm main, or `air(main)` returns false → today's `resetStream()` + `camera: null`, unchanged.
### M4 `air()` in two phases (MC3.5 rev 2)
1. **Fallible, nothing published:** grab the frame (it throws → false) → upload it by the copy rule → `gl.getError()`. On an error: undo the texture swap and the size record (`camera/camera.ts:684–688`, `copyFrame`), close the frame, return false. GL ignores a command that raises an error, so the old picture is intact. The generation, the pair, the mask and the points were not touched yet, and the old source keeps running.
2. **Commit, same call:** `++rvcGen`, `take = rvcGen` → `on`, `video`, view, `cam.xf` → `resetMask()` → `P.cut(pts)` → `uploadPts()` (C12a) → `refPass(now)` with `refAt = 0` (C12b) → clones to the idle hosts → stamps, `rawChecked = true` → `gate.last = t`.
- `cut()` contract (C12c): `reset()`, then `on = 0`, `dir = 0` and `seen = 0` on every slot.
- Out-of-memory, context loss and any GL error after phase 1 follow today's rule D7: `invalidateUpload()` (C12d).
### M5 Source clock and crop rect (C9, C11)
- `Src.starve` (s) replaces `Src.at`. The camera tick adds `min(dt, 0.05)` per rAF, and the source's rVFC callback sets it to 0. Warm = opened, playing, not muted, `starve < 0.25`. A main-thread block adds 0.05 s and a hidden page adds nothing.
- `cropRect(c, visible)` takes the `visibleRect` of a frame grabbed from that source (probed when the source opens and on the element's `resize`), not `videoWidth × videoHeight`. If the probe's visible size differs from the element's size, the source is rotated: its angles use an identity crop and `Angles.tsx` turns the crop controls off.
### M6 Storage (MC6 rev 2)
- `vjw.camAngles.v1` holds device sources only. An angle's stored source is written when `openSource` resolved a key for a device. A file source is session state, as today. A failed open writes nothing.
- After a reload an angle shows its last device, and Start reopens every enabled one (ruling 6). `vjw.camera` is written as today (`camera/camera.ts:884`): main's device, after a successful open.
## §3 Camera consumers that keep history (ruling 5)
Searched: the 22 scene modules that import the camera, `scenes/history.ts`, `gl/live.ts`, `camera/*`, for rings, framebuffer pairs, eased state and source keys.

| Consumer | History | On a take |
|---|---|---|
| **A. Camera module:** mask EMA + FGF, `cam.stats`, `camGate` | smoothed mask | `resetMask()`: zero and EMPTY at once (`camera.ts:427–435`) |
| `cam.ref` | slow EMA of the picture | snapped inside `air()` (M4) |
| `sent`, `fresh`, `paired`; points slots, One Euro filters, `cam.hands`, `cam.face` | replies in flight, the pinned pair, filtered landmarks | dropped by generation (`camera.ts:272`; new check in `onPoints`); `P.cut()` + `uploadPts()` (M4) |
| **B. Rings:** Infernal Echo `echo.ts` | ring 32, `fig`, `trail` | **new:** emptied and cleared (C2) |
| ring natives `history.ts` (RGBA delay 32, Time machine 64, Slit scan), DJ ghost's layer | picture ring | **new:** `Ring.cut` (M1) |
| Black Box (`blackBox.ts:75, 92`), Stereo Lenses (`stereoLenses.ts:98`), Shadow (`shadow.ts:79`) | film rings 25 and 61, 14 mask frames | holds: `faceDelay`, `stereoDelay` and `shadowTrace` restart on the generation (`blackBoxMotion.ts:12–17`, `stereoLensesMotion.ts:21–25`, `shadowMotion.ts:14–19`) |
| **C. Pose and values:** `echoMotion` (Echo Skin, Alter Ego) | pose ring ≤ 256 | **new:** pose ring cleared (C8) |
| box ease in Infernal Echo and Cosmic Portal | τ 0.5 s | **new:** snap (C7) |
| `irisPortrait` (Iris Core, Short Circuit), `gravityCamera` (Black Gravity) | eased framing | holds: snap after an empty-stats frame (`irisCoreMotion.ts:37–51`, `blackGravityMotion.ts:65–85`) |
| Face Cuts | lock light, portrait | **new:** C1 |
| The Choir, Wall of Eyes, Membrane, Alter Ego, Dead Signal, Slit Vision | read the face lock | holds: `on` 0 → neutral, or only the reflection hides (challenge §2; `faceKit.ts:5`, `deadSignal.ts:46`) |
| bindings on `presence`, mask stats and the 15 point sources | attack / release | the sources go idle at once; each binding eases by its own times. No picture. |
| **D. No history:** overlay (`sw` ramp), layer-mask composite, `native/camera`, `native/outline`, Negative Type, Split Flap, Unzip, Black Box live, The Choir's target, REC | one target per frame, or none | nothing to clear |
| **E. Not cleared:** shader nodes with persistent buffers after a camera node (ISF PERSISTENT passes, toy buffers A–D; `gl/live.ts:105, 626–629`), the node limiter's `hist` (`live.ts:406`) | decaying feedback | The old picture fades by the effect's own decay. Clearing it needs M1's per-layer mark and would also reset a simulation. **The lead decides:** accept, or order the mark. |
## §4 Corrected numbers (C6, ruling 2)
- At the take the mask is zero and `cam.stats` is EMPTY. The stats return with the first valid mask, ≈ 0.07–0.1 s later; the mask EMA still holds 6 masks at k = 0 (`camera/smooth.ts:20`).
- A cutout is first visible at mask 10 and full at mask 12: 0.37 / 0.44 s at 27 masks/s, 0.54 / 0.65 s at 18.6, plus the first-mask time. A person-only picture is hidden for ≈ 0.45 to ≈ 0.65 s. Ruling 2 accepts this.
- A `cut` overlay look is full again ≥ 0.7 s after the take. The face lock is back ≥ 0.75 s after it, or ≥ 1.25 s when a `cut` overlay rises first.
- D's "empty ≈ 0.2 s" and "`cam.stats` is EMPTY for that time" are withdrawn. All values are derived from the real `gate()` (challenge C6), not measured in a browser. User look gate, unchanged: one real take in the app with a cutout look and with Face Cuts, after C1 is built.
## §5 Files touched (revised)
| File | Change against D | From |
|---|---|---|
| `camera/angles.ts` + test (new) | `stepTake` rev 2, forced takes, storage rev 2, `cropRect(c, visible)` | M2, M3, M5, M6 |
| `ui/Angles.tsx` (new) | crop controls off on a rotated source | M5 |
| `camera/camera.ts` | `air()` in two phases, `Src.starve`, `holdAir()`, the `visibleRect` probe, `mute` listeners; no `STALL_MS` | M3, M4, M5 |
| `camera/points.ts`, `camera/overlay.ts` | `cut()` contract; overlay as D | M4 |
| `gl/post.ts` (added) | `held`, `admitOnset(…, own)` | M2 |
| `lightGate.ts` (added, comment only) | rule 6: the take's hold | M2 |
| `midi.ts`, `app.ts`, `store.ts`, `ui/Overlay.tsx`, `ui/CameraFrame.tsx` | as D | — |
| `scenes/history.ts` (added) | `Ring.cut`; three natives call it | M1 |
| `scenes/echo.ts`, `scenes/portal.ts` (added) | clear on `r.cut`; `gone = Infinity` | C2, C7 |
| `scenes/faceCutsMotion.ts`, `scenes/faceCuts.ts` (added) | `fresh`; the light factor moves into the motion | C1 |
| `scenes/echoSkinMotion.ts` (added), `scenes/echoSkin.ts`, `scenes/alterEgo.ts` | `cut` argument; `source` without the stream id | C8 |
| `web/scripts/multicam-runner.mjs` (new) | + arms: old silhouette, Face Cuts luma, busy loop, held failover, quantised presses | §1 |

Not touched: `gl/live.ts`, `gl/scene.ts`, `library.ts`, both workers, the other 15 camera scene modules.
## §6 Assumptions and open points
- ⚠️ Assumption, needs confirmation: rule 5's floor of 0.39 s (`lightGate.ts:13`) is the only limit on a module's GAP, so `TAKE_GAP` = 0.4 s is legal. Its derivation (`design_reaction_hotkeys` `_response_c` §R1) was not in my inputs. If it fails: `TAKE_GAP` = 0.5 s and an explicit `hold` field on `LightGate`, read by the three starters.
- ⚠️ Assumption, needs confirmation: Chrome raises `mute` on a stalled device track ([S] in challenge C9; S3 measures it). How a rotated source shows in a grabbed frame is unknown until S1 arm 5.
- The hold of M2.3 needs frames shorter than 0.1 s. A longer frame can let one other starter in; the take then waits one boundary.
- For the lead: §3 E (feedback); M1's ceiling (ring natives on a layer without the camera restart on a take); M2.2's cost (flashes capped at 2 per s while a take waits).
- One-camera edge: after a source change with Face Cuts on air, the scene stays bright until the first lock. Today it dims to 8 %. G2 and G4 stay open until S3 (two real cameras, the user).
## §7 Contract changes (consolidated, against D)
```ts
// camera/camera.ts
type Src = { video; stream; url; gen; live; starve: number; visible: DOMRectReadOnly | null; rotated: boolean } // `at` is gone
export function air(key: string, view: View, light?: { t: number; gate: LightGate }): boolean // two phases (M4); false = nothing changed
export function holdAir(): void // stops the validity clock of the picture on air; air(), resetStream() and the next upload end it
export function sourceStatus(key: string): { state: 'opening' | 'warm' | 'stalled' | 'ended'; fail: string | null; rotated: boolean } | null
// camera/points.ts: reset() + on = 0, dir = 0, seen = 0 on every slot
export function cut(s: PointsState): void
// camera/angles.ts: the stored AngleList holds device sources only (M6)
export const HOLD_AHEAD = 0.5, TAKE_GAP = 0.4 // s
export function cropRect(c: Crop, visible: { x: number; y: number; width: number; height: number }): { x: number; y: number; width: number; height: number }
export type Pending = { angle: number; beat: number; bar: number; forced: boolean } // `at` and the 5 s expiry are gone
export interface TakeIn { t: number; sync: Sync; timing: Timing; air: number; warm(i: number): boolean; last: number; admit(): boolean } // `last` = gate.last, replaces `open`
export function stepTake(p: Pending | null, i: TakeIn): { pending: Pending | null; commit: number | null; hold: boolean; refused: boolean }
// takeStep: hold → gate.last = max(gate.last, t − TAKE_GAP); held.n = pending ? 1 : 0; a lost air + warm main → forced pending + holdAir()
// gl/post.ts: `held.n` slots are kept back for a pending take (0 or 1); admits while onsets.length < cap − (own ? 0 : held.n)
export const held: { n: number }
export function admitOnset(onsets: number[], t: number, cap?: number, own?: boolean): boolean
// scenes/history.ts: true = the key changed and the ring is empty
export interface Ring { /* as today */ cut(key: number): boolean }
// scenes/echoSkinMotion.ts: one more argument; a changed `cut` clears ring, i and sampled only
(time, bpm, drop, input, tracking?, follow?, pace?, fxTime?, cut?: number)
// scenes/faceCutsMotion.ts: one more argument, one more result
(dt, bpm, cut, reply, build, drop, bass, face?, generation?: number) => { groups, time, trigger, join, overlap, light: number }
```
## §8 Spikes S1 and S2, final scope
One dispatch, on a worktree branch, no merge. Fake camera and pattern clips only. Frame time is reported, never a gate.
- **S1 crop, colour, rotation (closes G1, C11).** `new VideoFrame(video, { visibleRect })` at zoom 2 and even offsets. Arms 1–4 are the challenge's: (1) page upload and worker bitmap against a 2D-canvas crop, mean error ≤ 3/255, edges ≤ 1 px; (2) first upload against later ones ≤ 2/255; (3) landmarks map back within 2 % of the frame width; (4) no green bottom row on a software-decoded clip.
- **S1 arm 5 (new, M5).** On a 90° clip, record the probe's `visibleRect` against the element's size. Pass: a zoom-2 crop shows the right upright region (then the rotated rule is deleted), or the two sizes differ and an identity-crop take is upright and does not throw.
- **S1 on a miss.** Arms 1–4: D's fallback (the rect in the `frame` message + one blit). Arm 5: no crop on any file source.
- **S2 two warm software sources, 120 s, heavy scene (first half of G2).** (1) Standby ≥ 28 fps from a 30 fps source, no gap ≥ 250 ms. (2) The on-air mask rate falls ≤ 10 % against one source. (3) Reported only: frame time p50 / p95 and the longest rAF gap (M2.3 needs < 0.1 s). On a miss: another keep-alive, or a smaller standby size.
- **Out of this dispatch:** S3 (two real cameras, the user only) and S4 (dropped with B). The two-device plan steps wait for S3. Crop angles on one camera do not.
