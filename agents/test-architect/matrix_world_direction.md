## TL;DR
Variant A is tested in two isolated spike slices: S3.1 finishes/reflection, then S3.2 ticketed AI direction.
Contract/unit checks reject mutation and stale resources; browser/visual/performance checks prove the Night Shift look and handoff.
GPU limits, context loss, and full G/L integration remain deferred until integration hardening.

## Freshness
2026-12-17 · source commit 6209e15 · Variant A picked. Inputs: thoughts/spec_world_direction.md §1–2; agents/system-designer/design_world_direction.md §1–5; agents/creative-director/creative_world_direction.md §7–8; agents/architecture-skeptic/skeptic_world_direction.md §1–3.

## §1 Strategy
Use deterministic Night Shift fixture, frozen pose/exposure for material stills, 120 BPM/16 s silent replay for direction, and Chrome M4 1280×720 1×. Coder implements tests; lead runs gates and performance; user judges stills/motion. Every row names a bad input.

## §2 Matrix
```yaml
- {req: R1, test: T1, layer: visual, fixture: scratchpad/world-direction/night-shift, bad_input: metalness map left on dielectric clone, expected: chrome/copper/obsidian distinct at 480px and restore matches original, command: node scratchpad/world-direction/s3.mjs materials, threshold: 3 matched views, owner: user}
- {req: R2, test: T2, layer: browser, fixture: same, bad_input: behind-plane or singular mirror view, expected: zero stale contribution; wet reflection follows pose and reduced has zero mirror draws, command: node scratchpad/world-direction/s3.mjs reflection, threshold: 0 stale frames, owner: lead}
- {req: R3, test: T3, layer: contract, fixture: JSON inline, bad_input: extra key/nonfinite/out-of-range edit, expected: reject without mutation; undo/redo/save/reload round-trip exact, command: npm test -- world-direction.contract, threshold: 0 mutations, owner: frontend-coder}
- {req: R4, test: T4, layer: browser, fixture: scratchpad/world-direction/request.json, bad_input: wrong ticket, reordered anchors, degenerate path, expected: preview unchanged; valid take has wide/tracking/close and stop/revert/A-B work, command: node scratchpad/world-direction/s3.mjs direction, threshold: 4–10 keys and 0 jumps, owner: lead}
- {req: R5, test: T5, layer: contract, fixture: request.json/reply.json, bad_input: GLB bytes, filename, network URL, arbitrary code, expected: schema exposes only bounded descriptors and rejects forbidden fields, command: npm test -- world-direction.exchange, threshold: 0 reads/requests, owner: frontend-coder}
- {req: R6, test: T6, layer: performance, fixture: deterministic 60 s autopilot, bad_input: stacked flash/start or forced draw error, expected: silent fallback, recovery, disposal; no late frames; flash gate intact, command: node scratchpad/world-direction/perf.mjs, threshold: p95 ≤5 ms own/flash tail; 0 late frames; ≤3 flashes/s, owner: lead}
- {req: C1, test: T7, layer: visual, fixture: frozen A/C stills, bad_input: roughness 1 or 0, expected: two cool chrome bands, softer copper streak, original restoration, command: node scratchpad/world-direction/s3.mjs stills, threshold: 6 required stills, owner: user}
- {req: C2, test: T8, layer: visual, fixture: paw-contact poses, bad_input: lifted paw treated as planted, expected: lifted paw gap; planted paw contact; roughness softens edge, command: node scratchpad/world-direction/s3.mjs contact, threshold: 0 contact inversions, owner: user}
- {req: C3, test: T9, layer: browser, fixture: 16 s direction take, bad_input: swapped lead/runner order, expected: both heads and seam remain visible through crossing, command: node scratchpad/world-direction/s3.mjs crossing, threshold: ≥20% frame below paws, owner: user}
- {req: C4, test: T10, layer: visual, fixture: D shot, bad_input: lens key changes aim/distance, expected: head ≥1/3 frame, 5% clearance; lens-only preserves optical center, command: node scratchpad/world-direction/s3.mjs framing, threshold: 5% clearance, owner: user}
- {req: C5, test: T11, layer: browser, fixture: silent/stop/handoff replay, bad_input: stop during preroll or mid-crossing, expected: freeze then smooth revert/manual takeover, no exposure change or restart, command: node scratchpad/world-direction/s3.mjs handoff, threshold: 0 jumps/restarts, owner: lead}
- {req: R1–R6, test: T12, layer: integration, fixture: isolated S3 tab, bad_input: context loss during staged install, expected: prior scene remains, resources release, rebuild succeeds, command: node scratchpad/world-direction/s3.mjs loss, threshold: 0 GL errors after recovery, owner: lead}
- {req: C1–C5, test: T13, layer: performance, fixture: CP1 and Variant A same renderer, bad_input: RGBA8 clipping/high sampler demand, expected: measured fallback or half-float choice with stable exposure, command: node scratchpad/world-direction/perf.mjs compare, threshold: 60 fps target and documented GPU p95, owner: lead}
```

## §3 Deferred
Full G/L editor integration, portable persistence, resize/replace teardown matrix, long-run context-loss soak, and production scene defaults are deferred to S4–S6. GPU headroom, eye calibration, beat-window mapping, sampler high-water mark, and thrown-draw renderer internals are UNKNOWN until T12/T13 evidence; no PASS is implied.
