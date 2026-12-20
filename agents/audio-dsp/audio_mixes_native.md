## TL;DR
The native detector fired 13 times in 40 min 18.275 s. Each fire entered cue 3 on the same frame in the armed SLIT VISION II loop.
Two additional REC accents reached the visual envelope alone. First native fires were 371–461 seconds into the files.
Seven rejected native candidates clustered inside six seconds of micron3. Lowering the final threshold alone cannot cover the long earlier gaps.
These are unlabeled observations. The independent musical markers were unavailable to this analysis.

## Freshness
2026-12-20 · LC-D1 · af8272a4a3833d9be6efb0aa5ebad3ec9834be71 · clean web tree · Node 20.20.2.
Scope follows `thoughts/spec_live_controls.md` §2 R4–R5, `thoughts/spec_veejay_wizard.md` §2.1–2.2 and `thoughts/_archive/creative-engineering-sdlc-v1.2.md` §4. Compare `agents/planner/plan_live_tuning.md` §§4–5.

## §1 Continuous baseline
Seconds refer to WAV start. Each file starts with fresh state. Every stereo frame feeds the native worklet body in 128-sample blocks at 44,100 Hz. Only the final partial block receives zero padding. The replay uses the prior DJ harness's 1,024-point Blackman analyser approximation, 60 Hz steady frames, device-style draining, Auto/Mid, live tempo feedback, analysis enabled and no manual controls. The real director runs the factory loop from t=0. Browser scheduling, rendering, physical latency and other Set recipes remain unmeasured.

| File | Seconds | Music warm at | Kick / snare / hats | Native candidates | Visual edges | Fires / confirmed / Set drops | Timer entries |
|---|---:|---:|---|---:|---:|---|---:|
| 01 REC-2026-12-20.wav | 597.020 | 20.950 | 753 / 1091 / 1785 | 3 | 5 | 3 / 3 / 3 | 31 |
| 01 micron2.wav | 1040.315 | 20.933 | 1243 / 1523 / 2793 | 9 | 9 | 9 / 9 / 9 | 52 |
| 01 micron3.wav | 780.940 | 20.733 | 951 / 795 / 1749 | 8 | 1 | 1 / 1 / 1 | 44 |

- REC fired at 461.067, 548.083, 591.633. Visual-only crossings occurred at 393.067 and 437.617.
- micron2 fired at 413.433, 437.850, 481.217, 530.067, 700.850, 768.650, 813.100, 855.400, 1008.983.
- micron3 fired at 371.417. All 13 confirmations followed at +0.500 s. Ten had confidence ≥.60 for an otherwise eligible playlist cut. Three below .60 still switched the Set.

A candidate is one contiguous native `hit` episode within a single rise before the confidence test. A visual edge crosses .25 upward on the source before binding. Separate half-second mixed-cue trials completed 604, 942 and 870 times respectively. Only the two REC trials passed. These counts describe the algorithm. A detector hit does not establish a musical return or identify a deck.

## §2 Where a return can disappear
`web/src/audio/arrange.ts` lines 57–60, 222–277. A cut needs 1.5 s below .3 of groove with cuts enabled. Sparse needs 6 s below .6 of groove. Both require 20 s of music. The intro can bypass that warmup after 6 s with a beat at the kick. A rise needs held bass ≥.6 of groove and ≥4 times the reference for .1 s near a kick. A fire needs confidence ≥.56 and starts a 20 s refractory period.

Of 2,947 kick frames, 33 preceded warmup, 302 more were within refractory, 704 more lacked an intro grid and active arm, 1,154 more lacked an arm outside intro, and 754 had a live or grid-backed path. This ordered classification uses the frame of the kick. Eligibility can change before the return. Kicks are not drop labels.

At REC 393.067 and 437.617 the held low/reference ratios were 2.245 and 1.994. The visual comparator saw the bass floor at 4.33× and 3.62× its earlier low, body RMS at 1.55× and 1.50×, and treble at .74× and 1.16×. It emitted .56 at kick +.5 s without touching native fire (`arrange.ts` lines 124–183, 287–294). Both are marginal on RMS. A lift can also mean a layer change.

On micron3 all seven failed candidates fell between 636.517 and 642.200. Peak scores ranged from .4434 to .5089. At 641.783 the section was 6.17 s, low/reference was 8.66, build peak .371 and beat confidence zero. The missing beat contributed neutral .5 alignment. Multiple rises here might belong to one phrase.

`web/src/app.ts` lines 651–658, 715, 739–741 and 780 send a fire with analysis enabled to the Set director. Native fire also affects grid and preset timing. Confirmation gates playlist cuts outside an armed Set. `web/src/director.ts` lines 196–200, 217–268 resolve the drop target and respect manual actions, veto, fades, hold and timed cues. No fire was lost at this boundary in this replay.

## §3 Reproduction and trial
From the repository root, set TARGET to the absolute candidate worktree and OUT to a fresh path inside the main scratchpad. The following exploratory runs both exited 0 on af8272a.

```sh
TARGET="$PWD" OUT="$PWD/scratchpad/mix-native/probe" DIAG=1 node scratchpad/mix-native/run.mjs
TARGET="$PWD" OUT="$PWD/scratchpad/mix-native/plain" DIAG=0 node scratchpad/mix-native/run.mjs
```

The two summary.json files matched exactly on PCM SHA-256, 106,645,948 sample frames, 833,174 blocks, hit counts, style switches, visual edges, fires, confirmations and every Set entry. The uninstrumented replay measured 10.96–12.01 µs mean elapsed per analysis block and .34–.71 µs per arrangement frame across files. Whole-process CPU including replay overhead was 24.10–25.64 µs per block. These are offline means. DIAG=1 adds per-frame CSV and internal counters. It checks exact source anchors. DIAG=0 runs unmodified modules.

Freeze approximate return, ambiguous and negative markers independently before scoring. Verify complete WAV hashes separately. Run `node scratchpad/mix-native/compare.mjs "$FROZEN" "$OUT/summary.json"`. The CLI maximises ordered one-to-one return matches, then minimises total absolute delay for both ± marker tolerance and −.5 to +1 s. It reports first return, signed median, unmatched events and separate negative and ambiguous marker overlaps. CSV attribution reports the furthest native stage in the live window. Scoring was self-checked on synthetic timestamps only. Precision, recall, false triggers and musical delay remain unknown here.

Trial an optional Set-only event after a sustained, kick-backed lift against recent music. Compare both bass and broadband changes, reject proportional treble lifts and cluster repeated rises. Keep native fire, sync, cuts, post effects and default behavior intact. First check whether the two visual-only lifts correspond to returns. Simply forwarding existing visual accents can add at most two here. Test the identical files, prior 19-track controls, hard negatives, 30/60 Hz, repeats, levels and real-time Chrome replay. Report lost matches, new events and CPU before adopting. Retain an explicit off switch.
