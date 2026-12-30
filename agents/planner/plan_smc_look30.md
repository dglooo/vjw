## TL;DR
PAD BANK off 11 and 12 toggle Glitch and Invert on the composed picture, including camera and REC, with or without sound.
One local Snapshot stores an editable look. Recall changes the requested picture and mask through their existing safety paths.
Keep all 36 assignments. Register four Learn actions. Bind only confirmed addresses. No automatic migration.

## Freshness
2026-12-30, master `2483eba3`. Measured note arrays in `docs/SMC-PAD-Hardware.json` §pads, assignments in `web/src/smc-pad.json`. Reuse `agents/planner/plan_smc_flash30.md` §§S1.1, S1.3, CC1–2, S1.4. Refresh the live mirror comparison at install.

## Chosen variant
`agents/STATE.md` HEAD, Live FX and a personal Set, 2026-12-30. Tier 2 controls only. The separate Set export is independent. Follow `thoughts/spec_veejay_wizard.md` §§2,5,7 and `thoughts/spec_smc_performance.md` §2 R5–R6.
Lead choice pending any operator change. Use free PAD BANK off 15/16 (channel 10 notes 50/51) for store/recall. Keep TAP on BANK on 2, note 53.

## Checkpoints
CP1 after S1.3 freezes the two booleans, validated local slot and guarded commands below. From web/ run `npm run dev`. In a running silent show press both UI toggles, store a framed cutout and hidden fine chevrons, change them, recall and reveal the saved geometry. Reload. FX start off, the slot remains available.

CP2 after S1.4 freezes Learn codes and confirmed measured addresses. Repeat CP1 on mirrored MIDI in show and Studio Pads during REC. Play back the canvas recording. Check that the operator controls stay private.

## Steps
Paths under web/src. One isolated frontend-coder commit per step. No added dependencies or donor copies. S1.1 and S1.2 have separate owners. Merge serially. For every step the lead runs its focused Vitest and browser check plus `npm run lint && npm run typecheck && npm test`. Save SHA, command, exit and measurements in `scratchpad/live-looks30/`.

### [x] S1.1 Stage FX
Invoke the `ponytail` skill (full) before writing code.
Independent. gl/post.ts 62–129, gl/post.test.ts, gl/engine.ts 123–174, 273, 323–369. Export a testable factory and liveFx with readable requested booleans, toggle('glitch'|'invert'), set({glitch,invert}), stop() and frame(t,onsets) returning normalized mixes. Keep Post compatible with ordinary gain/flash callers.

- Default to identity. Coalesce grouped changes per frame. Use one ordinary admitOnset on the shared clock for a new activation, respecting held slots. Consume a refused edge, reflect the actual state and never replay it. Smooth both directions with a bounded real-time slew, including reversals. Always permit release. Safety stop clears both requests and tails immediately. Never clear the shared history or synthesize a pulse.
- In render, reuse the composed source or available scratch at its actual resolution. Apply a controlled moving horizontal slice displacement and slight channel offset, then color negative. No alternating bright frames or glitch noise flashes. Cover single shot, fade and camera over either. Preserve blackout and no-shot clear, then normal gain, flash and final mask including full black. Avoid feedback and extra idle passes. Never capture the UI.
- F1 Vitest exercises silent clock, simultaneous activation, fast repeats, denied edges, held slots, closed one-second boundary, release, reset and clock gaps. F2 isolated WebGL probe toggles via dev imports, checks neutral and combined pixels, camera during a fade and black mask output. Compare idle and active frame times at 720p.

### [x] S1.2 Local Snapshot
Invoke the `ponytail` skill (full) before writing code.
Independent. camera/overlay.ts 76–113, 338–490, scenes/stageMask.ts 65–134 and camera/overlay.test.ts. Keep mask capture/restore next to masks. Export saveLook(fx) and recallLook() from overlay. Return Russian status and on successful recall the two requested FX booleans for S1.3. Use one versioned local camera key, e.g. vjw.camSnapshot.v1, via camera/camera.ts 192–208. Verify writes by readback. Give clear feedback when persistence fails.

