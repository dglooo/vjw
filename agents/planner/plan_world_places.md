## TL;DR
Add City, Mountain and Planet to the shared World editor. Keep existing documents unchanged until the operator picks a place.
Build the seeded geometry once per change. Check it in a guarded draw before accepting an edit.
The editor, portable replay and the two views work together. The 5 ms budget remains open. The isolated sky ordering experiment stays out of the integration branch.

## Freshness
2026-12-18 · feature/world3d at b726a9c. Scope from thoughts/spec_world_environment.md §2–4 and thoughts/spec_veejay_wizard.md §5–6. Use agents/research/research_donor_world_environment.md §1, §3–4, agents/architecture-skeptic/challenge_world_environment.md §1 C10 and agents/tester/world_environment_s3_runs.md §3, §5–6. Test IDs below refer to agents/test-architect/tests_world_environment.md §2–3.

## Chosen variant
Lead chose A in agents/system-designer/design_world_environment.md §1, §5–7. On 2026-12-18 the user approved chat 5 at 49f7f04 (“Го миры”, agents/STATE.md HEAD). This supersedes the order in the design and matrix. Integrate places independently. Hold chat 3, its rig, volume, light map and T3 tests. Preserve the existing light path and use place surface distance haze. S3 included extra lighting. Review the resulting difference at S7. No waiver for T5-R7 or prior T6/T13.

## Checkpoints
**CP1 · S1.1–S1.4.** Freeze World v1 `place?: { kind: 'city' | 'mountain' | 'planet', seed: number }`, exact uint32 seed, omission for Off, v1 cell hash and ordered geometry. Existing G/L edits, portable format, camera ownership and output pipeline stay in place.
Demo from web/ with `npm run dev`. Open an editable copy of Night Shift in G or L. Play a local track, choose World → Place → City, set seed 0 and travel A/B. The running cast retains its motion against three depths. Try Mountain and Planet, vary, undo, then select Off to recover the original hall. Repeat in the other editor.

**CP2 · S2.1–S2.2.** Freeze the same document contract and the matched camera, seed, frame and timing fixtures below. Demo in the dev app. Export the edited World, reimport it, replay the same move with Wet and check the landmarks. Compare each place at phone size. Check Off over a contrasting layer in a plain World.

## Steps
One frontend-coder worktree per step, in order. Paths relative to web/. Each done-check includes lead-run `npm run lint && npm run typecheck && npm test` and the listed headless Chrome check on that SHA. Use a clean local Vite server. Record SHA, command, exit, browser and raw evidence in `scratchpad/world-environment/editor/<sha>/<case>/` outside web/. No npm additions, donor copies, preset or user scene edits, external assets, physics or study branch merges. No committed audio. Reuse current Three (MIT) and bundled Wolf.glb (Quaternius, CC0). The only study implementation authorized for adaptation is the project's own we/places 49f7f04 web/scripts/world-places.js L1–286. Keep probes and digests in tests/scripts.

### [x] S1.1 · Validate settings and build layouts · no dependencies
Invoke the `ponytail` skill (full) before writing code.

Modify src/world/spec.ts. Add src/world/places.ts and src/world/places.test.ts. Validate both fields strictly in parseWorld. Reject null, arrays, missing or extra keys, unknown kinds, numeric strings, fractions, nonfinite or out-of-range seeds before mutation. Preserve legacy tolerance outside the record. Return fresh settings only.

Build a detached, disposable Three group and bounds in stage coordinates. Keep the study hash, shapes, surface detail, procedural skies, depth and distance tint. Use the World key in both views. Preserve the open city lane and sparse lit strips (≤96 box instances), contiguous shelf, saddle and warm crest (≤96×64 indexed grid), basalt shelf, detached crescent and blue limb (two ≤64×32 spheres). No frame randomization, streaming or retries. Keep opaque surfaces beyond the actor corridor. Sky must remain behind scenery. Count it in the caps. Release partial builds too.

