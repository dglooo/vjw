## TL;DR
Measure a kick-backed raw drop and selective snare recovery independently.
Preserve native fires, cut eligibility, drum timing, presets and flash limits.
Keep each failing or unverified version off. No scene, model, UI or dependency changes.

## Freshness
2026-12-19 · Pick at `30f5ee3`, baseline `eadb6f5`. See `thoughts/spec_veejay_wizard.md` §§2,7, `thoughts/spec_audio_reactivity.md` §§2,4 and `thoughts/_archive/creative-engineering-sdlc-v1.2.md` §4. Use `agents/audio-dsp/audio_live_tuning.md` §§1–4 and the frozen controls in `agents/audio-dsp/audio_live_line_2026-12-19.md` §§1–5.

## §1 Chosen variant and checkpoints
Use one internal boolean per detector, off for rollback. No donor copy. One worktree per step, serial integration. Run `npm run dev` from web/ for each demo.

- CP1 D1 freezes ArrangeIn/Out. Watch Sources on the continuous mix. A fallback gives one raw pulse and decay. Only native confirmation can authorize a cut. Keep LOCK and flash gating. Check director hold and grid phase separately. In `src/app.ts:631–637` any fired value calls `director.fired` and can realign the grid via `sync.downbeat(k)` when f.sync confidence ≥.3 and a kick exists within .6 s. Low confidence of the drop itself offers no isolation.
- CP2 S1 freezes Hit class, time, strength calculation and ordering. Watch the 174 BPM roll and 80sRock snare meter alongside kicks and hats.

## Steps

### §2 [ ] D1 · Raw drop
Invoke the `ponytail` skill (full) before writing code. No dependency. Under web/src/audio/ start with failing `arrange.test.ts` cases for a warmed single kick and sustained return, doubles, spike, gain step, groove, fill, silence, cuts off, seek, time gap and native priority in both orders. Lead runs RED.

In `arrange.ts` shadow the new rule first. Trace low, G, arming and rejection reasons in replay. Require music, cuts, warmup, seek guard cleared and refractory since either pulse. Clear stale trials on interruption. Bound pending kicks, merging doubles within .10 s without postponement. Freeze prior 1.5 s mean RMS and slow low before the kick. Require positive references. At +.50 s try mean RMS +.20…+.50 ≥1.45× prior and each half ≥1.2×, with final .10 s low ≥max(back × G, 2 × frozen slow).

Cancel trials on native fire. Veto pending eligible native rises. Prefer a raw fire once at decision time with .56 and private decay. Never touch native firedAt, conf, intro, arm, build, confirmation or retry. A future native hit cannot be predicted. If replay shows spacing conflicts, test a bounded visual-only fallback via max(native drop, private decay). Assert fired, confirmed, director and grid stay unchanged. Score actual visual rising edges separately against D1 targets. Never count them as raw detections.

### §3 [ ] S1 · Masked snare
Invoke the `ponytail` skill (full) before writing code. Independent of D1. Start with failing `drums.test.ts` cases for masked broadband attacks, hat bursts, empty history, coincident kick, rejected click before a true snare, knob changes and roll spacing. Lead runs RED.

In `drums.ts` reuse the power loop. Compare against preceding 80 ms power means. Try each snare half ≥2×, 150–350 Hz ≥1.5×, upper share ≥.20 and snare growth above active 7–16 kHz growth. Require valid history. Only on qualifying Mid hops scale threshold and floor by .87, then restore. Preserve tilt, peak history, 50 ms gap and ±1 hop crosstalk. Check rejected rescues consuming minGap. No extra FFT, allocations or delay.

## Acceptance mapping
Lead runs `npm run lint && npm run typecheck && npm test` in web/ per step. Record SHA, commands, exits and fixture hashes. Compare off/off, D only, S only and both. Calibrate globally, then freeze before browser checks. Report per-track gains, losses, misses, extras, timing tails, CPU, drain p95, underruns and frame stability across gain, clip and device/file controls. No hardware or generalization claim.

- D1 (§4.5) retain prior marks, ≥2/3 each mix, >32/49 DJ marks (−.5…+4 s), ≤21 extras, same 29 eligible matches, no added cuts or duplicates. Report ±.5 s separately.
- S1 (§4.1) one-to-one ±50 ms. Beat Mid matches and F1 on all 23 and 11 rock mixes without precision loss. Require fewer added extras than High (+253/+53), identical kicks and hats. Inspect Disco, Country1 and roll losses.
- Both (§4.7, pilot §7.1–2,5–6) check timing, stability and gates. Review audible impact against visible response before activation.
