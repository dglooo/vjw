# Plan: camera overlay · part j: acceptance mapping, matrix IDs, gate record

## Acceptance mapping
The brief names no spec section. The acceptance list is the design's Constraint 2 (from the lead's brief) and the decisions in STATE HEAD :12.

| criterion | step | proof |
|---|---|---|
| on over any scene; survives cuts, fades, `prepare()` | S1.1, S1.2, S1.6 | T-OV4b, T-SURV1 |
| flash: I-OV1, ≤ 3 per second | S1.1, S1.6, S2.3 | T-OV1, T-OV2, T-OV8, T-OV7b, T-OV-8HZ |
| REC records the overlay | S2.5 | T-REC1 |
| Light stays usable | S3.2 | T-COST1 (reported) |
| harnesses use the fake camera only | S0.1 | the runner's flags; `smoke` |
| the look is data | S1.1, S1.4, S3.1 | T-OV6, T-VIS2 |
| overlay off = today's frame | S0.3, S1.2 | T-PIN1, T-OFF1 |
| D2 under the heat post | S1.2 | P-ON1 |
| D3 key C (G9) | S1.5 | the step's browser check |
| D4 the five rows | S1.1 | T-VIS2; the values: user stills review |
| D5 the person twice | CP1 | the lead's note to the user |
| D6 not on E/G; the AI still | S1.1, S2.1, S2.4, S2.5 | T-OV5a, T-OV5c, T-OV5d, T-OV5b |
| D7 no linger | S1.1, S3.2 | T-G1 (reported) |
| D8 RAMP .2 s, GAP .5 s | S1.1 | T-OV1 |
| D9 the pad after I-OV1 | S2.3 | T-OV7, T-OV-KEYC |
| N1 hiding through `k` only | S1.4 | T-OV3b |
| N2 the stage sum | S1.6 | T-OV-8HZ |
| C3 no picture | S1.1 | T-OV3 |
| C4 one handle | S1.1 | T-OV4 |
| C7 failed link | S1.5, S2.4 | T-FAIL1, T-FAIL1b |
| C8, C9 | S1.4, S3.1 | T-OV6, T-VIS1 |
| persistence | S1.5 | T-PER1 |
| context loss | S2.4 | T-CTX1 |
| C12 debt line | lead | T-DOC1 |
| the look by eye | S7 | T-USER1: user stills review |

## Matrix IDs: 31, each mapped once
| layer | test → written in | run by |
|---|---|---|
| unit (16) | T-OV1, T-OV2, T-OV3, T-OV5a, T-OV8, T-OV4, T-OV4b → S1.1 · T-OFF1 → S1.2 · T-OV6, T-OV3b → S1.4 · T-PER1, T-FAIL1 → S1.5 · T-OV5c → S2.1 · T-OV7, T-OV7b → S2.3 · T-GATE1 → the lead | GATES, every step and CP |
| browser (8) | T-PIN1 → S0.3 (`pin`, with `base-8hz`) · T-OV-8HZ → S1.6 (`overlay-8hz`) · T-SURV1 → S1.6 (`overlay-survive`) · T-OV5d → S2.4 (`overlay-G`) · T-CTX1 → S2.4 (`overlay-ctx`) · T-FAIL1b → S2.4 (`overlay-fail`) · T-OV5b → S2.5 (`overlay-still-ai`) · T-REC1 → S2.5 (`overlay-rec`) | the lead, at the CP and at S6 |
| visual (2) | T-VIS1 → S3.1 (`overlay-still`) · T-VIS2 → S3.1 (`overlay-rows`) | the lead, CP3 and S6 |
| performance (2) | T-COST1 → S3.2 (`overlay-cost`) · T-G1 → S3.2 (`overlay-g1`) | the coder's report; the lead reads it |
| manual (3) | T-OV-KEYC → the lead at CP2 · T-DOC1 → the lead before S6 · T-USER1 → the user at S7 | lead, lead, user |

Plan-local checks, not in the matrix: P-ON1 (S1.2), P-FS1 (S1.3), `selftest` (S0.1), the row controls.

## Gate record
The lead fills this table. UNKNOWN is never PASS. The two S2 rows carry the lead's record from STATE HEAD :12.

| stage | status | reviewer | evidence | waiver |
|---|---|---|---|---|
| S2 skeptic | PASS | `architecture-skeptic` | `agents/architecture-skeptic/skeptic_camera_overlay_2026-12-16_recheck.md` + `_b` (0 BLOCKER/HIGH; open LOW: C12, N1, N2) | |
| S2 matrix | PASS (delivered) | `test-architect` | `agents/test-architect/matrix_camera_overlay_2026-12-16.md` (31 tests) | |
| S3 spike + user | UNKNOWN | lead · user | no spike was run: "planned directly" (STATE HEAD :12) | |
| S4 coverage | UNKNOWN | `test-architect` | | |
| S6 gates + AV QA | UNKNOWN | lead (runner) · `tester` | | |
| S7 user | UNKNOWN | user | T-USER1: the look by eye in the app | |

Per-CP runner evidence (the lead adds SHA, command, exit code):

| CP | status | evidence |
|---|---|---|
| CP0 | UNKNOWN | |
| CP1 | UNKNOWN | |
| CP2 | UNKNOWN | |
| CP3 | UNKNOWN | |
