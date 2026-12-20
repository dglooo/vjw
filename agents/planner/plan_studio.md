## TL;DR
Build the Russian Studio over the current program in six steps. Keep the quick menu live.
Two independent foundations can start together. Merge one at a time, then proceed serially.
The lead checks each integration and runs the complete isolated Studio rehearsal before independent review.

## Freshness
ST-P, 2026-12-20, source `71f5326`. Requirements in `thoughts/spec_studio.md` §§1–3 and `thoughts/spec_veejay_wizard.md` §§1,5–7. Paths and reuse from `agents/research/research_donor_studio.md` §§1–5 (ST-R). T1–17 refer to `agents/test-architect/tests_studio.md` §§1–2, C1–9 to `agents/architecture-skeptic/challenge_studio.md` §§1,4.

## Chosen variant
Lead picked A on 2026-12-20 in STATE, ST-PICK. Follow `agents/system-designer/design_studio.md` §§2–7 rev 2 (ST-D2) and Skeptic response. One tab draft, one performing Set, explicit rehearsal, four software banks. No schema migration, dependencies, donor copies, art, DSP or output changes.

## Checkpoints
For each demo run `npm run dev` from isolated web/ and play the approved WAV.

- CP1 after S1.1–2 freezes readiness, accepted local writes, preset matching and Director arbitration. Use quick Set to start a saved sequence, see the audio-reactive program, queue and stop without a stray step.
- CP2 after S2.1–3 freezes program commands, preview admission and session draft identity. Open «Студия», arrange and save, rehearse, return, start and close while the Set keeps playing.
- CP3 after S3.1 freezes mapping validation, shared bank and authored Take. Learn one simulated pad, change bank and see the intended live position in both views.

## Steps
One frontend-coder per step in a fresh worktree with web/node_modules linked. Only S1.1 and S1.2 may overlap. Keep their files and tests disjoint. Merge S1.1 then S1.2. Later steps depend on the previous integrated step. Paths below start at web/src unless qualified. Ask graphify before reading source. Write tests alongside changes. For regressions hand failing cases to lead before fixing. Commit on the worktree branch. Leave STATE, INDEX and gate judgment to lead.

For every step the coder supplies the named isolated browser check under `$WT/scratchpad/studio-check/`. Lead runs the gates and that check per integrated SHA from web/, recording command, exit, logs and shots under a fresh `$OUT`. Use exported absolute `ROOT` (main tree), `WT` (step tree), `OUT` and a free localhost `PORT`. Set `step` to the script stem. Keep worktrees available for final reruns.

```sh
npm run lint && npm run typecheck && npm test
node "$WT/scratchpad/studio-check/$step.mjs"
```

Use integrated code in a disposable Vite root with its own /__marks, fresh Chrome profile and origin. Block real device access before boot, use synthetic ports and camera. Never contact the operator server or touch personal files. Use `$ROOT/docs/Studio-8.json` and `$ROOT/scratchpad/liveframes/slit-dual-drop-check/two.wav` read-only. Never commit audio or evidence.

### §1 [x] S1.1 · Readiness and safe writes

Lead integrated 8770acf + cdce51c. Logs in scratchpad/studio/writer-red (5 negatives), writer-da2d5a2 (TS18046), writer-cdce51c (gates, exit 0, 1765 tests), writer-ui-1 (writer.mjs exit 0, first failure retained all references, retry succeeded).
Invoke the `ponytail` skill (full) before writing code. Independent. ST-R §§1,4 and ST-D2 §3. Own `library.ts`, `ui/SetList.tsx`, `midi.ts`, `ui/Midi.tsx` and only necessary startup or arm guards in `app.ts`.

Publish loading, ready or failed only through the library lifecycle. Wait for mirror, database, availability-aware parsing and MIDI reload. Distinguish first run from read failure. Guard writes, Learn, unbind and Start at UI and command boundaries. Show failure and reload in Russian. Never replay early input. Keep exit, ordinary playback and Stop.

