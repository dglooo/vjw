## TL;DR
The most convincing work is choreography inside a sustained pose. Protect it when transport, routing and effects change.
My first priorities are to clear old musical state on real jumps, verify the final picture against the flash budget and budget actual scene pairs.
For the artist, the biggest multiplier is letting a fragment direct a few more existing controls. For a gig, it is knowing exactly what the next button will put on the projector.
Keep the one WebGL2 stage. The clearest opportunities are in how existing parts meet.

## Freshness
22 December 2026, Moscow. Local advisory review of `5cf7d3ed44194f3be549b73ee4211da44f7542d3`. Source paths below are relative to `web/src/` unless otherwise indicated. Used the project graph as a starting point, checked this revision, read specs, tests and prior runner records. Scene numbers refer to `scratchpad/breaks-dec22/VeeJay-21-22-dec-2026.txt`. Inspected #01 and #08 stills. No new execution of gates, browser trials or hardware measurements. A warmed file capture, an offline replay and a two-hour show answer different questions. All thresholds below are proposed unless attributed.

## §1 Current reality

**From opening the app to leaving the stage.** Start audio, open «Источники», authorize and choose line-in, or drop a file. The app requests two channels and disables speech processing. Verify the physical pair at soundcheck. The level and clip indicators help. Per-channel diagnostics are debug-only. The saved camera can reopen at startup. These are distinct from choosing camera visibility in a fragment (`audio/input.ts:118–174`, `store.ts:29–30,53–57`, `app.ts:202–221`, `ui/Overlay.tsx:261–354,406–413,496`, `thoughts/spec_veejay_wizard.md` §§1–2, 7–8).

Open «Студия», name a Set, search and add rows, save it, start it. In the separate Builder, choose one source, score fragments, repeat a passage, save and insert a **copy** into the Set. Each copy uses one pad. The fragment data is cloned, while source and presets are resolved at play time. The colored eyes starter uses this very path. Distinguish the selected tile, next cue and on-air monitor. Audition goes to air and recording blocks rehearsal. Use «В эфир сейчас», queue a row, or switch to pads for MIDI. Learn, conflict handling and pad inhibition during editing matter. Four banks of 16 address authored positions, including unavailable rows (`ui/Midi.tsx:177–222`). Stop the Set to disarm it. REC stop and leaving presentation with F or Escape are separate actions. F keeps the same canvas. The fullscreen trial passed 13 checks without a physical projector.

Evidence — `ui/Studio.tsx:74–145,344–367,402–469`, `ui/SceneBuilder.tsx:219–243,307–345`, `setlist.ts:246–259`, `program.ts:27–44,73–134`, `midi.ts:91–141`, `app.ts:294–328,480–489`, `agents/planner/plan_stage_fullscreen.md` §4. Preserve the quick Set view, explicit takes and separate editable copy. See `thoughts/spec_studio.md` §§1–4 and `thoughts/spec_scene_builder.md` §§1–3.

**One signal all the way to #01 ТАБЛО.** Line-in enters the shared hub and onset worklet. File onsets wait for the output clock. Capture uses context time plus reported input latency. Energy, recent hits and arrangement feed a native fire and envelope. The optional Return route distinguishes a navigation event from a visual permit. The director handles timecodes and the eligible event. Gain, mute and reactions transform the sources. A bound flash input passes the shared gate. ТАБЛО first needs a low value to arm. Its admitted drop opens the board. Moving bass with body or renewed kicks sustain it. Three consecutive weak beats close it by default. Its own speed, amplitude, manual opening, text, camera center and upper gust already exist. Keep the independent trigger, sustain and decorative hit.

Trace — `audio/input.ts:16–53,85–111`, `frame.ts:32–37`, `app.ts:763–817,867–884,939–987`, `audio/liveReturn.ts:81–106`, `gl/live.ts:949–958`, `gl/post.ts:53–86`, `scenes/splitFlap.ts:21–36,54–67`, `scenes/splitFlapMotion.ts:36–59`, `scenes/musicTail.ts:12–65`. CUE reanchors a bar. Forward jumps can take the last crossed file timecode. Confidence loss can move counting onto fallback time (`app.ts:622–637,867–874`, `director.ts:185–211,343–380`).

