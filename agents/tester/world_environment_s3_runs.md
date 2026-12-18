## TL;DR
The lead captured two isolated studies in order. The first tests depth-aware lighting on a moving Wolf.glb. The second tests three generated settings under the same moving camera.
All 19 modes, including both stock controls, exceed the 5 ms GPU goal. Reduced improved the mountain run only in this comparison.
The settings repeat exactly in memory with the same seed. The control points move in depth order in the main and reflected views.
Both creative decisions are pending. These branches only contain experiments under web/scripts. Neither is available in G/L.

## Freshness
18 December 2026. Lead test record for thoughts/spec_world_environment.md §1–4 and thoughts/spec_veejay_wizard.md §5. See agents/test-architect/tests_world_environment.md §1–3, agents/system-designer/design_world_environment.md §3–7 and agents/creative-director/creative_world_environment.md §6–8.

## §1 Runner
Start local Vite from the listed worktree's web directory. Set WORLD_URL to http://127.0.0.1 and the listed port. Set WORLD_OUT to the absolute evidence directory under scratchpad/world-environment. Run each command from the same web directory. The lead ran all checks. The log and exit files share the named prefix. Only complete, 3,600-frame comparisons count toward the target.

| Worktree / port | Source / evidence | Command | Exit |
|---|---|---|---|
| .claude/worktrees/we-air / 5373 | 43ed7a4 · air/43ed7a4 | npm run lint && npm run typecheck && npm test | 0 · 1592 tests |
| same | same | node scripts/world-air.mjs with guards, probe, looks and move separately | 0 each |
| same | same | FRAMES=3600 node scripts/world-direction-perf.mjs we-compare | 0 · we-compare-3600 |
| .claude/worktrees/we-places / 5375 | 49f7f04 · places/49f7f04 | npm run lint && npm run typecheck && npm test | 0 · 1592 tests |
| same | same | node scripts/world-air.mjs with places and journey separately | 0 each |
| same | same | FRAMES=120 node scripts/world-direction-perf.mjs wp-city-lit | 0 · city-120.json, spot check only |
| same | same | FRAMES=3600 node scripts/world-direction-perf.mjs wp-compare | 0 · wp-compare-3600 |

## §2 Air and shadows · T3
- C1–C3. In looks.json the BOTH pose uses one 1024² 24-bit light target, a 640×360 mirror and a 1280×720 main view. Light, mirror, mirror resolve, main and main resolve all have serial 12. Receiver reprojection error is 0.098 px main and 0.379 px mirror on the selected points. probe.json shows changes for an animated and a hidden caster. Inspect passage.jpg, casting.jpg and study.jpg for density, key reversal, upright, clear floor, foot and receiver. This does not measure every pixel.
- C4. The guard harness records 12 resizes with stable 6 geometries, 9 textures and 9 programs. Its alpha check found 183791 clear samples, 7000 partial and zero invalid. Mask and blend coverage, fault injection and the Reduced path have distinct checks in guards.json. Terminal abort in the experiment still requires reload. Editor recovery remains unproved.
- Creative QA in agents/creative-qa/critique_world_air.md found adequate evidence for review. The lateral demonstration crops the actor at the rim. Reduced weakens foot contact. The user received a comparison, study.jpg and move.mp4. The motion sample stretches 0.92 s to 2.5 s with no soundtrack.

## §3 Place and camera checks · T5
The user received places.jpg and journey.mp4. Journey plays 150 output frames per setting at 60 Hz with the same 0.92 s move stretched to 2.5 s each. No music or simulated audio event determines the location. The landmarks below project inside both tested frusta during the translation-only comparison for seed 0. This checks projection. Actual visibility still depends on occlusion. See places.json and journey.json.

