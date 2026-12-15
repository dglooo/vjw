# Test matrix: global camera overlay, Variant B (stage compositor)

## TL;DR
- 31 tests: 16 unit (Vitest, fake clock, mock GL; T-GATE1 is the lint + typecheck + Vitest gate), 8 browser (headless harness, fake camera), 2 visual, 2 performance (reported, not gated), 3 manual (user's eye, git-order check, hardening line).
- The flash bound (I-OV1) is tested as a pure function (T-OV1, T-OV2, T-OV7b) and again on the real stage (H2 `overlay-8hz`, the N2 row over `exposure-8hz`, with a bypass control that must fail).
- Every negative control is in the bad_input column: a mutant that must fail. A test without one is not in this file.
- Open today: C12 debt line (`agents/hardening.md`, T-DOC1) does not carry the response text, so that row fails now.

## Freshness
2026-12-16 · source_commit 4101c47 (dev). `git diff --stat 13e742f HEAD -- web/` is empty: the code is the skeptic's recheck state. The overlay module does not exist yet (design only).
Read: `agents/STATE.md` HEAD (Camera overlay line, D2–D9, N1, N2); `agents/system-designer/design_camera_overlay_2026-12-16.md` TL;DR, Constraints, Terms, `_b`, `_c`, `_d`, `_f`, `_g`; `design_camera_overlay_2026-12-16_response.md` + `_response_b`, `_c`, `_d`, `_e`, `_f`, `_g`; `agents/architecture-skeptic/skeptic_camera_overlay_2026-12-16_recheck.md` + `_recheck_b` (PASS; open C12, N1, N2). Skipped `_e`, `_h`, `_i`, `_j` of the design as the brief says.
Not found at 4101c47: the brief's `scratchpad/gpu-engine/rows/` and `gate.sh` (the directory is absent; `scratchpad/` holds `fx_audio`, `preset-autopilot`, `vjw-ai`). Rows below name the H2 row ID. The lead confirms the runner path before the run. Existing Vitest files used as reference: `web/src/camera/users.test.ts`, `web/src/midi.test.ts`, `web/src/gl/post.test.ts`.

## §1 Strategy
- **Layers.** Pure logic first: `stepSwitch`, `plateUniforms`, `LOOKS`, persistence, key mapping (Vitest, fake clock stepped at 60 per s; `t` is real seconds, never the music clock, design `_response_c` rule 5). GL call order by a mock context (T-OFF1, T-FAIL1). Real stage behaviour in the headless browser with the fake camera (Chromium fake device; never the real camera). Pixels by eye and by a pixel probe (visual).
- **Probe colour.** A backdrop colour that no built-in scene uses (e.g. #ff00ff, chosen by the coder and recorded in the test). A sample is "probe present" when the pixel is within 8 of it per channel.
- **Fixtures.** No audio input in this epic (design `_d` Flash), so no `scratchpad/fx_audio/*.wav` fixture and no audio-discrimination, silence, double-hit or tempo cases. Scenes: built-in `exposure-8hz` (N2), one probe-free scene (cut and fade targets), one scene with a bright area. Camera: fake device only.
- **Clock and seed.** Vitest: fake clock, 60 steps per s, no randomness. Browser: real time; the H2 row sets its own press schedule (every 125 ms).
- **Flash.** Bound is structural: I-OV1 (≤ 3 ramps per 1 s window, 0.2 s ramps, ≥ 0.5 s apart). Test it on the pure function and on the stage. The app cap (WCAG 3 per closed s, `post.ts:16`) is the pass line on the stage.
- **Gates.** Lint + typecheck + Vitest on every commit. PIN 33/33 and H2 legacy with the overlay off = today's stage (Constraint 3).
- **No ms gates.** Frame time, TIME_ELAPSED and the mask latency are reported (memory: no-ms-gates). The system's "billed p95 ≤ 5 ms" gate is not applied to this epic: it was not in the brief, and the user rule says frame time is never a gate.
- **Not applicable:** audio A/B (binding r ≥ .80), frozen-pair bit-identity (no native gains a input), 60 s autopilot late-frame gate.
- **Manual (stays manual):** the look by eye (user's screenshot, D4 rows tuned on it); the C2 numbers are read by the lead, not gated.

## §2 Matrix
```yaml
- {req: "I-OV1", test: "T-OV1", layer: "unit", fixture: "none (fake clock 60/s)", bad_input: "16 presses at 0.125 s steps; mutant GAP 0.3 s or no GAP", expected: "per closed 1 s window <=3 runs with swing >=0.1; ramp starts >=0.5 s apart; each run 0->1 or 1->0; k ends at last press value", command: "cd web && npm test -- src/camera/overlay.test.ts", threshold: "<=3 runs per 1 s; GAP >=0.5 s (floor 0.39 s)", owner: "frontend-coder"}
- {req: "I-OV1", test: "T-OV2", layer: "unit", fixture: "none (fake clock)", bad_input: "editing, picture, pick (card/window) each flipped every 0.125 s, one at a time", expected: "same four assertions as T-OV1 hold for each input", command: "cd web && npm test -- src/camera/overlay.test.ts", threshold: "<=3 runs per 1 s; 0 failures", owner: "frontend-coder"}
- {req: "I-OV1", test: "T-OV7b", layer: "unit", fixture: "none (midi dispatch, fake clock)", bad_input: "8 pad hits per s for 5 s through the midi path, KeyC on a pad", expected: "ramp starts <=2 per s", command: "cd web && npm test -- src/camera/overlay.test.ts", threshold: "<=2 ramp starts/s", owner: "frontend-coder"}
- {req: "I-OV1", test: "T-OV8", layer: "unit", fixture: "none", bad_input: "pick flipped while k=1 (card to corner)", expected: "shown stays card until k=0, then takes pick", command: "cd web && npm test -- src/camera/overlay.test.ts", threshold: "0 look changes while k>0", owner: "frontend-coder"}
- {req: "I-OV1", test: "T-OV-8HZ", layer: "browser", fixture: "built-in exposure-8hz scene, stage ⚡ at its cap, fake camera, look window", bad_input: "same run with the ramp bypassed (k set in one frame); must FAIL", expected: "KeyC every 125 ms for 10 s; stage luma steps per s", command: "H2 runner row overlay-8hz (path TBC by lead)", threshold: "<=3 luma steps per s (flash cap)", owner: "lead"}
- {req: "I-OV1", test: "T-OV-KEYC", layer: "manual", fixture: "git history", bad_input: "KeyC added to KEYS in a commit before T-OV1 is green", expected: "KEYS gains KeyC only in or after the commit that adds T-OV1 green", command: "git log -S\"KeyC\" --oneline -- web/src/midi.ts", threshold: "0 commits before T-OV1 green", owner: "lead"}
- {req: "I-OV1 / C3", test: "T-OV3", layer: "unit", fixture: "none", bad_input: "picture false at k=1; picture true again; person off look with picture false", expected: "k reaches 0 and stays; then reaches 1; person off keeps k=1", command: "cd web && npm test -- src/camera/overlay.test.ts", threshold: "k=0 within 0.7 s (RAMP+GAP); 0 draws without picture", owner: "frontend-coder"}
- {req: "N1", test: "T-OV3b", layer: "unit", fixture: "none", bad_input: "picture flipped false at k=1 (Camera menu toggle)", expected: "picture gate in plateUniforms moves only with k; no same-step jump to 0", command: "cd web && npm test -- src/camera/overlay.test.ts", threshold: "0 instant jumps; ramp in k steps", owner: "frontend-coder"}
- {req: "C4", test: "T-OV4", layer: "unit", fixture: "real users.count() (web/src/camera/users.ts)", bad_input: "pick card, corner, card, cutout, then off; editing on with card", expected: "count <=1 at all times, 1 with card or cutout, 0 after off ramp, 0 while editing", command: "cd web && npm test -- src/camera/overlay.test.ts", threshold: "count max 1; 0 after k=0", owner: "frontend-coder"}
- {req: "survival / mask", test: "T-OV4b", layer: "unit", fixture: "mock scene Live teardown and prepare()", bad_input: "scene teardown while held; prepare() during held", expected: "mask user count stays 1; worker not retired", command: "cd web && npm test -- src/camera/overlay.test.ts", threshold: "count 1 across cut and prepare()", owner: "frontend-coder"}
- {req: "not drawn on E/G", test: "T-OV5a", layer: "unit", fixture: "none", bad_input: "editing true with overlay on", expected: "k reaches 0 within 0.7 s; held false; editing false brings k back to 1", command: "cd web && npm test -- src/camera/overlay.test.ts", threshold: "k=0 within 0.7 s", owner: "frontend-coder"}
- {req: "not drawn on E/G", test: "T-OV5d", layer: "browser", fixture: "fake camera, card, probe backdrop", bad_input: "overlay on, press G", expected: "no probe pixel on the stage 0.7 s after G opens", command: "H2 runner row overlay-G (path TBC by lead)", threshold: "0 probe px after 0.7 s", owner: "lead"}
- {req: "AI still fails closed", test: "T-OV5c", layer: "unit", fixture: "stubbed camOverlayDrawn", bad_input: "flag true for every frame; flag true for 2 frames then false", expected: "still() copies only in a frame where the flag is false; with the flag true for 3 s it answers no still", command: "cd web && npm test -- src/editor/Shader.test.ts", threshold: "0 copies while flag true", owner: "frontend-coder"}
- {req: "AI still fails closed", test: "T-OV5b", layer: "browser", fixture: "fake camera, card with probe backdrop, scene without probe", bad_input: "open G, call still at once, then scene.put with a still", expected: "neither PNG holds a probe pixel", command: "H2 AI still row (T-OV5b; path TBC by lead)", threshold: "0 probe px in both PNGs", owner: "lead"}
- {req: "overlay off = today", test: "T-OFF1", layer: "unit", fixture: "mock GL context", bad_input: "a slot branch that adds a bind or changes the off-path call order", expected: "render() with slot null issues the GL call log captured at 4101c47 before the edit", command: "cd web && npm test -- src/gl/engine.test.ts", threshold: "0 differing calls", owner: "frontend-coder"}
- {req: "overlay off = today", test: "T-PIN1", layer: "browser", fixture: "PIN run, H2 legacy scenes, overlay off", bad_input: "a build with the overlay code and the switch off", expected: "PIN 33/33; H2 legacy exit 0", command: "PIN + H2 legacy runner (path TBC by lead)", threshold: "33/33; exit 0", owner: "lead"}
- {req: "persistence", test: "T-PER1", layer: "unit", fixture: "localStorage stub", bad_input: "unset; vjw.camOverlay 1; vjw.camLook nope; vjw.camLook card", expected: "off by default; on after reload; unknown look falls back to first LOOKS row; card kept", command: "cd web && npm test -- src/camera/overlay.test.ts", threshold: "4/4 assertions", owner: "frontend-coder"}
- {req: "KeyC + MIDI", test: "T-OV7", layer: "unit", fixture: "none", bad_input: "stored mapping {kind:key, code:KeyC} when KeyC is in KEYS", expected: "mappingsOf keeps it", command: "cd web && npm test -- src/midi.test.ts", threshold: "1 mapping kept", owner: "frontend-coder"}
- {req: "shader compile", test: "T-FAIL1", layer: "unit", fixture: "mock program() returns null", bad_input: "failed link at import", expected: "slot stays null; camOverlayDrawn false; GL log equals T-OFF1", command: "cd web && npm test -- src/camera/overlay.test.ts", threshold: "0 slot sets", owner: "frontend-coder"}
- {req: "shader compile", test: "T-FAIL1b", layer: "browser", fixture: "broken FS injected once (dev check, not committed)", bad_input: "overlay on with the broken FS", expected: "stage keeps drawing (luma changes over 2 s)", command: "H2 runner row overlay-fail (path TBC by lead)", threshold: "luma changes in >=1 sample per s", owner: "lead"}
- {req: "C8 finite", test: "T-OV6", layer: "unit", fixture: "LOOKS rows x k 0,.5,1 x camera on/off", bad_input: "zero-size frame; NaN from a row", expected: "every uniform finite", command: "cd web && npm test -- src/camera/overlay.test.ts", threshold: "0 non-finite values", owner: "frontend-coder"}
- {req: "REC", test: "T-REC1", layer: "browser", fixture: "fake camera, probe backdrop, REC 5 s", bad_input: "REC with overlay off (negative control)", expected: "recorded file holds probe pixels in the overlay-on run; none in the control", command: "H2 REC row (path TBC by lead)", threshold: ">=90 % of sampled frames with probe; control 0 %", owner: "lead"}
- {req: "survival", test: "T-SURV1", layer: "browser", fixture: "probe backdrop card, scene cut, fade, prepare()", bad_input: "mutant that clears the slot on scene change; must FAIL", expected: "probe present in every sampled frame after k=1 settles", command: "H2 runner row overlay-survive (path TBC by lead)", threshold: "100 % of frames after 0.7 s", owner: "lead"}
- {req: "GPU context loss", test: "T-CTX1", layer: "browser", fixture: "fake camera, forced WEBGL_lose_context", bad_input: "context loss with overlay on", expected: "page reloads; overlay on again with the same look from vjw.camOverlay / vjw.camLook", command: "H2 runner row overlay-ctx (path TBC by lead)", threshold: "plate visible within 2 s of reload", owner: "lead"}
- {req: "C9", test: "T-VIS1", layer: "visual", fixture: "fake camera, card + popout, probe scene", bad_input: "picture colour outside the plate (streak)", expected: "no picture-colour px outside the plate (2 px margin)", command: "H2 still row overlay-still (path TBC by lead)", threshold: "0 px outside plate", owner: "lead"}
- {req: "layouts", test: "T-VIS2", layer: "visual", fixture: "fake camera, probe scene, rows corner card window half cutout", bad_input: "a row whose plate centre differs from its LOOKS numbers", expected: "plate edges match the row numbers", command: "H2 still row overlay-rows (path TBC by lead)", threshold: "<=2 px per edge", owner: "lead"}
- {req: "C2 (reported)", test: "T-COST1", layer: "performance", fixture: "M4 Light, card on vs off, 3 heaviest non-camera scenes, 60 s each", bad_input: "report missing any of the 3 numbers", expected: "late frames per 60 s; TIME_ELAPSED camTick GL; TIME_ELAPSED plate pass", command: "coder run, lead reads the report", threshold: "reported, not gated; missing number = UNKNOWN", owner: "frontend-coder"}
- {req: "C10 (reported)", test: "T-G1", layer: "performance", fixture: "fake camera, press to first mask", bad_input: "cold start after editor visit or camera return", expected: "press to first frame with mask mean >= 50 % of settled mean", command: "H2 runner row overlay-g1 (path TBC by lead)", threshold: "reported (decides D7); not gated", owner: "lead"}
- {req: "gates", test: "T-GATE1", layer: "unit", fixture: "whole web tree", bad_input: "any lint, type or test failure", expected: "all three exit 0", command: "cd web && npm run lint && npm run typecheck && npm test", threshold: "exit 0; 0 failing tests", owner: "lead"}
- {req: "C12 debt", test: "T-DOC1", layer: "manual", fixture: "agents/hardening.md", bad_input: "current C12 line: no 'one quarter', no 'look half' (fails today)", expected: "a line with 6 Hz, one quarter and look half", command: "grep -n \"camera overlay C12\" agents/hardening.md", threshold: "1 line with all 3 terms", owner: "lead"}
- {req: "by eye", test: "T-USER1", layer: "manual", fixture: "a track from tracks/ (not committed), after the screenshot", bad_input: "a row the user rejects", expected: "user ok or not ok per row (corner, card, window, half, cutout) and for the picture on the stage", command: "user looks in the app", threshold: "ok per row", owner: "user"}
```

## §3 Requirement map
| requirement | tests | layer |
|---|---|---|
| I-OV1 rate rule | T-OV1, T-OV2, T-OV7b, T-OV8, T-OV-8HZ, T-OV-KEYC | unit, browser, manual |
| survival across cut / fade / prepare() | T-OV4b, T-SURV1 | unit, browser |
| worker lifetime, one mask handle | T-OV4, T-OV4b | unit |
| look change only at k = 0 | T-OV8 | unit |
| no picture: ramp out and back | T-OV3 | unit |
| not drawn on E / G | T-OV5a, T-OV5d | unit, browser |
| AI still fails closed | T-OV5c, T-OV5b | unit, browser |
| REC includes the overlay | T-REC1 | browser |
| overlay off = today's stage | T-OFF1, T-PIN1 | unit, browser |
| persistence vjw.camOverlay / vjw.camLook | T-PER1 | unit |
| KeyC + MIDI pad after I-OV1 | T-OV7, T-OV7b, T-OV-KEYC | unit, manual |
| N1 (picture hide through k only) | T-OV3b | unit |
| N2 (stage sum, overlay-8hz over exposure-8hz) | T-OV-8HZ | browser |
| C2 measurement | T-COST1 | performance, reported, not gated |
| G1 cold start (D7) | T-G1 | performance, reported, not gated |
| C12 (debt line) | T-DOC1 | manual |
| look by eye | T-USER1 | manual (user) |
| shader compile, GPU context loss | T-FAIL1, T-FAIL1b, T-CTX1 | unit, browser |
| C8, C9 | T-OV6, T-VIS1 | unit, visual |

Count by layer (grep-checked on §2): unit 16 (T-OV1, T-OV2, T-OV3, T-OV3b, T-OV4, T-OV4b, T-OV5a, T-OV5c, T-OV6, T-OV7, T-OV7b, T-OV8, T-OFF1, T-PER1, T-FAIL1, T-GATE1); browser 8 (T-OV-8HZ, T-OV5d, T-OV5b, T-PIN1, T-REC1, T-SURV1, T-CTX1, T-FAIL1b); visual 2 (T-VIS1, T-VIS2); performance 2 (T-COST1, T-G1); manual 3 (T-OV-KEYC, T-DOC1, T-USER1). Total 31.

Note on test IDs: T-OV1…T-OV7 keep the design's proposed IDs (`_response_d`, `_response_e`, `_response_f`). The coder may rename them; the planner maps by the requirement column.
