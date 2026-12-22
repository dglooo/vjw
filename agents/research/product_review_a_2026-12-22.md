## TL;DR
I would rehearse this build on the actual desk before trusting an unattended two-hour set.
A missing video can print its filename on the projector. A render stall can erase the optional detector's musical history.
Protect the way scenes breathe through a fill. Put the next artistic effort into directing how one image becomes the next.
My first change would keep technical messages out of the audience image, including recordings.

## Freshness
22 December 2026, Moscow. Independent local review at `5cf7d3ed44194f3be549b73ee4211da44f7542d3`. Code paths below start at `web/src/`. Run paths start at the main checkout's ignored `scratchpad/`. Numbers come from previous runs on their stated revisions. I inspected code, test cases, records and selected original stills. I ran no tests, build, capture or hardware trial. Local Chrome evidence cannot establish projector latency, USB routing, thermal stability or Windows behaviour.

## §1 Current reality

**At the desk.** Start audio, allow the input, select the interface and check both levels and CLIP. The code requests stereo without input processing and logs actual settings. Line-in feeds analysis and REC, with no local monitor. Files play locally. An ended line clears the source. CUE marks a heard downbeat. It cannot manufacture a drop. See `ui/Overlay.tsx:264–300,495`, `audio/input.ts:16–31,77–100,123–162`, `app.ts:612–638` and `thoughts/spec_live_controls.md` §1.

**Three distinct surfaces.** Open Студия, create a Set, search and add scenes with +. New rows wait for manual advance. Choose bars, Hold, a file time or a drop target as appropriate. The monitor distinguishes queued, timed, paused and manual states. In Конструктор сцен, save one source with timed fragments, presets, masks, effects and points, then insert a **copy** into the Set. Save the Set separately. Browsing is safe. “В эфир” auditions on program and is blocked during REC. Program rechecks saved rows and preset availability, filters unavailable scenes and arms the director. Press Запустить сет. Steer with explicit takes or learned pads. Return to the player for F and arrow keys. Esc leaves presentation. Stop the Set and REC separately. Preserve the four MIDI banks, stored positions, copies and conflict checks.

Sources include `ui/Studio.tsx:72–143,349–360,411–455`, `ui/SceneBuilder.tsx:216–241,297–370`, `setlist.ts:252–270,305–320`, `library.ts:516–548`, `program.ts:78–137`, `app.ts:128–139,294–335,480–490`, `thoughts/spec_studio.md` §§1–4 and `thoughts/spec_scene_builder.md` §§1–3. The earlier Builder review covered 12 cases. Studio's final tally was 16/17, including simulated pads 1/16/17/64 and a failed pacing target (`agents/tester/test_report_studio_builder.md` §§1–4). H1 on d7aefa81 checked the same-window presentation (`roots-dec22/stage-summary-U8pkuU/h1.json`, `agents/planner/plan_stage_fullscreen.md` §4).

**Signal to image.** A worklet timestamps hits. The render loop drains them against heard audio, samples spectra and RMS, estimates arrangement and updates the director. A Set can navigate on an eligible event. A separate drop level passes gain, mute, reactions, style, target and flash checks. In **04 ЖАБРЫ**, the armed binding feeds the КОРНИ driver, then `alterTurn` and `musicTail`. Moving bass with body or renewed kicks sustain the pose. Three consecutive weak beats normally initiate closure. Keep the independent cone kick and bass vibration. See `app.ts:750–815,868–875,939–987`, `gl/live.ts:944–955`, `scenes/bassGills.ts:18–41`, `bassGillsMotion.ts:9–26`, `rootsMotion.ts:27–41`, `alterEgoMotion.ts:15–42` and `musicTail.ts:14–66` in that directory.

**Pictures and limits.** Numbers refer to `breaks-dec22/VeeJay-21-22-dec-2026.txt`. At the same 30.9 s sample in `breaks-dec22/music-371-{native,return}/`, the two 04 peak JPEGs show a dark margin around the fibres in stock mode and pink sheets reaching both edges with Return. I expect that scale change to read better at distance than the fine filaments. In `roots-dec22/wall-face/wall-of-eyes-video-peak.jpg`, the uneven blinks and hard catchlights on **07 СТЕНА ГЛАЗ** give a single grey wall character. The recorded face drove all 900 sampled draws over 15 s but moved little. Tracking accuracy remains open (`roots-dec22/RUN.md` §8, c25c2207). The relevant scene bodies survived integration. For **08 ЧЁРНАЯ ГРАВИТАЦИЯ** use §9's solo figure. The older camera comparison in §6 predates its revision.

