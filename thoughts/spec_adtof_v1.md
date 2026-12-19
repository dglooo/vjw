## TL;DR
Keep the VeeJay Wizard analyser and its existing instrument detectors intact.
Offer optional local ADTOF V1 drum recognition for music files. Let existing scene bindings benefit without reauthoring.
Keep the original fast path available at all times, including live line-in.

## Freshness
2026-12-19, edbf7d4. User requested additive V1. See thoughts/spec_veejay_wizard.md §§2,5–6 and thoughts/spec_audio_reactivity.md §§2,4.

## §1 Scope
Rock and DnB sets need clearer drum accents. Preserve the current sense of timing and existing settings. Run the previously evaluated ADTOF weights on local audio only. See agents/research/_adhoc/dj_audio_2026-12-18.md §§2–3 and agents/audio-dsp/audio_visual_detectors_2026-12-18.md §§13–15. The model needs future context. Leave live capture on the existing analyser. Do not infer sections from drum classification, change the flash budget, replace the worklet, require a server or upload audio.

## §2 Acceptance
- R1. An explicit reversible option preserves the original mode by default. Identify ADTOF V1, its file scope and readiness or fallback. Record model provenance, noncommercial terms and runtime licences.
- R2. Perform actual model inference locally off the rendering thread. Bound work for long files. Keep playback available while preparing. Handle unsupported media and failures. No network dependency outside localhost.
- R3. Deliver kick, snare and hi-hat evidence through existing bindings while preserving native recognition. Avoid double pulses for the same attack. Retain tempo, other bands, drop logic, manual controls and safety limits.
- R4. Synchronize to the selected file clock. Prevent stale events on pause, seek, replay, track or device change, disable and disposal. Preserve native operation in all other cases.
- R5. Compare the same labelled mixes and original baseline, record timing and false detections. Verify browser playback on local DnB, a source switch, fallback and disabled mode. No DnB accuracy claim without labels. Keep audio and test outputs out of Git.
