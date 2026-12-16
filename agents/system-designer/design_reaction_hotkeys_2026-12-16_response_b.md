# Design response — reaction hotkeys, part b: the table

Part of `design_reaction_hotkeys_2026-12-16_response.md`.

## Skeptic response
| ID | sev | answer | what changed | test ID | part |
|---|---|---|---|---|---|
| C1 | HIGH | accept | D11 comes in. One record `{ last }` in `app.ts`; `stepSwitch`, `points.tick` and `reactions.tick` read and write it (rule I-LG1). The vs2 mix holds it. `react-8hz-sum` is a hard gate for R2 | T-LG1–T-LG4; rows `react-8hz-sum` + `--control`, `points-sum` | `_c`–`_f` |
| C2 | MED | accept | D12 dropped: a kind starts only at an opening, all its waiting ramps in one frame (points' rule) | T-RK2c rev 2 | `_g` |
| C3 | MED | accept | D4 in: `frame()` scales the natives' band levels at the `fs` seam. The onset reads stay out, stated | T-RK12, T-RK12e | `_h` |
| C4 | MED | accept (rename) | `KEYS` label `lead (mids + highs) on/off`; limit L2 states the band overlap; no r measurement | T-RK5, T-RK11 | `_h` |
| C5 | MED | accept | Calibration is out. R2's stage is the `exposure-8hz` stage. A second meter (the run starts) judges every `--control`. S0 picks a level scene for the luma link | rows `react-8hz`, `react-8hz-sum`, `react-8hz-level`; M-RG5 | `_i` |
| C6 | MED | accept | S0 measures RG1 on today's code, before any reactions code. A table maps each result to its change. `_k`:43 corrected: the count lever is a hold, not a crossfade | M-RG1; row `analyser-8hz` | `_j` |
| C7 | LOW | reject for the build | GAP stays 0.5 s: the hard gates keep a 0.34 s margin. Reactions' own GAP makes 0.4 a one-line lever | T-LG1 (floor), M-RK1 | `_k` |
| C8 | LOW | accept | `_c` C1 corrected: milk-sync is in for kick, bass and snare; the lead key reaches no preset | T-RK1m | `_k` |
| C9 | LOW | accept | L1 has 6 names (+ `syn_BassExpoCurve`); the test derives the list from `SYN` | T-RK6c rev 2 | `_k` |
| C10 | LOW | accept | key A toggles against the pending pick | T-RK4b | `_k` |
| C11 | LOW | accept | a merge order by file against the tracking lane | no test: a dispatch rule | `_l` |

Count: 10 accepted, 1 rejected for the build (C7, LOW). No BLOCKER or HIGH is rebutted.

## Against the brief's acceptance criteria
- Every C1–C11 has an answer, a change and a test ID (C11: a dispatch rule, no test).
- The C1 bound is falsifiable (part `_c`, B1–B3). Two run starts < 0.5 s apart in T-LG1 falsify it. `maxSteps` ≥ 4 in `react-8hz-sum` falsifies it on the stage.
- One variant: A rev 2.

## Also taken from the skeptic's §2
- `_f`:40's assumption holds. `apply` must not create a missing key: it guards with `Object.hasOwn`, as `sens` does (`bind.ts:106`). T-RK1 asserts that no key appears.
- `_k`:12: Variant C's SYN clocks are "yes" (`gl/live.ts:735, 853-856`). A still wins on reach, file count and R7 risk.
- RG4 is closed for Chrome. The one build check on the user's own keyboard stays.
- D6 is confirmed safe; its scope is Off only. F-OFF's twin for a built scene that is cut back in (`gl/live.ts:621`) is one hardening line, not this epic.
