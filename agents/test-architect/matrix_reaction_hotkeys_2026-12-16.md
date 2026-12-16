# Test matrix — live reaction hotkeys + MIDI (Variant A rev 2)

## TL;DR
- Layers: 55 entries = 30 unit, 7 contract, 15 browser (3 measurements, 3 regression rows, 1 deferred), 3 manual; counts in §3.
- Hard rows: `react-8hz`, `react-8hz-sum`, `react-8hz-level` (conditional on M-RG5), `react-reach`, `analyser-8hz`, `react-keys`, `pin`. Each names its scene and its `--control` mutant. A `--control` must exit 0 (caught). Meter G judges every control.
- N1–N5 (skeptic recheck, binding) map to tests or to a named plan rule (§3). The designer's response to N1–N5 is not in the tree, so the N-mapping is a proposal the lead must confirm.
- Blocking gaps before the first run (§4): S0 runner step not yet written; `?debug` hooks (`__reactions`, `sw.started`) absent; stereo fixture `scratchpad/ed/dnb174-arr-stereo.wav` MISSING; scene ids for `react-reach` and `analyser-8hz` come from S0.
- Frame time is reported in row JSON, never gated (brief and no-ms-gates rule). The generic project gates "billed p95 ≤ 5 ms" and "0 late frames at 1.00× in 60 s" are NOT applied here; lead to confirm.

## Freshness
- 2026-12-16, test-architect, matrix mode. Source commit `7eaf099` (branch `dev`).
- Read: `thoughts/spec_reaction_hotkeys.md` (R1–R7); `STATE.md` HEAD line "LEAD PICK 2026-12-16: Variant A rev 2" (D13, D14, D15 yes; D4, D11 in; D12 dropped; GAP .5 s; N1–N5 binding); design `design_reaction_hotkeys_2026-12-16_g.md` (rev 1 IDs) and `_response_c/_d/_f/_g/_h/_i/_j/_k/_l/_m`; skeptic `skeptic_reaction_hotkeys_2026-12-16_recheck_b.md` (N1–N5); runner `web/scripts/overlay-runner.mjs` (`ROWS` at :1521, `steps` at :42, `press` at :311, `selftest` at :323); tests `web/src/camera/overlay.test.ts`, `web/src/midi.test.ts:165`, `web/src/audio/donor.test.ts:457`, `web/src/gl/post.test.ts`, `web/src/ui/bar.test.ts`, `web/src/camera/points.test.ts`.
- **Amended 2026-12-16 by S4 coverage §5 A–H** (`coverage_reaction_hotkeys_2026-12-16.md`), binding through plan part `_s`: where a line here and §5 disagree, §5 wins.
- Not yet existing (to be created by the coder): `web/src/reactions.ts`, `web/src/lightGate.ts` and their tests. Existing `tests` named here are verified by grep at this commit.

## §1 Strategy
- **Layers.** Unit (Vitest): the real `stepSwitch`, `points.tick`, `reactions.tick`, `turn()`, `boundStep`, `mixStep`, `flashGate`, `frame()`, `createMix()`; no mock of the shared gate. Contract: the `REACT` and `KEYS` tables pinned against design §B1 and against `SYN`. Browser: overlay-runner rows on the dev server, headless Chrome, fake camera, audio fixture, `press()` (`overlay-runner.mjs:311`). Manual: user checks (real pad, own keyboard, learn list layout).
- **Meters.** L = luma steps, `maxSteps` (`steps()`, :42–62, threshold STEP 0.1), ≤ 3 in any closed 1 s window: the R2 words. G = exact run starts: reactions `Ramp.at` via `__reactions` under `?debug`; overlay `sw.started` via the exposed field under `?debug` (N1, not inferred from slot flips); commits via `__settings.get().analyser` change; vs2 mix via `__src.donorMix`. G judges every `--control`; L is reported under a control.
- **Clock and seeds.** Unit: fake clock at 60 fps (1/60 s steps); random presses use fixed seeds written in each test (no `Math.random`). Browser: real time, `press()` at the row's interval.
- **Fixtures.** Browser audio: `scratchpad/fx_audio/dnb174-arr.wav` (mono, the runner WAV constant). Stereo: `scratchpad/ed/dnb174-arr-stereo.wav` is MISSING (scratchpad is disposable). Rows that switch to a vs3 scene use the stereo file, rebuilt before the first run; without it they are BLOCKED. ⚠️ Assumption, needs confirmation: vs3 hears both channels, so the stereo file is needed there. Unit tests use synthetic inputs (no fixture).
- **Gate semantics.** Hard row: PASS only, runner exit 0. `--control`: exit 0 = mutant caught (runner rule, :8). BLOCKED (2) and UNKNOWN (3) never count as PASS. A missing mutant from-text is BLOCKED, never PASS.
- **Frame time.** Reported in each row's JSON, never a gate.
- **Not applicable this epic (reason).** Kick, snare and hat discrimination, silence, tempo change, break and drop: no detector or analyser change; the reactions read existing levels. Binding r ≥ .80 on both fixtures: no detector change. Shader compile and GPU context loss: no new GL resource (F-OFF touches only the flash state in `gl/post.ts`). Billed p95 and late-frame gates: frame time reported only (see TL;DR).
- **Applicable from SDLC §3 Stage 2.** Double hits: T-RK2, T-RK2c. Press-to-start bound: T-LG1, T-LG2c. Scene lifecycle: T-OFF1 (Off return), T-RK3 (reset), `react-reach` (scene classes). Flash ≤ 3 onsets per 1 s: T-RK2d, `react-8hz-sum`, meter L.
- **What stays manual.** No stills (non-visual Tier 3, no S7 stills). User: M-RK1 (real pad), M-RK2 (own keyboard, Chrome bindings), M-RK3 (learn list layout, 19 buttons).

