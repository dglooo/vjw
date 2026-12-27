## TL;DR
One scene with camera imagery excludes the global camera plate for the whole frame.
Check the actual layers of both live branches. Preserve the operator’s switch, camera feed and scene masks.
Restore automatically through the existing readiness and light gates.

## Freshness
2026-12-28, 02882939. Rechecked agents/research/_adhoc/multicam_inputs_2026-12-23.md §§1–3 against the current multicamera code. One plate still follows the stage mix. Paths below are under web/src/.

## Chosen variant
Tier 2, agents/STATE.md HEAD, 2026-12-28. The user’s rule narrows thoughts/spec_camera_frames.md §§1–3, R4–R6. See thoughts/spec_veejay_wizard.md §§2,5.

## Checkpoints
**CP1** Freeze the internal rule that any on-stage camera image, cutout or matte wins, including on the first frame of a transition. No saved format or playlist changes.
**Demo** In web/ run `npm run dev`. Select a local person video and enable a global camera look with C on ВЫШЕ КРОН. Switch to ВЫШЕ КРОН · КАМЕРА and back. Only the scene’s own portrait appears during the camera scene. The global look returns on the plain scene.

## Steps
### [x] S1.1
Invoke the `ponytail` skill (full) before writing code.

**Scope** One patch in gl/live.ts, camera/users.ts, camera/overlay.ts and camera/overlay.test.ts. No dependencies, donor copies or prerequisites.

**Why here** app.ts:907–944 selects the shot and steps the overlay before applying a cue preset at 1003–1015. gl/live.ts:1418–1438 applies glides and temporary fragment values inside render. gl/engine.ts:339–352 draws from and optional to before checking the single stage slot. A lookup by edited ID, stored doc or prepared camera users misses this ordering. GROUPS.camera in library.ts:75–100 omits Portal, Echo and Toy channels and includes tracking-only scenes. Keep library behavior intact.

**RED first** Extend the reload fixture at camera/overlay.test.ts:242–255. Demonstrate the current plate still drawn on entry using the new stage signal through a test seam with a no-op baseline if needed. Give the lead the focused Vitest command and wait for a behavioral failure before fixing it.

**GREEN**
1. In gl/live.ts:1225–1241 report camera use only from successfully drawn stage layers after the hidden-video check, before the direct return. Skip tiles (own). Inspect effective node def.id and u, layer mask and existing parsed Toy passes via readsCamera. Use a small synchronous signal in camera/users.ts shared by live and overlay. Keep counters independent. No shader parsing, GPU readbacks, or new allocations per draw.
2. Either layer mask, a Toy camera/mask channel in generator or FX, or these native/ suffixes count. camera, outline, face-cuts, echo-skin, portal, echo, iris-core, atletika-dj, ridgeline, canopy-cam, black-box, black-box-tesseract, black-box-live, black-box-red-shift-three. Also count negative-type only for style 0, slit-vision only with gaze off, dead-signal with reflection positive, and black-gravity, stereo-lenses, split-flap, unzip, shadow and short-circuit with camera enabled (>0 or true). Respect defaults already applied by live.ts:673. Keep the reservation through changes in person presence, opacity bindings and source readiness. Exclude video clips, generated portraits, tracking-only scenes (alter-ego, the-choir, wall-of-eyes, membrane), points channels and presence bindings alone.
3. In camera/overlay.ts:270–335 accumulate ownership across both draws. On first claim veto immediately via the existing picture-loss path, clear the slot, release only the overlay lease, charge the shared gate once if lit or rising. Repeated claims must not move its deadline. A normal hide ramp alone can overlap for 0.7 s. Use last frame’s claim at camOverlayFrame to prevent repeated requests, then reset for this frame’s draws. Expose current suppression OR fragment hide in camOverlayStatus. Allow normal recovery on the next tick after a clear frame. Preserve C/MIDI, storage, editor/shader suppression, camera takes and flash protection. Leave stageMask (geometric patterns), scene art and capture alone.

**Frame identity** Prefer stamping the claim with engineFrame() (gl/engine.ts:306–309,324) for automatic reset. Both branches share a stamp. Query it during status reads and the next pre-render tick, when it still denotes the last completed frame. The first claim must also veto synchronously before the engine tests the slot. Stub this clock in the overlay test.

**Vitest** X1 table-test actual native modes and saved copies by ref, masks and Toy camera/mask versus points. X2 start fully lit or mid-rise with corner, cutout or custom. Claim on either branch, then draw plain. Assert zero opacity and empty slot immediately, suppressed true even with C off, one independent scene lease surviving. X3 sustain 120 frames, toggle C and change look while suppressed. Assert no gate churn or lease reacquisition. Clear to plain, check gate spacing, matched-mask recovery, fragment hide and manual off. Keep existing T29 and SB-T5/11 green.

**Done-check** Lead runs scoped RED and GREEN, then `npm run lint && npm run typecheck && npm test` from web/. Chrome X4 runs the demo headless on localhost with a local clip. Sample programStatus().camera during both fades and at rest. Assert visible false for every camera branch, then automatic restoration after readiness. Repeat exit with C switched off during exclusion. Check a camera tile or prepared next scene never suppresses plain output.

## Acceptance mapping
All criteria map to CP1 / S1.1. User exclusion and transition coverage use X1–X4. Camera frames R4 uses X2–X3 and T29. R5–R6 use X3–X4 and SB-T5/11. No new creative, layout or recording surface.

## Gate record
S1.1 passed at 3e755213 on 2026-12-28. Lead evidence in `scratchpad/camera-overlay-28/RUN.md` §§1–3. X4 exercised Iris Core and a direct native camera layer with a controlled Chrome video fixture. The corner and the matched cutout each passed seven checks.
