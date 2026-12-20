## TL;DR
Save a composition once and insert detached copies as single Studio positions. One Director entry owns all its bars.
Build storage first, then timing and visual primitives, then connect program drawing. Finish with one dedicated Studio view.
Prove the actual 16 + 8 + 8 change on the final canvas and preserve the current show during edits.

## Freshness
SB-P · 2026-12-20 · a3a0b9a. Basis in thoughts/spec_scene_builder.md §§1–3, thoughts/spec_veejay_wizard.md TL;DR and §7, agents/research/research_donor_scene_builder.md §§1–6 (SB-R), agents/planner/plan_studio.md §§4–6, agents/test-architect/tests_scene_builder.md §§1–2 (SB-T), agents/architecture-skeptic/challenge_scene_builder.md §§1,4 (SB-SK2). Verify pad-facing names after Studio S3.1 integration. Hardware remains unknown.

## Chosen variant
Lead picked A on 2026-12-20 in agents/STATE.md SB-PICK. Follow agents/system-designer/design_scene_builder.md §§2,4–7 rev 2 and Skeptic response (SB-D2). Software controls reuse existing art and the shared stage. No technical spike or separate creative approval stage.

## Checkpoints
- **CP1 after SB1.4** freezes the codec, copy and library contracts, Director elapsed, guards, private rehearsal and scoped draw/status. Demo in isolated `npm run dev` with the probe's exported fixture Set and local two.wav. Start from Studio. One position plays still eyes, moving eyes behind a square grid, then still eyes. Stop resumes playlist. Check real pixels before exposing authoring.
- **CP2 after SB2.1** freezes the two drafts, copy/replace operations and on-air controls. Demo in isolated `npm run dev` via Студия → Конструктор сцен → Глаза · 32 такта. Repeat a fragment, change duration, save and insert twice. Launch the Set, Take the second copy, Stop, reopen the original. Each copy occupies one pad.

## Steps
One frontend-coder per step, fresh isolated branch/worktree with linked web/node_modules, ~45 min. Graphify before reading code. Small writes ≤5 KB. Paths relative to web/src. Write named Vitest cases alongside code. Submit failing regressions to lead before fixes. Commit only scoped changes. No new dependencies, donor copies, production, push or committed audio. Lead owns all tests, merges and verdicts.

Safe serial order **SB1.1 → SB1.2 → SB1.3 → SB1.4 → SB2.1**. Only SB1.1 can overlap work/studio-pads while its edits stay strictly in §1 and matching tests. Preserve existing MIDI storage, generic notifications, ordinary Cue APIs, Studio and pad code. If either owner needs shared edits, serialize. Integrate MIDI then SB1.1. After both green, §2 and §3 may start independently on that exact base with frozen §1 types and exclusive files/tests/probes. No cross-branch imports or edits. Maximum two active agents, no waves. Always merge one at a time in stated order. Recheck each integrated SHA before the next merge.

### Runner contract
Each step supplies one ignored `$WT/scratchpad/studio-check/<step>.mjs` named below. Reuse the setup from `$ROOT/.claude/worktrees/studio-draft/scratchpad/studio-check/draft.mjs` and studio-workspace's sibling `browser.mjs`. Reuse CP2 fixtures and helpers. Adapt the observer to the actual render call. Never change product behavior for a probe. Lead from integrated web/ exports absolute ROOT (main), WT (coder), OUT (fresh evidence directory), free loopback PORT other than 5173 and step (script stem). Every step requires both commands.

```sh
npm run lint && npm run typecheck && npm test
node "$WT/scratchpad/studio-check/$step.mjs"
```

Use clean Chrome, disposable Vite with isolated bake, cache and intercepted /__marks GET/POST before boot. Deny all real device calls. Read only copies of legacy Sets, docs/Studio-8.json and scratchpad/liveframes/slit-dual-drop-check/two.wav. Save SHA, command, exit, traces, counts, errors and relevant screenshots in OUT. Group matrix probes by step below. Use their actual paths and free ports in place of illustrative SB-T commands.