## §2 Matrix

Each entry: `req` (acceptance ID or N-rule), `test` ID, `layer`, `fixture`, `bad_input` (the known-bad input it must fail on), `expected`, `command` (run from the repo root), `threshold`, `owner` (who writes it; the lead runs it). Thresholds marked ⚠️ are test-architect proposals, not design facts.

```yaml
# R1: the reaction reaches its source on every analyser
- req: R1
  test: T-RK1
  layer: unit
  fixture: none (synthetic Sources, fake clock)
  bad_input: 'a REACT row that also zeroes an id of another reaction; apply() that creates a key absent from the settings object (Object.hasOwn guard removed)'
  expected: 'at g 0 the row ids and fields read 0; every other id bit-equal; no new key appears'
  command: cd web && npx vitest run src/reactions.test.ts
  threshold: '0 differing ids; 0 new keys (exact equality)'
  owner: frontend-coder
- req: R1
  test: T-RK1e
  layer: unit
  fixture: none (real boundStep, donorChain, hear(), signal())
  bad_input: 'a vs3 funnel that skips the mute: hear() or signal() reads the raw level at g 0'
  expected: 'boundStep and donorChain at w 0, 0.5 and 1 give the minimum at g 0 and a value that never rises as g falls; signal() at g 0 gives the muted level 0'
  command: cd web && npx vitest run src/reactions.test.ts
  threshold: 'bit-equal at g 0; non-increasing over g in steps of 0.01'
  owner: frontend-coder
- req: R1
  test: T-RK1m
  layer: unit
  fixture: none (real createMix())
  bad_input: 'a reaction that writes val (lead changes val), or the milk-sync share left out so kick does not reach val[0]'
  expected: 'after apply at kick g 0, val[0] falls by HIT times the kick level; bass and snare likewise; the lead key changes no val'
  command: cd web && npx vitest run src/reactions.test.ts
  threshold: '|delta val - HIT x level| ≤ 1e-6 for kick, bass, snare; delta val = 0 for lead'
  owner: frontend-coder
- req: R1
  test: T-RK12
  layer: unit
  fixture: none (synthetic FrameInput)
  bad_input: 'frame() that copies the frame at rest; or the bass key that scales mid and treb'
  expected: 'at g(bass) 0: level.bass and att.bass read 0; mid and treb bit-equal; lead likewise for mid and treb; at rest frame() returns f itself; bands and onsets keep their reference'
  command: cd web && npx vitest run src/reactions.test.ts
  threshold: 'bit-equal values; reference equality (===) for f at rest, bands and onsets'
  owner: frontend-coder
- req: R1
  test: T-RK12e
  layer: unit
  fixture: none (real tunnel uniform builder, scenes/tunnel.ts:81-82)
  bad_input: 'tunnel uniforms built from the unscaled frame'
  expected: 'uBass 0 from the scaled frame at g(bass) 0'
  command: cd web && npx vitest run src/reactions.test.ts
  threshold: 'uBass === 0. If the builder does not import in Vitest: the row react-reach carries the tunnel built-in instead (§4 gap G3)'
  owner: frontend-coder
- req: R1
  test: react-reach
  layer: browser
  fixture: 'scratchpad/ed/dnb174-arr-stereo.wav (MISSING, rebuild first); scenes: S0 picks one ours built-in, one SYN built-in run in vs2, one vs3 built-in run in vs3 (ids from RG7 and RG9, written to the row JSON)'
  bad_input: 'control: the reaction mute factor removed from the served vs3 funnel (from-text set in S0; a missing from-text is BLOCKED)'
  expected: 'after a Digit1 hold of 1 s the probe input reaches its minimum on all three scene classes; the --control must make the probe check fail'
  command: cd web && node scripts/overlay-runner.mjs react-reach  (then, node scripts/overlay-runner.mjs react-reach --control)
  threshold: '⚠️ probe value ≤ input minimum + 0.02 on 3 of 3 scene classes; control exit 0'
  owner: frontend-coder
# R2: the luma steps stay ≤ 3 per 1 s under 8 presses per 1 s; I-RK1 and the shared gate I-LG1
- req: R2
  test: T-RK2
  layer: unit
  fixture: none (fake clock 60 fps)
  bad_input: 'a reaction without its gate: RAMP 0 or a fresh gate per press'
  expected: 'Digit1 every 125 ms for 10 s: opposite-sense starts ≥ GAP apart; ≤ 2 starts in any closed 1 s; each ramp whole and monotone'
  command: cd web && npx vitest run src/reactions.test.ts
  threshold: 'gap ≥ 0.39 s (floor, GAP is 0.5 s by D9); ≤ 2 starts per 1 s; 0 non-monotone samples'
  owner: frontend-coder
- req: R2
  test: T-RK2b
  layer: unit
  fixture: none (seeded random presses, seeds 1–20 written in the test)
  bad_input: 'a rule that lets a rise start before a waiting fall in the same opening'
  expected: 'one kind per opening; falls first when both wait; no two kinds start in one frame'
  command: cd web && npx vitest run src/reactions.test.ts
  threshold: '0 violations over 20 seeds × 60 s on all 8 keys'
  owner: frontend-coder
- req: R2
  test: T-RK2c
  layer: unit
  fixture: none (fake clock 60 fps, both frame orders)
  bad_input: 'the chord rule restored (rev 1 D12): two keys start in two frames and swing y four times'
  expected: '(a) two toggles in one frame start in that frame; (b) a toggle one frame after a start waits ≥ GAP; (c) in both frame orders maxSteps on y ≤ 3'
  command: cd web && npx vitest run src/reactions.test.ts
  threshold: '(a) same frame; (b) wait ≥ 0.5 s; (c) maxSteps ≤ 3 (the chord mutant reads 4)'
  owner: frontend-coder
- req: R2
  test: T-RK2d
  layer: unit
  fixture: none (real flashGate in gl/post.ts, held source)
  bad_input: 'a held ⚡ source that counts an onset every frame; a flashGate without its per-second limit'
  expected: '≤ 3 counted onsets in any closed 1 s window for a reaction-held source'
  command: cd web && npx vitest run src/gl/post.test.ts
  threshold: '≤ 3 onsets per closed 1 s (the app-wide flash limit ≤ 3/s)'
  owner: frontend-coder
- req: R2
  test: T-LG1
  layer: unit
  fixture: none (real stepSwitch, points.tick, reactions.tick on ONE LightGate record; 60 s at 60 fps; seeded wants on all three)
  bad_input: 'one module called without the record; gate.last not written by one module; random frames up to 0.5 s long (N2 variant, seeds written in the test)'
  expected: 'no two run starts < 0.5 s apart; no 4 starts within 1.16 s; no two features start in one frame; every module GAP ≥ 0.39'
  command: cd web && npx vitest run src/lightGate.test.ts
  threshold: '0 violations over 60 s'
  owner: frontend-coder
- req: R2
  test: T-LG2
  layer: unit
  fixture: none (real mixStep, one vs2 switch at t)
  bad_input: 'the mix line of rule 3 removed (the gate does not wait for the vs2 mix)'
  expected: 'no start before 0.3 s after the mix rests; last never falls'
  command: cd web && npx vitest run src/lightGate.test.ts
  threshold: '0 starts in [mix rest, mix rest + 0.3 s); last monotone non-decreasing'
  owner: frontend-coder
- req: N2
  test: T-LG2b
  layer: unit
  fixture: none (real app frame order, rule 3 then turn(); one 0.35 s frame inside the vs2 move)
  bad_input: 'rule 3 applied after turn() (one long frame opens the gate during the move)'
  expected: 'no start before the mix rests; rule 3 is applied on the target in force before turn() runs'
  command: cd web && npx vitest run src/lightGate.test.ts
  threshold: '0 starts before mix rest; 0 starts during a move (G3)'
  owner: frontend-coder
- req: N4
  test: T-LG2c
  layer: unit
  fixture: none (vs2 switch at t, KeyC want at t + 0.2 s)
  bad_input: 'a lever built without M-RG6 (the mix line dropped) that starts the overlay during the move; or a wait longer than the documented bound'
  expected: 'overlay start in [mix rest + 0.3 s, press + 2.4 s]; the documented wait ≈ 2.3 s is pinned, not claimed as a target'
  command: cd web && npx vitest run src/lightGate.test.ts
  threshold: '⚠️ start ≤ press + 2.4 s; start ≥ mix rest + 0.3 s'
  owner: frontend-coder
- req: R2
  test: T-LG3
  layer: unit
  fixture: none (turn() alone, two steps that want at every opening)
  bad_input: 'turn() that always runs the steps in code order'
  expected: 'the two steps alternate at every opening; a step that wants once waits ≤ 2 × GAP'
  command: cd web && npx vitest run src/lightGate.test.ts
  threshold: 'strict alternation; wait ≤ 1.0 s'
  owner: frontend-coder
- req: N3
  test: T-LG3b
  layer: unit
  fixture: none (turn() called with a NEW two-step array every frame, as the app's call site may do)
  bad_input: 'a per-frame array literal that resets the order: the reactions step first at every opening'
  expected: 'Digit1 every 0.5 s and KeyC pressed once: the overlay starts ≤ 1.0 s after its press; alternation holds with a new array each frame'
  command: cd web && npx vitest run src/lightGate.test.ts
  threshold: '≤ 1.0 s wait for the overlay (2 × GAP)'
  owner: frontend-coder
- req: R2
  test: T-LG4
  layer: unit
  fixture: none (points.tick and a key feature on one record)
  bad_input: 'points that do not yield (YIELD 0.05 s missing): a flickering hand takes every opening'
  expected: 'points start < GAP + YIELD (0.55 s) after last; a waiting key feature wins the opening over points'
  command: cd web && npx vitest run src/lightGate.test.ts
  threshold: '< 0.55 s; key feature wins 100 % of contested openings'
  owner: frontend-coder
- req: N1
  test: T-MG1
  layer: unit
  fixture: none (pure meter functions in overlay-runner.mjs, selftest row)
  bad_input: 'meter G inferring the overlay start from slot flips with a 1/60 s tolerance: overlay rise at 0, reaction at 0.5 s, one 80 ms frame after the rise'
  expected: 'with exact sw.started times G1 PASSES (gap 0.5 s); the same series read from flips with a 1/60 s tolerance FAILS: the test proves why exact times are needed'
  command: cd web && node scripts/overlay-runner.mjs selftest
  threshold: 'exact times to 1e-9 s; G1 PASS on exact; the flip-based mutant FAILs'
  owner: frontend-coder
- req: R2
  test: react-8hz
  layer: browser
  fixture: 'scratchpad/fx_audio/dnb174-arr.wav; scene builtin:cosmic-portal-hdr on the exposure-8hz stage (exposure jumps 0.25 to 4 every 125 ms); Digit1 every 125 ms for 10 s'
  bad_input: 'control: RAMP and GAP near 0 in reactions.ts (from-text in the served file, the same pattern as OV_MUTANT; a missing from-text is BLOCKED)'
  expected: 'meter L and G PASS on the real code; with the control, meter G catches the extra starts (exit 0); meter L under the control is reported, not judged'
  command: cd web && node scripts/overlay-runner.mjs react-8hz  (then, node scripts/overlay-runner.mjs react-8hz --control)
  threshold: 'L: maxSteps ≤ 3 in 3 of 3 runs; G1: start gap ≥ 0.499 s (float slack only, exact times); G2: ≤ 3 starts in 1.16 s; G3: no start while donorMix moves or within 0.3 s after rest; reached: ≥ 1 start per 1 s'
  owner: frontend-coder
- req: R2
  test: react-8hz-sum
  layer: browser
  fixture: 'scratchpad/fx_audio/dnb174-arr.wav; scene builtin:cosmic-portal-hdr, exposure-8hz stage, overlay look window, backdrop WHITE; KeyC every 250 ms and Digit1 every 250 ms offset 125 ms (8 presses per 1 s, 10 s)'
  bad_input: 'control: each feature on a private gate (the overlay reads its own started again, not the shared record)'
  expected: 'meter L and G PASS on the real code; the overlay start read from exposed sw.started (N1); with the control meter G catches it (exit 0); expected starts ≈ 1.6 runs per 1 s (0.8 per feature)'
  command: cd web && node scripts/overlay-runner.mjs react-8hz-sum  (then, node scripts/overlay-runner.mjs react-8hz-sum --control)
  threshold: 'L: maxSteps ≤ 3 in 3 of 3 runs; G1, G2, G3 as react-8hz; reached: each feature starts ≥ 1 run per 2 s; JSON field overlaySource = started'
  owner: frontend-coder
- req: R2
  test: react-8hz-level
  layer: browser
  fixture: 'scratchpad/fx_audio/dnb174-arr.wav; the scene that M-RG5 picks (first candidate builtin own/flythrough, builtin.ts:123, RG7); Digit2 every 125 ms for 10 s'
  bad_input: 'control: RAMP and GAP near 0 in reactions.ts, so the stage luma follows the press rate (a luma control: meter L, the link B4 does not cover)'
  expected: 'PASS only when M-RG5 found such a scene; the gate holds the stage at ≤ 3 steps; with the control L > 3 (exit 0)'
  command: cd web && node scripts/overlay-runner.mjs react-8hz-level  (then, node scripts/overlay-runner.mjs react-8hz-level --control)
  threshold: '⚠️ L: maxSteps ≤ 3 in 3 of 3 runs; control: maxSteps ≥ 4 in at least 1 of 3 runs. No scene found = no row; the lead records the table and claims nothing'
  owner: frontend-coder
- req: R2
  test: react-4pad
  layer: browser
  fixture: 'scratchpad/fx_audio/dnb174-arr.wav; exposure-8hz stage; Digit1, Digit2, Digit3, Digit4 together'
  bad_input: 'none: a reported row (no gate, no control by rule)'
  expected: 'reported: maxSteps on L, starts on G; no verdict'
  command: cd web && node scripts/overlay-runner.mjs react-4pad
  threshold: 'report only (frame time and steps in JSON)'
  owner: frontend-coder
- req: R2
  test: T-OFF1
  layer: unit
  fixture: none (gl/post.ts flash state; RED first, SDLC §6)
  bad_input: 'Off that leaves flash.prev set (F-OFF): a held ⚡ source returns with no counted onset'
  expected: 'after Off a held source returns only through a counted onset; the RED run fails on the current code before the fix'
  command: cd web && npx vitest run src/gl/post.test.ts
  threshold: '0 uncounted returns; RED recorded (exit 1 before the fix, 0 after)'
  owner: frontend-coder
# R3: the default key brings all four back as ramps
- req: R3
  test: T-RK3
  layer: unit
  fixture: none (fake clock)
  bad_input: 'reset that starts a fall; or four rises that start from four openings'
  expected: 'four muted reactions: four whole rises from one opening; reset never starts a fall'
  command: cd web && npx vitest run src/reactions.test.ts
  threshold: '4 rises in one frame; 0 falls'
  owner: frontend-coder

# R4: each analyser key selects its analyser; vs2 still crossfades
- req: R4
  test: T-RK4
  layer: unit
  fixture: none (pick → gate → settings.patch)
  bad_input: 'a pick that ignores the gate; a pick that ignores the last pick (first pick wins)'
  expected: 'the last pick wins; ≤ 2 commits per 1 s; the analyser in force spends no opening'
  command: cd web && npx vitest run src/reactions.test.ts
  threshold: 'winner = last pick (exact); ≤ 2 commits per closed 1 s'
  owner: frontend-coder
- req: R4
  test: T-RK4b
  layer: unit
  fixture: none (real toggleAnalysis, audio/settings.ts:127)
  bad_input: 'key A that toggles against the stored analyser, not the pending pick (C10)'
  expected: 'three cases with the gate closed: (1) ours in force, A at 0 and 0.1 s: no commit; (2) ours in force, A once: Off commits at the opening; (3) Off in force, resume vs2, A at 0 and 0.1 s: no commit'
  command: cd web && npx vitest run src/reactions.test.ts
  threshold: 'commit counts exactly 0, 1, 0'
  owner: frontend-coder
- req: R4
  test: PA2
  layer: unit
  fixture: none (existing test, unedited)
  bad_input: 'a mixStep change that alters the 2 s crossfade (the rule of R4 says vs2 still crosses)'
  expected: 'mixStep goes 0 to 1 in 2.0 s at 60 fps; a re-toggle at 0.3 s turns there; the value stays in [0, 1]'
  command: cd web && npx vitest run src/audio/donor.test.ts
  threshold: 'existing PA2 passes with no edit to the test (git diff empty)'
  owner: lead
- req: R4
  test: analyser-8hz
  layer: browser
  fixture: 'scratchpad/ed/dnb174-arr-stereo.wav (MISSING, rebuild first); the vs3 built-in with the largest sw in M-RG1 (RG9); Digit8 and Digit0 alternating every 125 ms; second pattern Digit8 and Digit9 (meter G3 only)'
  bad_input: 'control: the commit gate bypassed (pick written to settings.patch with no gate; from-text set in S0, a missing from-text is BLOCKED)'
  expected: 'PASS on the real code: L and G as react-8hz; with the control meter G catches a commit that starts inside the gap or during a mix move (exit 0)'
  command: cd web && node scripts/overlay-runner.mjs analyser-8hz  (then, node scripts/overlay-runner.mjs analyser-8hz --control)
  threshold: 'L: maxSteps ≤ 3 in 3 of 3 runs; G1: commit gap ≥ 0.499 s; G3: no start while donorMix moves, none within 0.3 s after rest'
  owner: frontend-coder
- req: R4
  test: react-keys
  layer: browser
  fixture: 'scratchpad/fx_audio/dnb174-arr.wav; scene builtin:cosmic-portal-hdr; each of the 8 keys once; then Digit1 pressed while the editor is open (editing)'
  bad_input: 'control: the editing term removed from the reactions tick, so Digit1 on the editor screen changes state (rule 6)'
  expected: 'each of the 8 keys sets its state: Digit1–4 toggle their reaction; Digit8, Digit9, Digit0 pick the analyser; Backquote brings all four back (R3); Digit1 on the editor changes no state; the control makes that check fail'
  command: cd web && node scripts/overlay-runner.mjs react-keys  (then, node scripts/overlay-runner.mjs react-keys --control)
  threshold: '8 of 8 keys set state; 0 state changes on the editor; control exit 0'
  owner: frontend-coder
- req: R4
  test: T-RK10
  layer: unit
  fixture: none (fake clock)
  bad_input: 'editing that does not raise a muted reaction (rule 6 missing)'
  expected: 'while editing every muted reaction reads on (value 1); it returns to its muted value after editing ends'
  command: cd web && npx vitest run src/reactions.test.ts
  threshold: 'value = 1 for every muted reaction while editing; return within RAMP (0.2 s) after'
  owner: frontend-coder
- req: R4
  test: M-RG1
  layer: browser
  fixture: 'scratchpad/fx_audio/dnb174-arr.wav; every vs3 built-in (RG9 list, read in S0); __settings.patch({ analyser }) alternates ours and vs3 every 0.5 s for 10 s'
  bad_input: 'none: a measurement, report only'
  expected: 'per scene: own (maxSteps, no switch), sw (maxSteps with switch), n (swings ≥ 0.10 per switch); the table in design _j decides the change (no code gate)'
  command: cd web && node scripts/overlay-runner.mjs m-rg1 (new S0 row; exit code and JSON under scratchpad/overlay-runner/)
  threshold: 'report only; decision table of design _j: sw ≤ 3 everywhere = no change; else the 0.8 s commit hold'
  owner: lead
# R5: every new key is in the MIDI learn list and a learned pad acts like the key
- req: R5
  test: T-RK5
  layer: contract
  fixture: none (midi.ts KEYS; pattern of T-OV7 at web/src/midi.test.ts:165)
  bad_input: 'a KEYS entry missing for one of the 8 codes; mappingsOf dropping a new code; a pad mapped to a code that does not call key(code)'
  expected: 'each of the 8 codes is in KEYS; mappingsOf keeps each; a pad mapped to each code calls key(code) once'
  command: cd web && npx vitest run src/midi.test.ts
  threshold: '8 of 8 codes in KEYS; 8 of 8 kept; 8 of 8 calls'
  owner: frontend-coder
- req: R5
  test: T-RK5b
  layer: contract
  fixture: none (KEYS label and count, ui/Midi.tsx:97-103 for the layout in M-RK3)
  bad_input: 'label other than "lead (mids + highs) on/off" (C4); a learn list of 11 buttons (the 8 keys not added)'
  expected: 'the lead label is exactly lead (mids + highs) on/off; KEYS holds 19 buttons (11 + 8)'
  command: cd web && npx vitest run src/midi.test.ts
  threshold: 'label string equal (exact); count = 19'
  owner: frontend-coder
- req: R5
  test: M-RK1
  layer: manual
  fixture: 'the user’s USB pad (not a fixture); audio: the user’s own track in tracks/ (never committed)'
  bad_input: 'none (the real pad is the check): a pad that learns to another key, or a one-beat mute at 174 BPM that returns late'
  expected: 'a real pad learns the kick reaction and toggles it; by ear, a one-beat mute at 174 BPM returns within the GAP; the answer decides the GAP 0.4 lever (C7, M-RK1)'
  command: user, in the app at http://localhost:5173/ (no command)
  threshold: 'user says ok / not ok per check; UNKNOWN until the user answers'
  owner: user
- req: R5
  test: M-RK3
  layer: manual
  fixture: none (learn list in the app, ui/Midi.tsx:97-103)
  bad_input: 'a 19-button list that overflows or hides the new buttons (RG6)'
  expected: 'the learn list shows all 19 buttons, each labelled, none cut off'
  command: user, in the app (no command)
  threshold: 'user says ok / not ok; UNKNOWN until answered'
  owner: user

# R6: the design states the lead mapping and a test pins it
- req: R6
  test: T-RK6
  layer: contract
  fixture: none (REACT table in reactions.ts vs design §B1)
  bad_input: 'a row moved; one source in two rows; pitch, hats, energy or onset placed in a row'
  expected: 'the table equals design §B1 (D2); every id is in SOURCE_IDS; no id sits in two rows; pitch, hats, energy and onset sit in no row'
  command: cd web && npx vitest run src/reactions.test.ts
  threshold: 'exact equality of the table; 0 duplicates; 0 excluded ids present'
  owner: frontend-coder
- req: R6
  test: T-RK6b
  layer: contract
  fixture: none (the lead row of REACT)
  bad_input: 'the lead row without the MidHigh and High feeds (lead = mids + highs, C4)'
  expected: 'the lead row holds the SYN feeds of the MidHigh and High levels'
  command: cd web && npx vitest run src/reactions.test.ts
  threshold: 'exact list equality'
  owner: frontend-coder
- req: R6
  test: T-RK6c
  layer: contract
  fixture: none (derives the list from SYN; a raw is called with a recording Sources to find its feed)
  bad_input: 'a SYN name that answers another key in ours mode but is not in L1 (limit L1, C9)'
  expected: 'for each SYN name, the ours-feed row and the name row differ exactly for the 6 names of L1 (incl. syn_BassExpoCurve)'
  command: cd web && npx vitest run src/reactions.test.ts
  threshold: 'set equality with the 6 names; 0 extra, 0 missing'
  owner: frontend-coder
- req: R6
  test: T-RK11
  layer: unit
  fixture: none (ui/bar.test.ts; chip token)
  bad_input: 'chip without the −lead token (the user’s word for the mute, D7)'
  expected: 'the chip shows the suffix token for each muted reaction and none at rest'
  command: cd web && npx vitest run src/ui/bar.test.ts
  threshold: 'exact token string per reaction'
  owner: frontend-coder

# R7: today's behaviour does not change with no key pressed (PIN hashes equal)
- req: R7
  test: T-RK7
  layer: unit
  fixture: none (apply, vs3, boundStep at g 1)
  bad_input: 'apply() that writes a key with no press; vs3 that returns a copy at rest'
  expected: 'with no press apply writes nothing; vs3 returns v itself; boundStep skips the reaction branch at g 1'
  command: cd web && npx vitest run src/reactions.test.ts
  threshold: '0 writes; identity (===) for v; branch skipped'
  owner: frontend-coder
- req: R7
  test: pin
  layer: browser
  fixture: 'the existing pin row (scene set and its PIN_BASE file); base capture on the base commit first if missing'
  bad_input: 'control: one constant of a STABLE entry FS changed (E2 mutant, the existing rule); the R7 failure is any stable hash that moves with no key pressed'
  expected: 'every stable entry hash equals the base; the --control is caught (exit 0)'
  command: cd web && node scripts/overlay-runner.mjs pin --capture  (on the base commit, once); then node scripts/overlay-runner.mjs pin ; node scripts/overlay-runner.mjs pin --control
  threshold: 'stable hashes equal (exact); control exit 0'
  owner: lead
# Rules of the design that are not in R1–R7 (§C3, I-RK1 rule 5, F-OFF)
- req: R1
  test: T-RK8
  layer: unit
  fixture: none (settings mute plus reaction gain)
  bad_input: 'a reaction that overwrites settings.mute; a settings mute that clears a reaction; reset that touches settings.mute'
  expected: 'M on and reaction on gives 0; either one alone gives 0; both off gives the value; reset leaves settings.mute alone'
  command: cd web && npx vitest run src/reactions.test.ts
  threshold: 'exact values 0, 0, value; settings.mute unchanged by reset'
  owner: frontend-coder
- req: R1
  test: T-RK9
  layer: unit
  fixture: none (analyser Off)
  bad_input: 'a reaction gain applied while the analyser is Off (rule 5)'
  expected: 'with analyser Off the reaction scales nothing; the source passes unchanged'
  command: cd web && npx vitest run src/reactions.test.ts
  threshold: 'exact identity for every reaction id'
  owner: frontend-coder

# N5: the camOverlayFrame change (merge step 2) and its regression
- req: N5
  test: T-TC1
  layer: contract
  fixture: none (tsc over src tests, tsconfig.app.json:25)
  bad_input: 'camOverlayFrame(t, gate) with no default: the one-argument calls in T-FAIL1 and P-SLOT1 fail typecheck'
  expected: 'typecheck passes after merge step 2 with the overlay tests unedited'
  command: cd web && npm run typecheck
  threshold: 'exit 0'
  owner: lead
- req: N5
  test: T-OV-REG
  layer: unit
  fixture: none (overlay tests, unedited, T-OV1, T-OV2, T-OV3, T-OV7b, T-OV9, T-FAIL1, P-SLOT1, T-PER1)
  bad_input: 'camOverlayFrame without a default record; RAMP .2 or GAP .5 moved (the OV_MUTANT text changes)'
  expected: 'all listed overlay tests pass; git diff of overlay.test.ts empty'
  command: cd web && npx vitest run src/camera/overlay.test.ts
  threshold: 'all pass; 0 edited lines in the test file'
  owner: frontend-coder
- req: N5
  test: T-MIDI-REG
  layer: contract
  fixture: none (existing T-OV7 at midi.test.ts:165 unedited, runs with T-RK5)
  bad_input: 'a KEYS change that drops the KeyC mapping (T-OV7)'
  expected: 'T-OV7 passes unedited'
  command: cd web && npx vitest run src/midi.test.ts
  threshold: 'pass'
  owner: lead
- req: N5
  test: T-PT-REG
  layer: unit
  fixture: none (points.test.ts, merge step 3, points.ts gate argument)
  bad_input: 'points.tick ignoring the record (T-PT1c is the control: it must still show the rev 1 envelope reads > 3 runs)'
  expected: 'T-PT1 (both patterns, 30 and 15 fps), P-N1, P-GAP and T-PT1c pass unedited'
  command: cd web && npx vitest run src/camera/points.test.ts
  threshold: 'pass; P-GAP GAP ≥ 0.39'
  owner: lead
- req: N5
  test: overlay-8hz
  layer: browser
  fixture: 'scratchpad/fx_audio/dnb174-arr.wav; the white backdrop stage as in the existing overlay row'
  bad_input: 'control: OV_MUTANT (RAMP .2, GAP .5 in overlay.ts to .001) must be caught on meter G'
  expected: 'PASS after merge step 2 (the overlay hard row still stands for the shipped code); the control exits 0'
  command: cd web && node scripts/overlay-runner.mjs overlay-8hz  (then, node scripts/overlay-runner.mjs overlay-8hz --control)
  threshold: 'row checks PASS (ruleA maxSteps ≤ 3); control exit 0'
  owner: lead
- req: N5
  test: overlay-8hz-off
  layer: browser
  fixture: 'scratchpad/fx_audio/dnb174-arr.wav; the person-off look; the same stage'
  bad_input: 'control: OV_MUTANT as above'
  expected: 'PASS after merge step 2; control exit 0'
  command: cd web && node scripts/overlay-runner.mjs overlay-8hz-off  (then, node scripts/overlay-runner.mjs overlay-8hz-off --control)
  threshold: 'row checks PASS; control exit 0'
  owner: lead
- req: N5
  test: overlay-survive
  layer: browser
  fixture: 'scratchpad/fx_audio/dnb174-arr.wav; the survive scenes of the existing row (SURVIVE)'
  bad_input: 'control: the overlay off one frame after the cut (the existing control): probe must be lost'
  expected: 'PASS after merge step 2 (probe in every frame); control exit 0 (probe lost)'
  command: cd web && node scripts/overlay-runner.mjs overlay-survive  (then, node scripts/overlay-runner.mjs overlay-survive --control)
  threshold: 'probe lost = 0 in the PASS run; control catches the lost probe (exit 0)'
  owner: lead
# N4, R2 level link and the deferred points row
- req: N4
  test: M-RG6
  layer: browser
  fixture: 'every vs2-capable built-in (RG9-style list, read in S0); the ours and vs2 stage luma under the same track'
  bad_input: 'none: a measurement, report only'
  expected: 'per built-in: the largest stage-luma gap between ours and vs2; the table decides the lever (drop the mix line) by the 0.67 rule of design _d'
  command: cd web && node scripts/overlay-runner.mjs m-rg6 (new S0 row; exit code and JSON under scratchpad/overlay-runner/)
  threshold: 'report only; lever allowed only if every gap < 0.67 (design _d); else D13 stays and the user is told'
  owner: lead
- req: R2
  test: M-RG5
  layer: browser
  fixture: 'every built-in that binds a bass-row level (at least 81 bindings, design _i); __settings.patch({ mute }) on the bass row ids'
  bad_input: 'none: a measurement, report only'
  expected: 'per scene: held (luma swing muted vs not) and fast (maxSteps at 0.125 s toggle); scenes with held ≥ 0.15 and fast > 3 carry react-8hz-level'
  command: cd web && node scripts/overlay-runner.mjs m-rg5 (new S0 row; exit code and JSON under scratchpad/overlay-runner/)
  threshold: 'report only; the decision table of design _j decides react-8hz-level'
  owner: lead
- req: R2
  test: points-sum
  layer: browser
  fixture: 'scratchpad/fx_audio/dnb174-arr.wav; the tracking hand clip; points on (vjw.camPoints); KeyC and Digit1 pads'
  bad_input: 'control: P.tick called without the record (points on private gate); caught on G'
  expected: 'deferred: runs only after both lanes merge (merge step 6); until then the points ship OFF and T-LG1 and T-LG4 cover points.ts'
  command: cd web && node scripts/overlay-runner.mjs points-sum  (then, node scripts/overlay-runner.mjs points-sum --control)  (row not yet written)
  threshold: 'G1 to G3 over the three features; L ≤ 3 in 3 of 3 runs; control exit 0'
  owner: lead

# Gates (every merge step) and the manual gate for the gap
- req: R1
  test: G-GATE
  layer: unit
  fixture: none (full suite)
  bad_input: 'any lint, type or test failure on the branch (the suite must be green before a merge)'
  expected: 'lint, typecheck and Vitest pass on each merge step; the test count is the prior master count plus the new tests'
  command: cd web && npm run lint && npm run typecheck && npm test
  threshold: 'all three exit 0; 0 failed tests; count ≥ prior master count (last STATE HEAD value: 689)'
  owner: lead
- req: R4
  test: M-RK2
  layer: manual
  fixture: 'the user’s own keyboard in Chrome (RG4 is closed for Chrome; one build check stays)'
  bad_input: 'a Chrome or OS binding on a bare digit or a Backquote'
  expected: 'each of the 8 keys acts once in the app and no browser action follows'
  command: user, in the app at http://localhost:5173/ (no command)
  threshold: 'user says ok / not ok; UNKNOWN until answered'
  owner: user
```


