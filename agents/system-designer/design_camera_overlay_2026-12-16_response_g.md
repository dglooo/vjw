# Design response: camera overlay · part g: rev 2 marks, recommendation, decisions, gaps

## rev 2 marks (where this response replaces the design)
| part | sentence or row | now |
|---|---|---|
| `_b` Control | bullet 3, the MIDI sentence | §R1 MIDI pads |
| `_b` Control | bullet 7, the `k` slew | §R1 I-OV1 |
| `_c` | the Lifecycle diagram | §R1 State |
| `_c` Worker lifetime | bullet 1 (the mask user) | §R2 rule 4 |
| `_c` Worker lifetime | bullet 4 (cold start), bullet 7 (cost) | C10 row; §R4 |
| `_c` Failure modes | rows 1 and 2 (no camera, picture hidden) | §R2, C3 |
| `_c` Failure modes | row 5 (context loss) | part `_b` of this response, G3 |
| `_d` Flash | bullet 5 | withdrawn; §R1 |
| `_d` Reuse | row 1 (frame fields), row "program helper" | C8 row; C7 row |
| `_g` | row "memory", "Resize and context loss", the G2 risk line, "Order of work" | part `_b` of this response (G4, G2, C11) |
| `_j` | D1, D6, D7, G1, assumptions 3 and 4 | below |

The design parts are not rewritten. A reader takes the design with this response on top.

## Recommendation (restated)
Variant B, the stage compositor, planned directly. The skeptic confirmed B over A: G2 holds in code, G4 removes B's extra target, and the off path is the untouched branch. A cannot put the whole scene inside the frame. A gains nothing on C1–C5, because they all sit in the parts that A and B share. There is no "A first" step: the engine hook and the shader's output rule differ between A and B (C11). Rev 2 adds no module and no pass. It adds one pure function (`stepSwitch`), one guard in `still()`, one inside test in the overlay's shader, and two `export` keywords (`VS` in `engine.ts`, the mirror flag in `camera.ts`).

## Decision needed (changes to `_j`; the lead picks)
| ID | decision | designer's default, rev 2 |
|---|---|---|
| D1 | variant | **B, planned directly** |
| D6 | overlay on the editor screens | **not drawn** while `store.editor` or `store.shader` is on (§R2, §R3) |
| D7 | linger on the mask user | none, until G1 (press → 50 % mask) is measured. Rev 2 pays the cold start also after each editor-screen visit and each camera return |
| D8 | `RAMP` and `GAP` | 0.2 s and 0.5 s. `GAP` never under 0.39 s |
| D9 | `KeyC` on MIDI pads | yes, in or after the I-OV1 step |
| D10 | C12 | a hardening line, no change now |

D2, D3, D4 and D5 stand as in `_j`.

## Research gaps (changes to `_j`)
- Closed by the skeptic's reads: G2, G3, G4, G9. G6 is closed except for the mirror flag (one export).
- G1 is redefined (C10).
- G5 stands. C9's inside test sits after the shared camera chunk.
- **G11 (new, for C12 only):** how `cam.ref` is computed (`camera.ts:149`), and whether a mean over a crop is available without a new pass. It blocks nothing in this epic.

## Assumptions (rev 2)
1. ⚠️ Assumption, needs confirmation: `RAMP` 0.2 s, `GAP` 0.5 s and the 0.7 s look pick are right by eye (D8).
2. ⚠️ Assumption, needs confirmation: the first `LOOKS` rows and their values (unchanged from `_j`).
3. Assumption 3 of `_j` is confirmed (G2). Assumption 4 of `_j` is reversed (D6).
