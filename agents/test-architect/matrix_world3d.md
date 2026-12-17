## TL;DR
Variant B coverage is executable at unit/contract/integration/browser/visual/performance layers.
S3 proves the Night Shift image, timing, import and limiter; storage, recovery and scale remain deferred.
Every check names a bad input. No result is claimed here.

## Freshness
2026-12-17; source commit 127645f; inputs: thoughts/spec_world3d.md §1–2, agents/system-designer/design_world3d.md §Variant B, §S3 proof, §Skeptic response, agents/creative-director/creative_world3d.md §7–8.

## §1 Strategy
Use deterministic Wolf.glb/local fixtures, fixed seed/path, Chrome WebGL2, and fake clock/audio cues. Coders add Vitest tests; lead runs gates. User owns stills A–D and editor acceptance. GPU timing is reported separately from CPU submission.

## §2 Matrix
```yaml
- {req: R1, test: T1, layer: integration, fixture: Wolf.glb x2, bad_input: duplicate id or missing digest, expected: validation rejects before mutation; occlusion owner reverses, command: npm test -- world, threshold: 0 invalid commits, owner: frontend-coder}
- {req: R2, test: T2, layer: unit, fixture: deterministic cue stream, bad_input: duplicate/busy cue and silence, expected: shortest-yaw travel once; manual fallback 6 s, command: npm test -- world, threshold: 0 snap or second start, owner: frontend-coder}
- {req: R3, test: T3, layer: contract, fixture: authored PBR material, bad_input: ungated rhythmic light, expected: materials preserved; flash input gated, command: npm test -- world, threshold: <=3 flashes/s, owner: frontend-coder}
- {req: R4, test: T4, layer: unit, fixture: embedded Wolf.glb, bad_input: URI sidecar, bad indices, oversized decoded image, expected: actionable rejection; embedded texture/clip retained, command: npm test -- worldAsset, threshold: 0 external fetch, owner: frontend-coder}
- {req: R5, test: T5, layer: integration, fixture: IndexedDB document + Blob assets, bad_input: missing digest and quota failure, expected: relink notice; dirty draft/revision survives without mutation, command: npm test -- library, threshold: 0 data loss, owner: frontend-coder}
- {req: R6, test: T6, layer: integration, fixture: forced context loss during replacement, bad_input: throw after target bind, expected: quarantine marker, abort, explicit recovery; nested restore leaves clean GL state, command: npm test -- world, threshold: 0 leaked resources, owner: frontend-coder}
- {req: R6, test: T7, layer: browser, fixture: local Night Shift S3 runner, bad_input: rapid switch/resize and stale decode, expected: no late frame at 1.00x; old presets still render, command: node scratchpad/ed/world3d.mjs, threshold: 0 late frames/60 s, owner: lead}
- {req: R6, test: T8, layer: performance, fixture: 1 and 10 capped scenes, bad_input: cold reopen/save/export during playback, expected: report p50/p95, memory and longest stall, command: node scratchpad/ed/world3d.mjs, threshold: billed p95 <=5 ms; 60 fps goal, owner: lead}
- {req: R1, test: T9, layer: visual, fixture: S3 A-C stills, bad_input: runner never crosses depth, expected: B/C rear torso hidden >=25%; edge changes owner, command: manual Chrome capture, threshold: C2 satisfied, owner: user}
- {req: R3, test: T10, layer: visual, fixture: S3 A/D stills, bad_input: missing contact shadow or authored material rewrite, expected: grounded paws, amber key, cool rim, command: manual Chrome capture, threshold: C1 satisfied at 480 px, owner: user}
- {req: R2, test: T11, layer: visual, fixture: continuous travel + silent replay, bad_input: snap/backwards/second start, expected: deterministic smooth journey, command: manual Chrome capture, threshold: C4 satisfied, owner: user}
```

## §3 S3 checks and deferred checks
S3: T1–T4, T7, T9–T11; capture A–D, SHA, command/exit, renderer, hardware, tier, viewport/scale, warmed 30 s p50/p95, dropped frames and GPU timing. Include controlled cue and silent manual replay.

Deferred before S4/S5: T5 quota/reachability and portable bundle round-trip; T6 forced-loss quarantine/draft-marker fallback and remote World refusal; T8 one/ten capped scenes, 128 MiB import and 80 MiB library ceilings, memory/stall A/B. Also verify old document regression and repeated reload/disposal.

Coverage verdict: COVERED (R1–R6; deferred checks are explicitly not S3 PASS criteria).

## §4 Lead amendment 2026-12-17
All step-specific subcases in coverage_world3d.md are binding. 80 MiB is the B workload, not a B library cap.
- T12 R5 S2.1 and S3.4. Exercise both transports with tiny and capped sentinels for get/open/put/save/version/restore. Expect fixed refusal before reading bytes, no payload or edits, unchanged dirty/revision, metadata-only list. Check ordinary shader replies.
- T13 R1/R5 S3.1–4. Create World in G, edit in L, check scalar updates without reparse, uninterrupted animation, shared leases, save race dirty retention, undo/redo and switch reset. Require all assertions in Chrome and history logic in Vitest.
