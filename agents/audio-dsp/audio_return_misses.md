## TL;DR
All four remaining misses had a detected kick. None was blocked by cooldown.
Return matched 16/20 markers at original level and −12 dB, 15/20 at +6 dB with or without clipping.
Higher gain added a detected hat just before one return, crossing the limit for drums in the preceding break.

## Freshness
LC-WHY · 2026-12-20 · 00a4b71 · thoughts/spec_live_controls.md §2 R4–R5, thoughts/spec_veejay_wizard.md §2.2. Static review of 60 Hz Auto/Mid replay. Markers are automatic estimates within ±350 ms. Human timing, perceived instruments and the physical rig remain unverified.

## §1 Four misses at original level
Return looks for a kick accompanied by hats or snare in the preceding 100 ms, a depleted bass bed with drums in at most four of 25 prior 100 ms intervals, then about 200 ms of sustained contrast. Native detection runs independently (web/src/audio/liveReturn.ts:21–75, web/src/audio/arrange.ts:57–60,234–277).

| Mix and marker (s) | What prevented an on-time event |
|---|---|
| micron2 811.71 | The 811.650 kick started the check. The stronger 811.733 kick arrived inside that check and could not restart it. Mean bass in the first 100 ms was 0.0120 against a required >0.0244. Native fired at 813.100, 1.39 s after the marker. The musical identity of that later event is uncertain. |
| micron3 511.86 | Kick at 511.883 with a nearby hat or snare. Bass had already risen before it. The preceding 2.5 s averaged 0.0194 against 0.0151 in the earlier 5 s. Return needed <0.0113. The marker emphasizes mids, highs and rhythm. Native held bass remained below its rise threshold. |
| micron3 614.26 | Kick at 614.267. The preceding hat or snare was 700 ms earlier, outside 100 ms. Native had counted 5.47 s of sparse music toward 6 s with no active deep-cut arm. |
| micron3 636.10 | Kick at 636.150. Five intervals in [633.5,636.0) already contained drums. Native first reached a candidate at 636.517 (+417 ms), scoring 0.470 against 0.56. No fire followed. |

## §2 Why level changed micron2 66.01
At original level, the kick at 66.033 followed four occupied intervals beginning at 64.2, 64.8, 65.6 and 65.7 s in [63.4,65.9). Mean bass rose from 0.0042 to 0.1104 then 0.1313. Return fired at 66.233 (+223 ms). Native held bass rose at 66.233 and fell below four times reference at 66.333 before completing its sustain check.

Both +6 dB replays still detected the kick. A hat detection at 65.883 added the fifth interval, enough to block Return before the bass check. Clipping was unnecessary for this loss. These data give no reason to increase level to recover the other four.

## §3 Evidence
Under scratchpad/ see mix-music/markers.json, studio/ap-mix-current/scores.json (8b65afc), studio/ap-levels/{low,hot,clip}/scores.json (9715362), and lead diagnostics studio/ap-why/{native,hot,clip}/micron2.csv (00a4b71). Compare drum columns at 63.4–66.25 s.
Original bass means use mix-native/a60/{micron2,micron3}.csv (5ad87f9) column fftSub, six frames per 100 ms. Native states use liveframes/mix-base/{micron2,micron3}.csv. Its low column is held bass. See agents/audio-dsp/audio_mixes_trial.md §§1–3 and audio_mixes_native.md §§1–2. No detector or audio changes.