Vitest T5-R4, T5-S3, T-I1. Test all invalid classes and legacy omission. For each kind rebuild 0 and 4294967295 twice, compare ordered vertex, index and transform bytes including instances, assert distinct alternate silhouette landmarks, fixed clearance, finite bounds, ≤8 batches and ≤16000 triangles per view. Check a spread of interior seeds. Browser check via Vite module import, build each twice and compare to the S3 digests in world_environment_s3_runs.md §3. Explain any intentional sky adjustment separately.

### [x] S1.2 · Draw and replace safely · needs S1.1
Invoke the `ponytail` skill (full) before writing code.

Modify src/three/world.ts, src/scenes/world.ts and src/scenes/world.test.ts. Keep one current group per stage. Compare kind and seed by value. In createWorld.edit after validation and before releasing actors, invalidating direction or changing spec, exercise a changed place in a guarded first draw at the current pose. Use the existing installing/first-use fresh-target path so failure propagates synchronously through panel.setWorld before document, draft or inverse history writes. Do not step time or mixers for this check. Handle initial restore on first draw, including empty casts. Keep an initial failure visible in status with a usable base World and no repeated retries.

Retain prior group, target and exact visibility until success. For Night Shift capture only hall-owned backdrop, trusses and dust before actors attach. Suppress those while a place is present. Keep lights, contacts, floor, cast and motion. Preserve plain World ground choice and restore transparent holes on Off. Keep actor-only Frame, pose, lens and near precision. Extend clipping for actual place and sky extents in beauty and reflected eye. Keep the sky clear of the distant limb and the old radius-65 shell. Preserve Wet and its Reduced fallback, finishes, flash gate and subsequent layer.

Restore state on failure, including camera, visibility, target, GL bindings and renderer caches. Dispose rejected or superseded resources once. Never re-enter a poisoned Three render list. Respect loss/abort, resize, replacement and switch ownership. No GL after loss. Reconstruct from validated settings on recovery.

Vitest T-I1, T-I2, T5-R5. Simulate rejected candidate and interrupted restore, assert old spec, cast, motion and next healthy draw. Check unchanged settings avoid rebuild and removal frees once. Browser via existing panel.setWorld on an editable copy, switch through all three with Wet then Off. Compare current and mirrored frames, malformed edit rollback and exact hall restoration.

### [x] S1.3 · Offer Place in both editors · needs S1.2
Invoke the `ponytail` skill (full) before writing code.

Modify src/editor/World.tsx and src/world/places.test.ts. Add a visible labeled Place selector alongside existing World controls, available even without a selected actor. Offer Off, City, Mountain, Planet. First enable uses 0. Preserve seed between kinds. Off deletes the record. Provide a fully visible decimal Seed input and a Vary button that advances once modulo 2³². Commit valid input once on Enter or blur. Reject empty, fractional and overflow edits without clipping. Cancel stale drafts on switch or undo. Use update and panel.setWorld, one inverse per action, no duplicate commits or no-op history. Respect busy, runtime readiness, direction and stale-owner guards. Surface failures inline.

Vitest T-I1, T-I2. Exercise parseWorldEdit, legacy and library round trips plus real Wolf codec export/import with ground, finish and direction. Reject malformed place inside a bundle. Keep remote refusal tests green. Browser check CP1 in G and L, keyboard and pointer, 4294967295 → Vary → 0 → undo, invalid input then undo, no clipped digits, stale seed or direction loss.

### [x] S1.4 · Close the exposed place horizon · needs S1.3
Invoke the `ponytail` skill (full) before writing code.

**Changed during implementation:** The S1.3 browser check on f7279d3 exposed floating tower bottoms in G and the underside of the orbital shelf in L. See probe/G-empty-city-max.png and probe/L-empty-planet-max.png under the evidence root. Refine the lower place shading in src/world/places.ts. Preserve the v1 geometry, registration, editable ground and existing clipping and safety paths. Do not add a floor to plain World. Retest T5-R5 and C10 with an empty cast, ground omitted, zero and max seeds, plus the same Night Shift Wet and Off views. Use the recorded reproducer first. Browser proof and existing geometry tests cover this shader-only fix.

