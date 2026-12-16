# Design — reaction hotkeys, part k: comparison, recommendation, decisions, gaps

Part of `design_reaction_hotkeys_2026-12-16.md`.

## Comparison
| | A reaction layer | B one mute | C bound-input gate |
|---|---|---|---|
| seam | `src` after `gain()` + the vs3 copy | `settings.mute` + `gain()` | `boundStep` + `signal()` |
| product files / modules | 3 / 1 | 4 / 2 | 6 / 3 |
| reach: bindings in every scene | yes | yes | yes |
| reach: clock bindings, the trail | yes | yes | **no** |
| reach: SYN clocks | yes | yes | ⚠️ not verified |
| reach: vs2 chains | yes (donor ids) | yes (donor ids) | yes (inherited) |
| reach: vs3 kick, snare, levels | yes | yes | yes |
| limit L1 | 5 names | 5 names | none |
| ramp exact at | the source | the source | the input's value |
| Sources tab untouched (spec) | yes | **no** | yes |
| state | memory | saved in `vjw.audio` | memory |
| feedback on screen | chip suffix (D7) | the M buttons, free | chip suffix (D7) |
| R7 risk | low: two calls that do nothing at rest | medium: `gain()` rewritten | higher: `boundStep` changed |
| effort | M | M | L |

## Recommendation
Pick **Variant A**. It meets R1–R7 with one new pure module and two edited files, and it changes no code on the binding path or the flash-gate path. It reaches more than C (clock bindings, the trail). It keeps the Sources tab as the spec demands, which B does not. Its price is limit L1: five SYN names answer another key in ours mode. A test pins that list, and the cause is ours' SYN feed, not the layer. Take D5 and D6 with A: they close the Off return on pads, which the analyser keys would otherwise widen.

## Decision needed (the lead)
| # | decision | recommended |
|---|---|---|
| D1 | the variant | **A** |
| D2 | "lead" = the row of §B1 | yes. Alternatives: the melody ids only (a dead key on the built-ins), or lead + hats |
| D3 | keys Digit1–4, Backquote, Digit8 / 9 / 0 | yes |
| D4 | the natives' band levels through the `fs` seam | out now; one hardening line |
| D5 | key A joins rule I-RK1 | yes |
| D6 | the F-OFF root fix (`flash.prev = 0` while Off) | yes, as its own step, RED test first |
| D7 | the indicator: a suffix on the audio chip | yes (+3 files) |
| D8 | reactions read on while editing (rule 6) | yes |
| D9 | knobs RAMP 0.2 s, GAP 0.5 s | yes: I-OV1's values |
| D10 | an analyser key pressed while Off | it turns the analysis on in that mode |
| D11 | one gate across overlay, points and reactions | not in this epic; one hardening line |
| D12 | the chord rule (rule 4) | yes |

## Research gaps
- **RG1.** The luma size of the Off return, and of the ours ↔ vs3 switch on real vs3 scenes, is unmeasured. The row `analyser-8hz` measures it. If the row fails, the lever is a vs3 crossfade (a larger change).
- **RG2.** The research gives no semantics for the donor macros (`syn_BassExpoCurve`, `syn_PrimeBang`, …). They stay out of §B1.
- **RG3.** The place of the user-facing hotkey list (the subject of T-DOC1) is not under `web/`.
- **RG4.** Chrome's own actions on a bare digit and a bare backquote: none known, unchecked.
- **RG5.** Which built-in scene is the worst case for `react-8hz`: a held level that drives luma.
- **RG6.** The MIDI learn list grows from 11 to 19 buttons. Its layout is unchecked (`ui/Midi.tsx:97-103`).

## Assumptions (⚠️ need confirmation)
- Every id of §B1 is rewritten each frame before `gain()` (part `_f`).
- `Vs3Out.onKick` and `onHigh` have no reader on the scene path. `vs3Live` is used in 4 files (`app.ts`, `audio/vs3.ts`, `gl/engine.ts`, `vs3/host.ts`); `hear()` reads `kick` and `onMid`, `signal()` reads the levels.
- The Calibration scene's tiles follow their sources in luma (RG5).
- Chrome binds none of the eight keys (RG4).
