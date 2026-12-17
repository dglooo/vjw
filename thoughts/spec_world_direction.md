## TL;DR
Extend the existing World layer in two increments, first physical finishes and reflections, then AI-authored camera direction.
Make the image work in a live performance. Preserve local models and the operator's ability to take over.
Prove both in order on Night Shift before enabling the new editor controls.

## Freshness
2026-12-17, lead, user follow-up after Wildform. Baseline feature/world3d 6209e15. Extends thoughts/spec_world3d.md §1 R1–R6 and thoughts/spec_gpu_engine.md R9/R12. See agents/research/world3d_roadmap_2026-12-17.md §2 rows 3 and 8. The user requested both capabilities in that order. Specific finishes and AI workflow below are lead proposals.

## §1 Acceptance
- R1 In the shared G/L World controls, give independent models distinct finishes. Proposed presets include original GLB materials, polished chrome, brushed copper or gold, and dark glossy obsidian. Tune roughness and reflection strength. Restore the exact original look, including textured skins, without resetting animation. Existing scenes stay unchanged by default.
- R2 Use structured environment reflections that respond to view and surface normals. Show a real moving reflection of a rig in a wet ground plane, attenuated by angle and roughness. Make the ground optional with a cheaper path. Preserve contact, silhouette, legibility and stable exposure. No flat screen flip. Demonstrate on Night Shift. Do not promise full scene ray tracing or refraction.
- R3 Reversible edit, undo, redo, save, reload and portable round-trip. Validate ranges and unknown keys, avoid stale resources after editing, replacing, context loss and teardown. Protect playback and legacy documents.
- R4 After R1–R2 prove an AI agent can direct an existing World with a constrained sequence of camera shots. Use the existing Remote AI concept or a validated local exchange with the agent. Make a real authored example from a prompt, validate and play it. Include at least a wide, a tracking pass and a close shot with a musical cue. Give the operator preview, stop and revert. Manual A/B stays usable. Document exactly where AI runs.
- R5 Local assets stay on device. Offer only bounded non-sensitive scene descriptors needed for direction. No GLB bytes, filenames, hashes, arbitrary code, network fetch, screen or video in the new exchange. Preserve blanket refusal of general remote World reads/writes. Reject invalid or stale direction without changing the scene. No live user account, outside service, new detector or model dependency required.
- R6 Reuse existing music signals. Phrase or drop motion has no jitter, resets or stacked starts. Provide manual and silent fallback. Use the global flash gate and no ungated light impulses. Chrome M4 1280×720 1× target 60 fps. Compare warmed p50/p95, late frames, GPU cost, disposal and first use to CP1. State fixture and renderer. Test reduced reflection mode and recovery.

## §2 Creative proof
Night Shift in cool industrial light with restrained amber edge highlights. A grazing camera reveals the seam and moving reflected silhouette below the animal. Preserve the original eye and muzzle detail. Contrast two finishes in matched views. Differentiate a camera push from a lens change. Hold the second animal in view through the crossing. Operator handoff must not jump.
S3 isolated prototype first renders the looks, then uses an agent-authored shot sequence. Show matched stills and a motion sample, timing, errors, limitations and independent critique. Ask the user to approve the look before full integration. S7 recheck in G/L.