### §1 [x] SB1.1 · Values, transfer and safe storage

1390448 + 9475990. Lead gates exit 0 in scratchpad/studio/data-9475990 (1804 tests). sb-data-1 exit 0, four Sets, queued Take and collection save, stale reference, rename, duplicate, delete, reload and both corruption paths with zero rejected-data POSTs. See web/src/composition.ts for span, eyesExample and SourceScore.
Invoke the `ponytail` skill (full) before writing code. Requires lead pick and coverage. Only `composition.ts` (new), `setlist.ts`, `library.ts` and their tests. SB-D2 §4, SB-R §5.

Freeze Fragment, Score, Composition, optional Cue.composition exactly per §4. Accept literal Grid in fragment masks alongside existing modes until §3 extends maskModes. Freeze portrait photo alone or phrase with factory Phaser on builtin:slit-vision-ii, camera absent or hide. Export one total/span lookup returning ordinal, start, end and local fractional bars on [start,end), with final clamping. Freeze the editable eyes value 16 photo Off, 8 phrase Phaser Grid, 8 photo Off, all hide and no FX. Report exact helper signatures to downstream owners.

Share strict parsing across storage and transfer. Require trimmed names, unique nonblank IDs, dense positive validBars and safe matching sum. Reject unknown nested fields, routing, parent Hold or conflicting controls with indexed reasons. Keep parent transition, text, analysis, time and optional inbound ID. Parse compound Sets atomically with holes, explicit field copy, recursive recipeKey and lossless file transfer. Preserve ordinary parsing. Provide pure deep-copy insertion, duplication and stopped replacement helpers on Studio draft keys. Strip inbound ID on duplicate in both paths via shared duplicateCue, retaining legacy behavior. Allocate only when targeted. Replacement preserves key and external fields including ID, rejects stale destination.

Expose ready-gated composition reads, identity-checked writes, fresh-ID copies, delete and a separate change subscription. Validate entire vjw.compositions, optional mirror and bake before accepting any source. Missing differs from explicit empty. On corrupt input preserve original and previous accepted state, expose source/reason and block composition edits and all shared POSTs until repaired reload. Permit unrelated local writes with warning. Local rejection keeps identities and retry. No rearm, generic notification or armed-index mutation on composition-only saves. Retain asynchronous mirror caveat.

Vitest **SB-T1,4,12** in composition, setlist and library tests. Correct T1 polarity to **0 accepted malformed**, one accepted 32-bar example. Cover sparse, overflow, bad combinations, recipe identity, holes, stale key, independent copies, C8 autopilot inputs and C9 malformed sibling, missing vs empty and rejected storage. **sb-data.mjs** covers T2,12 via library API. Reload valid originals, rename, copy, delete, inject local/mirror corruption then save a mark. Check zero corrupt POSTs and zero rearm calls on a valid composition save during queued Take.

### §2 [x] SB1.2 · One transport and source guards
6b4ecf0 + d407218. Lead lint/types/1818 exit 0 in scratchpad/studio/clock-d407218. sb-clock-2 exit 0, 22 samples, 2 mocked device lists, zero capture or MIDI calls. Common mask and FX checks accepted 85/85 VS2, 38/38 VS3, 49/49 MilkDrop. VS3 banks on 32 sources accepted 168 names. This measures the launch guard, not individual GPU draws.

Invoke the `ponytail` skill (full) before writing code. Requires §1 and integrated MIDI. Only `director.ts`, `program.ts`, `presetNode.ts` and their tests. SB-D2 §§5–6. Consume §1 values. No native or Live edits.

Compound entry begins on the winning update at zero through first fully incoming frame. Anchor there or immediately for same source. Advance Director cue().at from trusted beat displacement / 4, monotone. On trust changes, resets, seeks or rebase carry elapsed and add the nonnegative fallback interval once at cueBpm before reanchoring. Use the same value for left, span and one eligible advance at total, including fractional origins. Preserve Hold, file, manual and next-timecode priority. Clamp held final treatment. No internal switches or replay of missed spans. Wrap resets. Retain exact object on reorder. Suspend replacement/removal even during timecode wait and allow same-position Take. Suppress auto presets only during actual compound ownership beyond existing Set rules.

