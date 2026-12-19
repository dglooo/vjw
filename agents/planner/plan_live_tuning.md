## TL;DR
The native live engine now accents kick-backed bass returns and recovers selected masked snares.
The visual drop signal covered 35/49 marks, up from 32/49. Native fires and cut eligibility stayed fixed.
Galaxy Trip V1–V3 share a separate motion hold. No model, user control or dependency was added.

## Freshness
2026-12-19 · Pick at `30f5ee3`, baseline `eadb6f5`. See `thoughts/spec_veejay_wizard.md` §§2,7, `thoughts/spec_audio_reactivity.md` §§2,4 and `thoughts/_archive/creative-engineering-sdlc-v1.2.md` §4. Use `agents/audio-dsp/audio_live_tuning.md` §§1–4 and the frozen controls in `agents/audio-dsp/audio_live_line_2026-12-19.md` §§1–5.

## §1 Chosen variant and checkpoints
Use one internal boolean per detector, off for rollback. No donor copy. One worktree per step, serial integration. Run `npm run dev` from web/ for each demo.

- CP1 D1 freezes ArrangeIn/Out. Watch Sources on the continuous mix. A fallback gives one raw pulse and decay. Only native confirmation can authorize a cut. Keep LOCK and flash gating. Check director hold and grid phase separately. In `src/app.ts:631–637` any fired value calls `director.fired` and can realign the grid via `sync.downbeat(k)` when f.sync confidence ≥.3 and a kick exists within .6 s. Low confidence of the drop itself offers no isolation.
- CP2 S1 freezes Hit class, time, strength calculation and ordering. Watch the 174 BPM roll and 80sRock snare meter alongside kicks and hats.

## Steps

### §2 [x] D1 · Drop trial
Invoke the `ponytail` skill (full) before writing code. No dependency. Under web/src/audio/ start with failing `arrange.test.ts` cases for a warmed single kick and sustained return, doubles, spike, gain step, groove, fill, silence, cuts off, seek, time gap and native priority in both orders. Lead runs RED.

In `arrange.ts` shadow the new rule first. Trace low, G, arming and rejection reasons in replay. Require music, cuts, warmup, seek guard cleared and refractory since either pulse. Clear stale trials on interruption. Bound pending kicks, merging doubles within .10 s without postponement. Freeze prior 1.5 s mean RMS and slow low before the kick. Require positive references. At +.50 s try mean RMS +.20…+.50 ≥1.45× prior and each half ≥1.2×, with final .10 s low ≥max(back × G, 2 × frozen slow).

Cancel trials on native fire. Veto pending eligible native rises. Prefer a raw fire once at decision time with .56 and private decay. Never touch native firedAt, conf, intro, arm, build, confirmation or retry. A future native hit cannot be predicted. If replay shows spacing conflicts, test a bounded visual-only fallback via max(native drop, private decay). Assert fired, confirmed, director and grid stay unchanged. Score actual visual rising edges separately against D1 targets. Never count them as raw detections.

### §3 [x] S1 · Masked snare
Invoke the `ponytail` skill (full) before writing code. Independent of D1. Start with failing `drums.test.ts` cases for masked broadband attacks, hat bursts, empty history, coincident kick, rejected click before a true snare, knob changes and roll spacing. Lead runs RED.

In `drums.ts` reuse the power loop. Compare against preceding 80 ms power means. Try each snare half ≥2×, 150–350 Hz ≥1.5×, upper share ≥.20 and snare growth above active 7–16 kHz growth. Require valid history. Only on qualifying Mid hops scale threshold and floor by .87, then restore. Preserve tilt, peak history, 50 ms gap and ±1 hop crosstalk. Check rejected rescues consuming minGap. No extra FFT, allocations or delay.

## Acceptance mapping
Lead runs `npm run lint && npm run typecheck && npm test` in web/ per step. Record SHA, commands, exits and fixture hashes. Compare off/off, D only, S only and both. Calibrate globally, then freeze before browser checks. Report per-track gains, losses, misses, extras, timing tails, CPU, drain p95, underruns and frame stability across gain, clip and device/file controls. No hardware or generalization claim.

