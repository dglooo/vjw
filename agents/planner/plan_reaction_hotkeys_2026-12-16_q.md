# Plan — reaction hotkeys, part q: dispatch order, tracking locks, gate record

Part of `plan_reaction_hotkeys_2026-12-16.md`.

## Dispatch order
```
S0.1 → S0.2 → S0.3 → CP0 (the lead fills the record, part _f2)
S1.1 → S1.2 → CP1 (N5 reruns)
S2.1 → S2.2 → S2.2b ; S2.3 → S2.4 ; S2.5 ; S2.6 → CP2
        wait: tracking S4.1, S4.3, S4.4 merged
S3.1 → S3.2 → S3.3 → S3.4 → CP3 (first visible slice; the user's M-RK1…3 can start)
        wait: tracking S5.3 merged, or not yet dispatched
S4.1 → S4.2 → S4.3 → CP4 → coverage (test-architect) → AV QA (tester)
        wait: tracking CP5
S5.1 → CP5            S5.2 only on the user's M-RK1 answer
```
- One step per coder, one merge at a time. This lane is one of the lead's two.
- S2.3 needs S2.2. S2.2b needs S2.2 and S1.2. S2.5 and S2.6 need S2.1 only.
- S1.1 may run before CP0 if the runner file is locked (part `_f2`).

## Tracking locks (one lane per file; design `_response_l` §R8)
Tracking steps still open at plan time: S3.4, [S3.5], S4.1–S4.4, S5.1–S5.3, [S5.4]. `[…]` = a conditional or optional step. Their file lists: tracking plan `_j`:32, `_j2`:7, `_k`:6, `_k`:21, `_l`:6, `_l`:19, `_m`:6, `_m`:14, `_m`:23, `_m`:37; lead edits L11 and L12 in `_o`:59-60.

| file | this plan's steps | tracking steps on it | rule |
|---|---|---|---|
| `web/scripts/overlay-runner.mjs` | S0.1, S0.2, S0.3, S4.1, S4.2, S4.3, S5.1, [S5.2] | S3.4, S5.3 | never open together; the later step starts from the earlier merge |
| `camera/overlay.ts` | S0.3, S1.1 | none | this lane only, in sequence |
| `camera/points.ts` | S1.2 | [S3.5], [S5.4], and S4.4 if L12 touches it (RG8) | S1.2 between two of them |
| `camera/camera.ts` | S3.1 | S4.1, S4.3, [S3.5 rung 2] | S3.1 after all of them |
| `app.ts` | S3.1, S3.2, S3.3, S3.4 | S4.4 | S3.1 after S4.4 |
| `store.ts`, `ui/Overlay.tsx` | S3.4 | S4.1 | S3.4 after S4.1 |
| `midi.ts`, `gl/post.ts`, `ui/bar.ts`, `lightGate.ts`, `reactions.ts` and their tests | S1.1, S1.2, S2.x, S3.2, [S5.2] | none | free |

## Gate record
The lead fills this table. UNKNOWN is never PASS. A PASS needs runner evidence: commit SHA, command, exit code.

