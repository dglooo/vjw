# Tests — Camera Mixer release 1, variant A (`tests_multicam`)

## TL;DR
- Variant A is the only variant under test. Every requirement (R1–R8), finding (C1–C3, C6–C12, N1–N8), spike (S1–S3) and project gate has at least one row.
- Layers: pure Vitest for the take logic and the light gate; Vitest with a fake GL, video, track or storage for the camera pipeline; headless Chrome with the fake camera for the end-to-end arms (`web/scripts/multicam-runner.mjs`, new); the user with two real cameras for S3 (§4).
- Five things the planner must know before the plan: (1) N2 holds two flash slots, not the one slot of design rev 2 M2.2; (2) the N3 read order is tested at page times ≥ 600 s; (3) T-LG1 gets one declared assertion change (T12); (4) frame time is reported, not gated, except the late-frame count in T44 (open point O1); (5) S1 and S2 rows are BLOCKED until the spikes report.
- Do not certify. Every row is a plan for a test that does not exist yet; no test has run.

## Freshness
2026-12-24 · test-architect (Haiku 5.5) · HEAD `fcfcb1b0` on master · no product file changed, no camera opened, no test run.
Inputs: `thoughts/spec_multicam.md` §2, §5 · `agents/system-designer/design_multicam_response.md` (whole, overrides D) · `agents/system-designer/design_multicam.md` MC1–MC9 and Variant A · `agents/architecture-skeptic/challenge_multicam.md` `## Recheck` (N1–N8, conditions 1–7) · the lead rulings in the brief.
Existing test anchors were checked by grep and read, not run: `web/src/camera/camera.test.ts` rig :31–105 (its `VideoFrame` stub at :78–83 never throws), `web/src/lightGate.test.ts` T-LG1 :177, `web/src/gl/post.test.ts` `flashGate` :77–137 and T5 :229, `web/src/camera/overlay.test.ts`, `web/scripts/overlay-runner.mjs` (fake device flags :2601, exit codes in the header). Spikes S1 and S2 are still running at this date; rows that need them say BLOCKED.

## §1 Strategy
- **Layers.** `unit` = Vitest, pure logic, injected time, no DOM or GL. `integration` = Vitest with a fake GL context, fake `<video>`, fake `MediaStreamTrack` or fake storage. `browser` = headless Chrome through `cd web && node scripts/multicam-runner.mjs <row> [--control [--mutant <name>]]`, same exit codes as `overlay-runner.mjs` (0 PASS, 1 FAIL, 2 BLOCKED, 3 UNKNOWN). `performance` = numbers reported, threshold `none`. `manual` = the user, or a command the lead runs by hand.
- **Falsification.** Every row names a bad input. A browser row runs its bad implementation as a named mutant (`--control --mutant`) and passes only when the mutant is caught. A Vitest row that can only prove power with a control runs the control as a second arm inside the same test.
- **Fixtures.** Fake camera: `scratchpad/cam/person.mjpeg` through `--use-file-for-fake-video-capture` (as `overlay-runner.mjs:2601`). File source: `scratchpad/cam/person.mp4`. Beat grid: `scratchpad/fx_audio/dnb174-arr.wav` (174 BPM, mono, as all `fx_audio` files). Synthetic onset timelines (kick × 2 + snare × 1 at 174 and 128 BPM) are built inside the test; no audio file covers 128 BPM. 90° and 180° clips do not exist yet: S1 makes them in scratchpad (fake, not tracked). `scratchpad/` is disposable: the runner remakes a missing fixture or exits BLOCKED (2). No real track is used.
- **Clock and seed.** Unit and integration tests inject `t`; no wall clock. Page times 0.5 s, 10 s, 600 s, 1200 s, 7200 s (N3). Seeds 1–10; the N6 stress uses seeds 1–20.
- **No physical camera, ever.** Vitest stubs `getUserMedia` and the device list. The runner needs the fake-device flags and exits BLOCKED (2) when `enumerateDevices()` lists any label that is not the fake one.
- **Not asserted (accepted, lead ruling).** Feedback trails of shaders with persistent buffers after a take (design §3 E). Ring effects restarting on a take. No row may fail on either. T14 and T38 use only ring natives, where a restart is the expected result.
- **Frame time.** Reported, never a pass threshold (spec §5; the no-ms-gates rule). The role brief lists "billed p95 ≤ 5 ms" and "0 late frames at 1.00×" as project gates; the first is reported only (T45), the second is a gate in T44 only, pending lead confirmation (O1).
- **SDLC §3 Stage 2 items that do not apply.** Kick / snare / hat discrimination, binding r ≥ .80 on two fixtures, shader compile and audio detector changes: release 1 changes no detector and adds no shader. Silence (bpm 0), tempo change, double hits and drop transitions are inside the take rows T02, T07, T08 and T10–T11. Audio→visual latency is the switch-to-frame number of T33 and T46.

