## TL;DR
Give the 3D engine a repeatable physical break-apart and return. Start from an assembled object made of distinct rigid parts.
Let an existing drop signal or an explicit operator action release the parts. Show gravity, spin, floor contact and a clean return.
Prove it separately. Keep Black Box, existing built-ins, saved shows and the detector intact. No preset deletions.

## Freshness
2026-12-21. User asked to start engine physics and deferred changes to Black Box. The lead chose the first simulation in agents/research/world3d_roadmap_2026-12-17.md §2 item 6. This follows thoughts/spec_veejay_wizard.md §§1,5, thoughts/spec_world3d.md §§1–2, thoughts/spec_world_direction.md §1 and thoughts/spec_world_environment.md §§1–2. It supersedes the earlier deferral for this experiment only. The settings and evidence targets below are lead choices.

## §1 Scope
R1. Keep the feature opt-in. A user can keep every existing scene and saved World unchanged. Use a separate test composition for the prototype. No editing Black Box, enabling additional lights by default, opening devices, adding network dependencies or changing the audio algorithm.

R2. In one shared 3D space, release an assembled form into individually moving solid pieces. Use a repeatable initial impulse, angular motion, gravity, floor collisions, damping and an exact return to the starting pose. The probe must let a viewer distinguish a bounce from a path reversal. State the approximations and contact limits. No requirement to slice arbitrary triangle meshes or implement fluids, cloth or soft bodies.

R3. Launch once per accepted musical event. Use the immediate native fire in ordinary mode or the accepted native or return event in Return mode. Exclude the later confirmation for camera cuts, held levels, visual-only accents and repeated reads of the same event. Respect mutes and scene targeting. Support a manual rehearsal trigger, reset, adjustable impact strength and return time. Define how retriggers, pause, seek, a long stall, silence, a second instance and layer disposal behave. Do not drive unbounded work from the beat clock. Respect the existing flash limiter. S3 can replay measured events at their original times. Identify replays explicitly. See agents/audio-dsp/audio_world_physics.md §§1–2.

R4. Treat simulation and rendering separately so the same motion can drive another model made of parts. Validate bounded inputs. Keep object and resource counts bounded across repeated drops. The same initial state and event sequence should give equivalent poses at matching times under 30 and 60 Hz playback within a stated tolerance. No persistent simulation state in the preset.

R5. Prove the interaction before product integration. Show the assembled form, initial release, first impact and return at the same angle, plus a second view showing depth. Include a short movement preview for the artist. Record timing, frame size, renderer, errors and limits. Aim at 60 Hz on Chrome, flag overruns. Get the artist's visual decision on this isolated proof.

## §2 Evidence and integration
The first design review must establish how to cover the World, lighting, camera, saved settings and editor boundaries with the smallest opt-in change. Keep work on an isolated branch through S3. Offer an independent scene or explicit control only after review. Do not install a heavy general solver without comparing reuse with a bounded implementation.

After S3 approval, verify save and reopen, old and new documents, preview versus playing, repeated transitions, disposal, recovery and no behavior change when disabled. Preserve the Russian control vocabulary. Run lint, typecheck, tests and a build on the integrated candidate. Keep evidence in scratchpad/world-physics/ and exclude music from Git.
