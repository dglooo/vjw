## TL;DR
D (В) and a learned pad reverse the manual effect still playing in the incoming scene. A fresh press can reopen it during the return.
Use the actual scene response to decide what is active. Preserve real one-shots, analysis, automatic routing and all light gates.
H (Р) hides or restores a global mask. N (Т) advances its figure. M (Ь) still pins.

## Freshness
2026-12-23, local e2fcf584. Tier 2, lead decisions this session. References are thoughts/spec_veejay_wizard.md §§2, 6–7, agents/scene_drop_rule.md §§1, 3, agents/planner/plan_manual_drop.md §Steps and plan_global_masks.md §Steps. This supersedes manual spacing for reversible participants only.

## Chosen variant
The lead chose one command per scene draw, with feedback from the visible effect, and two independent mask actions. Session state only. No scene document or MIDI mapping migration. No new libraries or donor copies.

## Checkpoints
- CP1 freezes local manual start, release and active feedback. Run `npm run dev`, play a file in Manual and try D three times on a sustained reveal, an animal pair and a live portrait. Music continues through the return.
- CP2 freezes the operator mask actions and saved figure. With the file still playing, try H, H, N, H, then M twice. Check the shape and status through a cue change.

## Steps
Each unchecked step goes to one frontend-coder in a separate worktree. Paths below are relative to web/src. For every step write Vitest regressions first, pause for lead RED, then hand off for lead GREEN on the same cases, the indicated Chrome check and `npm run lint && npm run typecheck && npm test` from web/. Log SHA, commands, exits and evidence under scratchpad. No committed audio.

### [x] S1.1 · CP1 · Shared reversible drop
Invoke the `ponytail` skill (full) before writing code.

No dependency. Edit gl/live.ts:137–154, 776–805, 835–840, 964–997, frame.ts near dropTarget, scenes/musicTail.ts and alterEgoMotion.ts:15–48. Update ui/SourcesTab.tsx:145 with the second press and natural return.

1. Keep app.ts input guards, incoming ID, one coalesced request, 250 ms freshness, cancel, sensitivity and mute. Decide once before iterating bindings. For a valid press, release if this live instance reported a continuing manual effect on its last draw. Otherwise request a start. Keep the two-second and held-duplicate block for automatic input and existing one-shots. Separate it from intentional release and renewed starts on reversible nodes, including after natural expiry or a veto. Do not shorten the global cooldown for every binding.
2. Use a small optional draw-local object via the layer FrameInput copy and frameMusic. Pass it explicitly to Split Voltage at gl/live.ts:838 too. Identify participating nodes through their actual direct drop binding and their feedback. Keep command immutable for this draw. Accumulate acceptance and continued activity by OR across consumers. Refresh on every draw. A tail owns a manual activation only if its real admitted launch succeeded. A muted, unbound, under-threshold, busy or blocked press never creates ownership. Clear stale ownership on cancellation, discontinuity, target departure or rebuild. Never leak this object to tiles, outgoing scenes, shared sources, stage mask, post or history.
3. A release emits no raw or bound rise. Suppress coincident auto for that local draw. Re-arm the affected direct drop edge, including smoothing residue, event hysteresis and high flags, so D on consecutive rendered frames works. Reopen through boundStep and normal flashGate with the donor cap. A previous high value cannot authorize new light. Leave Off smoothing frozen, other bindings and operator reveal floors intact. A denied edge never retries itself. Keep existing raw and mapped thresholds.
4. musicTail should return false immediately on an owned release, and stop reporting active on all natural exits. Retain weak beats, silence, seek and stalled-clock behavior. alterTurn should reverse continuously from the current pose even halfway through attack. Its present attack factor keeps increasing during a premature release. Bypass age/hold only for an accepted manual restart, preserve automatic busy behavior. Preserve callers without music and the single 180° flip in negativeType.ts.
5. **RED D1–3** in gl/live.test.ts and scenes/musicTail.test.ts or existing motion tests. Assert rapid start/release/start under 2 s, release mid-attack with no upward jump, natural expiry followed by a start, steady groove, automatic-only launch, two nodes and outgoing/tile isolation. Test held auto, Off, mute, seek, budget full then fresh press, one-shot spacing (retain MD2–3). In Chrome use a sustained scene at 30 Hz, D then learned pad then D with ongoing bass. Verify decreasing reveal and renewed rise, no navigation or global flash.

