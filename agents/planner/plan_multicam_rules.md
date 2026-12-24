# plan_multicam · rules, rulings, matrix deltas, open questions

Part of `agents/planner/plan_multicam.md`.

## §1 Rules for every step
- The step text is the brief: one step, one fresh coder, own worktree, about 45 min, at most one targeted browser check.
- First action: invoke the `ponytail` skill (full). Ask `graphify query` before reading code.
- Line anchors were true at 91d925c8. Another team merges scenes, so find each anchor again by the quoted symbol.
- Order: write the RED test, see it fail for the stated reason, make the change, see GREEN.
- Targeted command: `cd web && npx vitest run <the step's test files>`.
- Done-check: `cd web && npm run lint && npm run typecheck && npm test && LC_ALL=en_US.UTF-8 npm run build`, every exit code 0.
- No existing assertion changes (T30). Two declared exceptions: `lightGate.test.ts:203` (S4.3, ruling O5) and `midi.test.ts:212–214` (S5.3, Q2). Rig additions are allowed.
- No physical camera, ever. Browser checks go through `overlay-runner.mjs` or `multicam-runner.mjs` (fake-device flags).
- Frame time and late frames are reported, never a gate (O1). The thresholds that the matrix marks "proposed" (T07, T09, T10, T35, T38) are provisional (O6): report a near miss, do not tune the code to it.
- No new npm dependency and no donor code in any step. The crop table is our own spike code.
- UI copy is Russian, in the style of the camera panel (`web/src/ui/Overlay.tsx:301–339`).
- Report drift as `**Changed during implementation:** <what and why>`.
- Out of scope in every step: spec §3 releases 2 and 3, `gl/live.ts`, `gl/scene.ts`, `library.ts`, `scenes/builtin.ts`, both workers.

