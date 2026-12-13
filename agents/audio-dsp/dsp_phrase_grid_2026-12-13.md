# DSP: the phrase grid («квадратура»), the intro and the first drop: feasibility (2026-12-13)

## TL;DR
- **Truth (6 DnB tracks, hand-marked, not ear-checked).** All 41 section lines sit on the 8-bar grid counted from the music's bar 1. 27 of 41 sit on the 16-bar grid, and 12 of 41 sit on the 32-bar grid. Intros are 32, 32, 32, 40, 48 and 48 bars, which is 2 to 3 squares of 16 bars. 13 of 16 drops land on their phrase line. The 3 exceptions are on Andy C: a 2-bar vocal hook opens the line, and the bass hits on bar 3.
- **The app today.**
  - The beat phase is good: p50 11 ms and p90 16 ms while locked, with 0–1 slips per track.
  - The bar phase is arbitrary because nothing detects the downbeat. The app's bar lines fall on true downbeats on 0–77 % of beats per track, and on 19 % of beats in a 15-min mix.
  - The director's sure grid (confidence ≥ 0.6) holds for only 0–37 % of beats. The rest of the time its shots run on a 174-BPM timer, counted from the last cut or switch.
  - Drops: 9 of 16 fire, with 0 false fires. The fire comes +0.24 bar after the impact, and the cut +0.6 bar after it. The first drop fires on 2 of 6 tracks.
- **The cheapest causal fix: take the downbeat from the drop's kick.** All 9 fire kicks round to a true downbeat. After the first fire, 90–100 % of the bar lines are right. Squares counted from that kick land on the true 8-bar grid in 23 of 23 cases where the drop sits on its line. On the hook-first track, 0 of 13 land on it: they come 2 bars late.
- **The candidate phrase comb (causal, 2-bar latency).** One minute after lock, it gets the 8-bar line right 57–100 % of the time on 5 of 6 tracks, and 0 % on Andy C. At confidence ≥ 0.4 it is right 78 % of the time pooled (86 % on the mix), and it gives an answer on 42–50 % of locked beats. Reactive boundary detection does not work: it finds 37 % of the lines at a precision of 0.55.
- **Recommendation.**
  - Keep cutting on the drop.
  - R1: set the downbeat from the drop's kick.
  - R2: count the next shots from that kick.
  - Hold the intro until the first drop, for 48 bars at most.
  - Do not ship the comb now. It reaches ≥ 90 % right before the first drop on only 1 track of 6, and it is confidently wrong on the hook-first track.

