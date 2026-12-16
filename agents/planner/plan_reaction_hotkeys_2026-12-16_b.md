# Plan — reaction hotkeys, part b: checkpoints CP0, CP1

Part of `plan_reaction_hotkeys_2026-12-16.md` (TL;DR, Freshness and the words GATES, RUN, ×3, LOCK there).

## Checkpoints
The role's rule makes CP1 the thinnest end-to-end slice. Here that slice is CP3. Three facts force it: D15 puts the measurements first, N5 needs its own checkpoint, and the wiring waits for the tracking lane. CP0–CP2 change nothing that a user sees.

## CP0 — measured, meter G ready (S0.1–S0.3)
**Lead's commands:**
1. GATES
2. RUN `selftest`; RUN `smoke`
3. RUN `overlay-8hz`; RUN `overlay-8hz --control`
4. RUN `m-rg1`; RUN `m-rg5`; RUN `m-rg6`

**PASS:**
- 1–3 exit 0. The JSON of `overlay-8hz` holds `g.g1: true` and `overlaySource: 'started'`.
- Each row of 4 exits 0: every scene has its numbers.
- The lead has filled the CP0 record (part `_f2`).

**BLOCKED:** the decision table (part `_f2`) sends M-RG1 back to the system-designer. Then no S2.x step is dispatched.

**Frozen contract:**
- Runner rows `m-rg1`, `m-rg5`, `m-rg6` and their JSON fields (parts `_e`, `_e2`).
- `gateMeter(starts, mix)` → `{ g1, g2, g3, minGap, perS }`; the sampler's new fields; `presses()` (part `_f`).
- `camera/overlay.ts`: `export const camOverlaySwitch: () => Switch`.
- The seven row names of the skeleton: `react-reach`, `react-8hz`, `react-8hz-sum`, `react-8hz-level`, `react-4pad`, `analyser-8hz`, `react-keys`. Each exits 2 (BLOCKED) until its S4.x step builds it.

**Demo:** none. No product behaviour changes.

## CP1 — the shared gate exists; the app does not use it yet (S1.1, S1.2)
**Lead's commands:**
1. GATES (T-TC1 is its typecheck)
2. `git diff --stat <CP0 commit> -- web/src/camera/overlay.test.ts web/src/camera/points.test.ts` (T-OV-REG, T-PT-REG)
3. The N5 reruns: RUN `overlay-8hz`, `overlay-8hz --control`, `overlay-8hz-off`, `overlay-8hz-off --control`, `overlay-survive`, `overlay-survive --control`, `pin`, `pin --control`

**PASS:** 1 and every command of 3 exit 0. Command 2 prints nothing.
- Command 3 runs on the S1.1 merge. It does not wait for S1.2.
- `pin` needs `scratchpad/overlay-runner/pin.base.json`. If the scratchpad was wiped: `pin --capture` on the CP0 commit first.

**Frozen contract:**
```ts
// web/src/lightGate.ts (rule I-LG1)
export type LightGate = { last: number }                    // the last run's start, real s; -Infinity at first
export type Step = (t: number, gate: LightGate) => void
export function turn(steps: readonly Step[], gate: LightGate, t: number): void
export function lightFrame(gate: LightGate, t: number, mix: number, target: number, ramp: number,
  points: () => void, keys: readonly Step[]): void
// web/src/camera/overlay.ts
export function stepSwitch(prev: Switch, i: SwitchIn, t: number, gate: { last: number } = { last: prev.started }): Switch
export function camOverlayFrame(t: number, gate?: { last: number }): void
// web/src/camera/points.ts
export const YIELD = 0.05
export function tick(s: PointsState, now: number, gate?: { last: number }): boolean
```
Mutant anchors (the runner's controls replace these served texts, so the source keeps them exact):
- `overlay.ts`: `export const RAMP = 0.2, GAP = 0.5` stays; the gate read is written `t - gate.last >= GAP`.
- `points.ts`: the text `GAP = .5` stays in its constants line (tracking S5.3's control).

**Demo:** `npm run dev`, a camera on. `C` shows and hides the camera overlay as before. No change is expected.
