## TL;DR
Remove the 150 ms turn latch and recognize the measured Bluetooth input.
Keep both cameras open. OFF pads 2–6 control strobe, next camera, overlay, cutout and frame. Pad 14 also strobes.
Wrap K1–4 in the current lists. K7 steps the current VS3 scene's presets both ways.
Apply live revisions at the first safe frame. K2 also treats a scene's camera input, starting at original on entry.

## Freshness
2026-12-30, `b101786d`. Sources under `thoughts/` are `spec_veejay_wizard.md` §§2,5,7, `spec_multicam.md` §2 and `spec_smc_performance.md` §1. See `agents/research/smc_pad_hardware.md` §§1–3, `plan_smc_masks30.md` S1.2/S2.1, `plan_smc_flash30.md` S1.2b/CC1 and `scratchpad/smc-instant30/ble.log` lines 4–55.

## Chosen variant
Operator revision at `d7aacb04`, integration `847757d1`. See `thoughts/spec_camera_frames.md` §§1–3, `plan_camera_exclusion.md` S1.1 and `plan_smc_flash30.md` CC3. Preserve saved data, privacy and all light limits. No dependencies, donor copies or device changes. Use isolated Chrome on `npm run dev` with fake media and MIDI per step. Lead runs `npm run lint && npm run typecheck && npm test` in `web/` per checkpoint.

## Checkpoints
- CP1 preserves Learn and key contracts. A continuous K2 turn advances repeatedly.
- CP2 preserves angle storage and named take timing. Enable A and B separately and cycle A → B → A without waiting for a beat.
- CP3 preserves the overlay switch, source protection and shared flash budget. Keep the frame through a warm camera cut.
- CP4 freezes 42 active rows. Tap 3 through three cameras and turn K7 through one VS3 scene's looks.
- CP5 preserves native composition. Enter with original color, turn K2 to mono, leave and return to original.

## Steps
### [x] S1.1 · CP1 · Input
Invoke the `ponytail` skill (full) before writing code.

`web/src/midi.ts` 85–94,159–180,200–227,260,277–306 and `midi.test.ts` 429–481,557–660,1032ff. Recognize exact normalized `SMC-PAD Bluetooth` below all recognized wired ports, including Private. Preserve anchored matching, one primary, fallback resets and MCP exclusion. Unrecognized devices cannot drive the preset.

**M1 RED** CC31 126→122→118→114 by units, varying gaps from zero to >150 ms, must emit three treatment advances. BLE batches and slow ±1 turns both occur. Today the latch suppresses repeats and resets partial travel. Per port/key anchor silently once. Step immediately every four counts, independent of time. Track the extreme for a four-count reversal, including before the next forward step. Rebase on a step, cap sparse jumps at one action per message, ignore duplicates and subthreshold wobble. No timers, wrap, catch-up or idle rearm. K3 alone maps sign to Next/Prev. Keep named actions for other turn mappings. Update superseded single-sweep assertions.

**M2 GREEN** cover equal timestamps, oscillation, 0/127, both directions, independent knobs, unchanged K5–8 and ON, Learn, blocked/reset contexts, BLE-only preset, wired takeover and fallback. Probe captured CC30–33 plus two CC26 presses and one CC25 with releases. Verify immediate requested changes and net scene +1. Arrows already accumulate each press until the next frame, even mid-fade (`app.ts` 448–453, `director.ts` 377–403,472–481). Preserve transitions.

### [x] S2.1 · CP2 · Camera chooser
Invoke the `ponytail` skill (full) before writing code.

`web/src/ui/Overlay.tsx` 327–353,386, `ui/Angles.tsx` 25–88 and a focused UI test. **C1 RED** select A then B above the rows. Today the check follows air but every pick overwrites row 1. The last reference to A closes (`camera/angles.ts` 220–225,237–239,271–288). Selecting B in a new off row alone intentionally leaves it off.

Make top device actions explicit. Enable an existing off assignment or add and enable a distinct row through `setAngle`. For a warm standby offer «В эфир» via `takeAngle`. Never replace another source, reset main, duplicate an assigned device or overwrite a full list. Keep explicit row replacement, shared-device crops, file selection and global «Выключить все» available. Distinguish enabled, opening, ready, waiting, on air and failed. Give off rows a clear «Включить» action. No automatic opens on selection in an off row, MIDI, menu open or discovery. Preserve Start behavior.

**C2 GREEN** unit-test action selection with empty, assigned, shared, full and failed rows. Keep `camera/angles.test.ts` 492–539,802–889. Probe two differently colored fake sources. Verify both tracks stay live, A remains main and no microphone request occurs. Before CP4 OFF pad 2 (note 37) takes the next warm angle, 3 (38) changes position, 4 (39) toggles the layer. Verify focus returns after selection. Fields, MIDI menu and frame editor intentionally block controls (`app.ts` 365–375,528–542). Check stalled B leaves A live.