**Changed during implementation:** Re-opened S1.4 after the live phrase8 shot turned right beyond the study framing. Inspect both sides of the terrain and the mirrored skyline near +8.2 s in the real take. Slope the two outer flanks of the relief into the ground in the vertex shader. Keep the inner camera landmarks, scene bounds, serialized settings and generated geometry. A CPU ray near an outer ridge tests the original positions. Compare the rendered pixels separately.

### [x] S2.1 · Prove editor recovery, parallax and portable replay · needs S1.4
Invoke the `ponytail` skill (full) before writing code.

Add scripts/world-places.mjs using scripts/world3d-editor.mjs and scripts/world-direction.mjs patterns. No production diagnostics. Use WORLD_URL and a separate WORLD_OUT per mode. The lead runs `node scripts/world-places.mjs editor` and `node scripts/world-places.mjs travel`, plus existing `node scripts/world-direction.mjs editor` and `node scripts/world-direction.mjs recovery` separately with the accepted WORLD_TAKE. Assert in the harness. No new Vitest logic for capture.

- **editor · T-I1, T-I2.** In both G and L exercise the controls, undo/redo, Off, save, reload and actual portable export/import for each kind at both extremes. Compare settings and ordered geometry digests from live meshes, including transforms. Check legacy copy, asset leases, direction, invalid edits and malformed imports. Inject candidate allocation and shader failures. Check history, prior image and continued motion. Repeat switch, actor replacement, resize and loss during replacement. Record live counts before, during and after cycles, disposal once, no stale Wet, no GL after abort, no retained growth. Inspect the next layer and high texture bindings. Check plain Off over contrast including MASK and BLEND, and Reduced.
- **travel · T5-R4, T5-R5, T5-S3, T-I3.** In G and L replay the same original-coat running wolf with Wet, fixed key, lens path, exposure and gait. Match study wide → crossing → close over 150 frames at 60 Hz. Hold hard cuts 16 frames and verify settled output with the limiter active. Compare Off and each seed-0 place, then each wide after reimport and at 4294967295. Save uncropped 360 px views, unlabeled grayscale wides and a representative motion clip. Check the same frame in both eyes, silhouettes against the actor, contacts, horizon, seams, edge exposure, close crescent crop and reflected stride. Check A/B and directed camera separately, including silent preview, stop and phrase8. Preserve existing cue behavior.
- Record coordinates, lane width, depths, clip margins and actual visible landmarks in both eyes. At matched lateral endpoints remove rotation and require near > middle > far displacement. Distinguish projection from visible pixels. Mark occluded and cropped frames separately including city close-up. Log per-eye batches and triangles, rebuild time, frame IDs and GL errors. Compare to scratchpad/world-environment/places/49f7f04/{places.json,travel.jpg,journey.mp4}. Submit integrated results to independent AV QA and the user.

- **Music clip · T-I3.** In scripts/world-direction-file.mjs L48–65 allow optional WORLD_PLACE=city, mountain or planet. Reject invalid kinds. When supplied, include the chosen place at seed 0 on the saved Wet test copy alongside the accepted direction. Verify it survived save. Leave the default fixture unchanged. Run `CLIP=1 WORLD_PLACE=city node scripts/world-direction-file.mjs` and repeat for mountain and planet with the same local WAV, WORLD_TAKE, WORLD_URL and separate WORLD_OUT directories. Keep the phrase8 music reel separate from the original-coat comparisons and from timing. Leave CLIP unset for timing and keep all normal limiter reads enabled.

### [x] S2.2 · Compare whole-frame cost · needs S2.1
Invoke the `ponytail` skill (full) before writing code.

Extend scripts/world-direction-perf.mjs with a separate places mode. Keep compare and archived baselines operational. Reuse the matched path from S2.1, repeated forward and back in 300 frames. Browser smoke with FRAMES=120, then lead runs `FRAMES=3600 node scripts/world-direction-perf.mjs places` with WORLD_URL and fresh WORLD_OUT. Harness assertions cover T5-R7 and T-I3. No new Vitest code for measurements.

