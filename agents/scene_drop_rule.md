## TL;DR

An operator can select a scene well before the next drop. Show a live resting state immediately.
An accepted musical drop launches the reveal once. Keep the effect moving throughout the groove.
Automatic drops return as the music weakens or the authored gesture completes. A manual reveal stays open until a second press.
The active source owns its return. A key or learned pad cannot take over an automatic gesture.
Keep short light accents within the shared flash gate.

## Freshness

Operator revision, 2026-12-26. Apply the live control rules to every scene with a drop, including older presets and both Slit versions. See `agents/planner/plan_drop_ownership.md` §Steps and `scratchpad/drop-ownership-26/RUN.md` §§1–2. This supersedes the manual expiry examples in `agents/planner/plan_live_toggles.md`.

Artist direction, 2026-12-22. The original hold review covered looks created after the first SLIT VISION (`19e6d5f`), excluding both SLIT VISION versions. The 2026-12-23 motion direction in §3 applies to new scenes and commissioned revisions. See `thoughts/spec_veejay_wizard.md` §§2.1–2.2, `thoughts/spec_live_controls.md` §2 and `agents/planner/plan_live_tuning.md` §6.

## §1 Playback

1. Enter with the initial image visible. Arm the normal drop binding. A loud passage in progress or a scene change alone does not start a new entrance.
2. Use the bound drop after its admission check. Leave operator overrides, cue timing and the global flash budget intact.
3. Keep the triggered state active while the bass and body keep changing or renewed kicks confirm that the groove is still playing. Continue animating the material inside that state.
4. Use the shared `web/src/scenes/musicTail.ts` logic. The default automatic release starts after three consecutive weak beats. Keep the automatic watchdog for sustained silence or stopped playback. A manual hold survives these conditions and a pause in the same file. Leaving the scene, replacing the source or seeking clears the old gesture.
5. Preserve deliberate single gestures such as one turn of a sign and its return. Keep a sustained pose separate from a short flash, whoosh, glint or turn.

## §2 Operator check

Compare an untouched automatic run with one where the operator presses D during the attack, the sustain and the return. Check the rendered pose even after the detector level has fallen. An ignored press must never cause a flash, delayed entrance or extra cue change. Once back at rest, D works again.

In a separate run, launch manually before the detected event. Let the track play through another automatic edge, a breakdown and at least five seconds of silence. Verify the pose stays open and keeps moving. Release from the displayed pose using the learned pad. Verify a held automatic signal cannot reopen it. Record whether a real or simulated port sent the note.

Use the original stereo music. Start the scene and playback 30 seconds before a marked return. Keep the scene selected. Leave the drop source unmodified. Record the selected detector mode.

Check the initial image at 1, 10, 20 and 28 seconds. Log any premature trigger. Log the actual detector edge and the visible transition separately. Inspect the effect seven and eighteen seconds after the cue when the section stays strong. Inspect the return after the musical breakdown. Include a short fill, a seek and a stopped source in the motion checks. Compare 30 Hz and 60 Hz where supported.

Report a detector miss separately from a failed reveal or a premature release. A successful recording alone proves none of these. Use `agents/audio-dsp/audio_mixes_music.md` §1 for marker provenance. Log test excerpts and results in `scratchpad/live-dec22/RUN.md`. Keep audio out of Git.

## §3 Continuous motion before, during and after the drop

Use `agents/audio-dsp/abyss_music_map.md` §§1, 4–5 for the measured example and the listening check. Design a groove that still reads when both drop and build are zero. Keep material moving within the subject even with a fixed camera. Give separate parts of the music separate jobs.

- A kick can send an immediate compression front through the form. Let sub change thickness and a sustained bass line change curvature on a slower release.
- Let snare move a local band of colour. Hats can redistribute glints across fine particles with a shorter tail. Keep whole-frame brightness under the existing flash gate.
- Let phrases gradually expose a second level of detail. Use a visible large transformation for an admitted drop from the scene binding, D (В) or its learned pad. Keep the groove running on both sides. A manual gesture must preserve transport, cue and music analysis.

Check the same short excerpt twice. In a natural run without a trigger identify a local change in shape and a separate response in surface detail. In a second run press D once. Record the manual launch and verify that the cue stays in place. Label any operator intervention in review material.

## §4 Live controls

Follow `agents/planner/plan_live_toggles.md` §Steps and `thoughts/spec_reaction_hotkeys.md` §Triggers. The physical key and a learned MIDI note use the same action. To exclude automatic launches, select «Дроп → Вручную · D» for this session.

- **D (В)** starts the current scene's gesture when idle. The next deliberate press starts the return from the displayed pose. A fresh press can reverse a manual return. Ignore key repeat. During an automatic gesture, ignore D and its learned pad until the visible return finishes. A discrete event, such as a sign flip, keeps its own timing.
- **H (Р)** hides the global mask or restores the last figure. **N (Т)** cycles through chevrons, vertical bars, fine slits and the grid. While hidden, N selects the next figure for H to show. Both actions use the operator's direct or through-black transition and share the light limit.
- **M (Ь)** pins the current mask or returns control to the Set. A manual shape choice overrides the pin. «По сету» gives control back to the Set.

When adding a sustained scene, forward the draw's `manualDrop` through `frameMusic` or the custom motion input. Report `active` only for an admitted manual hold. Report `busy` during either gesture through its last visible return frame. Exclude a static reveal slider and independent rhythm or idle motion. Keep automatic arrivals out of a manual entrance, hold and return. A release must preserve cue timing, beat detection and the underlying groove. Keep intentional camera, reveal and programmed timeline choices intact.
