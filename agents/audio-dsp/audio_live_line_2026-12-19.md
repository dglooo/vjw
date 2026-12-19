## TL;DR
Lowering clean input by 12 dB moved pooled drum recall by less than one percentage point per class.
On rock mixes, 331 of 359 missed snares had no eligible hop above the adaptive threshold.
An isolated snare High trial recovered 40 more rock snares and added 53 unmatched predictions. Kicks and hats stayed identical.
Hard clipping added spurious hi-hats. No physical DJ input was measured.

## Freshness
2026-12-19 · Source `ae3e09b9af8b7f140ec5af5534217716836f72f3`. Diagnostic only. See `thoughts/spec_veejay_wizard.md` TL;DR, `thoughts/spec_audio_reactivity.md` §§2,4 and `thoughts/_archive/creative-engineering-sdlc-v1.2.md` §4.

## §1 Paired gain and clipping
The same 23 MDB Drums full mixes include the 11 rock examples in `audio_visual_detectors_2026-12-18.md` §13 (Southall et al., CC BY-NC-SA 4.0). Each starts cold at 48 kHz, 60 simulated frames/s, Auto style and tempo, Mid sensitivity. Apply gain **after mono downmix and resampling**. Keep floating-point peaks for native, −12 and +6. Clamp only the last +6 run to ±1. This isolates hard clipping at equal gain. It cannot recreate a particular mixer, stereo channel saturation, limiter, converter or pre-existing distortion.

Use original event timestamps and one-to-one same-class matches within ±50 ms. Maximize pair count, then minimize absolute delay. No alignment or warm-up exclusion. Each cell gives **matches / unmatched predictions (recall)**. Reference counts are kick, snare, hi-hat in order.

| Pool | Input | Kick | Snare | Hi-hat |
|---|---|---:|---:|---:|
| 23 · 1539/2654/2639 | Native | 1190/1102 (77.3%) | 815/1064 (30.7%) | 1995/1655 (75.6%) |
| 23 | −12 | 1199/1104 (77.9%) | 810/1034 (30.5%) | 1984/1575 (75.2%) |
| 23 | +6 | 1190/1102 (77.3%) | 817/1071 (30.8%) | 1987/1675 (75.3%) |
| 23 | +6 clipped | 1193/1101 (77.5%) | 780/1063 (29.4%) | 2000/1837 (75.8%) |
| Rock · 571/460/660 | Native | 520/70 (91.1%) | 101/117 (22.0%) | 434/226 (65.8%) |
| Rock | −12 | 519/70 (90.9%) | 99/113 (21.5%) | 428/211 (64.8%) |
| Rock | +6 | 520/70 (91.1%) | 101/118 (22.0%) | 435/231 (65.9%) |
| Rock | +6 clipped | 527/69 (92.3%) | 91/113 (19.8%) | 468/314 (70.9%) |

Clamping changed 575,640 of 62,820,165 samples (0.916%, rock 1.705%, by clip 0–4.897%). Against +6 float, Gospel lost 18 snare matches at 4.48% clipped. CoolJazz gained 71 unmatched hats at 0.39%. SpeedMetal gained 8 kick matches and 29 unmatched hats at 0.23%. A pooled kick count hides opposite shifts.

## §2 Snare diagnosis and one candidate
Passive observation of `web/src/audio/{drums.ts:106–116,onset.ts:53–71}` grouped each native rock miss by the furthest stage reached within ±50 ms. Five windows shared an event assigned elsewhere. In 17 no hop met the spectral tilt condition. In 331 at least one met tilt but none cleared the adaptive flux threshold, including all 36 Punk misses. Six reached a candidate. This locates where evidence stops. It cannot identify the physical source of a transient or prove that a lower threshold would recover it.

In a separate scratch run, take only the snare floor and threshold from High (both ×0.87, `web/src/audio/settings.ts:143–164`). Keep all other settings at Mid. Compare at native level to §1 and archived global High.

| Pool | Sensitivity | Snare matches/extras | Precision / recall / F1 | Kick matches/extras |
|---|---|---:|---:|---:|
| 23 | Mid | 815/1064 | .434 / .307 / .360 | 1190/1102 |
| 23 | Snare only High | 972/1317 | .425 / .366 / .393 | 1190/1102 |
| 23 | Global High | 957/1307 | .423 / .361 / .389 | 1260/1954 |
| Rock | Mid | 101/117 | .463 / .220 / .298 | 520/70 |
| Rock | Snare only High | 141/170 | .453 / .307 / .366 | 520/70 |
| Rock | Global High | 137/167 | .451 / .298 / .359 | 545/250 |

The independent trial preserved every Mid kick and hi-hat match, miss and extra. Rock median matched snare delay stayed +3.33 ms. Snare matches rose on 21 clips, but Disco gained just 5 with 66 more extras. Country1 has no snare labels and added 14 extras. Retain Mid pending a blinded comparison on labelled DJ line recordings. The same controls informed this experiment and cannot establish generalization.