## §2 Plan rulings (settled by the order of authority, or by the planner where marked)
| ID | Rule | Source → what it replaces |
|---|---|---|
| P1 | Crop geometry comes from each grabbed frame: `rotation`, `flip`, `visibleRect`, coded size. Rotated sources can be cropped. No open-time probe, no `Src.visible`, no `Src.rotated`, no `sourceStatus().rotated`; crop controls stay on. | spike §2.1–2.3 → response M5, §7 |
| P2 | Explicit display size on every 0° / 180° grab, none at 90° / 270°. Every frame is closed once, also on errors. | spike §2.2, §2.4 |
| P3 | A pending take holds two flash slots until 0.1 s after its cut. `drop` bindings keep the full cap. Other admissions: ≤ 1 per closed 1 s. Total ≤ 3. | STATE N2, O2 → response M2.2 |
| P4 | A drop and a take may share a boundary. If only one fits, the drop is admitted and the take waits one boundary. | STATE O4 |
| P5 | Only `ended` (device) or `error` (file) may close the camera, and never while main is warm. `mute` and a stall close nothing. | STATE N1, recheck condition 1 → response M3 |
| P6 | `takeStep` tests `gate.last` as read before this frame's write. | recheck condition 2 |
| P7 | A take never expires. A failover is a forced pending take through the same gates, with the last frame held. A press for a dead angle leaves it running. | response M2, M3; STATE O3 → design MC3.3, MC5, MC7 |
| P8 | Storage holds device sources only, written after a successful open. | response M6 → design MC6 |
| P9 | Accepted; no test may fail on these: feedback that fades after a take (class E, `native/vs3-limitless` included), ring effects that restart on a take, Face Cuts bright until its first lock, a cutout hidden for about 0.45–0.65 s after a take. | STATE rulings; response §3 E, §4 |
| P10 | Planner: `camera.ts` closes by itself only when the lost source is the only open one (today's path). With several open it only marks, and `takeStep` decides. | keeps master shippable between S3.2 and S4.4 |
| P11 | Planner: `sourceStatus()` also returns `starve` and `muted`, and `fallback()` takes `lost`. `takeStep` needs them to tell a lost source from a slow one. | response M3 triggers → response §7, design `fallback` |
| P12 | Planner: a device source opens only while its angle is enabled; a file pick enables its angle. The row on air cannot be disabled or removed. | spec R3, R7; design MC5 "Privacy" |

## §3 Matrix deltas (for the S4 coverage pass)
1. T20 is rewritten by P1: the rotation × flip table; a rotated source keeps its crop. It lives in `crop.test.ts`.
2. T41 stays as the one regression row, `cropcolor`: arm `scaled` (S1.2, the defect) and arm `zoom2` (S6.1, landmarks only). The colour arms and the mutant `noVisibleRect` were Chrome facts measured in spike S1; they are not repeated.
3. T42 has no runner row: T20 pins the table, the spike measured Chrome. T43 has no gate row: `frametime` reports its two numbers. Real devices are T46.
4. T44 is reported, not a gate (O1). T40, T44 and T45 share the row `frametime`.
5. T35 runs inside the row `keys`; its mutant `cutNoOnset` is named `noGate`.
6. The note-on half of T34 is T03: a learned pad dispatches its key once on `window` (`app.ts:337`). The runner presses keys only.
7. T06: the series is recorded at the step's base commit, not at fcfcb1b0, because scene modules change on master.
8. Split rows: T19 (S4.1 pure, S5.1 storage) · T21 (S2.6 `cut()`, S3.3 `air()`) · T28 (a S3.1, b S4.4, c S5.1) · T11 (S2.1; the release arm again in S4.3).
9. T05 runs on `takeStep` with `./camera` mocked, because the forced bookkeeping lives in the wrapper.
10. T07: arm A holds two slots (P3); the control arm holds none.
11. T04: `fallback` takes `lost` as an argument (P11). A file source is lost at `starve ≥ 1 s`, but warm ends at 0.25 s.
12. Plan tests without a matrix row: D1, D2 (S1.1) · H1 (S3.2, `holdAir`) · A1 (S6.3, per-angle mask; R1 has no row for it) · A2 (S6.2, crop edit on air).

## §4 Open questions (the default is applied; the plan does not wait)
- **Q1 Home of the crop mapping.** Response §7 puts `cropRect` in `camera/angles.ts`. Design MC1 forbids an import from `camera.ts` into `angles.ts`. Spike rule 3 needs the mapping at the grab, inside `camera.ts`. Default: the new leaf `web/src/camera/crop.ts`, the 21st product file.
- **Q2 `KEYS` count pin.** Response ruling 6 and T03 speak of 28 pinned codes. `midi.test.ts:214` pins 23 today; five new codes make 28. O5 allows one assertion edit. Default: the pin and its title change in S5.3 as a second declared edit.
- **Q3 Donor mode under two held slots.** With `DONOR_WCAG` = 2 a donor-fed flash gets 0 while a take waits. Response M2.2 promised 1 of 2; N2 names no donor case. Default: the literal N2 rule; S2.1 records the donor numbers.
- **Q4 What a `drop` input is.** Default: a binding with `source === 'drop'` in `boundStep` (`gl/post.ts:86`). `scenes/stageMask.ts:159–180` also admits on a drop; it is not in response §5 and stays a normal admitter.
- **Q5 A stalled device that raises no `mute`.** Recheck condition 7 then wants `starve ≥ 1 s` for devices too. Only T46 can show it. Default: the knob `LOST_STARVE.device = Infinity` (S4.4); set it to 1 if answer b of T46 reads "frozen".
- **Q6 Long frames and the gate hold.** Recheck condition 7 wants an explicit `hold` field if frames ≥ 0.1 s come more often than one per 10 s. The spike note gives the standby gap (83 ms), not the rAF gap. Default: no `hold` field; S6.6 reports the rAF numbers and the lead decides.
- **Q7 Which takes hold slots.** The recheck says "a quantised take"; the lead ruling says "a waiting take". Default: every pending take, also `now` and forced ones. An immediate take then holds the slots for 0.1 s after its cut.

## §5 Shared files (another team merges scenes into master)
| File | Steps | Edit |
|---|---|---|
| `web/src/app.ts` | S5.1, S5.3 | 1 line at :208; ≤ 8 lines in the key switch; 1 step in `keys`; 1 import |
| `web/src/midi.ts`, `midi.test.ts` | S5.3 | 1 line in `KEYS`; the count pin collides with any other new key: rebase, then recount |
| `web/src/store.ts` | S5.1 | one block: 5 fields, 5 defaults |
| `web/src/ui/Overlay.tsx` | S5.1, S5.2 | 2 call sites; 1 mount line |
| `web/src/gl/post.ts` | S2.1 | about 10 lines |
| `web/src/scenes/` history, echo, portal, faceCuts, faceCutsMotion, echoSkin, echoSkinMotion, alterEgo | S2.2–S2.5 | ≤ 10 lines each; run them early, before a scene retune lands |
| `web/src/lightGate.test.ts` | S4.3 | T-LG1 only |

New scenes land in `scenes/builtin.ts`, `library.ts` and new scene files; no step touches those. Before each merge the lead rebases the step branch on master. Merges stay one at a time.

## §6 Lanes (at most two agents at once)
- **Lane A:** S1.1 → S1.2 → S2.1 → S2.6 → S3.1 → S3.2 → S3.3 → S4.3 → S4.4 → S5.1 → S5.2 → S5.3 → S5.4 → S5.5 → S6.2 → S6.3 → S6.4 → S6.5 → S6.6.
- **Lane B:** S2.2 → S2.3 → S2.4 → S2.5 → S4.1 (after S3.1) → S4.2 → S6.1 (after S3.3, merged before S5.4).
- A lane B step shares no file with the lane A step that runs beside it. The critical path to the first real try is S1.1, S2.1, S2.6, S3.1–S3.3, S4.1–S4.4, S5.1, S5.2: 12 steps.

## §7 Lead amendments after the coverage pass (2026-12-24; they override the steps and §4)
Source: `agents/test-architect/coverage_multicam.md` G1–G15.
| Gap | Step | Amendment |
|---|---|---|
| G1 | S4.4 | Q5 overruled: `LOST_STARVE.device = 1` s. It acts only while main is warm, so N1 holds. Test: device stub, `starve` 1.0, main warm → forced take to main; main not warm → nothing closes. |
| G2 | S2.1 | Q4 overruled: a drop admitted by `scenes/stageMask.ts` counts as a `drop` input and keeps the full cap. T10 gets a stageMask arm, 100 % admitted when the take is pressed ≥ 1 s ahead. `stageMask.ts` joins the files of S2.1. |
| G3 | S5.1 | A set and a scene JSON saved at the base commit load and round-trip unchanged, with no new camera key. |
| G4 | S5.4 | Runner row `standby2`: mask rate with one and with two warm software sources, balanced order. Reported; a loss above 10 % is repeated and explained before CP5 is shown to the user. |
| G5 | S6.1 | Runner arm `rotate`: files with 90° and 180° metadata. A phone turned on a live track stays unproven. |
| G6 | S6.1 | Arm `zoom2` also checks colour, mean error ≤ 3/255 against a 2D-canvas crop, with the mutant `noVisibleRect`. |
| G7 | S5.4 | Keep the mutant `cutNoOnset` next to `noGate`. |
| G8 | S3.1 | The cold-grab stub throws until the first `requestVideoFrameCallback`. |
| G9 | S5.3 | A learned pad's note-on dispatches its key once on `window`. |
| G10–G15 | S4.3, S2.6, S5.4, S3.3, S6.1, S2.1 | Add the small assertion named in the coverage file to the step it names. |
| From S1.1 | S6.1 | `grabInit` returns `null` for non-square pixels too: that must not drop a crop; use the rect without a display size and measure it. An odd coded size clamps to an odd width, so "every value even" holds only for even coded sizes. |
| Order | S1.2 | Not on the critical path: runs when a lane is free, before S5.4. |
| From S2.4 | S4.3, S6.5 | Face Cuts can step from 8 % to full light on the first frame of a new source when the old lock was already lost. Accepted for a manual pick today. Prove that on a take this step falls on the take's own admitted onset, never as a second one. |
| From S2.4 | S6.5 | In S2.4's app runs the face in `tracking.mjpeg` locked at camera frame 157–159; S1.1 used the still at frame 540. Check the frame each row needs. |
| From S2.1 | S4.3 | `own` is narrower than the plan: a binding whose source is the drop, but not a clock on it nor a donor hit in its place. In donor mode a donor-fed flash gets none while a take waits. |
| From S2.1 | CP5 | Accepted: under Chevron Auto one drop asks for two onsets, the mask's and the scene's. The mask wins, and beside a waiting take the scene's own flash is refused in 13–99 % of modelled cases (often refused today without a take). Revisit if the user notices. |
| From S2.6 | S3.3 | `clipStatus().take` is a literal −1: `air()` must replace it with real state. The accept rule covers whole-picture looks only; a cutout always falls in the take's frame. |
| From S2.6 | S5.4 | `web/scripts/camera-frames-runner.mjs` waits for the English label "Edit camera frame"; the UI is Russian. Existing defect: fix the labels when that runner is needed. |
| Gates | all | Run `npm test` alone, after lint, typecheck and build: in parallel with another coder it hits 20 s timeouts (T-A10 and audio tests). |
| From S1.2 | S3.1 on | Rerun `node scripts/multicam-runner.mjs cropcolor` and its control (`--control --mutant noDisplaySize`) after every merge that touches `camera.ts` or `crop.ts`. The control needs the text `export function grabInit(` in `crop.ts`. A new row = one `ROWS` entry (`fixture`, `run`, `mutants`). |
| From S3.1 | S3.2 | The P10 half of a device's `ended` is already in `acquire()`. `Src` has an extra `opening`; failure reasons live in the map `fails`. |
| From S3.1 | S5.1 | Opening a new file replaces the old one under the key `file`; if the old file is on air, the air goes empty. Handle it in the list. |
| Gates | all | In a worktree whose `node_modules` is a symlink, use `npx tsc -b --force`: the build-info cache is shared, so a plain `tsc -b` may skip files. |
| From S4.1 | S5.1 | `stored()` writes `source: null` for a clip. When a clip replaces a device in an angle, keep that angle's last stored device when writing the list; otherwise C10 returns: a one-camera user loses the camera after an edit and a reload. |
| From S4.1 | S4.3, S4.4 | `warm(i)` passed to `fallback()` must be false for a disabled angle, or the picture can go to a camera the operator turned off instead of to 'off'. |
| From S4.1 | S5.1, S5.2 | Accepted drift: an open source's own state wins over the device list; an enabled angle that never opened reads `missing`. |
| From S3.2 | all runners | `sourceStatus().muted` reads the track's own flag; there are no `mute` / `unmute` listeners. A dispatched fake `mute` event marks nothing: a runner must fake the flag. |
| From S3.2 | S3.3, S4.4 | `holdAir()` ends on an upload or `resetStream()`. `air()` must end it too (contract), and a forced take dropped without either must also end it, or the clock stays stopped. |
| From S3.2 | S5.1, S5.2 | A source reads `stalled` until its first frame (62 ms in Chrome): do not flash «Нет кадров» right after an open. A clip that breaks alone closes with no reason given: its angle reads `missing`; beside another open source it reads `failed`. A file that is garbage from the start raises no error in Chrome 159 and stays `stalled`. |
| From S4.2 | S4.3 | `commit` can be 0: test `!== null`. `pending` is a new object every frame: compare `pending?.angle`. Store the frame's `sync` before the early return of `takeStep`, or the next `press` keeps a stale count and cuts off the line. `HOLD_AFTER` is yours. Use 59.94 Hz frames in tests. |
| From S4.2 | S4.3 (T07) | A tempo jump up inside the last 0.5 s before a line can land a take one line late (16 of 1,830 modelled cases, never more than one). T07 allows it. |
| From S4.2 | S4.4 | **Lead ruling:** a press for the angle that a forced take already waits for keeps `forced: true` (pressing main during a failover to main must not make it wait for the bar). A press for another angle replaces the forced take as usual. |
| From S4.2 | S4.4 (T28b) | **Lead ruling:** a yes from `admit()` is spent even if `air()` then returns false. A failing `air(main)` therefore retries when the flash budget allows (about twice per second), not every frame. T28b expects that; test it with the real `admitTake`. |
| From S4.2 | S6.2 | **Lead ruling:** one pending slot. An operator's take to another angle wins: a view edit on air never replaces it; the edit is stored and shows at that angle's next take. A press for the angle on air cancels a waiting take to another angle, never a waiting view edit. A view edit uses `press(pending, air, { sync, air: -1 })`. |
| From S3.3 | S4.3 | `light.t` is the frame's animation time in seconds. Call `takeStep` after the camera tick and before the render (the `keys` array in `web/src/app.ts` works). The light gate file is `web/src/lightGate.ts`. |
| From S3.3 | S5.1 | `air()` does not update `store.camera` or the saved camera: the caller does it on a commit. |
| From S3.3 | S4.4 | A refused take keeps the hold; a retry on the next frame works. Each refusal logs one `console.warn`: log only the first of a run. |
| From S3.3 | S6.1 | Pass `view.crop` to `grab(src.video)` in phase 1 and store it in `putOnAir()`, so that `upload()` uses the same crop. |
| From S3.3 | S6 validation | `air()` p50 is 1.2–1.7 ms without hosts and 23–25 ms with the mask and points hosts (98 % of it in `gl.getError()`, waiting for the GPU): a take costs one or two dropped frames. Reported, not a gate. |
| From S6.1 | S4.4 | Defect in `air()`: from a non-square-pixel clip on air, a take to a camera of the same shown size is refused every time (GL 1281), because the texture has the pixel size and the record the shown size; a failover to main would retry forever. **Authorised fix in `camera.ts`:** `at.w = 0` right after the grab in phase 1 (the texture is reallocated), with a RED test; a failure still restores the size record. |
| From S6.1 | S6.2 | **Lead ruling:** `panX` +1 moves the crop to the right as the operator SEES it. On a mirrored view negate `panX` for `air()` and for the preview, so the slider matches the frame editor. `panY` +1 = up, confirmed. Every crop edit is a new object: `air()` keeps a reference. |
| From S6.1 | S5.4 | `cropcolor` now covers `zoom2` and `rotate`; its controls are `noDisplaySize`, `offsetSwap`, `noVisibleRect`, `sizeOnly`. A new mutant must name the check that catches it. |
| From S4.3 | S4.4 | Put the failover after the early return and before `const { last } = gate`. `stepTake` returns `pending: null` on a refusal and on a commit: put a forced take back before the `held.n` line when it was refused or `air()` returned false. Guard `onAir` = −1. |
| From S4.3 | S5.1 | `setList` puts nothing on air and drops a waiting take: use it at Start only, never for edits. Set `onAir` when the cold `air()` returns true. When an angle is removed or moved, fix `onAir` and `pending.angle`: a missing index makes `warm()` throw in the render loop. |
| From S4.3 | S6.2 | In a one-angle list the slots open on the frame after a view edit's cut, not after 0.1 s. Keep them for `HOLD_AFTER` there too: one more condition in the early return. |
| Lead, wiring | S5.1, S5.3 | **S5.1 wires `takeStep` into `web/src/app.ts`** (the `keys` step of S5.3), because «В эфир» in S5.2 needs it. The coder names the `Sync` value that is current there. S5.3 keeps only the key codes and MIDI. S5.2 and S5.3 then share no file and may run side by side. |
| From S4.4 | S5.1 | **Lead ruling, frozen source:** today the camera layer is empty for 1.6–2.1 s when the source on air freezes, because the picture lapses at 0.25 s and the loss counts from 1 s. While main is warm and is not the angle on air, hold the picture (`holdAir`) as soon as the source on air is `stalled` after its first frame; the cut still comes at 1 s. With no warm main, and with one camera, nothing changes. |
| From S4.4 | S5.1 | Publish `camAir` and `camera` on a commit and when a close leaves nothing on air. Put a new source into the list before the old one closes: `opening` is not a loss, a closed source is. `allOff()` calls `setList`, or main comes back by itself later. `setMain` during a waiting failover re-aims it. A dead source stays in the list as `ended`; `openSource` replaces it. |
| From S4.4 | S5.2 | A row can read `stalled` for up to 1 s before the failover. Pressing main during a failover keeps it forced. |
| From S4.4 | S5.5 | `track.stop()` plus a dispatched `ended` reproduces Chrome's black last frame; the event alone does not. A fresh worktree lacks `web/public/mediapipe` and the `.task` models: without the first, masks never start. |
| From S4.4 | S5.5, S6 validation | Watch for one unexplained event: the overlay dropped once during a pressed bar take with a healthy camera; not seen in 57 more takes. |
| From S5.1 | S5.2 | Rows are `s.angles[i]` with `state` and `fail`. `setAngle(n, {})` adds a row, `setAngle(i, null)` removes one. The row on air ignores off and remove, but its source can change. All file rows share one clip: a new file replaces it in every row. A row that is on without a source reads `missing`: show it as «Нет источника», not as an error. A garbage file stays `opening` for good. A camera picked on a switched-off row is not stored until it opens. |
| From S5.1 | S5.3 | `takeStep` is wired with `f.sync`. Only the key codes and MIDI remain: `takeAngle(i)`, `takeMain()`. |
| From S5.1 | S5.4 | Boot through `setAngle` / `setSource`; runners that call `selectCamera()` directly still work. `scratchpad/multicam-s51/check.mjs` can start the runner. Cover reload and Start with two cameras, and beat and bar takes through the app: only unit tests hold them today. |
| From S5.1 | S6 validation | `startCamera()` has no caller in the app: delete it with its tests or say why it stays. |
| From S5.2 | S5.3 | `web/src/ui/Angles.tsx` joins the step's files: add the keys U, I, O, J to the title of «В эфир» and K to the title of «Основной». S5.2 left them out because the keys did not work yet. |
| From S5.2 | S5.4 | Controls are found by name, for example `В эфир · ракурс 2`. Two `input[type=file][accept="video/*"]` exist: use the `filechooser` event. The bar fades after 2.5 s: send a `mousemove` every second. `--use-fake-device-for-media-stream=device-count=3` gives several cameras. `scratchpad/multicam-s52/check.mjs` covers reload with two cameras and a bar take. |
| From S5.2 | S6.2 | At 1280 × 720 four rows leave about 150 px in the right column. A waiting view edit on the row on air still reads «В эфире»: give it its own label. |
| From S5.2 | user try | The old picker edits angle 1 only, also while angle 2 is on air. Change it only if the user stumbles on it. After a camera is plugged in again its row must be switched off and on. |
