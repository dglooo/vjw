## TL;DR
Add two guarded press actions on PAD BANK off. On KNOB BANK off use K3 for both mask directions and K4 for camera background. Keep both ON layers.
Run the strobe in the existing post pass on the shared flash budget. Never synthesize a drop.
Pause files in place with II. PLAY toggles playback. Keep explicit rewind available in Learn.

## Freshness
2026-12-30, master `2cbf1d47`. Hardware evidence in `agents/research/smc_pad_hardware.md` §§1–4. Baseline in `agents/planner/plan_smc_masks30.md` §§Steps, Acceptance mapping.

## Chosen variant
`agents/STATE.md` HEAD, SMC live transport and flash, 2026-12-30. Follow `thoughts/spec_veejay_wizard.md` §§2,5,7. See `thoughts/spec_smc_performance.md` §2 for the original guards.

## Checkpoints
CP1 freezes the API and codes below. From web/ run `npm run dev`. On an audible local file replay both pads on stage and Studio Pads. Check a second tap stops the light and II then PLAY preserves position. Repeat during REC and inspect the resulting canvas video.

## Steps
Paths under web/src. One isolated frontend-coder commit per step. No new dependencies, donor copies, schemas or device changes. S1.1 and S1.2 are independent. Merge serially. For each step lead runs focused Vitest, its demo and `npm run lint && npm run typecheck && npm test`.

### [x] S1.1 Post flash
Invoke the `ponytail` skill (full) before writing code.
No prerequisites. gl/post.ts lines 5–57 and gl/post.test.ts. Export createStrobe() and one strobe instance with readonly active, toggle(), stop() and frame(t: number, sync: Sync, onsets: number[], inhibited: boolean): number. Start off. Stop or inhibition clears latch, clock and tail immediately. Never clear the shared array.

- Use real frame seconds. Anchor on enable. For positive BPM and confidence ≥ SURE, request once on each new integer beat. For an audible input without lock use 0.5 s between attempts. Reanchor at clock changes, rewinds, skipped beats and long gaps. Never replay missed pulses or use timers. The lead added an optional final muted flag for mask changes. Keep the latch, discard the tail and any hidden beats, and resume on the next regular edge.
- Spend one ordinary admitOnset(onsets, t) per accepted edge, respecting held.n and the closed one-second window. Consume denied edges. Reuse postFor’s white flash curve (0.8 peak, 0.1 s decay). Return mix only. No gain or drop mutation.
- F1 Vitest tests lock at 120/174/>180 BPM, fallback, phase jitter, duplicate frames, gaps, reset, exact decay and stop. F2 tests existing onsets, held slots, closed boundary and no late retry or fourth admission. Demo the factory against synthetic Sync via a dev module import.

### [x] S1.2 Live targets and transport
Invoke the `ponytail` skill (full) before writing code.
No prerequisites. midi.ts lines 32–59, 150–185, 212–359, midi.test.ts and ui/Midi.tsx lines 25–54. Add MidiMaskTransition, MidiStrobe and MidiPause to KEYS and liveKeys as ordinary buttons. Use Russian labels. Preserve padMode and port priority. Extend midiFileAction and its UI dispatch. For files only, MidiPlay toggles play/pause, MidiPause pauses idempotently, only MidiStop pauses and rewinds. Keep interrupted play harmless. Do not alter the preset yet.

Add optional app.stopStrobe?() to createMidi. Call it on control loss including selected input change or removal with mirror fallback, stop, Learn, profile replacement, clear and blocked dispatch. Wire in S1.3. M1 Vitest tests repeated PLAY, II twice at nonzero time, resume, rejected play, explicit rewind and no device or missing-source effects. M2 tests Learn round trip, guards, mirrored press/release and loss callback. Demo PLAY and II via temporary Learn in isolated Chrome.