On Chrome/M4 1280×720 at 1× measure 90 warm and 3600 timed frames per case. Keep the stock control. Match travel, actors, direction, key, material and exposure for Off and each place, first with Reduced then with Wet. Compare one change at a time. Repeat the mountain pair if late frames cluster. Include the lead's saved pre-integration control. S3 lit and cheap cases had different passes and cannot isolate cost.

Report renderer, dimensions, scale, first build/upload/compile, CPU, raw GPU and billed GPU p50/p95, timer coverage, reused results, disjoint events, outstanding queries, errors, fps and late intervals >25 ms. Tag place draws within beauty and mirror separately, record triangles, live resources and cleanup. No nested timers or inference of isolated GPU costs from bill differences. Keep flash limiting on, ≤3 onsets/s. Target 60 fps, zero late and billed p95 ≤5 ms. Report overruns per mode independently of capture success. Missing timers stay UNKNOWN. Send failures to lead and tester.

### [x] S2.3 · Investigate mountain stalls · corrective step after S2.2
Invoke the full `ponytail` skill before coding. Based on thoughts/_archive/creative-engineering-sdlc-v1.2.md §7. Keep this work isolated until the lead compares results.

One hypothesis for web/src/world/places.ts only. The far-plane sky can shade pixels before the opaque mountain covers them. Test letting the depth buffer reject the mountain sky behind opaque geometry. Keep all shaders, materials, depth semantics, triangles, colors, camera, both views, mask, transparency, target size and limiter unchanged. Do not change other places. If that hypothesis does not apply, report the reason before proposing another.

Lead runs 3600 matched Wet and Reduced frames under the same conditions and the same instrumentation as 81eee95. Compare p50/p95/p99, >25 ms events, resource lifetime and output. Check matched G/L travel and editor probes. Only keep a change with no visible regression and evidence of overall improvement. If inconclusive or worse, keep the measured integration and record an open cost issue. Do not waive a missed target.

## Acceptance mapping
Scope per thoughts/spec_world_environment.md §2–4 and agents/creative-director/creative_world_environment.md §5–8. R1–3 and C1–4 remain in chat 3. Shared safety and reflection regressions still block this slice.

| Criterion | Steps | Evidence |
|---|---|---|
| R4 and C6 variation, repeatability, stage clearance | S1.1, S1.3, S2.1 | T5-R4, T5-S3, T-I2, repeated geometry and reimported wide views |
| R5 and C5 parallax, recognizable silhouettes, stable clipping | S1.1–S1.2, S1.4, S2.1 | T5-R5, T5-S3, T-I3, both projections and S7 stills/motion |
| R6 shared controls, transactions and lifetime | S1.1–S1.3, S2.1 | T-I1, T-I2, G/L recovery and portable evidence |
| R7 cost and protected output | S2.1–S2.2 | T5-R7, T-I3, matched bills and independent AV QA |
| §4 creative proof | CP2 | T-I3 and user S7 in the actual editors |

## Gate record
| Stage | Status | Reviewer | Evidence | Waiver |
|---|---|---|---|---|
| S2 skeptic | PASS | architecture-skeptic | agents/architecture-skeptic/challenge_world_environment.md §1 C9–10, §3 | None |
| S3 spike + user | PASS for appearance | creative-qa + user | agents/tester/world_environment_s3_runs.md §3, §5–6 at 49f7f04, user “Го миры” on 18 December. Budget remains open. | None |
| S4 coverage | PASS | test-architect | agents/test-architect/coverage_world_places.md §3 · all five steps mapped | None |
| S6 gates + AV QA | FAIL on cost | lead + tester | 81eee95 gates exit 0 and 1608 tests. Six technical passes. T5-R7 failed GPU cost and late intervals. See §Cost and agents/tester/test_report_world_places.md §1–4. | None |
| S7 user | UNKNOWN | user | Sent the integrated Bunker reel in af90fd7/worlds.mp4 and G/L comparison in 8cb3127/travel/worlds.jpg on 18 December. Waiting for a decision on the settings. | None |

