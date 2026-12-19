## TL;DR
Keep native analysis running. Enable optional kick, snare and hat reinforcement for local files in Ours.
Prefer A, a single complete event table. Playback starts immediately and stays native through preparation.
Measure browser feasibility and delivered attacks before claiming improvement.

## Freshness
2026-12-19 at 72e8df6. Inputs are thoughts/spec_adtof_v1.md §§1–2, thoughts/spec_veejay_wizard.md TL;DR, agents/research/research_donor_adtof_v1.md §§1–4 (map) and agents/audio-dsp/audio_adtof_v1.md §§1–4 (DSP). Both S1 reports inspected 87f8ebc.

## §1 Constraints and shared boundaries · rev 2
- The lead selected A after S3 at 6ac501d. Apply these revisions and the skeptic response below to the original recommendation in §7. First play always starts on native drums. Publish only a complete table and measure the eligible fraction of playback from readiness onward.
- R1. Extend web/src/audio/settings.ts with independent persisted boolean adtofV1, missing/invalid → false. In ui/SourcesTab.tsx show “ADTOF V1 · local files · noncommercial” with Off, needs file/Ours, preparing, ready or native fallback + reason. Do not change worklet revisions or the analyser mode. Keep runtime status transient.
- R1–R2. Pin map §3 weights and adjacent NOTICE under web/public/models/adtof/ with tracking exception, author, conversion, revisions, SHA-256 and CC BY-NC-SA 4.0 terms. Pin onnxruntime-web 1.31.1 (MIT, preserve notices). Reuse map §4 worker pattern. Import matching onnxruntime-web/ort-wasm-simd-threaded.wasm?url (~14 MB). Resolve the emitted URL against same-origin BASE_URL. Before session creation use bundled glue, wasmPaths = { wasm: absoluteWasmUrl } and numThreads = 1. No CDN, upload, cache of user files or server.
- R2. audio/input.ts retains only the selected original File, after assigning its blob URL. Invalidate before every shared source transition. audio/adtof.ts owns status, decode and worker lifetime. Increment job on source, option or mode change, error and disposal. Terminate old worker and drop PCM/table. Reject obsolete callbacks at every await and message. Serialize even unabortable decodes, retain only the latest pending request.
- Proposed V1 limits before arrayBuffer() are 128 MiB encoded and 600 s finite positive loaded metadata for this URL. Reject unsupported inputs to native. Decode once via OfflineAudioContext(1,1,44100). Check actual duration, sample rate and 1–2 decoded channels. The context does not guarantee mono. At 600 s stereo PCM alone costs ~202 MiB. Metadata cannot bound transient decoder allocations on malformed media.
- One outstanding window. Mix stereo by arithmetic mean into a fresh Float32Array in short yielding slices, mono by copy. Transfer only that buffer. audio/adtof.worker.ts imports onnxruntime-web/wasm in a dedicated worker, single thread, WASM provider. Exchange {job, startFrame, totalFrames, pcm, final} → {job, nextFrame} or {job, events} or {job, error}. Release tensors per run. Catch decode, load, timeout, worker and shape errors. Fail closed to native.
- Proposed watchdogs expire after 30 s without progress or 120 s overall from selection while enabled. Reset inactivity only on a completed preparation stage or valid window response. On expiry invalidate the job, clear timers, report native fallback and discard pending results. Keep the decode slot occupied until an in-flight decode actually settles.
- DSP §2 defines input/output, finite checks, thresholds and peak picking. Let F = ceil(samples/441). For cores [k,min(k+2000,F)), k = 0,2000,…, include 400 context frames per side clipped to [0,F). Slice at 441 samples/frame, preserve the true partial end. Validate local output length, crop to the core, index by global frame. Never pad internal edges or peak-pick chunks independently.

## §2 Variant A · complete table
```mermaid
flowchart LR
  File --> Decode --> Worker --> Joined --> Peaks --> Bindings
  Player --> Bindings
  Worklet --> Native --> Bindings
```
R2–R4. Join three columns inside the worker (~0.69 MiB maximum). Run one DSP §2 peak pass there. Publish sorted {frame, drum}[] atomically. Release worker and decoded audio. Reuse the table on seek and replay. Late readiness misses early music on the first play.

## §3 Variant B · progressive prefix
```mermaid
flowchart LR
  Worker --> Picker --> Prefix --> Bindings
  Player --> Cursor --> Prefix
```
Same modules, assets, bounds and §4 rules. Replace the complete pass with a streaming picker retaining 12 past frames, two future frames and last accepted index per class. Publish {throughFrameExclusive, events} only for finalized frames. Flush at EOF. Outside coverage return to native, rebase on re-entry. Earlier first benefit costs added seek, underrun and partial failure states. Both variants leave live, clip and device paths independent.