## §3 Requirement map (acceptance check)

| ID | Covered by (test IDs) | Status |
|---|---|---|
| R1 | T-RK1, T-RK1e, T-RK1m, T-RK12, T-RK12e, T-RK8, T-RK9, react-reach | covered; T-RK1e, T-RK12e and react-reach fallbacks depend on §4 G3 |
| R2 | T-RK2, T-RK2b, T-RK2c, T-RK2d, T-LG1–T-LG4, T-OFF1, react-8hz, react-8hz-sum, react-8hz-level (conditional), react-4pad (report), M-RG5 | covered; react-8hz-level is conditional on M-RG5 |
| R3 | T-RK3, T-RK2b, react-keys (Backquote) | covered |
| R4 | T-RK4, T-RK4b, PA2, T-RK10, T-LG2, analyser-8hz, react-keys, M-RG1 | covered |
| R5 | T-RK5, T-RK5b, T-MIDI-REG, M-RK1, M-RK3 | covered; the real pad and the learn layout are manual only |
| R6 | T-RK6, T-RK6b, T-RK6c, T-RK5b, T-RK11 | covered |
| R7 | T-RK7, T-RK12 (rest returns f), pin | covered; pin needs a base capture (§4 G11) |
| N1 | T-MG1, react-8hz-sum (JSON field overlaySource = started) | covered; needs the exposed sw.started (§4 G1) |
| N2 | T-LG2b, T-LG1 (random frames up to 0.5 s) | covered |
| N3 | T-LG3b | covered |
| N4 | T-LG2c, M-RG6 | covered; the lever decision is the lead's on M-RG6 |
| N5 | T-TC1 (typecheck after merge step 2), T-OV-REG, T-PT-REG, overlay-8hz, overlay-8hz-off, overlay-survive | covered; rows run after merge step 2 |
| C7 | M-RK1, T-LG1 (floor 0.39) | covered; the GAP 0.4 lever waits for M-RK1 |
| C8 | T-RK1m | covered |
| C9 | T-RK6c | covered |
| C10 | T-RK4b | covered |
| C5, C6 | react-8hz-level, M-RG1, M-RG5 | measured in S0 |
| RG3 (T-DOC1) | none | missing: no test ID, location outside web/ (§4 G8) |