**S2.2 · 81eee95** Lead in web/ ran npm run lint && npm run typecheck && npm test, exit 0, 1608 tests. See scratchpad/world-environment/editor/81eee95/. WORLD_URL=http://127.0.0.1:5288. places_22 measured the shared travel path. Lead ran FRAMES=120 then FRAMES=3600 node scripts/world-direction-perf.mjs places, plus separate 3600 repeats places-mountain-reduced and places-mountain-wet, all exit 0. Full timing for each. T5-R7 fails 5 ms in all cases. Wet mountain 3 late then 8. See §Cost. Capture step complete, performance unresolved. **Changed during implementation:** 0b2e824 smoke failed to parse the route. d85e203 smoke and isolated failed the original replacement-count check. A generic replacement trades the named rig for a plane contact. 81eee95 checks this extra mesh and shader and exact counts on a second matching replacement.

**S2.1 file rerun · b2e5499** Lead ran the committed web/ script, CLIP=1 WORLD_PLACE=city, mountain and planet in turn with WAV=../scratchpad/mantis/bunker.wav, WORLD_TAKE pointing to scratchpad/world-direction/integrated/85b180a/direction/take.json, WORLD_URL=http://127.0.0.1:5288 and WORLD_OUT under scratchpad/world-environment/editor/b2e5499/ per kind. Each node scripts/world-direction-file.mjs exited 0. See file.json and file-trace.json. One start on the reported bar 8 in each run, zero frames late at the cue. Timestamps 14.878, 15.215 and 14.866 s show one beat of variation between cold starts. See agents/hardening.md. The recorded runs also had 4/3237, 8/3231 and 8/3233 late intervals while capturing images. Exclude capture overhead from the matched timing comparison below.

**S2.1 · 8cb3127** Lead in web/ ran npm run lint && npm run typecheck && npm test, exit 0, 1608 tests. See scratchpad/world-environment/editor/8cb3127/. WORLD_URL=http://127.0.0.1:5288. places_21 c3c4174 merged. Lead ran node scripts/world-places.mjs editor and travel, node scripts/world-direction.mjs editor and recovery, all exit 0. G and L each freed all 119 tracked objects and retained 12 geometries and 5 textures. Twelve portable cases, 150 frames per route, same pose, exposure and ordered shifts in main and Wet views. Real Bunker WAV and accepted 85b180a take via CLIP=1 WORLD_PLACE=<kind> node ../.claude/worktrees/wpe-21/web/scripts/world-direction-file.mjs at bdb45ef/city and af90fd7/{mountain,planet}, each exit 0 and deltaFrames=0. The 13 s reel af90fd7/worlds.mp4 uses edited cuts at frames 83, 166, 218 and 290. No automatic world switching. **Changed during implementation:** The first two travel trials exposed a valid frustum cull and cross-context rounding. Fixed the harness to record culled draws and cap output differences at one level in ≤0.1% of pixels. G had 63, 13, 33 changed pixels out of 921600 after reimport, L had zero. Geometry, shot, gait and pose comparisons remain exact.

**S1.4 return · af90fd7** Lead ran web/ npm run lint && npm run typecheck && npm test, exit 0, 1608 tests, and node ../.claude/worktrees/wpe-14/scratchpad/places/probe.mjs, exit 0. See scratchpad/world-environment/editor/af90fd7/edge-probe for 19 G/L views in Chrome 159.0.8154.108. Check bdb45ef/{mountain,planet}/edge.jpg against af90fd7/{mountain,planet}/edge.jpg and cross.jpg. Ground and reflected slopes follow each other through the turn. City does not use the ridge shader.

**S1.4 · bfd315f** Lead in web/ ran npm run lint && npm run typecheck && npm test, exit 0, 1608 tests. See scratchpad/world-environment/editor/bfd315f/. WORLD_URL=http://127.0.0.1:5288. places_14 fixed the cutoff. Lead web/ node ../.claude/worktrees/wpe-14/scratchpad/places/probe.mjs exited 0 on f76db04/red with a visual failure. 5d70bd2 first exited 1 on navigation then 0 at green2. 11b86fe/green reduced the planet stripe. bfd315f/green exit 0 after blending to starlight. Verified 19 views including pitched, Wet and Off. **Changed during implementation:** Used world-space mist below the scenery. Geometry and controls unchanged.

