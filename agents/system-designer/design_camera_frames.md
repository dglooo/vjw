## TL;DR
Add Custom as a sixth selection beside the immutable looks. A live frame inspector owns only DOM controls and guides.
Recommend A, with one normalized record projected into the current plate pass. B changes the same uniforms through a separate draft.
The stage remains the only preview and recording. No source selection, scene edits, segmentation fork or second compositor.

## Freshness
CF-S2-D · 2026-12-20 · 6772aee · proposal. Inputs under thoughts/ — spec_camera_frames.md §§1–3, spec_camera.md §§1–2, spec_veejay_wizard.md §§2,4–7. Under agents/ — research/research_donor_camera_frames.md §§1–5, research/research_camera_overlay_2026-12-16.md §§1–7, research/_adhoc/camera_overlay_hotkey_2026-12-18.md §§1–2, creative-director/creative_camera_frames.md §§1–8, architecture-skeptic/challenge_camera_frames.md §§1–3. Rev 2 responds to review at 7f33a36.

## §1 Constraints
R1–R7 and C1–C5 apply to both. Browser localhost, one input, one overlay. Reuse the app's frame SDF, cover fit, luma limiter, mask worker and global ramp. ISF Shape Mask and Crop and Feather (MIT, VIDVOX / ProjectileObjects) by analogy only. No new dependencies, models or audio bindings. This overlay cannot redact a camera already in a scene. Keep the pilot §7 inputs, analysis, playlist, quality and capture paths intact. Future scene engines and clip layers remain upstream.

## §2 Variant A · Live settings · rev 2 (M)
```mermaid
flowchart LR
  Inspector --> Settings --> Ramp --> Plate
  Audio --> Analysis --> Scenes --> Mix --> Plate
  Camera --> Plate
  Camera --> Mask --> Plate
  Plate --> Heat --> Canvas --> Recorder
```
Under web/src/, camera/frameSettings.ts owns validation and pure projection. camera/overlay.ts owns selected look, latest immutable FrameSettings, applied snapshot, ramp and existing segmentation lease. ui/CameraFrame.tsx subscribes while mounted and sends validated edits. ui/Overlay.tsx owns entry. camera/camera.ts reports freshness. gl/engine.ts retains stage order and fit. app.ts routes shortcuts and light decisions. The inspector changes DOM guides immediately. Only complete commits reach the requested record and storage.

## §3 Variant B · Gesture draft · rev 2 (M+)
```mermaid
flowchart LR
  Inspector --> Draft
  Draft -->|release| Settings --> Plate
  Mix --> Plate --> Heat --> Canvas --> Recorder
  Camera --> Mask --> Plate
  Camera --> Plate
```
Same files, render flow and safety rules. ui/CameraFrame.tsx holds a separate rollback copy of FrameSettings during edits, with explicit begin, update, commit and cancel. Cancel uncommitted changes on mode change or unmount. Allows rollback of a gesture, but doubles ownership and creates a release race with C, L/G and persistence.

## §4 Shared settings and geometry · rev 2 (R2–R5, C1–C3)
- Extend the selection union with custom. Resolve Custom separately from the legacy LOOKS array. Preserve vjw.camLook, vjw.camOverlay and the five preset definitions. Persist vjw.camFrame.v1 separately. Validate the whole record before use. Reject malformed, missing, nonfinite or unknown fields to safe Custom defaults, including on a saved custom selection. Never fall back from Custom to a raw look. Catch storage failures and retain in-memory edits.
- FrameSettings fields and defaults — center x,y ∈ [0,1] (.5,.5, Y up), width,height ∈ [.05,1] (1,1) as fractions of respective output axes, shape rect (also rounded, circle, hex), radius .15 [0,.5] and inward feather 0 [0,.25] of short side. Round shapes use diameter height × output H for both dimensions. Hide side handles and show derived width. Retain rectangular width for switching back.
- Background scene (also camera, color), swatch #12454A (six hex digits), edge 0 [−1,1] from Trim to Expand, softness .15 [.01,.24]. Mask alpha uses smoothstep about .5 − .2 × edge with half-width softness. Zero stays zero. Keep legacy thresholds. No line, glow or popout. Multiply inward SDF coverage with pixel antialiasing by ramp k. Inside, Camera uses limited RGB, Scene mixes live → limited RGB by alpha, Color mixes solid → limited RGB by alpha. Outside retain the live pixel.
- Zoom 1 [1,4], panX/Y 0 [−1,1] in displayed axes. For full **unclipped** frame aspect f and source aspect s, visible source spans are (min(1,f/s), min(1,s/f)) / zoom. Per axis start at (1−span) × (1+pan)/2. Add frame-local UV × span, then mirror device X once. Convert DOM Y down to stage Y up once, use positive panY toward the displayed top, and retain the existing texture Y convention. Device mirror never flips Y or stage placement. Share UV for mask and RGB. Dragging the picture right subtracts twice the frame-relative delta × span / (1−span) from pan, clamped. Disable when span = 1. Crop reset changes zoom/pan only. Center changes x/y only. Keep preset clipping unchanged.