- D1 (§4.5) retain prior marks, ≥2/3 each mix, >32/49 DJ marks (−.5…+4 s), ≤21 extras, same 29 eligible matches, no added cuts or duplicates. Report ±.5 s separately.
- S1 (§4.1) one-to-one ±50 ms. Beat Mid matches and F1 on all 23 and 11 rock mixes without precision loss. Require fewer added extras than High (+253/+53), identical kicks and hats. Inspect Disco, Country1 and roll losses.
- Both (§4.7, pilot §7.1–2,5–6) check timing, stability and gates. Review audible impact against visible response before activation.

## §4 S1 runner record · 2026-12-19

**Changed during implementation**. The .87 threshold trial recovered 5 hits with 1 extra. The selected .70 trial recovered 8 with 3 extras. Only qualifying Mid attacks use it after 80 ms of signal. The threshold uses prior power, with a veto for hat-dominated rises. A recovered snare starts its 50 ms gap only after it clears kick crosstalk. No new FFT, input, user control or prediction. `MASKED_SNARE` in `drums.ts` is the rollback switch.

Lead ran `npm test -- src/audio/drums.test.ts -t masked` on test-only 04f7f43, exit 1 with 3 failures. Then `npm test -- src/audio/drums.test.ts src/audio/onset.test.ts` on the selected patch, exit 0, 25 passed. In `web/` at 6e4b5da, `npm run lint && npm run typecheck && npm test -- --maxWorkers=4` exited 0 with 1,636 tests.

The comparison uses `node scratchpad/dj-metrics/mdb.mjs` from the root, `TARGET` set to the worktree and `OUT` under `scratchpad/dj-tuning/`. Reference eadb6f5, S-only a99a6f8, D1 + S1 6e4b5da. All exit 0. Exact same-class matching within 50 ms. Each S-only total agreed with D1 + S1 at native gain. All kick and hat pairs, misses and extras matched the reference for all 23 tracks at all four levels.

| Reference set | Matched / extra before → after | Precision before → after | F1 before → after |
|---|---|---|---|
| 23 mixes | 815 / 1064 → 823 / 1067 | .43374 → .43545 | .35959 → .36224 |
| 11 rock mixes | 101 / 117 → 106 / 118 | .46330 → .47321 | .29794 → .30994 |
| 23 at −12 dB | 810 / 1034 → 819 / 1038 | .43926 → .44103 | .36016 → .36311 |
| 23 at +6 dB float | 817 / 1071 → 825 / 1075 | .43273 → .43421 | .35975 → .36232 |
| 23 at +6 dB clipped | 780 / 1063 → 788 / 1067 | .42322 → .42480 | .34690 → .34952 |

No lost matched snare labels at native gain. Britpop, Disco and Shadows gained one each, Gospel two and SpeedMetal three. Country1, FusionJazz and Shadows each added one unmatched snare. Country1 has no snare labels. Median absolute error stayed at 6.67 ms and the signed p10 / p90 at −16 / +14.67 ms. 1,831 snare labels remain missed. These are development controls.

In isolated Chrome at 6e4b5da the same synthetic 174 BPM drum roll had 3 remaining misses at WAV 37.241, 37.328 and 37.845 s. Total snare matches moved 74 → 77 of 80 on the device (+5 extras both) and 72 → 74 in file mode (+9 both). Kick 48/48 and hats 239/240 stayed fixed. The 80sRock device and file controls both stayed at 2/35 snares and 63/63 kicks. No improvement on that hard case. Device drain p95 was 15.6–15.8 ms, file p95 62.5 ms. This measures post arrival to frame drain only. Zero undrained hits and zero reported output underruns. See `s1-{dnb174,80srock}` and `s1-file-{dnb174,80srock}`, exit 0.