## §3 Separate DJ master stress test
Use the 19 local tracks and 49 archived main drop labels from `audio_visual_detectors_2026-12-18.md` §14. Score the first raw fire from −0.5 to +4 s per reference. Native and −12 each found 32/49 with 21 extras. +6 float found 31 with 22 extras. Hard clipping at +6 found 28 with 20 extras. Clipping affected 23.90% of samples (10.73–48.77% per track). Compared with +6 float, five matches disappeared including Bunker at 44.1 s and Full Send at 155.9 s. Sandstorm gained two. Kick events fell from 4,686 to 4,052 across the corpus, including 275 to 184 on Bunker. These tracks lack individual drum labels. Event counts cannot establish accuracy.

## §4 Reproduction and limits
Lead ran the following in `.claude/worktrees/live-dsp-dec19` at the SHA above. Each sweep and trial exited 0.

```sh
for level in native low hot clip; do PROBE_SD=1 LEVEL=$level node scratchpad/live-dsp/mdb.mjs || exit $?; done
for level in native low hot clip; do LEVEL=$level node scratchpad/live-dsp/run.mjs || exit $?; done
PROBE_SD=1 LEVEL=native node scratchpad/live-dsp/mdb-sd.mjs
```

- Worktree `scratchpad/live-dsp/{native,low,hot,clip,sd-high}/mdb/summary.json` records counts, timing, levels and snare diagnostics. DJ runs use `all-48000-60-auto-mid-auto/summary.json` alongside `mdb/`.
- Primary root inputs are `tracks/` and `scratchpad/detector-dec18/mdb/`. The reference directory `scratchpad/detector-dec18/evidence/detector-review/` holds `mdb-all-MIXDrum-48000-60-auto-{mid,high}` and the DJ baseline. All 23 native mix records matched Mid exactly. The lead's DJ summary diff excluding configuration and level metadata exited 0. Logs and exits are in primary `scratchpad/live-dec19/{mdb,drops,snare,native-parity}/`.
- Offline replay excludes capture, browser scheduling, CPU deadlines and display latency. Input clipping in the user's live rig remains unknown. No product or event contract change.

## §5 Lead browser measurements of a stereo source

On 2026-12-19 macOS reported a closed lid, one built-in mono input and a two-output rekordbox Aggregate Device with no input. Neither the microphone nor the user's running browser was opened. For the requested DJ signal I fed known local music to the actual application through Chrome's virtual audio capture device. This tests the device branch in `web/src/audio/input.ts` and the path through the worklet, frame drain and global arrangement detector. Physical capture, USB latency, mixer routing and actual display timing remain untested.

The isolated worktree `.claude/worktrees/live-path-dec19` uses source `ae3e09b` and the main workspace holds ignored evidence in `scratchpad/live-dec19/`. All device captures report stereo at 44.1 kHz with automatic gain, noise suppression and echo cancellation off. Ours, Auto tempo and style, Mid sensitivity, Spectrum held, camera off. Each run used a fresh browser and a dedicated port.

The harness uses 48 kHz stereo PCM16 WAV, a 90 ms 80 Hz marker at 2 s and the music at 4 s. The worklet kick on that marker establishes the time origin. All times below exclude the 4 s header. The marker absorbs detector latency and the virtual input resamples. The times compare events within the recording and cannot give absolute hardware latency. The detector observes the marker and approximately 1.91 s of silence before music. The extra lead and start phase can change its initial state.

| Control · matched / reference (+ unmatched) | Kick | Snare | Hi-hat |
|---|---|---|---|
| Synthetic 174 BPM · device | 48/48 (+1) | 74/80 (+5) | 239/240 (+0) |
| Synthetic 174 BPM · file | 48/48 (+1) | 72/80 (+9) | 239/240 (+1) |
| MDB 80sRock · device | 63/63 (+1) | 2/35 (+0) | 0 labels (+49) |
| MDB 80sRock · file | 63/63 (+1) | 2/35 (+2) | 0 labels (+51) |

The 174 BPM test uses the stored `scratchpad/fx_audio/dnb174-arr.wav` and the default `arrangement()` labels in `web/src/audio/synth.ts`. In the isolated worktree at ae3e09b, Node 22.22.2 ran `node --experimental-strip-types scripts/make-fx.mjs` from web/. The generated WAV matched the original byte for byte with `cmp`, exit 0. See fixture-check/run.log. The annotated impact is at 34.103 s. Device and file fires reached the frame at 34.436 and 34.414 s. The 80sRock reference has cymbal labels but no HH labels. Matching uses ±50 ms with the same one-to-one rule as §1. Six device snare misses in the synthetic fixture occurred in the breakdown roll. The synthetic kick score cannot be used as the kick accuracy of a live DJ set.

### DnB on the virtual input

