# Design response: camera point tracking · part g: §R3 costs, rejected rules, tests (C3), 2 of 2

## What the rule costs (to judge by eye)
- A slot that appears < 0.5 s after another slot's ramp start begins its own ramp up to 0.5 s late. Two hands found in one run start together.
- A lost slot stays lit and frozen until the gate opens: ≤ `GRACE` + `GAP` ≈ 0.6 s. Then it fades in 0.2 s.
- A first appearance waits one run for `SEEN` (33 ms at 30 fps).

## Why not the other rules
| rule | why not |
|---|---|
| the skeptic's examples: rise only after `GRACE` seen, or a refractory time after a fall | they bound one slot's rate. A fall can still turn half way, so partial swings stay. The sum of three slots has no bound |
| a gate per slot (I-OV1 three times) | each slot is bounded, the sum is not. Ramp starts A −.18, .32, .82 s; B .02, .52 s; C .22, .72 s give 7 runs (3.5 pairs) in the closed second 0–1 on a scene that lights all three alike. One gate has less state (one clock) and bounds every weighted sum |
| drop the `a` exemption: light × `a` only through a ⚡ input | the engine cannot check a raw texel read (P10.3). `a` must be safe by construction |

## Tests (proposed IDs)
**T-PT1** (Vitest, pure `points.ts`: `step` + `tick`; runs on a fake frame clock at 30 Hz and at 15 Hz; render ticks at 60 Hz; 10 s per case).
- Seen / lost patterns in ms: 100/200, 70/130, 50/100, 62/62, and a sweep of 2–8 Hz at duty .25, .5, .75.
- The three slots run each pattern with phase offsets 0, ⅓, ⅔.
- Assert in every case:
  1. every run of every `on` goes 0 → 1 or 1 → 0, in `RAMP`;
  2. ramp starts of any slot are ≥ `GAP` apart;
  3. every closed 1 s window holds ≤ 3 runs with a swing ≥ 0.1 for each `on`, for `hands`, for L + R + face and for L − R + face; ≤ 6 for L × R;
  4. after the pattern ends, `on` reaches 1 for a seen slot and 0 for a lost one.

**T-PT1c, the control** (the same file). The same run counter reads rev 1's envelope (slew 1 per 0.2 s, `GRACE` 0.1 s: about 6 lines inside the test) on pattern 100/200. It must count > 3 runs in a closed second. If the counter cannot see a partial swing, this test fails.

**Runner row `points-sweep`** (browser, `overlay-runner.mjs`, lead-run; the shape of `base-8hz`).
- Stage: a test toy whose light is glow × `a` of both hands and the face (a sum). The points switch is on. The points worker runs its synthetic arm.
- The synthetic arm's script (seen / lost ms per slot, a position jump at each return) comes in `init`.
- Guard, else exit 2 BLOCKED: the stage's mean luma with every `a` = 1 and with every `a` = 0 lie ≥ 0.15 apart.
- Patterns: 100/200, 70/130, 50/100, 62/62 ms, 10 s each.
- Meter: `maxSteps()` (`overlay-runner.mjs:37-56`). It counts whole swings ≥ 0.1 between turning points in closed 1 s windows, not per-frame steps. This is the meter that the skeptic asks for.
- PASS: `maxSteps` ≤ 3 on every pattern.
- `--control`: `mutant()` (`:228-244`) serves `points.ts` with `GAP` = 0. Pattern 100/200 must then read > 3 (`meterSees`). Else the row cannot fail, and the arm reports FAIL.

**Selftest series** (the runner's `selftest`, no browser): a 3.3 Hz triangle of amplitude 0.15 with 0.15 s ramps must count > 3 steps in a second. It is the skeptic's failure scenario as data: ramps under `TOY_STEP` that a per-frame step count misses.

**T-PT5** (C5): face runs 133 ms apart; one empty run keeps `want` true and `on` at 1; two empty runs turn `want` false.

## What each check proves
| check | can fail when |
|---|---|
| T-PT1 | a ramp turns or stops; two starts lie < `GAP` apart; a 4th run enters a window |
| T-PT1c | the run counter is blind to partial swings |
| `points-sweep` | the stage shows > 3 swings per second from any pattern (a texture path that skips the envelope, a late upload) |
| `points-sweep --control` | the meter or the test toy cannot show a violation |
| selftest series | the meter misses slow ramps |

## Gap
G15: how the runner puts a test toy on the stage (a built-in is excluded by §R5), and where that file lives. Default: a standalone scene file through the app's Import path, kept with the runner's fixtures. The same file serves the user's S7 check (part `_i`).