### [x] S2.2 · CP2 · Immediate live next and previous
Invoke the `ponytail` skill (full) before writing code.

Independent of UI. `web/src/app.ts` 528–530, `camera/angles.ts` 77–104,138–150,199–214 and `camera/angles.test.ts` 492–539. **A2 RED** two presses before render currently both request B. Beat/bar delays even a ready live take. Scan ±1 with wrap from MidiCamNext or MidiCamPrev. Mark the live pending request separately from forced failover. Treat it as «Сразу» in stepTake. Keep saved timing, ordinary next, named takes and Return unchanged. Test reverse and mixed directions too.

**A3 GREEN** advance from the pending live destination if still warm, otherwise from air. Skip cold rows. A→B→C before admission commits C once. With only A/B, returning to A while A is still on air cancels pending via press. After B commits, the next press immediately requests A. Never supersede forced fallback. Keep a single latest destination, clear live intent on replacement, cancellation or loss, recheck readiness and preserve TAKE_GAP, flash admission and held slots. Probe three fake sources at nonzero BPM and bar timing. Verify the pad cuts on the first eligible frame, repeated taps while blocked resolve once, a named take still waits for the bar and no device opens.

### [x] S3.1 · CP3 · Live camera revisions
Invoke the `ponytail` skill (full) before writing code.

`web/src/camera/overlay.ts` 345–405,441–469,557–644, `camera/overlay.test.ts` 311–418,958–993,1121–1158 and `app.ts` 686–687. **V1 RED** settle a visible full plate at k=1. Cycle normal → mono with the gate open. Today every revision forces a complete fall and rise. Require the applied revision and drawn treatment to change on this frame with k=1.

Allow a direct swap only for live cycle changes (window, treatment, background, position), unchanged saved look and frame, same valid source, visible settled plate and ready target. Keep the latest request while waiting. Require the existing GAP and ordinary `admitOnset(flashOnsets, t)` via the app frame callback. Charge only on commit, write gate.last once and respect reserved take slots (`gl/post.ts` 45–59). Reuse the applied-state and texture handoff. No bypass for mixed pending edits. Keep normal ramps for show/hide, saved edits and recall.

**V2 GREEN** test gate and budget denial, rapid revisions coalescing, valid cut → cut, losing the source and full → cut without a paired matte. Hold only a still-safe previous picture. Preserve the immediate privacy veto, visibility, generation, mask epoch and suppression checks. Never reveal raw video as fallback. Probe fake video with repeated CC30/31/33. Compare requested/applied revisions, opacity, pixels and onset count at first safe frames. CC32 is separate. Hidden masks only update saved shape. Keep deliberate through-black and stage admission (`scenes/stageMask.ts` 114–118,165–204).

### [x] S3.2 · CP3 · Cutout and frame
Invoke the `ponytail` skill (full) before writing code.

After S3.1, `camera/overlay.ts` 96–118,312–348,377–405,441–469,494–549 and its tests. **V3 RED** clearStageFrame resets multiple settings. Provide two independent session-only toggles. Pad 5 changes effective cutout ↔ original room inside the same geometry. Remember the chosen cut background including a local image, default to person over scene. Park body-only solar/fire while explicitly full, restore on return unless edited. Pad 6 bypasses the aperture and rim then restores the exact previous frame, defaulting to frame 1 if never framed. Window 0 is frameless. Keep position, crop, color, background and K2 independent. Preserve custom/preset layout across a round trip. Never force visibility, open devices or mutate saved settings.

**V4 GREEN** test interleaved 5/6, K1 and K4 edits, reset, snapshot round trip with existing schema, hidden overlay, missing/stale matte and source loss. In Chrome inspect both background pixels and silhouette. Full → cut immediately vetoes the raw room until a matching pair exists. Apply safe changes through S3.1.

### [x] S3.3 · CP3 · Keep the frame while a cutout catches up
Invoke the `ponytail` skill (full) before writing code.

Operator revision after S3.1. Apply ready controls to any visible camera change, including direct edits, recalled settings and changes to the source. Keep a safe picture until the latest request is admitted. Withdraw unsafe camera pixels immediately. Preserve the aperture while the fresh matte is pending and restore the matched person without a second opacity ramp. Respect actual layer visibility and scene exclusion. Include the case of an already frameless Custom with a different background.

After S3.2. `camera/overlay.ts` 217–251,278–296,525–621 at `847757d1` and `camera/overlay.test.ts`. **V5 RED** warm A → B with a lit cutout window and delayed B matte drops the entire plate at checkPicture. Simulate the cut after camOverlayFrame, before plate. Also test a rotary change requiring a cutout. Immediately withdraw the person on every unsafe frame, including the first. Only for an already lit aperture, valid visible feed and a warm take or live cutout change, keep the approved geometry, bevel and noncamera backdrop at existing opacity. Camera backdrop falls back to scene. Keep ownership and the existing pair lease. Never open a device.