## §5 Selection, light and privacy · rev 2 (R1,R4–R6, C1,C4,C5)
- During drag, move DOM guides, pan indicator, swatch and numeric values immediately. Keep the stage on its current live composition. Commit once on pointer-up, Enter, valid blur or explicit selection. Cancel unfinished edits on Escape, lost capture, layout/mode change or close. Apply this rule to **every** setting including geometry and mask. No delta heuristic, no per-move plate updates. Show “Pending” until applied.
- Assign every changed commit a new revision. Freeze all applied fields including look, material, matte and crop. Render exclusively from that snapshot even when the next revision is also Custom. Never merge any pending field into a lit snapshot. Coalesce requests to the newest complete revision. Compare revisions each lightFrame. Finish ordinary .2 s ramps, wait for the shared gate, ramp down .2 s. At k=0 only, replace the whole snapshot. Retry each frame without a deadline. Start a .2 s rise only if still desired, eligible and ≥.5 s after the last shared start. C/MIDI use normal visibility switching. L/G retain suppression.
- Emergency exception to whole ramps — hidden picture, lost/changed source, expired or invalid required data, or applied raw with a masked request. Before competing light steps and before drawing, invalidate the old snapshot, cancel its ramp and force k=0 even mid-rise. For each transition from lit/ramping to vetoed update shared gate.last and overlay last-start to at least now exactly once, blocking new starts that frame and for ≥.5 s. Already-running other ramps can finish. Never refresh the clock for a dark wait. Only a fresh gated rise of the latest eligible revision may reappear. Latch raw → masked invalidation at request time even if more commits arrive before the next frame. Never restore cached raw.
- Take one overlay lease for enabled, unsuppressed requested cutouts with live, shown input **before** testing mask readiness. Retain while a fading applied cutout needs it. Leave all other leases alone. Opening the panel does not demand input or segmentation. Never substitute a raw picture while waiting.
- Stamp each rVFC on main-clock arrival with stream generation, monotonic frame ID and performance.now(). Attach that stamp plus mask epoch to each in-flight request. Raw requires live, picture shown and a successful RGB upload for this source. Masked requires **zero frame-ID skew** between the displayed RGB and the refined mask's input. Treat 250 ms from callback arrival as a proposed hard expiry for each required sample on every draw, never from worker reply time. No reliance on media time, which loops.
- For S5, reuse matching RGB when provable. Otherwise retain one VideoFrame companion per in-flight request for the overlay while demanded, and at most one accepted pending publication. Upload matching RGB with its mask into one reusable overlay texture if needed. Same segmentation, shader pass and scene feed. Close companions on use, replacement, reject, timeout, reset and disposal. Reject wrong generation/epoch, host, request ID and superseded frame IDs before EMA and again before publication. Invalidate synchronously on source reset, mask reset/error or failed upload. Advance generation on source invalidation and mask epoch on mask invalidation. Keep only a previously valid, fresh, exact pair during normal inference. Publish the new pair atomically after RGB upload and final successful GL mask refinement. All-zero success is valid. Never use an unpaired current RGB. Segmentation errors and temporal smoothing can still affect hair or hands.

