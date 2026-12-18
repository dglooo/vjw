## TL;DR
The World editor now shares depth, camera and lights across objects and supports local GLB import.
The user approved materials with reflections, AI-directed shots, atmosphere and procedural worlds in that order. Physics is deferred.
See §6 for progress and §7 for the sequence agreed on 18 December.
Sections 1–5 preserve the original 17 December assessment. The 15–27 day estimate covered the first release only.

## Freshness
2026-12-18, lead status update for feature/world3d at 4b1a2da. See §6 for the separate editor and prototype reviews.
2026-12-17, original static review on dev 127645f. Sources include thoughts/spec_veejay_wizard.md §5, thoughts/spec_gpu3d.md, thoughts/spec_gpu_engine.md R1–R5, thoughts/spec_world3d.md §1–2 and agents/research/_adhoc/scene_3d_gaps_2026-12-17.md §1–3.

## §1 What exists
- Reuse inventory in agents/research/research_donor_world3d.md §1–3. Wolf.glb is bundled under CC0. Existing scene documents use IndexedDB. Session-only dropped files cannot guarantee recovery after reload. Export needs a way to carry model bytes or relink them.
- Three.js scenes already have internal cameras and geometry. Grove draws instanced vegetation, rocks and beams. G places independent layers in 2D. They do not share a camera or depth test. A particle layer cannot automatically pass behind a model.
- Model uses Wolf.glb, chrome or glass, a fixed orbit and one animation. The VS3 donor retains a dropped-model parser absent from the port. Check compatibility and resource loading before reuse.
- Reuse the GPU particles, shader passes, compositor, music events, existing hardware profiles and flash limiter. A phrase cue can direct shots without adding a detector.

## §2 Eight directions in the original order
| ID | Direction | First useful result | Later possibilities |
|---|---|---|---|
| 1 | Shared 3D space | Two objects cross with correct depth, transforms and visibility in one world | Depth-tested particles, shared shadows and interactions |
| 2 | Cinematic camera | Manual framing, lens, orbit, smooth travel between saved shots | Spline paths, focus pulls, cuts every 8 or 16 bars, build acceleration, bullet time |
| 3 | Materials | Preserve model textures and physically based materials | HDR environments, liquid metal, obsidian, glass refraction, wet reflections, audio deformation |
| 4 | Lighting | Editable shared key and fill, grounded objects, controlled highlights | Moving spots, volumetric fog, light shafts, contact shadows, SSAO and emissive lighting |
| 5 | Import and animation | Local self-contained GLB, automatic framing, bundled animation, reload | Multi-file glTF, skeletal clip switching, morph targets, dissolve into particles and reassemble |
| 6 | Simulation | One repeatable fracture triggered by a drop | Cloth, flocking, 3D smoke, waves and ocean |
| 7 | Procedural worlds | One seeded modular environment with bounded draw cost | Cities, mountains, forests, planets, fractal temples, level of detail |
| 8 | AI direction | Expose validated world, asset, light and shot controls to Remote AI after the document format stabilises | Generate shot sequences with musical cues and reversible edits |

## §3 First release estimate
Planning judgement for one engineer familiar with the project, in focused working days. Includes tests. Excludes waiting for creative review, custom art production and follow-up features. The prototype is counted once.
| Work | Days | Exit evidence |
|---|---:|---|
| Prototype covering 1, 2, 4, 5 | 2–4 | Imported textured subject, crossing silhouettes, camera move, lighting, stills and timing |
| Integrate world and editor | 4–7 | Add, transform, hide, save and remove objects, preserve older scenes |
| Import and local storage | 3–6 | Picker, drop, animation, reload, replacement, missing and invalid asset recovery |
| Camera and light controls | 3–5 | Two saved shots, phrase trigger, manual fallback and shared lighting |
| Performance and regression checks | 3–5 | Repeated switches, resource cleanup, old scenes, flash checks, gates and visual review |
| Total | 15–27 | Roughly 3–5½ single-engineer weeks |

The largest uncertainties are GPU resource lifetime, model complexity and portability of saved scenes. Cost the later directions separately once a representative scene is chosen. Real-time smoke and a simple fracture need different budgets.

## §4 Scene ideas
- BLACK CATHEDRAL — Gothic nave with lasers cutting through fog.
- TITAN — A mechanical giant wakes on the drop.
- ABYSS — Bioluminescent creatures cross submerged shafts of light.
- CHROME BEAST — A liquid-metal animal breaks into shards and reforms.
- NEON PORT — Cranes, rain and wet reflections on a night harbour.
- COLLAPSE — A city breaks apart in slow motion.

## §5 When resumed
Refresh the donor and live integration findings against the active branch. Compare ways to contain a 3D world in G while preserving flat layers. Use the Tier 3 design and review process before the spike.
Proposed visual test for CHROME BEAST uses an existing animal and a foreground structure. Show a wide shot, an occlusion reversal and a close-up under warm key and cool rim. Defer fracture. Check the camera on phrase boundaries and in silence.
Measure frame times on M4 in Chrome at a recorded resolution and scale. Target 60 fps, report p50 and p95, and keep all light changes inside the existing flash rules. Show the user several frames before committing to the full build.

## §6 Status on 2026-12-18
| Direction from §2 | What the operator can use today | What remains |
|---|---|---|
| 1, 2, 4, 5 · Foundation | The G/L World layer supports shared depth, object controls, camera A/B travel, key and fill lights, local GLB animation and reload. | Final user review of the integrated editor. |
| 3 · Materials and reflections | World preserves the original model. The separate study shows chrome, copper, obsidian and a moving reflection on a wet floor. | Bring the approved look, controls, restore, save and export into World. Check GPU cost and cleanup after render failures. |
| 8 · Camera direction | Wildform Director makes local, music-driven choices within that preset. A separate 16 s World study plays a Codex-authored shot sequence with a simulated drop. | Connect the approved camera motion to the existing music engine in World. Verify preview, stop, manual takeover and revert on a real track. |
| 4, 6, 7 · Longer term | World already has basic lights. | Add atmosphere and procedural environments in turn. Defer physics. |

The material and camera studies are isolated. Keep Night Shift unchanged. The wet-floor study held 60 fps at 720p on M4, with zero late frames in 3,600. Measured GPU p95 was 8.04 ms against a 5 ms target, with the baseline at 8.05 ms. This leaves a performance question for integration.

The World review covers thoughts/spec_world3d.md §1 and agents/tester/avqa_world3d.md §1–4 at 9cf5bab. See thoughts/spec_world_direction.md §1–2, agents/creative-qa/critique_world_direction.md §1–3 and scratchpad/world-direction/lead-perf/ for the studies at fd98f9c and b26c710. See thoughts/spec_wildform_direction.md §1–2 and agents/tester/test_report_wildform_direction.md §1 at f3ad1bd for the separate preset. Both integrated features still await their final visual reviews.

## §7 User order, 18 December
The chat numbers below refer to the five remaining features. The original eight directions above retain their historical IDs.

| Chat ID | Deliverable | Original direction |
|---|---|---|
| 1 | Materials and reflections in the shared World editor | 3 |
| 2 | AI camera direction using the existing music signals | 8 |
| 3 | Atmosphere including volumetric fog, light shafts and dynamic shadows | 4 |
| 5 | Procedural worlds including cities, mountains and planets | 7 |

Chat item 4, physics, is deferred. New standalone scenes come later. The user approved the two §6 studies for World integration and delegated technical decisions.
