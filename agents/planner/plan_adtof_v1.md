## TL;DR
One checkpoint, four serial frontend-coder steps. Keep native playback immediate.
Prepare one complete event table for local files. Reinforce only three Ours bindings.
The lead runs all checks and records measured gains and losses before release.

## Freshness
2026-12-19 at cfab007. Scope from thoughts/spec_adtof_v1.md §§1–2 and thoughts/spec_veejay_wizard.md §§2,5–6.
Matrix IDs below refer to agents/test-architect/tests_adtof_v1.md §§1–2. Map = agents/research/research_donor_adtof_v1.md §§1–4. DSP = agents/audio-dsp/audio_adtof_v1.md §§2–4.

## Chosen variant
§1. Lead picked A on 2026-12-19, agents/system-designer/design_adtof_v1.md §§1–2,4,6–7 rev 2 and Skeptic response. Use measured heard time and 20 s cores with ±4 s context.

## Checkpoints
§2. CP1 after S1.4 freezes persisted adtofV1 (default false), transient status and a file-scoped, complete 100 Hz event table. Existing drum bindings stay compatible. No worklet or preset changes.
Demo from web/ via npm run dev. Select Ours and drop a local drum track. Enable ADTOF V1 in Sources. Hear uninterrupted playback through preparation. At Ready replay a drum-bound scene, seek, then disable. Expect native response immediately without an extra burst.

## Steps
§3. Paths under web/. Each step uses a fresh worktree and commit. Ask graphify before reading code. No donor copies or additional dependencies beyond S1.1. Lead runs npm run lint && npm run typecheck && npm test and the listed check at every step before continuing. Keep browser fixtures and evidence under ignored scratchpad/.

### §3.1 [x] S1.1 · Complete table worker · C1 C2 · no dependencies
Lead on 8b59c47. In web/ npm run lint && npm run typecheck && npm test -- --maxWorkers=4 exited 0, 1635 tests. From root node .claude/worktrees/adtof-worker/scratchpad/ort/run.mjs exited 0 in dev and subpath build. See scratchpad/av-v1/{8b59c47,worker-8b59c47}/.
Invoke the `ponytail` skill (full) before writing code.
- Add src/audio/adtof.worker.ts, adtofEvents.ts and adtofEvents.test.ts alongside it. Pin onnxruntime-web 1.31.1 (MIT, preserve notices) in package.json and lock. Allow only the two public/models/adtof/ assets in .gitignore. Copy adtof_frame_rnn.onnx and NOTICE.md from root scratchpad/dj-analysis-dec18/. Verify map §3 hash, author, revisions, conversion and CC BY-NC-SA 4.0.
- Adapt spike/adtof-v1 85d0d8b scratchpad/ort/{main.js,probe.worker.js} from .claude/worktrees/adtof-probe. Follow design §1 for same-origin BASE_URL, bundled WASM glue, absolute wasmPaths.wasm, one thread and tensor disposal. Freeze window messages per §1 with startFrame at core start, totalFrames = ceil(samples/441). Return nextFrame or final sorted {frame,drum}[] or error with job.
- Validate finite [1,ceil(N/441),5]. Retain only 2000-frame cores from clipped ±400-frame context, keeping partial EOF. Join columns 0/1/3 then pick once per DSP §2. Vitest checks lengths, malformed output, zero padding, thresholds, ties, refractory period and seam ownership. Lead probes cold dev and built subpath, silence, partial EOF, two controls against full PCM, broken WASM and zero external requests.