**What holds up visually.** In `scratchpad/breaks-dec22/air-wide-rev/split-flap-plus-7.jpg`, the worn yellow type still reads at a glance. The hinges briefly interrupt whole words instead of erasing the title. The corresponding RUN §13 reports +353 ms detection, +370 ms motion, rest at +20.669 s, billed p95 3.74 ms at 1280×720 and two late frames in 1,735. In `scratchpad/roots-dec22/solo-isolated/black-gravity-plus-7.jpg.thumb.jpg`, #08 reads as an inverted black face suspended by gravity against white. The finest drips are fragile at distance. RUN §9 supersedes the earlier second performer and reports 6.46 ms p95, two late frames, with a separate unexplained GL error in a concurrent run. The scene file families match the revisions cited there and in §13. Likewise #16's triangles were retired after the shutter trial (`scratchpad/live-dec22/RUN.md` §§20–21). Preserve these revisions.

**Rendering.** The compositor supports feedback pairs, alpha masks, clips, transformed layers and blends. It renders both fade branches before the overlay and final post. A World gets a shared 3D camera, model materials, key, rim, fill, environment and optional reflected floor. Separate composited layers do not share that World depth. Manual A/B and validated shot direction exist. Keep real occlusion inside one World. Particles default to 65,536 and clamp at 1,048,576, with a 4,096 tile cap. WebGL2 transform feedback coexists with an optional WebGPU splat path from 262,144 particles when ready. The recorded snapshot cost in the estimate is fixed (`scenes/particles.ts:41–51,249–266`). The maximum slider value promises nothing about the frame budget. Protect prepare-ahead disposal and the lost-context quarantine.

Evidence — `gl/live.ts:853–892,994–1040,1555–1576`, `gl/engine.ts:322–375`, `three/world.ts:69–81,148–220,249–269`, `world/spec.ts:61–68,176–216`, `scenes/particles.ts:1–13,30–51,181–207,222–249,303–308`, `app.ts:76–125`. See `thoughts/spec_world3d.md` and `thoughts/spec_world_direction.md` §§1–2. The original pilot roadmap undersells today's software. A desktop shell or verified Windows venue rig remains outside this review.

**Camera, clips and proof.** The camera can take a file or device. Segmentation uses a worker, temporal smoothing and a guided edge pass where supported. Tracking provides face and hand controls. A busy points lane need not block picture delivery. The paired path checks age and generation. Independent muted video layers share upload helpers but own their decoders. Cross-device sync is unverified. The #02 МОЛНИЯ camera trial used recorded input with no point or mask model, so it cannot substantiate live cutout performance (`camera/camera.ts:1–8,62–65,283–294,819–876`, `camera/host.ts:41–46`, `camera/points.ts:5–12`, `scenes/video.ts:1–10`, `scratchpad/breaks-dec22/RUN.md` §12).

## §2 Independent top ten

⚠️ Assumption, needs confirmation — estimates are engineering days for one experienced developer with current fixtures and local Chrome. They cover a narrow implementation and regression checks. Artist approval, equipment access and unattended soak time are extra. Confidence refers to the diagnosis. Each check is a proposed falsifier.

### 1. Clear stale reveals on real transport changes
**Observed.** `scenes/splitFlapMotion.test.ts:102–129` simulates a seek by jumping the supplied time. Production `frameMusic` uses the audio context clock. A fast media seek can leave that clock continuous. `app.ts:648–705` resets drums, CUE, Return and seek-related clocks but exposes no discontinuity to `musicTail`. The arrangement detector inhibits fresh arming for one second, separately from an already-open pose (`audio/arrange.ts:91–95,208–214,250–254`). An ended line sets source to null (`audio/input.ts:92–94`).
**Inferred.** A jump between loud grooves could carry a prior reveal across the cut. This is a test gap, with no reproduced live failure.
**Proposed.** Give shared sustain logic a transport revision on seek or source replacement, clear its latch, require fresh admission and let each pose ease home. Show “line lost” and a reconnect action. Preserve CUE, manual reveal, timecodes and intentional silent operation.
**Tradeoff.** Resetting on every quiet fill would destroy musical continuity. Use explicit transport events only. Small CPU cost, risk of a stale queued edge. Medium confidence, 2–4 days.
**Check.** At 30 and 60 Hz perform 20 fast loud-to-loud seeks plus input swaps. Zero old holds after authored easing, zero false relaunches, all half-second fills survive. Preserve `agents/scene_drop_rule.md` §§1–2.

