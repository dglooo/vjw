## TL;DR

Give the music something to move on every phrase, even if nobody presses D and the detector misses the return.
Abyss lets the kick move a narrow front across the body, the bass bend its joints and thicken its points, the snare turn its hue and the hats disturb individual grains.
The silhouette also swims, sheds particles and turns in space between hits. The drop changes the identity of the body.
For new abstract scenes, carry those different spatial scales and response times into the material. Reserve one unmistakable change for the operator.

## Freshness

2026-12-23. Read-only study of stock `builtin:abyss` at `1399b27f` with separate repeat checks in §§4, 6. Scope follows `thoughts/spec_veejay_wizard.md` §§2.1–2.2 and `thoughts/spec_live_controls.md` §§2,4. The two excerpts illustrate musical phrasing. Detector validation still needs the frozen comparison suite in §4 of the latter specification. Apply `agents/scene_drop_rule.md` §§1–3 to new looks. This study changes no existing scene.

## §1 What moves on the same draw

Sources below are normalized control signals. Kick, snare and hats are detector labels in mixed music. Their hit heights reset to 1 regardless of strength, then decay exponentially with time constants 120, 120 and 60 ms respectively. The table gives a **second** stage of smoothing in milliseconds, attack / release. Each input runs its own one-pole filter before mapping to the indicated range. Zero is immediate. The time constants describe progress toward a moving target, so a 120 ms release does not imply a 120 ms animation.

| Source → input | Range, attack / release | Change in the picture |
|---|---|---|
| Kick → pulse | 0–1, 0 / 120 | The crest travels **out** as pulse falls. Radius = 1.25 × (1 − pulse), width .09, push up to .07 scene units. The vertex moves after the spring state is saved. No spring lag on the hit and no permanent dent. |
| Snare → hue | .55–.62 turns, 0 / 300 | A shift of up to 25.2° across the palette. Height, relief and moving stripes still shade each point differently. The eye and gills keep a separate offset. |
| Hats → sparkle | 0–.5, 0 / 80 | Independent brightness variation per point per draw. The multiplier spans 1 ± 2 × sparkle with expected mean 1. A fast tick changes the texture without asking the whole frame to flash. |
| Sub → size | 2–4 px at 1117 px stage height, 50 / 300 | The grains thicken. Per-point variation, perspective and stage height scale the diameter. The deposit divides by size to moderate brightness. The whole animal does not zoom. |
| Reese → swirl | .02–.20, 50 / 400 | A wide curl bends neighbouring particles together. It also increases the shark tail's depth stroke (.27 + .48 × swirl) or the jellyfish skirt's lateral wave (.14 + .24 × swirl). |
| Build → scatter | .15–.90 scene units, 1000 / 150 | A sustained breakdown loosens the body slowly. A return can pull it back fast. At the floor, most points take just .13 of the drift and a thin stream escapes. There is always current in the water. |
| Drop → next | 0–1, 0 / 100 | A rising crossing of .5 becomes a one-draw event. The target changes once. See §2 for the other path. |
| LFO → yaw, pan | ±.09 turns, ±.35 scene units, both 0 / 0 | Two smooth cycles on real time at .07 and .04 Hz (14.29 and 25 s). The camera sees changing relief and the subject crosses the frame. The shader corrects lateral drift from perspective. Neither follows BPM. |

Code under `web/src/` at the stated revision. See `scenes/builtin.ts:828–852` for the actual overrides, `bind.ts:81–94,145–205` for evaluation, `audio/drums.ts:13–32`, `audio/features.ts:16–26,70–87,103–132` for detector envelopes and `scenes/creatures.ts:21–44,107–195,274–310` for the visual effects. The generic Creatures defaults differ from Abyss.

## §2 Separate the clocks and the triggers

**Inside the body.** There are 65,536 points and two volumes sampled from `wildformData`. Even a quiet passage has a travelling stripe along the shark's flank or down the bell. The shark stroke runs at 3.35 radians per layer-second with a phase offset along the spine. The bell pumps at 2.7 radians per layer-second with a delay down its height. A separate hash selects roughly one point in ten for the stray stream. Drifting noise plus an individual orbit moves the targets. A damped spring (22.4–41.6 rad/s per point, damping ratio .5) pulls positions toward them. Flight distance and .35 depth supply relief. A trail retains .70 per 1/60 layer-second, adjusted for elapsed time. These overlapping movements prevent the figure from becoming a rigid cutout when the detectors go quiet.