**S1.3 · f7279d3** Lead in web/ ran npm run lint && npm run typecheck && npm test, exit 0, 1608 tests. See scratchpad/world-environment/editor/f7279d3/. WORLD_URL=http://127.0.0.1:5288. places_13 delivered. node ../.claude/worktrees/wpe-13/scratchpad/places/probe.mjs and node scripts/world-direction.mjs editor exit 0. Max seed, Vary, undo, stale draft, Off, real Wolf portable with finish, direction and ground. G city sent. Groundless visual gap routed to S1.4. At 1acaf7a node scripts/world.mjs editor exit 0, 101 swaps, 16 resizes and 0 late. **Changed during implementation:** Minimal editor.css sizing for the ten-digit seed.

**S1.2 · bdb3c00** Lead in web/ ran npm run lint && npm run typecheck && npm test, exit 0, 1606 tests. See scratchpad/world-environment/editor/bdb3c00/. WORLD_URL=http://127.0.0.1:5288. places_12 delivered. web/ node scripts/world-direction.mjs looks exit 0 and cmp exit 0 for all 56 PNGs against b726a9c. Initial recovery and probe aborted in editor setup on reload/timeout. After a Vite restart node scripts/world-direction.mjs recovery and node ../.claude/worktrees/wpe-12/scratchpad/places/probe.mjs exited 0 at recovery3 and probe2. Six Wet pairs, malformed and rejected target kept the old World. Hall restored. **Changed during implementation:** Added a small src/world/native.ts guard for place edits before the asynchronous runtime exists.

**S1.1 · 19a8fa2** Lead in web/ ran npm run lint && npm run typecheck && npm test, exit 0, 1602 tests. See scratchpad/world-environment/editor/19a8fa2/. WORLD_URL=http://127.0.0.1:5288. places_11 delivered. node ../.claude/worktrees/wpe-11/scratchpad/places/probe.mjs first exited 1 on a navigation, then 0 at probe2 with 12/12 matches to all 6 reference digests. Background controls at 281c13e node scripts/world-direction.mjs editor and recovery exit 0. **Changed during implementation:** The sky uses rotation only at far clip depth to keep the authored shapes visible in both views. Distance tint stays in the place shaders.

## Cost
Lead ran the measurements from web/ on 81eee95. Set WORLD_URL=http://127.0.0.1:5288, WORLD_TAKE to scratchpad/world-direction/integrated/85b180a/direction/take.json and WORLD_PREPLACES to the absolute path of scratchpad/world-environment/editor/b726a9c/wet/bill-wet.json. Set WORLD_OUT separately for each case under scratchpad/world-environment/editor/81eee95. Run FRAMES=3600 node scripts/world-direction-perf.mjs places (perf/), places-mountain-reduced (mountain-reduced-repeat/) and places-mountain-wet (mountain-wet-repeat/). All three exited 0 for capture integrity. See *.log, *.exit, bill-*.json and bill-*-raw.json.

Apple M4, Chrome 159.0.8154.108, 1280×720 at 1×, Wet target 640×360. Each row has 90 warm-up frames and 3600 measured frames. A late interval exceeds 25 ms. Times in ms, rounded. Reused counts frames that reused a previous GPU result. Timers resolved 3600/3600 in each run, with zero pending queries and disjoints. The bill includes the other scene work. Comparing bills cannot isolate a shader's cost. The stock control uses the original scene, and matched Off keeps the test actor and camera. The historical two-actor Wet control at b726a9c reached p95 9.502 ms and zero late.