### 2. Verify the mixed picture against the flash budget
**Observed.** `agents/hardening.md:146` flags four large luma steps in a closed second for eight VS3 looks on WAV2. `gl/post.ts:15–35,53–86` caps flagged inputs. Branches, clips, transitions and post can all change the finished frame.
**Inferred.** A clean admission count alone cannot explain what the audience sees.
**Proposed.** Reuse the 64×36 meter on recorded final frames. Correlate suspect periods with the shared gate and inspect bright area and opposing changes. Fix only confirmed culprits at their light input. Preserve shape motion and reference images.
**Tradeoff.** Four steps could come from legitimate motion. A blanket brightness clamp would flatten the art. Analyze offline with no production GPU readback. High confidence in coverage gap, 2–5 days for audit and first correction.
**Check.** Replay the eight looks, two fades and a strobing clip at both rates. At most three admissions per closed second, zero unexplained four-step windows. This is a project diagnostic, no compliance claim.

### 3. Budget real transitions on the performance machine
**Observed.** `agents/planner/plan_live_controls.md:87` reports two entry frames of 25.5 and 29.1 ms despite 1.9 ms billed p95. #03 СДВИГ alone reached 15.11 ms warm billed p95 (`scratchpad/breaks-dec22/RUN.md` §7). Mountain Wet repeated with eight late frames on M4 at 720p (`agents/tester/test_report_world_places.md:10–26`, 81eee95).
**Inferred.** One heavy fade could consume a downbeat. The existing late counter compares against a moving median, potentially missing sustained slowdown (`quality.ts:38–42,69–110`).
**Proposed.** Measure delivered frames per second and longest gap alongside both branch timers during rehearsal. Flag expensive pairs. First compare an authored lighter variant, for example a Reduced floor during the heavy entry. Changing a transition shader alone can still leave two costly branches. Keep output size fixed.
**Tradeoff.** Warm-up, prepare-next and the governor already help. A second automatic policy can hunt and soften type. Start advisory, cap telemetry memory. High confidence in isolated spikes, medium for a specific pair, 3–6 days.
**Check.** Across 100 warmed takes on a 60 Hz target, no gap over 33.4 ms and no sustained second below 58 draws. Report cold starts separately.

### 4. Let a Return accent leave the Set in place
**Observed.** The session-only trial can advance a Set (`ui/SourcesTab.tsx:130–148`). At ±350 ms, continuous calibration rose from 8/20 to 16/20 at 60 Hz and 5/20 to 16/20 at 30 Hz. Five events were unmatched, 0/17 marked negatives hit, hot gain lost one match (`agents/planner/plan_live_controls.md:105–109`). At b3bb7749 the 371.08 s excerpt recovered with Return, 767.65 s still missed (`scratchpad/breaks-dec22/RUN.md` §8).
**Inferred.** A useful visual accent may be an unwanted navigation command. Analysis history is written before Return replaces the visual level (`app.ts:946–952`).
**Proposed.** Add an opt-in accents-only route and show native fire, Return, visual admission and row movement separately. Preserve ordinary and existing trial semantics. Reuse the single permit. No synthetic fallback.
**Cost/check.** Medium confidence, 3–5 days. Avoid duplicate native follow-ups. Require ordinary navigation traces to match in accents-only mode, all three recovered first accents on nominal replay, zero new negative hits. The proxy labels use future context in offline analysis (`agents/audio-dsp/audio_mixes_music.md` §§1–4). Validate live causally.

### 5. Check a whole Set before it goes on air
**Observed.** Set JSON carries cues, while scene export and portable World assets have their own paths. Dropped clips shadow folder clips by name. A missing clip can render troubleshooting text (`setlist.ts:67–86,121–126`, `library.ts:575–607`, `clips.ts:1–8,61–76`, `scenes/video.ts:159–170`). Launch filters playable rows and guards presets (`program.ts:81–92`).
**Inferred.** A valid imported Set can play the wrong picture or expose a prompt.
**Proposed.** Add a dependency check by row next to Save and Start. Reuse current parsers and clip lookup. Include each referenced preset, model, timing source, missing clip and same-name collision in a portable checklist. Keep optional cameras advisory. Offer relink and an artist-picked fallback.
**Cost/check.** High confidence, 3–6 days. Avoid bulk media copying and blocking metadata reads. On a clean profile, detect all six deliberately broken references before air, preserve pad numbers and show zero editor hints on stage.