## Freshness
- **Date and author:** 2026-12-13, audio-dsp (Opus 5.5).
- **Code:** `dev` @ `0d50fcc`. `web/src/audio`, `app.ts`, `director.ts` and `bind.ts` are unchanged at `8ea523a` (empty `git diff 0d50fcc HEAD`). No product code was touched.
- **Read:**
  - `agents/backlog.md` L20–35 (L27 holds the user's words).
  - `dsp_genre_melodic_2026-11-21.md` L1–40 and L193.
  - `dsp_detector_2026-11-16.md` L1–30.
  - `audio/sync.ts`, `audio/arrange.ts`, `audio/tempo.ts`, `director.ts`, `app.ts` and `bind.ts` (the lines are cited below).
- **Harness:** `scratchpad/phrase/` (git-ignored).
  - `replay.ts` is `../drops2/replay.ts` with a per-frame log added: sync, the arrangement outputs, sub, reese, high, rms, hits and 8 band groups. It runs the app's file chain at 60 fps on the live tree, with Auto on.
  - It used no browser and no dev server.
  - Decoded audio was deleted after every run. `pcm/` is empty.
- **Stale when:**
  - `sync.ts`, `arrange.ts`, `tempo.ts`, `drums.ts` or `director.ts` changes.
  - An ear check by the user moves a line in `truth/`.

## §1 Signals needed (backlog L27, the user 2026-11-21)
The director's "by phrase" mode needs four signals:
1. The bar phase (the downbeat).
2. The 8-, 16- and 32-bar phrase lines (the squares), with a confidence.
3. The intro: its length, or "we are still before the first drop".
4. The first drop and the later drops, on time.

For a DJ mix on line-in, all four must be causal. A file played from its start may use the first sound. Look-ahead means analysing the whole file before playback.

### §1.1 Ground truth (`scratchpad/phrase/truth/*.json`)

**Tracks.** Six DnB tracks from `tracks/`:

| Track | BPM | Length |
|---|---|---|
| Kanine Feel The Vibrat | 174.006 | 145 bars |
| Sub Focus Elevate (SOTA) | 173.996 | 141 bars |
| Andy C Who Like The What | 174.004 | 143 bars |
| Bicep Glue (Kanine bootleg) | 173.996 | 159 bars |
| Kanine Release Me VIP | 174.004 | 128 bars |
| 1991 Full Send | 174.002 | 146 bars |

The tracks run 2:57–3:39.

**Method.** `truth.py` builds the reference; the section lines are marked by hand.
- **Grid.** The global tempo and phase come from `ref.py`, via `../trackview/out/*.ref.npz`.
  - The comb offset stays within −14 to +4 ms per 8-bar block.
  - Six blocks are outliers at 20–46 ms. They are intro starts, breakdowns and an outro end, where kicks are sparse.
- **Downbeat.** Kick and snare folds in `truth.py`. Two of 7 tracks (Kanine FTV and Rumble) were set by hand: the automatic fold put the annotated drops at x.25 or x.5 of a bar.
- **Lines.**
  - Each line is read from `plots/<slug>.png` and from the `bars.sh` table. The plot holds the per-bar dB in 9 bands with block-contrast and Foote novelty.
  - Drops are checked against `trackview/annot.json`.

**Levels.**
- L1: a section line. Drums or bass come in or go out, or a build, a drop, a breakdown or the outro starts.
- L2: an element change on a line.
- L3: unsure. It counts as neither a hit nor a miss.

**Trust.**
- Grid and downbeat: high.
- L1 lines: high.
  - Method: take the 2 bars after the line against the 2 bars before it, skipping the fill bar, and keep the largest change over the 9 bands.
  - At L1 lines (n 40) this change has a median of 11.5 dB (p10 8.1, p90 26).
  - At L2 lines the median is 7.6 dB.
  - At other bars the median is 5.0 dB (p90 13.7).
  - However, 26 % of the other bars step 8.1 dB or more. A level step alone therefore does not find a line.
- L2 lines: medium.
- ⚠️ Nothing is ear-checked. The only check against the user's own marks is Sub Focus drop 2 = bar 107, at 146 s.
- ⚠️ Ambiguous cases, kept as marked:
  - **1991's first drop:** bar 34 (annot alt) or bar 50 (annot main). Both are kept as drops.
  - **Release Me 98:** an alt in annot.json, kept here as a main drop. Bars 90–98 mirror bars 42–50 bar for bar.
  - **Andy C:** does the square start at the hook (bar 33) or at the bass (bar 35)?
  - **Sub Focus:** is the +2-bar splice audible?

**Findings.**
- **Lead-in bar.**
  - 1991 and Release Me open with a 1-bar riser. On those tracks the music's bar 1 is the file's bar 2, so their lines sit on 2+8k.
  - In 1991, the first frame above −20 dBFS and the first kick both sit on file bar 2.00.
  - In Release Me, the riser crosses −20 dBFS at bar 1.81, and the app hears a kick at bar 1.01.
- **Splice.** Sub Focus's lines sit on 1+8k up to bar 41 (drop 1) and on 3+8k from bar 43 on (59, 75, 91, 99, 107, 123, 139). A radio-edit splice adds 2 bars.
- **Fills.** Fills and 1-bar dips end the phrase before the line, for example Bicep's dips before bars 65, 81 and 97. Andy C is the exception: its 2-bar hook opens each drop phrase.

| Track | Intro (bars) | First drop: line / impact | L1 lines | Drops on their line | Breakdown |
|---|---|---|---|---|---|
| Kanine FTV | 32 | 33 / 33 | 17 33 57 65 81 97 113 137 | 3/3 | 81 |
| Sub Focus | 40 | 41 / 41 | 9 33 41 75 99 107 139 | 2/2 | 75 |
| Andy C | 32 | 33 / 35 | 9 17 33 65 81 97 113 137 | 0/3 (all +2) | 81 |
| Bicep | 48 | 49 / 49 | 17 41 49 97 129 | 2/2 | 97 |
| Release Me VIP | 48 (+1 lead-in) | 50 / 50 | 42 50 82 90 98 | 2/2 | 82 |
| 1991 | 32 (+1 lead-in) | 34 / 34 (50 also kept) | 18 26 34 50 82 106 114 146 | 4/4 | none |

**Mix (`truth_mix/mix1.json`, built by `mix.py`).**
- The 6 tracks are mixed DJ-style into 874 s, with 36 L1 lines and 16 drops on one global bar grid.
- Track order: Kanine, Bicep, Sub Focus, Andy C, 1991, Release Me.
- Each next track's first-drop line lands on the outgoing track's last 8-bar line.
- The incoming track fades in over the first half of its intro, and the outgoing track fades out over the second half.

## §2 What exists (measured: `eval_grid.py` on the 6 tracks and mix1)
Per-track numbers are in this order: 1991, Andy C, Bicep, Kanine FTV, Release Me, Sub Focus.

| Signal | Source | Latency / rate | Measured |
|---|---|---|---|
| beat phase | `sync.ts` `beat`; PLL `feed()` L129 | per frame | at conf ≥ .3 and at tempo: \|err\| p50 9 / 11 / 10 / 12 / 12 / 9 ms; p90 19 / 50 / 13 / 16 / 14 / 18 ms<br>drift per 16 bars within ±16 ms; one 48–50 ms block each on 1991 and Andy C<br>slips 1 / 1 / 0 / 0 / 0 / 0 |
| lock | `sync.ts` LOCK .3 (L34); `tempo.ts` | first lock 6.5 / 19.3 / 57.9 / 11.9 / 59.3 / 44.8 s | 3 of 6 tracks first lock at bars 33–44<br>locked on 71 / 53 / 42 / 81 / 60 / 54 % of beats<br>0.67× reading (116 for 174) on Andy C, Kanine and Sub Focus |
| director "sure" | `director.ts` L141–142 (θ .6 for 2 bars); `app.ts` L53 | — | sure on 37 / 16 / 4 / 11 / 0 / 21 % of beats<br>Otherwise shots run on the cueBpm-174 timer (`director.ts` L186), counted from the last cut or switch. |
| bar phase (downbeat) | `sync.ts` L166 `bar = (beat − downbeatOffset)/4` | — | offset set only by the B key (`sync.ts` L199, `app.ts` L304); zeroed by the 16-bar hold reset (L155)<br>app bar lines on true downbeats: 51 / 54 / 0 / 0 / 0 / 77 % of locked beats; mix 19 %<br>The offset holds for long stretches and jumps on relocks (0–3 beats), so it is random per lock. |
| drop (fire → confirmed cut) | `arrange.ts` L175–196; `app.ts` L639–641 (`shouldCut` ≥ .6, L101) | fire +0.23 to +0.26 bar; cut +0.59 to +0.62 bar after the impact | fired 1/4, 3/3, 1/2, 3/3, 0/2, 1/2 = 9/16; mix 6/16<br>0 false fires anywhere<br>first drop fired on 2 of 6 (Andy C, Kanine) |
| fire kick | `arrange.ts` `kickAt` / `kickBeat` (L117, L163) | — | 8 of 9 sit 20–40 ms after the marked downbeat; 1 (Kanine bar 113) sits 77 ms before it (1 beat = 345 ms)<br>All 9 round to the downbeat. |
| breakdown (`sparse`) | `arrange.ts` L136 | ±1.2 bar | starts at −1.00, +0.76, −0.13, −0.47 and +1.21 bars from the 5 marked breakdown lines<br>1991 has no breakdown: its sub never leaves. |
| `build` | `arrange.ts` L156 | — | mean .16–.48 in the 5 sections that are mostly sparse (sparse on ≥ 79 % of beats)<br>mean .00–.06 in the 5 others (sparse on ≤ 33 %), which includes the bass-carrying builds of 1991 and Release Me |
| `energy` | `arrange.ts` L140 | τ 3 s | drop .55–.72; intro .50–.67; breakdown .26–.49 |

### §2.1 Candidates measured offline (the same 6 tracks and mix1; scripts in `scratchpad/phrase/`)

**R1: the downbeat from the drop's kick** (`anchor_bar.py`). R1 replays the B-key path (`sync.downbeat`) at each fire's kick. The score is app bar lines on true downbeats after the first fire, today vs with R1:

| Track | Today | With R1 | n (downbeats after the first fire) |
|---|---|---|---|
| Kanine | 0 % | 100 % | 101 |
| Andy C | 49 % | 90 % | 63 |
| 1991 | 100 % | 100 % | 25 |
| Sub Focus | 100 % | 100 % | 23 |
| Bicep | 0 % | 100 % | 7 |
| Release Me | no fire, so no anchor | — | — |
| mix1 | 19 % | 61 % | 313 |

The first fire comes late on 1991, Sub Focus and Bicep (bars 107–129), so R1 covers only the end of those tracks.

**R2: squares counted from the drop's kick** (`anchor.py`). The score is predicted lines on the true 8-bar grid.

| Count step | Tracks with the drop on its line | Andy C | mix1 |
|---|---|---|---|
| every 8 bars | 23/23 | 0/13 (all +2 bars) | 31/74 (42 %) |
| every 16 bars | 10/10 | 0/6 | 15/36 |

Only 31 % of the predicted 8-bar lines (44 % at 16 bars) meet a marked L1/L2 line. A grid line inside a drop often has no change.

**C2: the phrase comb** (`phrase.py` with `EV=skip NA=2`; confidence gate in `gate.py`). It is causal.
- **Inputs.** The app's beats while locked (conf ≥ .3), and an 11-dim log-level vector per beat, z-scored causally.
- **Downbeat.** A 4-slot kick/snare comb (a kick on 1, snares on 2 and 4), plus the fire's kick.
- **Line evidence.** The 2 bars after a candidate line against the 2 bars before the fill bar, plus the fill bar's outlier score. This feeds an 8-slot comb over the bar index with τ = 32 bars.
- **Latency.** 2 bars.

| Measure | 1991 | Andy C | Bicep | Kanine | Release Me | Sub Focus | mix |
|---|---|---|---|---|---|---|---|
| downbeat right (locked beats) | 71 % | 89 % | 95 % | 95 % | 92 % | 71 % | 76 % |
| 8-bar line right | 45 % | 0 % | 53 % | 89 % | 71 % | 52 % | 53 % |
| 8-bar, 1 min after lock | 57 % | 0 % | 93 % | 100 % | 84 % | 97 % | 51 % |
| 8-bar, within ±1 bar | 88 % | 48 % | 83 % | 91 % | 88 % | 60 % | 63 % |
| 16-bar line right | 45 % | 0 % | 44 % | 89 % | 78 % | 52 % | 53 % |
| ≥ 90 % right from | 151 s | 201 s | 111 s | 15 s | 180 s | 100 s | — |
| at conf ≥ .4: right / gives an answer | 97 / 29 % | 0 / 49 % | 94 / 26 % | 99 / 86 % | 67 / 6 % | 84 / 42 % | 86 / 50 % |

- **Confidence.** conf8 = (best − 2nd best) / best. Pooled over the 6 tracks, by gate:

  | Gate | Right | Gives an answer (share of locked beats) |
  |---|---|---|
  | ≥ .3 | 71 % | 50 % |
  | ≥ .4 | 78 % | 42 % |
  | ≥ .5 | 78 % | 38 % |
  | mix, ≥ .5 | 99 % | 32 % |

  Andy C is confidently wrong.
- **The mix, per 64 bars at ≥ .4.**
  - Bars 1–192 (Kanine, Bicep): 97–100 % right.
  - Bars 193–256: 64 % right.
  - Bars 257–320 (Sub Focus after its splice): 0 % right while it gives an answer on 49 % of beats.
  - Bar 321 to the end: no answer, although the sync is locked on 28–54 % of those beats.
- **Reactive boundaries.** These are "a change happened at this line" events at the comb's lines, at THR 1.2–2.0.
  - L1 recall: 13–15 of 41.
  - Precision: .51–.55.
  - At any bar line: precision .36–.48. On the mix: 7/36 at .57.
  - Not usable for cuts.
- **v1** (`phrase_v1.py`, a per-beat novelty comb mod 32 beats): the 8-bar line is right 0–26 % of the time. Novelty smears ±1 bar around a line, and the fill bar before the line wins.

**A file played from its start (causal, but not available on line-in).**
- The first frame above −20 dBFS sits on the music's bar 1 on 5 of 6 tracks. Release Me's riser crosses it 0.26 s early, at bar 1.81.
- Counting 8-bar lines from that frame gives the true grid:
  - over the whole track on 4 of 6 tracks (1991, Andy C, Bicep, Kanine);
  - on Sub Focus only until its splice (bar 42 of 141);
  - on Release Me 0.26 s early throughout.

**Look-ahead (the whole file analysed first).**
- The automatic part of `truth.py` (grid and downbeat fold) gives a grid within −14 to +4 ms per 8-bar block. Its downbeat was right on 5 of 7 tracks without help.
- ⚠️ An automatic line finder over the whole file was not built or scored.

**Cost.** ⚠️ Not measured.
- R1 and R2 add a few operations per fire.
- C2 adds an 11-dim mean per beat (about 3 beats per second at 174) and a few comb updates per bar.
- For scale: `melody.ts` costs 38 µs per frame in Node (`dsp_genre_melodic_2026-11-21.md` M2).

**Prior art** (titles and URLs only; numbers not reproduced):
- Vande Veire & De Bie 2018, "From raw audio to a seamless mix: creating an automated DJ system for Drum and Bass", https://doi.org/10.1186/s13636-018-0134-8.
- Yadati, Larson, Liem & Hanjalic 2014, "Detecting Drops in Electronic Dance Music", ISMIR 2014, https://archives.ismir.net/ismir2014/paper/000297.pdf.

## §3 Gaps
1. **No downbeat detection.** App bar lines are right only by chance (0–77 %). Every bar-based switch, including today's 128-bar shots, can land 1–3 beats off.
2. **The sure grid is mostly off** (0–37 % of beats; never on Release Me). The timed fallback counts from the cut frame, which comes +0.6 bar after the drop, so the next square switch lands 0.6 bar late.
3. **The first drop fires on 2 of 6 tracks.** The misses are Bicep 49, Sub Focus 41, Release Me 50 and 1991 34. A mix loses more drops in its overlaps (6 of 16 fire).
4. **Late lock.** On 3 of 6 tracks the sync locks at bars 33–44, so most of the intro has no bar count.
5. **Reactive phrase boundaries do not work:** recall 37 % at precision .55.
6. ⚠️ **Thin evidence.** The marks are not ear-checked. There are no phrase marks outside DnB (Rumble was replayed but not marked). The only mix is synthetic and phrase-aligned. A real set recorded on line-in (EQ swaps, tempo rides, unaligned phrases) is not measured.

## §4 Risks (genre traps)
- **Hook-first phrases (Andy C).** The bass hits 2 bars after the line. Drop-anchored squares come 2 bars late, and the comb is confidently wrong on them.
- **Edit splices (Sub Focus, +2 bars).** "Count from the start" and "count from drop 1" both break. The next fire re-anchors R2 (Sub Focus drop 2 at bar 107 does).
- **Lead-in risers (1991, Release Me).** "Bar 1 = the first sound" can be off by up to 1 bar. Release Me's first kick is in the riser.
- **The 0.67× reading** (116 for 174) on 3 of 6 tracks. Bars counted at 116 run 1.5× slow. The sure gate and the cueBpm timer hide this today. Lowering the director's θ to .3 would expose it. At conf ≥ .3 the phase is good (p90 16 ms), so a lower θ is possible, but it needs a tempo check first.
- **The cueBpm timer assumes 174.** On the timed path, a track at 172 BPM ends a 16-bar shot 0.18 bar early, and a 128-bar shot 1.5 bars early. Our 6 tracks run at 174.00, so this was not measured.
- **`energy` does not tell an intro from a drop** (intro .50–.67, drop .55–.72). Do not hold the intro on low energy.
- **Bass-carrying builds** (1991, Release Me). `build` stays .00 and `sparse` does not fire, so "hold while it builds" never triggers.
- **The R1 offset is fragile.**
  - The 16-bar hold reset (`sync.ts` L155) zeroes it.
  - A renumbered beat count breaks it.
  - It overwrites a user's B-key press at every fire. ⚠️ Open question for the plan: should a fire override a manual B press?

## Recommendation
These are director rules, safest first. All are causal and work on a file and on line-in, except rule 4.
1. **Keep the drop cut** (confirmed, ≥ .6). It gave 0 false fires on 6 tracks plus the mix, and it lands +0.6 bar after the impact.
2. **R1 (S, `app.ts`): set the downbeat from the drop's kick.**
   - On `arrangeOut.fired`, call `sync.downbeat(kickTime)`, using the on-beat kick ≤ 0.6 s before the fire, as in the simulation.
   - The arrangement already holds that kick as `kickAt` (L117, L163). `app.ts` feeds the same `kick` flag (L530), so it can keep the kick time itself.
   - Expected: 90–100 % right bar lines after the first fire.
   - Re-apply after a sync reset, from the stored kick time.
3. **R2 (S, `director.ts`): count the shot from the kick, not from the cut frame.**
   - On the sure path, R1 is enough. `cut()` sets `last = null`, and the next update sets `switchedBar = floor(bar)`. That is the drop's bar, because the cut comes < 1 bar after the impact.
   - On the timed path (the director is sure on only 0–37 % of beats), add `cut(id, at?)` and use `switchedAt = at`, so that the timer counts from the drop's kick instead of the cut frame.
   - `AUTO_BARS` (8–128, L13) are already multiples of 8 bars.
   - Expected: switches on the true 8-bar grid in 23/23 cases where the drop sits on its line; 2 bars late on hook-first tracks.
4. **Intro hold (S, `director.ts`, with the first loud frame's time from `app.ts`; a file played from its start, and the first track of a set).**
   - Make no timed switch before the hold ends.
   - The hold ends at the first confirmed drop, or 48 bars after the first frame above −20 dBFS (66 s at 174), whichever comes first.
   - Measured on the 4 tracks whose first drop the app misses:
     - Bicep: on the drop line (bar 49.02).
     - 1991: on the drop line (bar 50.00).
     - Release Me: 0.26 s early (bar 49.81).
     - Sub Focus: 8 bars after the missed drop at 41, and 2 bars off its post-splice grid.
   - This is a bet on the genre's convention, not a detection.
5. **Do not ship the C2 comb now (YAGNI).**
   - It is ≥ 90 % right only 15–201 s after the start. That is before the first drop on 1 track of 6.
   - It is confidently wrong on the hook-first track and after the splice.
   - Keep `scratchpad/phrase/phrase.py` + `gate.py` as the A/B baseline for a later epic. Revisit if line-in sets show long stretches without a fire.

**Shape.** No new module is needed for rules 1–4.
- One event: the drop anchor `{ at: number /* s, the fire's kick = bar 1 of the square */ }`.
  - It goes from `app.ts` into `sync.downbeat(at)` and `director.cut(id, at)`.
- Optional, add only when a scene asks for it: a bindable ramp `phrase` in the timing group: `((bar − anchorBar) mod 8) / 8`, 0..1. It never flashes.
- Test set for the step (SDLC §4): `scratchpad/phrase/out/base_*.json` (the replay of the same 6 tracks and mix1) with `eval_grid.py` and `anchor_bar.py`, before and after.

## STATE entry
audio-dsp phrase study done, `agents/audio-dsp/dsp_phrase_grid_2026-12-13.md`: 6 DnB tracks hand-marked (41/41 section lines on the 8-bar grid, intros 32–48 bars, 13/16 drops on their line, Andy C hook-first +2). App: beat phase p50 11 ms, bar phase random (0–77 %), director sure 0–37 %, drops 9/16 with 0 false, first drop 2/6.
Next: Tier 2 step: R1 `sync.downbeat` at the drop's kick, plus R2 `director.cut(id, at)` (shots counted from it), plus an intro hold (first drop or 48 bars). The C2 comb is not shipped (78 % right at conf ≥ .4, wrong on hook-first). Ask the user by ear: does Andy C's square start at bar 33 (hook) or bar 35 (bass)?
