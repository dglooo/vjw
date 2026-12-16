# Plan — reaction hotkeys, part d: checkpoints CP4, CP5; the user's checks

Part of `plan_reaction_hotkeys_2026-12-16.md`.

## CP4 — the hard rows (S4.1–S4.3)
**Lead's commands** (the dev tree at the S4.3 merge; an idle machine):
1. GATES; RUN `selftest`; RUN `smoke`
2. R2: RUN `react-8hz` ×3; `react-8hz --control`. RUN `react-8hz-sum` ×3; `react-8hz-sum --control`
3. R2, only if the CP0 record names a level scene: RUN `react-8hz-level` ×3; `react-8hz-level --control` (up to 3 runs; one exit 0 is enough: matrix "at least 1 of 3")
4. R2, reported: RUN `react-4pad`
5. R1: RUN `react-reach`; `react-reach --control`
6. R3, R4: RUN `react-keys`; `react-keys --control`. RUN `analyser-8hz` ×3; `analyser-8hz --control`
7. R7: RUN `pin`; `pin --control`

**PASS:**
- 1, 2, 5, 6, 7: every run exits 0 (×3 = three of three). Each control exits 0.
- 3: as 2 when the row exists. With no level scene the Gate record reads: "R2 stands on meters L and G; B4 is an argument" (design `_response_j`:24).
- 4: the row ran (exit 0) and its JSON holds `maxStepsPerS` and `g`. No verdict.
- Exit 2 or 3 is never PASS. A control that exits 2 (its from-text is not served) is BLOCKED: the row's step is reopened.
- The JSON of `react-8hz-sum` holds `overlaySource: 'started'` (N1).

**Evidence for the Gate record:** the commit SHA, each command, each exit code, and the JSON paths under `scratchpad/overlay-runner/<row>/`.

**Frozen contract:** the row names and their checks (part `_m`). The picked scene ids are constants in the runner, copied from the CP0 record: the scratchpad is disposable.

**Demo:** none new. The user-visible state is CP3's.

After CP4: the test-architect's coverage pass on the built tree, then the tester (AV QA, SDLC S6).

## CP5 — the three features on one record (S5.1, deferred)
Runs when tracking CP5 has passed and CP4 has passed. It gates the close of the lane that ends last (design `_response_l`:20).

**Lead's commands:** RUN `points-sum` ×3; RUN `points-sum --control`.
**PASS:** every run exits 0.
**Until then:** the points ship OFF (`vjw.camPoints`), and T-LG1 and T-LG4 cover `points.ts` under the record.
**Frozen contract:** none new.
**Demo:** none (the points switch is off by default; the user's own points check is the tracking plan's S7 row).

## The user's checks (manual; any time after CP3)
This epic is non-visual: no stills, no S7 stills gate. Three checks stay with the user (matrix M-RK1, M-RK2, M-RK3). Each is UNKNOWN until he answers.

| ID | what the user does in the app (`http://localhost:5173/`) | his answer decides |
|---|---|---|
| M-RK1 | He learns a real pad on "kick reaction on/off" and plays it. He mutes the kick for one beat at 174 BPM and listens to the return. | ok → GAP stays 0.5 s. "The return is late" → the lead dispatches S5.2 (GAP 0.4 for the reactions) |
| M-RK2 | He presses each of the eight keys once on his own keyboard in Chrome. | each key acts once and no browser action follows; else a key moves (back to the system-designer: design `_c` C2) |
| M-RK3 | He opens the MIDI panel in learn mode. | all 19 buttons show, each with its label, none cut off; else one layout fix step (`ui/Midi.tsx`) |

The lead asks for these three in one message, in words, with no images.
