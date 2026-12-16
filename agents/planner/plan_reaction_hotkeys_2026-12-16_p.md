# Plan — reaction hotkeys, part p: matrix entry → home

Part of `plan_reaction_hotkeys_2026-12-16.md`. Source: `agents/test-architect/matrix_reaction_hotkeys_2026-12-16.md` §2, in its order. Each entry has exactly one home: the step that writes it, the lead, or the user. "Run at" = where the lead (or the user) runs it for the Gate record.

| # | entry | layer | home | run at |
|---|---|---|---|---|
| 1 | T-RK1 | unit | S2.3 | CP2 |
| 2 | T-RK1e | unit | S2.3 | CP2 |
| 3 | T-RK1m | unit | S2.4 | CP2 |
| 4 | T-RK12 | unit | S2.4 | CP2 |
| 5 | T-RK12e | unit | S2.4 | CP2 |
| 6 | `react-reach` | browser | S4.2 | CP4 |
| 7 | T-RK2 | unit | S2.1 | CP2 |
| 8 | T-RK2b | unit | S2.2 | CP2 |
| 9 | T-RK2c | unit | S2.1 | CP2 |
| 10 | T-RK2d | unit | S2.5 | CP2 |
| 11 | T-LG1 | unit | S2.2b | CP2 |
| 12 | T-LG2 | unit | S1.1 | CP1 |
| 13 | T-LG2b | unit | S1.1 | CP1 |
| 14 | T-LG2c | unit | S1.1 | CP1 |
| 15 | T-LG3 | unit | S1.1 | CP1 |
| 16 | T-LG3b | unit | S1.1 | CP1 |
| 17 | T-LG4 | unit | S1.2 | CP1 |
| 18 | T-MG1 | unit (selftest) | S0.3 | CP0 |
| 19 | `react-8hz` | browser | S4.1 | CP4 ×3 |
| 20 | `react-8hz-sum` | browser | S4.1 | CP4 ×3 |
| 21 | `react-8hz-level` | browser | S4.1 (only with a CP0 level scene) | CP4 ×3 |
| 22 | `react-4pad` | browser, report | S4.1 | CP4 |
| 23 | T-OFF1 | unit | S2.5 | CP2 |
| 24 | T-RK3 | unit | S2.1 | CP2 |
| 25 | T-RK4 | unit | S2.2 | CP2 |
| 26 | T-RK4b | unit | S2.2 | CP2 |
| 27 | PA2 | unit, existing | lead | CP2, CP3 (unedited, GATES) |
| 28 | `analyser-8hz` | browser | S4.3 | CP4 ×3 |
| 29 | `react-keys` | browser | S4.2 | CP4 |
| 30 | T-RK10 | unit | S2.2 | CP2 |
| 31 | M-RG1 | browser, report | S0.1 | CP0 |
| 32 | T-RK5 | contract | S3.2 | CP3 |
| 33 | T-RK5b | contract | S3.2 | CP3 |
| 34 | M-RK1 | manual | user | after CP3 |
| 35 | M-RK3 | manual | user | after CP3 |
| 36 | T-RK6 | contract | S2.1 | CP2 |
| 37 | T-RK6b | contract | S2.1 | CP2 |
| 38 | T-RK6c | contract | S2.4 | CP2 |
| 39 | T-RK11 | unit | S2.6 | CP2 |
| 40 | T-RK7 | unit | S2.3 | CP2 |
| 41 | `pin` | browser | lead | CP1, CP3, CP4 |
| 42 | T-RK8 | unit | S2.3 | CP2 |
| 43 | T-RK9 | unit | S2.3 | CP2 |
| 44 | T-TC1 | contract | lead | CP1 (the typecheck of GATES) |
| 45 | T-OV-REG | unit, existing | S1.1 | CP1 |
| 46 | T-MIDI-REG | contract, existing | lead | CP3 |
| 47 | T-PT-REG | unit, existing | lead | CP1 |
| 48 | `overlay-8hz` | browser | lead | CP0, CP1, CP3 |
| 49 | `overlay-8hz-off` | browser | lead | CP1, CP3 |
| 50 | `overlay-survive` | browser | lead | CP1, CP3 |
| 51 | M-RG6 | browser, report | S0.2 | CP0 |
| 52 | M-RG5 | browser, report | S0.2 | CP0 |
| 53 | `points-sum` | browser, deferred | S5.1 | CP5 ×3 |
| 54 | G-GATE | gates | lead | every merge |
| 55 | M-RK2 | manual | user | after CP3 |

The lead-homed regressions (T-TC1, T-MIDI-REG, T-PT-REG) also run inside the GATES of the step that could break them (S1.1, S3.2, S1.2).

## IDs that the plan adds (not in the matrix; for the coverage pass)
| ID | home | why |
|---|---|---|
| T-DOC1 | S3.2 | matrix G8 and the lead's rule: no in-app hotkey list exists, so T-DOC1 = the 8 `KEYS` labels, exact |
| T-RK4h | S2.2, only with HOLD in the CP0 record | design `_response_j`:21 has no test ID for the hold line |
| checks `editorOn`, `editorBack` in `react-keys` | S4.2 | matrix note 1: the stated control cannot fail the stated check |
| checks `g1`, `g2`, `gCaught` in the overlay rows | S0.3 | matrix entry `overlay-8hz`: "the control must be caught on meter G" |

## Counts
- 55 matrix entries: 43 homes are coder steps, 9 are the lead's, 3 are the user's.
- Steps with no matrix entry of their own: S3.1, S3.3, S3.4 (wiring only: the functions they call are pinned in S1.x and S2.x, and the rows of S4.x prove the wiring); S5.2 (conditional).