Validate Studio candidates with the boot parser and availability predicate. Reject lossy changes with row reasons. Keep linked unavailable rows. Never mint IDs to pass validation. Preserve quick edits. Serialize and persist immutable Set and MIDI candidates before publication. Return success or error. Only success may change references, dispatch, quick-delete armed index, rearm, notify or mirror. Preserve unrelated objects and queued time. Failed Learn ends unbound to the new input. Show failure and allow explicit retry. Promise only local success.

Vitest T6–8 in `library.test.ts`, `midi.test.ts` cover linked/unlinked scene loss, serialization and quota throws, unchanged map, index, references and later mirror payload, retry, delayed stages with replaced index zero and failed hydration. **writer.mjs** delays load, checks disabled quick Start and Learn, then tries a failed quick deletion during playback and a successful retry.

### §2 [x] S1.2 · Director and document lookup

Lead integrated 841d293 + 5b289b9. See scratchpad/studio/director-red (2 reproduced failures), director-5b289b9 (gates and build exit 0, 1776 tests), director-ui-1 (director.mjs exit 0, single manual transition and Stop cleared pending work).
Invoke the `ponytail` skill (full) before writing code. Independent. ST-R §§2–3 and ST-D2 §4. Own `director.ts`, `gl/live.ts` and an adjacent pure resolver if needed. No app, library or UI changes.

Provide immediate manual Take by exact playable cue identity, checked at request and just before entry. Reject missing, fresh-entry, active unless suspended, or pending step/Take. Acceptance replaces quantized jump. Consume once before file, drop and timer. Advance the file cursor even on suppressed edges. Distinguish manual reason from timecode. Later Next/Previous supersedes Take. Disarm and fresh arm clear all pending commands. Rearm drops replaced targets. Preserve automatic, quick grid, fade and same-scene semantics. Supply pre-entry validation for guarded fresh Start and rehearsal too.

Share playback's first preset-capable node lookup without constructing Live. Compare scene, node identity/type and named definition across saved and effective working docs. Allow parameter-only changes. Vitest T9–10 in `director.test.ts` cover replaced nodes before and after queuing, Stop/step/Take permutations, stale rearm, same-frame edges, one winner and reason. **director.mjs** uses isolated Vite imports to exercise one manual win against a simultaneous timed edge, then Stop with pending work.

### §3 [x] S2.1 · Program commands

Lead integrated 7d7097d + 38ca69a. See scratchpad/studio/program-38ca69a (gates exit 0, 1783 tests), program-ui-1 (program.mjs exit 0, seven observed states, no writes to stored switches). The early frame captures a fade. Visual acceptance uses the settled workspace later.

**Changed during implementation:** Director uses a dedicated rehearsal lock. The text renderer reads a temporary value from the store and Set validation reuses the exported cue check.
Invoke the `ponytail` skill (full) before writing code. Requires CP1. ST-R §§2–3 and ST-D2 §§3–4. In `app.ts`, `director.ts` and a focused command helper as needed, expose Start, Stop, Take, rehearsal and Return with Russian reasons and current program status.

Gate launches on readiness. Start only disarmed with current clean saved identity, playable material and validated presets on every playable cue. Arm once without jump. Route row and pad Takes by exact running Set and authored cue. Reject holes, quarantine, stale or invalid references. Recheck effective targets before shot mutation. Stop disarms and restores playlist. Preserve Next/Previous and existing quick controls.

Allow explicit rehearsal from playlist only with valid row, no REC or pending entry. Arm a private Hold copy without file/drop routing, preserving treatment. Enter once, lock automation including preset cycling, isolate from rearm. No persistent index, Hold, text or analysis changes. Apply transient switches in memory. Return, invalidation, early exit and teardown clear overrides, release mask/FX and resume playlist from current shot with previous manual lock. No scene autosave or rewind.