### [x] S1.2b Bidirectional mask selection and camera background target
Invoke the `ponytail` skill (full) before writing code.
After S1.2 at `0530b556`, independent of S1.3. Only midi.ts lines 32–49, 155–250 and midi.test.ts. Add MidiMaskTurn to KEYS and turnKeys with the Learn label «Фигура маски · влево назад, вправо вперёд». Dispatch increasing values as MidiMaskNext and decreasing as MidiMaskPrev. Keep both original Learn entries and their single-direction behaviour. Reuse live guards, port selection and reset paths. Leave the preset for S1.4.

For MidiMaskTurn only, anchor the first value silently. Fire once at four counts of movement. Track the running extreme and accept a reversal of four counts without waiting. Ignore duplicates, smaller jitter and continued travel in the same direction. After 150 ms without movement, start from the last value. Absolute CCs can run out of travel at 0 or 127. Never infer a wrap or generate steps at a stationary endpoint.

Register MidiCamBackground in KEYS and turnKeys with the Learn label «Фон камеры внутри фигуры». Use the ordinary turn-only rule, one advance per deliberate gesture in either direction. A separate camera coder will connect this action and the matching UI button to the same background cycle after S1.3.

K1 Vitest covers uninterrupted ramps both ways, immediate reversal, sparse jumps, jitter, endpoints, same-direction restart, Learn/reload, blocked input and mirrored fallback. K2 verifies a single MidiCamBackground per sweep, independent K3/K4 state, rejection of notes and button CCs, and Learn round trip. Demo in isolated Chrome via temporary Learn. Check clockwise increases on the physical unit when available. The recorded partial range does not prove direction or full travel.

### [x] S1.3 Route, inhibit and show status
Invoke the `ponytail` skill (full) before writing code.
After S1.1 and S1.2. app.ts lines 359–376, 444–471, 737–768, 828–845, 1028–1079, ui/Midi.tsx lines 25–54 and ui/Overlay.tsx lines 275–281, 531–593. Reuse press/studioPadKey, dropAllowed and the complete MIDI padMode predicate. Wire stopStrobe to strobe.stop. Recheck control eligibility while active, including focus and Studio tab changes, without introducing an app → UI import cycle.

- Pad 7 toggles only masks.seconds between zero and last positive value, default .6. Share duration memory with existing UI selection and reset. No change to masks.duration, shape, visibility, pin or Set. Show effective mode and time.
- Pad 14 toggles strobe. Stop on blur, hidden, control loss, blocked mode, audio source change, pause, seek, suspended audio, sustained silence, analyser Off and photo protection. Check before early exits. Do not restart automatically. Show active state and a stop button accessible on stage and Studio Pads, outside hidden toolbar and canvas. Keep existing operator notices.
- After stageMask.step and before render, call frame with f.time, f.sync and flashOnsets (the named import from gl/live). Mute through pending mask transitions and black, including entry and return. Resume on a later edge without requiring the operator to tap again. Use max of existing and admitted flash. Coalesce a real drop with a concurrent manual edge on the same budget. Preserve gain, REST and the engine’s final mask order (gl/engine.ts 349–369). Leave lightFrame, manualDrop, dropAt, src.drop, scene selection and detector state untouched. REC continues with the same output size, no UI captured.
- R1 isolated browser demo via temporary mappings. Check .2/.6/1.2 restoration with hidden and pinned masks, repeated beats, OFF, D independence, mask fades, no relight after lost control, blocked focus and photo, active REC and both views. Reuse F1/F2 and M1/M2 Vitest. Inspect ?debug __flash with competing inputs.

### [x] CC0 Camera window art
Use the existing final camera plate and matched segmentation. Preserve the saved editor. K1 selects ten stage apertures plus no frame. K4 selects full camera, person over stage, or one of eight designed interiors. Use a switchable bevel. Align apertures 1–3 with 6545, 6551 and 6554. Match the scale and shallow notch of the recovered artist recording IMG_6177.MOV at 6.3 and 8.1 s with Крылья and Янтарь. Do not ship the recording. Prove the camera stays inside the outline and that removing the frame can retain a treatment.

