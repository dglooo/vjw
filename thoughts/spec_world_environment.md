## TL;DR
Extend the World editor in the order approved on 18 December. First give moving objects fog, shafts and dynamic shadows. Then build seeded environments for the same camera and lights.
Keep existing scenes unchanged when effects are off. Give the operator a predictable cost and a quick way back to a clean stage.
Use one camera move to judge depth and contact. Keep physics and new standalone scenes out of scope.

## Freshness
2026-12-18, lead intake at 9d9cd59. See agents/research/world3d_roadmap_2026-12-17.md §7, thoughts/spec_veejay_wizard.md §5, thoughts/spec_world3d.md §1, thoughts/spec_world_direction.md §1 and thoughts/spec_gpu_engine.md R9–11. Chat IDs 3 and 5 identify the two milestones below. The proposed controls and proof shots are lead choices.

## §1 Atmosphere · chat 3
- R1 Give the operator a depth-aware illuminated volume. Make density and tint adjustable. A nearby imported model stays readable while a distant structure recedes. A shaft must occupy space as the camera moves and stop at opaque surfaces. Compare the same exposure and pose when disabled. Preserve transparent areas of a plain World and other layers.
- R2 Tie shadow direction and softness to a local light and a receiving surface. Show a moving, articulated silhouette on the floor and a second object. Change the light direction with the camera fixed. Check feet, thin edges, reflected detail and disappearance when a caster is hidden or replaced. Bound the light volume and shadow work. Keep existing wet and reduced modes usable.
- R3 Use existing camera travel and direction. Keep light continuous in silence. If music drives an effect, use existing signals and smooth movement, route light impulses through the global flash gate. No new detector. No additional automatic camera owner.

## §2 Procedural worlds · chat 5
- R4 In the same World, offer distinct seeded city, mountain and planetary environments. The operator can reproduce, vary and remove each. Keep the subject's stage clear. The same settings must reconstruct the same layout after reload or export and import. Serialize only bounded settings.
- R5 Demonstrate actual parallax across at least three depth ranges. Use geometry or depth-aware rendering where the subject can occlude scenery. Preserve the shared camera, lighting and atmosphere through a move. Check close and wide framing, clipping, seams and horizon stability. Cap work regardless of the seed or travel duration.

## §3 Shared acceptance
- R6 Expose both milestones as optional World settings in G and L. Follow the existing history, validation and portable paths. A failed edit must leave the current scene usable. Restore the prior look on undo and remove temporary state on switch, resize, replacement or context loss. Preserve legacy documents and existing remote restrictions. No external assets or new service.
- R7 Test an unchanged control then each effect, combined settings and a cheaper path. Report Chrome M4 1280×720, output scale, renderer, first use, timed GPU p50/p95, 60 fps target, late intervals, draw counts and resource lifetime under repeated edits. Report any 5 ms overrun separately. Never bypass the flash limiter. Keep missing measurements explicit.

## §4 Creative proof
Begin with a low industrial side light passing through structure above an animated actor. Show a clear foreground, a shadow crossing a bright receiver and a restrained shaft behind the subject. Compare identical poses off and on, then pan across the light. Preserve eye detail and moving reflection.
After that, use the same travel for a city canyon, a ridgeline and a curved planetary horizon. Show a repeated seed and one alternate layout. The operator should recognize each place at phone size.
Show an isolated S3 study before integration and repeat S7 in the actual editors. Do not modify Night Shift or another shipped preset. Exclude physics, fluid simulation, breakage and collisions.
