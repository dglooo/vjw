# Plan — reaction hotkeys, part f2: the CP0 record and its decision table

Part of `plan_reaction_hotkeys_2026-12-16.md`. The lead fills the record at CP0. Later steps read it from here: the scratchpad is disposable.

## CP0 record (the lead fills it)
| item | source | value |
|---|---|---|
| commit of the measured tree | `git rev-parse HEAD` | 1dc1273 (frozen lead worktree; M4 ANGLE Metal; coders ran beside it) |
| M-RG1 verdict | `m-rg1.json` `verdict`; the table below | **HOLD** (lead decision, see § CP0 decision below) |
| vs3 scene (the largest `sw`) | `m-rg1.json` `worst` | `builtin:vs3-mandala` (sw 6 at 0.5 s, 4 at 1.3 s; own 4) — see the open item for S4.2 / S4.3 below |
| M-RG5 level scene | `m-rg5.json` `pick` | `builtin:myoplasm` |
| ours scene for `react-reach` | `m-rg5.json` `picks.ours` | `builtin:tunnel` (key kick, swing .9992) |
| SYN scene for `react-reach` | `m-rg5.json` `picks.syn` | `builtin:beats-in-4d` (syn_BassHits, swing .9947) |
| M-RG6 largest gap | `m-rg6.json` `max` | 0.8072 |
| D13 | the table below | **stays** (max ≥ 0.67): the vs2 mix holds the gate; T-LG2c expected value (K7) = start at mix rest + 0.30 s, ≈ KeyC + 2.08 s (measured in S1.1, pinned ± 0.05 s; bound ≤ press + 2.4 s) |

## CP0 decision (lead, 2026-12-16)
- Runs (all exit 0, 1dc1273): `m-rg1` (every 0.5 s, 24 min), `m-rg5` (44 min), `m-rg6` (36 min), `m-rg1 --every 1.3` (24 min). Evidence: `scratchpad/overlay-runner/hotkeys-cp0/` (`m-rg1-full/` = the 0.5 s run, `m-rg1/` = the 1.3 s run).
- M-RG1 at 0.5 s: `sw` ≥ 4 on 7 scenes → the table's row 2 → `--every 1.3`. At 1.3 s, `sw` 4 remains on 6 scenes (mandala, spacetime, synapse, anemone, wisp, limitless).
- **Why HOLD and not BLOCKED:** at 1.3 s `sw` ≤ `own` on every scene except vs3-chorus / chorus-hall (own 0 → sw 1). So under the HOLD the switch adds no step beyond what the scene shows with no switch at all. The remaining 4 is the scenes' own light: `own` = 4 with the analyser never switched (8 scenes read own 4 in a run: mandala, idol, spacetime, synapse, anemone, pelt, wisp, limitless). That is the design's own-light branch (`_response_j`:22, "with `own` = 3 no gate helps; the scene itself goes to `agents/hardening.md`"), not a switch fault, so the designer has no switch lever to add. The 8 scenes go to `agents/hardening.md`.
- **Open item for S4.2 / S4.3 (decide when they are dispatched):** `analyser-8hz` on mandala would fail rule (a) on the scene's own light alone. Lead's default: judge the row as `sw` ≤ max(3, `own`) measured in the same run (the switch adds no step), or pick a scene with `own` ≤ 2 (locus, limitless3d, forge: own 2, sw 2, nMax ≤ 1).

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
