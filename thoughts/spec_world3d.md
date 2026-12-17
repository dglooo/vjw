## TL;DR
Build one editable 3D world with imported models, one lens, depth and shared lighting.
Keep old presets intact. Let the operator direct a shot to music while playing.
First prove the image and frame budget in a throwaway spike before implementing the editor.

## Freshness
2026-12-17, lead, user request. Extends thoughts/spec_veejay_wizard.md §5, thoughts/spec_gpu3d.md and thoughts/spec_gpu_engine.md R5. Baseline agents/research/_adhoc/scene_3d_gaps_2026-12-17.md.

## §1 Acceptance
- R1 In G add a world with at least two independently editable model instances. Save transforms and visibility. A moving foreground object must pass behind and in front of another under one camera. Keep existing flat layers, Model and VS3 working.
- R2 Frame the subject, adjust lens, orbit and smoothly travel between two saved shots. Trigger travel manually or on a musical boundary with a fallback for silence. Reuse existing music signals.
- R3 Edit shared fill and directional key intensity, colour and direction. Preserve authored materials and show convincing grounding. Keep the global flash limiter and gated light inputs.
- R4 Import a local GLB with embedded resources by picker or drop. Auto-frame, retain textures and support a bundled animation. Reject unsupported files with actionable errors. No external fetch. Handle missing assets and replacement without disrupting playback.
- R5 Save, reopen after reload and remove worlds. Define local asset lifetime and portable export behaviour. No regressions to old documents.
- R6 Chrome M4 goal 60 fps. Report size, scale, frame distribution, renderer, tier and limitations. Check repeated switches, disposal, error recovery, gates and visual acceptance.

## §2 Visual brief and bounds
Midnight industrial stage, graphite floor, cool rim and warm key, crossing silhouettes. A slow reveal opens on the phrase. Bass can drive motion, never ungated luminance. S3 show several views, occlusion reversal and timing. S7 repeat in editor.
Exclude arbitrary conversion of legacy shaders to geometry, network assets, external glTF sidecars, new audio analysis, physics, AI authoring and full volumetrics from v1.
