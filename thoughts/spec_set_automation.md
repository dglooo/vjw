## TL;DR
Build a repeatable show inside Set. Let the operator combine timed passages, changing masks, effects and reactions to successive drops.
SLIT VISION II is the first recipe. Keep the original woman, the existing presets and the manual performance controls.
The first version reuses the current live detector and playback clock. It needs no track preparation.

## Freshness
2026-12-20. Based on the operator request and thoughts/spec_veejay_wizard.md §§1–2, 4–7. Baseline 34a5748. Recheck if Set, scene presets, the stage mask or arrangement events change.

## §1 Intent and boundaries
The operator should be able to set up a long passage once, replay it, and leave it running through a DJ set. Keep the controls close to the current cue list. The mood starts still. A cut in the light reveals the eyes. On impact the gaze darts and the contours flow. Other cues can do something different on the next drop.

The user requested separate library entries on 2026-12-20. The first SLIT VISION keeps Journey, Eyes and Gaze with the woman/man controls. The Tier S addition SLIT VISION II (`builtin:slit-vision-ii`) holds Clean Drop, Original and Phaser. Use that second entry for the template. Clean Drop starts on the clear monochrome female plate. The drop illuminates the moving eyes and contour waves. It settles back onto the photo.

This playback change consumes the existing musical events. Preserve the flash gate, live and file inputs, overlays, hotkeys, and existing saved documents. Keep the work local. Exclude detector tuning, camera activation, camera-only compositing changes, new dependencies and an additional timeline engine. Evaluate how a camera can already use these masks and document the scope.

## §2 Acceptance
- R1. Let the operator create, edit, save, reopen, export and import named cue sequences. The same scene can appear several times with different presets, masks and effects. Legacy sets keep their behavior. Reject malformed new values at the trust boundary with an explanation.
- R2. Allow a cue to respond to the next detected drop. A single detection advances at most once. Distinct drops can trigger different changes. Preserve bars, hold, timecode, manual advance, lock and wraparound. Give the operator a way to keep playing if no drop arrives. Define precedence at collisions.
- R3. Provide an explicit per-cue stage mask and a visible effect choice. Keep the live defaults available. Choose a scoped override with predictable restoration on cue exit or disarm. Keep the saved scene, manual mask and unrelated camera settings intact. Follow the existing safety pipeline.
- R4. Make the active cue and its timing condition understandable in Set. Offer an editable SLIT VISION II starter that can run unattended and loops. Include a clean female passage, a mask change, a visible drop reaction in Phaser or Clean Drop and a later contrasting treatment. Let the operator opt in. Never overwrite existing sets.
- R5. Verify the actual effect reaches a visible frame even with same-scene preset changes. Verify consecutive drops, quiet/no-drop progress with a timer, replay and manual escape. Test persistence, invalid data, unchanged old sets and restored live controls. Test in isolated Chrome with a local music fixture and no real devices. Record evidence. No new flash path.
- R6. Report whether the camera can use stage geometry today, where the mask acts, and what a separate camera-only option would require. Do not open the user's camera.

## §3 Delivery
Use the nonvisual Tier 3 playback workflow in thoughts/_archive/creative-engineering-sdlc-v1.2.md §3 and §15. Review the existing Set UI in Chrome. Show an actual short musical example. Use Voltage — Godzilla for the new scene, and exclude Bunker from previews. Keep audio and raw captures in scratchpad only. The lead runs gates.