| Scene | CPU median / p95 | Raw GPU median / p95 | Billed median / p95 | Reused | FPS | Late |
|---|---:|---:|---:|---:|---:|---:|
| Stock | 4.2 / 5.6 | 6.39 / 13.34 | 6.73 / 9.81 | 123 | 60.00 | 0 |
| Off Reduced | 4.2 / 5.6 | 5.65 / 13.24 | 5.85 / 8.90 | 88 | 60.00 | 0 |
| City Reduced | 4.2 / 5.7 | 6.38 / 12.50 | 6.53 / 8.90 | 116 | 60.00 | 0 |
| Mountain Reduced | 4.3 / 5.7 | 6.65 / 14.76 | 6.85 / 10.85 | 106 | 60.00 | 0 |
| Planet Reduced | 4.3 / 5.8 | 5.61 / 13.38 | 5.81 / 8.91 | 83 | 60.00 | 0 |
| Off Wet | 4.1 / 5.5 | 6.32 / 17.89 | 6.41 / 15.23 | 105 | 60.00 | 0 |
| City Wet | 4.2 / 5.6 | 6.51 / 18.57 | 6.75 / 14.12 | 141 | 60.00 | 0 |
| Mountain Wet | 4.2 / 5.5 | 8.32 / 17.22 | 8.94 / 13.50 | 114 | 59.95 | 3 |
| Planet Wet | 4.2 / 5.6 | 6.47 / 15.01 | 6.63 / 10.88 | 116 | 60.00 | 0 |
| Mountain Reduced repeat | 4.2 / 5.7 | 6.39 / 15.44 | 6.57 / 11.56 | 119 | 59.99 | 1 |
| Mountain Wet repeat | 4.2 / 5.8 | 5.76 / 17.00 | 6.14 / 13.93 | 148 | 59.82 | 8 |

Per-eye peak batches and triangles were 2 and 1872 for City, 2 and 13248 for Mountain, 4 and 10624 for Planet. For these six place runs build cost was 1–2.2 ms. The script records submission time for first-use compile, link and upload calls separately from the first synchronized frame. Every place resource was released once. The app retained one texture, no geometries or programs after disposal, also seen in stock. Flash onset checks stayed enabled. GPU p95 exceeded 5 ms on every row. The three main Wet Mountain late intervals occurred at frames 656, 1458 and 2649 with CPU submissions of 37.1, 40.6 and 33.0 ms. The repeat reached 50.1 ms. No waiver.

### S2.3 disposition
Leave d90c3cc on world/places-23. The candidate sorted the mountain sky after opaque terrain. Lead in .claude/worktrees/wpe-23/web, WORLD_URL=http://127.0.0.1:5292. All paths below are under scratchpad/world-environment/editor/d90c3cc. The first npm run lint && npm run typecheck && npm test during browser capture exited 1 on the donor CPU p95 test and Shatter timeout. The same command alone exited 0 with 1608 tests (solo-gates.log). node scripts/world-places.mjs editor and travel each exited 0. Lead diff -qr against 8cb3127/travel/G and L returned 0 on both, including 900 motion frames.

Lead ran FRAMES=3600 node scripts/world-direction-perf.mjs places-mountain-reduced and places-mountain-wet separately with the same archive and WORLD_TAKE. Both exited 0. Reduced billed p50/p95/p99 was 7.23/12.58/18.59 ms and 9 late. Wet was 7.28/12.28/17.31 ms and 6 late, with a maximum interval of 66.7 ms. In the preceding 81eee95 pair the corresponding distributions were 6.57/11.56/13.07 with 1 late and 6.14/13.93/17.97 with 8 late. Reduced regressed and the Wet result was mixed. The evidence does not support adoption. Preserve the accepted shader path. Profile frame submission and the common GPU bill on the same track and camera before another change.

### Final integration check
At 0aeeb72 the web tree is identical to 81eee95. Lead in web/ ran node scripts/world-places.mjs editor, npm run build, and npm run lint && npm run typecheck && npm test in sequence, each exit 0. See scratchpad/world-environment/editor/0aeeb72/{final-editor,build,gates}.log and .exit. All 1608 tests passed. Build warnings include the 2034.87 kB catalog and 743.74 kB Three module chunks. Static imports of src/fx/catalog.ts prevent the dynamic import in src/library.ts from creating a separate chunk. No dependencies or preset changes. No production service.