**Clocks.** The LFO uses frame time in seconds. Hit age uses unscaled frame time. Build heat accelerates binding and layer time by up to 1.5×, then layer speed and live motion rate affect the native clock. Creatures caps its integration step at 50 ms. The grid's continuous bar count comes from beat and downbeat offset. A 32-bar wait is about 44.14 s at steady 174 BPM, conditional on the grid keeping time. It is not a promise about the recording's musical downbeat.

**Three ways to read a shape change.**

1. Ordinary can issue a native `arrangeOut.fired` with confidence ≥.56. Its visual level decays from that confidence with τ = 1 s. `confirmed` is a later check for navigation. The visual input need not wait for it.
2. A separate kick-backed mixed return can raise the Ordinary visual level to .56 without a native fire. Track the actual `drop` source, event `v.next` and changed target individually. Both visual paths use a .12 layer-second sweep, shark → jellyfish **or** jellyfish → shark. At mix 0 the target label has changed but every point still aims at the old body. As mix rises, point indices below that fraction retarget. At 1 all targets have changed and the springs can still be moving.
3. With no event, 32 counted bars trigger a 1.5 layer-second sweep. Whenever scatter exceeds .20 the count is **erased**. It starts again below or at .20. A bar reading below the stored start also restarts it. A simultaneous event wins. This is separate from both automatic detection and a Set advance.

Abyss keeps its new identity through weak beats. Its `hold: 32` is a rotation interval. For new sustained reveals, use the weak-beat release described in §5. Sources: `scenes/animals.ts:159–162`, `scenes/shapes.ts:111–130`, `scenes/creatures.ts:206–216,274–310`, `scenes/scope.ts` (`trailKeep`), `audio/sync.ts:186–200`, `audio/arrange.ts:105–186,237–296`, `app.ts:767–769,823–838,957–967`, `gl/live.ts:788–803,965–993,1015–1019`.

## §3 What can change the response

- **Bass transients.** Default and DnB use 30–60 Hz for sub and 60–250 Hz for reese. Each control measures the positive excess over a running mean (4 s time constant after startup), capped at 1 when the ratio reaches 2. A steady loud bass can settle near zero. The reese gate can hold the three low-band readings for .20 s on a kick. A second, later swell after a sharp ring is plausible. Neither signal establishes an instrument's identity.
- **Section tension.** During a sparse passage, build combines up to .4 from elapsed sparse time (full at 16 s) and .6 from a high-frequency rise. Outside it, build decays with τ = 1 s. A native fire zeros build. A musical return does not require a visible cloud beforehand.
- **Auto.** A hand pick outranks scene genre, then detection, then Default. The Abyss document has no genre pin. DnB's remap touches onset and treble, neither bound here. Dubstep changes the reese band to 70–350 Hz and Auto crossfades the built-in's reese input toward wobble (150–1500 Hz) over 2 s. A user copy reads the original sources. The song preset controls tempo and arrangement separately.
- **Live controls.** Source gains and mutes precede reaction ramps and Auto remapping. Keys 1, 2 and 3 affect the kick ring, both bass actions, and the snare hue respectively. Key 4 has no direct binding here. Hats, build and drop lie outside those four groups. Each reaction ramp takes .20 s, then the input smoothing still applies. Muting a source usually moves its input toward the mapping minimum. Switching analysis Off instead bypasses mappings, including both LFOs, and restores stored inputs. The shader still has layer time. Donor blending applies to SYN input names, absent here.
- **Light.** A native fire can add the shared post flash separately. Heat can change gain and pulse to the grid. Neither is evidence that the animal morphed. The Creatures event moves points and has no local flash-class input. Any new deliberate light accent must use the shared flash gate (≤3 per second).

See `app.ts:794–846,918–981`, `audio/settings.ts:37,132`, `audio/presets.ts:20,49–75`, `audio/features.ts:16–26,70–87`, `audio/arrange.ts:234–248`, `bind.ts:97–149`, `reactions.ts:21–28,107–114`, `gl/live.ts:664–689,965–993`, `fx/syn.ts:112–114`, `gl/post.ts:25–85`.