| stage | status | reviewer | evidence | waiver |
|---|---|---|---|---|
| S2 skeptic (recheck, N1–N5) | PASS (findings N1–N5 folded into the plan) | architecture-skeptic | `agents/architecture-skeptic/skeptic_reaction_hotkeys_2026-12-16_recheck.md` + `_b`, `_c` | |
| S3 spike + user | N/A (non-visual) | lead | non-visual epic: no spike is planned (spec TL;DR) | |
| S4 coverage (plan ↔ matrix) | PASS | test-architect | `agents/test-architect/coverage_reaction_hotkeys_2026-12-16.md` (55/55 mapped, GAPS 9 closed by lead edits K1–K9, part `_s`) | |
| CP0 measurements + meter G | PASS | lead | 1dc1273: GATES 0/0/0 (1342); selftest 0; smoke 0; overlay-8hz 0 (g.g1 true, minGap .583, overlaySource started); overlay-8hz --control 0 (gCaught); m-rg1 0, m-rg5 0, m-rg6 0, m-rg1 --every 1.3 0 (`scratchpad/overlay-runner/hotkeys-cp0/`); CP0 record filled (part `_f2`); tag `hotkeys-cp0` | M-RG1 row 3 ("still ≥ 4 at 1.3 s → designer") not taken: the residual is the scenes' own light (sw ≤ own at 1.3 s), the design's own-light branch → hardening (part `_f2` § CP0 decision) |
| CP1 gate + N5 reruns | PASS | lead | 46f5a74: GATES 0/0/0 (1351 tests, `tsc -b --force`); N5 reruns on 7bc2a76 (S1.1 merge): overlay-8hz, overlay-8hz-off, overlay-survive, pin, each ± `--control`, all exit 0 (`scratchpad/overlay-runner/hotkeys-cp1/`); tag `hotkeys-cp1` | cmd 2: `points.test.ts` differs from 1dc1273 only by tracking S4.4's L12 test (04883db, authorised by tracking plan `_o` L12, not a hotkeys commit); T-PT-REG holds for every hotkeys commit (S1.2 diff vs dev empty) |
| CP2 core, F-OFF | PASS | lead | 5cda936: GATES 0/0/0 (1403 tests, `tsc -b --force`); `git diff --stat hotkeys-cp1 -- donor.test.ts overlay.test.ts points.test.ts` prints nothing; T-OFF1 RED output in the S2.5 report (`expected [ +0 ] to deeply equal [ +0, 0.833… ]`, exit 1 before the fix); tag `hotkeys-cp2` | |
| CP3 wired + N5 reruns | PASS | lead | 932ed2f: GATES 0/0/0 (1406 tests); PA2 `donor.test.ts` unedited since `hotkeys-cp2`; T-OV7 unedited (midi.test.ts: only the import line widened, tests appended after it); smoke, pin, pin --control, overlay-8hz ± control, overlay-8hz-off ± control, overlay-survive ± control all exit 0 (`scratchpad/overlay-runner/hotkeys-cp3/`); tag `hotkeys-cp3` | |
| CP4 hard rows | PASS | lead | daee248 (web = 1341004), idle machine: selftest, smoke; react-8hz ×3 (maxSteps 0, minGap .5) + control (minGap .10); react-8hz-sum ×3 (minGap .50–.58, overlaySource started) + control (.133); react-8hz-level (myoplasm) ×3 (maxSteps 2) + control (8); react-4pad; react-reach + control; react-keys + control; analyser-8hz ×3 (maxSteps 4 = own, K10) + control; pin + control — all 25 exit 0 (`scratchpad/overlay-runner/hotkeys-cp4/`); tag `hotkeys-cp4` | analyser-8hz ruleA judged per K10 (≤ max(3, own)), passes at equality |
| Built coverage (tree ↔ matrix) | GAPS | test-architect | `agents/test-architect/coverage_reaction_hotkeys_2026-12-17_built.md` (50/55 mapped, 237/237 Vitest at 0f80e7d) | K1 + K2 (part `_s`) were missing from the S4.2 brief (lead miss): `react-keys` lacks the editorKey/editorBack controls and the chip check. CP4 `react-keys` is PASS for its built checks only; fix step S4.2b (after S5.1, same file) closes it. T-RK2d bad input → the `prev`-forget mutant (the flashGate unit tests catch the cap) |
| S4.2b `react-keys` K1 + K2 | PASS | lead | 758cde4 (S4.2b = 66c110d, Sonnet): gates 1406/1406; `react-keys` exit 0 (11 checks incl. `chip`) + 4 controls via `--mutant` (editorOn, editorKey, editorBack, chip) exit 0, each caught (`scratchpad/overlay-runner/hotkeys-s42b-lead/`) | closes the built-coverage K1 + K2 gaps; editorBack mutant is a latch (drift note, part `_s` K1) |
| CP5 `points-sum` | PASS | lead | 42bee04 (S5.1 = 404afe1, Sonnet): gates 1406/1406; `points-sum` ×3 exit 0 (maxSteps 3 = the 0.5 s gap bound, minGap .5, g1/g2/g3/reached true, 0 errors) + `--control` exit 0 (gCaught, minGap .017) (`scratchpad/overlay-runner/hotkeys-cp5/`); tag `hotkeys-cp5` | frame time reported only: p95 33.4 ms with points on (G7) |
| S6 gates | PASS | lead | 758cde4: `npm run lint` 0, `tsc -b --force` 0, `vitest run --maxWorkers=4` 1406/1406 | |
| S6 AV QA | PASS (automated scope) | tester | `agents/tester/avqa_reaction_hotkeys_2026-12-17.md` (14 PASS / 1 FAIL waived / 4 UNKNOWN; 1406/1406 re-run at 82a1303) | M-RG1 waived (CP0, hardening); T-RK2d bad input waived (flashGate unit tests + T-OFF1, hardening); matrix text I-3..I-6 accepted |
| S7 user: M-RK1, M-RK2, M-RK3 | UNKNOWN | the user | | S5.2 (T-LG1b) only if M-RK1 says late |
| S7 user (M-RK1, M-RK2, M-RK3; no stills) | UNKNOWN | the user | part `_d` | |

With the record the lead also notes: `react-8hz-level` = built / no scene (M-RG5); D13 = stays / lever (M-RG6); M-RG1 = none / HOLD.