**Renderer.** Protect the WebGL2 compositor, alpha and mask handling, feedback and the shared budget of three flash onsets per second. Two branches can overlap before camera overlay, post and stage masks (`gl/engine.ts:332–378`, `gl/live.ts:405–455,862–883`, `gl/post.ts:13–42`). Particles already use transform feedback, 65,536 default, 1,048,576 requested maximum, with a conditional WebGPU path from 262,144 and reseeding on return. Swarm has its own 65,536, trails and bloom. Scatter samples an image. Fluid advects dye and velocity (`scenes/particles.ts:30–47,243–325`, `points.ts:1–22,282–335`, `fluid.ts:283–332`). Sustained rates require separate measurements.

**03 СДВИГ** draws instanced geometry at two detail levels and 2,300 stage points. Its 720p local warm billed p95 varied from 13.35 to 15.11 ms across two passages (`scenes/shiftCity.ts:44–73`, `breaks-dec22/RUN.md` §7). World already has shared key/fill, material finishes, a reflected floor, asset leases and validated direction (`three/world.ts:69–102`, `three/finish.ts:102–150`, `three/mirror.ts:47–104`, `world/session.ts:1–20`, `world/direction.ts:25–83`). Treat assembled rigid-body motion as experimental (`thoughts/spec_world3d.md` and `spec_world_direction.md` §§1–2, `spec_world_physics.md` §1, `agents/hardening.md:21`).

## §2 Independent top ten

**⚠️ Assumption, needs confirmation.** Ranges are engineering days for one experienced developer, with local regression work and existing fixtures. Venue access and new art are extra. Targets are proposed decision rules.

### 1. Keep missing media off the projector

**Observed.** Studio checks the scene ID and quarantine, with separate preset guards. Set JSON carries references. Library/World export is separate. A session drop can shadow a folder file by name. The video generator can draw a filename and “Клип не найден” into the image (`app.ts:133–134`, `setlist.ts:121–127`, `ui/Panel.tsx:713`, `clips.ts:1–9`, `scenes/video.ts:142–168`).

**Risk and proposal.** A valid Set can show private text after restart. First confine hints to editing and tiles. Then check resolved row and fragment dependencies before launch. Offer relink, transparent omission over known artwork or an operator-selected fallback. Keep optional cameras optional and preserve row numbers. Cost is metadata I/O and bounded first-frame decoding before play. **3–5 days, high confidence.**

**Counterargument.** Hints help diagnose a dark layer. Keep them on the operator side. **Check** a fresh profile with denied folder access, corrupt video, duplicate names and absent models. Flag all four, preserve the Set, and find zero diagnostic pixels on program or REC.

### 2. Make Return repeatable under render stalls

**Observed.** At 197.82 s on Micron 3, two trials counted four occupied drum bins and fired, one counted five and vetoed (`live-dec22/RUN.md` §13, 64ed889). Frame-time booleans feed 100 ms bins. A gap over 110 ms resets the supplemental detector, which requires 20 s of music. History records arrangement fires before Return changes the level (`app.ts:750–780,805–806,949–951`, `audio/liveReturn.ts:10–27,43–74,81–105`, `audio/history.ts:114–119`).

**Hypothesis and proposal.** A visual hitch can cost the next reveal. First expose reset, candidate, veto, accepted source, visual permit and target alongside existing analysis. Compare audio-timestamped occupancy using queued hits against today's booleans. Preserve real discontinuity resets and reject stale cues. Move energy windows to audio hops only if needed. Budget under 0.5 ms extra CPU per rendered frame. **5–9 days for trace and comparison, medium confidence.**

**Counterargument.** A louder hat also changes occupancy. Timing alone cannot repair every miss. Return stays opt-in (`ui/SourcesTab.tsx:130–149`). **Check** ten identical replays at each cadence, including induced stalls. Require identical decisions, no extra negative hits or lost baseline matches, and no more than 20 ms added median latency.

