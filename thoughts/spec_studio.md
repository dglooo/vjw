## TL;DR
Build a dedicated Russian Studio for assembling, rehearsing and performing scene sequences.
Keep saved Sets, scene-specific presets and the existing live renderer. Separate browsing from changes on stage.
Make Set playback obvious and let a performer address 64 positions from 16 MIDI pads.

## Freshness
2026-12-20, user approval after live-controls-1 at 86aec0d. See thoughts/spec_veejay_wizard.md §§1,2,5–7, thoughts/spec_set_automation.md §§1–2, thoughts/spec_live_controls.md §§1,3, and agents/research/_adhoc/midi_scene_launch_2026-12-20.md §§1–4. Tier 3 software feature, no new scene art or detector changes.

## §1 Workflow
R1. A visible «Студия» command opens a dedicated, full-workspace editor. Preserve a quick live Set surface. The performer can return to the show without stopping playback. Focused editing, Escape, hotkeys and hidden panels remain predictable. Use the existing Russian visual vocabulary, credible real scene thumbnails and a dominant monitor. Distinguish the program, the selected row and the next action. Test 1440×900, 1280×720 and a narrow laptop. Keep the ordinary controls usable at smaller widths.

R2. Browse and search the real scene collection. Build and name a new Set, reopen an existing one, add multiple scenes, choose repeated variants, reorder by dragging and accessible controls, duplicate and remove. Support the existing preset, length including 186 or Hold, timecode, transition, mask, effect, analysis and drop-target controls. Keep references correct when editing and show unavailable material. Save, reopen and use the same Sets in both views without silent loss. A user can start without having authored a Set before.

R3. Show a useful preview and make one-row rehearsal an explicit action with an honest output label and an easy return. Browsing and selecting alone must never cut the stage. Provide obvious Set start, stop, active progress, next target, manual recovery, and a way to take a specific row. Keep edits safe during playback. Preserve the timing and flash constraints of the existing renderer, camera and recording. No second full renderer on the live path.

R4. Address Set positions using a 4×4 pad view and four software banks. Offer deliberate MIDI Learn, visible bindings and bank switches. Preserve legacy controls, CC and bindings. Accept only intentional triggers, avoid surprise launches on edit, invalid targets, input conflicts and disconnected devices. Demonstrate 1, 16, 17 and 64 from one physical note layout. No device permission before user action.

## §2 Boundaries and evidence
Reuse the current data format where practical. Make no writes to personal files or live browser storage during tests. No hardware RGB protocol, new DSP, cloud, dependencies, production services, new scenes, remote pushes, or donor code copies. Verify synthetic MIDI, real browser interaction, existing Sets and drop playback with a local non-Bunker audio fixture. Include isolated Chrome shots and concise Russian operating instructions. Test execution and gate judgment belong to lead. No claim of physical hardware rehearsal.

## §3 Rehearsal
The lead authored docs/Studio-8.json as a separate opt-in import. «Импульс · 8 сцен» contains eight different existing scenes over 96 bars absent early events. The first seven advance on either the configured bar count or an earlier drop. The eighth uses 16 bars. Exercise at least one saved launch, real visible portrait, audio-triggered switch and explicit pad movement. Delivery must leave existing Sets intact. Use the full-width 1280 × 720 capture in scratchpad/studio/before/03-Set-Start-4-1280.png as the quick menu reference. Test with the approved local two-drop fixture in scratchpad/liveframes/slit-dual-drop-check/two.wav. No music in git.

## §4 Operator workflow
On 2026-12-20 the user confirmed the current Studio direction after seeing the first real screen. Select existing scenes, arrange a visual Set for a DJ, launch it, then let the operator go back, forward or directly to another position. Support a straightforward manual sequence built from Hold rows, as well as timed or drop-triggered rows and repeating the same scene with different treatments. Single-monitor preparation and operation remain the scope. Clean output in a second browser window remains a future option.

The user then requested a distinct workflow for creating one long custom visual from timed fragments in addition to Studio. See thoughts/spec_scene_builder.md §§1–2. This does not replace the Set editor.
