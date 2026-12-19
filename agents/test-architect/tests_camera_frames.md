## TL;DR
Variant A is tested as one complete applied `FrameSettings` revision projected through the existing plate. S3 proves the clip-only creative slice; S5–S6 prove lifecycle, privacy, pairing, layout and regression behavior. R1–R7 and C1–C5 are covered below; visual acceptance remains manual.

## Freshness
2026-12-20 · CF-S2-T · source commit `7f33a36` · matrix for design_camera_frames.md rev 2. Inputs: thoughts/spec_camera_frames.md §§1–3; agents/system-designer/design_camera_frames.md §§2,4–7; agents/research/research_donor_camera_frames.md §§1–5; agents/creative-director/creative_camera_frames.md §§2,6–8; agents/architecture-skeptic/challenge_camera_frames.md §§1,4; thoughts/_archive/creative-engineering-sdlc-v1.2.md §§3,9,11. Proposed commands are explicitly marked.

## §1 Strategy
Use deterministic pure/contract tests for normalized geometry, validation, revision isolation and exact RGB/mask identity; Vitest tests use fixed clocks and seeded input. Use the existing local `scratchpad/cam/person.mp4` only in Chrome harnesses. S3 is isolated, memory-only, explicit-file, clean-profile and one scene; it prioritizes the four creative views, immediate DOM guides, safe masked/raw separation and matched detail crops. S5–S6 add asynchronous source changes, worker delay/replay, gate contention, persistence, recording, hotkeys, resize and resource cleanup. User reviews stills A–D and edge defects; the test architect does not certify visual taste.

## §2 Matrix
```yaml
- req: R1
  test: T1
  layer: browser
  fixture: scratchpad/cam/person.mp4
  bad_input: opening or closing editor requests a source, draws a hidden picture, or loses selected look
  expected: editor toggles with no acquisition; selected look and visibility are unchanged; guides/panel absent after close
  command: PROPOSED cd web && node scripts/camera-frames-runner.mjs T1
  threshold: 0 unexpected source starts; 0 hidden pixels
  owner: frontend-coder
- req: R2
  test: T2
  layer: contract
  fixture: fixed normalized geometry cases
  bad_input: off-centre drag, non-cover crop, stretched aspect, or center reset changing size
  expected: position/size and crop are independent; center changes x/y only; all dimensions remain in bounds and aspect is preserved
  command: PROPOSED cd web && npx vitest run src/camera/frameSettings.test.ts -t T2
  threshold: 100% cases; circle width equals height
  owner: frontend-coder
- req: R3
  test: T3
  layer: visual
  fixture: scratchpad/cam/person.mp4
  bad_input: rectangle, rounded/circle, and frameless cutout collapse to the same shape or add a bright rim
  expected: A/B/C read as distinct; edge softness leaves face sharp; no imposed line/glow
  command: PROPOSED cd web && node scripts/camera-frames-runner.mjs T3
  threshold: 3 distinct stills; 0 intentional outline pixels
  owner: user
- req: R4
  test: T4
  layer: browser
  fixture: scratchpad/cam/person.mp4
  bad_input: missing/all-zero or stale mask reveals room, or edge/softness values are ignored
  expected: Camera, Scene and Color modes are distinct; cutout is fail-closed; edge ±.09 and softness .01 visibly apply
  command: PROPOSED cd web && node scripts/camera-frames-runner.mjs T4
  threshold: 0 room pixels in cutout when mask unavailable; 8 Hz pair count recorded
  owner: frontend-coder
- req: R5
  test: T5
  layer: integration
  fixture: fixed localStorage records plus legacy five looks
  bad_input: malformed/unknown/nonfinite custom record or scene reload erases custom settings
  expected: safe Custom defaults are used; legacy looks remain immutable; valid Custom survives reload and reset does not enable picture
  command: PROPOSED cd web && npx vitest run src/camera/frameSettings.test.ts -t T5
  threshold: 100% malformed records rejected; 5 legacy choices retained
  owner: frontend-coder
- req: R6
  test: T6
  layer: browser
  fixture: scratchpad/cam/person.mp4
  bad_input: guides/panel enter captureStream, drag hits bars, or E/L/G/C/MIDI behavior changes
  expected: recording canvas contains stage only; handles are absent; transformed/letterboxed bars reject hits; existing controls remain functional
  command: PROPOSED cd web && node scripts/camera-frames-runner.mjs T6
  threshold: 0 DOM controls in recording; corner hit error <=1 CSS px
  owner: lead
- req: R7
  test: T7
  layer: manual
  fixture: scratchpad/cam/person.mp4
  bad_input: prototype uses device/restored source, multiple modes, or non-repeatable evidence
  expected: isolated S3 clip produces stills A–D with settings, timestamps, edge crops, mask cadence and frame time
  command: PROPOSED cd web && node scripts/camera-frames-runner.mjs T7 --s3
  threshold: 4 labelled stills; one explicit local file; no device acquisition
  owner: user
- req: R1,R5,C5
  test: T8
  layer: contract
  fixture: fixed complete revisions and closed light gate
  bad_input: Custom color then crop commit copies pending fields into an applied snapshot
  expected: applied record stays bit-for-bit frozen until k=0; newest complete revision wins; legacy-to-Custom resolves separately
  command: PROPOSED cd web && npx vitest run src/camera/overlay.test.ts -t T8
  threshold: 0 mixed revisions observed
  owner: frontend-coder
- req: R4,C3
  test: T9
  layer: integration
  fixture: person.mp4 with seven-frame delayed mask replies and reset replay
  bad_input: new RGB paired with old mask, wrong generation/epoch, or reply after reset
  expected: only exact frame-ID pairs publish atomically; stale replies are rejected; all-zero success is accepted; no raw fallback
  command: PROPOSED cd web && npx vitest run src/camera/overlay.test.ts -t T9
  threshold: 0 mismatched publications; expiry <=250 ms from arrival
  owner: frontend-coder
- req: R4,C2
  test: T10
  layer: integration
  fixture: contrasting colors, mask=.5, softness=.01, edge ±.09, striped pan
  bad_input: 8 Hz edits cause unbounded live changes or a stale ramp reopens at .49 s
  expected: DOM moves immediately; commits swap only through gated zero; veto charges once and next rise is >=.99 s
  command: PROPOSED cd web && node scripts/camera-frames-runner.mjs T10
  threshold: 0 starts during veto; no more than one charged veto per transition
  owner: frontend-coder
- req: R2,R6,C4
  test: T11
  layer: browser
  fixture: 1152x648 stage, narrow and letterboxed REC resize
  bad_input: guide rect lags fit transform or accepts pointer hits in inner bars
  expected: guide/input image rect is current after transform; corner error <=1 CSS px; bars are inert
  command: PROPOSED cd web && node scripts/camera-frames-runner.mjs T11 --record
  threshold: <=1 CSS px; 0 bar hits
  owner: lead
- req: R6,C1
  test: T12
  layer: integration
  fixture: camera source swap, worker stall, rapid edits, C/MIDI/E/L/G and scene changes
  bad_input: source loss exposes cached raw frame, lease leaks, or competing controls draw the overlay
  expected: emergency k=0 and fail-closed output; lease/VideoFrame companions disposed; suppression and shortcuts retain old behavior
  command: PROPOSED cd web && node scripts/camera-frames-runner.mjs T12
  threshold: 0 raw fallback frames; 0 undisposed companions; flash <=3 onsets/s
  owner: lead
- req: R1-R7,C1-C5
  test: T13
  layer: performance
  fixture: 60 s Chrome autopilot at 1.00x, default adaptive output
  bad_input: editor/overlay causes late frames, mask cadence collapse, or regression in pilot paths
  expected: stage remains playable and output/recording share one composite
  command: PROPOSED cd web && node scripts/camera-frames-runner.mjs T13 --duration 60
  threshold: 0 late frames; billed p95 <=5 ms; mask >=24 fps; pilot regressions pass
  owner: lead
- req: R1-R7
  test: T14
  layer: gates
  fixture: repository test suite
  bad_input: lint, type or existing tests fail after camera-frame integration
  expected: project gates complete successfully
  command: cd web && npm run lint && npm run typecheck && npm test
  threshold: exit code 0 for every command
  owner: lead
```