## §4 Two real passages

Lead-run `score.mjs`, isolated Chrome, localhost Vite, 1280×720, 60-full, 44.1 kHz stereo file at normal speed. Hold on the stock scene, no Set, Ordinary, ours, Auto, Mid, empty gain and mute lists. No manual event or signal injection. Lead started each excerpt 30 s before its marker. Times below use the player clock relative to the marker. Milliseconds identify the observed draws, with about one frame of sampling uncertainty plus uncertainty in the markers. They are not measurements of speaker-to-screen latency.

**Micron 2, 480.89 s.** The marker is an acoustic estimate in `agents/audio-dsp/audio_mixes_music.md` §1. Source `scratchpad/live-dec22/m2-480-30.wav` starts at 450.89 s. See `scratchpad/live-dec22/RUN.md` for provenance.

| Time | Observed action |
|---|---|
| −29, −20, −10, −2 s | Shark each time. Pulse reached 1 on 35 draws between −29 and −2 s. During the final two seconds the detector gave no new kicks but three snare and five hat peaks. The shark still swam. |
| +.033, +.047 s | First the hue reached .62 and sparkle .50, then pulse hit 1. At +.198 s pulse was .621, so the ring had travelled to radius .474. |
| +.231 to +.296 s | Sub and reese reached 1. Size climbed 2.565 → 3.622 and swirl .071 → .166, still on the shark. |
| +.331 s | Native confidence .888, grid at beat 48.918 and 176.72 BPM with grid confidence .346. The bound event changed the target to jellyfish. Mix was still 0. |
| +.348, +.399, +.465 s | First new targets, then 55.5%, then 100%. Navigation confirmation came later at +.848 s. |
| +7 to +18 s | The jellyfish stayed. 13 kick, 25 snare and 31 hat peak draws. Size ranged 2.001–3.929 and swirl .022–.161 (5th to 95th percentile). |
| +20 to +25 s | Zero kick peaks. Size and swirl were almost at their floors, yet 26 hat peaks kept disturbing the grains. The body did not revert. |

**What never happened.** The full 56 s had build = 0, scatter = .15. There was no build-driven disintegration. The grid reached at most 18.98 bars since its stored start. Only the event changed the animal. Auto switched Default → DnB at +17.363 s. No bound musical source changed under that remap.

**Sub Focus — Elevate (SOTA Remix), 146.5 s.** The second, ear-checked return is listed in `agents/audio-dsp/trackview_2026-11-16.md:48`. The lead decoded original stereo FLAC from 116.5 s to PCM16. The 80 s replay **missed the marker**. All 4,809 draws had drop = 0, no next event, no morph. The earlier whole-track measurement recorded a hit. This shorter replay has different detector history. The data do not establish the cause of the miss.

| Time | Observed action, all on the shark |
|---|---|
| −29, −20, −10, −2 s | The shark stayed active even before tempo lock. Pulse reached 1 on 24 draws between −29 and −2 s. In the last eight seconds of that window there were 13 kick and 18 hat peaks but no snare peak. |
| −.268, −.252, −.052 s | Hats reached 1 first, then kick, then reese. Sparkle reached .50, the ring restarted and the tail picked up amplitude. |
| +.331 s | Swirl .1995, almost maximum. Size only 2.003. This is a strong bend with thin points. Grid beat 34.750 at 174.29 BPM, confidence .389. |
| +.447, +.549, +.598 s | Another ring, sub at 1, then a hat peak. By the hat, size was 3.474 and sparkle .50. |
| +7 to +18 s | 17 kick, 28 snare and 39 hat peak draws. Size 2.043–3.703, swirl .023–.135 (5th to 95th percentile). No hero action was needed for those changes. |
| +25.531, +47.061 s | Scatter crossed .20 twice and erased the bar count. It restarted at +25.714 and +47.497 s. The longest observed count was 26.94 bars. The absolute grid passed bar 32 without a calm change. |

Auto stayed Default until +45.262 s, then DnB. None of the seven musical sources used by the scene differed between pre-gain and styled readings. The maximum build was .226 at +46.979 s, followed by peak scatter .218 at +47.363 s. A small loosening was enough to reset the clock.

