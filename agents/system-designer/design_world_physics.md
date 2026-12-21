## TL;DR
Recommend A for the isolated proof. Twelve rigid jaws fall independently onto one plane. Each uses its own rendered vertices for floor support.
The release follows one recorded accepted event. A guided recall starts from the actual landing poses.
Keep the experiment outside the app. The lead decides the variant after challenge. The artist decides whether the motion merits integration.
## Freshness
2026-12-21 · f7b425f brief · thoughts/spec_world_physics.md §§1–2, thoughts/spec_veejay_wizard.md §§1,5,6.
Inputs under agents/ are research/research_donor_world_physics.md §§1–4, creative-director/creative_world_physics.md §§1–8 and audio-dsp/audio_world_physics.md §§1–2. Updated R3 supersedes the research §4 confirmation example. All dimensions and budgets below are proposed, unmeasured.
## §1 Constraints and ownership · R1, R4
Both variants use an unmerged Vite fixture under web/physics-proof/ only. index.html and fixture.ts own the local clock, scripted events, controls and evidence. ring.ts owns the assembly and pose application. motion.ts owns the bounded simulation with no renderer, audio or document references.
Use the real worldStage, existing lights and one Y=0 floor. Place the assembly directly in stage coordinates. Preserve the shared post flash limit of three per second. Use steady materials only, no light input. No devices, runtime downloads, production registration, app edits, preset writes or Black Box changes.
Reuse installed Three 0.187.0 (MIT) for transforms and geometry. The network-loaded solver wrappers own timers and lack exposed teardown. The donor shatter and TD examples are visual references only. No added dependency, copied solver, mesh cutting or arbitrary GLB dynamics.
## §2 Variant A · independent floor response · S
```mermaid
flowchart LR
  Replay[Recorded edge or button] --> Owner[Fixture clock and routing] --> Motion[Fixed ticks and support] --> Ring[Jaw transforms] --> Stage[World stage] --> Canvas
```
For each jaw integrate center velocity under gravity, then position and quaternion using world spin. Normalize each tick. Use g=3.6 diameters/s². For every orientation compute h = −min rotated local vertex Y over the complete centered geometry, including bevels. Project center Y up to h after every pose change.
On crossing from clear to contact with downward center speed above 0.22, set upward speed to 0.46 times arrival speed. Multiply horizontal velocity by 0.76 and spin by 0.48. Latch until clear by 0.001 diameter. On weaker contact enter supported mode, track h exactly with zero vertical speed and decay slide and spin by exp(−9 dt).
Over 0.16 s of supported contact rotate to the nearest stable face-down pose, preserving heading, then freeze on that face with zero velocities. Use preselected broad front/back or flat outer facets whose support polygon contains the projected center. A contact while latched cannot bounce again until rearmed.
This approximates torque and friction. Corner hits may visibly slide or tip into rest. Check the first jaw at half speed. Flight through a tick can precede projection by up to one tick. Publish only projected poses.
## §3 Variant B · rotational contact impulses · M
```mermaid
flowchart LR
  Owner[Same fixture] --> Motion[Fixed ticks] --> Contacts[Vertex contacts and inertia] --> Ring[Jaw transforms] --> Stage[World stage and canvas]
```
Add contacts.ts. Approximate each jaw's inertia with its local enclosing box. Resolve up to four lowest separated penetrating vertices in stable index order with four sequential impulse passes per tick. Use point velocity including spin, nonnegative accumulated normal impulse and tangential impulse bounded by 0.4 times normal impulse. Apply A's restitution once to incoming contact, then projection and low-speed settling as in A.
B can convert impact into spin but risks jitter at seams and needs inertia and manifold validation. Both variants omit jaw-to-jaw contacts, stacks and continuous collision detection. Author separating paths and inspect silhouette crossings in both views. Reject visible interpenetration. Neither variant guarantees separation for arbitrary models.
## §4 Shared motion and presentation · R2, R4, C1–C5
Use diameter D=1, Y up, +Z toward A. PartSpec holds fixed id, centered support vertices, stable faces, home pose, launch velocity and angular velocity. Pose holds XYZ and unit quaternion. Apply the same pose arrays to any compatible rigid set. Validate 1–12 parts, ≤256 finite vertices each within radius 0.25, stable faces and nonpenetrating homes. Reject invalid sets atomically.
Build twelve identical extruded annular sectors, bore 0.5, depth 0.22, axle (0,0.58,0), narrow cuts with one at bottom. Follow creative §2 materials. Use a steady grazing key and tight shadow at actual support, fading with clearance. No emissive changes. Reuse one geometry and material set.
Use a fixed per-id table. At unit strength aim radially outward at 0.55–0.75 D/s with staggered ±Z speeds to 0.45 D/s and spin ≤3 rad/s. Bias the lower right jaw forward and downward to land first, exposing red across a lateral rebound. Cap upward speed at 0.65 D/s and spin at 3 rad/s after scaling. Verify gaps by tick 8 and airborne crown at first strike.
Lock both cameras on axle with vertical FOV 22.37°, near 0.1 and far 20. A at (0,0.58,4) frames the front diameter at ≈65% height. B at distance 6 from axle, azimuth +45° and elevation +18°. Supply explicit stage bounds X ±1.8, Y 0…1.45, Z ±1.1, independent of cached actor bounds. Check actual projected jaw vertices against both frusta and stage bounds every tick. Tune launch table if clipped. No automatic reframing.
Capture initial strength [0.5,1.25], default 1, and recall duration [0.3,1.2] s, default 0.6, on launch. Clamp finite inputs and default nonfinite ones. At tick 168 snapshot every current pose and stop dynamics. Interpolate centers directly and shortest-arc slerp orientations by cubic smoothstep over rounded duration ticks. Enforce Y ≥ h throughout. Copy exact homes and zero motion at completion.
## §5 Event, time and lifetime contract · R3–R4
```mermaid
sequenceDiagram
  participant Source
  participant Owner
  participant Motion
  Source->>Owner: Stamped accepted edge or manual command
  Owner->>Motion: Advance to edge, apply once, advance to sample
  Motion-->>Owner: One pose snapshot for all passes
```
Frame carries epoch, monotonic unscaled active seconds, paused state and an ordered batch of events stamped with epoch, sequence, time, origin and target instance. Source selects ordinary fired or Return mode's event native/return exclusively, even when a visual cue already spent permit. Snapshot mute, gain, reactions and active program destination at emission independently of permit. Suppress muted, disabled, zero-output and untargeted music. Never read drop level, permit, confirmed or drum hits.
Each owner starts at the current sequence watermark. Consume each sequence once including rejected edges. No backlog for tiles, previews or incoming copies. A targeted manual press can rehearse without audio. Reset wins simultaneous commands, then music over manual. Ignore repeated manual presses while busy. A distinct accepted musical edge at or before closure relaunches from exact home, potentially cutting short a long recall. Reset restores instantly and preserves the watermark.
Use integer 120 Hz ticks since launch, rounding down with 1e−8 tick slack. Run ≤14 ticks total per active frame and accept ≤8 commands. Bound overflow by reset and discard. At equal active times compare positions within 1e−5 D and orientation within 1e−4 rad at 30/60 Hz. Never advance inside draws, mirror passes or retries.
Pause freezes the active clock and discards launches. Reset still works. Resume rebases time. Silence with running transport lets the cycle finish. Seek, source switch, backwards time, active gap >110 ms or epoch change resets home and drops stale events. Use a fresh epoch and watermark on recovery. No dependence on BPM, heat or layer speed.
One simulation and preallocated pose/contact buffers per instance. Owner stops callbacks, detaches the group and releases shared fixture geometry, materials and shadow resources once, then disposes owned stage targets separately. On context loss invalidate callbacks and drop references following World loss handling. Recreate at rest. Never release another owner's assets.
## §6 Evidence boundary · R5
S3 only. Label the recorded native replay from scratchpad/six/show-redline/summary.json at 18.320803 s. Preserve original timestamps including the event-relative lead-in. Label synthetic routing and manual trials separately. No detector validation claim.
At 1280×720 show both views at −200 ms, tick 8, measured first contact, 12 ticks later, +1700 and +2100 ms. Label actual times. Capture A continuously from −500 through +2500 ms. Verify creative §8 C1–C5, support clearance, contact and rebound traces, exact closure, matching 30/60 poses and stable resources across repeated cycles.
Separate real-time Chrome run against same stage with static ring. Report SHA, command, exit, GPU, size, sample count, simulation and draw p50/p95, actual intervals and counts exceeding 16.67 ms, GL errors, advancing framebuffer and stage status under scratchpad/world-physics/. Flag misses. Fixed-step video cannot establish throughput. Artist approval required before integration.
## §7 After approval only · R1, R3–R4
Prefer a separate named World composition with explicit opt-in. Validate and persist only its settings via World schema, editor history and export. Existing v1 documents default off. Keep ordinary actor transforms, camera, environment, recording and other scenes unchanged. Use Russian controls «Импульс», «Время возврата», «Запуск», «Сброс». Commands are transient.
App owns the new accepted-event route and transport epoch. Live selects one eligible active layer. Preview rehearses locally. Verify old/new save and reopen, inactive parity, transitions, recovery, disposal, gates and build. No new audio or recording subsystem.
## §8 Comparison
| Variant | Effort | Main benefit | Main visual risk |
|---|---|---|---|
| A | S | Predictable support and rebound | Guided settling may show |
| B | M | Impact twists a jaw | Contact chatter |
## Recommendation
Choose A. The brief depends on seeing a clean first strike and lower rebound. B earns its cost only if guided contact looks wrong in the proof.
## Research gaps
Unmeasured camera coverage, contact appearance and frame cost remain S3 questions. Current World lacks the event and transport data for live integration. Recheck that boundary after approval.
## Decision needed
Lead picks A or B after independent challenge. Keep both production integration and any cube work outside S3.