### 3. Budget mixed scenes for the actual display and recording

**Observed.** **19 Short Circuit 2.4** with segmentation and REC had 55 late frames in 3,232 and 26.03 ms billed p95 at 720p. **18** showed 78/577 late during concurrent work versus 0/660 alone (`agents/hardening.md:15–18`). The 60 adaptive output is capped at 1080p pixel count. Full uses the display size. Late counts use a rolling median. The 30 mode skips alternate callbacks. During REC, the size guard also freezes internal scale (`quality.ts:73–108,137–157`, `app.ts:737–751,987`).

**Inference and proposal.** A steady slowdown can look healthy and a 120 Hz source can defeat the intended 30 cap. Show actual intervals against the selected target. Test deadline-based 30 pacing and a lower internal scale before REC. Only then allow bounded internal reductions while retaining fixed encoded dimensions and feedback history. Reuse the governor, log both fade branches and flag unavailable GPU timers. **4–8 days, high confidence in diagnosis, medium in savings.** Reallocation itself can hitch.

**Counterargument.** The camera worker or encoder may dominate. Scaling would sacrifice detail for little gain. **Check** 30 minutes with 03→19, physical video and REC at 1080p. Require unchanged file dimensions, correct 30 cadence on 60/120 Hz and zero intervals over 25 ms for the 60 claim. Report failure separately for each condition.

### 4. Reset visual latches on real transport changes

**Observed.** File time can jump while Web Audio output time continues. Seek handlers reset drums, tempo, arrangement and Return. The 04 sustain path checks clock discontinuities, weak beats and silence (`audio/input.ts:107–111`, `frame.ts:36`, `app.ts:650–706`, `scenes/musicTail.test.ts:6–42`).

**Hypothesis and proposal.** A fast seek between loud sections could carry the old reveal. Reproduce with an actual player before changing behaviour. If confirmed, send one transport revision to latched scenes and delayed images. Reset automatic state on seek, replacement or loss. Preserve manual poses. Reuse generation tracking. **2–4 days, medium confidence.** A false reset spoils a fill. **Check** ten forward and backward seeks, file swaps and unplugs at 30/60. No old latch after the first new audio frame, no invented event. Keep the half-second fill and +7/+18 s groove intact.

### 5. Put independent motion envelopes on the Builder timeline

**Observed.** Timeline points support four targets and hats, kick, snare, fixed or off. 04 already exposes amplitude, rate, manual reveal and weak beats. Its rate also changes the closing duration (`automation.ts:2–22`, `programFrame.ts:67–79`, `scenes/bassGills.ts:18–28`, `alterEgoMotion.ts:29–42`, `thoughts/spec_scene_automation.md` §§1–2).

**Inference and proposal.** An artist wanting a quick attack and a slow retreat has to compromise. Add independent release beats with a legacy linked default. Allowlist existing gill amplitude and opening rate, plus release, as points. Start with fixed values and existing drum sources. Leave light, admission and weak-beat logic alone. **4–7 days, high confidence.** Small CPU cost, real serialization and preset risk. **Check** save, copy, export, import and repeat a 16/8/16-bar sequence. At fixed tempo, doubling release doubles closing time within one frame with identical opening and old-document poses.

### 6. Make camera visibility unambiguous

**Observed.** C and Builder “Скрыть” govern the overlay. 01, 02 and 05 can sample the camera inside the scene. The existing “Изображение” switch separately hides video while retaining masks. The camera path distinguishes fresh RGB from matched mask pairs with a 250 ms age limit (`app.ts:139,411–412,551`, `ui/SceneBuilder.tsx:364–373`, `camera/camera.ts:177–185,283–293`, `scenes/splitFlap.ts:55–79`, `unzip.ts:94–116`, `stereoLenses.ts:87–116`).

**Risk and proposal.** An operator can believe the performer has left the image. Show overlay, direct picture and tracking status together. Expose the existing picture switch to deliberate MIDI Learn, preserve C and indicate when delayed imagery may remain. **2–4 days, high confidence.** Review every participating image history and luma transition. **Check** mark a camera frame, hide picture during a fade, inspect program and REC for 10 s, then reconnect. Zero marked pixels after the indicated clear point, masks continue, no stale replay or device prompt.

