# Skeptic recheck — reaction hotkeys rev 2 (Tier 3 S2)

## TL;DR
- **PASS with findings.** C1 (HIGH) is closed: one record `lightGate.last` is read and written by the overlay, the points and the reactions, so every light start comes ≥ 0.5 s after the last one (B1, checked at the code seams). C2–C6 and C8–C11 are closed. C7 stays open (LOW; rejected as a product call).
- **New:** N1 MEDIUM: meter G infers the overlay's starts from slot flips, one frame late. Under load a true 0.5 s gap reads 0.38–0.45 s, so the hard gate can fail a correct build. N2–N5 LOW: the vs2-mix rule runs after `turn()`; `turn()`'s rotation is lost with an inline array; D13 slows the shipped overlay to ≈ 2.3 s after a vs2 switch; `camOverlayFrame(t, gate)` breaks T-FAIL1 / P-SLOT1 and the overlay's S6 evidence (part `_b`).
- T-OV1, T-OV7 and P-N1 stay valid. Their calls use the default path, which is today's rule; production is stricter. Meter G catches both `--control`s by a wide margin.

## Freshness
2026-12-16, architecture-skeptic (Opus 5.5). HEAD `c2e9f55` (dev). The response files are untracked (their source commit: `338e92e`). `app.ts`, `camera/overlay.ts`, `camera/points.ts` and `overlay-runner.mjs` are unchanged since `44bc89d` (empty `git diff`).
- **Inputs:** `agents/system-designer/design_reaction_hotkeys_2026-12-16_response.md` + `_b`–`_m`; recheck criteria `skeptic_reaction_hotkeys_2026-12-16_e.md`:30-35.
- **Code:** `camera/overlay.ts`:70-94, :207-225; `camera/points.ts`:123-141; `app.ts`:541, :648-675, :690, :711; `gl/engine.ts`:250-261; `web/scripts/overlay-runner.mjs`:186-207, :311-319, :360-419; `camera/overlay.test.ts`:27, :77, :272-303; `camera/points.test.ts`:29, :103-117.

## §4 Recheck (C1–C11)
| ID | sev | status | evidence (rev 2) | why |
|---|---|---|---|---|
| C1 | HIGH | **closed** | `_c` I-LG1 rules 1–5, B1–B4; `_d` contracts; `_g` I-RK1 rev 2; `_f` T-LG1–T-LG4, `react-8hz-sum` hard + `--control` | Every start reads and writes one record. The points run at `app.ts`:648 before `turn()` at :649, so at most one start per frame. `gate.last` ≥ each module's own last start, so each private bound still holds. Residuals: N2 (a long frame during a vs2 move), N1 (the meter). |
| C2 | MED | **closed** | `_g`:9 (all waiting ramps of a kind in one frame, no chord rule); T-RK2c rev 2 (c) with the chord-rule mutant | One g(t) per run: y = c + Σwᵢ·g(t) is monotone for any weights. |
| C3 | MED | **closed** | `_h` §R3: `frame()` at `app.ts`:690 scales `att` / `level`; the onset gap is stated; T-RK12 | Nothing in `app.ts` reads `f` after render; only `render()` writes `fs.width/height` (`gl/engine.ts`:260-261). A copy is safe, as Off's `idle` is. |
| C4 | MED | **closed** | `_h` §R4: label `lead (mids + highs)`, limit L2 | The label discloses the overlap; the r values would not change a decision. |
| C5 | MED | **closed** | `_i`: Calibration out; meter G judges every control; `react-8hz-level` when S0 finds a scene | Meter G needs no scene property. If M-RG5 finds no scene with held ≥ .15, no reaction can swing the luma that far either. |
| C6 | MED | **closed** | `_j` S0 (M-RG1, M-RG5) before reactions code; `_l` step 1; the decision table | Criterion met. The correction is right: `steps()` counts a ramp ≥ .10 as it counts a step, so a crossfade does not lower the count. |
| C7 | LOW | **open** (accepted risk) | `_k` C7 | A product call, not blocking. The stated obstacle is not the bound: a frame only delays a start, so 4 starts at GAP 0.4 span ≥ 1.2 s > 1.16 s. The real obstacle is meter G's inferred times (N1); with exact times GAP 0.4 is safe. |
| C8 | LOW | **closed** | `_k` C8, T-RK1m | — |
| C9 | LOW | **closed** | `_k` C9: 6 names; T-RK6c derives the list from `SYN` with a recording `Sources` | — |
| C10 | LOW | **closed** | `_k` C10, T-RK4b | Traced: ours + A + A → the second pick equals ours → cleared. Off (resume vs2) + A + A → cleared. |
| C11 | LOW | **closed** | `_l` §R8 order | RG8 (the S4.4 / S5.4 file lists) stays the lead's check before step 3. |

## Parts
| part | content |
|---|---|
| this file | TL;DR, Freshness, §4 Recheck C1–C11 |
| `_b` | new findings N1–N5 |
| `_c` | checked and holding (B1, B3/B4, D13, D14, T-OV1 / P-N1, meter G, R7), §3 Verdict |
