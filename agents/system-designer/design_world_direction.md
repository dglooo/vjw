## TL;DR
Give each World stage one filtered set of studio panels and one optional mirrored draw.
Keep an explicit camera owner. A local, operator-mediated JSON exchange brings in a take from Codex.
Prove the look on Night Shift before asking the agent for shots. Save only validated creative values.
## Freshness
2026-12-17 · feature/world3d 6209e15 · thoughts/spec_world_direction.md §1–2 R1–6, thoughts/spec_veejay_wizard.md TL;DR.
Evidence from agents/research/research_donor_world_direction.md §1–3. Art direction from agents/creative-director/creative_world_direction.md §1–8 C1–5.
## Constraints
Chrome localhost. No new dependencies, remote capabilities, detector, refraction, asset exports or animation clocks.
Both variants use the installed Three r187 (MIT), project controls and Wolf (CC0-1.0). VS3 and Synesthesia references inform technique only. No donor code.
Paths below start at web/src/. Both share the same material, camera, exchange and editor contracts.
## Variant A
Explicit pass in three/world.ts with mirror math in three/mirror.ts derived from the Three Reflector technique. Preserve MIT attribution if adapting source.
One render before the beauty draw, directly into a half-size linear target. No nested scene callbacks.
```mermaid
flowchart LR
  Frame --> Pose --> Mirror --> Hall --> Beauty --> Post
  Pose --> Beauty
  Panels --> PMREM --> Finishes --> Mirror
  Finishes --> Beauty
```
## Variant B
Import Three Reflector in world/hall.ts as the floor mesh. Supply a custom projection shader retaining the hall details.
Its onBeforeRender performs the second draw. An outer stage guard must also unwind callback state on error and restore the floor's visibility.
```mermaid
flowchart LR
  Pose --> Beauty --> FloorCallback --> Reflector --> HallShader --> Post
  PMREM --> Beauty
  PMREM --> Reflector
```
## §1 Finishes and floor · R1–2, C1–2
In world/spec.ts add optional per-rig finish {kind: chrome|copper|obsidian, roughness: 0.04..1, strength: 0..2}.
Absent means original. Optional ground {mode: wet|reduced, roughness: 0..1, strength: 0..1}. Absence preserves existing ground behavior.
three/world.ts creates a static PMREM once on first finish from two cool panels and a narrow amber rim. Dispose generator and panel geometry/materials immediately. Keep target until last user leaves stage.
Per actor preserve exact mesh material references including arrays. Cache one Standard-family clone per distinct source material per actor during a finish.
Keep base texture detail, alpha, skin, normals and dark facial markings. Tune metalness, tint and roughness including map modulation. Copper uses a broader panel highlight. No anisotropy promise.
Assign explicit envMap and envMapIntensity only on clones. No scene environment or lighting changes. Restore by reference without touching the mixer. Dispose clones alone before original rig teardown.
Wet mode reuses the hall floor or adds a matching ground-only plane at the stage base. Reduced retains seams and contact shading with zero mirror draws or targets.
After posing once, reflect camera position, look and up about the actual world floor. Copy lens/aspect. Compute biased projected world UVs and apply oblique near clip in mirror camera space to exclude geometry below floor.
Skip behind-plane, near-singular or invalid views with zero contribution. Hide all sampling surfaces during capture. Use depth, no MSAA, linear RGBA8 at half resolution capped at 640×360 preserving aspect.
Hall shader rejects w≤0 and out-of-bounds samples, fades edges, uses normalized center plus four symmetric taps with radius in target texels increasing with roughness and distance from paw contacts.
Multiply by strength, decreasing gloss and bounded grazing Fresnel. Blend in linear space before seam/contact detail, through normal post and flash gate. Never reuse a previous pose on a skipped draw.
## §2 Ownership and edits · R3, R6
Both paths run exclusively inside the existing GPU owner and shared Three guard. Preflight actual texture demand including bones, environment, DFG and hall samplers against device limits and 16 guarded slots.
Select unit 0 before allocations, verify untouched high units too. In finally restore visibility, render target, viewport/scissor, clear, XR, shadow, tone and auto-clear settings before raw GL restore, including PMREM setup and failed draws.
Stage owns all targets, never shared across fades. Swap only after successful first frame. On error restore prior assignments, uniforms and targets, dispose staged allocations. On resize retire old target after replacement. Surface reduced fallback explicitly on unsupported devices.
Guard async installs by generation and abort. Release stage resources on replacement and teardown. After loss drop references without GL calls and rebuild from document on recovery.
Extend v1 with optional fields above and optional direction {cue,keys}. Parse new objects strictly at every ingress including portable import, reject extras, invalid bounds, unsupported anchors and nonfinite numbers. Preserve legacy parsing outside extensions.
editor/World.tsx in G/L applies via panel.setWorld as one history edit per gesture or accepted take. Use existing undo, leases, save and portable paths. Never persist tickets, preview or transient camera state. Loaded takes start idle.
## §3 Exchange v1 · R4–5
world/direction.ts builds an allowlist from the selected ready World. The operator copies text to Codex with the creative prompt and pastes plain JSON back. AI runs outside the application. No relay, network call or change to shaderfile.ts.
Request fields only v=1, ticket, anchors (available names), aspect (0.25..4), cast (one or two quantized width/height/depth triples in lead heights, clamp 0..32), crossing (Night Shift [8,20] beats or null). Include static instructions and ranges below.
First rig is lead, second runner. Aim at bounds centers, pair at midpoint. Only offer pair/runner for two rigs. Offer eye only for a locally calibrated known Night Shift wolf. Generic side uses a fixed stage axis facing +Z camera, positive yaw toward +X.
Return exactly {v:1,ticket,cue:"phrase8"|"manual",keys:[{beat,anchor,yaw,lift,distance,fov},…]}. One take. 4–10 keys with strictly increasing integer beats from 0 through 32 inclusive of both endpoints.
Use offered anchors only. Yaw −60..60 degrees from side toward muzzle on Night Shift. Lift −0.5..1 above aim and horizontal distance 0.6..12 both in lead heights. Vertical FOV 25..65 degrees.
Resolve locally with current stage transforms. Reject impossible floor clearance, clipping and degenerate poses before playback. Verify the interpolated path against authored staging bounds. Hold last valid pose on unexpected runtime failure.
Cap input at 8 KiB before JSON.parse. Reconstruct exact shapes, no coercion or arbitrary object merge. Invalid replies leave even an active take unchanged.
Generate ticket via crypto.getRandomValues(16 bytes) encoded lowercase hex. Hold one local binding to live scene/layer identity, edit generation, cast readiness, viewport and owner epoch. Recheck on paste, preview, start and apply.
Invalidate on newer request, edit including undo, replacement, switch, resize, loss or teardown. Consume on successful import into local pending preview, retain generation checks. No durable scene ID or user strings leave the app.
S3 fixture entry in web/scripts/world-fixture.js exposes request(), preview(text), stop(), revert(), travel() only to the isolated demo. Harness writes request() plus creative §4 prompt to scratchpad/world-direction/request.json and keeps tab alive.
A separate agent receives only that file and schema, writes reply.json with the real ticket. Harness feeds it through preview(text) in that tab. Test stale replay after reissuing. No fixed ticket bypass.
## §4 Camera owner · R4, R6, C3–5
scenes/world.ts arbitrates a single owner before projection. world/travel.ts retains manual A/B and exports its interpolation and fit utilities. world/night.ts receives staging progress independent of camera coordinates.
```mermaid
stateDiagram-v2
  Manual --> Armed: preview phrase
  Armed --> Take: next eligible crossing or play now
  Manual --> Take: preview now
  Take --> Held: stop or completion
  Held --> Return: revert
  Take --> Return: revert
  Return --> Manual: settled
  Armed --> Manual: cancel
  Take --> Manual: travel from visible shot
  Held --> Manual: travel from visible shot
```
Preview snapshots operator pose and staging phase. Arm once on next eight-bar crossing at confidence ≥0.3. Latch BPM and monotonic start there. Ignore subsequent boundaries and tempo drift. Play now or silent preview runs 16 s. No auto-loop or new light impulses.
Blend from visible camera and staging into first key and initial cast arrangement over a short preroll before beat zero. For armed playback complete preroll before the eligible boundary or defer one phrase. Cancel during preroll glides back.
Advance Night Shift A→B staging once over the take, keeping gait, bass and drop latch. Sample moving anchors after staging. Interpolate positions and aim continuously with bounded easing and shortest yaw. Ease out final 500 ms.
Lens-only keys keep the optical center and aim fixed over their interval by latching the resolved shot at entry. Check final framing against moving cast. Preserve physical distance for lens changes and FOV for pushes.
Stop freezes camera and staging progress with gait alive. Revert eases both to saved values. Manual travel supersedes any state from visible values. Reset crossing history on handoff. Reject overlapping previews. Discard transient state when owner changes.
## §5 Proof boundaries
S3 isolated demo only. First freeze time and exposure in A/C, compare original, chrome, copper, restored, floor gloss extremes and reduced. Check paw gap/contact, clipping, 480px stripe readability and exposure.
Then use §3 agent round trip. Capture 2/7/9/12/14/16 s plus continuous motion, cue markers, silent run, stop, return and A/B takeover. Check C3 framing, C4 clearance, perspective and C5 continuity. Independent critique and user gate precede integration.
Compare stock CP1 and new paths on M4 Chrome 1280×720 1× at 60 fps with same fixture and renderer. Report first use, warm p50/p95, late frames, GPU, GL errors, throw recovery, switch/resize/disposal counts and context recovery. S7 repeat in G/L with history and portable round-trip.
## Comparison
| Option | Effort | Benefit | Main risk |
| --- | --- | --- | --- |
| A | M | Explicit scheduling, clipping and cleanup | Camera math and oblique clip precision |
| B | M | Reuse mirror math | Nested render failure and shader coupling |
Both support R1–6 and C1–5 through shared contracts. Existing recording, editor and later desktop paths retain one output canvas.
## Research gaps
GPU headroom, eye calibration, mapping of staging to beat windows, sampler high-water mark and thrown-draw recovery require S3 evidence. No timing or visual pass claimed.
## Recommendation
Pick A for explicit failure isolation and one bounded draw. Keep copy/paste local and use the same validator for preview and persisted keys.
## Decision needed
Lead selects A or B. User judges matched looks and directed motion.
