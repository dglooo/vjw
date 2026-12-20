## TL;DR
Recommend the four-bin variant as an opt-in trial, with native mode as default. Both 60 and 30 Hz replays advanced the armed Set on 16/20 proxy returns, including all three first returns.
At 60 Hz this adds eight matches, loses none and retains the same five unmatched events. No marked negative fired. The prior 19+5 controls gained no extra events.
A hotter signal or a different alignment to 100 ms history bins can lose one first return. Labels partly repeat and were used in calibration. These results do not establish musical accuracy.

## Freshness
LC-D3 · 2026-12-20 · web clean 5ad87f9 · Node 20.20.2 · `thoughts/spec_live_controls.md` §§2,4 R4–5, `thoughts/spec_veejay_wizard.md` §2 and `agents/system-designer/design_live_controls.md` §2. See `agents/audio-dsp/audio_mixes_music.md` §§1–4 for marker provenance and `agents/audio-dsp/audio_mixes_native.md` §3 for the continuous replay. Local offline exploratory evidence only.

## §1 Candidate for implementation
Reference `scratchpad/mix-native/side.mjs`, SHA-256 `f03ac4e727fe312b6fd4a2cc60c4a727bf62e29aeea96e578ed8ab19992fc1ec`. Export `createLiveReturn()` with `reset()` and `update(now, kick, otherHit, fftLow, rms, high, nativeFire)` returning one boolean edge. Feed all frames while enabled. Reset on source change, seek, disable and mode change. The prototype resets on reversed or repeated time or a gap >110 ms.

- Use the existing 32-band analyser's linear `e.bands[0]+e.bands[5]` as fftLow, the frame RMS and the same treble sum as arrangement. Kick and otherHit mean drained kick and snare or hats respectively. These inputs precede visual gain. At the two low-contrast first returns the 200 ms kick hold in `web/src/audio/features.ts` left raw held bass around .2× recent average while FFT bass nearly doubled.
- At 44.1 and 48 kHz the selected bands read FFT bins 1 and 2. Other rates need a mapping check. Keep 80 bins indexed by floor(10 × seconds). Store frame counts, summed low, RMS, high and an any-drum bit. Use the per-bin means. No new FFT or worklet. No per-frame allocations in the detector.
- After 20 s of music above .001 RMS, consider a kick with otherHit no more than 100 ms earlier, including the same frame. Freeze the previous 25 full bins of reference, skipping the current and immediately preceding bin. Require ≤4 occupied bins, reference RMS >.005 and mean low below both .18× reference RMS and .75× mean low of the preceding 50 bins. All 75 bins must exist.
- Confirm on the first frame at age ≥190 ms. Expire above 250 ms or below .001 RMS. Split candidate samples at 100 ms. Both average bass levels must exceed 1.6× reference low. The second must exceed .65× the first. Overall mean low must exceed .29× new RMS, rejecting a proportional gain increase. Require RMS >.95× reference plus any of the following.
  - RMS >1.25× and treble >1.1×.
  - RMS >1.6× and reference low >.08× reference RMS.
  - Treble >1.4×.
- A native fire wins a tie and clears the candidate. Coalesce accepted edges within 2 s, including late native partners. Only sidecar candidates wait 12 s after an accepted edge. Native grid, post, fire, confirmation and cut logic remain unchanged. The existing director retains veto and hold. Never queue an edge across a veto. Test-only visual estimate takes the maximum of the existing envelope and .56 decaying with a 1 s time constant after a supplemental edge.

## §2 Frozen comparison
All rows use the exact three original stereo files at 44.1 kHz and default Auto/Mid. Each cell in the first two numeric columns is raw fire → accepted Set. Unmatched counts use ±350 ms. The alternate window is −.5 to +1 s. No lost raw match and zero marked negative hits in either window at every tested level.