### [x] S1.2 · CP1 · Custom tails and animal pairs
Invoke the `ponytail` skill (full) before writing code.

Depends on S1.1. Forward the same draw context into the hand-built musicTail pulses at scenes/shortCircuit.ts:94 and blackBoxLive.ts:49. Keep their mapped kick, bass, energy and time values. Check the spread-based callers, including Choir/Membrane, Silk Web/Bass Gills, Wall of Eyes, Stereo Lenses, Black Gravity, Split Flap and Unzip. The shared maskTail serves Acid Weave, Vector Rush and Split Voltage. Preserve its programmed behavior without music and the global chevron. Verify early release re-arms high-edge wrappers.

In scenes/creatures.ts:275–286 and plexus.ts:151–167 use the shared scenes/shapes.ts morph path for two-member sets only. Capture the actual prior target on an admitted manual next event. Report ownership while the manual destination remains selected, even after the 0.12 s retarget settles. On release retarget to that exact prior animal once through the existing spring or stagger. Handle interruption during the morph. Do not fire another next on the same draw. Clear on another target change, set change or transport reset. Preserve natural bar switches, scatter pause, hold=0 and non-pair behavior.

**RED D4** in shapes.test.ts and focused tail tests. Cover both starting animals, quick reversal and third start, settled reversal, held input, 32-bar expiry and both custom pulse forms. In Chrome replay stock Abyss on Elevate, Manual mode. Check shark → jellyfish → shark → jellyfish with three presses under 2 s, once with the middle press by pad. Measure the target change separately from point settling.

### [x] S1.3 · CP1 · Live Slit portraits
Invoke the `ponytail` skill (full) before writing code.

Depends on S1.1. In scenes/slitVision.ts:58–101, slitVisionMotion.ts and slitGazeMotion.ts identify which live response is presented. Only it reports the manual activation. The raw Phaser/Clean uses 16 heard beats, Gaze uses its 2.25 s glance, the circuit uses its rush up to 3.3 s. End an active manual accent through its own return curve from the current values. Keep the autonomous clock and the selected face. Allow deliberate re-entry without waiting for automatic busy windows. Avoid advancing a face, alternating the path or launching the hidden score on release. Leave photo, timedPhaser, programmed phrases and independent one-shot face changes alone.

**RED D5** in gl/live.test.ts:225–242 and Slit motion tests. Cover rapid raw and bound release, third start, natural expiry, unchanged automatic busy and timed portrait paths. Chrome check live Clean with D twice mid-glance and again after return. Confirm no extra portrait step.

### [x] S1.4 · CP1 · Galaxy Trip V1–V3
Invoke the `ponytail` skill (full) before writing code.

Depends on S1.1 (c916d4b5). See plan_live_tuning.md §Separate Tier S change. Pass f.manualDrop as a trailing optional ManualDrop to scenes/galaxyFlight.ts:12–80 from galaxyTrip.ts:82–84 (V1 and V2) and galaxyTripV3.ts:336. Preserve each elapsed clock. Set reversible when offered. Report active only for a bound manual launch or confirmation of an existing bass launch (drop > .25), then while owned until release, natural expiry, another launch or reset.

On owned release begin the existing 7.2-beat glide immediately from the current surge, including mid-attack. Clear sustain confirmation, keep kick edge tracking and prevent renewed kicks alone from recapturing the crest. Keep travel, base speed, bass, pressure and steering running. Allow a fresh admitted press to accelerate again during the glide. Preserve automatic five-beat spacing, bass returns and ordinary confirmation.

