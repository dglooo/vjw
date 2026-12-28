## TL;DR
Use [the physical USB map](../../docs/SMC-PAD-Hardware.json) first for every M-VAVE SMC-PAD assignment in VeeJay Wizard.
The operator already calibrated this device. Reuse the numbers by control name and layer. Verify only a changed or missing control.
The artist's show, software banks A–D, effects and transport assignments can change independently of the hardware.
The JSON describes what arrives over USB. Keep application assignments in the MIDI profile.

## Freshness
2026-12-28 on the artist's USB SMC-PAD, macOS CoreMIDI. References are `thoughts/spec_veejay_wizard.md` §§2,5,7 and `thoughts/spec_studio.md` §1 R4 and §2. Compare `agents/planner/plan_smc_pad_input.md` §§Chosen variant, Steps and `agents/planner/plan_smc_live28.md` §Lead profile handoff. Older example numbers proposed in `agents/research/_adhoc/midi_scene_launch_2026-12-20.md` §4 are superseded by direct measurements.

## §1 Reading the unit
USB product SMC-PAD, VID 4353 and PID 3243 in hexadecimal. The captured configuration is identified by the message tuples below. No preset number was inferred. Bluetooth, DAW and alternate presets need separate evidence if the messages differ.

Use one-based MIDI channels and the printed control number. The first entry in each array is control 1. A physical control is identified by family, printed number and the state of its own hardware bank. To bind it, take the corresponding kind, channel and number. A CC and note can share a number. Each is a distinct input.

The device duplicates events on `SMC-PAD -Master` and `SMC-PAD -Private`. Use Master while connected, with Private as the fallback. Keep `SMC-PAD -MCP` separate. Dropping every other message or using a time threshold would lose valid quick taps.

## §2 Panel
The five top buttons send channel 1 Control Change (CC). One press is 127 and the release is 0. Only the press triggers an action.

| Printed button | ← | → | PLAY | STOP | REC |
| --- | --- | --- | --- | --- | --- |
| CC | 25 | 26 | 27 | 28 | 29 |

The 16 large pads send notes on channel 10. Accept a Note On with nonzero velocity. Ignore the release. All ordinary releases observed in the ordered sweeps used Note Off with velocity 64.

| Printed pad | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14 | 15 | 16 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| PAD BANK off | 36 | 37 | 38 | 39 | 40 | 41 | 42 | 43 | 44 | 45 | 46 | 47 | 48 | 49 | 50 | 51 |
| PAD BANK on | 52 | 53 | 54 | 55 | 56 | 57 | 58 | 59 | 60 | 61 | 62 | 63 | 64 | 65 | 66 | 67 |

The eight rotary controls send channel 1 CC values. Their own KNOB BANK selects the following rows. The sweeps yielded changing absolute values with a combined observed range of 0–83. Keep the MIDI 0–127 scale in the application. These short turns did not measure the full travel of each knob.

| Printed knob | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| KNOB BANK off | 30 | 31 | 32 | 33 | 34 | 35 | 36 | 37 |
| KNOB BANK on | 38 | 39 | 40 | 41 | 42 | 43 | 44 | 45 |

## §3 Reuse for show control
1. Read `docs/SMC-PAD-Hardware.json` before asking the operator to play anything. For this unit and configuration the measured 53 addresses are enough for the next remap. Keep this document independent of the current show.
2. For a command that stays on pad P across both layers, use the notes at array index P minus one in both rows. Give each note the same explicit key action. Reserve both notes. Remove any old scene assignment from each reserved note. Preserve access to displaced cues elsewhere.
3. Studio A–D chooses the block of 16 cue positions. These software banks do not change a MIDI address. Selecting a hardware layer changes the addresses sent by its control family. There is no need to track a toggle state in software.
4. Verify one action per press over the mirrored ports, no action on release, all 16 slot indices and four software bank indices, and unchanged Sets and knob bindings when modifying keys. Rehearse the profile in isolation before a compare-guarded install. Keep a rollback copy outside Git.
5. If a message differs, check the USB endpoint, active preset, pad bank, knob bank and transposition, then sample only the affected control. A new profile or OS may present different port names. Record a new variant alongside this one if needed.

The artist deferred Shift. Leave it unbound. No combinations, pressure gestures, wireless link or repeat modes were calibrated. Bank switches are identified by the resulting note or CC data. The capture did not establish a separate bindable message for either switch. See the [SMC-PAD manual, panel and repeat controls](https://manuals.plus/m-vave/smc-pad-pocket-midi-controller-manual) for the hardware settings. Leave Note Repeat off during live cue control.

## §4 Measurement ledger
The operator pressed and turned the physical unit in the order below. Ranges are inclusive line numbers from `scratchpad/midi-live-28/capture.log`. The operator confirmed the right labels. Full note sweeps also match `scratchpad/pad-23/midi-input.log`. The new knob sweeps resolve the old uncertainty about CC30–37.

| Lines | Gesture | Result on Master |
| --- | --- | --- |
| 8–27 | ←, →, PLAY, STOP, REC | CC25–29, five presses and five releases |
| 28–43 | 1, 4, 8, 7 with PAD BANK off | 36, 39, 43, 42 |
| 44–59 | 1, 4, 8, 7 with PAD BANK on | 52, 55, 59, 58 |
| 60–123 | 1–16 with PAD BANK off | 16 presses and 16 releases in order |
| 124–187 | 1–16 with PAD BANK on | 16 presses and 16 releases in order |
| 188–1343 | 1–8 with KNOB BANK off | CC30–37, 578 values |
| 1344–3071 | 1–8 with KNOB BANK on | CC38–45, 864 values |

The 1,532 messages on Master matched all 1,532 on Private in order. MCP sent no observed note, CC or program messages. The independent channel capture `channels.log` agrees from the first complete pad sweep onwards. Neither probe captured system-exclusive messages. The stored map has no device serial or personal Set. See `scratchpad/midi-live-28/mapcheck/` for the comparison commands, checksums and exit status.