### 7. Tell the operator when capture fails

**Observed.** Recorder errors go to console. Download handoff resolves after clicking a link. The REC flag changes on command. Takes overlap at 20-minute boundaries. File audio delay is sampled at source selection (`recorder.ts:35–84`, `app.ts:480–489`, `audio/input.ts:92–100`).

**Inference and proposal.** A badge can outlive a failed recorder. Surface actual recording, part number, source loss, error and download requested. Reuse the shared track and split logic. Check delay again when starting REC. **2–4 days, high confidence.** Extra state must distinguish the retiring part from the current one. **Check** force recorder and rollover failure, unplug line-in and run 41 minutes normally. Warn within one second on failure, keep visuals alive, decode all three normal parts and measure sound/picture drift under 50 ms per part.

### 8. Give clips reproducible entrances

**Observed.** Muted looping layers already support fit, zoom, position, speed and a gated random jump. An idle clip resumes. A timecoded Set cue schedules a row (`scenes/video.ts:1–33,111–158`, `app.ts:868–874`).

**Inference and proposal.** Repeating a face reveal may start on the wrong expression. Add optional cue-relative in-point and restart beside resume. Prime one incoming decoder, keeping its texture hidden until ready. Reuse video-frame callbacks and the flash gate. **4–7 days, medium confidence.** Decoder contention and keyframe seeking cost memory and latency. **Check** 20 repeat takes of a numbered 30 fps clip. At least 19 start within one source frame of the mark, none show unrelated frames, audio stays muted.

### 9. Carry a silhouette across a scene change

**Observed.** Scatter reads one image. The fade owns two colour targets. Its transition uses default parameters (`scenes/points.ts:282–335`, `gl/engine.ts:210–228,332–362`). No particle correspondence between the two images appeared in these paths.

**Hypothesis and proposal.** Continuity of shape could make a long Set feel directed. Prototype one optional transition using a fixed grid of 16,384 points. Sample both images in the vertex shader. Follow local contrast towards the incoming silhouette, blending back into the exact target. Start with luminance edges and the existing transition clock. **5–9 days, medium confidence.** Avoid CPU readback. Overdraw and flickering letter edges are the risks. **Check** five A/B pairs at 720p, identical endpoint images, under 2 ms added warm p95, flash limits intact, artist prefers at least three pairs.

### 10. Separate audience output when the operator needs to browse

**Observed.** F makes the existing canvas clean. Audition changes program. I found canvas capture for REC and no detached display path in `app.ts:294–335`, `program.ts:115–137` or `recorder.ts:35–42`. Single-monitor operation is deliberate (`thoughts/spec_studio.md` §4).

**Hypothesis and proposal.** Only if live browsing is necessary, try an opt-in muted second window displaying the same canvas stream. Keep F and MIDI as fallback. Label rehearsal as live. A mirror cannot provide private moving previews. **2–4 days for the experiment, medium confidence.** Extra copies, window throttling and latency are risks. **Check** 50 edits and takes on a physical second display. No operator UI visible, added p95 latency ≤1 refresh, no new missed frames. Stop here if it fails.

## §3 Creative upside

**Cold type to living stone · 01 ТАБЛО → 07 СТЕНА ГЛАЗ · ranks 5, 6, 9.** Begin with solid yellow cards and a legible two-word name. A genuine drop starts the lower peeks. Hats lift the top edges. At the chosen cut, flecks from the letter edges settle into twenty white catchlights. The wall looks towards the performer while bass sustains focus. At breakdown it resumes independent blinks. Steer gust strength and camera visibility, or take a normal cut. Reuse the two-image point transition. Cheap version uses a grid wipe under static portrait peeks.

**The city breathes · 04 ЖАБРЫ → 03 СДВИГ · ranks 3, 5, 9.** A black cone compresses on kicks while sub movement trembles through its skin. On the drop, the gill veins stretch into two concrete horizons. Keep their centre fixed through the dissolve. Hats release tiny stone chips. After a fill the canyon stays open, then closes slowly on weak beats. Use the same edge transfer with a radial direction field. Let the performer hold 04 or trim release. On a loaded rig freeze the outgoing image once and use a simple slit transition.

