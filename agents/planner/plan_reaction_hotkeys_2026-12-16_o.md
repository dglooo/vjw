# Plan — reaction hotkeys, part o: acceptance mapping

Part of `plan_reaction_hotkeys_2026-12-16.md`. No criterion is proven by stills: the epic is non-visual.

## Acceptance mapping
### Spec R1–R7 (`thoughts/spec_reaction_hotkeys.md`:46-52)
| ID | proven by: step (tests) | checkpoint |
|---|---|---|
| R1 | S2.3 (T-RK1, T-RK1e, T-RK8, T-RK9); S2.4 (T-RK1m, T-RK12, T-RK12e); S3.2 and S3.3 (the wiring); S4.2 (`react-reach` + control) | CP2, CP3, CP4 |
| R2 | S2.1 (T-RK2, T-RK2c); S2.2 (T-RK2b); S2.5 (T-RK2d, T-OFF1); S1.1 (T-LG2, T-LG3); S1.2 (T-LG4); S2.2b (T-LG1); S4.1 (`react-8hz` ×3, `react-8hz-sum` ×3, `react-8hz-level` if a scene exists, `react-4pad` reported); S0.2 (M-RG5) | CP0, CP1, CP2, CP4 |
| R3 | S2.1 (T-RK3); S2.2 (T-RK2b); S4.2 (`react-keys`, the `Backquote` check) | CP2, CP4 |
| R4 | S2.2 (T-RK4, T-RK4b, T-RK10); PA2 unedited; S1.1 (T-LG2); S0.1 (M-RG1); S4.2 (`react-keys`); S4.3 (`analyser-8hz` ×3 + control) | CP0, CP2, CP4 |
| R5 | S3.2 (T-RK5, T-RK5b, T-DOC1, T-MIDI-REG); the user (M-RK1, M-RK3) | CP3, the user |
| R6 | S2.1 (T-RK6, T-RK6b); S2.4 (T-RK6c); S3.2 (T-RK5b); S2.6 (T-RK11) | CP2, CP3 |
| R7 | S2.3 (T-RK7); S2.4 (T-RK12: rest returns `f`); `pin` + control | CP1, CP3, CP4 |

### Skeptic recheck N1–N5 (binding, lead pick)
| ID | built in | proven by |
|---|---|---|
| N1 | S0.3: `camOverlaySwitch()`; meter G reads exact starts; `g1` ≥ 0.499 s with no frame tolerance | T-MG1 (selftest, CP0); `overlaySource: 'started'` in `overlay-8hz` (CP0) and `react-8hz-sum` (CP4) |
| N2 | S1.1: `lightFrame` runs rule 3 first, on the target in force, then the points, then `turn()` | T-LG2b (S1.1); T-LG1 with random frames ≤ 0.5 s (S2.2b) |
| N3 | S1.1: `turn()` keeps its own order; S3.1: one module-level `keys` array | T-LG3b (S1.1) |
| N4 | S0.2: M-RG6 per vs2-capable built-in; the CP0 decision (lever only if every gap < 0.67); S1.1 pins the wait | M-RG6 (CP0); T-LG2c (S1.1) |
| N5 | S1.1: `camOverlayFrame(t, gate?)` with a default; S1.2: `tick(s, now, gate?)` | T-TC1, T-OV-REG, T-PT-REG; CP1 reruns `overlay-8hz`, `overlay-8hz-off`, `overlay-survive`, `pin` with controls; CP3 reruns them on the live record |

### Design findings and decisions that carry a test
| ID | step (tests) |
|---|---|
| C7 (GAP stays 0.5 s; lever kept) | the user's M-RK1; T-LG1 floor 0.39 (S2.2b); S5.2 |
| C8 (milk-sync in) | S2.4 (T-RK1m) |
| C9 (L1 has 6 names) | S2.4 (T-RK6c) |
| C10 (key A against the pending pick) | S2.2 (T-RK4b); S3.3 (the wiring) |
| D4 (the natives' band levels) | S2.4 (T-RK12, T-RK12e); S3.3 |
| D5 (key A joins the rule) | S2.2 (`keyA`), S3.3 |
| D6 (F-OFF) | S2.5 (T-OFF1, RED first) |
| D7 (the chip) | S2.6 (T-RK11); S3.4 |
| D11 / I-LG1 | S1.1, S1.2, S2.2b, S3.1; `react-8hz-sum`; `points-sum` (S5.1, deferred) |
| D13 (the mix holds the gate) | S1.1 (T-LG2, T-LG2b); CP0 decision; `g3` in S4.1 and S4.3 |
| D14 (`turn()`, the points yield) | S1.1 (T-LG3, T-LG3b); S1.2 (T-LG4) |
| D15 (S0 first) | S0.1–S0.3; CP0 before any `reactions.ts` step |
| §C3 (the two mutes) | S2.3 (T-RK8) |
| I-RK1 rule 5 (Off), rule 6 (editing) | S2.2, S2.3 (T-RK9); S2.2 (T-RK10); S4.2 (`editorOn`) |
| Spec "Keys": the editor screens block the keys | S4.2 (`editorKey`; no control, matrix note 1) |
| Spec "Analyser keys": today's switch path | S3.2 (`settings.patch({ analyser })`); PA2 |

### Not proven by a gate (stated, for the lead)
- B4, the link from bounded gains to bounded luma, has a stage proof only if M-RG5 finds a level scene (`react-8hz-level`). Else it stays an argument (design `_response_j`:24).
- The real pad, the user's keyboard and the learn list's layout are manual: M-RK1, M-RK2, M-RK3.
- Limits L1 and L2 and the onset reads are stated limits, not defects (design `_response_m`:11).
