# Design response — reaction hotkeys, part f: §R1 tests and the row `react-8hz-sum`

Part of `design_reaction_hotkeys_2026-12-16_response.md`. The IDs are proposals for the test-architect's matrix. Meters L and G: part `_i`.

## Unit (`web/src/lightGate.test.ts`)
| ID | subject | fails when |
|---|---|---|
| **T-LG1** | the real `stepSwitch`, `points.tick` and `reactions.tick` on ONE record. Seeded random wants on all three, 60 s at 60 fps. The points step first, then `turn()`, as in `app.ts` | two starts < 0.5 s apart; 4 starts within 1.16 s; two features start in one frame; a module's `GAP` < 0.39. Mutants: one module called without the record; `gate.last` not written |
| **T-LG2** | rule 3 on the real `mixStep`: a vs2 switch at t | a start before 0.3 s after the mix rests; `last` ever falls |
| **T-LG3** | `turn()`: two steps that want a start at every opening | they do not alternate; a step that wants once waits > 2 × GAP |
| **T-LG4** | the points yield | the points start < GAP + YIELD after `last`; a waiting key feature loses an opening to them |
| T-OV1, T-OV7, P-N1 | unedited | any of them fails: the default argument is not today's rule |

## Row `react-8hz-sum`: a HARD gate for R2
- **Presses:** a pad on KeyC every 250 ms and a pad on Digit1 every 250 ms, 125 ms apart: 8 presses per 1 s, for 10 s. Through `page.keyboard`, as `press()` does (`overlay-runner.mjs:311-319`).
- **Stage:** the `exposure-8hz` stage with the overlay look `window` and the white backdrop, as `overlay-8hz` has it (`overlay-runner.mjs:372-373, 1526`).
- **PASS**, all of:
  - meter L: `maxSteps` ≤ 3 in 3 of 3 runs;
  - meter G: G1, G2, G3;
  - reached: ≥ 1 run per 1 s, and each of the two features starts ≥ 1 run per 2 s.
- **Expected** (part `_e`): starts at 0, 0.625, 1.25, 1.875 …: 1.6 runs per 1 s, 0.8 per feature.
- **`--control`:** each feature on a private gate (`overlay.ts:89` reads `started` again). The control exits 0 only when meter G catches it. It must: the overlay starts at 0 and the reactions at 0.125 s.
- Meter L under the control is reported, not judged.

## Why meter L alone cannot judge this control
Two features on private gates each turn at most every 0.5 s. With equal rhythms their four ramps per 1 s read (+ + − −) or (+ − − +): 2 turns per 1 s, so ≤ 3 swings. A fourth swing needs an uneven pattern (overlay up at 0, kick down at 0.21, kick up at 0.71, overlay down at 0.92) and opposite luma senses. Meter G depends on neither. So the skeptic's test "`maxSteps` ≥ 4 confirms" (`_b` C1) can miss a real fault; meter G cannot.

## Row `points-sum`: the points under the same record
- Points on (`vjw.camPoints`), the tracking lane's hand clip, a pad on KeyC and a pad on Digit1. Meter G over the three features; meter L on the stage.
- `--control`: `P.tick` called without the record.
- It runs when both lanes are merged (part `_l`). Until then the points ship OFF, and T-LG1 and T-LG4 cover `points.ts`.

## The skeptic's recheck criteria for C1 (`_e`:30)
- "A shared gate in the design response (contract and rule text for I-RK1 and I-OV1)": parts `_c`, `_d`, `_g`.
- "`react-8hz-sum` as an R2 hard gate with its `--control`": this part.