**RED D6** in scenes/galaxyFlight.test.ts at 30 and 60 Hz. Check early and sustained release, held and recurring kicks, rapid restart, confirmation, natural expiry and clock reset. Retain the automatic 64-beat control. Chrome check V1–V3 on the same groove with D, pad, D. Verify falling then rising surge or trail with uninterrupted travel.

### [x] S2.1 · CP2 · H and N for the global mask
Invoke the `ponytail` skill (full) before writing code.

Independent of CP1. In scenes/stageMask.ts:48 onward keep one remembered fixed figure, initially Chevron On. Use one ordered list shared with ui/Overlay.tsx:505–575. Chevron On → Vertical → Fine slits → Grid → Chevron On. Chevron Auto counts as chevron. Scene and Off are open requests. Follow the effective requested target during retargets. For a pin use the frozen frame, including an open pin.

- H while on remembers the current figure and explicitly selects Off. H while open selects the remembered figure. A direct figure choice updates memory too. Preserve the last active cue figure when returning to open. A hidden preselection survives cue changes.
- N while on selects the next figure now. While open it increments memory and explicitly keeps Off. Show the saved figure in the open status via ui/bar.ts without a pending arrow to a hidden shape. Separate requested, admitted and black. Add labelled buttons and shortcut hints to the mask popover. Keep Open, M pin/release and По сету. An explicit choice supersedes a pin and wins over cues. Use stageMask.mode and the normal step transition, including the shared onset array, retarget at black and direct admission. No renderer change.
- In app.ts:335–421 route physical KeyH (Р, Hide/show) and KeyN (Т, Next) through the guarded keydown path including the active-element check for window-dispatched pads, Shift, other modifiers, repeat, IME, editors, rehearsal, picker, Studio and hidden tab. Reuse the same actions as the buttons. Add both Russian labels to midi.ts KEYS. Preserve KeyM and existing learned mappings.

**RED H1–3** in scenes/stageMask.test.ts, ui/bar.test.ts and midi.test.ts:188–215. Verify default, all four steps, saved choice, cue/Auto, M, open preselection, rapid pending retarget, admission denial and black. Extend Learn/save/reload/note-off cases and update T-RK5b to 23. In Chrome use Cyrillic keyboard events plus two learned notes during a cue change. Confirm repeat and focused fields do nothing, H/N match buttons, and the final picture respects direct and black transitions.

## Acceptance mapping
- Spec §2 live music and §7 playback continuity, scene_drop_rule §§1, 3–4 and operator release → D1–3 shared tails, D4 custom and Abyss, D5 Slit, D6 Galaxy Trip. A preset with only discrete events keeps its authored gesture.
- Global operator priority, selection, transition and learned MIDI → H1–3. Distinguish simulated MIDI evidence from a physical desk test.

## Gate record
Lead evidence is in `scratchpad/drop-toggle-dec23/RUN.md`. Each named run directory has the source SHA, command and exit code. The Chrome scripts exercise local file playback, physical key codes on a Russian layout and MIDI Learn with a simulated Web MIDI port.

- S2.1 PASS. 629b0f9b merged in 1d20c183. g1 exit 0, lint, types, 2,012 tests. hn-merged at 95af1999 matched all 13 checks with music.
- S1.1 PASS. c916d4b5 merged in 95af1999. g2 exit 0, lint, types, 2,016 tests. d-merged matched all nine checks.
- S1.2 PASS. e0a18645 merged in bb39662c. g3 exit 0, lint, types, 2,023 tests. abyss-after matched all nine checks.
- S1.3 PASS. 651f0d05 merged in f77fc8f7. g4 exit 0, lint, types, 2,027 tests. slit-after matched all nine checks.
- S1.4 PASS. d7be828a merged in 7a3f5784. g5 exit 0, lint, types, 2,033 tests and build. galaxy-1, galaxy-2, galaxy-3 matched all ten checks each. hn-final at 7a3f5784 matched all 13 mask checks. Physical hardware remains unmeasured.