| Input | ±350 ms | Alternate | Unmatched | First returns in trial | Trial median delay |
|---|---|---|---|---|---|
| 60 Hz native | 8 → 16 | 8 → 16 | 5 → 5 | 3 | 247 ms |
| 30 Hz native | 5 → 16 | 8 → 16 | 8 → 5 | 3 | 252 ms |
| 60 Hz −12 dB | 8 → 16 | 8 → 16 | 5 → 5 | 3 | 247 ms |
| 60 Hz +6 dB float | 8 → 15 | 8 → 15 | 5 → 5 | 2 | 247 ms |
| 60 Hz +6 dB clipped | 8 → 15 | 8 → 15 | 5 → 5 | 2 | 247 ms |

At unity, 11 supplemental events included 3 earlier replacements for native triggers on the same return. All 21 accepted edges entered the factory loop through the real director. One overlapped an ambiguous marker at its own tolerance. At 60 Hz the 8 new matched labels were REC 68.96, micron2 66.01, 261.25, 326.33, 743.92 and micron3 70.55, 197.82, 262.85. First-return delays were +240, +223 and +267 ms from the proxy. The 250 ms cap starts when the kick arrives. Four misses remain at micron2 811.71 and micron3 511.86, 614.26, 636.10. At +6 dB both variants of the input also miss micron2 66.01.

Unmatched trial entries at 60 Hz unity remained micron2 530.067, 768.650, 813.100, 855.400 and 1008.983. With clipping the native detector itself trades 768.650 for micron3 312.417. Visual crossings matched 16/20 with seven unmatched at 60 Hz, six at 30 Hz. A visual accent here is a predicted source edge before scene binding. The harness does not measure rendered pixels, score starts or busy scene behavior.

Archive windows remain −.5 to +4 s. The 19 controls retained 32/49 matches with 21 unmatched. The five excerpts retained 4/9 with two unmatched. Four existing archive matches advanced 83–117 ms on Andy C twice, Kanine Feel and Rumble. No additional event. These archive scores measure accepted edges only. Their Galaxy and playlist columns use native behavior.

## §3 Limits and evidence
The 60 Hz repeat on a0d05da with identical web code matched every track field except timings. The detector and hit lookup took .081–.105 µs mean elapsed per frame at 60 Hz, analysis blocks 10.70–11.59 µs, whole replay process CPU 23.74–25.66 µs per block. Node timing includes measurement overhead and provides no browser or hardware guarantee.

A synthetic 60 s feature stream per case at 30/60 Hz gave no supplemental trigger on silence, steady input, a proportional gain step or recurring accents. Moving just the bin clock over all frame offsets in 100 ms lost micron2's first at the last offset at both cadences. Its history contained five occupied bins. Allowing five recovered the first but added an unmarked event at one phase. Six added an event on Enei. Keep four pending operator feedback. This sensitivity test freezes upstream features. Real-time Chrome, microphone paths, desk latency, hard negatives beyond this corpus and billed frame p95 remain for the lead.

From root, supply a fresh OUT under scratchpad and absolute TARGET. Omit SIDECAR for the prototype. To exercise a candidate set SIDECAR to the TypeScript path relative to TARGET with the §1 export. Use separate OUT paths for FPS=30 and LEVEL=low, hot, clip. The two archive suites share one output root.

```sh
export TARGET="$PWD" OUT="$PWD/scratchpad/mix-native/new"
FPS=60 LEVEL=native node scratchpad/mix-native/trial.mjs
node scratchpad/mix-native/compare.mjs scratchpad/mix-music/markers.json "$OUT/summary.json" > "$OUT/results.json"
node scratchpad/mix-native/archive.mjs original
node scratchpad/mix-native/archive.mjs dj
```

All exploratory runs exited 0. Local evidence in `scratchpad/mix-native/` includes `s60`, `s30`, `slow`, `shot`, `sclip`, `repeat`, `sarchive/{original,dj}`, `stress.mjs` and `stress.log`. The comparison CLI exposes raw `fires`, trial `live`, `set`, `visual` and `confirmed` separately. Reproduce offset checks with `node stress.mjs` from that folder using the captured `a60` and `a30` CSVs.