Vitest T8–11 in `app.test.ts` and `director.test.ts` check early calls, every preset path, mutation before entry, zero rejected switches or writes, pending cancellation, rearm, lock and stored switches during rehearsal, teardown and reload. **program.mjs** exercises the real loaded stage via Vite imports, one deliberate rehearsal and return with changing audio, then Start and Stop. Compare settings before, during and after reload.

### §4 [x] S2.2 · Workspace, program and real stills

Lead integrated dbe2f9e + 9dc71f3. scratchpad/studio/workspace-9dc71f3 gates and build exit 0, 1786 tests. workspace-ui-2 verifies one live canvas, unchanged switches, focus return, responsive labels and 8 cached stills. perf-smoke-1 exit 0, cold billed p95 2.0/2.5 ms at 60/30 Hz. One 33.3 ms interval in the short 60 Hz recording negative check. Full T16 pending.

**Changed during implementation:** Compact grid rows now fit their thumbnails and captions, checked after visual inspection. Tablet tab state reflects the visible pane.
Invoke the `ponytail` skill (full) before writing code. Requires S2.1. ST-R §§2–3 and ST-D2 §5. Add `ui/Studio.tsx` and scoped CSS. Wire `ui/Overlay.tsx`, `app.ts`, `editor/tiles.ts` and reuse Still from `editor/Library.tsx` with read-only selection.

Place «Студия» by quick Set. Enter only from normal mode outside Hold-producing panels. Close popups, cancel Learn, make ordinary chrome inert including shortcuts, move focus and restore on exit. Escape dismisses Learn, dialog, rehearsal, workspace one at a time. Suppress global and synthetic shortcuts while retaining native typing, buttons and Tab. No changes to audio, Hold, filters or permission. Fit the single real canvas with CSS and cleanup. Never resize REC. Show program status from cueStatus with elapsed/Hold, actual next wait, queue, drop and manual reason. Keep Stop and recovery near the monitor.

Use joined graphite panes, compact Russian labels and quiet dividers. At ≥1280 px use a command row, ~260 px searchable two-column catalog of saved non-trashed scenes, flexible uncropped monitor over rows and ~300 px inspector. At 1024 switch side panes. At 390×680 wrap and measure toolbar, keep exit and compact monitor visible, switch scrollable panels. Use visible focus, full accessible names and no hover-only actions. Local search and selection never cut. Label «Снимок сцены» separately from preset. Show pending, busy, missing and «Снимок MilkDrop отложен».

Dispose earlier hover and bake on entry. Use cache-only MilkDrop even for inherited jobs and fades. Restore editor scheduling on exit. Gate both requests including compilation and draws when hidden, recording or late by actual program intervals (20/40 ms at 60/30 Hz). Admit ≤1 new ID per eligible frame, selected before visible, no offscreen backlog. Preserve cache reads, invalidation and context loss handling.

Vitest T15–16 in `editor/tiles.test.ts` cover started and queued MilkDrop, avoidance, disposal, resume, priority, budget and 30 Hz progress. **workspace.mjs** checks T1–2, T15–17 by role and accessible name at all four widths, including real portrait, keyboard return, unchanged stage and quick menu. Supply final **studio-perf.mjs** for §7.

### §5 [x] S2.3 · Editable sequence and live controls

Lead integrated 55b8cab + 918ce5f. scratchpad/studio/draft-918ce5f lint, types, 1788 tests and build exit 0. draft-ui-4 passed four widths, manual Hold creation, 186, drag, reorder, conflict recovery and copy during play. draft-ui-3 full WAV at a378661 (prior to caption spacing) transitioned at 18.352 and 44.880 s on drops and 29.403 and 40.435 s on timers, at most three recorded light admissions. Studio-8 was imported in a new profile and three prior Sets also round-tripped separately.

**Changed during implementation:** New Studio rows default to Hold for manual operators. CSS sizes the mobile monitor relative to available space, preserving controls under warnings.
Invoke the `ponytail` skill (full) before writing code. Requires S2.2. ST-R §1 and ST-D2 §§2–5. Extend `setlist.ts`, `ui/Studio.tsx` and share row controls with `ui/SetList.tsx`. Reuse BarLength and editor DnD helpers.

