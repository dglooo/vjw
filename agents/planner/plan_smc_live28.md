## TL;DR
Use explicit key mappings for both hardware layers. Keep A–D for remaining cue pads.
Add file Play, file Stop and REC to MIDI Learn. Preserve keyboard P and R.
The lead installs only confirmed controls in the local profile after isolated replay.

## Freshness
2026-12-28 · 604d9a55. See thoughts/spec_veejay_wizard.md §§2.1,2.5–2.7,5,7 and thoughts/spec_studio.md §1 R4, §2. Reuse agents/planner/plan_smc_pad_input.md §§Chosen variant, Steps and agents/scene_drop_rule.md §4. Profile evidence is the MIDI array in scratchpad/midi-live-28/before.json.

## Chosen variant
Lead pick in agents/STATE.md HEAD on 2026-12-28. Keep Control, Target, Mapping, storage, mirror suppression and Learn. No automatic remap, device writes, donor copies or dependencies.

⚠️ Assumption, needs confirmation. The lead scoped Play to the selected file. Stop pauses and rewinds that file. An armed Set or live input keeps running. No Set is inferred or started by these keys.

## Checkpoints
CP1 freezes three additional allowed key codes within the existing Mapping format. Demo with `npm run dev` in web/ and isolated Chrome. Start a local file and connect MIDI explicitly. Compare Previous and Next with ←/→ first on scenes and then in an armed show. Switch hardware layer and software bank between D presses. The second press returns the gesture. Check C, H and N on both layers, then Play, Stop and REC.

## Steps
### [x] S1.1 · CP1 · One frontend-coder worktree
Invoke the `ponytail` skill (full) before writing code.

No dependencies. Ask graphify before code reads. Write L1–L3 in src/midi.test.ts first. Hand off to the lead for RED with `npm test -- src/midi.test.ts`. Then edit src/midi.ts and src/ui/Midi.tsx only.

1. Add Russian-labelled MidiPlay, MidiStop and KeyR to KEYS. At the existing MIDI key callback pass the first two to a small testable function in midi.ts with the current source kind and exported audio/input player. Require a file. Play only while paused and handle rejected playback. Stop pauses and seeks only as needed. Leave KeyP alone. Dispatch KeyR, arrows and D/C/H/N through their existing key path. Preserve recording finalization, director navigation, drop ownership, camera overlay only and mask transitions.
2. Guard these live actions before dispatch. Reuse the existing live focus checks since a synthetic key targets window. Block before Start, safe start, hidden page, form or dialog focus, editing, Studio and rehearsal. Preserve readiness, Learn suppression, exact SMC button source and press checks, release handling, hotplug fallback and other controls. No automatic capture, permission request or action on load.
3. Two distinct note→key entries already work at runtime. Learn currently filters out every matching target (src/midi.ts lines 141–154). For an existing multi-note D/C/H/N assignment, relearning the same pair must leave both entries intact. On a conflicting Learn involving either note or that target, reuse conflict feedback and require explicit unbind. Keep ordinary single-note moves, duplicate validation and bank/CC conflict rules. Never infer or create a sibling binding.

## Lead profile handoff
Confirm the ordered USB presses for each legend and each requested p number on both layers. Dec 23 observed ch10 notes 36–51 and 52–67 and ch1 CC25–29 at 127/0. These ranges do not establish order. Use verified Previous/Next → ArrowLeft/ArrowRight and Play/Stop/REC → their new actions. Map both verified notes per D/C/H/N to the same key, independent of bank. Replace overlapping cue or key rows explicitly. Remove superseded 64/65 arrow targets and CC29→D to avoid CC conflicts. Keep unrelated rows, all 16 knob bindings and all Sets. Report displaced rows and retain software A–D access. Diff the latest mirror first. Change only MIDI and retain the preinstall array for rollback. Never commit a profile or audio.

## Acceptance mapping
All checks cover S1.1 / CP1. Lead records SHA, commands, exits and separate replay versus USB results.

- L1 · R4. Learn, save, reload and fire each new action once via mirrored ports. Check releases, intermediate CC, wrong source, bare CC, disconnected callbacks and Learn silence.
- L2 · R4. Replay both explicit notes per key across A–D. Verify no cue take, identical relearn, blocked conflicts, explicit removal, normal single-note moves and retained cue/knob behavior.
- L3 · §7.1,3. Test the file guard and repeated Play/Stop with a fake player. In Chrome check actual resume, rewind, P toggle, no effect on device or empty source, blocked focus and unchanged Set ownership.
- R4 and §7.3–4. Replay the demo on an isolated profile with a local non-Bunker fixture. Check D return, C without permission prompt, H restore and N while hidden. Explicit REC twice must yield one playable picture-and-sound file. Repeat confirmed gestures over USB when available. Mark unwitnessed checks pending.
- §7.6. Lead reruns focused tests and `npm run lint && npm run typecheck && npm test` from web/.

## Implementation and evidence
**Changed during implementation** — `web/src/app.ts` also exposes the existing stage action path for guarded MIDI from Studio's dedicated Pads view. The Studio keyboard, Set editor and Learn mode remain isolated. The lead verified the exception on the final app in Chrome. Media tests used an isolated local silence fixture. Direct USB measurements are distinct from replay through browser MIDI inputs. The operator deferred Shift and further hardware testing.

Use `docs/SMC-PAD-Hardware.json` and `agents/research/smc_pad_hardware.md` §§1–4 before subsequent assignments. See `docs/SMC-PAD-Map-RU.pdf` for the approved physical controls and the lead's software layout. A–D moved to second-layer pads 13–16. That layer's 9–12 take the displaced slots 1, 4, 7 and 8. The tempo tap moved to 2. M and kick/bass remain on 3, 5 and 6. Snare, lead, reaction reset, downbeat, text and previous/next preset remain on the keyboard. The application profile stays outside Git.

Gate receipts, recording checks and remaining live checks are in `scratchpad/midi-live-28/RUN.md` §§1–4.