### §3.2 [x] S1.2 · Binding fusion · C3 C4 · needs S1.1 event type
Lead on 70943a0. In web/ npm run lint && npm run typecheck && npm test -- --maxWorkers=4 and OUT=../scratchpad/av-v1/clock-70943a0 node ../.claude/worktrees/adtof-clock/scratchpad/adtof-clock/run.mjs each exited 0. 1649 tests. All 24 PCM anchors matched, worst group p95 adjusted projection 2.60 ms. See scratchpad/av-v1/{70943a0,clock-70943a0}/.
Invoke the `ponytail` skill (full) before writing code.
- Add src/audio/adtofFusion.ts and adjacent test. Share envelope math from features.ts. Freeze a pure per-frame update taking table, transport epoch, sampled clocks, rate, native drains, sensitivity and unscaled dt. Return only owned drum overrides and observable decisions for comparison.
- Design §4 governs projection, cursor and resets. Use t = media − (context − audioNow) × rate and native time t − (audioNow − h.t) × rate. Filter pairing by epoch only. Seed native pairs while preparing. Hold backward jitter, arm zero once on ready start/replay, skip elapsed events on late readiness, seek, resume or gap.
- Native first per class. One restart per frame. Suppress opposite stream within 40 ms + 1 ns of last accepted hit without extending. Model owns tail until accepted native or reset. Sample before aging. Vitest both orders 1.000 vs 1.040/1.041, ties, rolls, simultaneous classes, suppressed tails, 120/120/60 ms sensitivity parity at heat 0/1, stale hit draining 10 ms after seek and cursor boundaries. Lead checks 44.1/48 kHz anchor projection against S3.

### §3.3 [x] S1.3 · File jobs · C1 C2 C4 · needs S1.1–2
Lead on b059f46. In web/ npm run lint && npm run typecheck && npm test -- --maxWorkers=4 && npm run build exited 0, 1665 tests. From root node .claude/worktrees/adtof-jobs/scratchpad/jobs/run.mjs exited 0, including rapid replacement and missing WASM. Bunker 6.38 s and Full Send 5.42 s, no observed underruns. Evidence scratchpad/av-v1/{b059f46,jobs-b059f46}/. **Changed during implementation:** Pre-bundle the WASM import for cold Vite and handle play cancellations during rapid replacement. The original probe reloaded on a missing fft.js pre-bundle and logged two uncaught AbortErrors at 451c1a7.
Invoke the `ponytail` skill (full) before writing code.
- Edit src/audio/input.ts per map §1. Add src/audio/adtof.ts and adjacent test. Invalidate before shared source transitions. Retain only selected File after blob assignment. Expose option/mode updates, transient status subscription, complete table with job identity and disposal. Never await preparation to play.
- Enforce design §1 limits before reading bytes (128 MiB, matching URL metadata finite 0 < seconds ≤ 600). Serialize decode, latest pending only. Recheck duration, 44100 Hz and 1–2 channels. Yield while copying mono or averaging stereo. Transfer one fresh window per acknowledgement. Publish atomically and release PCM and worker.
- Reject stale awaits/messages. On replacement, mode/option change, failure or disposal invalidate job, table and timers. Terminate worker. Keep decode slot until settled. Vitest 30 s inactivity/120 s total, limit boundaries, malformed and unsupported media, decode/worker errors, same-name replacement and disposal. Lead stresses rapid replacement during long decode and checks bounded transfers and fallback.

### §3.4 [x] S1.4 · Enable in Ours · C1–C4 · needs S1.1–3
Lead on 1cb4109. In web/ npm run lint && npm run typecheck && npm test -- --maxWorkers=4 && npm run build exited 0, 1666 tests. Full Send enabled, Bunker enabled and forced model failure each exited 0. See §6.
Invoke the `ponytail` skill (full) before writing code.
- Edit src/audio/settings.ts and its tests, src/ui/SourcesTab.tsx and src/app.ts per map §§1–2. Persist only boolean adtofV1 independently. Vitest missing/invalid/false, round trip and mode independence. Show “ADTOF V1 · local files · noncommercial” with Off, needs file/Ours, preparing, ready or native fallback reason.
- Wire job and transport lifetime per design §4. Sample clocks once. Reset pairs/tails on job change, pause, seeking, waiting/stall, ended, >100 ms render gap or media jump. Keep table across transport changes. Record epoch context on start, seek completion, resume and gap reset. Rebase seek/resume at actual player position even on tiny rewind. Skip gaps through heard time.
- Observe drains without redirecting native hits. Save dt before heat. Apply owned overrides after history.frame before gain/mute/ramps. Lead checks CP1, 48 kHz DnB, switch to device, donor/off parity, failed load, native diagnostics, tempo, drops, manual controls and flash cap.

