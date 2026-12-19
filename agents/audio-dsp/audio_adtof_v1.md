## TL;DR
Keep the worklet and all native decisions running. Reinforce only the three file playback drum envelopes.
On 11 rock mixes the offline model found 389/460 snares with 20 extras. Native found 122 with 142 extras.
Fusion retains native false alarms. Measure the actual delivered pulses separately. DnB hit accuracy remains unknown.

## Freshness
2026-12-19 at `87f8ebc`. S1 proposal for `thoughts/spec_adtof_v1.md` §§1–2, `thoughts/spec_veejay_wizard.md` §§2,5–6 and `thoughts/_archive/creative-engineering-sdlc-v1.2.md` §4. Prior runs only.

## §1 Frozen controls and labels (R5)
- Use MDB Drums `b29e2d63c3a023506f4bf353c5b2e8a558eed135` (CC BY-NC-SA 4.0). Pair all 23 `scratchpad/detector-dec18/mdb/MusicDelta_*_MIX.wav` files with their `_class.txt` labels. Keep the 11 IDs in `comparison.json.rock` as a separate report. Human-checked annotations can still disagree on flams or cymbals. Exclude stems, CY, TT and OT from scoring targets.
- Freeze full cold clips, original gain, 44,100 Hz, Mid, auto style and tempo, 60 fps, no shift or intro exclusion. Match each class per clip one to one within ±50 ms inclusive. Maximize pair count then minimize total absolute offset. Pool counts, never deduplicate during scoring.
- Evidence directory D = `scratchpad/dj-analysis-dec18/`. Use D/`our-44100.json` → groups → {rock-MIX,all-MIX} → drums and D/`comparison.json` → same groups → adtof. The latter's embedded baseline is **48 kHz**. D/`checksums.sha256` pins both and the reference script + weights.
- Lead runs at `06fef3e`, exits 0 in D/`{our-44100,comparison}.exit`. Commands in `agents/research/_adhoc/dj_audio_2026-12-18.md` §2. Corpus and replay details in `agents/audio-dsp/audio_visual_detectors_2026-12-18.md` §§13,15.

| Rock class | Native TP/FP/FN | Native P/R/F1 | ADTOF TP/FP/FN | ADTOF P/R/F1 | Median signed ms native / model |
|---|---|---|---|---|---|
| Kick | 529/67/42 | .888/.926/.907 | 562/19/9 | .967/.984/.976 | +6.9 / −10 |
| Snare | 122/142/338 | .462/.265/.337 | 389/20/71 | .951/.846/.895 | +3.4 / −10 |
| Hi-hat | 454/263/206 | .633/.688/.659 | 599/78/61 | .885/.908/.896 | +0.9 / −10 |

## §2 Candidate events (R1–R2)
- D/`NOTICE.md`, `adtof_frame_rnn.onnx` (CC BY-NC-SA 4.0), `compare.py` lines 24–39, 67–87. Supply mono float32 stereo mean at 44,100 Hz, shape [1,N]. Expect finite [1,ceil(N/441),5] activations. Use zero-based columns KD 0, SD 1, HH 3 with respective thresholds .22, .24, .22.
- Per class and 10 ms frame i, zero-pad outside the clip. Retain a[i] if ≥ mean(a[i−10…i+1]) + threshold, else zero. Select positive maxima of **thresholded** values in [i−2…i+1], including ties. Keep the first, then require >2 frames since the last kept peak. Timestamp i/100 seconds. Scores are uncalibrated evidence. Never write them to tempo confidence or use them as hit strength.
- With bounded bidirectional inference align chunks on 441-sample boundaries, retain one owner per output frame and discard padded context. Pick across joined interiors with the same history and lookahead. Measure seam errors against full clips. Bidirectional context can change outputs even with overlap.

## §3 Proposed playback contract (R3–R4)
- Preserve native `hitQueue`, history, style, arrangement and donor input (`web/src/app.ts` 596–639,734). Overlay only kick/snare/hats at the binding boundary after `features.fill` (663). Preserve preset sensitivity, unit clamp and 120/120/60 ms exponential decay (`web/src/audio/features.ts` 16,96–125). Leave other signals, overrides and flash limits intact.
- Compare both streams on the same file timeline. Proposed initial merge window **40 ms inclusive** per class covers the observed median disagreement and stays below native default gaps. First due attack wins immediately, native wins same-frame ties. A nearby counterpart confirms it without restarting the visible envelope or extending the window. A later native hit still updates all native state. Keep separate classes simultaneous. Test both orders, 40/41 ms, rolls and boundary duplicates. Log merged pairs and lost close hits.
- Advance only over newly heard media time while playing the selected file. On late readiness skip elapsed events. On pause, seek, replay, switch, disable, error or disposal clear added tails and pairing state, reject stale results and rebase at the actual resume position. Include time zero on a fresh start. No catch-up burst after a stall. Off, pending, failed and device paths expose native output unchanged.

## §4 Lead A/B protocol (R5)
- Replay §1 with A (native analyser on, ADTOF off), M (browser candidate timestamps before fusion) and B (both on through the actual playback merge and binding envelopes). Verify A against the frozen native counts. Compare M with offline peaks. Compare B with A using **first delivered frame** for both, retaining original timestamps separately. Count one visible restart per drum per frame. Distinguish confirmed, added and suppressed events. Include incomplete coverage and missed frames.
- Report TP/FP/FN, precision, recall, F1, signed median and absolute p95 error per class, clip and pooled set. Flag extras near CY, duplicate pulses and new misses. See D/`compare.py` 42–58,92–109. Record SHA, commands, exits and traces under ignored scratchpad. No fusion result yet.
- Separate robustness checks include silence, simultaneous instruments, fast rolls, long files, 48 kHz playback, failed inference, seeking, source changes and real local DnB. Check native parity and musical timing. No DnB hit score without independent class timestamps. Measure preparation, peak memory, worklet CPU per block, frame p95 and audio gaps. Prior CPU inference alone took 6.07 s for 1,308.75 s. Browser and worklet costs remain unknown.
