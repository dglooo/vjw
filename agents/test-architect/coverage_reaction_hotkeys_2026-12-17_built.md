# Coverage — reaction hotkeys, built tree (2026-12-17)

## TL;DR
- Verdict: **GAPS (3 MEDIUM, 4 LOW)**. Matrix 55 entries: 50 mapped (47 clean, 3 drifted), 1 missing (`react-keys`, 2 sub-gaps), 4 expected open. Two built tests sit outside the matrix: T-RK4h, T-DOC1.
- Run at 0f80e7d: 8 hotkey Vitest files = 237/237 pass.
- Runner evidence in `scratchpad/overlay-runner/hotkeys-cp0|cp1|cp3|cp4/`: every verdict line PASS; each hard control shows its caught flag. Exit codes come from the CP records. Runner rows were not re-run.
- Lead edits K1 and K2 (plan `_s`) are NOT in the built runner, so CP4 PASS does not cover them.

## Freshness
- Produced 2026-12-17 by test-architect (Haiku 5.5, coverage mode) at 0f80e7d. Saved by the lead from the agent's final report.
- Inputs: `matrix_reaction_hotkeys_2026-12-16.md`, plan `plan_reaction_hotkeys_2026-12-16*.md` (`_q` gate record, `_s` lead edits), CP0–CP4 logs.

## Mapped (evidence)
- Unit, passing: reactions.test.ts (T-RK1, T-RK1e, T-RK1m, T-RK12, T-RK12e, T-RK2, T-RK2b, T-RK2c, T-RK3, T-RK4, T-RK4b, T-RK6, T-RK6b, T-RK6c, T-RK7, T-RK8, T-RK9, T-RK10); lightGate.test.ts (T-LG1, T-LG2, T-LG2b, T-LG2c, T-LG3, T-LG3b, T-LG4); post.test.ts (T-OFF1); bar.test.ts (T-RK11); midi.test.ts (T-RK5, T-RK5b, T-MIDI-REG = T-OV7 body unchanged, one `-` line vs hotkeys-cp1); audio/donor.test.ts (PA2, 0 lines vs c93dad3); camera/overlay.test.ts (T-OV-REG, 0 lines vs c93dad3).
- Runner, CP4 logs: selftest (T-MG1, 01); smoke (02); react-8hz ×3 + control (03–06, gCaught); react-8hz-sum ×3 + control (07–10, gCaught); react-8hz-level ×3 + control (11–14, meterSees8Hz); react-4pad (15); react-reach + control (16–17, vs3Caught); react-keys (18: editorOn, editorKey, editorBack true) + control (19, editorCaught); analyser-8hz ×3 + control (20–23, gCaught); pin + control (24–25, caught).
- CP1: overlay-8hz, overlay-8hz-off, overlay-survive ± control. CP0: m-rg1, m-rg5, m-rg6.
- TC1 and G-GATE: CP2–CP4 gate-record rows.

## Drifted or missing
| ID | What | Evidence or gap | Sev |
|---|---|---|---|
| react-keys (R4) | K1 missing: no `--control` for editorKey or editorBack (`overlay-runner.mjs:2289` "no control sees it"); the only control is editorCaught | 19-react-keys--control.log | MEDIUM |
| react-keys (R4) | K2 missing: chip check (after Digit1 the chip has `−kick`; after Backquote it does not) + control. `grep -i chip` in the runner: 0 hits | T-RK11 covers the text in bar.test.ts only | MEDIUM |
| T-RK2d (R2) | Matrix bad input `cap = Infinity` does not fail T-RK2d: the real tick gives max 2 rises per closed 1 s, so the cap never acts (drift note j, plan `_j`) | The four flashGate unit tests catch the cap. Amend bad_input to the `prev`-forget mutant | MEDIUM |
| analyser-8hz (R4) | K10: ruleA = maxSteps ≤ max(3, own), not ≤ 3 (own = 4 on mandala). Matrix threshold stale | 20–22 PASS, 23 gCaught | LOW |
| T-PT-REG (N5) | Matrix says points.test.ts "unedited". Since 04883db (tracking S4.4): import widened, T-PT9 appended; old bodies unchanged | Rescope to additive-only | LOW |
| T-RK4h, T-DOC1 | Built (reactions.test.ts:228, midi.test.ts:193), not in matrix YAML | Passing | LOW |
| matrix §1, §5 | Stereo fixture marked MISSING; `scratchpad/ed/dnb174-arr-stereo.wav` exists. Amendments A–H not folded into the YAML (§5 wins) | `ls` | LOW |

## Expected open
- `points-sum` (matrix row 53): S5.1 in build; CP5 ×3 pending.
- M-RK1, M-RK2, M-RK3: the user's manual checks.
- T-LG1b (plan K3): S5.2, only on the user's M-RK1 answer.
- S6 AV QA (tester).