Use the same pass with uPic=0 and safe noncamera sampler bindings, including uMask and uRef. Keep transforms finite before the first pair. No old matte, raw room, frozen person, second layer or texture leak. Recheck in plate. Native claims on either fade branch, Video off, source loss, cold replacement, editor, suppression and hide retain veto precedence. No gate churn. Coalesce pending edits. Admit the latest visible revision and matched person only through GAP and ordinary flash admission. Revalidate generation, visibility, epoch and readiness at reveal. Preserve direct warm full-video cuts.

**V6 GREEN** Chrome replay two differently colored sources, delayed pair, rapid K1/K2/K4 then another cut. Sample edge, backdrop and center each frame through recovery. Verify blocked admission, latest-only recovery, native veto, hidden input and no retained device. Retain strict missing-source and unframed tests. Update only expectations that conflated visible frame with visible camera.

### [x] S3.4 · CP3 · Pad 6 bypasses the frame and its background
Invoke the `ponytail` skill (full) before writing code.

Operator correction to S3.2 on 2026-12-30. Use `camera/overlay.ts` layout, drawFramed, toggleStageFrame, snapshot and plate plus `camera/overlay.test.ts`. **V7 RED** enable a cutout over a procedural or still backdrop, then tap pad 6. The selected background can currently fill the whole stage even though the frame is off. Verify actual rendered pixels in addition to selection state.

**V8 GREEN** pad 6 bypasses the rim, aperture and decorative fill as a unit. A cutout shows the person directly over the live scene. Restore the last frame, rim and its chosen fill on the next tap. Keep pad 5's full camera vs person mode independent, K2, camera source and live layer intact. Never reveal raw room while in cutout mode. Cover interleaved pad 5, K4, K1, saved Custom and built-in framed looks, image lifecycle, effective snapshots and fast toggles at full opacity. Explicit off stays effective until restore or an explicit new frame. Do not confuse selecting window 0 normally with the pad bypass. Do not change saved settings, existing flash gates or MIDI IDs.

### [x] S3.5 · CP3 · Reveal the first accepted subject in one step
Invoke the `ponytail` skill (full) before writing code.

**V9 RED** observed in `scratchpad/smc-instant30/continuity/lead-verified.json` at 61b66b93. With pad 5 in cutout, a lit camera swap correctly keeps the aperture at k=1, but `camera/camera.ts` 436–454, 527–541, 615–655 publishes a pair before the mask contains an accepted subject. `camera/smooth.ts` §§gate treats the first subject after a reset as a jump from an empty history and gradually blends it over zero. Test this case with a delayed mask, an empty or flooded input, and a first accepted subject on an already lit layer.

**V10 GREEN** keep all protections for untrusted masks, floods, identity, visibility, held jumps, physical loss and the shared light budget. Only at the first valid accepted nonempty paired subject after a reset, initialize the image without mixing through zero. Admit the visible change once, at first permitted reveal. Preserve continuous motion smoothing and mask-only or ordinary non-overlay behavior. Verify actual pixels and matte strength across the protected take, cutout toggle and an in-place change. No raw-room or mismatched image fallback.

### [x] S4.1 · CP4 · Atomic OFF mapping and VS3 preset turn
Invoke the `ponytail` skill (full) before writing code.

After S2.2/S3.2. One product patch in `midi.ts` 31–54,103–145,202–222, `app.ts` 454–459,508–545 and `smc-pad.json` plus focused `midi.test.ts`. **P1 RED** assert 42 distinct active controls, 31 keys, 11 parameters and zero disabled. OFF channel 10 notes in printed order:

| Pad | Note | Action |
| --- | --- | --- |
| 2 | 37 | MidiStrobe |
| 3 | 38 | MidiCamNext |
| 4 | 39 | KeyC |
| 5 | 40 | MidiCamCutout |
| 6 | 41 | MidiCamFrame |
| 14 | 49 | MidiStrobe |

Distinct notes may share a key. Keep both strobe aliases and all existing light, audio and focus guards. Register Cutout and Frame for guarded presses and Russian Learn. No position or previous pad. Keep existing custom actions. Retain all ON controls, snapshots, CC34/35, CC37 trails and CC40/41.

**P2** replace only OFF CC36 slice with MidiVs3PresetTurn. Keep slice Learn and saved mappings. Reuse K3 displacement and reversal, emit guarded next/previous commands distinct from ordinary arrows. Increasing = ↓, decreasing = ↑. Require the incoming stage scene to match edited and panel.presetNode()?.ref to start with native/vs3-. Reuse panel.stepPreset(±1) and director.handPreset() as for ↑↓. Preserve the existing custom → first/last, wrap, glide and undo rules (`gl/live.ts` 1620–1633). No Set, cue, scene or other preset changes. Test VS3 generator, Limitless filter, non-VS3, missing target, rapid reversal, Learn and Studio focus guards.

