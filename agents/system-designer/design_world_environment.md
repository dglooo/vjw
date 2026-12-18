## TL;DR
- First prove one directional depth map drives the interrupted beam and the moving shadow across a floor and a block.
- A integrates air up to the visible hit in each view. B integrates in surface shaders. Prefer A for imported materials.
- Only after the light study, put finite seeded scenery around the same lane. Keep the existing World camera and compositing chain.

## Freshness
2026-12-18 · brief 85b180a. Renderer facts from agents/research/research_donor_world_environment.md §§1–4 at 943f124. Timings at 2550f50.
Inputs under thoughts/ include spec_world_environment.md §§1–4, spec_world_direction.md §1, spec_veejay_wizard.md §§5–6 and _archive/creative-engineering-sdlc-v1.2.md §§3,5.
Use agents/creative-director/creative_world_environment.md §§1–8, agents/research/research_donor_world3d.md §2 and agents/planner/plan_world_direction.md §1 and Gate record.

## §1 Constraints and contracts · both variants
- R1–3, C1–4 precede R4–5, C5–6. R6–7 apply throughout. Two independent opt-ins inside one local World. No new scene, preset edits, physics, service, detector or dependency.
- Under web/, world/spec.ts extends v1 with optional validated records. Light study fields are air and shadows booleans, density and softness finite in [0,1], tint RGB24 and an independent slot rig flag. Place fields are kind (city, mountain, planet) and uint32 seed. Omission means off. Freeze layout rules for v1.
- The rig supplies actual opaque slats, crossbar, upright and low pale block, fixed beside the actor lane. Keep it enabled in matched lighting comparisons. Ground stays operator-selected. Plain World gains no automatic floor, backdrop or fog coverage.
- editor/World.tsx uses shared G/L history through gl/live.ts. Reject malformed values and extra keys before mutation. Round-trip settings via session, library and portable paths, never derived geometry, GPU state or transient quality. Preserve asset leases, direction safeguards and remote refusals.
- scenes/world.ts poses once. three/world.ts supplies frozen view, key, frame identity and visible cast to three/atmosphere.ts. Use actual A/B or directed travel, including stop, silent 16 s preview and armed phrase8. No camera or gait writes. Light and scenery stay steady. Keep all output upstream of the existing flash gate.
- Both off use the untouched draw, materials, clipping and target path. No new draws, variants, samplers or buffers there. Place alone skips light work. No frame history.

## §2 Shared illumination · R1–3, C1–4
- One World-owned orthographic depth pass along the existing key before either eye, even for air alone. Reuse Three's camera and DepthTexture. Keep global renderer shadow configuration unchanged. Clear to far every frame.
- Fit a fixed stage box around the lane, receivers and overhead slot including upstream caster reach. Snap the projected center to map texels. Never chase animated bounds. Fade effects within its borders, reject samples outside. Far scenery never expands the map.
- Draw visible opaque and MASK casters with equivalent depth materials, preserving skinning, cutoffs, UVs, sidedness and deformation. Exclude BLEND, dust, contacts and sky. Verify parity before supporting a material. Never substitute a solid cutout or stale pose.
- world/hall.ts floor and the block share a light-space visibility function. Compare linear orthographic depth with slope-aware bias. Estimate nearest blocker gap with four taps, widen a capped four-tap comparison filter with gap × softness. Check acne and detached feet at grazing incidence.
- Attenuate direct key light only. Keep fill, floor seam, contact detail and reflection. The block can cast and receive. The contract requires these explicit receivers, with imported actors as casters. Arbitrary imported receiver materials remain outside this proof.
- Clip each eye-to-hit segment to the stage light box and slot envelope. Integrate fixed midpoint samples of warm key visibility and cool mist with exponential extinction, near clear ramp and bounded optical depth. Use world distances. The bar cuts the lit term, the upright truncates the path. Keep exposure fixed and avoid adding a second distance fog on enabled surfaces.

