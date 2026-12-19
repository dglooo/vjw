## TL;DR
Port the approved inspector onto the live camera path in three production steps.
Protect existing streaming looks first, then add persisted Custom rendering and the side editor.
A fourth, isolated runner step supplies repeatable Chrome evidence for the lead and AV QA.

## Freshness
CF-S4-P · 2026-12-20 · integration base `0fb0e6a`. See thoughts/spec_camera_frames.md §§1–3, thoughts/spec_veejay_wizard.md §7 and thoughts/_archive/creative-engineering-sdlc-v1.2.md §§3,5,7,15.
Under agents/, use research/research_donor_camera_frames.md §§1–5, creative-director/creative_camera_frames.md §§2,6–8, architecture-skeptic/challenge_camera_frames.md §4, creative-qa/critique_camera_frames.md §§1–3 and test-architect/tests_camera_frames.md §§1–3 (T IDs and thresholds).

## Chosen variant
A, agents/system-designer/design_camera_frames.md §§2,4–7 rev 2 (D), selected and S3 approved 2026-12-20. Reuse selected hunks of `spike/camera-frames` at `bac635b` in .claude/worktrees/cf-spike. Never merge the spike. Exclude its HTML flag, device restrictions, memory-only boot and shared-feed throttling.

## Checkpoints
Run `npm run dev` from web/ with local music and Video file… for each demo.
- CP1 after S1.1 freezes exact sample readiness, invalidation and light priority. Choose cutout over a reactive scene. Hide picture or stop the file and see the scene alone.
- CP2 after S2.1–S2.2 freezes D §4 FrameSettings, frameStatus, setFrame, setCamLook, commit timing and contained stage coordinates. Edit a rounded Color portrait, pan inside it, switch to corner, reload and recall Custom.
- CP3 after S3.1 and S6 freezes runner commands and evidence schema. Resize during REC with Frame open. Replay the result with music and no controls.

## Steps
Each ID is one frontend-coder worktree from the preceding green integration. Graphify first. Paths below are under web/src/ unless specified. No new dependencies, donor copies or scene edits. For every step the lead runs T14 from web/ (`npm run lint && npm run typecheck && npm test`) and the stated Chrome check. Record SHA, command, exit and outputs in scratchpad/camera-frames/<sha>/. Return failures to that coder. Withhold a failed merge or revert the isolated step and dependent changes in reverse order. Never clear operator storage to recover.

### [x] S1.1 Live publication and veto · depends on S4 coverage
Invoke the `ponytail` skill (full) before writing code.

Modify camera/{camera,overlay}.ts and app.ts plus adjacent tests. Port only sample, lease and safety logic. Keep production Start, selection, saved device, Off, track end, FILE loop, device mirror, route/show, alignment, points, reference and recycling intact.
- D §5 stamps callback arrival, generation, ID and epoch. Validate host and request before smoothing and after GL. Never regress IDs. Preserve the current raw feed. For demanded cutouts retain one companion per in-flight request and at most one pending pair. Reuse proven matching RGB or one overlay texture. Guide refinement with the matching image. Publish together only after successful upload and refinement, including zero masks. No second model or scene pass.
- Invalidate on reset, error, wrong source or failed upload. Reject old replies without reviving old data. Close companions on every terminal path including timeout, replacement, lease loss and disposal. Keep a previous valid pair during normal inference only while fresh. Check age from arrival at each draw, expire at 250 ms. Never substitute raw.
- Acquire one overlay mask lease for enabled, unsuppressed, shown live cutout before readiness. Retain through its lit fade. Preserve other leases. Latch raw-to-masked requests even through intervening commits. After publication, before points and keys, and again before draw, force dark on unsafe transitions including hidden picture. Cancel the ramp and charge both shared and overlay clocks once. Never delay fresh starts by repeatedly charging darkness.
- Vitest camera.test.ts and overlay.test.ts T9/T10/T12 with fake clocks, seven-frame delay, reset replay, host replacement, zero mask, failed refinement, expiry, companion counts and veto at .10/.49 s against competitors. Assert zero skew, no starts before .99 after .49. Preserve existing assertions. Chrome CP1 via overlay-runner.mjs overlay-survive with local fixtures only. Log a 1× cutout baseline.

