# Design response: camera point tracking · part k: Recommendation, Decision needed, gaps (rev 2)

## Recommendation (restated)
Variant B, the points lane, with two separate tasks and the CPU as the start delegate. The reason is unchanged and it is a mechanism in our code: under ALIGN the picture runs at the mask host's rate (`host.ts:27-32`), and that host has 5 ms of room per camera frame. Variant A puts the landmark time inside that period, so the picture, the mask and the points halve together. C1 and C4 make B's edge smaller: every variant adds wasm runtimes, and CPU landmarks still use the GPU. They do not flip the pick: in B the cost is contention only, rule S-R1 measures it, and `runBits` thins it without a change to the mask path. Rev 2 adds four things to B: an own canvas and a poll per task (§R1), the guard order `lane-pin` → pure `lane.ts` → points lane (§R2), rule I-PT1 rev 2 with one shared gate (§R3), and the switch that ships the points off (§R5). The D2 spike runs before the plan.

## What closes each HIGH (for the recheck)
| ID | closed by |
|---|---|
| C1 | §R1 corrected rows; own canvas + poll + the lane's failure path; S-R0, S-R1, S-R4 with a named result for each outcome |
| C2 | row `lane-pin` on the unmoved code; the move alone; T-LANE1–9; row `points-rate` |
| C3 | §R3 rules 1–7 and the bound; T-PT1 + T-PT1c; `points-sweep` + `--control`; the selftest series |

## Decision needed (the lead; rev 2 of `_j`)
| # | decision | recommended |
|---|---|---|
| D1 | variant | B (unchanged) |
| D2 | a technical spike before the plan | yes, as part `_j`: the main app, own branch, no merge |
| D3 | source ids | as P6; `hands` = min(1, L + R); `pinch` / `grip` from world points |
| D4 | start delegate | CPU; fixed by rule S-R3 |
| D5 | linger after the last claim | none (unchanged) |
| D6 | privacy rule | withdrawn (lead call on C7) |
| D7 | order with the overlay build | the spike now; `lane-pin`'s baseline any time; the build after the overlay's merges |
| D8 | start knobs | `RAMP` .2 s, `GAP` .5 s (floor .39), `GRACE` .1 s and 2 runs, `SEEN` 2 runs, trigger hysteresis .1 |
| D9 new | one gate for all slots, or a gate per slot | one gate. Cost: a second slot starts up to 0.5 s late |
| D10 new | the analysis switch | point sources follow it (C9) |
| D11 new | the points switch | `vjw.camPoints`, off by default, one Camera menu row, no key, no pad |
| D12 new | what the user looks at for S7 | the runner's test toy as a standalone scene file (Import), until a Tier S points scene exists |
| D13 new | toy `camera` / `mask` channels in `needsCamera` (an existing gap) | a hardening line, not this epic |

User gate: S7 only, the user's own check with the switch on (§R5). No S3 gate: this epic ships no scene.

## Research gaps (delta to `_k`)
| # | gap | default |
|---|---|---|
| G6 | half closed: the edge lists hold 2556 and 21 edges (skeptic's count). The fingertip indices stay open | read from the task docs at build |
| G8 | wider: the spike clip needs the seven segments of part `_j` | the lead's call; private, git-ignored |
| G13 | closed by the lead's call on C7 | none |
| G14 new | Chrome's cap on live WebGL contexts; do a worker's contexts count against the page | spike M9; no number assumed |
| G15 new | how the runner puts a test toy on the stage; where the file lives | a standalone scene file through Import |
| G16 new | the Camera menu's code (the switch's row) | the planner's read |

## Assumptions, need confirmation
1. ⚠️ `RAMP`, `GAP`, `GRACE`, `SEEN` and the hysteresis are start values, judged by eye (D8).
2. ⚠️ After a lost context the poll reads true (rule S-R4). The library's behaviour was not run.
3. ⚠️ The world points are steady enough for `pinch` / `grip` (spike M8).
4. ⚠️ Rate rules are relative ("within 1 fps" of an off arm or of the baseline tree) and need an idle machine.
5. ⚠️ A `SceneDoc` exposes a toy's passes to `needsPoints` (the planner's read).
6. ⚠️ The second half of the skeptic's C1 evidence (an upload per detect call on the CPU delegate) is taken from the skeptic's read. Only the canvas rule was re-checked here.

## Still true from rev 1
- No new npm dependency. Two `.task` files (Apache-2.0), the One Euro copy (BSD / MIT) with its header.
- Scenes on the contract are Tier S work. The engine gains no native layer.
- Frame time is reported, never a gate.
