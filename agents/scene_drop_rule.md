## TL;DR

An operator can select a scene well before the next drop. Show a live resting state immediately.
An accepted musical drop launches the reveal once. Keep the effect moving throughout the groove.
Return to the resting state when the music weakens. A timer since entry must never close a sustained effect.
Keep short light accents within the shared flash gate.

## Freshness

Artist direction, 2026-12-22. The original hold review covered looks created after the first SLIT VISION (`19e6d5f`), excluding both SLIT VISION versions. The 2026-12-23 motion direction in §3 applies to new scenes and commissioned revisions. See `thoughts/spec_veejay_wizard.md` §§2.1–2.2, `thoughts/spec_live_controls.md` §2 and `agents/planner/plan_live_tuning.md` §6.

## §1 Playback

1. Enter with the initial image visible. Arm the normal drop binding. A loud passage in progress or a scene change alone does not start a new entrance.
2. Use the bound drop after its admission check. Leave operator overrides, cue timing and the global flash budget intact.
3. Keep the triggered state active while the bass and body keep changing or renewed kicks confirm that the groove is still playing. Continue animating the material inside that state.
4. Use the shared `web/src/scenes/musicTail.ts` logic. The default release starts after three consecutive weak beats. A short drum fill should not close the effect. A stopped source, silence or a seek must not leave the scene latched.
5. Preserve deliberate single gestures such as one turn of a sign and its return. Keep a sustained pose separate from a short flash, whoosh, glint or turn.

## §2 Operator check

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

- **D (В)** starts the current scene's gesture. During an active manual reveal the next press starts the return from the displayed pose. A new press can reverse the return. The music can still end the gesture naturally. A discrete event, such as a sign flip, keeps its own timing.
- **H (Р)** hides the global mask or restores the last figure. **N (Т)** cycles through chevrons, vertical bars, fine slits and the grid. While hidden, N selects the next figure for H to show. Both actions use the operator's direct or through-black transition and share the light limit.
- **M (Ь)** pins the current mask or returns control to the Set. A manual shape choice overrides the pin. «По сету» gives control back to the Set.

When adding a sustained scene, forward the draw's `manualDrop` through `frameMusic` or the custom motion input. Report ownership only for a successful manual launch while it remains active. A release must not advance a cue, synthesize a beat or stop the groove. Test a keyboard start, a pad return during the attack, a fresh start, a rejected launch and a natural release. Keep intentional camera, reveal and programmed timeline choices intact.
