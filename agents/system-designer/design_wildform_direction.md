## TL;DR
One decision per destination. Codex supplies labelled examples offline. The browser chooses a shot on the current music and moves the existing camera.
Keep flight, scatter, lights, water and Space intact. Test six portraits and the same panther on two arrangements.
Prove the choice and framing together before changing the library or editors.
## Freshness
2026-12-17 · a8462a0 · thoughts/spec_wildform_direction.md §1–2, thoughts/spec_veejay_wizard.md TL;DR.
agents/research/research_donor_wildform_direction.md §1–3, agents/audio-dsp/audio_wildform_direction.md §1–4, agents/creative-director/creative_wildform_direction.md §1–8.
## §1 Constraints and shared contracts
R1–5. Chrome localhost, no playback service or new dependency. Use the existing native and generator panel. Study wd-take handoff only. No donor copy, detector change, playlist control or Night Shift changes.
Under web/src/scenes/, wildform2.ts owns flight and one camera closure per native including tiles. wildformDirection.ts owns selection and bounded orbit paths. wildformShots.ts holds reviewed immutable data. No editor or global camera store.
Case fields are stable ID, animal in cast order, energy finite in [0,1], phase 0 early or 1 late, event 0 scheduled or 1 drop, label mirror, poise or move. Animal names and IDs may be derived from immutable row order with a recorded mapping.
Save the independent request, verbatim reply and conversion checks with the proof. Pin the source digest and author with shipped rows. Reject duplicate coordinates, unknown labels, missing cast or malformed data before enabling. Invalid data leaves stock active.
## §2 Variants and comparison
### Variant A · conditional score
Use each authored row directly. Select the nearest energy column, ties to the left. Cuts .27, .50, .73 apply equally to every row. This equals per-row 1-nearest-neighbour on this grid. Claim only conditional AI authorship.
```mermaid
flowchart LR
  Cue --> Bucket --> Score --> Orbit --> Native
```
### Variant B · nearest class mean
Fit a one-dimensional nearest-centroid classifier per animal × phase × event. Average the authored energies for each present label only. Predict the nearest mean by absolute distance, ties to the earlier example. Evaluate once on input, never per frame. The reference distribution sets each decision boundary. No generated angles, remote inference or live LLM.
```mermaid
flowchart LR
  Codex --> Examples --> Centroid
  Cue --> Centroid --> Orbit --> Native
```
Wire shape for both variants per agents/creative-director/score_wildform_direction.md §1–3. Require exactly wolf/eagle/panther/stag/shark/jellyfish. Each holds four four-letter strings, row 2 × event + phase, columns .14/.40/.60/.86. Decode M/P/A as mirror/poise/move. Use animal/row/column IDs. Compare in integer ten-thousandths, rounding the input and each class mean once. Source means are exact at this precision.
| Option | Effort | R2 evidence and risk |
|---|---|---|
| A | S | All 96 examples replay exactly. Abrupt thresholds matter only on a new cue. |
| B | S | Record class means, winning margin and contributing IDs. A row MMAA puts its boundary at .50, MMMA at .62 instead of .73. Disjoint labels can be misclassified. Require exact replay of all 96. |
## §3 Playback and handoff
R1–2, R4, C5. Leave flight timing and priority intact. Expose the accepted destination and cause on that step. Capture the original bound next edge time and corrected bar alongside a deferred edge. Sample section energy via explicit existing source binding at acceptance, never from FrameInput.energy. Ignore rejected edges and confirmation.
On entry choose for the current destination. On each accepted flight choose once for the new destination. Start an eight-bar estimate relative to entry. Classify the original drop bar against the preceding anchor BEFORE rebasing future scheduled choices on that drop. Cache this phase with a queued edge, so late drops remain reachable. Bars [0,4) early, [4,8) late modulo eight. For a backwards bar on the edge frame take outgoing phase from the last valid pre-correction bar and keep the corrected bar as the new anchor. Without an old grid use relative early. Commit that anchor only when flight accepts the event. Clear stale anchors on reset or grid loss including any obsolete pending bar. No replay on reacquisition.
Use flight's positive BPM and confidence ≥ .3 criterion. Weak grid favours mirror on entry or next decision, with fallback timing untouched. On invalid input, Off or sustained quiet ease to stock. Treat ZERO_SYNC as unavailable sync. Use quiet bands to distinguish silence from audible weak-grid playback. Quiet bands alone for 0.5 s are a silence proxy. Resume after 0.25 s sustained activity. A frozen host completes the ease on resume.
Maintain one visible pose. On toggle, reset or recovery snapshot that pose, smoothstep over 0.45 s toward the moving target, shortest yaw. Repeat toggles restart there. Re-enable from current flight progress, skip elapsed cues. Stock-only instances bypass all new pose math. No effect on Space or audio.
Trace only decisions and changes in the proof. Include case version, cue and acceptance times, reason, animal pair, anchor quality, phase, event, energy, winning IDs and label, pose endpoints and landing. Log fallback separately. Keep the first animal deterministic and avoid a fixed six-shot cycle by sampling each return afresh.
## §4 Geometry and motion
R3, C1–5. Render a pose of yaw and pitch in radians and positive fit before deriving both view and uEye. Retain origin aim, 45° lens, FOCAL / fit distance, shared point sizing and water path. Unwrap yaw relative to the visible yaw at each segment, blend log fit, maintain level horizon. No light inputs.
For each animal calibrate mirror, held three-quarter poise, move start and move finish against creative §2. Use actual projected landmarks and deformed extremes at 16:9 and 4:3. Interpolate aspect corrections within that range, conservatively widen outside. Cap every push by the tested 4% landmark inset. If origin aim fails, report the missed target at S3 before adding lens or aim changes.
On first activation seed from visible stock, then glide into the named motion, arriving by 1.5 s including handoff. At takeoff capture the currently displayed directed path including any build. Open from it to a safe wide fit by flight progress .25 scheduled or .17 drop. Hold clearance to .65. Carry shortest-angle travel with eased ends through the strands. Ease into the next start pose by 1.0.
After landing complete the 25–40° pass or named portrait in 1.8 s of existing scene dt, then hold. A new flight takes the exact current pose. Use existing scatter build before windup for ≤12% extra fit within limits, .55 s attack and .2 s release, with flight precedence. No beat zooms.
## §5 Spike and decision
S3 isolated worktree only. Use a local harness against the actual native, private enable/disable, validated score, both selectors on identical inputs and the recommended path on screen. Keep the approved presets untouched. Record commands, SHA, exits and traces under scratchpad/wfdir/ separately from baseline.
R2 replay all rows, sweep energy 0–1 including ties, check monotonically ordered labels per row and both phases on accepted drops. At .60 early scheduled require panther A, stag P, jellyfish M. At .65 early scheduled compare jellyfish M for A versus Descent for B. Test missing inputs on fallback. No inference quality claim from training rows.
R1–5, C1–5. Show one uncut beat-backed 24 s controlled 120 BPM take at .86 and the return landing. Populate real nonzero band levels in both controlled runs to avoid a false silence fallback. Use creative §7 still times and §8 numeric criteria at both aspects. Change only energy to .14 at 6 s for the matched pursuit comparison. Log the build push, opening, queued drop, restart, weak grid, silence, Space and rapid handoff.
Run real dnb174-arr.wav for 44 s through file input with Space toggle. Align captures to observed drop. Verify one wolf arrival and persistent lock. Compare matched 720p Chrome M4 p95 and late frames with stock. No audio in git. Independent creative QA then user verdict before integration.
S4 after approval specifies the separate directed preset, default-off unbound generator bool, section energy binding, both editor paths, per-instance lifecycle and regression tests. Keep stock visual parity, undo and normal Space behaviour. No AI editor.
## Research gaps
⚠️ Assumption, needs confirmation. Origin orbit can meet the wolf and panther metrics. Quiet bands can approximate silence and Off. Test both on actual frames. The supplied inputs establish no explicit native silence flag or perceptual preference between unseen energies.
## Recommendation and decision needed
Recommend B for S3 pending lead choice. It preserves hand-authored landmarks in the score while learning different transition energies by animal and phrase. The jellyfish can approach sooner after three distant choices. Keep A if fidelity, motion review or held-out evidence favours the original bands. Either option runs entirely locally.