### 6. Give the audience a clean output while the operator works
**Observed.** F and Studio share the canvas. The monitor says rehearsal is live. No separate program output surfaced in the stage, Studio or recording paths. Single-monitor operation is the agreed scope (`thoughts/spec_studio.md` §§1, 4).
**Inferred.** Correcting a row by mouse in a projected browser costs the clean frame.
**Proposed.** Optional future second-display trial. Mirror the final canvas through a muted local stream to a user-opened presentation window. Keep one engine, HUD, pads and source recovery in the operator window. Retain live rehearsal warnings and F as fallback. An isolated preview would require separate proof.
**Cost/check.** Medium confidence, 4–8 days for a prototype. Capture latency, popup denial and background throttling are real risks. Require zero control pixels in 30 edits, ≤1 frame p95 additional delay, uninterrupted rendering on window close.

### 7. Phrase existing scene controls from the fragment timeline
**Observed.** General bindings already have amount, attack and release. Fragment tracks have four targets and five source choices. Only eye points carry speed (`bind.ts:13–19,178–190`, `automation.ts:2–25`, `programFrame.ts:63–80,116–119`, `thoughts/spec_scene_automation.md` §§1–2).
**Inferred.** The artist must leave the timeline or duplicate variants to change how the same mechanism dances.
**Proposed.** Start with explicitly allowed rate and intensity tracks on #01 and #05. Expose source, depth and release independently. Show the evaluated value beside each point. Restore existing bindings when the fragment ends. Keep weak-beat hold, manual overrides, light inputs and camera switches separate.
**Cost/check.** High confidence, 5–9 days. Extend validation, import and copy tests. Avoid double smoothing. On one uninterrupted 16-bar fragment switch hats to kick, vary release alone, verify unchanged integrated base speed and exact legacy playback without maps.

### 8. Make camera readiness and concealment unambiguous
**Observed.** C and fragment hide affect the overlay. A separate picture switch hides RGB while masks can continue (`ui/Overlay.tsx:323–324,413`, `camera/camera.ts:177–185`, `camera/overlay.ts:299–305`). An older face test found 0/45 at original size and 45/45 after a 2× crop (`agents/hardening.md:145`).
**Inferred.** A performer can mistake a hidden overlay for hidden lenses, or a framing miss for a failed tracker.
**Proposed.** Surface the existing picture switch in the performance strip and keyboard actions. Show source, overlay, mask freshness and face lock separately. Guide physical placement or framing before spending inference time.
**Cost/check.** High confidence, 2–4 days. Reuse age and visibility counters without new inference. Toggle #05 twice while its two-beat delay is active. Require zero pre-hide images on return. Report actual face lock in three distances and two light levels.

### 9. Give a clip a repeatable first frame
**Observed.** Video supports fit, zoom, speed, jumps and idle pause. File lookup and initial play happen at draw. The previous frame can stay until a new one decodes (`scenes/video.ts:19–49,112–157`).
**Inferred.** A portrait loop may arrive in a different pose after a repeat.
**Proposed.** Offer optional restart-at-in-point on cue entry. Prepare just the next clip using the existing callback and a decoded-frame readiness flag. Hold a selected still if late. Preserve free-running musical speed by default.
**Cost/check.** Medium confidence, 4–7 days. One extra decoder competes with the camera. In 30 repeated launches of a numbered 30 fps clip, at least 29 first frames within one frame of target, zero stale frames. This establishes start accuracy only.

### 10. Make REC failure visible across part boundaries
**Observed.** Twenty-minute takes already overlap at rollover. Errors log to console. The saved promise resolves after a download click. The HUD tracks the outer stop action (`recorder.ts:9–20,37–86`, `app.ts:480–489`).
**Inferred.** A dead recorder could still look live. A browser download request provides no disk confirmation.
**Proposed.** Show current part, elapsed time, recorder state, errors and handoff status. Surface unplanned stop and recover the partial take without interrupting the stage. Recheck file delay at REC start (`audio/input.ts:97–99`).
**Cost/check.** Medium-high confidence, 2–4 days. Browser download policy and WebM memory remain constraints. Record 41 minutes, decode all three parts, check boundary skew within one 30 fps frame and require a forced encoder failure to appear within one second.

## §3 Creative upside

These are proposed sibling looks. Keep approved originals selectable. Every brightness impulse still spends the shared flash budget.

