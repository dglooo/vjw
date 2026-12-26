## TL;DR
A manual reveal belongs to the operator until the next deliberate D, В or learned pad. Weak beats, silence and a stalled audio clock leave it intact.
Ignore D throughout a visible automatic gesture, including its return. Suppress local auto input throughout a manual gesture and return.
Keep moving, preserve automatic timing, and spend the usual flash budget on a genuine rise only. Pure accents remain one-shots.

## Freshness
2026-12-26, master 8e4398ae. Static review. See thoughts/spec_veejay_wizard.md §§2,5,7, thoughts/spec_reaction_hotkeys.md §Triggers, agents/scene_drop_rule.md §§1–4, agents/planner/plan_live_toggles.md §Steps and scratchpad/drop-toggle-dec23/RUN.md §Baseline and D checks. The artist decision in agents/STATE.md HEAD supersedes the old manual natural expiry and bass-launch takeover.

## Chosen variant
Retain the existing per-live-instance map, one command per draw and local consumer feedback (plan_live_toggles.md §Chosen variant). Keep input and DSP contracts, saved documents and mapping unchanged. No dependencies or donor copies in any step.

## Checkpoints
CP1 freezes manual ownership and automatic visibility for all consumers. Run `npm run dev`, play a file with a sustained scene selected, press D, wait through silence, then press the learned pad. See a smooth return. In normal mode tap D during a detected rise, hold and return. Compare with untouched playback. Repeat on each family below.

## Steps
Paths relative to web/src. Each step uses an isolated frontend-coder worktree. Add regressions first, report the tree and pause for lead RED on the named tests. Then implement and hand off to the lead for GREEN on the same cases, targeted Chrome and `npm run lint && npm run typecheck && npm test` in web/. Record tree/SHA, commands, exits and evidence in scratchpad. Keep audio out of Git.

### [x] S1.1 · CP1 · Decide once, sustain the shared turn
Invoke the `ponytail` skill (full) before writing code.

No dependency. Coupled seam in frame.ts:5–12, gl/live.ts:136–156,696–714,783–810,848–855,979–1035,1088, app.ts:335–341,657–690,1015–1018, scenes/musicTail.ts:28–81 and alterEgoMotion.ts:15–50. Keep active = accepted manual hold, owned = previous active. Add optional per-draw visible feedback covering admitted launch through the last visible return sample. Retain manual origin separately through its return. An inactive manual return permits deliberate restart. Use OR over current nodes, refresh flags on each actual draw. One record per node even with several bindings. Offer feedback on ordinary frames before any D and beyond two seconds. Reuse records. No tile, outgoing or hidden branch may claim the incoming gesture.

1. Before changing handAt, smoothing, target or flash, decide from the previous displayed frame. Manual owner + valid D releases first. Existing auto visible consumes D without changing anything else, including normal automatic motion, cooldown, raw inputs or flash. Idle D or deliberate reversal launches at its own gain even on a coincident edge. Avoid borrowing a stronger detector level. Keep the 250 ms coalescing, focus/repeat, mute and sensitivity checks. A release goes only to owners, emits no rise, clears their edge/hysteresis and allows immediate re-entry.
2. Quiet incoming raw and directly bound automatic drop throughout manual hold and return, including after two seconds. Suppress held duplicates through low, without accumulating smoothing or a delayed edge. Preserve automatic spacing, one-shot limits, donor mix, Off frozen state and boundStep admission. Only the successful consumer claims. A blocked, unbound, hidden, below-threshold or busy node cannot claim, replay or spend a later slot. Keep global sources, history, cue, post, stage mask and transport unchanged.
3. Discard only pending requests on visibility/focus loss, including the invalid-at-drain path presently passing null as the scene. Do not invalidate the visit. Keep real cancellation on scene departure, dispose/rebuild, source replacement, seek, transport reset and context loss. Separate incidental analyser invalidation from transport changes. Clear stale commands, held flags and feedback on real resets. Do not resurrect cached poses as new auto gestures. Distinguish a frozen audio clock from backwards or discontinuous playback. Continue to reset actual seeks even during a hold.
4. In musicTail process discontinuity and owned release before sustain. Preserve hysteresis and observe levels. An admitted manual rise or continuing owner bypasses quiet, stopped and weak-beat expiry. Keep automatic watchdogs unchanged. Report true automatic occupancy on launch and while sustained. alterTurn also reports its own closing pose through the actual 2.5/rate beat return, excluding the static reveal floor. Keep the current pose on mid-attack reversal, preserve automatic busy checks and the no-music timed path. Other consumers add closing evidence below.

