# Design response: camera point tracking · rev 2 (skeptic C1–C12)

## TL;DR
- All 12 findings are accepted. C7 follows the lead's call. C9 takes the zero-code option. No reject.
- **C1:** a landmark task owns a WebGL2 context and uploads every frame, on either delegate. Rev 2: one own canvas per task, a poll before each run, and a lost context fails the points lane only. Spike rule S-R1 measures mask fps and picture fps, points off / on (parts `_c`, `_j`).
- **C2:** the lane life is private state inside `camera.ts`; a node test before the move cannot pin ALIGN and runs through swallowed GL errors. Guard order: runner row `lane-pin` on the unmoved code, then pure `camera/lane.ts` with T-LANE1–9, then the points lane (parts `_d`, `_e`).
- **C3:** I-PT1 rev 2 is the I-OV1 pattern. `on` moves only in whole 0.2 s ramps, and one gate keeps ramp starts ≥ 0.5 s apart for all slots. A partial swing cannot exist. Checks that can fail: T-PT1 with its control, runner row `points-sweep --control` (parts `_f`, `_g`).
- **User decision 2026-12-16:** the points ship OFF behind one app-wide switch (part `_i`). S7 is the user's own check, later.
- **Recommendation unchanged: Variant B.** The D2 spike runs before the plan (part `_j`).

## Freshness
2026-12-16 · source_commit 6949e5f (dev) · brief `design_camera_tracking_2026-12-16_response`.
- Read: `agents/STATE.md` HEAD; the skeptic's five files; design main + `_b`…`_k`; overlay response main, `_c`, `_d`, `_e`.
- Narrow code reads: `camera/camera.ts:190-419`, `:476-515`; `camera/host.ts`; `camera/users.ts`; `camera/segment.worker.ts:104-143`, `:218-267`; `bind.ts:84-113`, `:155-191`; `library.ts:58-81`, `:200-213`; `scripts/overlay-runner.mjs:26-69`, `:109-345`.
- Greps: `new OffscreenCanvas(1,1)` in `vision_bundle.mjs` (used only when no canvas is given); the exports `camMask`, `camStat`, `camHost`; `__cam` (`app.ts:412`); `DOM` and the imports of `camera.ts`; test files that import `camera.ts` (0).
- Nothing was run. No number in this response is measured.

## Parts
| file | content |
|---|---|
| this file | TL;DR, Freshness, `## Skeptic response` C1–C3 |
| `_response_b.md` | `## Skeptic response` C4–C12; the user decision |
| `_response_c.md` | §R1 contexts and GPU work on the CPU delegate (C1) |
| `_response_d.md` | §R2 guard order, runner row `lane-pin` (C2) |
| `_response_e.md` | §R2 the pure lane module, node tests (C2) |
| `_response_f.md` | §R3 rule I-PT1 rev 2: rule, bound, state (C3) |
| `_response_g.md` | §R3 costs, rejected rules, tests (C3) |
| `_response_h.md` | §R4 small contract changes (C5, C6, C9–C11, §2 items) |
| `_response_i.md` | §R5 the points switch; rev 2 marks |
| `_response_j.md` | the D2 spike: measurements and rules |
| `_response_k.md` | Recommendation, Decision needed, gaps |

## Skeptic response
| ID | answer | change to the design | test ID or spike rule |
|---|---|---|---|
| C1 HIGH | accept | §R1. The rows of `_b` P2, `_e`, `_f`, `_g`, `_h`, `_j` are corrected. Each landmark task gets its own `OffscreenCanvas` on both delegates. The worker polls each context before a run. A lost one fails the points lane only: terminate, respawn by `retryAt`. "The mask period stays 28 ms" is no longer claimed; it is measured | spike S-R0, S-R1, S-R4; runner row `points-rate` |
| C2 HIGH | accept | §R2. Guard 1: runner row `lane-pin` in `web/scripts/overlay-runner.mjs`, run on the unmoved code. Guard 2: the move alone, into pure `camera/lane.ts`, with node tests. The points lane comes after both. The two named regressions become T-LANE7 and T-LANE8 | `lane-pin`; T-LANE1–9 |
| C3 HIGH | accept | §R3. Whole ramps only; one shared gate (`GAP` 0.5 s); `want` debounced in runs. A loss in `Rising`: the ramp ends at 1, then the fall waits for the gate. `hands` = min(1, L + R). P5's diagram, P10.2 and P10.4 are replaced | T-PT1, T-PT1c, `points-sweep` + `--control`, one selftest series |