## Acceptance mapping
§4. CP1 covers R1 via S1.1/3/4 C1, R2 via S1.1/3 C2, R3 via S1.2/4 C3 and R4 via S1.2–4 C4.
**T-R5-REPLAY** is the lead's R5 evidence ID. Store outputs under scratchpad/av-v1/ and record the runner SHA, command and exit in this plan.
R5 requires separate lead replay of CP1 per DSP §§1,4 and matrix §1 R5 across C2–4. Compare A/M/B on 23 frozen mixes and 11-rock subset. Verify native counts and model peaks. Score first delivered frames for A/B. Retain raw timestamps, per-clip/class and pooled TP/FP/FN, precision/recall/F1, signed median, absolute p95, extras, misses, collisions and suppressions.
Report seam changes within ±200 ms, preparation and first-play coverage, memory, transfer size, frame p95, worklet CPU and audio gaps. Revisit A if preparation consumes most of a track. No DnB accuracy claim. No audio in Git.

## Gate record
§5. Lead fills SHA, command, exit and evidence paths. Nonvisual scope excludes creative gates.
| Stage | Status | Reviewer | Evidence | Waiver |
|---|---|---|---|---|
| S2 skeptic | PASS | architecture-skeptic | agents/architecture-skeptic/challenge_adtof_v1.md at 85d0d8b, C1–4 accepted | — |
| S3 technical | PASS | lead | 6ac501d, scratchpad/av-v1/{probe-20,clock-s3d}/run.log, exit 0 for both | — |
| S4 coverage | PASS | test-architect | agents/test-architect/tests_adtof_v1.md §3 and T-R5-REPLAY assigned | — |
| S6 gates and AV QA | PASS for automated scope | lead and tester | 1cb4109, §6 and agents/tester/test_report_adtof_v1.md. Physical line-in unmeasured. | — |
| S7 user | N/A | out of scope | nonvisual | — |

## §6 Runner evidence
Each path below is relative to scratchpad/av-v1/. Runner tests use isolated Chrome, local files and loopback Vite.
- S3 at 6ac501d. From the root run CORE=2000 CONTEXT=400 node .claude/worktrees/adtof-probe/scratchpad/ort/run.mjs for 80sRock and repeat with WAV=$PWD/scratchpad/detector-dec18/mdb/MusicDelta_Britpop_MIX.wav. In web/ run OUT=../scratchpad/av-v1/clock-s3d node ../.claude/worktrees/adtof-clock/scratchpad/adtof-clock/run.mjs. Both probes exited 0. The first measures browser kernels and seams. The second measures playback delay from PCM through a seek.
- T-R5-REPLAY at a69b65c. In web/ run MODE=AMB SEAMS=1 OUT=../scratchpad/av-v1/amb-a69b65c node ../.claude/worktrees/adtof-eval/scratchpad/adtof-eval/runner.mjs. Exit 0. The report in amb-a69b65c/summary.json contains pooled, subset and per-clip counts. Per-clip JSON includes raw event timelines, first-frame timings, misses, extras and suppressions. Worker peak RSS and physical audio continuity remain unknown.
- The comparison uses 23 complete MDB mixtures at 44.1 kHz and 60 fps. Match hits one to one within ±50 ms inclusive. M uses the raw event time. A and B compare delivery frames assuming a ready table. The first play initially uses A. Labels measure attacks only. No DnB class or drop accuracy follows from this dataset.