Keep one ready-only tab draft with exact base, detached value, session keys, selected key and dirty state. New starts empty with unique suggestion. Distinguish duplicate names by position. Retain on Close, indicate dirty and warn on unload. Offer Save, Discard or Cancel before replacement. Recheck base on return, save and launch. Stale dirty drafts permit Reload or Save As only. Reload clean on reselection. Trim names, reject new collisions, preserve legacy names. Save once to original index, append for Save As, rebind only after acceptance. Block replacing the performing Set with «Сначала остановите сет или сохраните копию». Leave quick live edits intact.

Separate selection from repeatable Add. Move by scoped handle or labeled arrows, retain focus, ignore stale keys. Select duplicate or neighbor after removal. Keep drop links by existing helpers and confirm inbound count before clearing. Show current link number and name. Preserve scene-specific default, missing and named presets, exact bars including 186, Hold, timecode, transition, mask, effects, text, analysis and drop target. Keep invalid edits visible until corrected or cancelled. Block row switch and submission meanwhile.

Use aligned position, scene, variant and duration. Mark mint «Выбрано», amber «В эфире» and queued arrow with number from actual program identity. Show Start name, first playable position and skips. Immediate Take requires clean selected armed row. Keep next-bar action distinct. Warn «Репетировать в эфире» changes output and may change working preset. Disable edits and performance until «Вернуться к автопилоту». Explain return resumes playlist from current shot. Keep Stop available during unrelated edits.

Vitest T5–6 in `setlist.test.ts` cover duplicate names, stale key after move, no-op, selection, links, dirty conflicts, copy safety and lossless round trip. **draft.mjs** checks T1–4, T17 from empty to Save/reopen, duplicate, drag and keyboard move, invalid input, quick edit conflict, rehearsal, Return, dirty copy during playback, Take and Stop. Compare running identity, elapsed and queue on unrelated writes.

### §6 [x] S3.1 · Banks, Learn and performance

Lead integrated a3a0b9a + c43a57e. scratchpad/studio/pads-c43a57e gates and build exit 0, 1794 tests. pads-ui-1 exit 0 on synthetic ports for A1, A16, B1, D16, conflict, focused fields, disabled and disconnected paths. Camera and recording check remains in §7.

**Changed during implementation:** The old C7e fixture dispatched legacy CC during Learn. The new exclusive Learn contract now asserts that it is silent, then verifies all four existing parameter writes and their exact targets outside Learn.
Invoke the `ponytail` skill (full) before writing code. Requires CP2. ST-R §4 and ST-D2 §6. Extend `midi.ts`, `ui/Midi.tsx`, `ui/Studio.tsx` and compact selector in `ui/SetList.tsx`. Reuse the single input owner and S2.1. Supply concise Russian instructions at repo `docs/Studio.md` including opt-in import, draft loss on reload, live rehearsal effects, return, copy, pad numbering, Learn, conflicts and Note Repeat off.

Accept note-only pad 0–15 and bank 0–3. On load/reload check the full collection before exclusions, collapse identical pairs and disable every new pair conflicting by tuple or target. Preserve legacy key, param, CC and ordering. No rewrite on load. Show disabled conflicts and both assignments. Require explicit «Отвязать» before conflicting «Назначить» in either direction. Learn names target and tuple, consumes one compatible message exclusively and suppresses dispatch. Same pair is idempotent. Cancel on Escape, close, mode change and disconnect. No defaults or permission before «Подключить MIDI». Detach stale handlers. Verify current connected port on delivery. Share tuples across ports. No reconnect launches.

Share session A–D across both selectors. Show ranges and performing name even over another draft. Bank changes never launch. Grid 4×4 reads left to right then top to bottom, with authored number, scene, variant, binding, empty, active and queued states. Resolve 16 × bank + pad at press, preserve holes and normal playback beyond 64. Allow Learn without running Set. Only explicit grid or valid three-byte positive Note On can Take. Bypass keydown. Require ready, armed and ordinary performance or Studio Pads. Suppress in recovery, rehearsal, other editors, prompts, Learn, actual form focus and hidden page without replay.