## §2 Matrix
Command paths run from the repo root unless they start with `cd web`. `owner` = the agent that writes the test; the lead runs it. Mutants and controls are part of each test, not extra work.

### §2a Vitest (unit and integration)
```yaml
- {req: "R1", test: "T01", layer: "unit", owner: "frontend-coder", fixture: "inline JSON strings (new file)",
  bad_input: "a 5-angle list; {\"v\":2}; null; a stored device id absent from the device list; a file angle after reload",
  expected: "at most 4 angles; never throws; absent device and reloaded file angle show state missing, never warm",
  command: "cd web && npx vitest run src/camera/angles.test.ts -t parseAngles", threshold: "0 throws; 0 wrong states in 5 cases"}
- {req: "R2 R4 R7", test: "T02", layer: "unit", owner: "frontend-coder", fixture: "synthetic clock (174 and 128 BPM, bpm 0 case)",
  bad_input: "beat take committed on the press frame; bpm 0 with a take pending; press for the air angle; refused take that clears air; second press that does not replace the first",
  expected: "beat and bar commit on the frame where floor(beat) or floor(bar) changes; bpm 0 commits at once; last press wins; air press is a no-op; not-warm target gives refused true, pending null, air unchanged; K commits main when warm",
  command: "cd web && npx vitest run src/camera/angles.test.ts -t stepTake", threshold: "0 frames of due error; 0 wrong commits in 6 cases"}
- {req: "R4", test: "T03", layer: "unit", owner: "frontend-coder", fixture: "midi byte arrays as in midi.test.ts:560",
  bad_input: "KeyK bound to two actions; a 29th key code; a note-on sent twice [144,36] counted twice",
  expected: "KeyU, KeyI, KeyO, KeyJ = angles 1 to 4 and KeyK = main, one action per press; the 28 pinned codes unchanged",
  command: "cd web && npx vitest run src/midi.test.ts", threshold: "5 of 5 codes; 1 action per press; 0 pin changes (extends existing midi.test.ts ~:212-214)"}
- {req: "R7", test: "T04", layer: "unit", owner: "frontend-coder", fixture: "inline AngleList values",
  bad_input: "air lost, main cold, angle 2 warm; air lost, main warm; air is main and lost; every angle cold",
  expected: "main when warm; off when main is cold (today's no-camera fallback); never another standby index; null when air is healthy",
  command: "cd web && npx vitest run src/camera/angles.test.ts -t fallback", threshold: "0 standby picks in 4 cases"}
- {req: "R7 N8", test: "T05", layer: "unit", owner: "frontend-coder", fixture: "synthetic clock, lost-air input series",
  bad_input: "set-once forced take (design rev 1 reading); a press for angle 3 after the loss; a press for the dead angle after the loss",
  expected: "forced take recomputed every frame until it commits; a press for a warm angle replaces it; a press for the dead angle is refused and the forced take to main continues (O3)",
  command: "cd web && npx vitest run src/camera/angles.test.ts -t forced", threshold: "commit within 1 frame of main warm; 0 frames with main warm, no pending take and the dead angle still on air"}
- {req: "R8", test: "T06", layer: "unit", owner: "frontend-coder", fixture: "input series captured at fcfcb1b0 before the first edit; checksum pinned in the test",
  bad_input: "a motion that treats generation undefined as a change; one that re-keys every frame; the new cut argument read per frame",
  expected: "600 frames, bit-identical output (Object.is per value) with generation omitted and with a constant generation, in echoSkinMotion and faceCutsMotion",
  command: "cd web && npx vitest run src/scenes/echoSkinMotion.test.ts src/scenes/faceCutsMotion.test.ts", threshold: "0 differing values"}
- {req: "C3", test: "T07", layer: "unit", owner: "frontend-coder", fixture: "synthetic kick x2 + snare x1 at 174 and 128 BPM, real admitOnset, flashGate, turn, points tick, overlay step",
  bad_input: "control arm: take without the held slot (rev 1 MC3.4); take that expires after 5 s",
  expected: "arm A: 200 presses at least 1 s before the line per BPM: 0 dropped, 0 late; 200 presses at random phase: none later than the first boundary at least 1 s after the press; at most 3 onsets in any closed 1 s. Control arm: the held slot removed must fail the bound",
  command: "cd web && npx vitest run src/camera/angles.test.ts -t bound", threshold: "arm A 0 late; control 40 % or more late (proposed, O7); at most 3 onsets per closed 1 s; needs T09 in place"}
- {req: "C3 N6", test: "T08", layer: "unit", owner: "frontend-coder", fixture: "synthetic clock with a bpm step 128 to 174",
  bad_input: "prediction latched at the press; a 5 s expiry; a take dropped while the gate stays closed",
  expected: "a bar take waiting across the bpm step lands on the first boundary at least 1 s after the press under the new bpm; a take behind a gate closed 6 s stays pending (shown) and commits when it opens",
  command: "cd web && npx vitest run src/camera/angles.test.ts -t tempo", threshold: "0 late beyond the bound; 0 expiries"}
- {req: "N3", test: "T09", layer: "unit", owner: "frontend-coder", fixture: "synthetic bar takes at page times 0.5, 10, 600, 1200, 7200 s, seeds 1-10",
  bad_input: "control arm: takeStep writes gate.last = t - TAKE_GAP before it tests t - gate.last >= TAKE_GAP in the same frame",
  expected: "correct order (test reads gate.last before the write): 0 late takes at every page time; control arm fails at 600 s",
  command: "cd web && npx vitest run src/camera/angles.test.ts -t 'page time'", threshold: "0 late (correct); control 50 % or more late at 600 s (proposed, O7)"}
- {req: "N2 R8", test: "T10", layer: "unit", owner: "frontend-coder", fixture: "onset patterns rebuilt in the test (two kicks + drop; 1/8 snare roll + drop; drop only) at 174, 140, 128 BPM",
  bad_input: "design rev 2 literal (one held slot; drops also at cap - 1); take spends its slot before the scene flash (app.ts:939 before :1017)",
  expected: "take pending, pressed at least 1 s ahead: drop flashes admitted 100 % in every pattern; control arm refuses at least 1 % of drops",
  command: "cd web && npx vitest run src/gl/post.test.ts -t 'camera take'", threshold: "0 refused drops over 200 or more drops per pattern and BPM; control at least 1 % refused (proposed, O7)"}
- {req: "N2 R8", test: "T11", layer: "unit", owner: "frontend-coder", fixture: "random onsets, seeds 1-10, 60 s: takes, drops, kicks, flash inputs",
  bad_input: "held slots kept after the cut; total budget counted per source; non-drop admissions above 1 per closed 1 s while a take waits",
  expected: "at most 3 onsets in any closed 1 s; while a take waits, non-drop admissions at most 1 per closed 1 s; held slots release at cut + 0.1 s (a non-drop at cut + 0.12 s is admitted when the budget allows)",
  command: "cd web && npx vitest run src/gl/post.test.ts -t 'camera take'", threshold: "at most 3 total; at most 1 non-drop (O2); release error at most 0.02 s"}
- {req: "N6 R8", test: "T12", layer: "unit", owner: "frontend-coder", fixture: "real points.tick, reactions.tick, stepSwitch on one record plus takeStep (T-LG1, lightGate.test.ts:177)",
  bad_input: "takeStep as fourth starter with TAKE_GAP 0.3; four starts in 1.16 s; the unchanged assertion 'at least 0.5 s between any two starts' (the one declared edit)",
  expected: "gaps: take to any starter at least 0.4 s, other starter to starter at least 0.5 s; never 4 starts in 1.16 s; never 2 in one frame; every GAP at least 0.39",
  command: "cd web && npx vitest run src/lightGate.test.ts", threshold: "20 seeds x 60 s x 4 take timings; 0 violations; smallest gap at least 0.40 s"}
- {req: "C1", test: "T13", layer: "unit", owner: "frontend-coder", fixture: "points envelope series (existing faceCutsMotion.test.ts pattern)",
  bad_input: "today's rule: follow 0 after the cut gives light 0.08 at the take",
  expected: "generation change with on 0: light 1.00 for 4 s; a drop at +0.1 s opens the portrait; after a lock and a loss light 0.08; a new instance without a source change keeps 0.08",
  command: "cd web && npx vitest run src/scenes/faceCutsMotion.test.ts", threshold: "min light at least 1.00 in the 4 s window; 0.08 plus or minus 0.001 after the loss"}
- {req: "C2", test: "T14", layer: "unit", owner: "frontend-coder", fixture: "inline ring keys",
  bad_input: "Ring.cut returns true and leaves filled as it was; a ring native reads past filled - 1; a native without the filled || 1 clamp",
  expected: "new key: true and filled 0; same key: false and unchanged; reads clamp to filled - 1 and the natives show the live input",
  command: "cd web && npx vitest run src/scenes/history.test.ts", threshold: "0 stale reads; 0 reads past filled - 1"}
- {req: "C2 N5", test: "T15", layer: "integration", owner: "frontend-coder", fixture: "GL stub that logs draw and clear order",
  bad_input: "today's copies loop (draws stale slots); targets cleared before out is read (echo.ts:357 order, condition 6)",
  expected: "after a generation change: 0 copies drawn in that frame; the four targets cleared; out read before the clear",
  command: "cd web && npx vitest run src/scenes/echo.test.ts", threshold: "0 copies; 0 reads after the clear"}
- {req: "C7", test: "T16", layer: "unit", owner: "frontend-coder", fixture: "box series: angle 1 stats, 3 empty frames, angle 2 with a new generation",
  bad_input: "today's tau 0.5 s ease from the old box; gone not set to Infinity",
  expected: "the box snaps to the new box on the first frame in Infernal Echo (echo.ts) and Cosmic Portal (portal.ts)",
  command: "cd web && npx vitest run src/scenes/echo.test.ts src/scenes/portal.test.ts", threshold: "box error at most 5 % of the frame on frame 1"}
- {req: "C8", test: "T17", layer: "unit", owner: "frontend-coder", fixture: "condition 6 trace: takes at +0.1, +0.3, +0.6, +0.9 s; two crops of one device",
  bad_input: "source keyed on the stream id (two crops of one device do not reset); the age, high, swap reset kept for a crop change",
  expected: "each take gives one exchange; largest one-frame swap step at most 0.1; no pose from before the take returns; a take between two crops of one device resets",
  command: "cd web && npx vitest run src/scenes/echoSkinMotion.test.ts", threshold: "1 exchange per take; step at most 0.1; 0 old poses"}
- {req: "C9", test: "T18", layer: "integration", owner: "frontend-coder", fixture: "camera.test.ts rig with rAF gap control",
  bad_input: "wall-clock STALL_MS 1000 (rev 1); no min(dt, 0.05) clamp on starve",
  expected: "a 1.2 s rAF gap adds 0.05 s to Src.starve; no stall; no refused take; 20 capped rAF frames without rVFC reach starve at least 1 s",
  command: "cd web && npx vitest run src/camera/camera.test.ts", threshold: "starve delta 0.05 plus or minus 0.001 s; 0 refusals"}
- {req: "C10 R8", test: "T19", layer: "integration", owner: "frontend-coder", fixture: "storage stub (new angles.test.ts)",
  bad_input: "storing a file or clip key; writing before the open resolves; a failed pick writing its key",
  expected: "camera X, clip, reload, Start opens X; camera X, failed pick, reload, Start opens X; storage never holds a file source",
  command: "cd web && npx vitest run src/camera/angles.test.ts -t storage", threshold: "2 of 2 reopens; 0 file keys written"}
- {req: "C11", test: "T20", layer: "unit", owner: "frontend-coder", fixture: "VideoFrame stub with visibleRect offset and rotation 0, 90, 180, 270",
  bad_input: "cropRect(c, videoWidth, videoHeight) with an offset visibleRect; size-only rotation detection (180 gives the same display size as 0)",
  expected: "crop rect inside the visible rect with its offset; rotation other than 0 gives an identity crop, rotated true, crop controls off",
  command: "cd web && npx vitest run src/camera/angles.test.ts -t cropRect", threshold: "0 px outside the visible rect; 3 of 3 rotated cases identity"}
- {req: "C12", test: "T21", layer: "integration", owner: "frontend-coder", fixture: "camera.test.ts GL stub",
  bad_input: "air() without uploadPts() and refPass after the cut; cut() that resets but leaves on 1 or dir set",
  expected: "after air(): points textures uploaded, ref pass ran (refAt 0), every slot on 0, dir 0, seen 0",
  command: "cd web && npx vitest run src/camera/camera.test.ts -t cut", threshold: "0 slots with on or dir not 0; uploads at least 1"}
- {req: "C12", test: "T22", layer: "integration", owner: "frontend-coder", fixture: "GL stub: upload error arm and lost-context arm",
  bad_input: "commit before the GL check (upload raises INVALID_OPERATION); take during a lost context that commits anyway",
  expected: "upload error: air() false, generation, picture, mask and points unchanged; lost context: no commit, invalidateUpload path (D7), the first frame after restore re-uploads; no uncaught exception",
  command: "cd web && npx vitest run src/camera/camera.test.ts -t 'GL error'", threshold: "0 changed fields in the snapshot; 0 exceptions"}
- {req: "N4", test: "T23", layer: "integration", owner: "frontend-coder", fixture: "new VideoFrame stub that throws when readyState < 2 (Chrome, video_frame.cc:634)",
  bad_input: "cold air() grabs a frame and throws; reuse of the existing stub at camera.test.ts:83, which never throws",
  expected: "cold air() does not grab; selectCamera keeps today's open path and resolves; the first frame airs",
  command: "cd web && npx vitest run src/camera/camera.test.ts -t cold", threshold: "0 propagated throws; cam.live true after the first frame"}
- {req: "N7", test: "T24", layer: "integration", owner: "frontend-coder", fixture: "GL stub with one error queued before air()",
  bad_input: "today's M4 getError after the upload refuses a good take because of the old error",
  expected: "old errors drained before the upload; the good take is admitted; control: a real upload error in the same call gives false and no picture change",
  command: "cd web && npx vitest run src/camera/camera.test.ts -t 'old error'", threshold: "1 of 1 good take admitted; 1 of 1 real error refused"}
- {req: "N1 R7", test: "T25", layer: "integration", owner: "frontend-coder", fixture: "MediaStreamTrack stub that emits mute, unmute, ended; file element with stall and error",
  bad_input: "mute calls resetStream (design M3 trigger list); file stall of 1 s or more closes; a file error with no listener (the positive control must see the close)",
  expected: "device mute 3 s then unmute, no warm main: tracks not stopped, camera unchanged, videoReady true; file starve 1 s or more, no warm main: open; file error: closed; device ended, no warm main: resetStream and camera null",
  command: "cd web && npx vitest run src/camera/camera.test.ts -t 'mute'", threshold: "0 closes on mute or stall; 1 close on error; 1 close on ended"}
- {req: "R3 C6", test: "T26", layer: "integration", owner: "frontend-coder", fixture: "camera.test.ts rig, two sources, frame ids",
  bad_input: "a take that opens a device or spawns a host; the commit frame uploads one frame late (black); resetMask skipped (old cutout stays)",
  expected: "take to a warm angle: the new frame is uploaded on the commit frame (frame id match); no host spawned, no getUserMedia call; mask zero at the take; cam.stats EMPTY until the first valid mask, then restored",
  command: "cd web && npx vitest run src/camera/camera.test.ts -t take", threshold: "0 black frames; 0 spawns; 1 of 1 stats restore"}
- {req: "R5", test: "T27", layer: "integration", owner: "frontend-coder", fixture: "camera.test.ts rig, two warm sources, 300 frames",
  bad_input: "every warm standby source uploaded and sent to the workers each frame (pipeline per source, variant C)",
  expected: "frames to the mask and points workers and cam.tex uploads only for the source on air; standby sources only stamp",
  command: "cd web && npx vitest run src/camera/camera.test.ts -t standby", threshold: "0 standby uploads or worker messages over 300 frames"}
- {req: "R1 R7", test: "T28", layer: "integration", owner: "frontend-coder", fixture: "camera.test.ts rig with getUserMedia spy",
  bad_input: "take to a disabled angle calls getUserMedia; openSource rejection changes air; air(main) false while main is warm closes the camera; Off leaves a track running",
  expected: "getUserMedia calls equal enabled devices at Start; take to a disabled angle refused with 0 opens; rejection gives null and a fail string, air unchanged; air(main) false while main warm: retry each frame, camera not closed; Off stops every track, sources empty, rVFC cancelled",
  command: "cd web && npx vitest run src/camera/camera.test.ts -t 'open accounting'", threshold: "calls equal enabled count; 0 opens from takes; 0 live tracks after Off"}
- {req: "R5 R8", test: "T29", layer: "unit", owner: "frontend-coder", fixture: "overlay step series (overlay.test.ts pattern)",
  bad_input: "today's overlay: a take charges the gate twice, or a full look falls to 0 at a take",
  expected: "full look holds k at 1 through a take; cut look falls at once and is full again at least 0.7 s after the take; the gate is charged once per take",
  command: "cd web && npx vitest run src/camera/overlay.test.ts -t take", threshold: "k at least 0.999 at the take for full; 1 gate charge"}
- {req: "R8 gates", test: "T30", layer: "unit", owner: "lead", fixture: "the repo",
  bad_input: "an edit to an existing assertion outside the declared T12 change; a removed test",
  expected: "lint, typecheck and the full Vitest run pass; the diff of existing test files shows additions only, plus the T12 line",
  command: "cd web && npm run lint && npm run typecheck && npm test", threshold: "exit 0 for all three; 0 removed assertions except T12"}
- {req: "N5", test: "T31", layer: "manual", owner: "lead", fixture: "the ruling record",
  bad_input: "the ruling record omits native/vs3-limitless from the design section 3 E class",
  expected: "the ruling names native/vs3-limitless as an accepted case of section 3 E",
  command: "grep -n 'vs3-limitless' agents/system-designer/design_multicam_response.md", threshold: "at least 1 match after the lead's update"}
```