Use detached finite rehearsal of one clip or whole row, clear routing/time and retain ordinary Hold rehearsal. Lock editing, competing transport and pads. Keep final fragment until Return. Teardown and Stop clear ownership. Expose actual state for §4 and §5.

Extend presetGuard and expose validated target/baseline/clip choices for §4. Check all choices at Start, Take, quick arm and rehearsal, again at entry and on invalidation. Compare saved/working path, ref, definition and unambiguous exact preset identity. Require stock single-layer output and bindings even for Photo per §6. Validate actual booleans, finite bounded floats, integer longs, enum membership and dense finite bounded point/color components. Exclude unknown, text, resource, event and flash inputs. Reject the entire bad choice and malformed eligible baseline. Block explicit invalid commands visibly. Preserve holes. On invalid automatic or active row warn and continue parent timing on source look, terminate invalid rehearsal.

Vitest **SB-T4,6,9,10,11,12** in presetNode, director and program tests. Include C1 Start/Take/audition at 8.99, same and cross-source, C2 15.99→16.02→15.77→16.03, trust reset, origin 10.25 ending at 12.25, late frame and one completion. Exercise timecode, Hold, loop, repeated IDs, blocked advance, C7 link replacement and re-Take, C8 unrelated autopilot. Reject C5 malformed vectors, scalar color, flash, enum and C6 extra FX, post, opacity and live changes. **sb-clock.mjs** checks T6,8–10,12 via integrated program on short saved and private rows. Record entry, at, mix, switches, suspension, Return and Stop. No assertions on unfinished rendering.

### §3 [x] SB1.3 · Existing portrait and geometry
3a3a51d + 7c85c99. Lead lint/types/1822 exit 0, scratchpad/studio/looks-7c85c99. sb-looks-1 exit 0. No changed photo pixels under drop, hold or return, actual Grid 72 px on both axes at 1280×720. CPU draw p95 0.4 ms over 60 calls. This probe covers the rendering primitives only.

Invoke the `ponytail` skill (full) before writing code. Requires §1 and integrated MIDI only. Own `scenes/slitVision.ts`, `scenes/slitGazeMotion.ts`, `scenes/stageMask.ts` and matching tests. Narrow plumbing in `frame.ts` (optional portrait mode and local bars), `gl/engine.ts` final mask shader, `ui/bar.ts` and `ui/Overlay.tsx` mode/shape labels. Reuse scenes/stageChevron.glsl distances. No transport, parser or Live edits. SB-D2 §6 and SB-R §2.

Photo pins female plate, zoom 1 and uPhoto 1 with no motion, shutter or male fallback. Surface loading/failure safely. Timed Phaser starts immediately with deterministic first path and existing half-beat lead-in. Sample four beats per local bar, loop every 16 beats, alternate paths and restart on repeat. Observe real drop while legacy motion disabled. Preserve reactive Clean Drop, ordinary Phaser, limiter and gated shutter. No synthetic edge or light.

Add Grid to maskModes, actual shape resolution and final pass with equal pixel pitch and thin black lines. Use min of positive orthogonal distances before existing smoothstep. Respect prior encodings, native replacement, pin, admission, through-clear and FX ramps. Expose actual shape and pending release. Keep existing defaults.

Vitest **SB-T4,6,11** in portrait motion, stageMask and engine tests for first sample, repeat, legacy held edge, shape, pin and saturated budget. **sb-looks.mjs** draws real SLIT II with probe-only native frame inputs and actual final mask, compares static plate, moving repeats without drop and two-axis edge periodicity. Check old geometry and legacy modes. Evidence limited to components until §4.