Vitest T7–9, T12–14 in `midi.test.ts` and command tests cover reversed and chained conflicts, bad indices/bytes, CC, Note Off, velocity zero, stale ports, failed persistence, focus, cancellation, banks and unavailable cues. **pads.mjs** checks T13–14 with fake access, visible roles, Learn, all four banks, disconnect and same notes across views. Supply integrated **studio.mjs** for §7.

## Acceptance mapping
| Requirement | Steps and checkpoint | Tests |
|---|---|---|
| R1 workspace | S2.2–3, S3.1 · CP2–3 | T1–2, T15–17 |
| R2 sequence | S1.1, S2.3 · CP1–2 | T3, T5–8 |
| R3 output | S1.2, S2.1–3, S3.1 · CP1–3 | T2–4, T8–11, T15–17 |
| R4 MIDI | S1.1–2, S2.1, S3.1 · CP3 | T7–10, T12–14 |

### §7 Final isolated rehearsal
On the final integrated SHA, lead repeats all gates, then the same runner command above with `step=studio` (S3.1 WT) and `step=studio-perf` (S2.2 WT) in separate fresh environments. Use the matrix thresholds. Record fixtures, SHA, commands, exit codes, actual counts, raw traces and shots. Independent tester reviews runner evidence only. Lead decides gates. No hardware claims.

1. T1–4, T17. Compare `scratchpad/studio/before/03-Set-Start-4-1280.png` with quick controls. Capture 1440×900, 1280×720, 1024-wide and 390×680. Use real button, textbox, dialog and tab roles as applicable. Check keyboard activation, focus return, long names, missing rows, disabled states, no clipped actions, ordinary controls after exit and no second stage. Give shots to the user for visual assessment.
2. T2–4, T5–11. Import «Импульс · 8 сцен» alongside an existing Set. Verify 8/8 rows and nominal 96 bars after save/reopen. Show a real portrait. Browse and edit without cuts. Rehearse and return once. Start saved Set with two.wav. Compare both audio drop switches to before/ traces. Separately test Next, Previous, Take, Stop while pending, no follow-up entry and ordinary playlist recovery. Check ≤3 flash onsets/s. Check camera composite with synthetic feed, fixed REC size and playable recording with sound and picture.
3. T12–14. Demonstrate explicit learned pad movement on Studio-8. Separately use a temporary 64-position Set with an earlier linked unavailable row and repeated variants. Show A1=1, A16=16, B1=17, D16=64, including C label and zero bank-only launches. Repeat conflict, hidden, stale port and editing negatives.
4. T15–16. Compare closed/open at 1.00×, cold and warm, 60/30 Hz, hidden, REC, offscreen queue, selected completion and MilkDrop fades. Record billed p95 ≤5 ms and zero late frames in 60 s per measured run at 20/40 ms thresholds. Report cold spikes separately and retain full distributions. No admissions during REC, hidden or over budget. No Studio MilkDrop bakes.

Pilot §7.1–3 use file, analysis, playlist and control checks above. §7.4 uses recorded playback, §7.5 frame checks, §7.6 gates. Physical USB, MIDI, venue latency and 30-minute rig stability remain unverified by these checks.

## Gate record
| Stage | Status | Reviewer | Evidence | Waiver |
|---|---|---|---|---|
| S2 skeptic | PASS | architecture-skeptic | agents/architecture-skeptic/challenge_studio.md §4, all nine addressed in ST-D2 | — |
| S3 spike + user | N/A | lead | ST-PICK, operator controls only, no technical spike requested | — |
| S4 coverage | PASS | test-architect | agents/test-architect/tests_studio.md §3 all six steps covered | — |
| S6 gates | PASS | lead | scratchpad/studio/builder-f047f31, lint, tsc, 1831 Vitest + build exit 0 | — |
| S6 AV QA | FAIL | tester, lead | agents/tester/test_report_studio_builder.md §3, scratchpad/studio/perf-final/studio-perf.json at 8b65afc. T16 strict late-frame threshold missed. T1–15 and T17 passed. | — |
| S7 user | N/A | lead | ST-PICK, no new scene art. T17 operator evidence reviewed separately | — |