## §4 Clock and fusion for both variants · rev 2
- R4. Sample the clocks together once per playing frame in app.ts. Let r = player.playbackRate, c = f.audioNow and t = player.currentTime − (ctx.currentTime − c) × r. Model time = frame/100. Project eligible native hits to t − (c − h.t) × r. Apply no fixed offset. Preserve native scheduling and the worklet.
- Within a playing epoch use a monotone model cursor T = max(previousT,t). Consume (previousT,T] once, holding through brief backward jitter. A fresh start/replay with coverage ready arms time zero once, waiting through negative projected time until t ≥ 0. Late readiness skips through the current cursor by upper bound.
- Pause, seeking, ended, waiting, a render gap over 100 ms or a media jump over 100 ms at normal speed clears overlay and pairs. Suspend through stalled, paused or seeking states. On actual seek or resume rebase from the new player position, ignore events through that position and hold until audible time catches up. A seek always replaces the old cursor, even on a tiny rewind. After a gap skip through current audible time. Retain job/table on transport changes only.
- At each new playback epoch record ctx.currentTime at start, seek completion, resume or gap reset. Only pair drains with h.t at or after that boundary. Clear eligibility on job invalidation. Older messages still follow the complete native path. Seed recent pairs during preparation within the same epoch.
- R3. Per class process native first each render frame. Count at most one visible restart per class per frame. Suppress a counterpart from the other stream within ±40 ms inclusive of the last accepted hit (absolute difference ≤ 0.040 + 1e−9 seconds), without extending its window. Same-stream rolls survive across frames. Record every suppression and collision.
- Save the unscaled f.dt at app.ts:663 before heat scaling at :750. Sample model age before advancing by that saved step. Check equality with a native isolated envelope at heat 0 and 1.
- Overlay only the three binding values in app.ts after history.frame and before gain, mute and ramps (app.ts:761–762, map §2). Native winner clears model ownership and passes the existing envelope. Model winner owns that class until next accepted native or reset. Reuse audio/features.ts envelope math, start on delivery at unit hit with current sensitivity, clamp and decay on the native timebase (120/120/60 ms). A suppressed native hit still updates native state, never restarts the visible tail. No max of two retriggering envelopes.
- Keep native diagnostics, history, style, downbeat, tempo, cut, arrangement, drop, donor cores and all GL safety gates on their existing paths. Outside eligibility pass native through exactly.

## §5 Comparison
| Variant | Effort | Main tradeoff |
| --- | --- | --- |
| A | M | Simple replay and seam checks, initial native interval |
| B | L | Earlier coverage, more state and recovery cases |

## §6 Research gaps and verification
- R2 probe in Chrome dev and built assets under a subpath. Verify local-only worker bootstrap, STFT/GRU, finite shapes including partial frames, silence, real clips and full windows. Compare full and joined peaks on identical PCM, report changed hits within ±200 ms of seams separately. Measure readiness, peak memory, transfer size, frame p95, audio gaps and worklet cost. Exercise limits and repeated replacements during decode. Reject unbounded queues.
- R5. Use DSP §§1,4 frozen 23 mixes and rock subset, raw native/model and frame-delivered A/B, timestamps, misses, extras and timing distributions. Test 40/41 ms both orders, rolls, ties, simultaneous classes, zero, late ready, all resets, same-name replacement and failure. Compare non-target signals, native hit decisions, control response and flash limits against off. Replay local DnB at 48 kHz including seek and device switch. Keep evidence in scratchpad only. No unlabelled accuracy claim.

## §7 Recommendation and decision needed
Lead pick A subject to a browser feasibility probe. Confirm usable first-play coverage and timing before release. If preparation consumes most of a normal track, reconsider B. Browser kernel support, seam accuracy, transient decoder cost and delivered gains remain open.

## Skeptic response
All findings accepted from agents/architecture-skeptic/challenge_adtof_v1.md §§1,3.
- C1 · §4 rev 2 filters only pairing by context epoch. Verify a pre-seek hit draining 10 ms after resume cannot suppress the new model attack.
- C2 · §4 rev 2 uses native pre-heat dt and samples before aging.
- C3 · §1 rev 2 uses the WASM URL object with bundled glue.
- C4 · §4 rev 2 uses h.t and 1 ns numerical tolerance. Check 1.040 and 1.041 s against 1.000 s in both orders.
- Lead S3 at 6ac501d, scratchpad/av-v1/probe-20/run.log. Local dev and built subpath probes ran inference, broken WASM left playback advancing. On two mixes 20 s cores ±4 s retained 342 peaks with two 10 ms shifts, 1.08–1.12 s preparation and ~97% first-play coverage. Recheck on long tracks.
- Lead S3, scratchpad/av-v1/clock-s3c/clock-{44100,48000}.json. Raw projection was 41–46 ms late on 24 synthetic attacks before and after seek. Recomputing with the measured context gap left residuals within 2 ms. Verify actual first visible frames and report signed median, absolute p95 and >40 ms disagreements separately from detector offsets.