| Setting | Batches / triangles per view | Near / middle / far main shift (px) | Mirror shift (px) | Layout digest 0 → 4294967295 |
|---|---|---|---|---|
| City | 2 / 1872 | 120.23 / 64.27 / 36.04 | 60.70 / 32.52 / 18.46 | 123843796 → 2956555676 |
| Mountains | 2 / 13248 | 99.32 / 62.61 / 36.76 | 50.05 / 31.76 / 18.72 | 1241049850 → 2197690627 |
| Planet | 4 / 10624 | 99.15 / 57.83 / 35.26 | 50.14 / 29.66 / 17.95 | 1839941694 → 174679763 |

All six wide rebuilds match their first PNG byte for byte. Hard camera cuts settle for 16 frames with the stock limiter enabled. The earlier f954ab3 capture exposed residual frames. The revised experiment checks the pre-limiter state before and after holding. db05007 and 49f7f04 match on places, travel, seeds and journey exports. Inspect phone.jpg at 368 px per view and travel.jpg for the moon leaving the upper edge in close-up. The setting uses mist, a moving shadow and Wet. The lighting rig's physical gantry and shaft are absent. See agents/creative-qa/critique_world_places.md §1–3.

The lead checked all 450 entries in journey.json. The pose, shot, matrix, actor and paws match across takes. Each frame has five passes with one shared serial. The city push takes a tower landmark out of view from frame 108 of 150 in the main view. All three points remain in view together for 108 main and 106 mirror frames in the city, and all 150 frames in both other settings. Tight framing does not preserve all landmarks. Across 18 generated layouts the reported build times span 0.4–3.3 ms. First and held coverage records in places.json match for all captured states.

## §4 Measured cost · T3-R7
Chrome 159.0.8154.108, ANGLE Metal on Apple M4, 1280×720 at 1×. Each mode warms for 90 frames, then measures 3600. Times are milliseconds. CPU measures submission. GPU raw measures the scene timer. The application bills a moving upper median over completed results. Neither metric isolates a single pass. A late interval exceeds 25 ms. The last column is the first cast's submit / sync pair, outside the timed window.

| Mode | CPU p50 / p95 | Raw p50 / p95 | Billed p50 / p95 | fps | Late | First |
|---|---|---|---|---|---|---|
| stock | 3.4 / 5.3 | 7.540 / 10.416 | 7.700 / 9.316 | 60.002 | 0 | 2.4 / 13.1 |
| we-control | 1.9 / 3.4 | 6.606 / 11.312 | 6.623 / 8.955 | 60.002 | 0 | 2.6 / 8.9 |
| we-off | 3.2 / 5.0 | 7.580 / 16.915 | 7.615 / 13.271 | 59.936 | 3 | 2.8 / 9.1 |
| we-air | 2.9 / 4.3 | 8.332 / 16.683 | 8.403 / 12.342 | 60.002 | 0 | 3.4 / 17.3 |
| we-shadow | 2.8 / 3.8 | 8.833 / 21.814 | 9.053 / 19.250 | 60.002 | 0 | 3.0 / 18.1 |
| we-both | 4.2 / 5.7 | 7.345 / 17.461 | 7.500 / 12.214 | 59.903 | 5 | 3.6 / 10.8 |
| we-small | 3.0 / 4.1 | 7.232 / 16.534 | 7.294 / 11.710 | 59.936 | 3 | 3.9 / 14.4 |
| we-six | 3.9 / 5.9 | 8.208 / 21.238 | 8.405 / 17.755 | 59.952 | 3 | 2.0 / 11.9 |
| we-cheap | 4.3 / 5.8 | 7.194 / 18.643 | 7.485 / 12.800 | 59.869 | 7 | 3.0 / 14.7 |

The combined case runs a 1024² light pass with 12 main and 6 mirror steps. The small case halves the map dimensions. The six case also halves steps. The cheap case additionally removes the mirror. Both and cheap have 3600 light and 3600 main resolves each. Their mirror resolves number 3600 and 0. Compare bill-we-both.json and bill-we-cheap.json for individual draws and first-use uploads. Both link 16 programs.