### §2b Browser, performance and spikes (`web/scripts/multicam-runner.mjs`, new, in git)
```yaml
- {req: "R6", test: "T32", layer: "browser", owner: "frontend-coder", fixture: "fake camera plus scratchpad/cam/person.mp4",
  bad_input: "mutant stagePreview: preview canvas inside the stage container; mutant drawClosed: draws with the panel closed",
  expected: "one preview per enabled angle; draws only while the panel is open; no preview canvas in the stage or REC container",
  command: "cd web && node scripts/multicam-runner.mjs preview [--control --mutant stagePreview]", threshold: "0 draws after close; at most 11 draws in any 1 s; 0 canvases in stage"}
- {req: "R7 R3 N1", test: "T33", layer: "browser", owner: "frontend-coder", fixture: "fake camera; clip element for the file angle",
  bad_input: "mutant staleMain: failover to a cold main; mutant closeOnStall: a stall closes with main warm; a failed open that clears air",
  expected: "device ended on air with warm main: main on air within 1 render frame of the next take step; file stall 2.5 s with no warm main: camera stays open; unknown id: shot kept; held failover: last frame held, no black during the hold",
  command: "cd web && node scripts/multicam-runner.mjs failover [--control --mutant staleMain]", threshold: "1 frame; 0 closes on stall; 0 black frames; switch-to-frame reported"}
- {req: "R4 R8", test: "T34", layer: "browser", owner: "frontend-coder", fixture: "fake camera; keyboard and note-on input",
  bad_input: "mutant repeatFires: a held key fires per repeat; mutant noGate: take without the flash gate",
  expected: "8 presses per second for 5 s on other angles through keys U I O J K and note-on: one commit per accepted press; at most 3 onsets in any closed 1 s",
  command: "cd web && node scripts/multicam-runner.mjs keys [--control --mutant repeatFires]", threshold: "commits equal accepted presses (0 extra); at most 3 onsets per closed 1 s"}
- {req: "R8", test: "T35", layer: "browser", owner: "frontend-coder", fixture: "fake camera with person.mjpeg",
  bad_input: "mutant cutNoOnset: a cut that changes luma without an admitted onset",
  expected: "10 takes at 8 per second: every stage luma step above the threshold matches an admitted onset; at most 3 onsets per closed 1 s",
  command: "cd web && node scripts/multicam-runner.mjs flashluma [--control --mutant cutNoOnset]", threshold: "0 unmatched steps; step at least 10 % of mean luma (proposed, O7)"}
- {req: "R8", test: "T36", layer: "browser", owner: "frontend-coder", fixture: "fake camera; REC on the stage canvas",
  bad_input: "mutant recRestart: the recorder restarts at a cut",
  expected: "REC runs through 5 takes and 1 failover: state recording throughout; no error event; only the stage canvas is recorded",
  command: "cd web && node scripts/multicam-runner.mjs rec [--control --mutant recRestart]", threshold: "0 errors; 0 restarts"}
- {req: "C1", test: "T37", layer: "browser", owner: "frontend-coder", fixture: "fake camera, constant face frame",
  bad_input: "mutant dimOnCut: Face Cuts dims at the take (today's rule)",
  expected: "Face Cuts on air, one take: mean stage luma at +0.1 to +0.5 s at least half of the pre-take luma",
  command: "cd web && node scripts/multicam-runner.mjs faceCuts [--control --mutant dimOnCut]", threshold: "at least 50 %"}
- {req: "C2", test: "T38", layer: "browser", owner: "frontend-coder", fixture: "clip with a person, then the same clip without one",
  bad_input: "mutant ringNoCut: Infernal Echo and DJ ghost ring natives do not call Ring.cut",
  expected: "take at t0: no old silhouette at +0.5 s in Infernal Echo or DJ ghost; E-class shaders excluded",
  command: "cd web && node scripts/multicam-runner.mjs ghost [--control --mutant ringNoCut]", threshold: "old-silhouette pixels at most 5 % of the pre-take silhouette (proposed, O7)"}
- {req: "C9", test: "T39", layer: "browser", owner: "frontend-coder", fixture: "fake camera; main and angle 2 warm",
  bad_input: "mutant wallClockStall: STALL_MS 1000 on wall-clock time",
  expected: "angle 2 on air, main warm, 20 busy loops of 1.2 s: the on-air angle never changes",
  command: "cd web && node scripts/multicam-runner.mjs busy [--control --mutant wallClockStall]", threshold: "0 unexpected switches in 20 blocks"}
- {req: "C6", test: "T40", layer: "performance", owner: "frontend-coder", fixture: "fake camera with person.mjpeg",
  bad_input: "a missing number (UNKNOWN, exit 3)",
  expected: "take to person visible and to full mask, p50 and p95, reported",
  command: "cd web && node scripts/multicam-runner.mjs maskfill", threshold: "none (reported)"}
- {req: "G1 C11 (S1 arms 1-4)", test: "T41", layer: "browser", owner: "frontend-coder", fixture: "pattern clip from S1 (scratchpad, not tracked). BLOCKED until S1 reports",
  bad_input: "mutant offsetSwap: crop origin swapped; mutant noVisibleRect: worker bitmap ignores visibleRect",
  expected: "zoom 2 at even offsets: page upload and worker bitmap match a 2D canvas crop; edges within 1 px; first upload against later ones; landmarks map back; no green bottom row on a software clip",
  command: "cd web && node scripts/multicam-runner.mjs cropcolor", threshold: "mean error at most 3/255; edges at most 1 px; first vs later at most 2/255; landmarks within 2 % of frame width"}
- {req: "C11 (S1 arm 5)", test: "T42", layer: "browser", owner: "frontend-coder", fixture: "90 and 180 degree pattern clips from S1. BLOCKED until S1 arm 5",
  bad_input: "mutant sizeOnly: rotation from the display size only (180 looks unrotated)",
  expected: "90: zoom-2 crop shows the upright region; 180: detected via VideoFrame.rotation, identity crop, controls off; never the opposite corner",
  command: "cd web && node scripts/multicam-runner.mjs rotate [--control --mutant sizeOnly]", threshold: "1 of 1 per angle; 0 opposite-corner crops"}
- {req: "S2 (spike)", test: "T43", layer: "browser", owner: "frontend-coder", fixture: "two software sources at 30 fps, heavy scene, 120 s. BLOCKED until S2 reports",
  bad_input: "mutant noKeepAlive: standby sources not kept alive",
  expected: "standby at least 28 fps from a 30 fps source; no gap of 250 ms or more; on-air mask rate falls at most 10 % against one source; frame time reported",
  command: "cd web && node scripts/multicam-runner.mjs standby2 [--control --mutant noKeepAlive]", threshold: "28 fps; 250 ms; 10 % (spec as written in design section 8)"}
- {req: "gate (O1)", test: "T44", layer: "browser", owner: "lead", fixture: "fake camera; autopilot 60 s at 1.00x",
  bad_input: "a take every 8 s added to the baseline autopilot run",
  expected: "60 s autopilot at 1.00x, takes included: late frames counted by the runner",
  command: "cd web && node scripts/multicam-runner.mjs autopilot60", threshold: "0 late frames (role-brief gate; lead confirms, O1)"}
- {req: "gate (O1)", test: "T45", layer: "performance", owner: "lead", fixture: "fake camera; A/B with own/flash tail",
  bad_input: "none: a report cannot fail; a missing number gives UNKNOWN (exit 3)",
  expected: "billed p95 A/B with the own/flash tail, reported",
  command: "cd web && node scripts/multicam-runner.mjs frametime", threshold: "none (reported; the role brief's 5 ms gate is open, O1)"}
- {req: "S3", test: "T46", layer: "manual", owner: "user", fixture: "two real cameras (§4)",
  bad_input: "a stall or unplug the rows above cannot see (real device, real mute events)",
  expected: "the §4 script answers, read by the lead",
  command: "none (user, §4)", threshold: "per §4 answer"}
```

