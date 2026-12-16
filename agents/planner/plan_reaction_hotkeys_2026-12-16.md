# Plan — live reaction hotkeys + MIDI (Variant A rev 2)

## TL;DR
- 19 coder steps, 1 deferred row step (S5.1 `points-sum`), 1 conditional step (S5.2 GAP 0.4). Six checkpoints, CP0–CP5.
- Order: S0 measures today's code and builds meter G → the shared gate I-LG1 → `reactions.ts` (pure) → the `app.ts` wiring → the hard runner rows.
- CP3 is the first user-visible slice. The wiring waits for tracking S4.1, S4.3 and S4.4 (file locks, part `_q`).
- Each of the 55 matrix entries, plus T-DOC1, has one home (part `_p`). N1–N5 are built in (part `_o`).
- Before the first dispatch the lead confirms 12 plan choices and reads 12 matrix notes (part `_r`).

## Freshness
- 2026-12-16, planner. Source commit `6796d10` (branch `dev`), read from the working tree.
- The tree differs from the brief in one fact: tracking S3.3 is merged (`camera/camera.ts:436` holds `P.tick(pts, now / 1000)`; tracking plan `_j`:5 reads `[x]`).
- Line numbers are this tree's. A coder finds a place by the quoted text, not by the number.
- Read beyond the brief's ranges, because the listed parts cite them: design `_c`, `_d`:5-35, `_k`:26-54, `_response_f`, `_response_g`, `_response_m`:1-36. Code anchors were checked by grep (list: part `_r`).

## Chosen variant
- Variant A rev 2: `agents/system-designer/design_reaction_hotkeys_2026-12-16.md` + `_b`…`_k`; rev 2 = `_response_c`…`_response_m`.
- Chosen by the lead on 2026-12-16 (`agents/STATE.md` HEAD, "LEAD PICK 2026-12-16: Variant A rev 2"): D13 yes (with N4), D14 yes (with the N3 fix), D15 S0 first, D4 in, D11 in (I-LG1), D12 dropped, GAP 0.5 s. N1–N5 bind the plan.
- Spec: `thoughts/spec_reaction_hotkeys.md` (R1–R7). Matrix: `agents/test-architect/matrix_reaction_hotkeys_2026-12-16.md` §2.

## Parts
A pointer to part `_x` also covers its continuation `_x2`.

| part | content |
|---|---|
| `_b` | `## Checkpoints`: CP0, CP1 |
| `_c` | CP2, CP3 |
| `_d` | CP4, CP5; the user's checks |
| `_e`, `_e2` | `## Steps`: S0.1 (M-RG1); S0.2 (M-RG5, M-RG6, scene picks) |
| `_f`, `_f2` | S0.3 (meter G, N1, row skeleton); the CP0 record and decision table |
| `_g`, `_g2` | S1.1 (`lightGate.ts`, the overlay's argument); S1.2 (the points' argument) |
| `_h`, `_h2` | S2.1 (table, ramps); S2.2 (pick, editing, Off, key A), S2.2b (T-LG1) |
| `_i`, `_i2` | S2.3 (`apply`, `vs3`); S2.4 (`frame()`, reach contracts) |
| `_j` | S2.5 (F-OFF), S2.6 (chip text) |
| `_k`, `_k2` | S3.1 (the record in the app); S3.2 (keys, funnel 1, MIDI) |
| `_l` | S3.3 (funnel 2, `frame()`, key A), S3.4 (chip wiring) |
| `_m`, `_m2` | S4.1 (R2 rows); S4.2 (reach, keys), S4.3 (analyser) |
| `_n` | S5.1 (deferred), S5.2 (conditional) |
| `_o` | `## Acceptance mapping`: R1–R7, N1–N5, C7–C10, D-rules |
| `_p` | matrix entry → home |
| `_q` | dispatch order, tracking locks, `## Gate record` |
| `_r`, `_r2` | plan choices, research gaps, checked facts; matrix notes, hardening lines |
| `_s` | lead edits K1–K9 after S4 coverage (binding); coverage §5 A–H bind the matrix |

## Words used in every step
- **GATES** = `cd web && npm run lint && npm run typecheck && npm test`.
- **RUN `<row>`** = `cd web && node scripts/overlay-runner.mjs <row>`. Exit 0 PASS, 1 FAIL, 2 BLOCKED, 3 UNKNOWN. With `--control`: 0 = the mutant is caught.
- **×3** = the lead runs the row three times. PASS needs exit 0 three times (matrix: "3 of 3 runs").
- **LOCK** = the tracking steps (`plan_camera_tracking_2026-12-16`) that edit the same file. A step is dispatched only when none of them is open, from a tree that holds their merges.
- **Meter L** = `maxSteps` ≤ 3 on the stage luma. **Meter G** = exact run starts (S0.3).
- Frame time is reported in each row's JSON and in each coder report. It is never a gate.
- Each coder runs graphify before Read / Grep. Each report lists the matrix `bad_input` mutants it tried: caught n of n.
- A step that leaves the plan ends with `**Changed during implementation:** <what and why>`.
- New npm deps: none in any step. Donor code: none in any step.
