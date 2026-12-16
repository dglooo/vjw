# Plan: camera point tracking · part n: acceptance mapping, test ID map

## Acceptance mapping
Criteria: design `_h` "Acceptance", rev 2 C1–C12 + N1, the brief's constraints.

| criterion | steps | proof |
|---|---|---|
| the mask lane's life is unchanged by the move (C2) | S0.1, S1.1, S1.2 | `lane-pin` before and after + `--control`; T-LANE1–6 |
| the models run in a second instance of the worker script | S3.1, S3.3 | P-WK1; `points-rate` |
| frame sharing: one clone of a shown frame only | S3.2, S3.3 | T-LANE7 |
| mask fps and picture fps are kept (S-R1, C1) | S0.0, S3.4, S3.5 | spike `pts-rate`; `points-rate` `sr0`, `sr1` |
| a lost landmark context fails the points lane only (§R1, S-R4) | S3.1, S3.4 | spike `pts-loss`; T-LANE9; `points-rate` `lossAlone` |
| the points lane retires when it is not wanted | S3.2, S3.4 | T-LANE8; `points-rate` `idleAfterStop` |
| smoothing, slots, hold-last-valid (P4) | S2.3 | P-SL1, P-EU1 |
| flash rule I-PT1 rev 2 (C3) + N1 | S2.2, S5.3 | T-PT1, T-PT1c, P-N1, P-GAP; `points-sweep` + `--control`; the selftest series |
| frame clock; `GRACE` counts runs (C5) | S2.2, S3.3 | T-PT5 |
| 15 named sources (P6); pinch / grip from world points (C11) | S2.4, S2.6, S4.4 | T-PT11, P-SRC1, P-GRP1 |
| two float textures (P7 rev 2) | S2.5, S4.3 | T-PT12; the CP4 demo |
| the overlay's anchor (P9) | S2.4 | P-ANC1 |
| trigger hysteresis (C6) | S2.6, S4.4 | T-PT6 + its control |
| the analysis switch (C9) | S2.6 | T-PT9 |
| playlist (C10) | S5.1 | T-PT10 |
| the Light profile's rate table | S2.5 | P-RB1 |
| how a scene draws (P8) | S4.2, S4.3, S5.2 | P-CH1, P-TOY1; the CP4 and CP5 demos |
| opt-in (P1) | S2.1, S4.3, S4.4 | T-PT-SW, P-US1 |
| the points ship OFF: no lane, no worker, no model fetch (§R5) | S2.1, S4.1, S5.3 | T-PT-SW; `points-off` + `--control` |
| no built-in scene claims points | S5.1 | T-PT-LIB |
| no overlay look claims points | none | not built (S4.4): `LOOKS` in `camera/overlay.ts` is not edited by any step |
| the model files and their licence | S3.1 | the `THIRD_PARTY.md` rows; the `models.mjs` output |
| failure modes (design `_g`, rev 2) | S2.2, S2.3, S3.1–S3.4 | T-PT1, P-SL1, P-WK1, T-LANE8, T-LANE9, `points-rate` |
| the runner's overlay rows are not edited | S0.1, S3.4, S5.3 | RUN `selftest` + `smoke` after each merge; `pin` at CP1, CP4, CP5 |
| frame time is reported, never gated | every step with a browser check | the coder's report; the `points-rate` JSON |
| the look of the points (D12) | CP5 demo | `user check` (S7): the switch on + `points-toy.json` |

## Test ID map (each ID has one step)
| ID | step |
|---|---|
| row `lane-pin`, `lane-pin --control`, `nearBase` | S0.1 |
| T-LANE1, T-LANE2, T-LANE3, T-LANE4, T-LANE5, T-LANE6 | S1.1 |
| T-PT-SW, P-US1 | S2.1 |
| T-PT1, T-PT1c, T-PT5, P-N1, P-GAP | S2.2 |
| P-SL1, P-EU1 | S2.3 |
| T-PT11, P-SRC1, P-ANC1 | S2.4 |
| T-PT12, P-RB1 | S2.5 |
| T-PT6 (+ control), T-PT9, P-GRP1 | S2.6 |
| P-WK1 | S3.1 |
| T-LANE7, T-LANE8, T-LANE9 | S3.2 |
| row `points-rate` (`sr0`, `sr1`, `lossAlone`, `idleAfterStop`) | S3.4 |
| P-CH1 | S4.2 |
| T-PT10, T-PT-LIB | S5.1 |
| P-TOY1 | S5.2 |
| rows `points-sweep`, `points-sweep --control`, `points-off`, `points-off --control`, the selftest series | S5.3 |
| P-L1 | S5.4 (optional) |

Steps with no ID of their own: S1.2 (judged by `lane-pin`), S3.3, S4.1, S4.3, S4.4 (wiring; each has one browser check and the rows above).

## Drift from rev 2
- T-PT1 assert 3, "≤ 6 for L × R", is replaced by P-N1 (≤ 3 for L × R, min and max): the lead's N1 pick.
- Design `_d` P10.4 row `points-8hz` does not exist: rev 2 replaced it by `points-sweep`.
- `lane-pin` has a `--control` (the lead's pick) and a `--capture` base (PP5). Rev 2 had neither.
- `points-rate` has the loss arm (PP12). Rev 2 left §R1 without a permanent test.
- Rev 1 named a "restore hook" for the page's lost GL context: rev 2 deleted that row (the page reloads). No step builds it.
- Rev 2's T-PT-SW checks `users.ts` only. The store's default and the key are pinned by `points-off` + `--control`, not by a node test.
