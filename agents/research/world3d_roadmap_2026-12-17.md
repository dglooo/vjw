## TL;DR
The World editor now shares depth, camera and lights across objects and supports local GLB import.
The editor supports materials, reflections, music-cued camera takes and three seeded places. The user selected places before the separate atmosphere review. Physics is deferred.
See §6 for progress, §7 for the sequence agreed on 18 December and §8–9 for controls.
Sections 1–5 preserve the original 17 December assessment. The 15–27 day estimate covered the first release only.

## Freshness
2026-12-18, lead status update for feature/world3d. Editor evidence at 85b180a and 8cb3127. Places timing at 81eee95. See thoughts/spec_world_environment.md §2–4 and agents/tester/test_report_world_places.md §1–4.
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
| 3 · Materials and reflections | Edit each model in G or L. Chrome, copper, obsidian, original materials and a live wet ground are available. Undo, save, portable reload and interrupted draws were checked in Chrome. | T6 and T13 exceed the 5 ms GPU target. Final visual review pending. |
| 8 · Camera direction | World can validate a Codex reply, preview it, arm one eight-bar move, hand off to A/B and save a take. Bunker triggered a real Codex take exactly on bar 8. | Final visual review and T6/T13. Wildform Director remains specific to its preset. |
| 4 · Atmosphere | Isolated study 43ed7a4 shows shafts cut by structure, mist, moving shadows and a Wet reflection. | User look decision, then G/L settings, recovery, cost and final checks. |
| 7 · Procedural worlds | City, Mountain and Planet run in G and L, also with an empty cast. Verified undo, restore, replay, recovery and export/import for both seed limits. The Wet surface reflects the current setting. | T5-R7 exceeds the GPU target. Mountain has intermittent late frames. User review of the integrated visuals is pending. |
| 6 · Physics | Deferred by user. | No work scheduled. |

Night Shift keeps its original defaults. At 85b180a, M4 Chrome at 720p with a directed take measured 59.986 fps and one late interval in 3,600. Billed GPU p95 was 8.57 ms stock, 13.84 ms Reduced, 9.35 ms Wet and 9.14 ms directed. Values varied across runs. Each exceeds the 5 ms target. See agents/planner/plan_world_direction.md §2 and its gate record.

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

The earlier approval covered chat 1 and 2 at the study stage. Final review is still open. After seeing separate reviews for chat 3 and 5, the user selected places (“Го миры”). Places are now integrated independently. The separate light rig, volumetric pass and dynamic shadows remain in the atmosphere study. See thoughts/spec_world_environment.md §1–4, agents/tester/world_environment_s3_runs.md and agents/planner/plan_world_places.md.

## §8 Using the editor
1. Open a World in G or L. Select an actor, change **Finish**, then tune its surface. **Original** restores the model's authored materials. **Ground → Wet** adds the reflected pass. **Reduced** skips it. Make all cast and view edits before requesting a take.
2. Under **Camera direction**, choose **New request** and **Copy request**. Give the text to Codex outside the app. It contains a framing brief, the camera schema, a one-use ticket, available anchors, aspect, normalized dimensions and crossing timing where supported. The exchange sends no files or video.
3. Keep the same editor and viewport. Paste the plain JSON reply and press **Validate reply**. **Preview now** plays a 16 s take after the approach. **Arm** waits for the next eligible eight-bar boundary. **Play now** starts without a lock.
4. **Stop** holds the running shot. **Revert** returns to the operator's starting view. **Travel to A/B** takes over. Use **Apply take** when stopped or back in manual control. Save the scene to keep the take. A reopened scene starts idle.
5. **Replay** and **Arm saved** use the saved path locally. The applied move can continue with the inspector closed on the same scene. Keep the scene held for live use. Editing, switching scene or resizing invalidates the current exchange. Preview drafts expire on closing the inspector.

See thoughts/spec_world_direction.md §1–2 for exchange boundaries and scratchpad/world-direction/integrated/f7c4961/wd24-fresh/probe.json for the camera checks.

## §9 Choosing a place
1. Open G and choose **+ World** for an empty layer or **Night Shift** to start with both actors. In L, expand the World layer of the edited scene.
2. Pick **City**, **Mountain** or **Planet** from **Place**. The first layout uses **Seed** 0. Changing the place keeps the number. **Vary** adds one and wraps after 4294967295. To recall a layout, enter the number and press Enter.
3. Try **Ground → Wet** to reflect the setting and actors. Travel to the other camera to see the depth. The current model, finish, lighting and saved camera settings remain editable.
4. Save the scene to keep the choice. **Place → Off** returns to the original backdrop and removes the place record. Undo restores the previous choice and its seed. No generated mesh data is stored in the document.

The operator selects the environment. The existing director can start the camera on a musical phrase. The 13-second Bunker demonstration combines three recordings with manual cuts. All three final runs started on the detected frame. Across cold starts the detector marked bar 8 between 14.866 and 15.215 seconds. See agents/hardening.md for the comparison.

On an M4 with Chrome at 1280×720, each place ran at about 60 fps. In the main 3600-frame runs, City and Planet had zero intervals above 25 ms. Wet Mountain had three, then eight in a repeat. The three places had a billed GPU p95 of 8.90–14.12 ms. Off was 8.90 ms in Reduced and 15.23 ms in Wet. All exceed the 5 ms goal. See agents/planner/plan_world_places.md §Cost for the measurements.
