## TL;DR
Test Variant A as an additive, optional local-file path; native analysis remains the control.
R1–R4 cover option, worker inference, three-class fusion, and transport/reset safety.
R5 covers frozen labelled replay plus browser feasibility and fallback evidence.
Runtime performance and first-play coverage remain UNKNOWN until the S3 probe.

## Freshness
2026-12-19; source commit 85d0d8b. Inputs: `thoughts/spec_adtof_v1.md` §§1–2, `agents/system-designer/design_adtof_v1.md` §§1–2,4,6, `agents/architecture-skeptic/challenge_adtof_v1.md` §§1,3, `agents/audio-dsp/audio_adtof_v1.md` §4.

## §1 Requirements matrix

- **R1 — option/provenance:** default, invalid, and disabled settings select native-only; local-file/Ours shows each status (needs file, preparing, ready, fallback reason); model, NOTICE, terms, and runtime licence are recorded.
- **R2 — bounded local inference:** a supported file completes worker inference off the render thread with one bounded window and finite, correctly shaped output; playback remains responsive. Oversize, long, unsupported, decode, worker, shape, timeout, and broken-WASM cases fail closed to native with no network request.
- **R3 — fusion/parity:** kick, snare, and hat events reach existing bindings; native decisions, tempo, bands, controls, drops, donor paths, and flash limits remain unchanged when ADTOF is off. With it on, count at most one visible restart per class per frame; verify ±40 ms inclusive suppression, 41 ms acceptance, ties, rolls, simultaneous classes, and unscaled envelope decay.
- **R4 — clock/lifecycle:** file-clock projection matches known attacks at 44.1 and 48 kHz; no events occur while paused, stalled, seeking, or after a >100 ms gap. Seek, replay, track/device switch, disable, error, and disposal clear tails/pairs and reject stale jobs without catch-up bursts; include time zero only on fresh ready start.
- **R5 — evidence:** replay all 23 frozen MDB mixes and the separate 11-rock subset in A/M/B modes. Report per-class and pooled TP/FP/FN, precision/recall/F1, signed median and absolute p95 timing, delivered-frame counts, suppressions, misses, and SHA/command/exit evidence. Do not claim DnB accuracy without labels.

## §2 Coverage IDs

- **C1:** settings/status/provenance; native default, file eligibility, preparing/ready/fallback, missing/invalid option.
- **C2:** worker bootstrap and inference; cold dev plus built subpath, zero external requests, full/partial windows, seams versus full PCM, finite shape, limits, repeated replacement, broken WASM, silence, and long-file boundedness.
- **C3:** fusion and envelope; native/model order, ±40/41 ms, ties, rolls, simultaneous classes, duplicate suppression, h.t boundary tolerance, sensitivity/heat parity, and flash cap.
- **C4:** transport and replay; pause/resume, seek, stall, replay, source/device switch, disable, failure, disposal, stale callback, 44.1/48 kHz clock trace, local DnB playback, and native-only parity.

## §3 Coverage

| Requirement | Plan steps / test IDs | Coverage verdict |
|---|---|---|
| R1 | S1.1/C1 (`adtofEvents.test.ts` provenance/assets); S1.3/C1 (status, eligibility, job lifecycle); S1.4/C1 (settings/UI tests) | Covered. |
| R2 | S1.1/C2 (worker shape, seams, DSP and browser probe); S1.3/C2 (limits, decode/worker errors, bounded replacement); S1.4/C2 (failed-load fallback) | Covered; browser memory and first-play coverage remain lead-measured UNKNOWN. |
| R3 | S1.2/C3 (`adtofFusion` pure tests: order, 40/41 ms, ties, rolls, decay); S1.4/C3 (binding location, parity, flash cap) | Covered. |
| R4 | S1.2/C4 (epoch, clocks, stale hit, cursor boundaries); S1.3/C4 (invalidation, disposal, replacement); S1.4/C4 (source switch and playback checks) | Covered. |
| R5 | Lead CP1 replay across C2–C4, not a coder test: A/M/B on 23 mixes plus 11-rock subset, native/model counts, delivered-frame metrics and timing distributions | Covered by acceptance mapping; no material gap. |

Material gap: plan coverage names the required lead replay metrics but does not assign a dedicated evidence/test ID. Lead should record it as **T-R5-REPLAY** with the matrix §1 R5 fields, commands, exits, and scratchpad evidence. No other material gap found.
