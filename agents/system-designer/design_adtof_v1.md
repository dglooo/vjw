## TL;DR
Keep native analysis running. Enable optional kick, snare and hat reinforcement for local files in Ours.
Prefer A, a single complete event table. Playback starts immediately and stays native through preparation.
Measure browser feasibility and delivered attacks before claiming improvement.

## Freshness
2026-12-19 at 72e8df6. Inputs are thoughts/spec_adtof_v1.md §§1–2, thoughts/spec_veejay_wizard.md TL;DR, agents/research/research_donor_adtof_v1.md §§1–4 (map) and agents/audio-dsp/audio_adtof_v1.md §§1–4 (DSP). Both S1 reports inspected 87f8ebc.

## §1 Constraints and shared boundaries
- R1. Extend web/src/audio/settings.ts with independent persisted boolean adtofV1, missing/invalid → false. In ui/SourcesTab.tsx show “ADTOF V1 · local files · noncommercial” with Off, needs file/Ours, preparing, ready or native fallback + reason. Do not change worklet revisions or the analyser mode. Keep runtime status transient.
- R1–R2. Pin map §3 weights and adjacent NOTICE under web/public/models/adtof/ with tracking exception, author, conversion, revisions, SHA-256 and CC BY-NC-SA 4.0 terms. Pin onnxruntime-web 1.31.1 (MIT, preserve notices). Reuse map §4 worker pattern. Use bundled JS and import matching onnxruntime-web/ort-wasm-simd-threaded.wasm?url (~14 MB) for wasmPaths. Resolve the emitted URL against same-origin BASE_URL. See lead package inspection in scratchpad/av-v1/probe-deps/node_modules/onnxruntime-web/package.json. No CDN, upload, cache of user files or server.
- R2. audio/input.ts retains only the selected original File, after assigning its blob URL. Invalidate before every shared source transition. audio/adtof.ts owns status, decode and worker lifetime. Increment job on source, option or mode change, error and disposal. Terminate old worker and drop PCM/table. Reject obsolete callbacks at every await and message. Serialize even unabortable decodes, retain only the latest pending request.
- Proposed V1 limits before arrayBuffer() are 128 MiB encoded and 600 s finite positive loaded metadata for this URL. Reject unsupported inputs to native. Decode once via OfflineAudioContext(1,1,44100). Check actual duration, sample rate and 1–2 decoded channels. The context does not guarantee mono. At 600 s stereo PCM alone costs ~202 MiB. Metadata cannot bound transient decoder allocations on malformed media.
- One outstanding window. Mix stereo by arithmetic mean into a fresh Float32Array in short yielding slices, mono by copy. Transfer only that buffer. audio/adtof.worker.ts imports onnxruntime-web/wasm in a dedicated worker, single thread, WASM provider. Exchange {job, startFrame, totalFrames, pcm, final} → {job, nextFrame} or {job, events} or {job, error}. Release tensors per run. Catch decode, load, timeout, worker and shape errors. Fail closed to native.
- DSP §2 defines input/output, finite checks, thresholds and peak picking. Let F = ceil(samples/441). For cores [k,min(k+1000,F)), k = 0,1000,…, include 200 context frames per side clipped to [0,F). Slice at 441 samples/frame, preserve the true partial end. Validate local output length, crop to the core, index by global frame. Never pad internal edges or peak-pick chunks independently.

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

## §4 Clock and fusion for both variants
- R4. app.ts samples t = player.currentTime alongside audible c = f.audioNow once per playing frame. Model time = frame/100. Project each newly drained eligible native hit h to t − (c − h.time) × playbackRate. Compare in media seconds with no second output latency correction. Verify this mapping against actual playback. Keep native scheduling untouched.
- Consume (previousT,t] once. Skip elapsed events by upper bound on ready, resume or seeked. Include zero only on fresh start/replay with coverage already ready. On pause, seeking, ended, waiting, clock reversal, advance over 100 ms at normal speed or a render gap over 100 ms, clear overlay and pairs, rebase without catch-up. No events while paused, stalled or seeking. Retain current job/table across transport changes only. A job invalidation also clears playback state.
- R3. Observe native drains unchanged, including during preparation to seed recent pairs. Per class process native first each render frame. Count at most one visible restart per class per frame. Suppress a counterpart from the other stream within ±40 ms inclusive of the last accepted hit, without extending its window. Same-stream rolls survive across frames. Record every suppression and collision.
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
