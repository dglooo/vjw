## TL;DR
One geometry mask covers the entire show after the scene mix, camera and light effects.
The operator owns the selection until explicitly returning to Set control.
Switch directly or fade the entire output to black, swap there and fade back.
Remove local shutters from all four built-ins, their layer instances and previews.

## Freshness
2026-12-23, local master `1399b27f`. Tier 2. See `thoughts/spec_veejay_wizard.md` TL;DR, `thoughts/spec_live_controls.md` §1 R1–R2 and `thoughts/spec_set_automation.md` §§1–2 R1, R3–R6.

## Chosen variant
The artist's 23 December decision in `agents/STATE.md` HEAD supersedes the earlier scene defaults and clear-between-shapes dissolve. Keep the existing stage pass, show clock, document values and shared flash gate.

## Checkpoints
CP1 freezes the global request, admitted geometry, pending state and full-picture black fraction. In `web/` run `npm run dev`, select Grid, advance through two cues and switch to bars using both transitions.

CP2 freezes unmasked source imagery and the Russian operator controls. Repeat with the camera overlay from a local fixture and REC. Opening the mask reveals the whole moving picture.

## Steps
Each step has one coder. The lead runs the new assertions against the old behavior first, records RED, then verifies GREEN, the demo and `npm run lint && npm run typecheck && npm test` under `web/`. No dependencies or donor copies. Paths below are relative to `web/src/`.

### [x] S1.1 · CP1 · One transition on the final picture
Invoke the `ponytail` skill (full) before writing code.

No dependency. Start in `scenes/stageMask.test.ts` T6/T8, SB-T4/11 and LC-T1/2/10, `gl/engine.test.ts` P-ON1 and SB-T4, `gl/live.test.ts` LC-T1 and `gl/post.test.ts` LC-T10. Replace obsolete branch ownership, clear midpoint, cue-over-manual and free manual reveal assertions. Keep the flash, motion and FX invariants. Cover GM1–GM3 below.

1. In `scenes/stageMask.ts` lines 47–255 collapse shot tracks into one displayed frame. Preserve shared motion helpers. Use the existing request API. Pin captures displayed geometry including partial Auto or open. An explicit shape, rhythmic chevron or Open/Off wins over every cue and fragment across scene changes. A new explicit choice supersedes a pin. Release follows the current program. Only follow mode (legacy `Scene`, the default) reads the active unsuspended fragment or cue supplied by `app.ts` lines 1004–1006. Absent or legacy Scene there means open. Keep stage FX weights independent.
2. Direct (zero seconds) commits the entire target on the first safe draw. No interpolation or clear intermediary. For positive seconds use the existing duration as one fade leg. Keep the old geometry while black increases, commit the latest target at black = 1 and draw at least one completely black frame even with a large delta. Only then decrease black. Retarget from the current level, never show a stale target. Repeated identical requests and scene cuts alone never restart the transition. Pin freezes geometry only and must never strand a black screen. Auto modulation within one mode uses its existing rhythm.
3. Use the shared `admitOnset` array and wall clock. Preserve gated programmed changes. Gate manual reveals and lateral swaps too. For black transitions spend at the first visible return, holding black while blocked. Never charge for each fade sample or spend a prior draw's credit. Coalesce only the same simultaneous Auto opening. Preserve the last admitted direct frame until allowed. Report the latest pending request.
4. In `gl/engine.ts` lines 281–302, 334–379 remove branch replacement draws and mask presentation bookkeeping. Preserve `motion.drawing` and `motion.present`. Fold full-picture black into the existing final blend by interpolating combined mask/FX alpha to 1. Include black in the active check even for Off. Keep the resting fast path. For this checkpoint the remaining native callers can receive a clear frame from `draw` until S1.2 removes them. Use the existing positive duration buttons for the CP1 demo.

### [x] S1.2 · CP2 · Retire local geometry and finish the live controls
Invoke the `ponytail` skill (full) before writing code.

Depends on S1.1. Reproduce the old size-preview bypass and masked Eyes tile first. Extend `scenes/builtin.test.ts` for preset identity and legacy compatibility where behavior changes. Verify GM4–GM5 using actual renders.

1. Remove all four `masks.draw` paths, including `size` alternatives, associated uniforms and shader injections. In `scenes/acidWeave.ts` and `.frag` remove the slit and outline, retain wall color and weave motion. In `vectorRush.ts` and `.frag` remove chevron clipping, rim and early return. Preserve the radial core, moving streams, colors and rush. Ensure rest never leaves an empty frame when the outline goes away.
2. In `scenes/slitVision.ts`, `slitVision.frag` and `slitGaze.frag` remove the live/circuit shutter and wire, portrait masks and seams. Preserve the Journey layer wipe, crop, camera tracking, plates, eyes, contour waves and clean intro. Retire the slit-width control while accepting old values and bindings. Check `presets.ts` PRINT and both banks. Replace only the visibly masked `web/public/vs3/thumbs/presets/slit-eyes.jpg` with a clean render from a local fixture. The other four JPEGs already show clean art.
3. Delete the remaining native draw shim and obsolete `maskPaid` plumbing in `frame.ts` and `gl/live.ts` lines 775–798, 978–988. Preserve actual binding admission, manual drops, `maskDt`, dwell and scene pattern controls. Leave performer segmentation, frame/layer clips, feedback, slit scan, glyphs and object shading intact.
4. In `ui/Overlay.tsx` lines 506–565 and `ui/bar.ts` show «Общая маска», «Весь экран, камера и запись», «По сету», «Открыть», «Сразу» and «Через чёрный». Show the nonzero leg duration choices only under the latter, separate from figure duration. Retain M, MIDI Learn and the pin/open buttons. Unify selector and buttons. In `ui/SetList.tsx` lines 292, 461–470 and `ui/SceneBuilder.tsx` lines 40–54, 346–354 distinguish programming from actual output. Display legacy Scene as inherited. Show pending arrows only toward the effective request. Align `app.ts` lines 1023–1025 with the same status.

## Acceptance
- GM1 · CP1 · T8, LC-T1. Manual Grid, Off and pin survive cue changes, suspension, rearm and cuts. Release adopts the latest cue. Legacy Scene and missing masks never enable local geometry.
- GM2 · CP1 · T6, SB-T11, LC-T10. Three admissions at 10 s block a reveal through 11 s. At 11.001 s the latest target returns once. Test manual, cue, Auto, cancellation and interrupted fades.
- GM3 · CP1 · SB-T4, P-ON1. Assert a direct swap in one draw and a black sample between fades, including Off endpoints. One stage draw after camera, mix and flash. Verify idle pass and AP-T9 FX ramps unchanged.
- GM4 · CP2 · Chrome. Check all four scenes, all six SLIT presets, mixed layers and thumbnails with global Off. No repeated geometry. Pin leaves pose, eye and background motion running.
- GM5 · CP2 · Chrome. Use M and learned MIDI. Check Russian effective status under an opposing cue. With a bright camera fixture and moving background compare stage and decoded REC frames for a single mask and whole-frame black before return. Keep evidence in scratchpad. No camera activation or audio commits.

## Integration
38b8a3ef and 5650c5b7 merged in 9da630bb and 7cc36ba3. See `scratchpad/safe-show-dec22/RUN.md` §§4, 7. The existing M shortcut was missing from MIDI Learn, so the second change also registers M. The blackout defaults to .6 s per leg. Vector Rush retains 35% intensity at rest. The old slit fields remain readable in saved documents and presets. The source shaders ignore them.