## §2c Requirement index
R1 T01 T28 · R2 T02 · R3 T26 T33 · R4 T02 T03 T34 · R5 T27 T29 · R6 T32 · R7 T04 T05 T25 T28 T33 · R8 T06 T10 T11 T12 T29 T30 T34 T35 T36 · C1 T13 T37 · C2 T14 T15 T38 · C3 T07 T08 T10 T11 · C6 T26 T40 · C7 T16 · C8 T17 · C9 T18 T39 · C10 T19 · C11 T20 T42 · C12 T21 T22 · N1 T25 T33 · N2 T10 T11 · N3 T09 · N4 T23 · N5 T31 · N6 T12 · N7 T24 · N8 T05 T28 · S1 T41 T42 · S2 T43 · S3 T46 · gates T30 T44 T45. Not covered: C4 and C5 (B only, dropped); spec §3 releases 2 and 3 (no rows).

## §4 User check S3 (two real cameras, performer script)
Automated runs never open a camera. Setup (before the track): two USB cameras on the laptop, Chrome on localhost, your track. In the camera panel enable camera A, named "Face", and camera B, named "Hands". Main = A. Timing = bar. Both previews show a picture.
Run (track starts at 0:00; the lead calls each step time):
1. 0:00–0:20. On the next bar press I (Hands). On the bar after, press K (main, Face).
2. 0:20. Press REC.
3. 0:20–1:00. On a bar every 8 s, alternate U (Face) and I (Hands). Four cuts.
4. 1:00. On the bar press I. Unplug camera B's cable. Wait 5 s. Plug it back. Wait 5 s.
5. 1:15. On the next bar press I again.
6. 1:25. On the bar press I. Cover camera B's lens with your hand for 3 s, then uncover. On the next bar press K.
7. 1:30–2:00. On a bar every 8 s, any angle. At one drop press K. At 2:00 stop REC and the track.
Report, one line each, with the time in seconds:
a. Cuts: how many landed on the bar, how many were late?
b. Step 4 unplug: black, frozen, or switched to Face? When?
c. Step 4 re-plug: did Hands come back when you pressed I?
d. Step 6 lens cover: Hands frozen, switched to Face, or black?
e. Any face or person cutout that showed the other camera for more than 0.5 s?
f. Any moment that looked like more than 3 flashes in one second?
g. Did the recording stop, freeze or skip at a cut?
h. Did a camera turn on by itself?
Send the answers only, no video. Timing numbers (switch-to-frame, switch-to-valid-mask, late frames) come from the runner, not from you.