| All mixes | Matches / 6832 | Extra | Missed | Precision | Recall | F1 | Signed median ms | Absolute p95 ms |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| A · native | 4156 | 4048 | 2676 | .507 | .608 | .553 | 11.04 | 31.13 |
| M · model events | 5193 | 976 | 1639 | .842 | .760 | .799 | −10 | 20 |
| B · combined | 5654 | 4540 | 1178 | .555 | .828 | .664 | 0 | 22.84 |

- All 78,536 replay frames matched the accepted-hit reference envelopes. There were 4,179 duplicate suppressions and no collisions. B lost 8 previously matched labels (1 kick, 6 snare, 1 hat). On the 11 rock mixes A→B snare matches rose 122→390 of 460, extras 142→162. The model also retains false detections when combined. Preserve the opt-in.
- The largest transfer was 4,939,200 bytes. The isolated browser worker prepared a track in a median of 1.03 s, maximum 3.01 s. First-play coverage started at 97.3% or higher. Near core joins (±200 ms) there were two peaks missing and one added against the original full Python run. The complete comparison includes changes away from the joins.
- Pre-wiring Chrome baseline at a69b65c. In web/ run OUT=../scratchpad/av-v1/browser-native node ../.claude/worktrees/adtof-browser/scratchpad/adtof-browser/run.mjs. Exit 0 on Full Send, 48 kHz, Infernal Echo at 1080p, 1269 draws, p95 interval 16.7 ms. No reported underruns or model requests. Device switch uses a synthetic Chrome stream.

### Final checks on 1cb4109
The lead ran all commands below. Each exited 0. ROOT is the project root. OUT points to the absolute evidence directory under scratchpad/av-v1/.

- In web/ run `npm run lint && npm run typecheck && npm test -- --maxWorkers=4 && npm run build`. See 1cb4109/gates.log and gates.exit. All 1,666 tests passed.
- In web/ run `ADTOF_MODE=$mode OUT=$OUT node ../.claude/worktrees/adtof-browser/scratchpad/adtof-browser/run.mjs` with native, enabled and failed. Each result is in its own <mode>-1cb4109/run.json. Repeat enabled with `WAV=$ROOT/tracks/9-Agressor-Bunx-Bunker-XJZZI2.flac` for bunker-1cb4109. Full Send and Bunker were ready after 5.70 s and 6.64 s. During resumed playback, the 1080p frame interval p95 was 16.8 and 16.7 ms. No reported audio underruns. The native run requested no model. Injected failure preserved native playback.
- Both enabled trace.json files show a file replacement during playback followed by a switch during preparation. The tables cleared. All 53 and 39 frames with source=device had zero fusion decisions. The synthetic Chrome input verifies routing only.
- In web/ run `OUT=$OUT node ../.claude/worktrees/adtof-browser/scratchpad/adtof-browser/cpu.mjs` for cpu-1cb4109/cpu.json. On M4 the renderer used 33.4% and 28.2% of a single CPU core over successive 4 s virtual-input samples with the option off and on. No model worker started on device. During Full Send preparation, renderer usage reached an average 117.7% over 5.70 s, then averaged 29.5% for 4 s at Ready. These short measurements include decoding and rendering. They do not isolate worker cost. Hardware GPU usage, worklet CPU, peak RSS, actual console output and photometric measurements remain unknown.
- In web/ run `OUT=$OUT node ../.claude/worktrees/adtof-clock/scratchpad/adtof-clock/run.mjs` for clock-1cb4109. At 44.1 and 48 kHz before and after seek, worst group absolute p95 was 2.76 ms for adjusted clock projection and 20.02 ms or less for the first render crossing. This test measures browser timing with known attacks.
- From root run `node scratchpad/adtof-eval/run.mjs` with the 48 kHz, 60 fps defaults. Compare the summary from scratchpad/adtof-eval/all-48000-60-auto-mid-auto to scratchpad/detector-dec18/evidence/detector-review/all-48000-60-auto-mid-auto using `jq -S 'del(.config.sha)'` and diff. All 19 native controls matched. See final-native-1cb4109/run.log.
