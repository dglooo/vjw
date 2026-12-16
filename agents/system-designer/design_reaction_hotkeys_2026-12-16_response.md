# Design response — reaction hotkeys (Tier 3 S2, rev 2)

## TL;DR
- 11 findings: 10 accepted, 1 rejected for the build (C7: GAP stays 0.5 s, the lever is kept). Variant A stays the pick, as rev 2.
- **C1 (HIGH) accepted.** D11 comes in. `app.ts` owns one record `lightGate = { last }`. The overlay, the points and the reactions read it and write it (rule **I-LG1**, part `_c`).
- **The bound:** two run starts are ≥ 0.5 s apart, counted over the three features. So any closed 1 s holds ≤ 3 light runs, under any press pattern. The row `react-8hz-sum` is a hard gate for R2.
- **C2:** the chord rule goes (points' rule). **C3:** D4 comes in for the natives' band levels; their onset reads stay out. **C4:** the label is `lead (mids + highs)`.
- **C5:** the kick row holds hits only, so no scene shows a held level on Digit1. R2 runs on two meters: the stage luma, and the run starts read from the page.
- **C6:** plan step S0 measures RG1 and RG5 on today's code. Part `_j` maps each result to its change.
- New for the lead: D13 (the vs2 mix holds the gate), D14 (who gets an opening), D15 (S0 first).

## Freshness
2026-12-16, system-designer. Source commit `338e92e` (dev). Inputs:
- `agents/architecture-skeptic/skeptic_reaction_hotkeys_2026-12-16.md` + `_b`–`_e`: C1–C11, verdict, recheck criteria.
- `thoughts/spec_reaction_hotkeys.md`: Mood, Constraints, R1–R7.
- `design_reaction_hotkeys_2026-12-16.md` + `_b`–`_h`, `_k`. These files are not edited, because the skeptic cites their lines. Each section here names the lines it replaces.
- `design_camera_overlay_2026-12-16_response_c.md:13-18`: I-OV1's bound (the 1.16 s span).
- Code: `camera/overlay.ts:68-95, 208-221`; `camera/points.ts:15-17, 111-143`; `app.ts:378-387, 411, 644-700`; `vs3/host.ts:49-68`; `milkdrop/levels.ts:1-45`; `audio/settings.ts:126-127`; `fx/syn.ts:84-122`; `scenes/builtin.ts:123`; `web/scripts/overlay-runner.mjs:35-64, 311-319, 335, 363-419`.
- Tracking plan: `plan_camera_tracking_2026-12-16_b.md:33-36`, `_j:8, 15`, `_l:19-21`.
- No web source was needed.

## Parts
| part | content |
|---|---|
| this file | TL;DR, Freshness, Recommendation |
| `_b` | `## Skeptic response`: the table C1–C11 |
| `_c` | §R1 rule I-LG1 and its bound (C1) |
| `_d` | §R1 files, contracts, who gets an opening, the vs2 mix |
| `_e` | §R1 diagrams |
| `_f` | §R1 tests and the row `react-8hz-sum` |
| `_g` | §R2 rule I-RK1 rev 2: no chord rule (C2) |
| `_h` | §R3 D4 in (C3), §R4 the lead label (C4) |
| `_i` | §R5 meters and scenes (C5) |
| `_j` | §R6 step S0 and its decision table (C6) |
| `_k` | §R7 C7–C10 |
| `_l` | §R8 merge order (C11); Variant A rev 2: files, effort |
| `_m` | risks, decisions, gaps, assumptions (rev 2) |

## Recommendation (rev 2)
Pick **Variant A, rev 2**: the reaction layer beside `gain()`, on the shared light gate. B still breaks the spec line on the Sources tab. C still misses the clock bindings and the trail. The skeptic confirms both (`_e`:13). Rev 2 adds one module of about 15 lines (`lightGate.ts`), about 11 changed lines in `camera/overlay.ts`, `camera/points.ts` and `camera/camera.ts`, and one function for the natives' band levels. Effort stays M. The build starts with S0: two measurements on today's code.