## §5 D1 runner record · 2026-12-19

**Changed during implementation**. Chose the motion-only fallback in §2. A new raw fire would reach the director and could move the beat grid. Keep native fire, confirmation and cut timing. The new cue affects only `ArrangeOut.drop`. Measure visual rising edges above .25 separately. Set `MIX_CUE` in `arrange.ts` to false for rollback.

At +.5 s from a kick, compare held bass, both halves of the RMS lift and treble against preceding music. The stronger balanced rise covers a partial bass bed. A pending low-confidence return on the same rise can extend that cue's decay by up to two seconds to join a later native pulse. An independent later rise can still create a new edge. The normal 20 s warmup and native cut logic stay in force.

Lead tests in `web/` used `npm test -- src/audio/arrange.test.ts` and individual cases with `-t`. Initial RED at f8f3936, 25 green on 04f7f43. Partial bass RED at 04f7f43, 26 green on D1e. Late native fire RED on D1e at 32.25 s instead of 30.5 s, 27 green on D1f. Each RED exited 1. All green runs exited 0. The D-only commit 5826d5c also passed lint, typecheck and 1,634 tests.

Use `node scratchpad/dj-metrics/run.mjs original` and `node scratchpad/dj-metrics/run.mjs dj` with the same `TARGET` and `OUT` conventions as §4. Original browser controls are documented in `agents/audio-dsp/audio_live_line_2026-12-19.md` §5. Development markers are approximate and incomplete. The five excerpts reuse three of the 19 tracks. They are not an independent sample.

| Visual marks | −.5 to +4 s | ±.5 s | Unmatched | Median offset | Later than 1 s |
|---|---|---|---|---|---|
| 19 tracks | 32 → 35 / 49 | 26 → 28 | 21 → 21 | .350 → .350 s | 1 → 1 |
| 5 excerpts including 2 mixes | 4 → 8 / 9 | 1 → 7 | 2 → 2 | 1.221 → .332 s | 2 → 0 |

Baseline input at eadb6f5, visual reference `trace-base` at f8f3936 with identical product sources. The combined 42ab004 replay retained every earlier matched mark and all unmatched times at native gain. Added Full Send +.333 s, Monty +.700 s and Elevate +.200 s. Native fire, confirmation and cut events stayed equal on both sets, excluding the two scene motion fields. Cut-eligible matches stayed 29/49 with 14 unmatched. No new cut on a recovered cue.

At −12 dB, +6 dB float and +6 dB clipped respectively, the matched / unmatched counts changed from 32/21 to 35/22, 31/22 to 34/23 and 28/20 to 30/23. The extra off-mark cues were on Sandstorm, Tokyo Drifting and the clipped Monty and Fearless. Use `LEVEL=low|hot|clip` and the frozen `baseline-<level>` cache in `d1-5826d5c-original-stress`. Exit 0 for all. Clipping remains a limitation.

Two `CUE_DIAG=1` runs on 6e4b5da captured the exact arrangement inputs, 4,801 short frames and 6,481 warm frames. On the short run the partial bass return stayed below the native confidence needed to fire. With `TARGET` and `OUT` set, `node scratchpad/dj-metrics/device-replay.mjs scratchpad/dj-tuning/cue-6e4b5da-{short,warm}/device.json` matched all reference events on the original source. On 42ab004 the only new edge was at 71.937 s. All native fire and confirmation frames and values were identical. The replay freezes upstream decisions. It complements the separate browser runs.

### Chrome stereo input

From the target `web/`, use `node "$ROOT/scratchpad/dj-metrics/live.mjs"` with absolute WAV and OUT paths, a dedicated PORT, MODE=device, MARKER_S=2 and MUSIC_S=4. Input files and hashes are in `scratchpad/live-dec19/fixtures.sha256` and probe hashes in `scratchpad/dj-tuning/probes-final.sha256`. The lead verified the fixtures using `shasum -a 256 -c`, exit 0. These are virtual stereo inputs, with no physical microphone, interface, console or display latency measurement. The browser queries the live engine as audio arrives.