### §4 [x] SB1.4 · Program rendering and release
8f7bbd6 + 94873ec. render-771a8a5 stopped on duplicate identifier, fixed. render-94873ec gates and build exit 0 (1828 tests). sb-render-1 probe hoisting fixed. sb-render-2 exit 0 through 4744 frames, 2 detected drops, one entry, zero photo changes under drop or on return, no post leak, warm p95 1.9 ms. Verified guard fallback, VS2, both VS3 paths, MilkDrop and synthetic camera. Approved programFrame.ts for pure helpers and exposing Treatment.check for outgoing branch only.

Invoke the `ponytail` skill (full) before writing code. Requires integrated §§2–3. Own `app.ts`, `gl/live.ts`, `camera/overlay.ts` plus forwarding through `gl/engine.ts` and matching tests. SB-D2 §§5–7 and SB-R §§3–4.

Resolve once after Director.update before lightFrame using real entry, exact cue object, switches(), ordinal, unsuspended state and incoming scene. Match §2 guards on automatic entry and source edits too. Cache detached eligible baseline at entry and per-clip overlays from it. No bank keeps configured source. Never apply through editor, undo, presetDue or rebuild. Forward to matching program branch through both timer paths and GPU wrapper. During fade keep outgoing last patch on its branch alone. Release on interruption, invalidation, suspension, Stop, disarm or disposal.

After glide and before boundStep overlay validated values and binding rests using normal write semantics. Reuse scratch. Restore exact references, rests and native fields in finally even on throw. Clear reused frame fields between nodes. Preserve live bindings, paidDrops, glide progress and limiter. Keep tiles and previews untouched. Route incoming mask, FX and camera only. Resolve inherit/hide before need(), retain Video, editor, picture, loss, lease, gap and ramp checks. No device, preference or framing writes. Publish actual visibility, suppression, readiness, requested/admitted mask, pin, pending, fade, active clip and warnings for §5.

Photo passes REST and expires post dropAt every frame including fire. Keep expired on all exits until new permitted fire. Preserve analysis, manual overlays, stage ordering and ≤3 light onsets/s. Vitest **SB-T5,6,11** in app, gl/live, gl/engine and camera/overlay tests. Include C3 current manual off, C4 fire 10 ms before exit under full budget through Take, Stop and Return then fresh event. Cover C5–6 invalidation, partial preset → baseline, bound array identity, thrown draw, reused native frame and fade interruption.

**sb-render.mjs** covers T4–6,9–11. Export isolated CP1 Set fixture. Launch actual repeated SLIT II via program, use two.wav with a real drop inside Photo and a no-new-drop Phaser entry. Capture final canvas immediately after render, including cold and settled entry, both sides of elapsed 16 and 24, real drop, early Return, repeated phrase and exhausted-budget release. Log source, mix, switches, at, ordinal, phase, mask request/admission, camera opacity, post flash and rolling admission count. Compare settled photo pixels at equal resolution with manual text off, show visible eye motion and periodic horizontal and vertical edges. Quantify any difference, first-frame delay and safety hold. Verify no delayed white, hidden automatic stepping or internal cut. Exercise one-bar alternation, legacy presets, VS2 Dark Twister user bank, VS3 Ink generator and Limitless filter, MilkDrop fixed recipe and optional sync only. Check actual draws, working document, undo and tile isolation. Inject fake frames and loss, verify two visibility transitions, restoration of current setting, unchanged framing and zero automatic capture calls.

### §5 [x] SB2.1 · Builder and Set actions
a252594 + f05264a + f047f31. Builder and both Set editors, with approved pure draft helpers in composition.ts. Lead lint, typecheck, 1831 tests and build exit 0 at builder-f047f31. sb-builder-full1 exposed an ambiguous observer for a hidden dialog. sb-builder-full2 passed the original assertions. sb-builder-retain-red confirmed the stale target on f05264a. sb-builder-full3 exit 0 with corrected handoff on f047f31, 4 sizes, quota retry, 28/32/32 independent rows and MIDI A16/B1. pads-f047f31 exit 0, including D16. workspace-f05264a and FULL=1 draft-f05264a replay exit 0 (two real drops). Delivered docs/VeeJay-Studio-RU.pdf and docs/Studio-64.json.

