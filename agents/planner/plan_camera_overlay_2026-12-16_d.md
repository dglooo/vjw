# Plan: camera overlay · part d: checkpoints CP2, CP3, and after

### CP2: every control and guard (S2.1–S2.5)
**Frozen contract.**
- `still()` (`editor/Shader.tsx`) copies the stage only in a frame where `camOverlayDrawn()` is false. With the flag true for 3 s it answers "no still".
- `midi.ts`: `KEYS.KeyC = 'camera overlay on/off'`. The `KEYS` comment names I-OV1.
- Tool bar: one Camera button beside Text. Camera menu: the names of `LOOKS`.
- Rows added: `overlay-G`, `overlay-ctx`, `overlay-fail`, `overlay-still-ai`, `overlay-rec`.

**Demo (user).**
1. `cd web && npm run dev`. The Camera button beside Text switches the plate. Key C does the same.
2. Camera menu: pick `card`, `window`, `half`, `cutout`. Each change takes about 0.7 s: the plate fades out, the clean scene shows, the new look fades in.
3. MIDI panel: learn a pad for C. Fast hits on the pad never strobe the plate.
4. Start REC, stop it, play the file. The plate is in the recording.
5. Open G and ask the AI for a still. The still shows the scene without the plate.

**The lead runs:** GATES; RUN `pin`; RUN `overlay-G`, `overlay-ctx`, `overlay-fail`, `overlay-still-ai`, `overlay-rec` and `overlay-rec --control`. All exit 0. T-OV-KEYC: `git log -S"KeyC" --oneline -- web/src/midi.ts` lists S2.3's commit only, and that commit is after S1.1's.

### CP3: the look rows by pixel, the numbers reported (S3.1–S3.2)
**Frozen contract.**
- Rows added: `overlay-rows`, `overlay-still`, `overlay-cost`, `overlay-g1`.
- `__cam.plateMs`: the plate pass's GPU ms, under the measurement flag only.
- One downscaled PNG per look row in `scratchpad/overlay-runner/overlay-rows/`.

**Demo (user).** Nothing new on screen. The lead reads the PNGs and the numbers. The user's look by eye is S7.

**The lead runs:** GATES; RUN `overlay-rows`, `overlay-rows --control`; RUN `overlay-still`, `overlay-still --control`; RUN `overlay-cost`; RUN `overlay-g1`. The first four exit 0 (a `--control` exits 0 when it catches its mutant; M6). The last two are reports: no ms value passes or fails; a missing number is UNKNOWN. The lead decides D7 (linger) from `overlay-g1`, and opens the Light lever decision only if late frames rise in `overlay-cost` (§R4).

### After CP3
- **S4 coverage:** `test-architect` checks this plan against the matrix, with the drift table of part `_b`.
- **S6:** the lead runs GATES and every row on one SHA (runner evidence: SHA, command, exit code). The lead puts the response's C12 text into `agents/hardening.md` (T-DOC1: "6 Hz", "one quarter", "look half"). Then `tester` (AV QA).
- **S7:** the user looks in the app on a track from `tracks/` (T-USER1): ok or not ok per row (`corner`, `card`, `window`, `half`, `cutout`) and for the picture on the stage.
- **Later, not a step here:** the user's screenshot tunes the `LOOKS` rows and may add one. That is a Tier 2 data change. `overlay-rows` then re-checks the edges.

## Order and parallel work
The steps run in their number order, one coder at a time. S1.1 changes no existing file, so the lead may dispatch it while RG1 is still open. Every later S1 step waits for CP0: the `overlay-base` tag must sit before the first change to `engine.ts`, `scenes/camera.ts` or `scenes/frame.ts`.
