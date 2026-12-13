# Plan HW profiles: step S1 (behaviour)
Part of `agents/planner/plan_hw_profiles_2026-12-13.md`. Tests and done-check: `plan_hw_profiles_2026-12-13_s1_tests.md`. Contract: `plan_hw_profiles_2026-12-13_cp.md`, CP1.

## Steps

### S1 [x] the pure rules: detection, profile table, governor range, 60A canvas
Invoke the `ponytail` skill (full) before writing code.

- **Goal:** every rule of this epic as pure, tested code. After S1 the app shows one change: the 60A canvas. The governor still runs with today's range, because `app.ts` is not touched.
- **Files:** `web/src/fx/toy.ts` (modify), `web/src/quality.ts` (modify), `web/src/quality.test.ts` (modify).
- **Depends on:** nothing. **New npm deps:** none. **Donor code:** none.

**Exact behaviour**
1. `fx/toy.ts`, beside `BUFFER_BYTES_MAX` (L26-29): `export const DRAW_REF = [1920, 1080] as const`. Its doc comment says: the reference draw size, where `checkScene` judges the caps on every machine (design rule 4); the 60A canvas never holds more pixels.
2. `quality.ts` imports `DRAW_REF` from `./fx/toy`. That module is pure and import-free (`fx/toy.ts` L3).
3. `export type Profile = 'light' | 'full'`.
4. `export const PROFILES: Record<Profile, Pick<GovernorOpts, 'min' | 'max'>> = { light: { min: 0.6, max: 0.75 }, full: { min: 0.6, max: 1 } }`. Full equals today's `DEFAULTS` (L34-36). `DEFAULTS` is not edited.
5. `profileOf(renderer)` returns `'full'` when the whole string contains `GeForce GTX`, `RTX ` or `Radeon RX `. The match is case-sensitive. The last two substrings end with a space. Every other string returns `'light'`, the empty string too. It does not parse ANGLE's comma fields.
6. `startProfile(stored, renderer)`: when `stored` is `'light'` or `'full'`, it returns `{ profile: stored, picked: true }`. For every other value (`null`, `''`, any other text) it returns `{ profile: profileOf(renderer), picked: false }`.
7. `flipProfile(profile, renderer)` returns the other profile. Its `picked` is true when the other profile differs from `profileOf(renderer)`.
8. `profileWord(profile, picked)` returns `Light` or `Full`. It appends `*` when `picked` is true.
9. `Governor.reset(range?)`. With a range: the governor's `min` and `max` take the range's values and keep them for every later `reset()`. Then it runs today's reset (L106-115): `scale = max`, drops 0, the medians and the probe state cleared. Without a range: today's reset, inside the current range.
10. `frame()` (L69-105) is not edited. No step rule and no constant changes.
11. `outputFor` (L129-134) in mode `60-adaptive`:
    1. Take the 60F size: `w = 2 * Math.round(baseW / 2)`, `h = 2 * Math.round(baseH / 2)`.
    2. When `w * h <= DRAW_REF[0] * DRAW_REF[1]` (2 073 600), return that size.
    3. Else `k = Math.sqrt(2 073 600 / (w * h))`. Return `2 * Math.floor((w * k) / 2)` and `2 * Math.floor((h * k) / 2)`.
12. `outputFor` in modes `60-full` and `30` returns today's result. `everyOtherFrame` is unchanged.
13. Update the doc comments of `outputFor` (L129-130) and of `reset` (L6).

**Why floor in 11.3.** The design says "at most". Rounding to the nearest even number breaks it: the base 3456x2234 (H2's viewport) gives 1792x1158 = 2 075 136 px. Floor gives 1790x1156 = 2 069 240 px.

**What S1 changes in the running app.** In 60A the canvas grows: 960x540 becomes 1920x1080 on a Full HD output, and 1728x1118 becomes 1790x1156 in H2's viewport. Nothing else changes until S2.

**Drift from S1:** none in the product rules. Every T-HW6 and T-HW8 number reproduced as written. Test-side only:
1. T-HW6 checks 0.66 and 0.726 with `toBeCloseTo(…, 9)`. The plan named no matcher for them, and 0.6 × 1.1 is not exact in floating point.
2. T-HW7 runs a warm-up and one `missing5` window (5 drops, scale 0.85) before `reset(PROFILES.light)`, so its `drops = 0` check is not vacuous.
3. T-HW8's sweep is 46 × 44 = 2 024 bases, odd sides included. It also checks that a base under the cap gives the 60F size (rule 11.2), and that 60A never sets `everyOtherFrame`.
4. The old `outputFor` test keeps its 60F and 30 rows under a new name: "outputFor: 60F and 30 the base…".
