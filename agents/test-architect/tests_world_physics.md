## TL;DR
Minimum falsifiable S3 matrix for approved Variant A, isolated `web/physics-proof` only.
It covers R1–R5 and C1–C5 with nominal and adversarial replay/settings.
All commands are proposed plans; this artifact reports no PASS.

## Freshness
2026-12-21 · source commit 074d3ba · inputs: thoughts/spec_world_physics.md §§1–2; agents/system-designer/design_world_physics.md §§1–2,4–7; agents/architecture-skeptic/challenge_world_physics.md §§1–3; agents/creative-director/creative_world_physics.md §§7–8; SDLC §§3,9,11.

## §1 Strategy
Use dedicated physics-proof typecheck, deterministic replay/self-check, and one ignored Playwright capture script. Use the native replay at 18.320803 s and the separately labelled Return replay at 263.0167 s; do not claim detector validation. Run 30/60 Hz fixed-step comparisons, offset samples by 7 ms, strengths 0.5/1/1.25, and return times 0.3/0.6/1.2 s. Visual stills and appearance remain user/manual review. Integration IDs are deferred.

## §2 Matrix
```yaml
- {req: R1, test: T1, layer: browser, fixture: "scratchpad/six/show-redline/summary.json", bad_input: "proof disabled or existing World opened", expected: "existing scenes unchanged; proof opt-in", command: "planned ROOT=<spike> OUT=<out> node <capture>/scratchpad/world-physics/capture.mjs --case opt-in", threshold: "0 changed presets", owner: lead}
- {req: R2, test: T2, layer: browser, fixture: "synthetic 12-jaw Variant-A", bad_input: "strength 1.25; weak contact; nonfinite spin", expected: "finite bounded poses; support; one rebound", command: "planned ROOT=<spike> OUT=<out> node <capture>/scratchpad/world-physics/capture.mjs --case motion --adversarial", threshold: "no NaN; Y>=h; one launch", owner: frontend-coder}
- {req: R3, test: T3, layer: browser, fixture: "native + Return replays", bad_input: "duplicate, muted, paused, wrong owner, 110/111 ms gap, equal-stamp reset", expected: "one accepted launch; rejected events consumed; no stale epoch", command: "planned ROOT=<spike> OUT=<out> node <capture>/scratchpad/world-physics/capture.mjs --case routing --adversarial", threshold: "1 accepted; 0 rejected launches", owner: frontend-coder}
- {req: R4, test: T4, layer: contract, fixture: "valid/invalid PartSpec", bad_input: ">12 parts, >256 vertices, duplicate IDs, invalid quaternion", expected: "atomic rejection; bounded buffers; 30/60 Hz equivalent poses", command: "planned npx tsc --noEmit -p physics-proof/tsconfig.json; ROOT=<spike> OUT=<out> node <capture>/scratchpad/world-physics/capture.mjs --case determinism", threshold: "position <=1e-5 D; angle <=1e-4 rad", owner: frontend-coder}
- {req: R4, test: T5, layer: performance, fixture: "repeated native cycles", bad_input: "60 s autopilot; 8 commands/frame pressure", expected: "no resource growth or late-frame burst", command: "planned ROOT=<spike> OUT=<out> node <capture>/scratchpad/world-physics/capture.mjs --perf --seconds 60 --replay native", threshold: "0 frames >16.67 ms; stable counts", owner: lead}
- {req: R5, test: T6, layer: visual, fixture: "native and Return replays", bad_input: "30 Hz; 7 ms offset; strengths 0.5/1/1.25", expected: "A/B/A one-context draw; no clipping; required samples", command: "planned ROOT=<spike> OUT=<out> node <capture>/scratchpad/world-physics/capture.mjs --views A,B,A --samples all --offset-ms 0,7", threshold: "0 clipping; advancing framebuffer", owner: lead}
- {req: C1, test: T7, layer: visual, fixture: "T6 capture", bad_input: "dispose one view then draw the other", expected: "surviving view keeps pixels/tick", command: "planned ROOT=<spike> OUT=<out> node <capture>/scratchpad/world-physics/capture.mjs --case context-lifecycle", threshold: "0 GL errors", owner: lead}
- {req: C2-C5, test: T8, layer: manual, fixture: "T6 stills/video", bad_input: "weak rebound and half-speed closure", expected: "C1 cuts/bore; C2 gap; C3 rebound; C4 depth; C5 exact ring", command: "planned ROOT=<spike> OUT=<out> node <capture>/scratchpad/world-physics/capture.mjs --review-sheet", threshold: "user ok required", owner: user}
```
