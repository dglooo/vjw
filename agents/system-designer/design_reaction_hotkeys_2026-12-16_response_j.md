# Design response — reaction hotkeys, part j: §R6 step S0 and its decision table (C6)

Part of `design_reaction_hotkeys_2026-12-16_response.md`. Replaces `_k`:43 (RG1 and its lever) and `_d`:34.

## Step S0: two measurements on today's code (D15)
S0 is the plan's first step. It writes runner code only (`web/scripts/overlay-runner.mjs`), no product file. Both measurements drive `__settings` (`app.ts:411`), which exists today.

**M-RG1: the analyser switch on vs3 scenes.**
- For each vs3 built-in, on the runner's track: `__settings.patch({ analyser })` alternates `ours` and `vs3` every 0.5 s for 10 s. That is the fastest rhythm that the gate allows.
- Per scene: `own` = `maxSteps` with no switch; `sw` = `maxSteps` with the switch; `n` = the swings ≥ 0.10 that one switch makes (0, 1 or 2).
- The row later becomes `analyser-8hz` (Digit8 and Digit0 on a pad), on the scene with the largest `sw`.

**M-RG5: a level scene for the bass key.**
- For each built-in that binds a bass-row level: `__settings.patch({ mute })` on the bass row's ids, toggled every 1 s and every 0.125 s. Today's mute steps, so the fast toggle is the control's condition (RAMP = GAP = 0).
- Per scene: `held` = the luma swing between muted and not muted; `fast` = `maxSteps` at 0.125 s.

## What each result forces
| result | change |
|---|---|
| M-RG1: `sw` ≤ 3 on every scene | none. `analyser-8hz` is a hard gate for R4 as designed |
| M-RG1: `sw` ≥ 4 on a scene | one constant in `reactions.ts`: a commit that turns vs3 on or off writes `gate.last = now + 0.8`. The next start comes ≥ 1.3 s later, so a closed 1 s holds one switch. S0 reruns M-RG1 at 1.3 s |
| M-RG1: still ≥ 4 at 1.3 s | one switch alone breaks rule (a) on that scene (`own` + `n` ≥ 4). Back to `system-designer` before S4. With `n` = 2: blend the five host levels over RAMP in `signal()` (`vs3/host.ts:53-66`), so a switch is one monotone run. With `own` = 3: no gate helps; the scene itself goes to `agents/hardening.md` |
| M-RG5: a scene with `held` ≥ 0.15 and `fast` > 3 | that scene carries `react-8hz-level` (hard, with its own luma control) |
| M-RG5: no such scene | no level row. R2 stands on meters L and G, and B4 stays an argument. The lead records the measured table |

## Correction to `_k`:43
A vs3 crossfade does not lower the count. `steps()` counts a ramp of ≥ 0.10 as it counts a step (`overlay-runner.mjs:41-43`). The count lever is the hold above. A crossfade helps only when one switch makes 2 swings (row 3).

## Why the switch needs no change before S0
- Under the shared gate a commit is a run of its own. Commits are ≥ 0.5 s apart, and no ramp of any feature starts within 0.5 s of one. The skeptic's "one reaction ramp in the window" (`_c` C6) cannot happen.
- What is left is the sum with the scene's own ⚡ light. Only the stage can show that: M-RG1.
- F-OFF (D6) is confirmed safe (`_e`:7-8). It stays its own step, RED test first.

## Tests
- **M-RG1**, **M-RG5**: step S0. Exit code and JSON under `scratchpad/overlay-runner/`. They report; the table above decides.
- Row **`analyser-8hz`** (hard, R4): Digit8 and Digit0 alternating every 125 ms: rule (a) and meter G. A second pattern, Digit8 and Digit9: meter G3 (no start while the mix moves).
- **T-RK4** stays: the last pick wins; ≤ 2 commits per 1 s; PA2 stays green.

## The skeptic's recheck criterion for C6 (`_e`:35)
"The S0 measurement in the plan, before reactions code": D15 and merge step 1 of part `_l`.
