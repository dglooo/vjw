# Coverage: camera point tracking (plan rev 2, Variant B)

## TL;DR
- Verdict: **GAPS (10)**. 2 HIGH (G1 `points-rate` has no control; G2 `points-off` lands only at CP5), 4 MED, 4 LOW. Not PASS.
- 16 requirement rows: 7 covered, 6 partly mapped, 2 missing (G7, G10), 1 manual (S7).
- Tests: 31 Vitest (+1 optional, P-L1); 4 new runner rows with 3 controls (`points-rate` has none, G1) plus the selftest series; 1 manual (S7 user check).
- S-R1 UNKNOWN does not block S0.1–S3.3. It must block the CP3 and CP4 tags. The FAIL routes are named (S3.5, lead, designer).

## Freshness
2026-12-16 · plan source_commit 7e15dd4 (dev, per brief).
- Read: plan main, parts `_b`–`_o`, `_j2`; designer response main, `_f`, `_g` :16–44, `_i`, `_j`; skeptic recheck + `_b`.
- Code facts: `web/scripts/overlay-runner.mjs` `mutant()` :243, `ROWS` :986; `web/src/camera/host.ts` :5 (`RETRY_MS = 5000`), :32 (`shows`); `camera/users.ts` (`use`, `count` only).
- Not yet in the tree: `camera/lane.ts`, `camera/points.ts`, `bind` points code. The tests here are specs.
- Not read in full: designer responses `_b`–`_e`, `_h`, `_k` (used through their summary tables).

## §1 Strategy
- Layers: Vitest unit for the pure modules (`users`, `lane`, `host.route`, `points`, `bind`, `library`, `toy`); runner browser rows on the fake camera (`lane-pin`, `points-rate`, `points-off`, `points-sweep`, selftest series); one manual row (S7).
- Clock: fake frame clock in Vitest (30 Hz and 15 Hz frames, 60 Hz render ticks). Browser rows: rates relative to a base or to the off arms, never a ms gate.
- Fixtures: `person.mjpeg` (lane-pin), `tracking.mjpeg` (CC0 clip, points rows), synthetic arm script (points-sweep). Fake camera only.
- Manual: the user's S7 check (switch on + `web/scripts/points-toy.json`). UNKNOWN until he reports.

## §2 Requirement mapping
| requirement | test IDs (step) | verdict | fail-able as written |
|---|---|---|---|
| points OFF: no lane / worker / fetch | T-PT-SW, P-US1 (S2.1); `points-off` + control (S5.3) | partly: the row lands at CP5 (G2); fetch not counted (G3) | yes for hosts; no for fetch |
| I-PT1 rev 2 bound | T-PT1, T-PT5, P-GAP (S2.2); T-PT1c control; `points-sweep` + `--control`; selftest series | covered | yes (GAP = 0 control; 3.3 Hz triangle series) |
| N1 one direction | P-N1 (S2.2); `points-sweep` | partly: exclusivity yes; the PP3 order untested (G4) | exclusivity yes |
| lost-context poll (S-R4) | `points-rate` `lossAlone` (S3.4); T-LANE9 (S3.2) | partly: no control (G1) | unproven |
| lane-pin before the move + control | `lane-pin`, `--control` (dead vs RETRY_MS 100), `nearBase` (S0.1) | covered | yes; the control hits the retry path only (see §4) |
| the Lane move | T-LANE1–6 (S1.1); T-LANE7 (`host.test.ts`, S3.2); T-LANE8–9 (S3.2) | covered | yes by rule; the mutant list is the coder's report |
| One Euro + hold, slots | P-SL1, P-EU1 (S2.3); P-SRC1, P-ANC1 (S2.4) | covered | yes |
| 15 sources, pinch / grip | T-PT11, P-SRC1, P-GRP1 (S2.4, S2.6) | partly: no literal 15 (G5) | yes for values |
| hysteresis C6 | T-PT6 + control (S2.6) | partly: caller side untested (G6) | yes at `level()` |
| analysis switch C9 | T-PT9 (S2.6) | covered | yes |
| playlist C10 | T-PT10, T-PT-LIB (S5.1) | partly: manual pick untested (G9) | yes |
| claims released on dispose | S4.4 check (3), once in a browser | missing as a row (G7) | no |
| texture + channel contract | T-PT12, P-CH1, P-TOY1; `points-sweep` guard | covered | yes |
| frame clock C5 | T-PT5 (S2.2) | covered | yes |
| page GL context loss | none (reload assumed) | missing (G10) | no |
| S7 user row | manual | manual-only | UNKNOWN until he reports |

## §3 Steps with no permanent test
- S0.0 (lead verdict from spike rows), S1.2 (judged by `lane-pin`), S3.1 model byte sizes (a one-off check), S3.3, S4.1, S4.3, S4.4 (browser checks once). Only S4.4 has a gap that matters (G6).