**RED O1** in gl/live.test.ts and scenes/musicTail.test.ts. Replace the two D2 manual-expiry expectations with sustained manual and separate auto decay controls. Compare automatic presses with a no-press run on launch + one frame, after 2 s, at closing midpoint and at rest. Assert no extra raw, mapped or secondary binding rise, no budget use, no queue or cooldown shift. Press again immediately after rest. Hold manual through weak beats, silence, frozen audio and new detector edges, then release on coincident auto and reverse. Check two nodes, veto, Off, mute, stale input, scene change and seek. Retain MD2–3. Chrome on ИЗНАНКА or Технокуб at 30 Hz, D and learned return through a long quiet passage. Compare a normal automatic cycle with and without D and verify no cue movement.

Update ui/SourcesTab.tsx:145 to explain second-press return and ignored D throughout auto. Use a real preceding admitted launch in ownership tests. A synthetic owned flag alone must never create a gesture or capture auto.

### [x] S1.2 · Actual envelope returns
Invoke the `ponytail` skill (full) before writing code.

Depends on S1.1. In scenes/ report visible as long as a launched gesture is still closing from its displayed pose. Use the existing envelope variable, without a guessed timeout, static reveal floor or autonomous animation. Group the identical feedback edits by consumer below. Keep motion clocks, bass, body, surface accents and manual sliders running.

- shortCircuit.ts dive, blackBoxLive.ts open, wallOfEyesMotion.ts open vs reveal.
- blackGravityMotion.ts act vs reveal, stereoLensesMotion.ts advance, choirMotion.ts open vs reveal (also Membrane).
- silkWebMotion.ts position (also Bass Gills), splitFlapMotion.ts level, unzipMotion.ts travel. Check first-press arming in bassGillsMotion.ts, shiftCityMotion.ts and reverseOrbitMotion.ts alongside the existing tensionMotion pattern. A deliberate first press may arm while an already-high automatic level cannot.
- acidWeaveMotion.ts open, stageMask.ts chevron rush for Vector Rush, liveMotion.ts voltage strength. Preserve the no-music and global mask paths and split the gated surge from vjHold. Only the live branch participates.

**RED O2** in manualTails.test.ts, sustainedMasks.test.ts and relevant motion tests. At 30/60 Hz prove manual hold then reversal, auto expiry with visible tail, fresh after rest, no idle false busy from sliders. Chrome compare a custom reveal and Split Voltage in a breakdown.

### [x] S1.3 · Galaxy Trip V1–V3
Invoke the `ponytail` skill (full) before writing code.

Depends on S1.1. scenes/galaxyFlight.ts:21–82. A bass return is already automatic. Reject D through its entire surge and glide, including the former confirmation path. Own only a real accepted manual edge. Keep the crest through silence without freezing travel, pressure, waves or steering. Block internal bass launches, stale arming, renewed kick confirmation and automatic edges during manual and its 7.2-beat glide. Start the glide from current surge. Keep automatic five-beat timing and natural 64-beat control.

**RED O3** in galaxyFlight.test.ts. Revise D6 replacement/expiry and confirmation cases. Check bass vs drop, both frame rates, 20+ beats without kicks, deliberate restart mid-glide, clock reset. Chrome compare V2 trail or surge while moving.

### [x] S1.4 · Live Slit
Invoke the `ponytail` skill (full) before writing code.

Depends on S1.1. scenes/slitVision.ts:65–113, slitVisionMotion.ts and slitGazeMotion.ts. Only the presented ready path owns or reports visible. Keep Clean/Phaser open past 16 beats with a moving dart, Gaze past 2.25 s with the revealed portrait, circuit past 2.15/3.3 s with scrolling and rush. Keep the manual envelope open through separate shutter timing. Use current values on release, retain the existing curves and re-entry. Auto follows all existing clocks through the last visible component, including slower mask duration. Keep hidden, photo, timedPhaser, face changes and program treatment independent.

**RED O4** in slitVisionMotion.test.ts and gl/live.test.ts. Replace D5 manual expiry expectations. Check raw and bound, timed paths, release at partial pose, no extra face/path step or stale ownership across branch change. Chrome Clean at 30 Hz with D, wait beyond 16 beats, pad, D.

### [x] S1.5 · Animal pairs
Invoke the `ponytail` skill (full) before writing code.

Depends on S1.1. scenes/shapes.ts:127–153, creatures.ts:275–286 and plexus.ts:151–167. Remember the previous animal. While manual, skip the bar timeout and incoming next pulses. Restore the exact previous target once, including mid-sweep. For a drop-triggered auto pair report occupancy during the slam, selected hold and visible automatic switch back. With hold zero and no scheduled return the completed retarget is the end of the automatic event. Distinguish ordinary scheduled changes, scatter, set change and non-pair events.

