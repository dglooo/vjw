## TL;DR
- Verdict: **GAPS (9)**: 4 MEDIUM, 5 LOW. All 55 matrix entries have exactly one home in the plan (part `_p`), plus T-DOC1 (plan-added). R1–R7 and N1–N5 each have a step test ID or a user/lead home.
- Accepted: all 12 `_r2` notes (§2). The `react-keys` defect is fixed by the planner's `editorOn` check. `editorKey` and `editorBack` now have no control (M-A).
- Open MEDIUM gaps: editor keys without a control (M-A); chip wiring has no check and no control (M-B); S5.2 conditional step has no own test ID and a partial rerun rule (M-C); R7 `pin` base capture has no owner (M-D).
- Matrix NOT amended in place: this role has no Edit tool and read-only Bash. §5 gives the exact amendments for the lead to apply.
- Not certified: no test was run. The S0 rows are absent at c93dad3 (0 matches in `web/scripts/overlay-runner.mjs`), so every browser row is BLOCKED until S0 merges.

## Freshness
- 2026-12-16, test-architect, coverage mode. Brief commit `c93dad3` (branch `dev`). Matrix read at `7eaf099`; plan read at `6796d10`. Both are ancestors of `c93dad3`; plan line anchors are at `6796d10`, so a coder finds places by quoted text.
- Inputs: matrix `agents/test-architect/matrix_reaction_hotkeys_2026-12-16.md` §2–§4; plan `agents/planner/plan_reaction_hotkeys_2026-12-16.md` and parts `_b`…`_r2` (grep and line ranges); spec `thoughts/spec_reaction_hotkeys.md` R1–R7; skeptic `agents/architecture-skeptic/skeptic_reaction_hotkeys_2026-12-16_recheck_b.md` N1–N5.
- The brief asked for one artifact. The role text says "append §3 Coverage to the matrix". I followed the brief: this file holds §3, and the matrix is not appended.
- Project gates not applied (lead to confirm, matrix G7): billed p95 ≤ 5 ms and 0 late frames. The user rule "frame time is reported, never a gate" (no-ms-gates) governs.

