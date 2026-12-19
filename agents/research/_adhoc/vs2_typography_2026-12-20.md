## TL;DR
- The strongest VS2 match is Meebs’ **PRIMITIV_logik**. A central outline cycles circle → triangle → hexagon → square → circle.
- **Rearranged** shifts which fixed dots are active on each beat. **Logo Grid Pulses** has circle and rotating-square modes over a fixed wordmark.
- The inspected candidates do not establish a scene with a circle, square and diamond exchanging positions.

## Freshness
2026-12-20, local source at lead-supplied `7f33a36`, VS2 donor inventory and VS3 scene folders. Source and donor thumbnails checked. No runtime playback. Spec context: `thoughts/spec_veejay_wizard.md` §2.2–2.3, §4 and `thoughts/spec_audio_donor_mode.md` R2.

## §1 Primary match
- In the app, choose Library → **vs2 (donor)**, search **PRIMITIV_logik** and click its tile. `web/src/editor/Library.tsx:9–12,68–90,110–116`; ID `builtin:primitiv-logik` in `web/src/scenes/builtin.ts:1616–1619`.
- The original blends signed distance fields very late in each phase. VeeJay Wizard uses half the integer beat count, so it holds each form for two beats and the blend reads as a cut. Kick displaces the center briefly, build increases radius, and bass time rotates the chromatic split. `web/src/fx/syn/primitiv_logik.glsl:34,164–189,263–277`; `web/src/fx/syn.ts:77`; donor `primitiv_logik.synScene/script.js:27–36,45–57`.
- Existing still: `donor/visual_system_2/scenes/release/primitiv_logik.synScene/primitiv_logik.png` shows its RGB-split triangle. For motion, play a local track and select the built-in. A targeted historical video or dedicated preview script was not located.

## §2 Other candidates and typography
- **Rearranged** (`builtin:rearranged`): fixed circular grid, pseudo-random cells swell and whiten as the beat advances. Optional shape controls change a secondary mask. `web/src/fx/syn/rearranged.glsl:120–134,163–180`; `web/src/scenes/builtin.ts:1182`.
- **Logo Grid Pulses** (`builtin:logo-grid-pulses`): expanding-circle and rotating-square patterns are separate grid modes. A diamond constant is present without a draw branch. The built-in holds its default grid and pulse modes. `web/src/fx/syn/logo_grid_pulses.glsl:169–192,433–453,527–537`; `web/src/scenes/builtin.ts:1549–1553`.
- Existing `native/text` has a per-layer editable custom text source suitable for entering «Атлетика звука». `web/src/scenes/text.ts:28–43,177`.