Invoke the `ponytail` skill (full) before writing code. Requires CP1. Own `ui/SceneBuilder.tsx`, `ui/Studio.tsx`, `ui/SetList.tsx`, scoped `ui/studio.css` and repo `docs/Studio.md`. Reuse §§1–4 functions and existing Studio components. Confine new authoring controls to SceneBuilder and integration to view selection, shared monitor, draft transfer and compound row controls. SB-D2 §§4,7 and plan_studio.md §§4–6.

- Keep Set draft and status while switching views. Cancel Learn and exit Pads on Builder entry. Reuse the single real monitor, existing source catalog and cache-only MilkDrop. Keep Stop, Return and deliberate manual overlay off accessible during performance. Label on-air audition, final hold, fade, active copy, suspension and actual visibility/mask separately from requests and selection.
- Provide saved picker, New with one source, editable unsaved «Глаза · 32 такта», Save, Save As, rename and delete. Keep independent tab draft, session keys, dirty prompts on source or document change, stale-base recovery, storage warning and retry. No cuts on browse/edit. Offer real banks only with unavailable reasons, exact portrait options, all geometry, no FX/Scanlines/Vignette, camera inherit/hide. Show copy semantics and current-source dependencies.
- Draw proportional timeline with ruler, ticks, playhead, fit and bounded scroll zoom, selectable list for tiny spans, total and whole bars. Show elapsed spans [0,16), [16,24), [24,32) as bars 1–16, 17–24, 25–32. Show live amber and selected mint with text. Add, repeat, select, edit, move by scoped drag or arrows and delete. Block invalid pending fields. Explicit «В эфир — фрагмент» and «В эфир — вся сцена» use private rehearsal. Lock conflicting actions and preserve Return on exit.
- Insert clean saved copy into named current nonstale Set draft, offering new draft if absent. Keep unrelated dirty rows, select appended copy, never save or launch implicitly. Both editors show title, source, count and derived duration. Preserve external controls, movement, deep duplicate, delete and inbound links. Block flattening and forbidden parent edits. Open embedded copy detached, replace explicitly in stopped draft only after rechecking destination. Keep one authored pad. Document scene, fragment, Set, live risk, return and copy in Russian.

Vitest **SB-T1,2,7,12** extend composition and setlist tests for draft switching, stale source/destination and replace safety. **sb-builder.mjs** covers T2–5,7–8,12. Capture 1440×900, 1280×720, 1024 wide and 390×680 with keyboard, drag, repeat, remove, 186 bars, zoom, long names, invalid fields, rejection/retry and no browsing cut. Verify save/reopen, rename, copy, delete and stale refusal. Insert twice into a dirty Set, switch Sets, mutate original, reload saved Set, duplicate in both editors and replace once. Assert zero shared nested references and zero unrelated changes. Exercise single/all, early Return, teardown, camera veto, Stop, Set switch and simulated MIDI across A16/B1, suppressed in Builder and rehearsal, functioning again in Pads. Compare legacy replay and original records.

## Acceptance mapping
IDs below abbreviate SB-T. Keep thresholds from tests_scene_builder.md §2 with §1's T1 correction. Lead records manual observations and sends the screenshots for user review.

| Requirement | Steps | Evidence |
| --- | --- | --- |
| B1 authoring, persistence, responsive timeline | §§1,5 | T1–3,12 · sb-data, sb-builder |
| B2 useful choices, actual portrait, geometry, camera | §§2–5 | T4–6,11 · sb-looks, sb-render, sb-builder |
| B3 deliberate audition, one position and reuse | §§1–2,4–5 | T6–10,12 · sb-clock, sb-render, sb-builder |
| C1 zero and C2 monotone elapsed | §§2,4 | T6,9,10 · traces across entry, trust changes and end |
| C3 veto and C4 post expiry | §§4–5 | T5,11 · opacity, storage, final pixels |
| C5 typed overlays and C6 stock path | §§2–4 | T4,11 · guard, invalidation and throw restoration |
| C7 suspension and C8 detached duplicate | §§1–2,5 | T7,8,12 · Take after link replacement and legacy stepping |
| C9 rejected collection | §1 | T2,12 · originals, POST and arm counts |

