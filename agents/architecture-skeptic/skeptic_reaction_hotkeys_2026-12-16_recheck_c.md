# Skeptic recheck — reaction hotkeys rev 2, part c: checked and holding, verdict

Part of `skeptic_reaction_hotkeys_2026-12-16_recheck.md` (TL;DR, Freshness there).

## Checked and holding (the brief's questions)
- **B1 under any press pattern:** holds at the gate. Every light switch starts only at `now − gate.last ≥ GAP` and writes `gate.last` at its start (overlay ≥ 0.5 s, reactions ≥ 0.5 s, points ≥ 0.55 s). A frame can only delay a start, never advance it. The design states its exceptions (the mouse paths, the director's cuts); N2 adds one more.
- **B3 / B4:** 4 starts span ≥ 1.5 s > 1.16 s, and each run moves one g(t). B4 is a memoryless argument: a binding's release (≤ 0.25 s in the built-ins) stretches a run's light past its 0.2 s ramp. With only two level rows (bass, lead) and starts ≥ 0.5 s apart, I found no pattern with 4 swings in a closed 1 s. The rows measure the stage.
- **D13 (the vs2 mix holds the gate):** the logic holds: `max()` means `last` never falls, and the gate stays closed while the mix moves. Its cost is N4 and its hole is N2.
- **D14 (`turn()` and the points' YIELD):** the points run at `app.ts`:648, before `turn()` at :649, and need GAP + 0.05 s. So when a frame lands inside [0.5, 0.55) s the keys get first pick. Below 20 fps the code order decides; B1 does not depend on it. N3 covers the wiring.
- **T-OV1 / T-OV7 / P-N1 stay valid.** The tests call `stepSwitch(s, at(t), t)` (`camera/overlay.test.ts`:27) and `tick(s, k / 60)` (`camera/points.test.ts`:29). The default `{ last: prev.started }` is today's check at `overlay.ts`:89, and `points.tick` without a gate is today's `:124-141`. The runner's `OV_MUTANT` text `RAMP = .2, GAP = .5` stays in place (`overlay-runner.mjs`:378). Production is never weaker than the tests, because `gate.last` ≥ each module's own last start. T-LG1's mutant (a module without the record) covers the shared path. The exceptions are T-FAIL1 and P-SLOT1 (N5).
- **Meter G catches the controls:** yes.
  - `react-8hz` control (RAMP and GAP ≈ 0): a reaction starts every 125 ms, so G1 fails.
  - `react-8hz-sum` control (the overlay reads `started` again but still writes the record): traced with the `_e` presses, the reactions start at 0.625 s and the overlay at 0.75 s, so G1 fails.
  - Both gaps are ≤ 0.125 s, far below 0.5 s minus N1's frame error. N1 is about false FAILs on a correct build, not about missed controls.
- **R7:** unchanged. `frame()` returns `f` itself at rest, and the record is written only at starts.
- **A over B and C:** still holds. Rev 2 grows A to 11 product files in 4 modules (`_l`:38), but no simpler variant carries the shared gate: B and C would need it too.

## §3 Verdict
**PASS with findings.** BLOCKER 0, HIGH 0 open. The original HIGH C1 is closed. Open: N1 MEDIUM; N2, N3, N4, N5 LOW; C7 LOW (rejected by the designer, accepted risk). None of them blocks S2 → S4. Recommended order: N1 and N5 before the rows and merge step 2; N2 and N3 in the reactions `app.ts` step; N4 in S0.
