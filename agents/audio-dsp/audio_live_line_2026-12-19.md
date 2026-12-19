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