## §3 Variant A · per-view resolve · M
```mermaid
flowchart LR
  Pose --> LightDepth
  LightDepth --> WetView --> WetAir --> MainView --> MainAir --> Host
  LightDepth --> MainView
  LightDepth --> WetAir
  LightDepth --> MainAir
```
- For air, render each view into its own zero-sample linear half-float colour plus nearest depth texture. Resolve into the existing destination, never read an attached output. No MSAA resolve. Shadows alone keep original view targets.
- In three/atmosphere.ts a full-screen triangle reads colour, depth and light depth. Supply inverse projection-view, eye, viewport, light transform, box, tint, density and key per draw. Reconstruct the first opaque hit by homogeneous division, guarding clear depth and invalid w. Respect the actual sky hit.
- In three/mirror.ts Wet hides the floor. Use the reflected eye and inverse oblique projection. Start integration at the reflecting plane crossing, skipping invalid intersections. Resolve before the floor samples Wet. Main air stops at the floor, avoiding duplicate extinction. Reduced skips the entire reflected branch.
- Blend transmittance × linear RGB plus integrated radiance. Copy alpha exactly and pass through zero-alpha or clear-depth pixels unchanged. BLEND over opaque and additive particles inherit the opaque endpoint. Inspect against a contrasting lower layer. No claim of volumetric transparency.
- Imported beauty materials need no light sampler. Count +1 for lit receivers including Wet, three for resolve, plus actual mask and bone demand in depth draws. Risk is full-screen bandwidth, especially at output scale above 1×.

## §4 Variant B · forward integration · L
```mermaid
flowchart LR
  Pose --> LightDepth
  LightDepth --> WetSurfaces --> MainSurfaces --> Host
  LightDepth --> MainSurfaces
```
- Instead of camera depth targets, three/atmosphere.ts applies one shared GLSL function to cloned opaque and MASK beauty materials, floor, rig, sky and place. Integrate to each actual world fragment after deformation and cutout. Depth testing selects the visible endpoint. Preserve alpha and skip transparent draws.
- Both eyes use §3 order and plane trimming. Existing view attachments suffice. Add one light sampler per participating material, shared with receiver shading. No resolve. Extra overdraw, shader permutations and incompatible imports are the tradeoff. Reject unsupported candidates before activation.
- Both use installed Three r187 (MIT). Adapt only the algorithm from its GodraysNode example. Cloud Ten, VS3 and landscape stills inform composition only. No TSL, donor copies or external assets. Credit any later ports per spec §6.

## §5 Places · both variants · R4–5, C5–6
- world/places.ts builds one disposable group and bounds per validated change. Hash the seed with stable cell IDs. Vary setbacks, saddle or moon within fixed cells. No frame randomisation, streaming, tiling, camera-relative offsets or seed-dependent retries.
- Anchor to the same stage origin and up axis as the floor. Reserve the lane and travel corridor. For the controlled take, map near, middle and far bands beyond the lane at roughly 1, 3 and 8 lane widths. Verify projected displacements using actual cameras. Keep the skyline away from the eyes.
- City uses ≤96 Three instances across three setback bands with a sky gap and sparse cyan strips. Mountain uses a continuous ≤96×64 cell indexed heightfield with shelf, saddle and warm serrated crest. Planet uses a basalt ledge and two ≤64×32 segment spheres for a detached crescent and a large blue limb with black separation.
- Use opaque depth, the same key, air and Wet eye. Preserve silhouettes without colour. Fit far to the union of stage and place per view, preserving actor framing, near precision and directed pose. Keep the sky beyond scenery and hide perimeter edges beyond sight lines. Verify wide and close clipping for both eyes.
- Keep place surfaces out of the shadow pass beyond the local box. Bound additions per view to ≤8 material batches and ≤16k triangles. Compare repeated layout coordinates after undo/reload/reimport and changed silhouettes with another seed.