## §5 Open points for the lead
- **O1 Frame-time gates.** The role brief lists "billed p95 ≤ 5 ms" and "0 late frames at 1.00×" as gates. Spec §5 and the no-ms-gates rule say reported only. T45 follows spec §5; T44 counts late frames as a gate because the brief says so. Decide.
- **O2 Flash cap while a take waits.** N2 holds two of three slots, so non-drop flashes get 1 per closed 1 s (T11). Design response ruling 4 said 2 per s. Design rev 2 M2.2 holds one slot; N2 supersedes it. Confirm 1.
- **O3 Press for the dead angle during a forced take (N8).** T05 expects the forced take to main to continue. The skeptic's text does not say.
- **O4 Joint case.** A drop and a waiting take on one boundary: N2 keeps the drop, so the take may wait one more boundary. The planner states which yields. T10 measures drops; T07 keeps the take bound.
- **O5 Declared test edit.** The assertion at `lightGate.test.ts:177` changes for take starts only (T12). T30 allows nothing else.
- **O6 Proposed thresholds.** T07 (40 %), T09 (50 %), T10 (1 %), T35 (10 % luma step), T38 (5 %) are my numbers or derived from the skeptic's runs. Confirm.
- **O7 Blocked.** T41–T43 wait for S1 and S2; T42 also needs S1 arm 5 for the 180° case. S3 (T46) is the user's. Fixtures in `scratchpad/` may be wiped; the runner remakes or exits BLOCKED.
