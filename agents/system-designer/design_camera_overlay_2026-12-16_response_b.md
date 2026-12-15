# Design response: camera overlay · part b: C6–C12, the skeptic's §2

## Skeptic response (continued)
| ID | answer | change to the design | test ID or evidence |
|---|---|---|---|
| C6 LOW | accept | D6 is rewritten: the overlay is not drawn while `store.editor` or `store.shader` is on (§R2). Nothing needs a switch there. The sentence about the tool-bar button on those screens is withdrawn | T-OV5a |
| C7 LOW | accept | The module builds `program(VS, FS)` (`engine.ts:68`) at import and draws with `draw()` (`:77`). A null program leaves the slot null for the whole session, so the stage keeps today's pass. `fullscreenProgram` is not used. `VS` (`engine.ts:49`, private today) gets one `export` | one dev check: a broken FS with the overlay on; the stage stays live |
| C8 LOW | accept | `plateUniforms` calls `frameUniforms({ ...look.frame, pulse: 0, width: look.line.width }, out)`. `frame.ts:52` reads both names. `_d` Reuse row 1 is corrected | T-OV6: every uniform value is finite, for all rows × `k` 0, 0.5, 1 × camera on and off |
| C9 LOW | accept | The overlay's shader multiplies the picture and the mask by an inside test of `c` in [0,1]². The test sits after the shared chunk, so `native/camera` keeps its pixels (PIN) | one still: `card` + `popout`, fake camera, no streak below the plate |
| C10 LOW | accept | G1 is redefined: from the press to the first frame with a mask mean ≥ 50 % of the settled mean (fake camera, multiclass). D7 is decided on that number. `_c` Worker lifetime bullet 4 now names the jump gate's ramp | the G1 run |
| C11 LOW | accept | "A is a strict subset of B" is limited to the data and the module. The `_g` paragraph "Order of work" is withdrawn. D1 = B, planned directly | none needed |
| C12 LOW | accept, as debt | No change in this epic. A crop mean needs a second mean-luma read in `camera.ts` (not researched: gap G11). The lead adds one line to `agents/hardening.md`: "overlay: dim from the plate's crop (C12); clip: a 6 Hz patch in one quarter, look `half`" | the skeptic's clip, at hardening |

## Taken from the skeptic's §2 (rev 2)
- **G2 closed.** Every transition samples `gl_FragCoord.xy / uRes` (`fx/glsl.ts:151-152`), and `engine.ts:255` is its only draw. Assumption 3 in `_j` is now a fact. The matching risk line in `_g` goes.
- **G4 closed.** B draws the transition into `temps[0]` and allocates no target. In `_g`, the row "memory", the bullet "Resize and context loss" and the `// ponytail:` note on target `c` go. B's cost in a fade stays +1 pass at shot size.
- **G3 moot.** A lost context reloads the page (`app.ts:102-112`). The `_c` failure row "context loss" becomes: the page reloads, and the overlay returns from `vjw.camOverlay` and `vjw.camLook`.
- **G9 closed.** `KeyC` is free. Chords return early (`app.ts:258`).
- **G6.** `coverFit` is pure. The mirror flag is private (`camera.ts:464`): one export there. The sign of `cam.xf[0]` is the alternative. The planner picks after the read.
- **D5 unchanged.** A camera scene under the overlay shows the person twice. The lead decides.
- **Outside this epic.** ←/→ cut at the press rate (`director.ts:161`, `:220-221`). That is a hardening line for the lead, not a part of this design.