## §6 Ownership and failure · R6
- Keep the existing Three host, target ownership and raw GL boundary. All draws stay inside the guarded frame. Restore camera, visibility, material, target, viewport, scissor, clear state and renderer caches on every exit. Verify high texture units and the next layer.
- Preflight actual sampler limits, depth format, framebuffer completeness and linked variants. Build only changed resources. Stage candidate targets on resize. Commit at the first valid draw for the current generation, then release superseded resources exactly once. Discard stale candidates.
- Reject bad edits without advancing history. On runtime failure report degraded status, bypass failed air or both light effects if the map fails. Keep Reduced for mirror failure. Clear invalid references, never reuse previous light or Wet pixels. No per-frame retry loop.
- Release owned attachments, clones, variants and generated buffers on disable, replacement or switch. Invalidate pending work on loss, make no GL calls after abort and rebuild from validated settings on recovery. Never dispose shared assets or host targets.

## §7 Isolated proof and budget · R7
- Unmerged S3 on the real World path, bundled Quaternius Wolf.glb (CC0), original coat, controlled slot rig, bright floor strip, block and Wet. Use fixed exposure, pose, lens and time. No place in the lighting study. No editor or persistence fork.
- Show off, air, shadows, both, reversed key, a planted and lifted paw, bar gap and upright crossing before/during/after, then close eye. Hide and replace the caster. Include plain World over contrast, MASK and BLEND. Inspect reflected paw against same-frame pose and compare Reduced.
- Probe light depth and both camera hits at known points. Tag light, Wet, main and resolves explicitly. Log frame IDs, draws, dimensions, first compile/upload, GL errors and live resources. Inject failed allocation, shader and mirror failures. Repeat resize, loss and switch. Check no retained growth.
- Test 1024² light depth and 12/6 steps main/Wet. Cheaper trial uses 512², six main steps and Reduced. Change one lever per timing comparison. If fill dominates, trial half-width and half-height air with depth-aware upsampling, retesting thin edges. No cheaper path may fake a moving cast.
- Only after lighting review, replay identical travel for all three places, repeat seed and alternate. At S3 allow a study-only settings round-trip, mark real portable checks pending. Repeat creative §7 sheets uncropped at 360 px wide at S7 with G/L, including actual reimport.
- Use world-direction-perf.mjs and world-direction.mjs hooks, correcting auxiliary attribution. Chrome M4 1280×720 at 1×, 90 warm then 3600 measured per control, isolated, combined and cheaper case. Record renderer, scale, CPU, raw and billed GPU p50/p95, late intervals >25 ms, flash onsets and evidence per §1 Runner evidence.
- Target 60 fps, zero late and ≤3 flashes/s. Report billed p95 >5 ms separately. Prior stock/Reduced/Wet 8.276/13.918/14.762 ms missed 5 ms despite zero late. These are whole bills. No incremental budget inferred. Missing timers remain UNKNOWN.

## §8 Comparison
| Choice | Extra air work | Main risk |
|---|---|---|
| A · M | One colour-depth pair and resolve per active eye | Bandwidth and oblique depth |
| B · L | Fragment march per shaded surface | Material compatibility, overdraw and sampler limits |

## §9 Research gaps
⚠️ Assumption, needs confirmation. Both depend on a readable light depth attachment, caster deformation parity, stable box fit and a guarded pre-Wet draw. A also needs camera depth precision and B needs compatible material injection. Actual costs, sky clearance, extreme travel and shadow softness remain unmeasured. If light depth fails, stop the study and report the failing format or draw.

## §10 Recommendation and decision needed
Lead pick A for the isolated study. It keeps imported beauty shaders intact and exposes both occlusion boundaries for inspection. Allow B as a separately measured swap only if camera depth or resolve cost fails. Keep identical light, poses and receivers. Preserve the user's creative review before integration.