**P3 GREEN** update counts in `midi.test.ts` 215,708,758–809,876,937 including 43 after one extra mapping. Replay BLE, both wired mirrors and releases. In Chrome verify one step across each boundary. K1 10 → 0 frameless, K2 9 → 0 original, K3 last ↔ first among the five manual shapes, K4 9 → 0 camera or 9 → 10 local still → 0 when loaded. Preserve requested order even when display waits for admission. Verify K7 wrap in both directions and unchanged K8. Never infer physical CC wrap at a stationary 0 or 127.

### [x] S4.2 · CP4 · Lead-only guarded install
Invoke the `ponytail` skill (full) before writing code.

After S4.1 gates. Lead follows `plan_smc_unbind30.md` §Lead install and evidence. Back up the current mirror including VJ-MIX-32 outside Git. Require exact previous 40-row MIDI equality and no divergent operator profile. Abort on drift. Quiesce writers, recheck bytes, replace only MIDI atomically and verify all 42 rows through Vite and isolated Chrome. Compare every other field including all five Sets and 337 Mix cues. Never migrate on load, restore an older library or clear storage. Refresh operator references separately.

### [x] S5.1 · CP5 · Reusable camera shader
Invoke the `ponytail` skill (full) before writing code.

Independent of S3.2. Move cloud/solar from `camera/overlay.ts` 221–255 into `camera/tones.ts` with CAMERA_TONES. Share the ten IDs and order. In `camera/sceneTone.ts` reuse `gl/engine.ts` 131–169 fullscreenProgram and a lazy reusable RGBA8 target at camera size. Sample in unchanged source UV orientation. Keep native framing and mask semantics. For unmasked feeds neutralize body edge terms to avoid white solar output with a zero mask. Do not request pairing or modify mask users. **K1** compile and probe all ten tones on a patterned fixture, including edges, orientation, resize and normal identity. Keep existing overlay tests and pixel output.

### [x] S5.2 · CP5 · Scope to actual camera draws
Invoke the `ponytail` skill (full) before writing code.

After S5.1. `camera/users.ts` cameraImage, `gl/live.ts` 853–858,1224–1240, `camera/sceneTone.ts`. **K2 RED** native camera draws currently ignore overlay treatment. Reuse cameraImage before run with resolved uniforms, exclude tiles, hidden/muted layers, mask-only Toy, tracking and prepared scenes. Record actual image use per scene and engine frame. Keep post-draw stageLayer exclusion unchanged. Only for a treated visible video draw, substitute the rendered input for cam.tex around run and restore in finally even on early return or throw. Draw once per frame/source/tone, before run binds its destination. No pass for normal, hidden or absent video. Never modify paired.tex, reference, analysis, capture, masks, stage composition or REC. Probe raw restoration, multiple consumers and a mask-only scene. Check Escape's existing paired branch separately (`scenes/escape.ts` 169).

### [x] S5.3 · CP5 · Scene entry and K2 routing
Invoke the `ponytail` skill (full) before writing code.

After S5.2. `app.ts` 537–539,686–687,1033–1065,1134–1171, `camera/sceneTone.ts` and its tests. **K3 GREEN** route K2 to the incoming scene only when its last actual draw consumed camera RGB. Otherwise retain the existing overlay route. Track incoming and outgoing separately. On every director switch, including repeated IDs, start incoming normal and discard its stale pending changes. Keep the outgoing applied tone through its fade only. Use shared light spacing and ordinary flash admission for changes. Keep overlay settings and snapshots independent. Probe two camera scenes fading in both directions, replay the same cue, return to plain overlay, toggle Video and REC. Compare camera and surrounding pixels, zero extra plate, first-frame defaults, no GL errors and frame time with/without K2.

## Acceptance mapping
- Pilot §7.3 controls and SMC §1 isolation → CP1 M1/M2 and arrow probe. Pilot §7.6 → lead gates per step.
- Multicam §2 R1–4, R6–8 → CP2 C1/C2, A2/A3. R5, R8 and Camera Frames §3 R3–6 → CP3 V1–V10. Saved-data isolation and wrap → CP4 P1–P3 and scoped readback. Native K2 → CP5 K1–K3. Report simulated and physical results separately.

## Verification
The lead ran lint, a forced typecheck, 2940 tests and a bundle build at `feb97f29`. All exited 0. Chrome passed recorded MIDI replay and simulated video checks for both camera layers, first visible cutout pixels, bypass, cue reset and recording. The physical controller and cameras were not retested together. Local evidence is in `scratchpad/smc-instant30/RUN.md` §§8–12.