**A face answers itself · 02 МОЛНИЯ → 05 СТЕРЕО · ranks 6, 8.** Open the teeth onto a precisely cued glance. Cut to two red lenses. Route the same performer through the camera input for a live answer two beats later in the right lens. Kick moves the rim, bass holds the aperture, then the portrait returns at breakdown. Keep the video layer and shared camera route distinct. Use the existing beat-indexed ring (`scenes/stereoLensesMotion.ts:11–28`). The performer can shorten delay or hide picture. Cheap version uses the built-in portrait throughout.

## §4 Sequencing and unknowns

**First step.** Reproduce the missing-video path with an isolated saved Set and a harmless distinctive filename. Inspect the final canvas and a recording. If visible, move the hint into the operator UI immediately. This is quick, reversible and protects every subsequent rehearsal. Next, add the dependency readout and the recorder failure indicator.

**Next two weeks.** With one engineer, finish rank 1, capture the rank 2 trace and test the transport hypothesis in rank 4. Run the baseline for rank 3 before changing graphics. A second independent effort could tackle pacing. Keep the artistic work to a single paired transition trial once the mixed frame budget is known. Defer general physics, a wholesale renderer migration, a second live renderer and new segmentation models. Existing geometry, particles and camera lanes can answer narrower questions first.

**Three decisions to make from evidence**

1. **Admission versus choreography.** Replay the frozen stereo files continuously, then start 30 s before the 197.82, 371.08, 480.89 and 767.65 s passages. Compare stock, optional Return and rank 2's timestamped variant at 30/60 Hz and three gains. No injected detections. At `b3bb7749` 371.08 needed Return (+254 ms) and 767.65 missed in both modes. At 480.89 stock 04 fired +358 ms, moved +440 ms, stayed open +7 through +18 s and rested +20.688 s (`breaks-dec22/RUN.md` §§6–8, `live-dec22/RUN.md` §§24–25). Check quiet openings at 1/10/20/28 s. Log audio event, Set move, permit, first motion, full pose and release separately. Preserve at least 16/20 proxy matches at unity within ±350 ms and zero marked negatives before testing unseen human-labelled mixes. The calibrated offline comparison at 5ad87f9 had 8/20 stock versus 16/20 trial at 60 Hz, five unmatched in both, 15/20 trial at +6 dB (`agents/audio-dsp/audio_mixes_music.md` §§1–4, `audio_mixes_trial.md` §2, `audio_return_misses.md`). Hold the default if unseen mixes lose precision. The 34-look replay in `live-dec22/RUN.md` §16 shared one detection.

2. **GPU versus capture.** Compare 03, 07 and 19 separately, then fading, at 720p and venue resolution. Toggle camera, segmentation and REC independently. Log frame intervals, mask age, callback CPU, GPU timers where available and memory after 50 switches. Keep scaling only if late frames fall at least 50% without lost lettering. If mask age dominates, examine frame pairing first. The worker caps mask transfer at 320×180 and the renderer smooths and guides edges (`camera/segment.worker.ts:35,84–88`, `camera/camera.ts:505–535`). Film a moving hand against a bright edge. Require p95 matte lag ≤2 source frames. Physical tracking and the pilot's 30-minute goal remain unverified.

3. **Full desk rehearsal.** Compare one local Hold row with a two-hour Set on USB, MIDI, camera and projector. Use a filmed sound/light reference for onset timing. Record every part, disconnect each source once and revisit the same cues after recovery. Require zero accidental takes or diagnostics on air, zero lost parts, correct bank positions and explicit recovery within 5 s of reconnection. A failed recovery promotes ranks 6–7. A clean run with stable event timing promotes ranks 5 and 9.

**Other checks.** Inspect Cyrillic overspill on 01's fixed 8+5 cards before export (`scenes/splitFlapPrint.ts:9–18`). Keep its approved lower peeks and optional upper wind (`breaks-dec22/RUN.md` §13, 17446357). Recheck intermittent shader-start errors in isolation (`agents/hardening.md:12–13`). Preserve existing stage-mask hold and camera framing. Check line routing and measure rig latency independently of structural drop delay (`thoughts/spec_veejay_wizard.md` §§2.1–2.8, 3–5, 7–8). A clean bench test alone cannot settle the live ranking.
