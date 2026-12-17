## TL;DR
The active catalog includes both native/model and VS3 scenes (web/src/fx/catalog.ts:37).
Specific scenes own 3D worlds. The layer document exposes 2D placement and no shared world camera or depth (web/src/doc.ts:14–25).
The Model generator loads one wolf and replaces its materials (web/src/scenes/model.ts:14–23, web/src/three/host.ts:90–95).

## Freshness
2026-12-17, dev 127645f. Static inspection only. Scope follows thoughts/spec_veejay_wizard.md TL;DR, thoughts/spec_gpu3d.md and thoughts/spec_gpu_engine.md R5. Paths below are relative to web/src unless marked.

## §1 Active render paths
- scenes/builtin.ts:1654–1666,1773,2498 includes Demo model with sub-driven animation speed and VS3 presets. vs3/host.ts:309,408,421 renders scene-specific cameras and registers Limitless3D and Grove.
- vs3/kit/scenes/grove.js:513–514,798–799,903,969 uses instanced trees, rocks, grass and beams. This capability already exists inside a scene.
- scenes/model.ts:29–41,64–72 composites the model target by colour and alpha. doc.ts:14–25 provides no depth comparison across layers or common lens, light rig or object transforms. This limits automatic occlusion between independently composed layers.

## §2 Assets, materials and framing
- scenes/model.ts:14–23,46–54 exposes glass, samples and speed for Wolf.glb. three/host.ts:34–53,90–115,166–168 uses a room environment, flat chrome/glass, one selected animation and a 32° orbit camera. Glass samples the environment and leaves underlying layers undisplaced.
- vs3/kit/lib/model-load.js:1–3 explicitly removes dropped-model parsing. The repo's donor/vs3/visual_kit/src/lib/model-load.js:110–115,366 retains the parser. Permission is noted in the port header.

## §3 Performance controls and music
- gl/geo.ts:1–3,16–25 offers additive points and lines to toy shaders. scenes/particles.ts:68–78 uses transform feedback and bass. gpu/splat.ts:1 identifies a WebGPU path.
- bind.ts:30–38 includes beat, bar, confidence, build, drop, energy, kick, snare, voice, hand and face sources. director.ts:1–15 schedules playlist changes. Model has no exposed shot path or clip selector (scenes/model.ts:50–54).
