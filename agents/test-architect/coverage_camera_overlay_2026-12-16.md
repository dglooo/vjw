# Coverage: camera overlay, Variant B (S4 check of the plan)

## TL;DR
- Verdict: **GAPS (6 blocking, 13 minor)**. 31/31 matrix IDs map to a plan step or to the lead / user (part `_j`). No ID is unmapped.
- Blocking: 3 browser rows have no control that tests their bad input (T-OV5b, T-PIN1, T-OV5d); T-OV1 cannot catch its own GAP .3 mutant by the window count; T-OV4b and T-OV3b contradict the plan (count rule, function).
- Risk R1 (not a gap): T-OV-8HZ may read 4 steps in one closed second on a correct build. Route per plan; do not move the threshold.
- Grep-checked: no `KeyC` in `web/src` (no key conflict); `__cam.readMask`, `__cam.gpuMs`, `__flash` exist; `agents/hardening.md:119` is the old C12 line (T-DOC1 fails today, as the matrix says).

## Freshness
2026-12-16 · HEAD 9b3b89f (dev). Read: `matrix_camera_overlay_2026-12-16.md` (§1–§3); plan `_` main, `_b` (drift table), `_c`–`_i` (steps and run lists), `_j` (ID map, gate record). STATE HEAD line 12 (S4 plan ✅, RG1 closed, `_b` assumptions accepted). Commit `4101c47` exists (`git cat-file`); the plan cites `bc45de6`. Fixtures: `scratchpad/fx_audio/dnb174-arr.wav` present (mono); `scratchpad/ed/` and `scratchpad/cam/` absent. Overlay code absent (design + plan only).

## §3 Coverage

### Test ID → step → status (31 IDs)
| ID | layer | step | command (short) | status |
|---|---|---|---|---|
| T-OV1 | unit | S1.1 | overlay.test.ts | EDIT G4 |
| T-OV2 | unit | S1.1 | overlay.test.ts | ok |
| T-OV3 | unit | S1.1 | overlay.test.ts | EDIT M1 |
| T-OV3b | unit | S1.4 | overlay.test.ts | EDIT G6 |
| T-OV4 | unit | S1.1 | overlay.test.ts | ok |
| T-OV4b | unit | S1.1 | overlay.test.ts | EDIT G5 |
| T-OV5a | unit | S1.1 | overlay.test.ts | EDIT M2 |
| T-OV5c | unit | S2.1 | Shader.test.ts | ok |
| T-OV6 | unit | S1.4 | overlay.test.ts | ok |
| T-OV7 | unit | S2.3 | midi.test.ts | ok |
| T-OV7b | unit | S2.3 | overlay.test.ts | ok (checked: 8 pad hits/s gives ≤ 2 starts per closed 1 s) |
| T-OV8 | unit | S1.1 | overlay.test.ts | ok |
| T-OFF1 | unit | S1.2 | engine.test.ts | EDIT M13 |
| T-PER1 | unit | S1.5 | overlay.test.ts | ok |
| T-FAIL1 | unit | S1.5 | overlay.test.ts | ok (drift accepted) |
| T-GATE1 | unit | lead | lint, typecheck, test | ok |
| T-OV-8HZ | browser | S1.6 | runner overlay-8hz | ok; see R1 |
| T-OV-KEYC | manual | lead, CP2 | git log -S | EDIT M9 |
| T-OV5d | browser | S2.4 | runner overlay-G | EDIT G3 |
| T-OV5b | browser | S2.5 | runner overlay-still-ai | EDIT G1 |
| T-PIN1 | browser | S0.3 | runner pin | EDIT G2 |
| T-FAIL1b | browser | S2.4 | runner overlay-fail | EDIT M4 |
| T-REC1 | browser | S2.5 | runner overlay-rec | EDIT M12 |
| T-SURV1 | browser | S1.6 | runner overlay-survive | ok (drift accepted) |
| T-CTX1 | browser | S2.4 | runner overlay-ctx | ok |
| T-VIS1 | visual | S3.1 | runner overlay-still | EDIT M3 |
| T-VIS2 | visual | S3.1 | runner overlay-rows | EDIT M3, M6 |
| T-COST1 | perf | S3.2 | runner overlay-cost | EDIT M7 |
| T-G1 | perf | S3.2 | runner overlay-g1 | EDIT M7 |
| T-DOC1 | manual | lead | grep hardening.md | EDIT M8 |
| T-USER1 | manual | S7, user | user in app | ok |

Mapped 31/31. Missing: 0. Changed: 0 (every ID's step matches `_j` and the step's Tests field).

