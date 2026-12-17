## TL;DR
The existing model layer keeps its depth within one target. Its shared scene lives for the session.
The local VS3 donor has a GLB parser, normalization and cleanup. Its material conversions need review.
The scene library stores documents. Dropped clip files currently expire with the session.
Archived reference only. No implementation or performance result.

## Freshness
2026-12-17, dev 127645f, local snapshot. Scope from thoughts/spec_world3d.md §1–2, thoughts/spec_gpu3d.md and thoughts/spec_veejay_wizard.md §5. See agents/research/_adhoc/scene_3d_gaps_2026-12-17.md §1–3. App paths below start at web/src/.

## §1 Renderer and music
- three/host.ts:73–81,134–160,191–201 creates a half-float depth target, guards GL state and renders one camera. scenes/model.ts:59–77 composites colour and frees the target, keeping the scene, environment and material alive. Per-import resource lifetime is unresolved.
- doc.ts:14–25 describes flat placement. three/host.ts:90–115 replaces source materials. Neither guarantees a shared depth test across separate layers.
- bind.ts:29–38,89–90 provides beat and bar counts, confidence, bass, build and drop. Confidence gating matters when the clock loses lock. No camera travel test performed.

## §2 Donor inventory and local assets
- donor/vs3/visual_kit/src/lib/model-load.js:57,110–115,366–393,430–485. Adaptation candidate. Local manager permits data/blob URLs and substitutes an empty data URL for other requests. GLTFLoader parses a buffer. finishModel centers, scales and disposes geometry, materials and textures. Lines 285–312 convert materials and discard some maps, a risk to R3. Shared instances complicate independent disposal.
- vs3/kit/lib/model-load.js:1–3 records permission and removal of drop parsing. Private kit 1.0.0 (donor/vs3/visual_kit/package.json:1–5), no verified SPDX or upstream maintenance data. Existing dependency Three.js 0.187.0 MIT (web/node_modules/three/package.json:3,91), import as dependency. Release dates, latest upstream, bundle delta and donor commit unverified.
- web/public/models/Wolf.glb is already bundled. Quaternius CC0-1.0, https://poly.pizza/m/P1gU3Qkr9r (web/public/models/manifest.json:2–9). Two instances could test occlusion. Other local references in donor/td-reverse/touchdesigner/extracted/Samples/glTF/ include Fox.glb, ToyCar.glb and LightsPunctualLamp.glb. Licenses unverified, no copies made.

## §3 Persistence
- library.ts:1–8,400–411,429–432 stores user documents in IndexedDB vjw v1. JSON import goes through parseLibrary and checkScene. Exporting a local reference cannot transport its bytes by itself.
- clips.ts:1–8,122 stores a directory handle in vjw-clips. Dropped files are session-only and resolved by name. Same-name overrides, reload and missing files matter for R4–R5. No World3D storage policy selected.
