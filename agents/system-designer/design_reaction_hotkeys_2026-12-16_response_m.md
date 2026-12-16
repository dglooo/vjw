# Design response — reaction hotkeys, part m: risks, decisions, gaps, assumptions (rev 2)

Part of `design_reaction_hotkeys_2026-12-16_response.md`. Replaces `_k`:26-54. Changes `_h`:15-25 where named.

## Risks (rev 2)
1. **Closed:** risk 2 of `_h` (the sum across features), by I-LG1.
2. **Shared waits (new).** A press can wait behind another feature: ≤ 0.5 s alone, ≤ 1.0 s under contention, about 2.3 s after a vs2 switch (part `_d`).
3. **Split chords (new).** Two keys in two frames land 0.5 s apart (part `_g`).
4. **Non-monotone scenes.** B4's limit. A shaped level binding is the same case (`_h`:19). The rows measure the stage.
5. **Points wiring.** The points join the record at merge step 4. The row `points-sum` proves it later. Until then they ship OFF.
6. **Stated limits:** L1 (6 names), L2 (the band split), the onset gap (5 layer uses). The user may read a key as weak on those scenes.
7. Risks 3, 5, 8 and 9 of `_h` stay as written. Risk 6 (merge contention) is now the order of part `_l`.

## Decision needed (the lead)
| # | decision | rev 2 |
|---|---|---|
| D1 | the variant | **A rev 2** |
| D2 | "lead" = the row of §B1 | yes, labelled `lead (mids + highs)` |
| D4 | the natives' band levels at the `fs` seam | **in**. The onset reads stay out |
| D9 | RAMP 0.2 s, GAP 0.5 s | yes. Reactions' GAP 0.4 is a one-line lever after M-RK1 |
| D11 | one gate across the overlay, the points and the reactions | **in**: I-LG1 |
| D12 | the chord rule | **dropped** |
| D13 (new) | the vs2 mix holds the gate (a wait of about 2.3 s) | yes. Lever: drop the mix line (part `_d`) |
| D14 (new) | who gets an opening: `turn()` for the keys, the points yield | yes |
| D15 (new) | step S0 first: M-RG1 and M-RG5, with the table of part `_j` | yes |
| D3, D5–D8, D10 | as in `_k`:31-38 | unchanged |

## Research gaps (rev 2)
- **RG1** → M-RG1 in S0 (part `_j`). **RG5** → M-RG5 in S0 (part `_i`).
- **RG4** is closed by the skeptic (`_e`:10).
- **RG2, RG3, RG6** stay open as written.
- **RG7 (new).** The id of the built-in at `scenes/builtin.ts:123` was not read. S0 reads it.
- **RG8 (new).** Whether tracking S4.4 (L12) or S5.4 edits `camera/points.ts`. The lead checks before merge step 3.
- **RG9 (new).** The list of vs3 built-in ids for M-RG1. S0 reads it from the library.
- **RG10 (new).** How the runner reads the overlay's start times under a control. The slot flips serve (± 1 sample). An exported reader of `sw.started` is one line if the planner wants exact times.

## Assumptions (⚠️ need confirmation)
- No reader of `fs` needs `fs === f`. Off's `idle` frame is the precedent (`app.ts:385, 690`).
- Tunnel's uniform builder imports in Vitest (T-RK12e). If it does not, the row `react-reach` carries the check.
- The `own/flythrough` scene's luma follows `glow` by ≥ 0.10. M-RG5 decides.
- Frames come at ≥ 20 per 1 s, so YIELD orders the points behind the keys. The bound does not depend on it.
- `camOverlayFrame` and `reactFrame` do not depend on their order inside one frame. Both still run after `camTick` (`app.ts:648`).

**Closed by the skeptic's §2:** every id of §B1 is rewritten each frame (`_d`:13); `onKick` and `onHigh` have no scene reader (`_d`:15); Chrome binds none of the eight keys (`_e`:10).

## Hardening lines (for `agents/hardening.md`, the lead writes them)
- Fold the three `RAMP` / `GAP` pairs into one place; the runner's controls then move with them.
- The mouse analyser selector does not read the gate.
- F-OFF's twin for a built scene that is cut back in (`gl/live.ts:621`).
- The onset reads of particles and glitch answer no key.