Plan steps without a test ID: not checked here (coverage mode, not requested).

## §4 Open items, gaps and assumptions (the lead decides)

- **G1 (blocking).** The S0 runner step is not written. The rows `react-reach`, `react-8hz`, `react-8hz-sum`, `react-8hz-level`, `react-4pad`, `analyser-8hz`, `react-keys`, `points-sum`, `m-rg1`, `m-rg5`, `m-rg6` do not exist in `ROWS` (`overlay-runner.mjs:1521`). Until S0 adds them the commands fail with "no row" (BLOCKED, never PASS). The `?debug` hooks `__reactions` and the exposed `sw.started` (N1) are also absent.
- **G2 (blocking for vs3 rows).** `scratchpad/ed/dnb174-arr-stereo.wav` is MISSING. Rebuild from `scratchpad/fx_audio/dnb174-arr.wav` before `react-reach` and `analyser-8hz`. ⚠️ Assumption: those rows need both channels; the lead confirms.
- **G3 (fallback).** T-RK1e and T-RK12e need `signal()` (`web/src/vs3/host.ts:49`) and the tunnel builder (`scenes/tunnel.ts:81-82`) to import in Vitest. Not verified. If they do not import, the row `react-reach` (and a tunnel built-in in it) carries the check.
- **G4 (scenes).** `react-reach` needs one ours, one SYN-in-vs2 and one vs3 scene id, and `analyser-8hz` needs the vs3 scene with the largest sw. The ids come from RG7 and RG9 in S0 (`scenes/builtin.ts:123` read there). None are fixed by this matrix.
- **G5 (mutant text).** Each `--control` needs a from-text in the served file (the runner's `mutant()` returns BLOCKED when the text is missing). The texts for `reactions.ts`, `lightGate.ts` and the app wiring do not exist yet. The constants must be written so Vite's served form matches (`.2`, not `0.2`, as `OV_MUTANT` notes at `overlay-runner.mjs:378`).
- **G6 (N1–N5 binding, no designer reply file).** The skeptic's recheck cites a designer response `_r` that is not in the tree. The mapping in §3 is a test-architect proposal. The lead confirms it, and confirms two rules: (a) meter G uses exact start times, so the G1 threshold is 0.499 s (float slack only), with no frame tolerance (N1); (b) the lever in N4 is taken only if M-RG6 is below 0.67 on every vs2-capable built-in.
- **G7 (frame-time gates, conflict).** The system's project gates list "billed p95 ≤ 5 ms" and "0 late frames at 1.00× in the 60 s autopilot". The brief and the no-ms-gates rule say frame time is reported, never gated. This matrix follows the brief. The lead confirms.
- **G8 (T-DOC1).** The user-facing hotkey list is named in design `_k` RG3 (T-DOC1) with no location and no test ID. Assign a location and an ID, or drop it. Until then R5/R6 have no doc check.
- **G9 (GAP lever).** If M-RK1 shows GAP 0.4 is safe for reactions only: reaction starts then need a spacing of 0.39 s or more, so T-LG1 keeps its 0.39 floor, and the G1 threshold of the reaction rows (react-8hz, react-8hz-sum, analyser-8hz) changes from 0.499 s to 0.399 s in the same step. The shared record rule stays the same.
- **G10 (points lane).** The tracking lane's files S4.4 (L12) and S5.4 were not read (RG8). `points-sum` waits for both lanes; the points ship OFF until then.
- **G11 (pin base).** `pin` needs `pin.base.json` on the base commit. The scratchpad listing at this check does not show it; capture first, or the row is BLOCKED.
- **G12 (process note).** The first append of R2 was about 9.6 KB in one call, above the 5 KB per call rule. Later appends stayed within 5 KB. The file is one artifact.

## Counts
- Entries: 55 = 30 unit, 7 contract, 15 browser, 3 manual. Gates counted as unit: G-GATE. Measurements (M-RG1, M-RG5, M-RG6) counted as browser, report-only.
- Hard browser rows (each with a control): react-reach, react-8hz, react-8hz-sum, react-8hz-level (conditional), analyser-8hz, react-keys, pin, overlay-8hz, overlay-8hz-off, overlay-survive. Deferred: points-sum. Reported: react-4pad. Measurements: M-RG1, M-RG5, M-RG6.
