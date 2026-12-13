# Plan HW profiles: step S1 (tests, done-check)
Part of `agents/planner/plan_hw_profiles_2026-12-13.md`. Behaviour: `plan_hw_profiles_2026-12-13_s1.md`.
Invoke the `ponytail` skill (full) before writing code.

**Vitest tests to write** in `web/src/quality.test.ts`. The IDs are local: no test matrix exists for this epic.
Terms: M4 = row 12 of the string table. GTX = row 1. A "window" is `run(g, t, 120, missing5)` (L7-12).

| ID | Test |
|---|---|
| T-HW1 | `profileOf`: the 23 rows of `agents/system-designer/design_hw_profiles_2026-12-13_response4.md` §2 (L25-49), copied verbatim into one table test. Row 23 is `''`. |
| T-HW2 | `profileOf`, the C21 rows, all `full`: `ANGLE (NVIDIA, NVIDIA Quadro RTX 4000 Direct3D11 vs_5_0 ps_5_0, D3D11)`; `ANGLE (NVIDIA, NVIDIA RTX 4000 Ada Generation Direct3D11 vs_5_0 ps_5_0, D3D11)`; `ANGLE (NVIDIA, NVIDIA RTX PRO 6000 Blackwell Workstation Edition Direct3D11 vs_5_0 ps_5_0, D3D11)`. A comment says: composed from product names, not verbatim (G8). |
| T-HW3 | `startProfile`: `('full', M4)` gives `full`, picked. `('light', GTX)` gives `light`, picked. `(null, GTX)` gives `full`, not picked. `(null, M4)`, `('', M4)` and `('auto', M4)` give `light`, not picked. |
| T-HW4 | `flipProfile` on M4: `light` gives `full`, picked; `full` gives `light`, not picked. On GTX: `full` gives `light`, picked; `light` gives `full`, not picked. `profileWord`: `Light`, `Full`, `Light*`, `Full*`. |
| T-HW5 | `PROFILES` equals `{ light: { min: 0.6, max: 0.75 }, full: { min: 0.6, max: 1 } }`. `createGovernor(PROFILES.full)` and `createGovernor()` hold the same `scale` after a 121-frame warm-up and after each of 5 windows. |
| T-HW6 | Light on today's rules. `createGovernor(PROFILES.light)` starts at `0.75`. Warm-up 121 frames. Window 1: `0.6375` (`toBeCloseTo`, 9). Window 2: `0.6` (`toBe`). Windows 3 and 4: `0.6`. Then calm frames. +540: `0.6`. +60: `0.66`. +600: `0.726`. +600: `0.75` (`toBe`). +1200: `0.75`. |
| T-HW7 | `reset(range)`. On a default governor, `reset(PROFILES.light)` gives `[scale, drops]` = `[0.75, 0]`. A warm-up and 2 windows give `0.6`. `reset()` gives `0.75`: the range stays. `reset(PROFILES.full)` gives `1`. |
| T-HW8 | `outputFor('60-adaptive', w, h)`, rows: 1920x1080 gives 1920x1080. 3840x2160 gives 1920x1080. 2560x1440 gives 1920x1080. 3456x2236 gives 1790x1158. 3456x2234 gives 1790x1156. 1280x720 gives 1280x720. 1755x877 gives 1756x878. 0x0 gives 0x0. Then a sweep of about 2 000 bases (width 640 to 7680, height 360 to 4320): both sides are even; `w * h <= 2 073 600`; when the 60F size is above 2 073 600, `w * h >= 0.99 * 2 073 600` and the aspect is within 1 % of the base's. |

Rules for the test file:
- Replace the two 60A rows of the existing `outputFor` test (L122-123) with T-HW8. Keep its `60-full` and `30` rows (L124-125).
- Do not edit the 10 tests of `describe('governor')` (L14-114). They pass unchanged.
- T-HW6's numbers follow from today's rules. 0.75 x 0.85 = 0.6375. The next x 0.85 is under the floor. 0.6 x 1.1 = 0.66, then 0.726. The next x 1.1 is above the ceiling. The last late frame is 0.5 s before a window's end, and a probe needs 10 calm seconds. The existing test at L52-64 uses the same timing.
- If a number of T-HW6 or T-HW8 does not reproduce, stop and report it. Do not change a rule to fit a test.

**Done-check**
1. `cd web && npm run lint && npm run typecheck && npm test`: exit 0.
2. `git diff web/src/quality.ts` shows no changed line inside `frame()`.
3. No browser check: S1 is pure. S2's browser check covers the canvas.
