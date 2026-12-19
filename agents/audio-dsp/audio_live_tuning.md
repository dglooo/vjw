## TL;DR
Test a kick followed by sustained bass and a local increase in frame RMS as a second route to a raw drop.
Keep all existing cut decisions on the native path. Reject the trial if new pulses duplicate or displace strong drops.
Test a small snare threshold concession only on broadband attacks with a rising body. Keep Mid and the existing timing.
These are hypotheses for paired replay. No candidate has been scored.

## Freshness
2026-12-19 · Base `eadb6f5`. See `thoughts/spec_veejay_wizard.md` §2, `thoughts/spec_audio_reactivity.md` §§2,4 and `thoughts/_archive/creative-engineering-sdlc-v1.2.md` §4. Freeze the labels and recordings in `audio_live_line_2026-12-19.md` §§1–5 and `audio_visual_detectors_2026-12-18.md` §§2,4,12. No physical line input or held-out validation.

## §1 Evidence from the mixed stream
Read the three existing `scratchpad/live-dec19/{mix-clean,mix-repeat,mix-warm}-device/device.json` traces at ae3e09b. For diagnosis only, take the nearest detected kick to each approximate impact. Use hit wavS minus 4 s and frame heardS minus alignment.contextMinusWavS minus 4 s. Compare arithmetic mean frame RMS in [kick + .20, kick + .50) s with [kick − 1.50, kick). The table gives the ratio rounded from means in thousandths, ordered clean, repeat, warm.

| Mark | Kick offset, ms | RMS ratio | Baseline hits |
|---|---|---|---|
| Bunker | +59 / +59 / +55 | 1.29 / 1.29 / 1.31 | warm |
| Full Send | −110 / −110 / −108 | 1.73 / 1.64 / 1.70 | none |
| Elevate | −308 / −314 / −312 | 2.13 / 2.07 / 2.08 | clean, repeat |

Full Send has no further kick until +865…867 ms. Elevate has one kick within ±1 s. A required second kick misses both early impacts. The first short Bunker mark at 16.552 s precedes the regular 20 s warmup. Grid confidence on its second pass was .062 at the kick drain. The offline Full Send contrast peak (.954 of threshold) and Elevate kick-proximity failure describe individual files. The stored device frames lack held low, G and arming state. Log those before attributing mixed-stream misses to specific gates.

## §2 Candidate D · raw drop
Use existing `ArrangeIn` only (`web/src/app.ts:630`, `audio/arrange.ts`). Try every eligible kick causally. Require music, cuts on, warmup elapsed, no seek guard, and ≥20 s since either fire. No extra grid veto for a warmed mixed stream. Keep native intro and native detection unchanged. Use elapsed time, clear pending evidence on silence, seek, discontinuity or disabled cuts.

1. Freeze prior 1.5 s mean frame RMS and pre-kick 1 s low EMA (existing slow) at the kick. Require positive references. Coalesce kick doubles within .10 s. Track a bounded pending window so that the next kick cannot postpone evaluation forever.
2. At +.50 s test mean RMS from +.20 to +.50 ≥1.45× the frozen reference, plus held low ≥ max(back × G, 2 × frozen slow) continuously over the last .10 s. Require the RMS lift in both halves of the window to reject a spike (try ≥1.2× per half). No retroactive timestamp. Check against the actual mix trace before tuning. RMS and low are correlated, so a gain jump and a bass stab are required negatives. Bunker remains a native control. Do not reduce warmup or ret globally.
3. First shadow the result. Give the legacy detector priority and cancel pending trials on native fire. For a qualifying fallback alone, use a private decay timestamp and the existing minimum confidence (.56, below .60) for one fired pulse and matching drop decay. Never promote or fabricate confirmed. Never alter native confidence, firedAt, intro, arm, peak, wait, retry or cut state. A shared firedAt can suppress a real drop 19 s later. Writing conf can corrupt an outstanding confirmation. A private cooldown protects later native fires but permits a second pulse if native follows. Veto the fallback while a qualifying native rise is pending, explicitly test both orderings and reject activation on duplicates or a refractory violation. There is no causal guarantee against an arbitrary future native fire. If strict shared spacing conflicts with preserving native fires, leave D in shadow. Even a weak raw pulse affects director.fired, sync.downbeat and donor input in app.ts. Check those effects separately. Keep LOCK, governor and flash limits.

## §3 Candidate S · masked snare/clap
Of 359 rock misses, 331 never crossed the adaptive threshold on tilt-eligible hops. Unconditional snare High gained 40 matches and 53 extras on rock, including a separate +66 extras on Disco outside rock. Use the existing FFT power loop in `audio/drums.ts`. Compare each configured snare-band half and the 150–350 Hz body against its own preceding 80 ms power EMA. Start with both halves ≥2× and body ≥1.5×, after valid nonzero history. Require up/band ≥.20 for rescue. Exclude hat-dominated bursts by requiring the snare-band power ratio to exceed the 7–16 kHz ratio (ignore a silent hat band). Probe exclusions on true simultaneous attacks. These ratios are unmeasured starting points.

Only with that evidence, try .87× the current Mid snare threshold sum (mean × threshold + floor) on that hop. Reuse the same detector and its live knobs. Restore normal knobs each hop. No extra FFT, allocations per hop, public API, or additional delay. Keep Low/High and higher-floor profiles untouched in the first trial. Preserve tilt veto history, three-hop peak, 50 ms spacing, ±1 hop crosstalk, strength and original time. Check rescued clicks stealing the next native hit through minGap even when crosstalk rejects them.

## §4 Proposed decision rule
Use independent internal version switches, reference off/off, D only, S only, then both. Log SHA, commands, exits, switches and fixture hashes. No new user settings. Use the exact runs in `audio_live_line_2026-12-19.md` §§1–5. Report per-track losses too.

- D needs ≥2/3 on each short repeat and warm pass, retaining prior marks. Require improvement over 32/49 on the 19 native files without exceeding 21 unmatched, retaining the 29 matched cut-eligible marks and no extra cut eligibility. Score first one-to-one raw fire −.5…+4 s, report ±.5 s count, median and late tail separately. Labels are approximate and incomplete. Check teaser, steady groove, disabled cuts, silence, seek, short fills and gain-only jumps. No automatic cuts from D.
- S needs better F1 than .360 on all 23 mixes and .298 on 11 rock mixes, precision ≥.434 and .463 respectively, more matches than 815 and 101 and fewer added extras than snare-only High (+253/+53). Keep kick and hat event streams identical. Audit Disco and zero-snare Country1. Use original times, one-to-one same-class ±50 ms maximizing pairs then minimizing absolute error. Report timing tails and 174 BPM roll losses.
- Repeat −12, +6 float and clipped, synthetic and device/file controls. Report CPU per block, p95 drain time, underruns, and frame stability. CPU baseline unknown. Keep any failing switch off. No claim of generalization from these development examples.
