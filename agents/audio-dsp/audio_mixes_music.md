## TL;DR
- Blind review of 2,418.28 s of stereo audio identified 20 likely structural returns, 37 ambiguous changes and 17 negative controls. These are acoustic proxies without human annotation.
- In a 200 ms window, at least two bands rose by 3 dB at 16/20 returns. All four rose at only 1/20. A simultaneous rise helps, but a strict rule loses musically plausible events.
- Peak attack strength was similar at returns and negative controls. Consider what was missing and what persisted before the hit.
- The reference is frozen for comparison. Runtime behavior, latency and CPU remain unmeasured in this blind lane.

## Freshness
LC-D2, 2026-12-20, base `af8272a`. Scope follows `thoughts/spec_live_controls.md` §2 R4–R5, `thoughts/spec_veejay_wizard.md` §2 and `thoughts/_archive/creative-engineering-sdlc-v1.2.md` §4. Revisit if file hashes or target semantics change. No product code, runtime traces, detector reports or human labels informed this selection.

## §1 Frozen reference

`scratchpad/mix-music/markers.json` version `LC-D2.music.1`, SHA-256 `76e35b6f7c26e6a0009cd362bbd334031d6323ba2edd2332ae7bd13cd8dc5b45`. Each item of `files` stores exact basename, seconds, SHA-256 and `markers`. Each marker has `t` in seconds from file start, `kind`, `confidence`, symmetric `tolerance` in seconds and `reason`. Full-file analysis, selective labels. All times below are seconds.

| Mix | Basename in donor/mixes | Length | Return targets |
|---|---|---:|---|
| 1 | 01 REC-2026-12-20.wav | 597.02 | 68.96, 460.73, 547.74, 591.31 |
| 2 | 01 micron2.wav | 1040.32 | 66.01, 261.25, 326.33, 413.10, 437.50, 480.89, 700.53, 743.92, 811.71 |
| 3 | 01 micron3.wav | 780.94 | 70.55, 197.82, 262.85, 371.08, 511.86, 614.26, 636.10 |

| Mix | Ambiguous changes | Negative controls |
|---|---|---|
| 1 | 55.19, 110.11, 131.88, 175.08, 262.13, 305.67, 392.38, 504.25, 558.67 | 140.72, 156.03, 183.58, 222.68, 242.06 |
| 2 | 59.07, 87.71, 130.74, 158.20, 216.11, 282.95, 448.33, 491.73, 521.57, 545.64, 556.81, 589.40, 611.04, 662.57, 673.42, 767.65, 855.08, 898.48 | 139.22, 310.06, 395.81, 711.38, 753.40, 779.16 |
| 3 | 56.87, 177.29, 251.97, 364.15, 392.74, 435.71, 500.48, 590.38, 677.00, 723.01 | 81.41, 96.30, 118.97, 246.55, 530.47, 699.67 |

- **Return** means a salient attack after a local withdrawal, followed by roughly two bars (2.7 s) of sustained or recurring low end with renewed rhythmic or spectral support. High confidence refers to this pattern. A DJ may skip a small return. Mix 1 at 591.31 ends shortly after this minimum.
- **Ambiguous** covers bass-only phrases, partial returns, repeating short cuts and pickups such as the rolls at 59.07 in mix 2 and 364.15 in mix 3. Review ±0.70 s separately.
- **Negative** covers 15 strong attacks in a continuing loud groove and two isolated hits with little rhythmic follow-through at 310.06 in mix 2 and 246.55 in mix 3.
- For each return match the nearest unused fired event within ±0.35 s, about one pulse. Report signed offsets and duplicate fires. Count occupied negative windows separately with the same tolerance. Report other events per minute as unmatched. Unmarked time has no exhaustive labels. Global precision and F1 would be misleading.

## §2 Offline method

From `scratchpad/mix-music/`, use Python 3.14 with NumPy 2.5.5 and SciPy 1.18.1, available in `../dj-analysis-dec18/.env/bin/python`. Run the following scripts in order. All work is local.

1. `features.py` hashes the original WAVs and extracts stereo power from 50 ms Hann transforms every 10 ms. Both channels contribute separately. Group bins into 20–100, 100–280, 280–3200 and 3200–22050 Hz. Boundaries are lower inclusive. Band activity estimates neither source count nor instrument identity.
2. `profile_music.py` and `scan.py` survey the full timeline. Attack flux averages positive 30 ms changes above 1 dB in log-spaced spectral groups with a per-group floor. The autocorrelation peaks recur near 0.34 and 1.35–1.36 s. Repetition estimates the geometric mean of paired positive flux above 0.7 at the longer lag ±20 ms. Count attack peaks above 2 separated by ≥100 ms.
3. `bars.py` and `measures.py` inspect shortlisted transitions against the preceding phrase and following bars. Candidate ranking blends positive changes over 1.2, 2.68, 5.38 and 10.8 s. Hand-select from these numerical profiles and align to nearby attacks. The 15 loud controls require a stable pattern on both sides and <1 dB total change.
4. `freeze.py` records the fixed selections and checks marker bounds and non-overlap. `evidence.py` generates `evidence.csv`. `repeats.py` checks related passages. No audio or scripts belong in the product.

## §3 Testing the simultaneous-entry idea

Immediate change compares average power in [−50,+150) ms against [−1450,−100) ms around the marker. Sustained change compares the next and preceding 2.7 s. Individual sustained bands use mean dB of 100 ms smoothed power to reflect occupancy. Overall change uses dB of mean total power. Peak flux uses ±100 ms. These diagnostics use future context.

| Measurement | Returns (20) | Ambiguous (37) | Controls (17) |
|---|---:|---:|---:|
| ≥2 immediate band rises of ≥3 dB | 16 | 20 | 0 |
| ≥3 immediate rises | 6 | 7 | 0 |
| ≥2 sustained rises | 15 | 19 | 0 |
| Total power increases ≥3 dB | 11 | 2 | 0 |
| Attack count increases ≥1 per second | 11 | 20 | 1 |
| Median peak flux | 14.72 | 6.34 | 14.48 |
| Median total power change, dB | +3.39 | +1.46 | +0.06 |

At 68.96 in mix 1 and 70.55 in mix 3 total power fell 0.21 and 0.55 dB respectively. Sustained sub activity rose about 17 dB and attacks roughly doubled. At 413.10 in mix 2 the attack rate fell from 5.9 to 4.8/s while total power rose 4.78 dB. A single loudness or drum-count threshold misses part of this range.

Selection uses related features and deliberately stable loud controls, so these counts describe selected cases only. Some material repeats. For example, flux around 261.25 in mix 2 and 197.82 in mix 3 correlates at 0.963 over 5.4 s with ≤100 ms alignment adjustment. Six similar pairs appear in `repeats.txt`. A split by file alone can leak musical content.

## §4 Causal trial for R5

Track a slow reference for each band and a shorter recent level. Remember which bands or rhythmic attacks receded over roughly one to two bars. At a fresh attack, reward recovery of those specific cues. Weight bass and renewed rhythmic texture separately. Adjacent bass bands can reflect a single source. Reduce the score if the same strong pattern already persisted. Allow an immediate candidate when evidence is strong and test a short causal confirmation for weaker cases. Measure any added delay separately. A staged return may still need a human cue.

Compare continuous replays of the same files and the earlier 19-track set, including the existing hard negatives. Keep the event, visual envelope and consumer reaction separate. Record matched and lost returns, new negative hits, extra fires, timing distributions, repeat stability and CPU per block. Preserve rollback. A human should check the low-contrast returns, repeated fills, and the isolated accent pair before treating these labels as creative acceptance.
