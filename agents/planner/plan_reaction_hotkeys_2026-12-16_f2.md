# Plan — reaction hotkeys, part f2: the CP0 record and its decision table

Part of `plan_reaction_hotkeys_2026-12-16.md`. The lead fills the record at CP0. Later steps read it from here: the scratchpad is disposable.

## CP0 record (the lead fills it)
| item | source | value |
|---|---|---|
| commit of the measured tree | `git rev-parse HEAD` | |
| M-RG1 verdict | `m-rg1.json` `verdict`; the table below | none / HOLD / designer |
| vs3 scene (the largest `sw`) | `m-rg1.json` `worst` | |
| M-RG5 level scene | `m-rg5.json` `pick` | an id / none |
| ours scene for `react-reach` | `m-rg5.json` `picks.ours` | |
| SYN scene for `react-reach` | `m-rg5.json` `picks.syn` | |
| M-RG6 largest gap | `m-rg6.json` `max` | |
| D13 | the table below | stays / lever |

## Decision table (design `_response_j`:17-24; N4)
| result | effect on the plan |
|---|---|
| M-RG1: every `sw` ≤ 3 | none. `analyser-8hz` is a hard gate for R4 as designed |
| M-RG1: a scene with `sw` ≥ 4 | RUN `m-rg1 --every 1.3`. If every `sw` ≤ 3 there: verdict HOLD, and S2.2 builds the HOLD line |
| M-RG1: still ≥ 4 at 1.3 s | BLOCKED. Back to the system-designer before any S2.x step (`_response_j`:22: blend the host levels when `n` = 2; with `own` = 3 the scene goes to `agents/hardening.md`) |
| M-RG5: `pick` is an id | S4.1 builds `react-8hz-level` on it (hard, with its own luma control) |
| M-RG5: `pick` is null | no level row. R2 stands on meters L and G; B4 stays an argument. The lead records the measured table |
| M-RG6: `max` ≥ 0.67 | D13 stays: the mix holds the gate (the default of S1.1 and S3.1). The lead tells the user: after a vs2 switch a key can wait about 2.3 s |
| M-RG6: `max` < 0.67 | the lead may take the lever (N4): S3.1 calls `lightFrame` with `mix` = `target`, so rule 3 never holds. T-LG2, T-LG2b, T-LG2c and meter G3 then pin no shipped code: the test-architect rewrites those entries before S3.1 is dispatched |

## What does not depend on the record
- S1.1, S1.2 (the gate), S2.5 (F-OFF) and S2.6 (the chip text): no result of S0 changes them.
- If the tracking lane holds the runner file (S3.4 open), the lead may dispatch S1.1 before CP0. D15's criterion is "the S0 measurement before reactions code" (`_response_j`:39-40); S1.1 holds no reactions code. S0.3 and S1.1 both edit `overlay.ts`: one at a time, in either order.
- S2.1 and every later `reactions.ts` step wait for CP0 PASS.

## Where each record item is used
| item | used by |
|---|---|
| M-RG1 verdict | S2.2 (the HOLD line), S4.3 (`reached` threshold) |
| vs3 scene | S4.2 (`react-reach`), S4.3 (`analyser-8hz`) |
| level scene | S4.1 (`react-8hz-level`), CP4 command 3 |
| ours scene, SYN scene | S3.2's browser check, S4.2 (`react-reach`) |
| D13 | S3.1 (the `lightFrame` call), S4.1 and S4.3 (`g3`) |