## §3 S3 priority and S5–S6 boundary
S3 priority is T7, then the creative portions of T1–T4 and C1/C3 evidence in T8–T10 using the explicit clip only. Do not claim device, persistence, recording, source swap, worker stress or hotkey lifecycle from S3. S5–S6 must execute T1–T6 and T8–T14, with T9–T12 as the safety-critical checks; T13 and T14 are lead-run gates. Unknowns are live mask quality and operator acceptance, covered only by the user's stills review and recorded evidence.

## §4 Coverage

| Coverage target | Matrix / plan mapping | Check and owner | Verdict |
|---|---|---|---|
| R1–R7 | T1–T7, T8–T14; plan acceptance mapping and S1.1–S3.1 | Every requirement has at least one matrix ID, a stated threshold, and a named owner; T7 remains user-owned creative review | COVERED |
| C1–C5 | T8–T12 plus A–D user review; plan skeptic and creative mappings | Each creative criterion has a visual or safety check and an explicit user-review boundary; C1/C5 also have lifecycle tests | COVERED |
| S1.1 Live publication and veto | T9, T10, T12, T14; Chrome CP1 | Frontend-coder owns contract/safety tests; lead owns Chrome and gates | COVERED |
| S2.1 Persisted Custom plate | T2, T5, T8, T10, T14; Chrome CP2 | Frontend-coder owns settings/revision tests; lead owns reload and gate evidence | COVERED |
| S2.2 Inspector and manipulation | T2, T6, T11, T14; Chrome CP2 | Frontend-coder owns drag/commit logic; lead owns resize, recording, and shortcut checks | COVERED |
| S3.1 Chrome evidence runner | T1–T7, T10–T14; plan S3.1 command and output contract | Frontend-coder supplies the runner; lead executes it and records evidence; user reviews A–D | COVERED |
| Gate and residual unknowns | T13–T14 plus S6/S7 user review | Lead runs repository/performance gates; hardware cadence, rig latency, and soak remain explicitly UNKNOWN | COVERED |

No actionable coverage gap was found. The plan maps every production step to a test owner and check, and maps R1–R7, C1–C5, and T1–T14 to matrix evidence or user review. Hardware and cadence claims remain S6 evidence, not S4 assumptions.