### [x] CC0b Artist changes
The 2026-12-30 artist review approved the materials, treatments, backgrounds and window family except Арка and Орбита. Replace shapes 06 and 08 in place. Keep the other eight, the three screen references, the frame count and all controls. Aim for a stepped industrial portal and two offset diagonal sections, with enough clearance for a performer. Reuse the existing stage plate and verify a medium shot with a segmented subject. Send the revised sheet.

### [x] CC3 Camera treatments
Invoke the full ponytail skill first. Build on CC0. Extend the existing K2 treatment in camera/overlay.ts and its tests. The order is original, monochrome, solar plasma, flame, chrome, thermal, negative, neon contour, halftone and duotone. Use one shared ordered map camTreatments for Russian labels, expose setCamTreatment(id) and cycleCamTreatment(). Keep the first three IDs. Make body effects respect paired foreground isolation. Never reveal a room during a matte gap. Preserve window, position, background selection, bevel, guarded transitions and saved state. No extra pass, flashing route or dependency. Check a full cycle, first release after an override, raw restoration, missing input and a representative real WebGL contact sheet. Replace the existing three-name table in ui/CameraFrame.tsx with the shared map for type safety. CC1 handles the rest of the UI.

### [x] CC1 Camera controls
Invoke the full ponytail skill first. Consume CC0, CC3 and S1.2b via app.ts and ui/CameraFrame.tsx with local styles. MidiCamShape calls cycleStageFrame. MidiCamTreatment stays K2. Wire MidiCamBackground to cycleCamBackground. Use the same guards as positions. Expose compact Russian selectors for the ten windows, K2 treatments and interiors. Give the next background a direct button. Provide rim toggle, no frame with the current treatment, full original feed with clearStageFrame, and return to saved view. Keep layer visibility independent. Show the actual names and prevent conflicting drag controls. Test with keyboard, visible controls, old saved view and injected MIDI. Check small desktop layout.

### [x] CC2 Optional local background
Invoke the full ponytail skill first. After CC1, add local still selection next to the ten built-in interiors. Show a file only behind a paired cutout and within the aperture. Use local raster images, aspect-preserving cover and bounded resources. Release the previous texture when replacing or clearing. A cancelled, corrupt or unsupported file leaves the current image usable. No persistence, network, new backend or schema. K4 should offer it only when loaded. Verify selection, replacement, clearing and absence on reload with a private browser fixture.

### [x] S1.4 Preset cutover
Invoke the `ponytail` skill (full) before writing code.
After S1.2b, S1.3 and the companion camera routing. smc-pad.json and midi.test.ts. Add channel 10 notes 42 → MidiMaskTransition and 49 → MidiStrobe. On channel 1 replace CC28 with MidiPause, CC32 with MidiMaskTurn and CC33 with MidiCamBackground. Preserve all 31 other rows including CC27 MidiPlay and both ON layers. SHIFT stays free.

C1–C3 Vitest expect 36 unique enabled controls (24 keys, 12 parameters), 37 after one addition. Sweep both layers and all transport buttons on mirrored ports, releases, fallback, no cue, bank or save effects. Check K3 both ways and K4 against the camera background button on KNOB BANK off. Preserve custom, empty and invalid profile precedence. Demo CP1 with clean and restored copies. Lead runs build and follows `agents/planner/plan_smc_unbind30.md` §Lead install and evidence for the exact previous 34-row mirror only. Back up, reject drift, replace only MIDI, read back and compare every other field including all four Sets. No automatic migration.

## Acceptance mapping
Pad 7 → M2/R1/C1. Pad 14 → F1/F2/M2/R1/C1. K3 → K1/C1. K4 → K2/C1 and CP1. Transport → M1/C1. Layout and recovery → C1–C3 and CP1. Pilot §7.1–5 regression spot checks cover audio, rhythm, overrides, recorded output and frame time. §7.6 requires lead gates. Physical hardware and sustained frame rate require separate measurements.