## §6 Operator view · rev 2 (R1,R2,R5,R6, C1,C2,C5)
- Add a distinct Frame button beside camera C and “Edit frame…” in its menu. Toggle a pinned 304 px right inspector with fixed Show/Hide and Close, scrollable body and named current look. Preserve quick picks. Show saved background before Use custom frame. Reset restores §4 without enabling picture. Report off, hidden, waiting for video/mask, or overlay off. Never draw a second picture.
- Reserve toolbar and panel in CSS via fitStage. Preserve output size and governor. For transformed canvas bounding rect B, scale = min(B.width/outputW, B.height/outputH). Center scaled output inside B. This image rect anchors both DOM guides and inverse pointer mapping, including frozen REC letterboxing. Invalidate hits during resize, REC or fit changes. Measure immediately after the fitStage transform write in its observer or callback, publish that same rect to guides and input, and reject hits in bars. Dispose the observer and restore fit before E/L/G take ownership. Keep DOM outside captureStream.
- Custom only — move inside, scale proportionally from corners about opposite corner, change one dimension at sides, or pan in Move picture mode. Derive each drag from pointer-down snapshot. Capture pointer and follow §5 commit/cancel rules. Keep numeric inputs with units and focus guards. Clip handles to preview, keep center reachable. Escape closes, buttons consume Space/Enter. Avoid idle fade. Close mutually on E/L/G, release fit before editor takeover. No new autopilot hold.

## §7 Prototype and evidence · rev 2 (R7, C1–C5)
S3 isolated branch only. Exercise the real plate, local scratchpad/cam/person.mp4 (T. Frei, CC BY-SA 4.0), one repeatable scene, working placement/crop and mask controls. Use memory only and a clean profile. Disable saved-source restoration. Load only the explicit test clip. No automatic capture or source switching. Apply §5 DOM-only drags, revision snapshots, expiry, publication and veto rules. Separate raw and masked examples by explicitly turning the overlay off and waiting for k=0 before selecting the next mode. Permit only one mode at a time. For S3 an exact pair may use a held decoded clip frame until its matching refined mask publishes within expiry. Never bypass freshness for a still. Use measured motion for cadence, separate held frames from live results. No physical devices, new scenes, production migration, audio capture or merge. Deliver creative_camera_frames.md §7 A–D including matched hair and finger crops at rest and reach, settings, timestamps, edge defects, frame time and mask cadence. Verify clean canvas and unavailable-mask state. Creative QA and user decision before build.
S5 retains those guards for the full lifecycle, asynchronous sources and competing gate users. S6 checks 8 Hz contrasting colors, ±.09 edge at .01 softness on mask .5 and striped pan. Inspect pixels, k and gate starts. Force veto at .10 and .49 s against competing steps. Delay seven frames at a reach and replay an old reply after reset. Assert exact pair IDs, expiry, all-zero success and no raw fallback. Hold the gate through Custom color + crop commits. Verify REC-resize corners within 1 CSS px and no bar hits.
S6/S7 require lead-run gates, Chrome persistence, off/hidden, source swap, worker stall, rapid edits, C/MIDI, E/L/G, scene changes, narrow/letterboxed interaction, playable REC with audio and matched stills. Compare default 60 adaptive frame times, mask target ≥24 fps and pilot §7 regressions. Separate unmeasured hardware and soak targets from clip results.

## §8 Comparison
| Choice | Scope | Benefit | Main risk |
|---|---|---|---|
| A | M | one requested record | coalesced writes |
| B | M+ | reversible drag | competing gesture lifecycle |

## Research gaps
S1 §5 identifies arrival, send and publication boundaries. The cost of retaining matched RGB and the proposed 250 ms ceiling need Chrome evidence. A discrete ramp limits starts, without guaranteeing scene-wide luminance for every video.

## Recommendation
Choose A. The single requested record supports immediate guide manipulation and gated live edits and preset recall while the compositor alone decides when an image is safe to draw.

## Decision needed
Lead picks A or B after challenge. User judges compositions and edge quality at S3 and S7.

## Skeptic response
- C1 HIGH · accept · §§2–3,5,7 rev 2. DOM updates continuously. All output edits go through the shared gate at zero, including crop and matte. This narrows creative §3 to the guides during a drag.
- C2 HIGH · accept · §5 rev 2. Emergency suppression overrides a ramp and charges the shared clock once before competing starts. Ordinary ramps finish.
- C3 HIGH · accept · §§5,7 rev 2. Exact source and frame pair, guarded pre-EMA and atomic post-GL publication. Expiry and stale-reply probes required.
- C4 MEDIUM · accept · §§6–7 rev 2. Transform write owns measurement. Bars excluded, REC corners checked.
- C5 MEDIUM · accept · §§4–5,7 rev 2. Resolve Custom separately. Freeze the complete revision until zero even on same-key edits.
