## TL;DR
Variant A fits the existing binding boundary. Keep native queues intact.
Guard pairing across transport jumps and use the same unscaled time step as native drums.
Run a bounded Chrome worker probe before relying on local inference or playback alignment.

## Freshness
2026-12-19, source `72e8df6` plus uncommitted `agents/system-designer/design_adtof_v1.md` §§1–7 (D). Static review only.
`thoughts/spec_adtof_v1.md` §§1–2, `thoughts/spec_veejay_wizard.md` TL;DR, `agents/research/research_donor_adtof_v1.md` §§1–4, `agents/audio-dsp/audio_adtof_v1.md` §§2–4.
Paths below are relative to `web/src/` or to ORT = `scratchpad/av-v1/probe-deps/node_modules/onnxruntime-web/lib/wasm/`.

## §1 Findings
| ID | Severity | Claim | Evidence | Failure scenario | Falsification | Recommended change |
|---|---|---|---|---|---|---|
| C1 | MEDIUM | Resetting pairs alone leaves delayed native messages eligible. | D §4, app.ts:523–537,562–564,600–606, audio/input.ts:63–65 | A pre-seek hit drains after seeked and projects within 40 ms of a new model hit. It suppresses the new attack. | Hold a pre-seek hit until 10 ms after resume. Confirm zero old pairs and unchanged native drain. | Gate pairing by the current transport epoch in context seconds. Preserve native handling of older messages. |
| C2 | MEDIUM | The injection point sees a different time step. | D §4, app.ts:663,750,761, audio/features.ts:122–126 | At heat 1, using the local dt gives a 120 ms kick a wall-clock time constant of 80 ms. | Compare identical isolated native and added envelopes at heat 0 and 1, sensitivity 1. Expect equal frame values. | Save the unscaled dt used by fill. Advance age after sampling. |
| C3 | MEDIUM | ORT treats a string wasmPaths as a prefix. | D §1, ORT wasm-factory.ts:152–166, wasm-utils-import.ts:247–281 | A bare emitted WASM URL disables embedded glue and can produce a missing .mjs request. | Inspect cold worker requests under a subpath and complete one real inference. | Use `wasmPaths = { wasm: absoluteWasmUrl }` with bundled glue and numThreads 1. |
| C4 | LOW | Hit field name and exact boundary need care. | D §4, audio/drums.ts:9 | h.time is absent. Even after correction, 1.04 − 1 exceeds .04 in binary floating point. | Type-check. Test 1.000 vs 1.040 and 1.041 s in both orders. | Use h.t and compare with sub-sample rounding tolerance. |

## §2 Checked and holding
- app.ts:247,596 and frame.ts:26 select output time for files via audio/input.ts:105–108. A second output-latency subtraction has no basis here. The player clock offset still needs measurement.
- app.ts:600–639,739,758–765 places the proposed overlay after native history and arrangement, before gain, ramps and styled bindings.

## §3 Verdict
PASS with findings for S2. No BLOCKER or HIGH. Runtime feasibility remains UNKNOWN.
- S3 technical probe required. Use cold Chrome dev and local built assets under a subpath, with the real Vite worker format. Log requests and verify zero external requests. Check load, STFT/GRU execution, finite [1,ceil(N/441),5] output on full and partial windows, and joined vs full peaks on identical PCM. Break the WASM URL and confirm native playback continues.
- Trace player time, f.audioNow, h.t, known PCM attack times and first visible frames at 44.1 and 48 kHz before and after seek. Report signed median and absolute p95 residuals, counterpart disagreements beyond 40 ms, preparation duration and first-play coverage. Separate detector offsets from transport drift.
