# Skeptic response: hardware profiles (R13), Variant A, rev 2

2026-12-13, system-designer. Answers `agents/architecture-skeptic/skeptic_hw_profiles_2026-12-13.md` §1 (C1-C11) with the lead's eight decisions applied. Rev 2 replaces the named parts of `design_hw_profiles_2026-12-13.md` (rev 1). Every other rev 1 line stands.

| Part | Content |
|---|---|
| `_response.md` (this file) | TL;DR, Freshness, the answers |
| `_response2.md` | the governor rule (C1) |
| `_response3.md` | recovery (C2), the run that proves C1, values, risks |
| `_response4.md` | detection (C3, C4, C9), the string table |
| `_response5.md` | research gaps, recommendation, decision, STATE entry |

## TL;DR
- All 11 findings are accepted, none rebutted. C1-C5 and C9 change the design. C6-C8, C10 and C11 are recorded gaps or one-line fixes.
- C1: a late frame moves the governor only when the frame's GPU bill is at least .6 of the refresh period. With no bill, today's rule runs unchanged. Light is .6-.75.
- C2: floor to ceiling within 30 s (Light) or 60 s (Full) of the later of the last GPU-late frame and the scene change.
- C3, C4, C9: detection at every start; the key holds a hand pick only; four substrings give Full; one badge click, no key.
- Still Variant A. Delta against rev 1: one `GovernorOpts` value, one `Governor` method, two lines in `app.ts`.

## Freshness
- Inputs: the skeptic file L1-90; the design rev 1 L1-231; `agents/STATE.md` HEAD L1-60; the lead's decisions (brief, 2026-12-13).
- Code at `a4b78d4`: `quality.ts` L1-135; `app.ts` L232-247, L322-335, L466-479, L644-684; `gl/engine.ts` L43, L178-268.
- Web, renderer strings only: the castle.io corpus (the skeptic's source); ANGLE's `scripts/extension_data/nvidia_1660_linux.json`.
- No measurement was run. Every number comes from these files or from arithmetic on them.

## Skeptic response
| ID | Answer | What changed, or the evidence |
|---|---|---|
| C1 HIGH | accept | `_response2.md` §1-§3: a late frame counts toward a step-down only when it is GPU-late (bill ≥ .6 × `refreshMs`). No bill ever received: today's rule. Light's floor is .6. `_response3.md` §2: the show arm reports the time at the floor, A/B against today's rule. |
| C2 MED | accept | `_response3.md` §1: only a GPU-late frame restarts the calm wait or fails a probe. `cut()` returns the probe wait to 10 s at a scene change. Bound: 30 s Light, 60 s Full. Inside one scene that failed four probes: 480 s, 960 s. |
| C3 MED | accept | `_response4.md` §1: detection at every start. `vjw.profile` holds a hand pick only. The click back to the detected profile removes the key. |
| C4 LOW | accept | `_response4.md` §1-§2: `GeForce GTX`, `GeForce RTX`, `RTX A`, `Radeon RX ` give Full; anything else Light. The literal needs no exclusion list (rows 18, 19). A 23-string table is the rule's spec. |
| C5 MED | accept | The merge's H2 and PIN runs set `vjw.profile = full` in the harness init script. The Light baseline is a later step. New risk 7 (`_response3.md` §3): the governor change moves 60A draw sizes too, so it lands first and alone, with its own H2 run. |
| C6 MED | accept, gap | A does not meet R13's "fewer points" on Mac Light. The lead tells the user. Variant B is planned only after a C14 Light run shows a scene late at the floor whose bill moves < 10 % between floor and ceiling. |
| C7 LOW | accept, gap | The bill covers `scene.render` only (`engine.ts:215-220`): one reason the line is .6, not 1. A whole-frame time needs a third query in sequence around the final passes (one query at a time, `engine.ts:206-207`). That is the upgrade path if the show arm finds late frames that the bill does not explain. |
| C8 LOW | accept, gap | Stated limit: the scale at REC start holds until the stop (`app.ts:474-477`). One line for `agents/hardening.md`. REC on the PC at 1920×1080 stays unmeasured. |
| C9 LOW | accept | No key. One badge click flips the profile. REC ignores it. |
| C10 LOW | accept | The cap is per node (`fx/toy.ts:26-27`): rev 1's assumption under rule 4 is resolved. "Per scene" in `design_gpu_engine` L782 is stale text. Worst case per scene: 8 layers × 256 MiB ≈ 2 GiB at 1920×1080, about 4 GiB in a fade. This epic adds no bound (G5). |
| C11 LOW | accept | "Mode 30 stays" leaves risk 3: mode 30 draws the full base. The fallback is a lower floor in the table, after a measured run. |
