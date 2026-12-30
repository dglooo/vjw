## TL;DR
Keep the shared camera mixer and one stage overlay. Give four turns their own Learn targets.
Change only the two OFF layers. Expect 34 unique bindings, 22 keys and 12 parameters.
Preserve the saved custom frame and every existing Set.

## Freshness
2026-12-30, master `6344e2a9`. Reviewed `agents/research/smc_pad_hardware.md` §§1–4 and capture.log lines 188–206. The measured range was partial. Keep 0–127.

## Chosen variant
Lead pick in `agents/STATE.md` HEAD on 2026-12-30. Follow `thoughts/spec_multicam.md` §2 R3–8, `thoughts/spec_camera_frames.md` §§2–3 and `thoughts/spec_veejay_wizard.md` §§2,5,7. Preserve `agents/planner/plan_camera_exclusion.md` §Steps.

## Checkpoints
CP1 freezes the camera calls below. In web/ run `npm run dev`. Use a local clip on a plain scene and call the helpers through localhost module imports. Watch the same live person change framing and treatment, then restore the saved view.
CP2 freezes the six KeyTarget codes and the profile. Replay on stage and Studio Pads. Test both bank states independently, hidden masks, C off and active recording.

## Steps
Paths under web/src. Each step is one isolated frontend-coder commit. No new packages, donor copies or storage formats. Lead runs targeted Vitest, the step demo and `npm run lint && npm run typecheck && npm test` for each.

### [x] S1.1 Camera performance controls
Invoke the `ponytail` skill (full) before writing code.
No prerequisites. camera/overlay.ts, camera/overlay.test.ts and ui/CameraFrame.tsx. Export `cycleCamPosition()`, `cycleCamShape()`, `cycleCamTreatment()`. Keep session overrides separate from saved frame and look. Expose effective settings and treatment in frameStatus and the existing inspector. Explicit manual frame/look selection returns control to the inspector. Never enable camera or C.

- Start position and shape changes from the user's custom frame or a compatible inset derived from the current look. Preserve cutout protection, colour, pan, zoom and feather. Cycle centre → upper left → upper right → lower right → lower left → centre, y up. Fit corners proportionally to at most 45% each axis, inset 3%, using project() at stage aspect. Restore original dimensions at centre. Cycle rect → rounded → circle → hex using shapes. Refit corner after shape changes.
- Cycle original → monochrome → solar plasma → original. Preserve geometry. Solar requires paired camera and matched mask even on a full look. Use live luminance detail, deep red through gold, restrained moving filaments inside the silhouette, as in scenes/escape.frag near 104. Apply dim to the resulting colour. No independent flashing. Keep the single plate and final uK mix.
- Include changes in requested/applied revision switching, veto, person(), mask demand and readiness. Apply only in darkness. Preserve scene exclusion, dropout and gate. Vitest V1 covers full default and custom geometry in landscape/portrait, wrap, restoration and unchanged storage. V2 covers rapid changes, missing mask, takes, suppression and C off. Demo CP1, record frame time.

### [x] S1.2 Guarded action routing
Invoke the `ponytail` skill (full) before writing code.
After S1.1 and companion `masks.next(direction: 1|-1 = 1)`. camera/angles.ts, camera/angles.test.ts, app.ts. Add `takeNextAngle()` beside takeAngle. Scan once after onAir, wrap through enabled warm alternatives including main on return. Skip current, preserve forced failover, do nothing without an alternative. Call takeAngle once. Never open devices or bypass press/stepTake. Vitest A1 covers disabled, opening, stalled, wrap, single source, beat/bar and loss before commit.

Handle MidiCamNext, MidiCamPosition, MidiCamShape, MidiCamTreatment, MidiMaskPrev and MidiMaskNext in hotkey using existing dropAllowed guard. Route respectively to those camera calls and masks.next(-1/+1), including while hidden. Demo via synthesized codes and Studio Pads. Verify no take during rehearsal.

### [x] S2.1 Learn and deliberate turns
Invoke the `ponytail` skill (full) before writing code.
Integrate after S1.2. The turn reader can be developed against the frozen six codes and a mock key receiver while the plate is built. midi.ts, midi.test.ts, ui/Midi.tsx. Add all six codes to KEYS with Russian labels and liveKeys. The menu already lists KEYS and forwards live codes via press or studioPadKey. When learning a turn, prompt for a knob instead of a note. Keep MidiCamNext and MidiCamPosition ordinary press actions. The other four are CC turn actions only. Distinct MidiMaskNext avoids requiresUnbind disabling the new knob against note 58 KeyN.

- In compatible allow turn codes on continuous CCs, excluding channel 1 button CC25–29. Use the same rule for mappingsOf, Learn and dispatch. Retain strict unbind, alias protection, selected port, saved global mappings and padMode. No raw address shortcuts.
- M1 starting tuning, per input and mapped control. First value anchors. Ignore duplicates and ±1 jitter. Fire once at absolute displacement ≥4 in either direction. Latch until 150 ms without movement, then compare with the last value. No timer actions or catch-up. Reset on blocked input, Learn, remap, reload, disconnect and port change. Each turn advances its named cycle. Verify with fake time, full serial sweeps, sparse jumps, reverse after pause, interleaved knobs and no movement after release. M2 tests Learn/save/reload/conflicts, wrong controls and blocked states. Demo via a temporary Learn profile in isolated Chrome.

### [x] S2.2 Profile cutover
Invoke the `ponytail` skill (full) before writing code.
After S2.1. smc-pad.json and midi.test.ts. Channel 10 notes 37/38 → MidiCamNext/MidiCamPosition. Remove 42. Keep 36/39/43 → D/C/H. Channel 1 CC30–33 → MidiCamShape, MidiCamTreatment, MidiMaskPrev, MidiMaskNext. Preserve all other rows exactly including notes 52–59, CC34–45 and CC25–29. SHIFT stays unassigned.

C1–C3 expect 34 active, 35 after one Learn addition. Sweep notes and CCs. Use 58 instead of 42 in Master fallback. Verify zero disabled and no cue, bank or save side effects. Demo CP2 and build. No edits to user data. Saved layouts override defaults. Lead separately checks the matching 33-row mirror per `agents/planner/plan_smc_unbind30.md` §Lead install before any authorized install.

## Acceptance mapping
V1/V2 and CP1 cover frames R3–6 and pilot §7.4–5 spot checks. A1 and CP2 cover multicam R3–8. M1/M2 and C1–C3 cover both bank states and pilot §7.3,6. Physical turn sensitivity remains unverified until operator trial.

## Evidence
Implemented in `23b70d4d`, `c14037fe`, `363b0474` and `4c7baf40`. See `scratchpad/smc-masks-30/RUN.md` §§2–5 for the companion `c94bea4b` mask, camera traces, integration checks and profile comparison. The operator chart is `docs/SMC-PAD-Map-RU.pdf`.