**Evidence and limits.** Lead runs at `1399b27f`, exit 0 each. In `.claude/worktrees/abyss-score-23/scratchpad/`, run `ROOT="$PWD/.." TRACK="$WAV" OUT="$PWD/$RUN" PORT="$PORT" CUE=30 TAIL="$TAIL" node score.mjs` with absolute WAV path. Micron used micron / 5306 / 26 and Elevate used elevate / 5307 / 50. See each run's `summary.json`, `frames.json`, and main `scratchpad/safe-show-dec22/abyss-{micron,elevate}.{log,exit}`. Local evidence is ignored. No audio belongs in Git.

| Excerpt | Draws | Billed p95 | Frame gaps >25 / >50 ms | Changed sample pairs | Median changed pixels |
|---|---:|---:|---:|---:|---:|
| Micron 2 | 3,354 | 3.14 ms | 6 / 1 | 213 / 213 | 2,891 |
| Elevate | 4,809 | 3.71 ms | 0 / 0 | 307 / 307 | 2,859 |

Billing includes draw-loop JavaScript and the governor's GPU estimate, excluding the subsequent readback. Micron had a 149.9 ms gap near excerpt second 2.1. No reported audio underruns. The final canvas was sampled about every .25 s plus morph starts at 160×90. A pixel counted as changed if any RGB channel differed by ≥8/255. This captures light, camera and geometric changes together. Audio attribution comes from bound values and shader operations. No visual latency or isolated-instrument accuracy is inferred from the pixels. Peak counts count draws with source = 1. Several detector labels can share a draw.

### Lead repeat at both frame rates

At `f989849a` the lead repeated both windows in Ordinary mode with no manual gesture. See `scratchpad/safe-show-dec22/{micron-30,elevate-30,elevate-60}/`. The same score.mjs read the merged web directory with FPS 30 or 60. Each command exited 0.

| Replay | Draws | Changed sample pairs | First change of animal |
|---|---:|---:|---|
| Micron 2, 30 | 1,683 | 210/210 | +.372 s, a native event and a bound rise together |
| Elevate, 30 | 2,403 | 301/301 | +32.491 s, the 32-bar rule |
| Elevate, 60 | 4,811 | 304/304 | +32.491 s, the 32-bar rule |

Neither Elevate repeat received a positive drop level or a bound event. Both crossed bar 32 at excerpt second 62.490703 with a 1.5 layer-second sweep. The original 60 Hz run reset the count when scatter crossed .20 at excerpt second 55.531. Across seconds 55–56, the 30 Hz and 60 Hz repeats peaked at .19620 and .19945 respectively. Both stayed under the reset threshold. A recording can therefore show a convincing transformation without a detected drop. These runs do not establish that a change of frame rate caused the difference.

## §5 Recipe for the next abstract scene

Start with a folded field of strands. Send a slow travelling phase down each fold and let a sparse population of grains leave the edges. Stagger their return with a spring. Give the near strands a different apparent speed from the far ones. At rest the field should still fold, shed and drift even with a fixed camera.

1. **Kick changes position.** Send a narrow compression front down the strands. Keep this displacement outside the slow spring so that a hit reads on the first draw.
2. **Bass changes material.** Let reese twist the spine and sub thicken individual strands. A bent thin strand and a straight thick strand must both be possible. Keep the bend alive on a weak floor between hits.
3. **Snare and hats change different details.** Rotate a band of colour along the fold on snare. Let the hats redistribute brightness among grains with no intended increase in mean light. Preserve the much shorter hat tail.
4. **Build opens space.** Separate neighbouring folds gradually, keeping their shared direction. Make the groove work with build pinned at its natural floor for an entire song section, as it was on Micron.
5. **D changes the large structure once.** For example, turn the folds inside out while the same fronts and grains continue across both surfaces. Route the learned pad or physical D (В) through the existing admitted scene drop. Keep the operator in control of the timing. Do not add an independent timer or Set advance. For a sustained state use `scenes/musicTail.ts` and three weak beats by default. Continue animating through the release. A deliberate short gesture can finish independently.

