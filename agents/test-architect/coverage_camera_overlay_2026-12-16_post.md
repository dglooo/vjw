# Coverage post-CP3: camera overlay (31 matrix IDs)

## TL;DR
- 31 IDs: 24 MAPPED, 7 DRIFTED, 0 MISSING. Each ID has a test, a runner row or a lead/user step. No result is certified here.
- Drift: pin's exit convention, fixtures and patched rows (T-OV-8HZ, T-VIS1/2), and stale matrix text.
- Not in matrix: T-OV9, D4, row `overlay-8hz-off` (GAP-4).
- Verdict: GAPS (6). GAP-1 and GAP-2 need a lead decision.

## Freshness
2026-12-16 · HEAD 5d6503f (STATE-only; CP3 code 1cc1216 / 34abc57). No dirty path under `web/` at read time. Read: matrix; coverage §3; plan `_b` 25-34; `_j` 1-68; `Changed during implementation` notes of `_e`…`_i`; runner `ROWS` 1372-1388 and row functions; test IDs by grep; `agents/hardening.md:119`; `git merge-base`. Not run: gates, runner rows.

## §3 Post-CP3 table
`camera/` = `web/src/camera/`; `runner` = `web/scripts/overlay-runner.mjs`.

| ID | Where now | Status | Note |
|---|---|---|---|
| T-OV1 | camera/overlay.test.ts:77 (E4 :83) | MAPPED | |
| T-OV2 | camera/overlay.test.ts:85 | MAPPED | |
| T-OV3 | camera/overlay.test.ts:89 | MAPPED | M1 draw count in P-SLOT1 :281 |
| T-OV3b | camera/overlay.test.ts:105 | MAPPED | E6 on stepSwitch |
| T-OV4 | camera/overlay.test.ts:111 | MAPPED | |
| T-OV4b | camera/overlay.test.ts:126 | MAPPED | E5 applied |
| T-OV5a | camera/overlay.test.ts:150 | MAPPED | M2 1.2 s bound |
| T-OV5b | runner `overlay-still-ai` :820, checks :890 | DRIFTED | asked ~300 ms after G, not "at once" (`_i` :15 (2)); E1 control present |
| T-OV5c | editor/Shader.test.ts:32, :36 | MAPPED | tests helper; wiring via T-OV5b control (`_h` :13) |
| T-OV5d | runner `overlay-G` :692, checks :719 | MAPPED | control exits 0 when caught (`_h` :48 (1)) |
| T-OV-8HZ | runner `overlay-8hz` (checks :408); SCENE :326 | DRIFTED | ⚡ never at cap: max 2 per 1 s (`_e` :37 (4)) |
| T-OV-KEYC | git 053448c; S1.1 ece8a0a is ancestor | MAPPED | check passes read-only; no lead record (GAP-5) |
| T-OV7 | midi.test.ts:165 | MAPPED | |
| T-OV7b | camera/overlay.test.ts:165 | MAPPED | |
| T-OV8 | camera/overlay.test.ts:158 | MAPPED | |
| T-OV6 | camera/overlay.test.ts:184 | MAPPED | |
| T-PIN1 | runner `pin` :553, control :572, checks :585 | DRIFTED | "33/33" dead; PIN = 9 ids; control exit 1 (GAP-2) |
| T-OFF1 | gl/engine.test.ts:87 | MAPPED | M13 snapshot before edit (`_f` :32) |
| T-PER1 | camera/overlay.test.ts:254 (4 cases), :259 | MAPPED | |
| T-FAIL1 | camera/overlay.test.ts:272 | MAPPED | GL log carried by T-OFF1 (accepted) |
| T-GATE1 | lead; CP3 record in `_j` | MAPPED | no record at HEAD 5d6503f |
| T-DOC1 | agents/hardening.md:119 | MAPPED | all 3 terms present; lead grep not recorded (GAP-5) |
| T-USER1 | user, S7 | MAPPED | manual |
| T-SURV1 | runner `overlay-survive` :595, control :626, checks :669 | DRIFTED | control = overlay off 1 frame after cut, not slot clear (`_b`, accepted) |
| T-CTX1 | runner `overlay-ctx` :730, backAt :757-770 | MAPPED | 2 s run (`_h` :48 (4)) |
| T-VIS1 | runner `overlay-still` :1138, check :1208 | DRIFTED | card patched: glow 0, line kept; shipped glow unmeasured (GAP-1) |
| T-VIS2 | runner `overlay-rows` :1075, checks :1126 | DRIFTED | rows patched flat: person off, line 0, glow 0 (`_i` :29 (2)) (GAP-1) |
| T-COST1 | runner `overlay-cost` :1236 | DRIFTED | "late" = governor.drops; camTick GL = `__cam.gpuMs` (GAP-6) |
| T-G1 | runner `overlay-g1` :1334, settled :1329 | MAPPED | ≥ half settled mean, as matrix |
| T-REC1 | runner `overlay-rec` :950, pre-check :962, checks :984 | MAPPED | M12 pre-check: BLOCKED above 8 |
| T-FAIL1b | runner `overlay-fail` :781, mutant :780 | MAPPED | M4 scene :326 |

Extras: T-OV9 camera/overlay.test.ts:214; D4 :72 (plan-local); row `overlay-8hz-off` runner :1378 (`_g` :57, hard gate).

## Gaps
- **GAP-1 (lead decision).** T-VIS1/T-VIS2 never measure the shipped glow or line outside the plate (`_i` :29 (5)). C9 holds for patched rows only. Fix: a shipped-look run with the reach allowance (new coder step), or debt in `agents/hardening.md`. Medium.
- **GAP-2 (lead; coder for runner).** `pin --control`: caught = exit 1 (runner :572, :585; map :1441). Other `--control` rows: caught = exit 0. A pin crash also exits 1, the ambiguity `_h` :48 (1) fixed for G. Unify or document. Medium.
- **GAP-3 (lead).** T-OV-8HZ: ⚡ never reaches cap; the exposure jump (:326) and control (max 8) carry the check. Fix matrix fixture text. Low.
- **GAP-4 (lead).** Not in matrix: T-OV9, D4, `overlay-8hz-off`. Add rows. Medium.
- **GAP-5 (lead).** T-OV-KEYC and T-DOC1 have no recorded run in `_j`. Lead runs, records SHA and exit. UNKNOWN until then.
- **GAP-6 (lead; test-architect amends matrix on request).** Stale text: T-PIN1 "33/33"; T-SURV1 mutant; T-OV5b "at once"; T-OV-8HZ fixture; §1 "no audio fixture" (M10); T-COST1 "late". Coverage G3 exit 1 and M7 exit 2 are superseded by `_h` :48 (1) and `_i` :44 (4): UNKNOWN = exit 3.

STATE entry: coverage post-CP3 written (`agents/test-architect/coverage_camera_overlay_2026-12-16_post.md`): 31 IDs, 24 MAPPED, 7 DRIFTED, 0 MISSING; GAPS 6 (GAP-1, GAP-2 lead decisions).
