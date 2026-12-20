# MIDI scene launch

## TL;DR
- MIDI Learn currently steps through scenes and presets. Direct scene or preset selection is available in the laptop UI. `web/src/midi.ts:26–31`, `web/src/editor/Library.tsx:110–113`, `web/src/ui/Presets.tsx:35–43`
- Controls already learn CC for effect sliders. Direct scene launch, transitions, Hold and Gaze would require additional MIDI actions. `web/src/midi.ts:11–14,26–31`, `web/src/ui/Midi.tsx:36–51,97–103`
- A four-page launch grid can use all 16 pads per page. It needs 64 distinct Note On tuples or a 16-pad map with four pages selected in the app. `web/src/midi.ts:35–40,49,80–95`

## Freshness
2026-12-20, source review at `91872d0`. Lead ran `cd web && npm test -- src/midi.test.ts src/director.test.ts`, 74 passed, exit 0, `scratchpad/liveframes/smc-pad-mapping-91872d0`. No hardware check. See `thoughts/spec_veejay_wizard.md` §§4–7 and `agents/research/research_reaction_hotkeys_2026-12-16.md` §3.

## §1 Existing inputs
- The 19 pad targets are previous/next scene, previous/next preset, Tap, BPM ½/×2, downbeat, text, camera overlay, analysis, kick/bass/snare/lead reaction toggles, reaction reset and Ours/VS2/VS3 analyser selection. MIDI dispatches a synthetic `keydown` and follows the editor/shader-screen guard. `web/src/midi.ts:26–31`, `web/src/ui/Midi.tsx:19–32`, `web/src/app.ts:282–288,311–388`
- CC value 0–127 scales to a learned E/L slider's range for its own scene on stage. VS3 look sliders follow the first VS3 native of the active scene. Pads use Note On with velocity > 0. Note Off, zero-velocity Note On, Program Change, clock and SysEx have no handler. `web/src/midi.ts:33–45,80–106`, `web/src/ui/Midi.tsx:36–51`
- Mappings are shared across devices and keyed by message kind, channel 1–16 and number. Learning a reused control or target moves its prior assignment. Saved as `vjw.midi`. Input only, with no app-driven RGB, active cue or bank feedback. `web/src/midi.ts:17–19,48–49,80–95,108–115`, `web/src/library.ts:43,393–398`

## §2 Direct selection and transitions
- Library tiles hard-cut to a scene. W selects named presets, cutting when needed. Armed Set cue buttons queue a next-bar fade. `web/src/editor/Library.tsx:110–113`, `web/src/ui/Presets.tsx:35–43`, `web/src/ui/SetList.tsx:211–223`
- `director.cut(sceneId)` switches immediately and resets the shot timer. `cutTo(sceneId,preset)` also applies the named preset before render. `director.jump(armedCue,true)` starts a fade on the next update, while a plain jump waits for the next bar. The renderer draws both scenes during the fade. On a mid-fade launch the earlier incoming scene becomes the new outgoing scene. A same-scene cue has no scene overlap. `web/src/director.ts:157–170,220–237,295–305,334–337`, `web/src/app.ts:144–149,795–803`, `web/src/gl/engine.ts:318–326`
- Cues already carry scene ID, optional preset and transition ID, and a bar length or hold. At a switch the app picks the cue's transition or a random alternative. Only an armed cue by object identity can be jumped to. The set parser accepts arbitrary cue-list length. `web/src/setlist.ts:12–15,36–57`, `web/src/director.ts:225–237`, `web/src/app.ts:709–718`
- Space/lock sets Hold, pausing automatic timed, preset and drop scene changes while manual steps and cue jumps remain available. Armed file timecodes still jump through Hold. Gaze has its own Auto on drop switch. `web/src/app.ts:323–327,703–707,770–772`, `web/src/director.ts:220–272`, `web/src/scenes/slitGazeMotion.ts:5–10`

## §3 Controller paging and Gaze
- Hardware pages are distinguishable if every page/position yields a distinct channel/note pair. Repeating the same 16 pairs requires page selection in the app, which can be on the laptop to free all 16 pads. A Note On tuple already assigned to a launch cannot also trigger an effect under the existing one-target mapping. `web/src/midi.ts:35–40,49,80–95`
- Gaze currently takes Eyes or held V with +/−. `stepGaze(±1)` changes the portrait only during Gaze. Its Auto on drop switch is separate. The MIDI path supplies one `keydown` per note and ignores releases. A standalone portrait action can use `stepGaze` directly. `web/src/ui/Overlay.tsx:427–437`, `web/src/app.ts:279–281,393–406`, `web/src/scenes/slitGazeMotion.ts:5–10`, `web/src/ui/Midi.tsx:31`

## §4 Proposed SMC-PAD assignment (lead, 2026-12-20)
- The full-size [M-VAVE SMC-PAD](https://www.m-vave.com/product?id=smc-pad) has 16 pads and 8 encoders. [Manual §III](https://manuals.plus/m/db5542b15b2598e8c9dd9db080d605408b44fc685456f1f797e95e1da99ab5b8) describes two pad banks per configuration and six user configurations under Shift + pads 3–8.
- Proposed custom Note On numbers on channel 1 in MidiSuite. Use configuration 3 bank A (36–51), 3B (52–67), 4A (68–83), 4B (84–99) for slots 1–64 respectively. Reserve 5A (100–115) for control actions. Use absolute CC 20–27 for encoders. Confirm distinct input tuples per slot and bank state on the physical unit. Disable Note Repeat.
- Bind a slot to a scene ID and optional preset, then choose a cut or an armed cue fade. Keep the active and queued slots visible in the operator UI. These are proposed changes. A [working third-party example](https://github.com/puppi3-music/smc-pad-live) illustrates preset and bank switching in another app.
- For 64 dedicated buttons, the [APC mini mk2 protocol](https://cdn.inmusicbrands.com/akai/attachments/APC%20mini%20mk2%20-%20Communication%20Protocol%20-%20v1.0.pdf) documents the 8×8 grid, nine faders and LED output.