### [x] S2.1 Persisted Custom plate · depends on S1.1
Invoke the `ponytail` skill (full) before writing code.

Port camera/frameSettings.ts and Custom portions of camera/overlay.ts with frameSettings.test.ts and overlay.test.ts. Preserve the five LOOKS, their UVs, thresholds, vjw.camLook and vjw.camOverlay. Resolve custom separately. Strictly parse vjw.camFrame.v1 against D §4 including own keys, types, ranges and swatch. Reject the entire malformed record to Scene defaults. Catch storage access and write failures. Keep valid edits in memory.
- Apply D §4 unclipped cover, zoom, displayed axes, one device mirror and shared mask UV. Use the existing plate for rect, rounded, circle and hex, inward feather, Camera/Scene/Color and limited RGB. Keep the person threshold and softness independent of frame coverage. Preserve zero alpha. No outline, glow or popout. Compare tuned Trim and Softness against S3 at matched scale to reduce shoulder spill while retaining fingers. Keep legacy and shared mask processing unchanged.
- Freeze every applied field. Commit a complete requested revision only on a change. Finish ordinary .2 s ramps, coalesce requests, gate the fall and swap only at zero. Retry each frame, starting eligible rises after ≥.5 s shared gap. S1.1 veto takes priority.
- Vitest T2/T5/T8/T10 covers offstage crop invariance, round dimensions, pan bounds, reset isolation, malformed and denied storage, reload, five looks, combined color then crop during a blocked gate, same-key and preset transitions. Chrome via dev module calls to setCamLook/setFrame on FILE, verify compile, nonblank Color, hidden reset and reload.

### [x] S2.2 Inspector and direct manipulation · depends on S2.1
Invoke the `ponytail` skill (full) before writing code.

Port ui/{CameraFrame.tsx,cameraFrame.css,Overlay.tsx} with the small gl/engine.ts fitStage callback and app.ts panel export. Keep the existing camera menu and permission actions. Follow creative §2 and D §6 for Frame and Edit frame…, pinned 304 px inspector, fixed visibility/close, scroll, quick picks, saved background, reset, waiting/hidden/Pending states and multiple-person warning.
- Measure the transformed, contain-fitted image immediately after fit and on REC/layout changes. Share one rect between guides and hits. Reject bars and stale hits. Capture from pointer-down snapshots for move, opposite-corner proportional scale, side resize or inverse crop pan. Hide round side handles. Retain precise inputs and units.
- Only DOM previews move during edits. Commit once on release, Enter, valid blur or choice. Cancel on lost capture, Escape, close, mode or layout change. Guard shortcuts and focus, suppress idle fade, release fit before E/L/G, add no autopilot hold. Opening never acquires a source or changes visibility.
- Extend T2 in frameSettings.test.ts for drag math shared with UI. Chrome CP2 plus T1/T6/T11 smoke for off/hidden, focus and resized stage. Keep controls outside captureStream.

### [x] S3.1 Chrome evidence · depends on S2.2
Invoke the `ponytail` skill (full) before writing code.

Add only web/scripts/camera-frames-runner.mjs. Adapt .claude/worktrees/cf-evidence/scratchpad/camera-preview/run.mjs and web/scripts/overlay-runner.mjs. No runtime test switches. Use clean profiles, local person.mp4 and fake device person.mjpeg (T. Frei, CC BY-SA 4.0), synthetic audio and fake MIDI only. Fail on absent fixtures, missing probes, page errors or broken assertions. Never fetch fixtures or capture physical devices. Keep media untracked.

Lead runs from web/ with absolute CLIP and OUT as in S3. Support `node scripts/camera-frames-runner.mjs <ID>` per matrix §2, T11 --record and T13 --duration 60. Store settings, clock, IDs, pixels, counters, timing distributions, stills and playable recording under OUT. No new Vitest logic. T14 plus Chrome T1 smoke, then all rows below.

## §5 S6 and S7 evidence

