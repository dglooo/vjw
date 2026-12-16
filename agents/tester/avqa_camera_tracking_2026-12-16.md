# AV QA: camera point tracking (face + hands) (S6)

## TL;DR
- Verdict **UNKNOWN** (not PASS): 27 PASS, 0 FAIL, 7 UNKNOWN (the user's S7 check is one of them; P-L1 is optional and not counted).
- Every measured row passes on recorded evidence. The tester recomputed three judgements from raw data: points-sweep maxSteps 2/2/2/2 (control 4), points-rate sr1, lane-pin nearBase +10.1 %.
- Blocked by one HIGH gap: plan `_o` L1 (coverage G1), the `points-rate --control` that must make `sr1` / `lossAlone` fail, was never built.
- MED gaps: G3 (model-fetch count in `points-off`) and G6 (P-CL1, the caller side of the claim and the hysteresis). LOW: G7 (claim release on dispose), G10 (`overlay-ctx` with the switch on).
- No contradiction of a frozen contract was found.

## Freshness
- 2026-12-16. Report HEAD 45d6860; web tree = 08e544f = 63a8da5 (`git diff --stat 08e544f 63a8da5 -- web/` is empty).
- The `tester` agent (Haiku 5.5) wrote the content. The lead saved it here, because the agent's harness does not allow report files.
- Tester runs: `npm test` 107 files, 1352/1352; the 8 epic test files 216/216. Lint and typecheck: lead record only (0/0/0 on 08e544f).

## §1 Results
| ID | Status | Evidence | Note |
|---|---|---|---|
| lane-pin (nearBase) | PASS | `scratchpad/overlay-runner/tracking-cp45/lane-pin-2.log` | 25.1 vs the recaptured base 22.8 (38dc1c8): +10.1 % mask, +9.8 % picture. +1.8 % vs the old base 24.65. The first run (29.05, +17.8 %) is superseded |
| lane-pin --control | PASS | `tracking-cp45/lane-pin--control.log` | caught, dead.more 77 |
| T-LANE1–9 | PASS | vitest lane.test.ts, host.test.ts | |
| points-rate sr0 | PASS | `tracking-cp45/points-rate-2.log` | no void arm |
| points-rate sr1 (recomputed) | PASS | `points-rate-2.log` arms | on arm 2: 20.98 vs neighbours 20.60 / 19.71 (mean 20.155, tol 1.008, Δ +0.83); on arm 4: 21.72 vs 19.71 / 23.38 (mean 21.545, tol 1.08, Δ +0.18). Thin margin |
| points-rate lossAlone | PASS | `points-rate-2.log` | "points context lost: hands", maskHosts 0, moreHosts 1, camError null |
| points-rate idleAfterStop | PASS | `points-rate-2.log` | 21.2 ms ≤ 1000 |
| **points-rate --control (L1 / G1 HIGH)** | UNKNOWN | none: `web/scripts/overlay-runner.mjs:2124` has no control | ISSUE-1 |
| **lossAlone --control (G1 HIGH)** | UNKNOWN | none | ISSUE-1 |
| P-WK1, T-PT-SW, P-US1, T-PT1, T-PT1c, T-PT5, P-N1, P-GAP, P-SL1, P-EU1, T-PT11, P-SRC1, P-ANC1, T-PT12, P-RB1, T-PT6, T-PT9 (incl. L12), P-GRP1, T-PT10, T-PT-LIB, P-TOY1, P-CH1 | PASS | vitest (segment.worker, users, points, bind, library, toy) | P-GRP1: the 15 ids by name rest on the coverage test |
| **P-CL1 (G6)** | UNKNOWN | no test named P-CL1 in web/src | ISSUE-3 |
| points-sweep (recomputed) | PASS | `s53/points-sweep/samples.json` (f0ae5c8) | maxSteps 2/2/2/2 (≤ 3); guard 0.455 ≥ 0.36. CP5 run on 63a8da5: PASS, maxSteps 2 (runner JSON only) |
| points-sweep --control (recomputed) | PASS | `s53/points-sweep/samples.control.json` | maxSteps 4, 29 windows > 3 |
| points-off, --control | PASS | `tracking-cp45/points-off*.log` | hosts 0 / 1 |
| **points-off model-fetch count (G3 MED)** | UNKNOWN | runner :1866–1874 checks held / noHost only | ISSUE-2. Proxy: hosts 0; model URLs only at `segment.worker.ts:89` |
| **claim release on dispose (G7 LOW)** | UNKNOWN | not checked | ISSUE-4 |
| selftest, smoke, pin | PASS | `tracking-cp45/` | pin: 5 stable |
| **overlay-ctx with the switch on (G10 LOW)** | UNKNOWN | none | ISSUE-4 |
| gates | PASS | lead record 0/0/0; tester `npm test` 1352/1352 | |
| S7 the user | UNKNOWN | by design | |

## §2 Issues
- **ISSUE-1 · HIGH · missing control (G1 / L1).** The runner registry has `'points-rate': { run: pointsRate, browser: true, fixture: tracking }` with no control, so `sr1` and `lossAlone` are not shown to discriminate.
- **ISSUE-2 · MED · model fetch not counted (G3).** `points-off` records only `hosts`. Count requests for `hand_landmarker.task` / `face_landmarker.task` while off: must be 0.
- **ISSUE-3 · MED · P-CL1 absent (G6).** No test for: an audio binding → h 0, a points binding → h .1, the claim OR across bindings, a rebind.
- **ISSUE-4 · LOW · G7 and G10 not run.**
- **ISSUE-5 · INFO · provenance.** The raw sweep series come from f0ae5c8, not 63a8da5 (no code change between them). The lane-pin base 38dc1c8 → 63a8da5 spans 34 web files (the hotkeys epic included).
- **INFO · reruns.** lane-pin FAIL → base recapture → PASS (recapture pre-declared, plan `_e`:54; the rerun also passes against the old base). points-rate void (neighbours 16.98 / 24.34, spread 36 % > 30 %) → rerun PASS, per the pre-declared rule.
- Not re-reported (known debt, `agents/hardening.md`): the face slot on small faces; the 8 vs3 scenes' own light.
- Contract checks, no contradiction: points OFF by default (`store.ts:74`); no host while off; the points-sweep flash rule holds, its control caught; L11, L12, L14 are in the code.

## Lead decisions
- ISSUE-1 is confirmed: L1 was a binding lead edit on step S3.4 and the S3.4 / S3.4b dispatches did not carry it (the lead's miss). Fix step **S6.1** (one coder): `points-rate --control` (sr1 and lossAlone), the G3 fetch count in `points-off`, P-CL1 (G6), the G7 release check; G10 `overlay-ctx` with the switch on. Then the lead reruns the affected rows and asks the tester for a re-verdict.
- ISSUE-5: recorded; no action.

## Re-verdict after S6.1 (2026-12-17)
- Verdict **PASS** for S6: 33 PASS, 0 FAIL, 1 UNKNOWN (S7, the user's check, by design). The 27 earlier PASS rows stand.
- Evidence: lead runs on 2ce4981, `scratchpad/overlay-runner/tracking-s61-lead/`. HEAD ec156f6 differs from 2ce4981 only by `web/src/lightGate.test.ts`.
- ISSUE-1 closed: `points-rate` sr1 recomputed (on arm 2: 28.87 vs mean 29.595, floor 28.115 → holds; on arm 4: 26.5 vs mean 25.755 → holds, spread 28.8 % just under the 30 % void line); `points-rate --control` sr1 fails on both on arms (14.75, 14.1) and lossAlone reads maskHosts 1 → both caught, mutant texts found.
- ISSUE-2 closed: `points-off` models 0 / control models 2. ISSUE-3 closed: P-CL1 in `web/src/gl/live.test.ts`; 4 hand mutants of `live.ts` each fail it (tester's /tmp run). ISSUE-4 closed: G7 (dispose → `need()` 0) in P-CL1; G10 `overlay-ctx-points` exit 0 (the "points" check is the switch flag only, per plan).
- Notes, no verdict change: sr1 rests on arm 2 alone when arm 4 is read against the minimum (33.7 %); one main `points-rate` run (a second run is advisable, not required).