All nine runs recorded valid timer status, no disjoint events, zero GL errors and no unresolved queries at completion. Frames without a new result range from 16 to 222 per mode. Each logged 168 flash onsets, with at least 60 frames between onset i and i+3. This checks the event gate only. End counts returned to 0 geometries, 1 texture and 0 programs including stock. The shared Three.js lighting lookup is the likely retained texture. The identity was inferred from source. Every mode exceeded 5 ms billed p95. The combined and cheaper cases both missed the zero-late goal. Keep quality selection open.

## §5 Measured cost · T5-R7
Same machine, Chrome, resolution and timing definitions as §4. The wp modes exercise a repeating 300-frame wide, crossing and close path. Stock is a separate control. See bill-<mode>.json for the settings and bill-<mode>-raw.json for the individual frames.

| Mode | CPU p50 / p95 | Raw p50 / p95 | Billed p50 / p95 | fps | Late | First |
|---|---|---|---|---|---|---|
| stock | 4.0 / 5.6 | 4.624 / 18.964 | 4.716 / 9.601 | 59.886 | 7 | 2.6 / 28.5 |
| wp-off | 3.7 / 5.5 | 7.415 / 18.186 | 7.552 / 14.340 | 59.903 | 5 | 2.0 / 4.7 |
| wp-light | 2.8 / 4.2 | 5.717 / 14.289 | 5.779 / 10.216 | 59.952 | 3 | 2.6 / 13.5 |
| wp-city | 2.0 / 3.4 | 5.487 / 10.926 | 5.523 / 7.315 | 60.002 | 0 | 3.1 / 6.0 |
| wp-city-lit | 2.7 / 3.3 | 5.774 / 12.770 | 5.859 / 8.271 | 59.919 | 3 | 3.6 / 9.2 |
| wp-mountain | 2.4 / 3.5 | 6.433 / 16.350 | 6.435 / 13.332 | 59.753 | 10 | 2.3 / 8.8 |
| wp-mountain-lit | 3.9 / 7.0 | 9.451 / 24.444 | 9.607 / 16.556 | 59.506 | 27 | 2.6 / 9.4 |
| wp-planet | 3.9 / 5.7 | 4.517 / 17.970 | 4.580 / 11.127 | 59.853 | 8 | 2.2 / 10.8 |
| wp-planet-lit | 3.7 / 5.7 | 5.898 / 17.910 | 6.187 / 10.624 | 59.523 | 21 | 2.2 / 5.3 |
| wp-mountain-cheap | 3.9 / 5.6 | 6.497 / 17.215 | 6.577 / 11.605 | 59.770 | 12 | 5.3 / 11.6 |

With lighting, city and mountain each issue 7200 place draws per view over 3600 frames. Planet issues 14400. First use links 11, 11 and 13 programs respectively. Layout construction on these separate starts took 1.5, 6.2 and 4.2 ms. Reduced mountain uses the same digest with a 512² map, six steps and no mirror. Its measured late count and bill improve in this run. Several levers changed together. Attribute no individual saving.

Each mode has valid timer status, zero GL errors, zero disjoint events and no outstanding queries at completion. Between 87 and 212 frames per mode reused a prior billed result. Each has 168 onsets and at least 60 frames between onset i and i+3. Final counts match stock at 0 geometries, 1 texture and 0 programs. Performance remains open. The lit mountain run had 23 of 27 late intervals in its first five 300-frame cycles. Repeat that case with matched controls before assigning a cause.

## §6 Gate record
| Check | Status | Evidence or remaining work |
|---|---|---|
| S3 lighting and place evidence | Captured | §1–3. Both independent critiques found the samples ready for the user. |
| T3-R7 and T5-R7 performance | FAIL | §4–5. No waiver. The timings cover complete scene bills. |
| User visual review for 3 and 5 | UNKNOWN | Separate decisions pending. Keep the study branches isolated. |
| T-I1 to T-I3 | UNKNOWN | After visual approval plan atmosphere first, then settings. Prove commands, editor recovery, switch, save, undo, portable reload and repeat timing in G/L. |