**The face arrives one syllable late — #01 ТАБЛО and #05 СТЕРЕО.** A locked yellow title fills the stage. A brush of hats travels over the top hinges. On the first admitted drop, two narrow slots reveal the same eye in the present and two beats ago. A kick moves the openings across the word like a mechanical reading cursor. Bass pressure deepens the tilt. On breakdown the delayed eye catches up before the cards seat. Keep at least two lower letters fully readable. Reuse the lens history sampler under the existing card apertures, with one shared camera crop. The performer can shorten delay, hold a pose or hide the picture. Fall back to two still crops. Overlap with 1, 7 and 8. The 34.3 MiB live history in `scenes/stereoLenses.ts:88–115` merits a measured allocation limit.

**A city reflected in a falling drop — #08 ЧЁРНАЯ ГРАВИТАЦИЯ and #03 СДВИГ.** The inverted figure hangs over blank white. The drop pulls a single black bead almost to the floor. Inside it a tiny inverted skyline straightens as the bead lands. Kicks shear the skyline, snare separates one satellite and sustained bass keeps the central strand alive. The city recedes to a hairline when body energy disappears. Use the existing cord geometry as a matte and refract a small cached city view with the bead normal. Avoid simultaneous full-resolution cities. A striped architectural still gives the same horizon flip cheaply. A knob controls magnification, zero restores the ink. Overlap with 1 and 3.

**The animal behind the bass cone — Night Shift and #04 ЖАБРЫ.** A dark speaker appears nearly flat. A rim reveals the ribs casting the animal into alternating strips. On a real drop, the ribs separate and the camera moves between them. A wolf crosses the reflected floor while kick offsets the cone and hats disturb only the nearest filaments. After three weak beats the camera backs through the aperture. Build sparse ribs and a cone inside the World for real occlusion. Reuse shot travel, material finishes and the existing #04 pressure signal. Provide an A/B hold and dry-floor switch. A flat aperture over the Reduced floor is the lower-cost option. Overlap with 3 and 7.

## §4 Sequencing and unknowns

**First step.** Observe a real seek in #01 during a strong passage, recording both clocks and the pose. If the latch clears reliably, skip speculative state changes. In the same quick iteration reproduce the eight historical light warnings and make REC errors visible.

**Next two weeks.** With one engineer, take the highest confirmed defect and rehearse the costliest planned pair. Add the minimum dependency warnings before expanding authoring. Trial accents-only if the performer wants Return without extra advances. Longer bets are scene-directed points, the physical second-display trial and measured decoder pre-roll. Defer wholesale GPU migration, a second renderer, automatic model upgrades and additional particle capacity until a paired trial identifies a limit they can remove.

**Three discriminating experiments**

1. **Jump or breakdown.** Use Micron 2 at 480.89 s, starting 30 s early. Compare uninterrupted play, a half-second fill, forward and backward media seeks during +7…+18 s, then a physical unplug. Log context time, media time, native edge, permit, bound input, opening and row at 30/60 Hz. Any stale open beyond two seconds without fresh admission raises priority 1. Zero across 20 repetitions moves it below 4.
2. **Are Return hits musically useful?** Blind-label an unseen continuous DJ hour before replay. Compare Ordinary, Return and accents-only at nominal and hot levels, using the two windows from `thoughts/spec_live_controls.md` §4. Count perceived returns, extras, visible starts and unintended advances separately. Promote accents-only if it gains ≥10 percentage points at ±350 ms with zero additional navigation or marked-negative hits. Keep the default unchanged otherwise.
3. **Venue rehearsal.** Compare a bare 720p60 Set with the same 30-minute loop including #03, Mountain Wet, #05, live USB, camera, MIDI and REC. Then add the optional output mirror alone. On a 60 Hz display, measure delivered fps, maximum gap, p95 GPU time, clip onset, A/V drift and heat over two hours. Reject mirror overhead over one frame or sustained output below 58 fps. If even the bare run fails, elevate 3 above feature work. Log strict zero-late separately.

**Remaining watchlist.** The Studio follow-up at 8b65afc superseded UNKNOWN with a T16 failure despite Builder 12/12 (`agents/tester/test_report_studio_builder.md` §§3–4). The 34-preset hold sweep reused one signal at 320×180 (`scratchpad/live-dec22/RUN.md` §16). Neither proves venue stability. Check 120 Hz displays because 30 mode skips alternate callbacks (`quality.ts:137–149`). Budget stale footage on GPU loss, unsaved drafts on reload, physical MIDI reconnect and stereo routing beyond channels 1–2. Keep the manual mask pin, text edits, crop controls, existing slot order and archived files. Test projected lettering at the back wall before adding surface detail.
