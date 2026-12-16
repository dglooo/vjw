# Plan — reaction hotkeys, part r: plan choices and research gaps

Part of `plan_reaction_hotkeys_2026-12-16.md`.

## Assumptions and plan choices (⚠️ each needs the lead's confirmation)
1. ⚠️ **`lightFrame()`** (S1.1): one tested function fixes the order rule 3 → the camera tick → `turn()`. N2 names `turn()` only. The points tick reads the gate too, so the same long frame would start a points fade during a mix move. The design has separate call sites (`_response_d`:34-35).
2. ⚠️ **`turn()` keeps its own order** (S1.1). The lead's N3 rule is one module-level array. The matrix's T-LG3b wants alternation with a new array per call. The plan meets both: S3.1 passes one module-level array, and `turn()` does not rely on it.
3. ⚠️ **Rule 5 (Off) lives in `tick`**, through `rest` (S2.2). The design puts "unless Off" at the `app.ts` call site (`_e`:52). The values are the same; T-RK9 then pins product code.
4. ⚠️ **`keyA()` lives in `reactions.ts`** with one value import of `toggleAnalysis` (S2.2). So T-RK4b tests the code that `app.ts` calls. The design calls the module "types only" (`_f`:6).
5. ⚠️ **N1's "exposed under ?debug"** = the exported reader `camOverlaySwitch()`, read through the runner's `/?debug` page (S0.3). A `window` hook needs `app.ts`, which is locked. `__lightGate` (S3.1) is a hook that the design does not name: meter G reads exact commit times from it.
6. ⚠️ **The stereo fixture's recipe** (right = left × 0.25) comes from `agents/planner/plan_td_wave2.md:158`, not from this epic's research. M-RG1 uses the stereo file too (the matrix names the mono file there), so the measurement and its row `analyser-8hz` hear the same track.
7. ⚠️ **The chip keeps its suffix on `analysis off`** (S2.6).
8. ⚠️ **Readings of the design's words:** M-RG1's `own` (the larger of two holds) and `n` (steps in the 0.4 s after a switch); M-RG6's pairing by track time (`_response_j`:10; recheck N4).
9. ⚠️ **`react-reach`'s probes** are the funnel signals (`__src.kick`, `__src.syn_BassHits`, `vs3Live.s.kick`). A bound input's live value is a second probe only if the panel can read one.
10. ⚠️ **Control from-texts** are set in each row's own step (S4.x), not in S0 as the matrix says: the mutated lines do not exist before S2. Two anchors are frozen instead (CP1, CP2): `RAMP = 0.2, GAP = 0.5` in `reactions.ts`, and `t - gate.last >= GAP` in `overlay.ts`.
11. ⚠️ **CP3 reruns the overlay's hard rows a second time.** N5 asks for the rerun after the signature change (CP1). The shared record goes live only at S3.1, so the plan reruns them there too.
12. ⚠️ **Design assumptions that stay open** (`_response_m`:38-42): no reader of `fs` needs `fs === f`; frames come at ≥ 20 per 1 s (YIELD); `camOverlayFrame` and `reactFrame` do not depend on their order inside one frame.

## Research gaps
None blocks the plan. Each has an owner:
| gap | owner |
|---|---|
| RG7, RG9: the scene ids, the list of vs3 built-ins | S0.1, S0.2 read them; the lead writes the CP0 record |
| RG8: whether tracking S4.4's lead edit L12 touches `camera/points.ts` | the lead, before S1.2 |
| G3: whether `signal()`, `hear()`, the tunnel builder and `createMix()` import in Vitest | S2.3, S2.4 report it; `react-reach` is the fallback |
| How the page reads the library's built-in docs, a vs3 mark, a binding's `source`; how the panel reads a bound input's value | the S0.1, S0.2 and S4.2 coders (graphify) |
| RG2 (the donor macros' semantics), RG6 (the learn list's layout) | open as the design leaves them; RG6 = the user's M-RK3 |

## Facts checked for this plan (by grep, at the tree of `## Freshness`)
- `app.ts`: the key switch :264 (editor rule :263, `KeyC` :328, `KeyA` :331); the `?debug` hook :411; `camTick` :648; `camOverlayFrame` :649; `donorOn` :653; `vs3Live.s` :667; `mixStep` :673; `gain` :687; `restyle` :688; `fs` :690; the cue's toggle :630.
- `camera/overlay.ts`: `RAMP`, `GAP` :70; `stepSwitch` :80, its gate read :89; `sw` :208; `camOverlayFrame` :215; `camOverlayDrawn` :225.
- `camera/points.ts`: constants :17; `tick` :123, gate read :134, start :140. `camera/camera.ts`: `tick` :435, `P.tick` :436.
- `midi.ts`: `KEYS` :24 (11 entries). `ui/bar.ts`: `audioSummary` :12; its caller `ui/Overlay.tsx:332`. `store.ts`: `UiSnapshot` :8, first snapshot :66-70.
- Runner: `steps` :44, `open` :134, `sample` :188, `jump` :214, `mutant` :253, `press` :311, `selftest` :323, `OV_MUTANT` :378, `base8hz` :379, `ROWS` :1521.