- Store a value copy of requested visibility, camLook, validated base FrameSettings and live position/shape/treatment/window including aperture, rim and background. Preserve editable framing and crop across resize. Store only a local-image selection flag for that background. Use the currently loaded still when available, otherwise fall back to paired cutout over scene (background 1) with notice. Never store pixels, filename, URL, media handles, source or device settings. Never trigger access or reopen a file.
- Capture manual mask mode, remembered concrete shape even while hidden, visibility and transition settings. Keep Scene following the current cue. Resolve a pinned appearance to the visible fixed pattern or Off without persisting a partial fade or automatic animation phase. Restore the remembered shape before requesting the mode. Use stageMask.step for admission and fades. Return transition seconds to S1.3 for setMaskTransition.
- Validate the entire slot before changing anything. Check enums, bounds, types and frame fields using frameSettings.ts 23–48. Empty or invalid means no mutation. Apply camera changes as one requested revision through revise, the existing switch, veto, paired guard and editor settings. Restore live overrides last as setFrame and setCamLook clear them. Saving a slot never applies it. No automatic recall on load.
- L1 Vitest round-trips custom crop, aperture 0 versus saved view, replacement, mutation after save, hidden mask then reveal, pinned and Scene, invalid data and denied storage. L2 isolated Chrome with simulated media checks reload, absent still, lost matte and no new permission or media request.

### [x] S1.3 Guarded actions and operator controls
Invoke the `ponytail` skill (full) before writing code.
After S1.1–2. app.ts 101–109, 362–404, 477–512, 857–865, 1003–1014, 1073–1131, ui/Midi.tsx 26–49, 241–261 and ui/Overlay.tsx 278–289, 538–599. Share one action path for buttons and hotkey codes MidiGlitch, MidiInvert, MidiLookSave and MidiLookRecall. Expose Russian buttons with active state, accessible stop and save/recall outcome in show and Studio Pads. Keep the toolbar compact. Leave existing camera and mask controls editable after recall.

- Require a running visible stage, focus, live GPU, midiPadMode and no protected photo. Exclude Learn and all blocked editing states. Do not inherit cueDisabled, audio readiness, quietFor or analyser restrictions from strobeAllowed. Recheck before early returns and on this frame's photo. Clear live FX on blur, hidden, blocked mode, stage or context loss, Learn, profile replacement and MIDI loss via the existing stopStrobe callback alongside strobe.stop. Do not re-arm automatically. Preserve existing strobe-specific audio checks.
- Step FX with f.time and flashOnsets after drop, mask and strobe admission. Pass mixes to render even on REST without mutating REST. Recall via liveFx.set and setMaskTransition. Leave strobe, drop, audio, camera input, selected scene, Set, transport, mappings and recording untouched.
- G1 reuse F1 and L1 Vitest. Run CP1 in both views at small desktop size. Exercise empty slot, photo, modal, focus, repeated presses, no audio, locked budget, REC and loss. Inspect admitted edges via ?debug. Check controls remain usable with the strobe stop visible.

### [x] S1.4 Learn and measured preset
Invoke the `ponytail` skill (full) before writing code.
Integrate after S1.3. The isolated MIDI router and preset tests can be prepared against the frozen IDs before app integration. midi.ts 32–59, 151–193, 248–287, midi.test.ts and smc-pad.json. Register all four codes as ordinary live keys with Russian Learn labels. Append channel 10 notes 46 → MidiGlitch, 47 → MidiInvert, 50 → MidiLookSave and 51 → MidiLookRecall. Preserve all 36 previous entries, both ON layers, transport and K1–K4. Keep preset eligibility unchanged.

- M1 Vitest checks 36 unchanged + 2 or 4 unique enabled keys added (12 parameters unchanged), no bank or cue targets, Learn/reload and conflicts, stored custom, empty and invalid layouts. M2 checks nonzero Note On, both release forms, Master/Private deduplication and fallback, blocked dispatch and reset. Run CP2 with clean and restored profiles and verify unchanged 64 cue positions.
- Lead runs integrated gates and build, updates the Russian map, and documents synthetic versus physical evidence. Only at deliberate local install follow `agents/planner/plan_smc_unbind30.md` §Lead install and evidence against the exact old 36-row preset. Quiesce writers, back up outside Git, reject any drift, replace only MIDI and verify all other fields, Sets and favourites on readback. Preserve every custom mapping. No automatic profile replacement.

## Acceptance mapping
Glitch and Invert → F1/F2/G1/M2. Snapshot and exclusions → L1/L2/G1. Guarded UI, Learn and operator map (R5) → G1/M1/M2/CP2. Verification and preservation (R6) → both checkpoints and lead receipts. Pilot §7.1–3 audio and scene controls remain regression checks, §7.4 playback CP2, §7.5 F2 sample only, §7.6 lead gates. Physical unit and sustained performance require separate evidence.

## Verification
Lead receipts at `scratchpad/live-looks30/RUN.md` §§3,5–8. CP1 37a27ae0. CP2 8056b12e. The additional artist Set uses 16 bars (64 beats per cue in 4/4). Its export and measured CC arrow checks are in §§4,8. No physical inputs were exercised.