| Audio · LENGTH | Build · evidence directory | Visual mark coverage | Visual edges, seconds after music starts | Native fires |
|---|---|---|---|---|
| mix-clean · 94.3 | 5826d5c · d1f-short | 1/3 → 2/3 | 44.485, 71.919 | 1 |
| mix-clean · 94.3 | 42ab004 · final-repeat | 1/3 → 2/3 | 44.485, 71.733 | 1 |
| mix-warm · 122 | 5826d5c · d1f-warm | 1/3 → 3/3 | 22.432, 44.467, 71.815, 99.278 | 3 |

All three runs exited 0. One existing off-mark pulse at 22.432 s remains on the warm mix. The 16.552 s Bunker mark on the short mix precedes the 20 s warmup. No undrained hits, same-class frame collisions or recorded output underruns. Message delivery to frame drain p95 was 15.5–16.0 ms, frame spacing p95 16.7–16.8 ms. Capture and screen latency are outside these measurements.

## §6 Galaxy Trip and final checks

**Separate Tier S change**. A visible drop can confirm a local launch already in progress. Recurring fresh kick attacks with bass keep the flight near its crest across short gaps. A fading bass bed, a stuck input or missing kicks allow a smooth release. A render clock discontinuity resets the hold. A media seek with an uninterrupted render clock is invisible to this function. No changes to the shared flash gate.

Lead ran the targeted `galaxyFlight.test.ts` checks at f8f3936 with tests only, exit 1 with six failures, then eight passed. Commit 4c48e1d passed lint, typecheck and 1,634 tests. At 32200b1, 1,642 passed plus build. For the 19 original tracks the final Galaxy launch count went from 35 matches with 131 unmatched launches to 36 with 97 unmatched. A local bass launch can precede a global visual edge. These launch counts measure a different signal.

For the 60 s Chrome file control the lead ran `node "$ROOT/.claude/worktrees/galaxy-trip-v3/scratchpad/galaxy-trip/file.mjs"` in `web/` with WIDTH=1920, WAV set to bunker.wav, LENGTH=60 and versions 1, 2, 3. All exited 0 without browser errors. Count frames with surge ≥ .5 during the first 32 beats at 174 BPM, 48.100–59.134 s including the 4 s header. Frame spacing below uses file time, without a hardware display measurement.

| Build · folder | Draws / frames | Above half | p95 spacing |
|---|---|---|---|
| eadb6f5 · base-galaxy-v3 | 3584/3584 | 115/662 | 18.99 ms |
| 42ab004 · final-v1 | 3587/3587 | 652/662 | 23.46 ms |
| 42ab004 · final-v2 | 3577/3577 | 653/662 | 19.51 ms |
| 42ab004 · final-v3 | 3583/3583 | 653/662 | 19.08 ms |

Lead ran `node scratchpad/dj-metrics/bench.mjs` with `TARGET` and `OUT` for eadb6f5 and 42ab004, exit 0. Stereo 48 kHz, 128 samples per block, one warmup and three measured passes. Per-block time in 64-block averages, p50 / p95 / p99 in microseconds, was 11.079 / 12.536 / 26.736 before and 11.340 / 13.445 / 26.415 after. These are Node timings of the analysis path. They exclude real device, browser and GPU costs.

**Gate record**. The lead ran `npm run lint && npm run typecheck && npm test -- --maxWorkers=4 && npm run build` in `web/` at 42ab004. Exit 0, 131 files and 1,644 tests. Vite reported large chunks and a mixed static and dynamic import of `src/fx/catalog.ts`. No server was deployed. Full original, DJ and MDB replays exited 0 at 42ab004. Evidence is under `scratchpad/dj-tuning/{gates-42ab004,final-42ab004*,bench-reference*,bench-final*,replay-42ab004}`. Local tag `live-audio-tuning`.
