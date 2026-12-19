## TL;DR
A VJ should be able to frame the performer over any running scene and tune the cutout without leaving the stage.
Add a side editor for placement, scale, shape, source crop, background and person mask.
Keep the existing one-click streaming looks and their controls intact.

## Freshness
2026-12-20 · user brief at 6772aee. See `thoughts/spec_veejay_wizard.md` §§2,4–5, `thoughts/spec_camera.md` §§1–4 and `thoughts/_archive/creative-engineering-sdlc-v1.2.md` §§3,5.

## §1 Intent
Treat the performer as part of the artwork. Let the operator place a portrait, a narrow strip or a free standing silhouette with deliberate headroom. Keep the original scene running. The operator needs to see both the frame and its subject while adjusting them. No person or room should unexpectedly appear on output.

## §2 Scope and boundaries
One global camera overlay and one input at a time, including the existing video option. Preserve the old looks for streaming. Keep hotkeys, privacy, source lifecycle, output recording, flash protection and editor suppression intact. No new ML model, generated scenes, external service, microphone or physical capture during testing. A person mask can include everyone in frame. Do not promise identity selection without evidence.

## §3 Acceptance
- R1 Open and close a side editor from the live camera controls. See changes on the running scene. Opening the editor alone never acquires a device or exposes a hidden picture.
- R2 Position and resize freely, with a way to re-centre. Change the crop inside the frame separately and keep correct aspect ratios. Aim for direct manipulation plus precise controls.
- R3 Choose recognisably different shapes, including a clean rectangle or strip, a curved frame and an unframed person. Tune frame edges and avoid an imposed bright outline.
- R4 Choose original camera background, a person over the scene, or a replacement background with configurable colour. Tune the person mask boundary and softness. Missing source or mask cannot expose the original background in cutout modes.
- R5 Switch between prior streaming looks and custom framing without losing settings. Keep validated custom settings across scene changes and reload. Include reset and a fast way to hide the image.
- R6 Use one stage composite for live and recorded output. Handles and the panel stay out of recording. Avoid stretching, hidden controls, jumpy drag and unintended shortcuts. Preserve camera-off, hidden, C, MIDI and L/G behaviour.
- R7 Show the user an isolated visual prototype on a local clip for the creative decision. After approval, exercise layout, rendering, persistence, hotkeys and fallback states in Chrome alongside automated gates.