**Manual path, from code only.** `app.ts:334–344,413–415,1006`, `midi.ts:29`, `gl/live.ts:138–152,969–993`. A pending request expires after 250 ms if the same incoming scene cannot draw in time. Gain and mute still apply. Direct drop bindings can take the request even with analysis Off. A held event above threshold cannot rise again. Manual spacing is 2 s and a trailing automatic level can remain suppressed until it falls to .25 or below. Neither replay used D.

**Checks for future work.** These are proposed scene checks alongside `agents/scene_drop_rule.md` §2.

- Replay both passages at 30 and 60 Hz. At excerpt seconds 1, 10, 20 and 28 verify a live image. Log the source, bound control and actual draw. In a passage without an admitted event, count zero hero launches. Require a local displacement and a separate material change within the same four-bar groove. Camera travel alone cannot satisfy either check.
- Compare one isolated peak per available channel with the preceding draw and the next .1 and .3 s. Look for an immediate compression, a shorter sparkle than hue tail, and a slower moving bass deformation. Record missing or saturated sources separately. Check that muted channels settle and that independent detail remains.
- In a separate manual run on a missed return, press D once. Log admission, first changed geometry, number of launches and Set position. Expect one launch with unchanged position. Check the learned pad the same way. For a sustained gesture inspect +7 and +18 s, a short fill, three weak beats, seek and stop. Verify the shared flash budget and measure frame cadence separately from draw cost.

## §6 Manual comparison

At `5253e9cd` the lead ran the same stereo Elevate passage in Ordinary mode with a deliberate Chromium keyboard event. The Russian В used the physical KeyD code. It arrived at 30.017596 s of the excerpt. The first render started 10.9 ms later and selected the jellyfish. The first portion of points retargeted at 30.040816 s. All points had new targets at 30.156793 s. Spring motion continued. One target change, zero measured drops in 2,282 draws, no scene navigation, no mask impulse and no shared drop flash. This measures browser dispatch to render start on this run. It excludes display and physical input latency.

The matching Micron 2 Ordinary control had no key press. Its native detector emitted .879 at excerpt second 30.348481. The target changed on that draw. A hand press and a detector can therefore produce similar footage. Identify the cause with both the measurement and the actual local scene input.

Lead evidence lives in `scratchpad/safe-show-dec22/` under `hand-elevate-key`, `hand-elevate-default` and `hand-micron-default`. Each ran `.claude/worktrees/abyss-d-23/scratchpad/hand.mjs` with CUE=30 TAIL=8 FPS=60 RETURN=0, and TRIGGER=key or none. All exited 0. The 38 s Elevate control had 2,258 draws and no shape change. Both Elevate runs changed 145 of 145 sample pairs. Those pixel comparisons establish activity. The operator trace identifies the cause of the transformation.

### The optional manual setting

With `20ecf0b7` merged in `644a724d`, choose **Дроп → Вручную · D** in the audio menu. The operator can leave the analyser running. The source, gain, grid, musical groove, timed cues and scene clocks continue. Detector readings stay visible in history. A native fire cannot launch the drop gesture, send a mask impulse, start a post flash or advance a Set on drop. D and its learned pad target the active scene. They do not fire a programmed Set advance. Timed progress such as the 32-bar calm morph remains possible. Reload starts in Ordinary.

On Micron 2, both manual runs armed two Hold cues with a drop advance. Without a press, the detector reported .888 at excerpt second 30.341748. The scene received zero and stayed on the shark. All 144 sample pairs changed. With a pad, MIDI Learn mapped channel 1, note 36 to KeyD through a simulated Web MIDI port. One note at 30.017596 s selected the jellyfish at 30.035011 s. The native fire at 30.336871 produced no duplicate. Both runs stayed at hold-a with zero mask and post impulses. See `choice-none` and `choice-midi`, same harness with ARM=1 RETURN=manual and TRIGGER=none or midi, exit 0. These are browser measurements with file playback and a simulated port. Physical desk response is unmeasured.

On the merged `644a724d`, `choice-key-final` in Manual launched once at 30.081505 s after a browser key event at 30.058231 s. The subsequent measured return at 30.352067 s stayed out of the visual feed. The Hold cue remained selected. A separate `hand-timed` run without manual input advanced hold-a → hold-b at 4.008580 s on a 4 s file marker, reason `timecode`. Both commands exited 0. All four Manual runs returned to Ordinary on reload.
