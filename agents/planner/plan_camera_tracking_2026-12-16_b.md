# Plan: camera point tracking · part b: planner picks, research gaps, order

## Planner picks (each is the lead's to flip)
| # | pick | why |
|---|---|---|
| PP1 | S0.0 runs in the spike worktree as it is. No port first | row `pts-rate` drives spike-only product code (`fam`, `delegate`, `faceEvery`, the raw log). `dev` has none of it. The permanent row is `points-rate` (S3.4). Keep the branch and the worktree until S3.4 merges |
| PP2 | the two `.task` files are NOT in git. `scripts/models.mjs` downloads them at postinstall (design `_b` P2). The page fetches them same-origin, only at a points worker's init | the pose-lite pattern; `public/models/*` is git-ignored. With the switch off the files are never fetched. ⚠️ Assumption, needs confirmation: no deploy path needs them without postinstall. The other way is the multiclass pattern: commit 11.6 MB + two `manifest.json` rows |
| PP3 | N1 tie-break: when slots wait in both directions at a gate opening, the falling slots start; the rising slots wait for the next opening | the lead's pick names no order. Least state. A rise waits ≤ 2 more openings. ⚠️ Needs confirmation |
| PP4 | `lane-pin --control` = mutant `RETRY_MS` 5000 → 100 in `camera/host.ts`; check `dead` must fail | the pick names no mutant. `host.ts` does not move, so the control is the same before and after the move. ALIGN stays pinned by `host.test.ts` + T-LANE7 (recheck C2 note) |
| PP5 | `lane-pin --capture` writes `lane-pin.base.json`; a plain run adds check `nearBase` | the `pin` row's pattern. The "within 1 fps of the baseline tree" verdict is then the runner's |
| PP6 | the two edge lists travel in the points worker's `ready` message | the page bundle never imports `tasks-vision`, so nothing loads while the switch is off |
| PP7 | type `PointsMsg` lives in `camera/points.ts`; the worker imports the type | the pure core (CP2) lands before the worker (CP3) |
| PP8 | CPU delegate only; no GPU branch. No page filter on the face. One Euro β 0.1 per px/s, run in frame pixels. No L/R swap | spike S-R3, M6, M7 |
| PP9 | one points worker loads both tasks | spike: S-R2 not triggered. Lever L5 is not built |
| PP10 | the move is two steps: S1.1 the pure module + tests, S1.2 the rewire of `camera.ts` | each fits one session. `lane-pin` judges S1.2 |
| PP11 | row `points-off` lands in CP5 | it needs the test toy and the store switch |
| PP12 | row `points-rate` gains a loss arm (`glloss@30` in the points worker) | §R1 "Lost context" has no permanent test ID in rev 2. Port of spike row `pts-loss` |
| PP13 | the test toy is `web/scripts/points-toy.json`, in git | gap G15. `scratchpad/` is disposable; the user imports this file for S7 |
| PP14 | lever L1 is optional step S5.4 | spike TL;DR: "Lever L1 is needed" for fast hands. Design `_d` names it "not built". ⚠️ The lead confirms scope |

## Research gaps
| ID | missing fact | blocks | closes |
|---|---|---|---|
| RG1 | the download URLs of `hand_landmarker.task` and `face_landmarker.task` (not in the inputs) | S3.1's `models.mjs` rows | S3.1: the official pages [H], [F] (`research_camera_point_tracking_2026-12-16.md:47`). Proof: the byte size equals the file now in `web/public/models/` |
| RG2 | no test matrix file (`agents/test-architect/*tracking*`: none) | nothing | IDs = rev 2's + `P-`. The S4 coverage pass may renumber |
| RG3 | the file lists of the overlay epic's open steps (S2.4 running; CP3) | dispatch order | the lead reads them before each step on a shared file |
| RG4 | the fingertip indices of the hand model (gap G6) | S2.4 | S2.4 reads [H]. ⚠️ Expected 4, 8, 12, 16, 20 |
| RG5 | the JSON of a standalone toy scene | S5.2 | S5.2 exports one from the app, or reads `doc.ts` |

No gap stops the plan.

## Order against the overlay epic (in flight)
- Shared files: `web/scripts/overlay-runner.mjs` (S0.1, S3.4, S5.3), `camera/camera.ts` (S1.2, S3.3, S4.1, S4.3), `gl/live.ts` (S4.3, S4.4), `app.ts` (S3.3, S4.4), `store.ts` + `ui/Overlay.tsx` (S4.1).
- Rule: no step on a shared file starts while an overlay step on that file is open. Merges go one at a time.
- S0.0 needs the whole machine: no agent runs beside it.
- S2.1–S2.6 share no file with S0.1, S1.1, S1.2. They can run as the second lane (2 agents at most). S2.2–S2.5 all edit `points.ts`: one after the other.
