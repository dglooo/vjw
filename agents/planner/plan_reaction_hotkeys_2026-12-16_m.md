# Plan — reaction hotkeys, part m: step S4.1 (the R2 rows)

Part of `plan_reaction_hotkeys_2026-12-16.md`.

Rules for S4.1–S4.3:
- The picked scene ids are runner constants, copied from the CP0 record (part `_f2`). No row reads a scratchpad JSON of an earlier run.
- A control's from-text comes from the merged source as Vite serves it. `mutant()` (:253) returns BLOCKED when the text is not served, so a later refactor cannot pass silently.
- Each row's JSON holds `frameMs`, `maxStepsPerS`, `g` and the keys pressed. Frame time is not a check.

### S4.1 [x] Rows `react-8hz`, `react-8hz-sum`, `react-4pad`, `react-8hz-level`
Invoke the `ponytail` skill (full) before writing code.
- **Goal:** R2 as rows that can fail: the stage's luma steps stay ≤ 3 per 1 s under 8 presses per 1 s, and the starts obey I-LG1 (design `_response_i`:10-40, `_response_f`:14-23).
- **Files:** `web/scripts/overlay-runner.mjs`.
- **Behaviour:** `reactRow` is filled for these four names. They reuse `base8hz` (:379): its stage, its sampler, `presses()` and `gateMeter()` of S0.3.
  - **`react-8hz`** (hard). The `base-8hz` stage (scene `SCENE`, the exposure jumps), overlay off. `Digit1` every 125 ms for 10 s.
    - Checks: `ruleA` (meter L), `g1`, `g2`, `g3`, `reached` (≥ 1 start per 1 s).
    - `--control`: `['/src/reactions.ts', 'RAMP = .2, GAP = .5', 'RAMP = .001, GAP = .001']`. Check: `gCaught` (`g1` false). Meter L is reported, not judged.
  - **`react-8hz-sum`** (hard). The `overlay-8hz` stage (look `window`, `WHITE`). `KeyC` every 250 ms and `Digit1` every 250 ms, 125 ms apart, for 10 s.
    - Checks: `ruleA`, `g1`, `g2`, `g3`, `reached` (each of the two features starts ≥ 1 run per 2 s), `overlaySource === 'started'`.
    - Expected: about 1.6 starts per 1 s, 0.8 per feature (design `_response_f`:21). Reported.
    - `--control`: `['/src/camera/overlay.ts', 't - gate.last >= GAP', 't - started >= GAP']`: the overlay on its private gate. Check: `gCaught`.
  - **`react-4pad`** (reported). The `base-8hz` stage. `Digit1`–`Digit4` in the same slot every 125 ms for 10 s. No check beyond `gpu`; no control.
  - **`react-8hz-level`** (hard, conditional). Only if the CP0 record names a level scene; else the row stays BLOCKED with the reason "M-RG5: no level scene". That scene alone, no exposure jump. `Digit2` every 125 ms for 10 s.
    - Check: `ruleA`.
    - `--control`: the `reactions.ts` mutant of `react-8hz`. Check: `meterSees8Hz` (`maxSteps` ≥ 4). This is the luma control that links the gains to the light (B4).
- **Tests:** no Vitest test; each hard row has its control (matrix entries `react-8hz`, `react-8hz-sum`, `react-8hz-level`, `react-4pad`).
- **Done:** GATES. RUN `selftest`: exit 0. RUN each hard row once and its control once: exit 0. RUN `react-4pad`: exit 0. The report gives, per row, `maxStepsPerS`, `g.minGap`, the starts per 1 s and one frame-time number.
- **Depends:** CP3. **LOCK:** tracking S5.3 (the runner file): merged, or not yet dispatched.
- **npm deps:** none. **Donor:** none.
- **Changed during implementation:** (1) `startsOf(xs, one)` gained an optional flag. The react rows pass `true`: the keys that start in one frame are ONE start, who `'react'` (a run starts all its ramps in one frame, I-LG1 rule 1). Without it `react-4pad`'s `g.minGap` reads 0 by construction (four keys, one run). So the `who` in these rows' JSON is `'react'`, not the key name. Selftest check `runOne`. (2) `g` in the JSON gains `g3` and `perS` (also for the overlay rows, additive); `overlaySource` is computed from the samples (`'started'` when the page gave a finite `started`), no longer a literal; the sum row checks it. (3) `g3` is CHECKED (D13 stays): `react-8hz` and `react-8hz-sum` pass the `__src.donorMix` samples to `gateMeter`. The presses never move the mix, so it holds by construction here; a mix move would show. (4) `react-4pad` keeps `fakeCamera` beside `gpu` in `checks` (the stage's precondition, as every `base8hz` row); no other check. (5) `react-8hz-level` is its own function `reactLevel` (another stage: no exposure jump, no camera; `looping()` + `seek()` as M-RG5 measured it), not a `base8hz` branch. (6) The sum row's `reached` = total ≥ 1 start per 1 s and each of overlay / react ≥ 0.5 per 1 s (design `_response_i`:24). Served from-texts (read from Vite's output, each once): `reactions.ts` `RAMP = .2, GAP = .5`; `overlay.ts` `t - gate.last >= GAP`.

Notes:
- Why `react-8hz` cannot carry a luma control (design `_response_i`:5-8): the kick row holds hits only. A press adds no pulse, so a mutant on `Digit1` moves no reliable luma. Meter G needs no property of the scene, so it judges the control.
- If the lead took the D13 lever at CP0, `g3` is reported, not checked, until the test-architect rewrites it (part `_f2`).
- If S5.2 (GAP 0.4) is ever merged, the from-text of the `reactions.ts` mutant and the `g1` threshold of the reaction rows change in that step.
