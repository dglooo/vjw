# Plan — reaction hotkeys, part r2: matrix notes, hardening lines

Part of `plan_reaction_hotkeys_2026-12-16.md`.

## Matrix notes (for the test-architect's coverage pass and the lead)
Each note names a place where the plan differs from `matrix_reaction_hotkeys_2026-12-16.md` §2, and why.

1. **`react-keys`: its control cannot fail its check.** The matrix pairs the control "the editing term removed from the reactions tick" with the check "`Digit1` on the editor changes no state". That check is the key handler's rule (`app.ts:263`); the tick's editing term does not touch it. Plan (S4.2): the check `editorOn` (a muted reaction reads `g` 1 while the editor is open) is the one that the control fails. `editorKey` stays, with no control.
2. **T-RK7, third clause.** "`boundStep` skips the reaction branch at g 1" names a branch that only Variant C has. Variant A leaves `bind.ts` and `gl/` unchanged. Plan (S2.3): `boundStep` on the sources after `apply` at rest is bit-equal to `boundStep` on untouched sources.
3. **T-LG3b and the lead's N3 rule.** The matrix wants alternation with a new array per call; the lead's rule is one module-level array. The plan meets both (part `_r`, choice 2).
4. **M-RG1's fixture.** Mono in the matrix, stereo for its row `analyser-8hz`. The plan uses the stereo file for both (choice 6).
5. **From-texts "set in S0".** The plan sets them in S4.x and freezes two anchors earlier (choice 10). A missing from-text is BLOCKED (exit 2), never PASS.
6. **The HOLD line has no test ID.** If the CP0 record says HOLD, S2.2 adds T-RK4h (the plan's ID).
7. **G-GATE's count.** The matrix names 689 tests. The count at each merge base applies (STATE HEAD: 1340 at tracking S3.2).
8. **T-DOC1** (matrix G8) = the 8 `KEYS` labels, exact, in S3.2. `web/src/ui` holds no hotkey help list.
9. **`overlay-8hz`, "the control must be caught on meter G".** Built in S0.3 as the check `gCaught`, beside the row's own `meterSees8Hz`. The overlay rows also gain the checks `g1` and `g2`. They cannot fail on correct code: `stepSwitch` starts ramps ≥ GAP apart.
10. **T-RK2b's home is S2.2,** not the ramps step: "all 8 keys" needs the pick.
11. **"×3".** The matrix says "3 of 3 runs" for meter L on the R2 and R4 rows. The plan reads it as three runs by the lead (CP4), each exit 0. The N5 reruns of the overlay rows are single runs, as their matrix entries say.
12. **`react-8hz-level`'s control** is judged on meter L (`maxSteps` ≥ 4 in at least 1 of 3 runs), as the matrix says. Every other control is judged on meter G.

## Hardening lines (the lead writes them to `agents/hardening.md`)
From the design (`_response_m`:46-50):
- Fold the three `RAMP` / `GAP` pairs into one place; the runner's controls then move with them.
- The mouse analyser selector does not read the gate.
- F-OFF's twin for a built scene that is cut back in (`gl/live.ts:621`).
- The onset reads of particles and glitch answer no key.

New in this plan:
- The set-list cue's analysis toggle (`app.ts:630`) commits without the gate.
- `editorKey` (the editor screens block the eight keys) has no control.
- Only if M-RG5 finds no level scene: B4 (bounded gains → bounded luma) has no stage proof.
- Only if S2.3 or S2.4 reports a test that could not import and `react-reach` cannot carry it: the missing half of T-RK1e or T-RK12e.

## What the lead tells the user at CP3 (words only, no images)
- The eight keys and their pads; the chip's suffix.
- The limits: L1, L2, the onset reads; a press can wait ≤ 1.0 s behind another feature, and about 2.3 s after a vs2 switch (unless the D13 lever was taken at CP0).
- The three checks M-RK1, M-RK2, M-RK3 (part `_d`).