### §8 S2.3 follow-up · T16 regression
Invoke the `ponytail` skill (full) before writing code. The existing program clock and editor must share a frame budget. In scratchpad/studio/perf-draft-10s at a3a0b9a (same web as 612d5c5), the 60 Hz rehearsal recorded 14 late intervals in 10 seconds with the warm editor vs zero closed. Investigate 4 Hz Studio work, compare the same users' flows with real controls and fix the measured bottleneck. Preserve immediate operator feedback and the complete editor. Lead runs probes and gates. Only Studio UI changes and a narrow ignored profiler are permitted in this correction.

### S3.1 completion
Lead recorded studio-record-1 at 5640389. studio.mjs exit 0, recording fixed at 1280×720 with synthetic overlay and decoded audio and video, four scene changes and a cancelled pending command. pads-toolbar-red demonstrated Learn suppression remaining after popover close. 3cccd72 corrects this and passes 1794 tests and build plus pads-ui-2 (after-close bank D pad 1 selected position 49).

### §8 measurements

At 82b9bcb with 17f85d9 integrated, profile-17f85d9 ran lint, types, 1804 tests and build with exit 0. profile-a1 on 1390448 compared unmodified / bypass unchanged fields / unmodified with Workspace p95 11.1 / 8.3 / 11.3 ms. The fix scopes clock subscription to the monitor and tempo to the header. Under scratchpad/studio/, perf-fixed-10s (SECONDS_PER_RUN=10 studio-perf.mjs, exit 0) measured 0 late intervals in all ten samples. At 60 Hz closed/cold/warm billed p95 was 1.4/1.9/1.4 ms. At 30 Hz it was 2.4/4.5/2.4 ms. draft-profile (draft.mjs) verified queue, copy, switching, and 4 widths, exit 0. The optional instrumentation at profile-a2 failed on a probe-local variable. Retest separately. Full minutes remain pending.

Instrumentation follow-up: profile-a3 (3a3a51d with 7c85c99 staged) distinguished 39 monitor updates from zero unintended editor/field updates. Workspace p95 0.9 and 1 ms. One 100 ms interval without a monitor commit, non-gating profiler. The row selection and queued Take assertions passed. profile.mjs exit 0.

T16 long repeat at 8f7bbd6. FULL=1 studio-perf.mjs exit 0 in perf-profile-long, measured on master before SB1.4. Closed, cold and warm at 60 Hz each 3601 frames with zero late, billed p95 1.3/1.5/1.5 ms. At 30 Hz, 1/2/2 late over 1800/1800/1798 frames at p95 2.3/2.5/2.3 ms. Optional short recording check at 60 Hz logged a 33.2 ms start interval. No blocked, offscreen or MilkDrop tile draws or late-frame admissions. T16 strict zero-late target missed here, repeat on final tree.

### §9 Studio integration with timed rows

At a252594 reran the older browser cases from web under ROOT/.claude/worktrees/studio-capture/scratchpad/studio-check/regress/ with the new render signature. cp1-workspace exposed a stale selector from before adding the + buttons. Targeted the third scene button in the next row and retained the label non-overlap assertion. cp1-workspace-b passed all four sizes with the current program canvas. cp1-pads passed 1/16/17/64 and after Learn exit 49. cp1-record passed four changes, 219 synthetic camera frames, 216 decoded video and 159 audio frames and Stop while pending. FULL=1 cp1-draft-full replay triggered on 18.352 s/44.880 s drops and 29.397 s/40.435 s timers with a maximum of three admissions. All four corrected probes exited 0.