**RED O5** in shapes.test.ts. Replace D4 manual 32-bar expiry. Check 33+ bars, set reset, rapid reversal, both initial animals, held auto, scatter and zero hold. Chrome Abyss with Elevate, as in RUN.md.

### [x] S1.6 · Stock levels
Invoke the `ponytail` skill (full) before writing code.

Depends on S1.1. gl/live.ts bindInto and render. Handle actual direct level consumers without their own motion feedback. Keep the accepted steady value locally until release. Let normal mapping return toward the source-zero baseline, including inverse ranges, boolean thresholds and rounded long values. Report auto through meaningful mapped decay, avoiding a permanent lock from floating-point residue. Use one gated rise. A denied flash gives no ownership, later retry or rise. Do not keep feeding a synthetic drop. Never hold transient glare.

Audit scenes/builtin.ts:34,568–720,995–1019,1539–1647,2210 and fx/own and fx/isf headers. Include level, map, mode, preset, reseed, inverse, intensity, pulse_pillars (inverted), fully_open and other steady mapped effects. Keep bang-only donor accents transient. Preserve an admitted steady Bloom level. For scenes/isobars.ts and fx/own/laser-grid.fs sustain the open geometry while the hot burst decays. For scenes/lasers.ts sustain climax, let burst decay, report actual drop mode through its return. Do not convert flash-only flare, seams or blade highlights to continuous lights.

**RED O6** in gl/live.test.ts and existing rig tests. Cover real level, burst, inverse and reversed ranges, denied gate, one onset, automatic return and mixed event/level scenes. Chrome inspect steady shape and decaying accent separately.

### [x] S1.7 · Discrete gestures
Invoke the `ponytail` skill (full) before writing code.

Depends on S1.1. gl/live.ts direct and raw admission. A one-shot receives one pulse, no sustained synthetic high. Block D on a real automatic event through its local visible gesture. Use the admitted value for an instantaneous event. Where motion outlives the edge, report its existing busy envelope from the consumer. Do not enqueue ignored input. Keep ordinary scheduling, natural gestures, shared budget and event spacing.

Check boolean reset (continuous high wipes feedback repeatedly), points spawn/explode, wireform and wildform next including wildform2 pending flight, non-pair next, vortex nova, orb shatter, serpent whip, shatter recipe, negativeType advisory flip, echoSkin swap, mantis strike, flight soar in breakline and riptide, raw fluid splash and world/night pull. For deadSignalMotion.ts pane and faceCutsMotion.ts join, hold the steady revealed pose on manual, resume the existing return on D and clear a lost camera lock. Preserve autonomous shots and edits. Use the paired scene draw files to pass feedback where missing.

**RED O7** in gl/live.test.ts plus affected motion tests. Check an impulse and a longer automatic gesture after the binding has fallen, no repeated writes, queued flight or added scene flash. Compare a holdable portrait with a timed sign in Chrome.

### [x] S1.7 follow-up · Sustained poses inside a timed gesture

A steady visual state can exist behind a single launch. In First Light and Riptide, keep the manual flight aloft while travel, articulation and wind continue. On release let the flight land. In Orb and Vortex keep the manual radius or outward flow while particles move. In Echo Skin let the portraits exchange once and hold their surge. In Mantis keep the contact pose with its live articulation. Release each from the current pose. Preserve automatic choreography, idle cycles and pure accents. Cover real holds, automatic duration, continuity and cancellation. These additions refine the S1.7 classification.

## Acceptance mapping
Artist manual hold, auto exclusion and return map to O1–O7 and the CP1 demo. Input parity and pilot §7.3 map to O1 plus Chrome D and Learn. Continuous reaction (§7.1–2) maps to O2–O5 on a playing file. Gates (§7.6) apply to each step. No claim about hardware latency, recording or a 30-minute soak (§7.1–2,4–5). The lead records evidence. Split independent mechanical consumer groups into small worktrees as needed.

## Result

The integrated code at `59111b04` passed lint, typecheck, 2496 tests and the build. See `scratchpad/drop-ownership-26/RUN.md` §§1–4. Chrome exercised 132 stock entries in groups. The 113 sustained entries held through silence and accepted a release. The 19 discrete entries use one-shot inputs such as reset, next, spawn or a short accent. The integrated manual and automatic checks used the normal detector on a local Napes excerpt in ИЗНАНКА. A test MIDI port supplied learned notes. A generated video stream and a simulated face lock exercised Face Cuts. No external device was required.
