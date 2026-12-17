# Plan — reaction hotkeys, part n: steps S5.1 (deferred), S5.2 (conditional)

Part of `plan_reaction_hotkeys_2026-12-16.md`.

### S5.1 [x] DEFERRED: row `points-sum`
Dispatch only when tracking CP5 has passed and CP4 of this plan has passed.
Invoke the `ponytail` skill (full) before writing code.
- **Goal:** the overlay, the points and the reactions on one record, measured on a stage (design `_response_f`:28-31, `_response_l`:20). The row gates the close of the lane that ends last.
- **Files:** `web/scripts/overlay-runner.mjs`.
- **Behaviour:**
  - Fixture: the tracking lane's hand clip (the `tracking` fixture of tracking S3.4). `vjw.camPoints = '1'` is set before the page loads. The test toy `web/scripts/points-toy.json` is held (tracking S5.2; the import path of tracking S5.3).
  - Presses: `KeyC` and `Digit1`, as in `react-8hz-sum`.
  - Meter G over three features. The points' starts = the distinct `at` values of the slots of the camera module's `pts` state. Meter L on the stage.
  - Checks: `ruleA`, `g1`, `g2`, `g3`, and `reached`: each of the three features starts ≥ 1 run in the row.
  - `--control`: `P.tick` called without the record in the served `/src/camera/camera.ts` (from `P.tick(pts, now / 1000, gate)` to `P.tick(pts, now / 1000)`). Check: `gCaught`.
- **Tests:** no Vitest test; the row has its control (matrix entry `points-sum`).
- **Done:** GATES. RUN `points-sum` and its control: exit 0. The report gives the starts per feature and one frame-time number.
- **Depends:** CP4; tracking S5.3 merged (the toy, the fixture, the runner file). **LOCK:** tracking S5.4 does not touch the runner; none.
- **npm deps:** none. **Donor:** none.
- **Changed during implementation:** (1) The control's from-text is `P.tick(pts, now / 1e3, gate)` → `P.tick(pts, now / 1e3)`: Vite prints `1000` as `1e3` in the served `camera.ts`. The first control run was BLOCKED by `mutant()` on the `1000` text, which is the rule of part `_m` doing its job. (2) The plan named neither the overlay's look nor the camera picture. The row uses look `window` with `WHITE` and `person: 'off'`, and hides the picture (`setVideo(false)`, as `points-sweep`, L14): the meter then reads the toy's points and the overlay, not the signer, and the overlay needs no picture or mask (as `overlay-8hz-off`). (3) The window is one whole loop of the fixture (`PTS_ARM`, 41.7 s), so every hand and face that comes and goes does so once in it; `reached` counts each feature's starts inside the window. (4) The points' starts are read in `sample()` as `pt` = `__run.camera.pts.{handL,handR,face}.at` (the camera module's state, the path `allOn` already uses); `startsOf()` gives them who `'points'` (distinct `at` = one run; additive, `-Infinity` slots are skipped, so the other rows read as before). Selftest check `pointsStarts`. (5) A `--control` with no points start in the window is BLOCKED: `gCaught` would pass over nothing. The row JSON adds `starts` (the count per feature inside the window) and `load`.

Until this row passes: the points ship OFF, and T-LG1 and T-LG4 cover `points.ts` under the record.

### S5.2 [ ] CONDITIONAL: the reactions' GAP at 0.4 s (C7)
Dispatch only if the user's M-RK1 answer says the one-beat mute at 174 BPM returns late.
Invoke the `ponytail` skill (full) before writing code.
- **Goal:** the lever that the designer kept (design `_response_k`:5-9): a one-beat mute (0.345 s) returns 0.055 s late instead of 0.155 s.
- **Files:** `web/src/reactions.ts`, `web/src/lightGate.test.ts`, `web/scripts/overlay-runner.mjs`.
- **Behaviour:**
  - `reactions.ts`: `GAP = 0.4`. The camera modules keep 0.5 (I-LG1 rule 5).
  - T-LG1: a reaction start may come ≥ 0.39 s after any start; the other two features keep ≥ 0.5 s. The "no 4 starts within 1.16 s" assert stays (matrix G9).
  - Runner: the from-text of the `reactions.ts` mutant becomes `RAMP = .2, GAP = .4`. The `g1` threshold of `react-8hz`, `react-8hz-sum` and `analyser-8hz` becomes 0.399 s.
- **Tests:** T-LG1 edited as above; T-RK2 keeps its 0.39 floor.
- **Done:** GATES. Then the lead reruns CP4's commands 2 and 6.
- **Depends:** CP4 and the user's answer. **LOCK:** tracking S5.3 (the runner file).
- **npm deps:** none. **Donor:** none.

Risk, stated by the designer (`_response_k`:7): four runs then span ≥ 1.2 s against the 1.16 s rule. The margin falls from 0.34 s to 0.04 s, under 3 frames. If a hard row flickers after this step, the lead reverts it.

## Steps that this plan does not hold
- No step for a fifth reaction, hold-to-mute pads, a key remap UI or per-scene presets (spec non-goals; design `_h` roadmap).
- No step folds the three `RAMP` / `GAP` pairs into one module: a hardening line (part `_r`).
- No step makes the mouse analyser selector or the set-list cue read the gate.
