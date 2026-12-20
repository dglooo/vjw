## TL;DR
The artist wants programmable points on a single scene timeline. Switch which incoming sound drives an effect without cutting the picture. Show it first on SLIT VISION II, with vivid moving eyes throughout, then reuse the same workflow for other effects. Make the saved program usable by a future AI author.

## Freshness
2026-12-20, follow-up after the 32-bar demonstration in thoughts/spec_scene_builder.md §§1–3. See thoughts/spec_studio.md §§1–4, thoughts/spec_veejay_wizard.md TL;DR and §§5,7, thoughts/spec_audio_reactivity.md. Supersedes the old photo-first example. No DSP redesign.

## §1 Authoring
Priority clarification: the missing piece is a mapping from recognized elements in the existing engine to visual parameters. Keep the value paths, detector, standard effect binding and single timeline. Prefer reuse of existing exposed controls. The same point model should allow independent mappings to coexist and change without switching scenes.
User clarification: the program means directing the scene itself. Points must be editable and immediately meaningful inside Studio. No manual file or code editing, separate software, external remote control or standalone programming tool. Persistence is ordinary scene persistence. A future AI will author the same points through the same controls.
A1. Replace the default eyes recipe and example Set, including its lead-in and tail, with an all-color SLIT VISION II look. No black-and-white still insert. Preserve old documents and explicit legacy portrait and live modes for people who chose them. Never overwrite personal files. Make the colored example easy to try on incoming music.

A2. Give the operator direct control of eye rotation/movement intensity. Place, select, change, move and remove visible automation points on the existing timeline. Assign a source per point, at least real hi-hats, kick, a fixed setting and off. Make it possible to respond strongly to hats for a few seconds and then switch to kick inside one uninterrupted fragment. Offer bar and sub-bar positioning and a usable seconds option for live playback. Distinguish track selection, programmed points and actual playback. Allow testing a single passage and the full scene.

A3. Reuse the same point and source logic for other existing sound-reactive effects or stage effects, including on ordinary scenes where applicable. Show valid controls only. Use existing live detector outputs. No model, network, playback lookahead, new capture or light-gate bypass. Keep one stage, one Set position, one pad and the existing live operator workflows.

## §2 Program and verification
A4. Define a compact data-only contract, with explicit units, source and target allowlists, bounded values, timing and interpolation/hold semantics. Save, reopen, copy, edit, export and import without sharing mutable points or losing old documents. Document a validated JSON example for a future AI author through the existing pathway. Do not connect an AI or accept executable code. No silent change of defaults in an existing saved recipe. Run the normal validation, audition and explicit insert flow for imported data.

A5. Prove the audible source changes on the real pipeline, beginning, seeks/reset, held and missing inputs, disarm and repeat. Regression tests cover timing, rejects, duplicate/copy independence and original settings. Use isolated Chrome at 1280 and narrow size with fake or disabled devices. Reuse the existing two.wav plus deterministic checks distinguishing isolated hats and kick. Record real evidence and send an updated video, importable file and Russian instructions. Retain the traceable Studio S6 checks at 8b65afc. Development only.