The single-track excerpts start at the beginning and last 58 s for Bunker, 78 s for Full Send and 65 s for Elevate. The three approximate marks come from `agents/audio-dsp/trackview_2026-11-16.md`.

| Track | Main mark | Kick detections near the mark | Global drop events |
|---|---:|---|---|
| Bunker | 44.1 s | 44.155 s | 22.414 s, 44.479 s |
| Full Send | 67.6 s | 67.428 s, 67.492 s | None |
| Elevate | 55.5 s | 55.185 s | None |

Bunker played as a file gave 22.425 and 44.475 s on the app's heard-time clock. Matched main events were about 0.38 s after the approximate mark on both inputs. The earlier 22 s event is unpaired. The labels do not establish if it is musically wrong. The confidence at the 44 s device event was .585, below the .60 automatic cut threshold. The global event and the decision to cut are separate.

The archived offline trace `scratchpad/detector-dec18/evidence/detector-review/arrange-trace-48000-60-auto-mid-auto/misses.csv` identifies different gates. At 67.6 s Full Send reached 95.4% of required bass contrast. At 55.5 s Elevate lacked a qualifying kick close to the sustained low-end return. The present offline baseline matched the archived replay. These are explanations of the offline misses. The Chrome probe directly observed the events and did not instrument every internal gate.

### Continuous stereo feed

I mixed sections of Bunker, Full Send and Elevate into one stereo stream at their native speeds. Crossfades last 5.517241 s, approximately four bars at 174 BPM. Each channel pair was reduced by 9 dB before the quarter-sine crossfades. The short mix peaks at −4.0 dBFS. It starts Bunker at 27.548276 s, Full Send at 51.048276 s and Elevate at 38.948276 s. Each excerpt lasts 33.103448 s. The longer mix starts Bunker at zero and extends its excerpt to 60.651724 s. It peaks at −3.9 dBFS. No source reset occurs at a transition. Times use the edit offsets above and the source marks in §5. The three marks are approximate, with no claim that all other bass returns are false. A hit uses the historical −0.5 to +4 s window.

| Virtual input | Approximate impact marks, s | Actual global fire times, s | Main impacts matched |
|---|---|---|---|
| Short | 16.552 / 44.138 / 71.724 | 71.716 | Elevate |
| Short, same WAV again | 16.552 / 44.138 / 71.724 | 71.728 | Elevate |
| Longer intro | 44.100 / 71.686 / 99.272 | 22.426 / 44.462 | Bunker |

Each pass matched one of the three marks. The grid near the nine marks read 173.7–175.0 BPM, though grid confidence was sometimes low. A correct-looking tempo alone does not ensure correct section detection. Detection varied with the preceding audio and the launch conditions. The runs do not isolate the causal contribution of every change in sample and frame alignment. In particular, the first mark in the short version precedes the normal 20 s warm-up, while the intro branch can still fire earlier.

Across eight device runs there were zero reported output underruns and no undrained drum events or same-class collisions on the same frame. Per-run median time between the main thread receiving a worklet drum message and draining it into a frame was 7.8–9.1 ms, with p95 of 15.5–16.1 ms. These numbers exclude capture, analysis time, physical output, compositing and the display. No measured gain supports changing the default sensitivity. The first follow-up experiment should log the precise arrangement rejection reasons on the continuous stream. Compare a separate early visual cue from a kick plus a sustained change in drum activity against the current bass-return rule. Check impact errors alongside additional triggers on steady sections, breaks and transitions. Preserve the flash cap and automatic cut policy.

### Runner record

Lead browser command in the isolated worktree's web/ directory at ae3e09b. Each browser invocation exited 0. Set ROOT to the main repository's absolute path. Use a free port per run.

```sh
MODE=$mode PORT=$port LENGTH=$seconds MARKER_S=2 MUSIC_S=4 \
  WAV="$ROOT/scratchpad/live-dec19/input/$name.wav" \
  OUT="$ROOT/scratchpad/live-dec19/$name-$mode" \
  node ../scratchpad/live-input/run.mjs
```

- Both device and file ran for bunker (64 s), dnb174 (52 s, LABELS=dnb174) and 80srock (43 s, LABELS points to MusicDelta_80sRock_class.txt). The two labelled tests used the final scoring hook. For Bunker the optional hook was absent.
- Device only ran for fullsend (84 s), elevate (71 s), mix-clean (94.3 s, repeated with OUT ending in mix-repeat-device), and mix-warm (122 s). Device and file JSON keep hit, drain, frame and source clocks. Input hashes are in fixtures.sha256, final harness hashes in probes.sha256. The recordings used to feed the virtual device stay local.
- At 5df7d41 the lead ran `npm run lint && npm run typecheck && npm test -- --maxWorkers=2` in web/, exit 0, 1,628 tests. See gates-5df7d41/run.log. The application tree is identical to ae3e09b and infernal-echo-detail.