## §4 S-R1 and S-R4 handling (judged)
- **S0.0 UNKNOWN (void twice):** accepted for S0.1–S3.3, which do not read S-R1. Not accepted for the CP3 and CP4 tags: both stay open while S-R1 is UNKNOWN. Any waiver is a gate-record line by the lead.
- **S-R1 FAIL routes, all named:** S0.0 FAIL → `lad1..3` → first holding rung into `runBits` (S2.5) or S3.5. `points-rate` exit 1 on `sr1` → S3.5. No rung holds → BLOCKED → lead.
- **S-R4:** spike `pts-loss` exit 0 (M4 evidence, commit 18d7e99) plus the product `lossAlone` at CP3. FAIL route not named in S3.4 (G8).
- **lane-pin control** covers the RETRY path. The move's `upload()` frame rule and `RECYCLE` rely on the steady and recycle checks, with no control. Accepted; an optional second control is in §5.

## §5 Gaps and the exact plan edit
- **G1 HIGH, `points-rate` (S3.4) has no control.** `sr1` and `lossAlone` are the only S-R1 and S-R4 proof on the product lane. Edit: add `points-rate --control`: a mutant in `segment.worker.ts` adds per-run CPU load to the points arm, sized by the coder so `sr1` fails. The control exits 0 only when `sr1` fails. Add `lossAlone --control`: mutant removes the `isContextLost()` poll; `lossAlone` must fail.
- **G2 HIGH, `points-off` lands at CP5 (S5.3), but the switch exists from S4.1.** Between S4.1 and CP5 the default-off rule has no row. Edit: move `points-off` and its control into S4.1. The claim is made by `usePoints(3)` through the module, no toy; default storage; 10 s; `hosts` 0. The control sets `vjw.camPoints = '1'` and needs ≥ 1 host. The toy variant stays in S5.3.
- **G3 MED, model fetch is not counted.** Edit: `points-off` also records requests whose URL matches `hand_landmarker.task` or `face_landmarker.task`. Must be 0. The control must be ≥ 1.
- **G4 MED, PP3 (falls before rises) is not pinned.** P-N1 proves only that a rise and a fall never start together. Edit: add to P-N1: when a rise and a fall both wait at one opening, only the fall starts there and the rise starts at the next opening. Needs the lead's yes on PP3 first; if PP3 is rejected, the rule text changes and the test follows.
- **G5 MED, the 15 sources are not pinned by name.** P-GRP1 checks only that the groups cover `SOURCE_IDS`. Edit: P-GRP1 asserts the 15 ids literally (design `_c` P6 names), per group, and no other id in those groups.
- **G6 MED, caller side of C6 and of the claim OR.** `level()` is tested; the caller (`h` = .1 only for point sources, 0 for audio) and the bits OR over bindings are not. Edit: S4.4 moves both into named helpers in `bind.ts`. Add P-CL1 in `bind.test.ts`: audio source → `h` 0; `hands` source → .1; OR of two bindings; a rebind that changes bits returns the new bits. Control: all `h` forced to 0 → P-CL1 fails.
- **G7 LOW, claim release on dispose.** Only the one-time S4.4 check covers it; a leaked claim keeps the lane alive. Edit: add to `points-off` (S5.3): open the toy, close it, `__cam.idle()[1]` true within 1 s. Control: the release skipped → false.
- **G8 LOW, `points-rate` contract drift.** JSON keys `gpu` and `fakeCamera` are in the contract (part `_d`) but not defined in S3.4. The lossAlone FAIL route is unnamed. S-R2 (PP9's basis) has no gate-record line. Edit: define `fakeCamera` (the feed advances ≥ 1 fps in both arms) or drop both keys; name lossAlone FAIL → BLOCKED → designer; add an S-R2 line to the gate record.
- **G9 LOW, manual pick.** S5.1 says a manual pick still opens a points scene. Edit: T-PT10 adds that case (camera off, switch off; the scene opens).
- **G10 LOW, page GL loss with `cam.hands` / `cam.face`.** Edit: run `overlay-ctx` with the switch on at CP4, or the lead accepts the reload as the only path.

Judged, not gaps:
- No billed p95 ≤ 5 ms gate: frame time is reported (user rule, no-ms-gates).
- No 60 s autopilot late-frame run in the plan. The lead decides if it is a standing gate here. `smoke` is the only late check.
- Fingertip indices (RG4) are checked only by the CP4 demo. Accepted.
- Licence rows in `THIRD_PARTY.md`: manual review.
- "No overlay look claims points": review only. Accepted.

## §6 Verdict
**GAPS (10).** Edit the plan before each owning step is dispatched: G1 before S3.4; G2 and G3 before S4.1; G4 before S2.2 (needs the lead's yes on PP3); G5 and G6 before S2.6 and S4.4. G7–G10 as their steps come up. S0.1 is not blocked. The S4 coverage line stays UNKNOWN until G1, G2 and G4 are in the plan.

## §7 Counts
- Vitest: 31 + 1 optional (P-L1). Browser rows: `lane-pin`, `points-rate`, `points-off`, `points-sweep` (+ 3 controls) and the selftest series. Performance: `points-rate` fps arms (relative). Manual: S7 (1).