Run T2, T5, T8, T9 and T10 contract cases inside T14. Run Chrome rows T1, T3, T4, T6, T10, T11, T12 and T13 individually. Include T5 reload in T1 and T9 delayed publication in T12.
- T1/T5/T6/T11 exercise open/close, all five picks, Custom recall across scene/reload, reset hidden, drag, focus, C/MIDI/E/L/G, narrow and 1152×648 REC resize. Require ≤1 CSS px corner error and zero bar hits. Decode recorded sound and picture, compare stage placement and absence of DOM.
- T4/T9/T10/T12 use controlled input and worker delays, stale replies after swap, fake device restoration, file/device/Off, hidden, lease competition, stall, upload failure and context loss. Inspect pixels and actual pair IDs at publication and draw. Test mask .5, edge ±.09 at softness .01, striped pan and contrasting colors at 8 Hz. Log pair counts, k and shared starts. Require T8–T12 invariants, no raw fallback, no leaks and ≤3 flash onsets/s.
- T13 measure 60 s autopilot at 1× default adaptive after warm-up. Require zero late frames, billed p95 ≤5 ms and ≥24 distinct published pairs/s under continuous masked demand. Count callback, send, reply, publication and displayed IDs separately. Exclude held stills. Compare identical workloads and report interval p50/p95/p99 separately from billed times. S3 ran 17.87–21.46 pairs/s. If short, return to S1.1 for a focused measured fix. Profile GL error checks and upload stalls before changing one variable per A/B. Preserve failure detection, exact pairing, expiry and veto. Rerun safety and performance before acceptance.
- T3/T4 repeat creative §7 A–D for S7. Keep approved FILE direction in C. Match legacy and tuned D at 76.77 s, 71.70 s and intermediate hand travel. Show 1:1 shoulder, piano lid, hair, nose, sleeve and fingertips alongside motion observations and settings. Report residual spill or stair-stepping to user. Tester reviews S6 evidence before user review. Use S3 evidence for T7 only.

## Acceptance mapping
| Criterion | Production steps | Proof including S3.1 |
|---|---|---|
| R1, creative C1 | S2.1–2 | T1,T5,T8 |
| R2, creative C2 | S2.1–2 | T2,T6,T11 |
| R3, creative C3 | S2.1–2 | T2–4, A–C user review |
| R4, creative C4 | S1.1,S2.1–2 | T4,T9,T10,T12, D user review |
| R5 | S2.1–2 | T1,T5,T8 |
| R6, creative C5 | all | T4,T6,T11–13 |
| R7 | S3 prototype and all steps | T7 at S3, T1–6,T8–14 after build |
| Skeptic C1,C5 | S2.1–2 | T8,T10,T12 |
| Skeptic C2,C3 | S1.1,S2.1 | T4,T9,T10,T12 |
| Skeptic C4 | S2.2 | T6,T11 |
| Pilot §7.1–3 | CP1–3 | T12–13 file reaction, bands/onsets, playlist and keys |
| Pilot §7.4–6 | CP3 | T6,T11 REC, T13 adaptive plus profile selection, T14 |

Keep real USB input, physical camera cadence, measured rig latency and 30-minute target-machine soak UNKNOWN without separate evidence. A short fake-device run cannot certify them.

## Gate record
Lead owns status updates. Evidence below identifies sources to check.

| stage | status | reviewer | evidence | waiver |
|---|---|---|---|---|
| S2 skeptic | PASS | architecture-skeptic | challenge_camera_frames.md §4 at bc5a765, C1–C5 closed in design | — |
| S3 spike + user | PASS | creative-qa + user | bac635b, scratchpad/camera-frames/camera-review/{capture.json,D-details.png}, user approved 2026-12-20, visual gate only | — |
| S4 coverage | PASS | test-architect | tests_camera_frames.md §4, COVERED | — |
| S6 gates + AV QA | PASS | lead + tester | 893ead1, test_report_camera_frames.md §§1–4, scratchpad/liveframes/warm-T* and integration-cf-warm. All 14 rows passed. T13 improved from 1 late at 9fb806f to 0/3607 after e32eca6. Hardware and long soak remain unmeasured. | — |
| S7 user | UNKNOWN | user | 893ead1. Sent warm-T3/{A-editor.png,ABC-contact.png,D-stills.jpg} on 2026-12-20. Small piano-lid spill and finger-edge steps disclosed. Await visual decision. | — |