### Blocking gaps (fix the plan before S0.1 / S2.x dispatch)
- **G1** T-OV5b has no control. Add S2.5 `overlay-still-ai --control`: mutant removes the `drawn()` wait in `still()`. Must exit 1 (probe px > 0). Add to CP2 run list.
- **G2** T-PIN1 has no control. Add S0.3 `pin --control`: route mutant changes one constant in one STABLE scene's FS. Must exit 1. Add to CP0 list. Matrix threshold "33/33" is dead: restate as "every STABLE hash = base; PIN list ≥ 8 ids".
- **G3** T-OV5d control tests the meter (no press), not the bad input (overlay drawn on G). Add S2.4 `overlay-G --control`: mutant forces `editing` false in `overlay.ts`. Must exit 1. Keep the no-press run as a second meter check. Add to CP2 list (S2.4 names it; CP2 omits it).
- **G4** T-OV1: the window count (≤ 3 per closed 1 s) alone passes GAP .3 on the 16-press input (starts at 0, .375, .75 = 3 in [0, 1]). S1.1 must assert spacing ≥ 0.5 s explicitly; the plan's "(also fails with GAP .3)" must name that assertion.
- **G5** T-OV4b: plan says a second user is taken (count ≥ 1 while held); matrix says count = 1. Pick one. Recommended: overlay's own handles = 1 at every sample; `users.count()` ≥ 1 at every sample while held. Edit S1.1 and the matrix row.
- **G6** T-OV3b sits in S1.4 but `plateUniforms` has no picture input (N1). Move to S1.1 on `stepSwitch`: picture false at k = 1 → per 1/60 s step |Δk| ≤ 0.084 (= 1/(RAMP·60)); k never jumps to 0 in one step.

### Minor (edit wording before S6)
- **M1** T-OV3 "0 draws without picture": no draw call exists in S1.1. Restate as k = 0 after ramp-out; move the draw count to S1.5.
- **M2** T-OV5a "k back to 1": no time bound. Add ≤ 1.2 s (GAP + RAMP).
- **M3** T-VIS1 / T-VIS2: "glow reach" is not a number (give px). Static-scene precondition (two stills 1 s apart equal, overlay off) needs an exit rule: fail → exit 2. T-VIS1 has no control: add a mutant (one streak column outside the plate) that must exit 1.
- **M4** T-FAIL1b: scene not named. Name an animated scene (e.g., `builtin:cosmic-portal-hdr`) and require its luma to move with overlay off, else exit 2.
- **M5** `smoke` checks the fake camera by flags only (acceptance "fake camera only"). Add to PASS: camera label contains "fake". Confirm Chrome's label at S0.1.
- **M6** CP3 run list omits `overlay-rows --control` (S3.1 names it).
- **M7** Reports `overlay-cost`, `overlay-g1`: exit codes undefined. Define: 0 = all numbers present; 2 = any missing (UNKNOWN).
- **M8** T-DOC1 pass rule: `grep -n "camera overlay C12" agents/hardening.md | grep "6 Hz" | grep "one quarter" | grep "look half"` non-empty. Write "look half" without backticks (the design text has `half`).
- **M9** T-OV-KEYC pass rule: one SHA from `git log -S"KeyC" --format=%h -- web/src/midi.ts`, and `git merge-base --is-ancestor <S1.1 merge> <that SHA>` exits 0.
- **M10** Matrix §1 "no audio fixture" contradicts `overlay-8hz` / `base-8hz` (plan `_b`: `dnb174-arr.wav`, mono). Fix §1 and the T-OV-8HZ fixture column (scene = `cosmic-portal-hdr`, `post.exposure` jump). If the ⚡ path reads both channels, the stereo file is needed; `scratchpad/ed/` is absent now.
- **M11** `_j` maps D4 to S1.1 only; T-VIS2 is written in S3.1. Map D4 to S1.1 (rows) and S3.1 (T-VIS2).
- **M12** T-REC1 ±8 probe tolerance is not calibrated against MediaRecorder's lossy encode. S2.5 pre-check: encode one flat probe frame through the REC path; error > 8 per channel → exit 2 and report the number. Do not widen silently.
- **M13** T-OFF1 snapshot "at 4101c47" (matrix) vs `bc45de6` (plan) vs HEAD 9b3b89f. Take the snapshot at the start of S1.2, before the edit; no pinned SHA.

### Risks (not gaps)
- **R1** T-OV-8HZ threshold ≤ 3 on the stage sum. Base: exposure alone reads max 2 steps/s (plan `_b`). Plate at 8 Hz presses: starts 0.625 s apart, ≤ 2 per closed 1 s. Sum can reach 4, so a correct build can FAIL. The plan's route (design finding, S2.3 waits) is right. The lead decides before CP1 whether this row is a hard gate; the threshold stays.
- **R2** C12 (crop dim / camera-feed flash under the limiter): no test in this epic, by design; debt line only (skeptic LOW).
- **R3** "billed p95 ≤ 5 ms" project gate: not applied (user rule: no ms gates). Not a gap.

### Plan drift rows (`_b`), judged
T-PIN1 → edit (G2). T-SURV1 → acceptable (its ⚠️ stays). T-VIS1/2 → edit (M3). T-FAIL1 → acceptable (T-OFF1 carries the log). §1 no audio → edit (M10). T-OV-8HZ look window → acceptable (white backdrop), name fix in M10.

### Runner rows and pass rules
selftest, smoke, base-8hz (+ control), pin: command and pass rule present (pin control missing, G2). CP1 overlay-8hz / -survive (+ controls): present. CP2: rows present; G-control (G3), still-ai control (G1). CP3: rows present; reports with M7.

**Verdict: GAPS (6 blocking, 13 minor).** Coverage 31/31 mapped. Count by layer: unit 16, browser 8, visual 2, performance 2, manual 3.
