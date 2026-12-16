# Design response — reaction hotkeys, part d: §R1 files, contracts, order, the vs2 mix

Part of `design_reaction_hotkeys_2026-12-16_response.md`.

## Files (C1)
| file | change |
|---|---|
| `web/src/lightGate.ts` (new, about 15 lines) | the rule's comment, `LightGate`, `turn()` |
| `web/src/lightGate.test.ts` (new) | T-LG1 … T-LG4 |
| `web/src/camera/overlay.ts` | `:89` reads `gate.last`, `:90` writes it; `camOverlayFrame(t, gate)`. About 5 lines |
| `web/src/camera/points.ts` | `:134` reads `gate.last` and adds YIELD, `:140` writes it. About 4 lines |
| `web/src/camera/camera.ts` | `tick(now, gate)` hands the record to `P.tick` (tracking S3.3's call, plan `_j`:15). 2 lines |
| `web/src/reactions.ts` | `tick(…, gate)`; no own `last`, no `kind` |
| `web/src/app.ts` | owns the record; `turn()` at `:649`; the mix line at `:673`; `camTick(now, lightGate)` at `:648` |

## Contracts
```ts
// lightGate.ts
/** Rule I-LG1. `last`: the start of the last light run, real seconds; -Infinity before the first. */
export type LightGate = { last: number }
/** One frame of the key features: every step runs, in order. The step that starts a run (it writes
 *  `gate.last`) moves to the end of `steps`, so the least recent starter steps first next time. */
export function turn(steps: ((t: number, gate: LightGate) => void)[], gate: LightGate, t: number): void

// camera/overlay.ts
export function stepSwitch(prev: Switch, i: SwitchIn, t: number, gate: { last: number } = { last: prev.started }): Switch
export function camOverlayFrame(t: number, gate: { last: number }): void
// camera/points.ts
export function tick(s: PointsState, now: number, gate?: { last: number }): boolean
// reactions.ts (replaces `_f`:20 and :27)
export type ReactState = { r: Record<Reaction, Ramp>; pick: Analyser | null; rest: boolean }
export function tick(s: ReactState, now: number, i: { editing: boolean; analyser: Analyser }, gate: LightGate): Analyser | null
```
- `app.ts:649`: `turn([reactFrame, camOverlayFrame], lightGate, now / 1000)`. `reactFrame` = `tick` plus the commit `settings.patch({ analyser })`.
- `app.ts:673`: on a frame where `donorMix` moved or differs from `donorOn`: `lightGate.last = Math.max(lightGate.last, now / 1000 - RAMP)`.
- The camera modules import nothing new: the parameter type is structural.

## Why T-OV1 and P-N1 stay green
- `stepSwitch` without the fourth argument reads `prev.started`: the same subtraction as `:89` today. `started` still times the ramp (`:83`).
- `tick` without a gate runs `:124-141` as today.
- So T-OV1, T-OV7 and P-N1 run unedited. No constant moves, so the runner's `OV_MUTANT` still finds `RAMP = .2, GAP = .5` in `overlay.ts` (`overlay-runner.mjs:378`).
- With the record, `gate.last` ≥ each module's own last start. The shared test is never weaker than the private one.

## Who gets an opening (D14)
- Without a rule the code order decides. A pad tapped every 0.5 s wants a start at every opening, so the feature behind it never starts.
- `turn()`: under contention the two key features alternate. A key feature's start waits ≤ 2 × GAP = 1.0 s (alone: ≤ 0.5 s).
- The points yield (YIELD = 0.05 s): a flickering hand must not take the keys' openings. Two hammered pads can starve a points fade; the lines then hold their last state.
- YIELD needs ≥ 20 frames per 1 s. Below that the code order decides. The bound does not depend on the order.
- This replaces `_h`:23 ("a fall never waits longer than 0.5 s").

## The vs2 mix holds the gate (D13)
- Cost: after a vs2 switch every other start waits until 0.3 s after the mix rests: about 2.3 s. No press is lost: `want` is a level, and the chip (D7) shows it at once.
- Lever, not built: drop the mix line. A mix move then overlaps up to 3 ramps per 1 s. It drifts ≤ 0.15 of its luma range in the 0.3 s between two ramps. So an extra counted swing needs a scene whose luma differs by ≥ 0.67 between ours and vs2. B3 would then hold for the starts only.