## §1 Verdict by requirement
| ID | verdict | proof (plan home) | gap |
|---|---|---|---|
| R1 | covered | T-RK1, T-RK1e, T-RK1m, T-RK12, T-RK12e (S2.3, S2.4); T-RK8, T-RK9; `react-reach` (S4.2) | L-B (T-RK12e fallback) |
| R2 | covered | T-RK2, T-RK2b, T-RK2c, T-RK2d, T-LG1–T-LG4, T-OFF1; `react-8hz`, `react-8hz-sum`, `react-8hz-level` (conditional), `react-4pad` (S4.1) | none; rows BLOCKED until S0 |
| R3 | covered | T-RK3 (S2.1); T-RK2b; `react-keys` Backquote (S4.2) | none |
| R4 | covered | T-RK4, T-RK4b, T-RK10 (S2.2); PA2 (lead); `analyser-8hz` (S4.3); `react-keys` (S4.2); M-RG1 (S0.1) | M-A (editor keys) |
| R5 | covered for code; real pad manual | T-RK5, T-RK5b (S3.2), T-MIDI-REG (lead), T-DOC1 (S3.2, plan-added); M-RK1, M-RK3 (user) | UNKNOWN until the user answers |
| R6 | covered | T-RK6, T-RK6b (S2.1), T-RK6c (S2.4), T-RK5b, T-RK11 (S2.6) | M-B (chip wiring) |
| R7 | partial | T-RK7 (S2.3), T-RK12 rest clause (S2.4), `pin` (lead) | M-D (no base capture owner) |
| N1 | covered | T-MG1 (S0.3); `overlaySource = started` in `react-8hz-sum` | none |
| N2 | covered | T-LG2b and T-LG1 random frames (S1.1, S2.2b) | L-A |
| N3 | covered | T-LG3b (S1.1) | none |
| N4 | covered | T-LG2c (S1.1); M-RG6 (S0.2) | L-C |
| N5 | covered | T-TC1, T-OV-REG, T-PT-REG (lead, S1.1, S1.2); `overlay-8hz`, `-off`, `-survive` reruns at CP1 and CP3 | none |
| C7 | covered | M-RK1 (user); T-LG1 floor 0.39 (S2.2b) | M-C (S5.2) |
| C8, C9, C10 | covered | T-RK1m; T-RK6c; T-RK4b | none |
| D4 | covered | T-RK12, T-RK12e | L-B |
| D5 | covered | T-RK4b; wiring S3.3 (no own ID, see §3) | none |
| D6 | covered | T-OFF1 (S2.5, RED first) | none |
| D7 | partial | T-RK11 (`bar.ts` text only) | M-B |
| D11, D13, D14 | covered | T-LG1, T-LG2, T-LG2b, T-LG3, T-LG3b, T-LG4; CP0 decision | L-C |
| D15 | process | S0 before CP0 (plan `_q` order) | none |
| §C3, rules 5 and 6 | covered | T-RK8, T-RK9, T-RK10; `editorOn` | M-A for `editorKey` |
| Spec "Keys" (editor blocks keys) | partial | `editorOn` (covered); `editorKey`, `editorBack` (no control) | M-A |
| Spec "Analyser keys" (today's switch path) | covered | S3.2 `settings.patch({ analyser })`; PA2 | none |

## §2 Answers to the planner's matrix notes (`_r2`)
1. **Accept.** `editorOn` is the check the control fails. `editorKey` and `editorBack` keep no control → M-A.
2. **Accept.** T-RK7 third clause = `boundStep` on sources after `apply` at rest is bit-equal to `boundStep` on untouched sources. A residue mutant fails it.
3. **Accept.** The T-LG3b mutant becomes: `turn()` takes its order from the argument array. The plan's `turn()` keeps its own order, so the test still fails that mutant.
4. **Accept.** M-RG1 and `analyser-8hz` use the stereo file, remade by S0.1 (`_e`:13). Matrix G2 closed for the plan.
5. **Accept.** From-texts are set in S4.x. A missing from-text is BLOCKED (exit 2), never PASS. Frozen anchors before S4: `RAMP = 0.2, GAP = 0.5`; `t - gate.last >= GAP`.
6. **Accept.** T-RK4h added as a conditional unit entry (only with HOLD in the CP0 record): after a vs3 commit, the next start comes ≥ 1.3 s later (`_h2`:21).
7. **Accept.** G-GATE threshold = the count the lead records by running the base suite before each merge step. The fixed 689 is stale; STATE line 14 gives 1340 (tracking gates line). The planner cites "tracking S3.2"; the line says S3.3. Immaterial.
8. **Accept.** T-DOC1 = the 8 `KEYS` labels, exact (`midi.test.ts`, S3.2). It checks labels, not a help document; the spec asks for none.
9. **Accept.** `gCaught`, `g1`, `g2` are checks inside the overlay rows, added in S0.3.
10. **Accept.** T-RK2b home = S2.2 (plan `_p` row 8).
11. **Accept.** "×3" = the lead runs the row three times at CP4, each exit 0.
12. **Accept.** `react-8hz-level` control is judged on meter L (≥ 4 steps in ≥ 1 of 3 runs), as the matrix already says.

## §3 Coverage: matrix entries and plan steps
- **Matrix entries:** 55 checked once against `_p` rows 1–55, in matrix order. All 55 map to one home. Counts: 30 unit, 7 contract, 15 browser (3 measurements, 3 regressions, 1 deferred), 3 manual. Nine lead homes (PA2, pin, T-TC1, T-MIDI-REG, T-PT-REG, overlay-8hz, -off, -survive, G-GATE), three user homes (M-RK1, M-RK2, M-RK3).
- **Plan steps: 21 coder steps (S0.1–S5.2).** Test IDs per step are in `_p`. Steps without their own test ID: **S3.1, S3.3** (wiring; proven at runtime by S4 rows, L-A), **S3.4** (chip, M-B), **S5.2** (conditional, M-C). S5.1 has `points-sum` (deferred, L-D).
- **Plan-added IDs:** T-DOC1 (S3.2), T-RK4h (S2.2, conditional), checks `editorOn`, `editorBack`, `editorKey`, `g1`, `g2`, `gCaught`. The `chip` check is missing (M-B).
- **Owner mismatch (accepted):** the matrix lists the lead as owner of M-RG1, M-RG5, M-RG6 and points-sum. The plan gives the rows to coder steps S0.1, S0.2 and S5.1; the lead runs them. The matrix's owner column reads "writes it; the lead runs it", so the plan's reading is consistent.
- **Status, not gaps:** no S0 row exists at c93dad3 (`overlay-runner.mjs` has 0 matches for the new row names); `web/src/reactions.ts` and `web/src/lightGate.ts` do not exist yet. Expected before S0 and S1.1.
- **Project rules:** lint, typecheck, Vitest (G-GATE). Flash ≤ 3/s (T-RK2d, `react-8hz-sum` meter L). Frame time reported, not gated (G7). Not applicable (matrix §1): kick/snare discrimination, silence, tempo, binding r, shader compile, GPU loss, frozen-pair identity beyond `pin`.

## §4 Gaps
| ID | sev | gap | evidence | owner |
|---|---|---|---|---|
| M-A | MEDIUM | `editorKey` (Digit1 on editor changes no `want`) and `editorBack` (KeyL returns `g` to 0) have no control. The stated control cannot fail `editorKey`. | plan `_m2`:21 and `_m2`:41; matrix `react-keys` (line 289) | planner: S4.2 Done adds from-texts: `app.ts` editor rule (:263) passes Digit1 → `editorKey` fails; no KeyL-return → `editorBack` fails |
| M-B | MEDIUM | Chip (D7, R6): T-RK11 tests `bar.ts` text only. The S3.4 browser check has no check ID and no control. | plan `_l`:23–32; matrix T-RK11 (line 382) | planner: add check `chip` to `react-keys` (`· −kick −lead` after Digit1 + Digit4; suffix gone after Backquote); control: store path without `reactOff` → `chip` fails |
| M-C | MEDIUM | S5.2 (conditional GAP 0.4): no own test ID. It edits T-LG1 (reaction starts ≥ 0.39 s) and sets the G1 threshold to 0.399 s. Its Done rule reruns only CP4 commands 2 and 6. | plan `_n`:23–33; matrix T-LG1 (line 124); matrix §4 G9 | planner: Done = GATES + T-LG1 as amended (§5 F) + exit 0 three times each for `react-8hz`, `react-8hz-sum`, `analyser-8hz` at G1 ≥ 0.399 s |
| M-D | MEDIUM | R7 `pin` needs `pin.base.json`. Only a note in plan `_b`:38 mentions the capture; no step or CP0 record owns it. Without it `pin` is BLOCKED and R7 has no proof. | plan `_b`:38; matrix `pin` (line 402) and §4 G11 | lead: CP0 record includes `pin --capture` at the CP0 commit (SHA + exit code) |
| L-A | LOW | N2 at app level: T-LG2b proves `lightFrame`'s order. S3.1 makes one call from `app.ts`. A regression that splits the call is caught only if a row fails. | plan `_g`:12, `_k`:15, `_k`:21; matrix T-LG2b (line 142) | accepted; planner may add a `lightFrame` call check later |
| L-B | LOW | T-RK12e fallback: if the tunnel builder does not import (G3), `react-reach` probes (`__src.kick`, `__src.syn_BassHits`, `vs3Live.s.kick`) do not read `uBass`, so the fallback carries nothing. | plan `_r` item 9; matrix §4 G3; matrix T-RK12e (line 69) | planner: name a tunnel probe in `react-reach`, or record the loss in writing |
| L-C | LOW | T-LG2c expects "start ≤ press + 2.4 s" and "≥ mix rest + 0.3 s". Under the lever branch (mix line dropped) the second clause is the bad input. The matrix gives one branch only. | matrix T-LG2c (line 151); skeptic N4 | planner: state which expectation applies under each CP0 branch |
| L-D | LOW | `points-sum` deferred to CP5. Points ship OFF; R2 for points is unit-only until then. | plan `_n`:5; `_p` row 53 | lead: tell the user at CP3 (plan `_r2` last section) |
| L-E | LOW | Commit drift: matrix `7eaf099`, plan `6796d10`, brief `c93dad3`. Plan line anchors are at `6796d10`. | matrix Freshness; plan Freshness | lead: pin one commit in STATE |

## §5 Matrix amendments (apply in place; the matrix is not edited by this artifact)
- **A. react-keys** (line 289): threshold → "8 of 8 keys set state; `editorOn`: muted `g` reads 1 while editor open, the control must fail it (exit 0 when caught); `editorKey`, `editorBack`, `chip`: no control yet (M-A, M-B)". Replace the bad_input's editor-state clause with the `editorOn` mutant.
- **B. T-RK7** (line 393): third clause → "`boundStep` on sources after `apply` at rest is bit-equal to `boundStep` on untouched sources".
- **C. T-LG3b** (line 169): bad_input → "`turn()` takes its order from the argument array (a new array per frame resets it)".
- **D. M-RG1** (line 307) and `analyser-8hz` (line 280): fixture → stereo file, remade by S0.1 (right = left × 0.25).
- **E. Other amendments:** T-RK2 (line 88): "gap ≥ GAP (0.5 s); 0.39 floor only after S5.2". `analyser-8hz`: commit time = `__lightGate.last` on the first sample that shows the new analyser (not the `__settings` change; same sampling issue as N1). T-LG2b (line 142): "real app frame order" → "drives `lightFrame`, the one call the app makes (S3.1)". G-GATE (line 525): count ≥ the count recorded at each merge base. `overlay-8hz` (line 468): add checks `gCaught`, `g1`, `g2`. Owner column: coder steps write M-RG1, M-RG5, M-RG6, points-sum; the lead runs them.
- **F. Conditional (S5.2):** T-LG1 (line 124): reaction starts ≥ 0.39 s apart, other features ≥ 0.5 s; "no 4 starts within 1.16 s" stays.
- **G. Plan-added entries:** T-RK4h (after T-RK4b, line 262) and T-DOC1 (after T-RK5b, line 326): as in the planner's `_p` and `_h2`:21.
- **H. Status:** §4 G2 is closed by plan S0.1. §4 G1 stays open until S0 merges.

## Freshness of this verdict
- Re-check after the planner fixes M-A to M-C and the lead fixes M-D. The mapping in §3 holds unless a step ID changes.