### §6 Final isolated verification
Lead repeats gates and relevant probe runs at final integrated SHA, then `npm run build` as bundle check. Preserve SB-T IDs and exact witnesses. Verify legacy originals against scratchpad/studio/draft-ui-4 and replay Studio-8 plus one prior Set with unchanged positions. Use existing Studio perf runner and plan_studio.md §7 thresholds for comparable cold/warm distributions, 60/30 Hz, first decode and late frames. Report outliers explicitly. Verify no extra canvas, device request or editor mutation. Submit traces, logs and shots to independent tester for evidence-only review. Give the user representative desktop/mobile and program screenshots plus Russian instructions. Pilot §7 file, analysis, playlist and control regressions map to T3–10 and T12. Record playback and performance evidence only where measured. No fresh physical hardware or long-session certification.

## Gate record
Lead fills statuses with actual evidence paths, SHA, commands and exit codes where applicable. Record skipped creative stages as out of scope in evidence, never infer PASS.

| Stage | Status | Reviewer | Evidence | Waiver |
| --- | --- | --- | --- | --- |
| S2 skeptic and pick | PASS | architecture-skeptic, lead | challenge_scene_builder.md §4, STATE SB-PICK | — |
| S3 spike and user | N/A | lead | Existing scene controls, no requested technical spike | — |
| S4 coverage | PASS | test-architect | tests_scene_builder.md §3 | — |
| S5 CP1 | PASS | lead | §§1–4, sb-render-2, sb-capture-1 | — |
| S5 CP2 | PASS | lead | §5, builder-f047f31, sb-builder-full3, pads-f047f31 | — |
| S6 gates and AV QA | PASS | lead, tester | agents/tester/test_report_studio_builder.md §2 at 8b65afc, SB-T1–12. scratchpad/studio/builder-f047f31, lint, types, 1831 tests and build exit 0. ST-T16 remains open separately. | — |
| S7 user | N/A | lead | Software scope and Tier S updates to existing controls, share real screenshots | — |

### §6a · Isolated playback recording

In parallel with SB1.4, prepare an ignored probe only. Consume the public §1–2 APIs to play the same eyes example over two.wav with the existing recorder, without native or product edits. Capture one real MP4 and timing evidence, and verify a small, importable demonstration Set with the eyes and VS3 Wisp. Use the existing safe presets and stage FX on the Wisp row. The lead runs this on the integrated tree. No extra product code or merge. No audio in git.

sb-capture-1 on render-94873ec staged web tree, exit 0, validated import at docs/Studio-64.json. Recorded H264 + AAC 1280×720 50.28s with two.wav at 174 BPM. Entries in seconds 0 / 22.016 / 32.999 / 43.965. Sent proof excerpt Eyes-Wisp.mp4. Decoded timestamps show two intervals over 40 ms at first Wisp transition (89 and 147 ms at 44.04/44.19 s, capture-pts). Follow up cold and repeat with sb-wisp.mjs.

Lead compared three transitions at a252594 with sb-wisp.mjs, 720p recording, from SLIT VISION II via own/crossfade. sb-wisp-1 and sb-wisp-plain (PLAIN=1) both exit 0. Prepared before entry, Wisp took 74.8 / 3.3 / 1.9 ms for first frames on the compound rows and 80.5 / 3.5 / 2.8 ms on plain rows. First-entry interval 83.3 ms in both. Warm entries still have occasional later 33 ms frames during the fade. Separate hardening issue. This probe establishes similarity for this path, not a universal performance bound.
