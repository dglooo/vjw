# Design response: camera point tracking · part d: §R2 the guard for the `Lane` move (C2), 1 of 2

## §R2 Why the order matters (rev 2)
Replaces `_f` "Its node tests are the guard" and R-B2 "Node tests and the rebuilt probe are the guard".
- No test imports `camera.ts` (skeptic C2; grep repeated here: 0 files).
- `camera.ts` loads in node: its GL and DOM uses sit behind `DOM` (`:25`, `:140`, `:462`). But the lane life is private module state. It runs only through `tick()`, a real worker (`:227`) and GL (`resetMask()`, `:264-273`).
- A Vitest test before the move would need a mock of the worker module. It would run through GL errors that `tick`'s catch swallows (`:410-415`; `G` is null in node), and it cannot reach `upload()`, so it cannot pin ALIGN. Not chosen as the first guard.
- The guard that pins the real thing before the move is a browser row. `web/scripts/overlay-runner.mjs` is in git. The row needs no product change: `camStat`, `camMask` and `camHost` are exports (`camera.ts:172`, `:179`, `:196`), and `__cam` is on the window (`app.ts:412`).

## Guard order (a constraint on the plan, not its steps)
1. **Runner row `lane-pin`, on the unmoved code.** Its JSON on that commit is the baseline.
2. **The move alone.** The mask lane's life goes into pure `camera/lane.ts` (part `_e`). No points code. T-LANE1–6 land with it. `lane-pin` runs again.
3. **The points lane** (the second `Lane`), with T-LANE7–9.
4. `lane-pin` gains the arm "points on". This is row `points-rate`: rule S-R1 (part `_j`) as a permanent row.

A change that mixes 2 and 3 is not accepted: the node tests would then pin new behaviour, not today's.

## Row `lane-pin`
Setup: the runner's fake camera, its `SCENE` held (a scene with a mask user), the mask host serving. Each check can fail.

| check | pins | PASS |
|---|---|---|
| steady, 20 s | ALIGN (D2) | picture fps (`camStat.at`) within 1 of mask fps (`camMask.ts`); `__cam.hosts()` does not rise |
| `camHost.fault = 'throw@30'`, then a cut away and back (the fault goes to the next spawn) | K-1 | `cam.error` is set; one more host within 1 s; no gap > 0.2 s in `camStat.at` (the raw path); `cam.error` is null after the next mask |
| a cut to a scene with no mask user, then back | K-4, K-6 | `camMask.model` is null within 1 s and `camMask.frames` stops; after the cut back the masks flow |
| `camHost.recycleMs = 3000`, 10 s | D2 RECYCLE | `camMask.recycleCount` rises by ≥ 2; no gap > 0.2 s in `camMask.ts` |
| `camHost.fault = 'dead'`, 12 s (last) | N-3 | 2 or 3 more hosts, never more: at most one per `RETRY_MS` |

- fps = the count of timestamps in the window ÷ its length.
- The watchdog (`stalled`) is already pinned in node (`host.test.ts`), so the row has no `hang` check.
- After the move: every check passes again. Mask fps and picture fps lie within 1 fps of the baseline tree. Both trees run back to back on an idle machine (the runner's `--root`).
- Verdicts follow the runner: exit 0 PASS, 1 FAIL, 2 BLOCKED. BLOCKED is never PASS.

## Row `points-rate` (after the points lane exists)
- The `lane-pin` steady check with the points switch on and a points claim held, arms off → on → off, 60 s each.
- PASS: rule S-R0 and rule S-R1 (part `_j`).
- It ends with a camera stop. PASS: both lanes read `idle()` within 1 s (one debug getter on `__cam`). This is the browser side of regression 2.

## What the two guards catch together
| regression | caught by |
|---|---|
| the points host's `inFlight` reaches `shows()`: the picture runs at the points rate | T-LANE7; `points-rate` |
| the points worker is never retired after the camera stops | T-LANE8; `points-rate` |
| the move changes when a host spawns, fails, retires or recycles | `lane-pin` before and after; T-LANE1–6 |
| a points failure shows as `cam.error` or stops the mask | T-LANE9 |

## Open
- ⚠️ Assumption, needs confirmation: headless Chrome on the M4 keeps the fake camera at its rate while the machine is idle. The S0.1 smoke run reported frame p50 / p95 50 / 117 ms under agent load (STATE HEAD L12), so every rate rule here is relative, never absolute.
