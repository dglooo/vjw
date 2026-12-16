# Plan — reaction hotkeys, part g: step S1.1 (the gate module, the overlay's argument)

Part of `plan_reaction_hotkeys_2026-12-16.md`.

### S1.1 [x] `lightGate.ts`; the overlay takes the record (N2, N3, N5)
Invoke the `ponytail` skill (full) before writing code.
- **Goal:** rule I-LG1's record and its frame order as tested code (design `_response_c`:5-19, `_response_d`:16-42). The overlay can take the record. With no record it behaves as today.
- **Files:** `web/src/lightGate.ts` (new), `web/src/lightGate.test.ts` (new), `web/src/camera/overlay.ts`.
- **Behaviour:**
  - `lightGate.ts`: the CP1 contract (part `_b`). Its header comment states rules 1–5 of I-LG1 (`_response_c`:14-19). No constant lives here (rule 5).
  - `turn(steps, gate, t)`: every step runs. A step that changes `gate.last` during its call is a starter. On later calls the least recent starter runs first. `turn()` keeps this memory itself, per step function. It does not mutate `steps`. So a new array per call alternates too (N3).
  - `lightFrame(gate, t, mix, target, ramp, points, keys)` runs three things in this order (N2):
    1. rule 3: `if (mix !== target) gate.last = Math.max(gate.last, t - ramp)`;
    2. `points()`: the camera tick, where the points step (they yield by YIELD);
    3. `turn(keys, gate, t)`.
  - `overlay.ts` `stepSwitch` (:80) gets the fourth parameter of the CP1 contract. Line :89 reads `t - gate.last >= GAP`, in this exact text (a mutant anchor). The start (:90) also writes `gate.last = t`. `started` still times the ramp (:83).
  - `overlay.ts` `camOverlayFrame` (:215) hands its `gate?` to `stepSwitch`. With no argument the default of `stepSwitch` applies: today's rule (N5).
  - Line :70 (`export const RAMP = 0.2, GAP = 0.5`) is not touched (`OV_MUTANT`).
- **Tests** (`lightGate.test.ts`; fake clock at 60 fps; fixed seeds; inputs and thresholds as matrix §2 states them):
  - **T-LG3:** two steps that want a start at every opening alternate strictly. A step that wants once waits ≤ 1.0 s.
  - **T-LG3b (N3):** the same with a NEW two-step array on every call. One step wants every 0.5 s; the other wants once and starts ≤ 1.0 s later.
  - **T-LG2:** `lightFrame` + the real `mixStep` (`audio/donor.ts:84`) + the real `stepSwitch`, which wants a start throughout. After a vs2 switch at t: no start before the mix rests + 0.3 s, and `gate.last` never falls.
  - **T-LG2b (N2):** the same with one 0.35 s frame inside the mix move: no start before the mix rests. Its mutant: rule 3 placed after `turn()`.
  - **T-LG2c (N4):** the overlay wants at switch + 0.2 s. Its start lies in [mix rest + 0.3 s, press + 2.4 s]. The test pins the documented wait; it does not call it a target.
  - **T-OV-REG, T-TC1:** `overlay.test.ts` is not edited, its tests pass, and the typecheck passes (T-FAIL1 and P-SLOT1 call `camOverlayFrame` with one argument).
- **Done:** GATES. `git diff --stat` shows no change in `web/src/camera/overlay.test.ts`. Mutants named in the report: rule 3 after `turn()`; `turn()` in code order; a `stepSwitch` that does not write `gate.last`; a `camOverlayFrame` with a required `gate`.
- **Depends:** S0.3 (the same file `overlay.ts`). **LOCK:** none: no tracking step edits `overlay.ts`.
- **npm deps:** none. **Donor:** none.

Notes:
- The app still calls `camOverlayFrame(now / 1000)` after this step. So the shipped overlay runs on its own `started`, as today. CP1's N5 reruns prove that.
- `lightFrame` is a plan refinement of N2 (part `_r`, choice 1): the points tick reads the gate too, so rule 3 must run before it as well as before `turn()`.
