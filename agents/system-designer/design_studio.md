## TL;DR
- Recommend A. Keep one unsaved Set in memory. Block Studio replacement of the performing Set. Save a copy to keep editing during a show.
- Reuse the real canvas as the program monitor and the existing cached stills for selection. Only explicit rehearsal takes a draft row live.
- Resolve Take and MIDI pads against the running Set in authored order. One bank selector, one MIDI input owner, one route into Director.

## Freshness
ST-D2, 2026-12-20, aa660ab (web baseline 86aec0d). Requirements from thoughts/spec_studio.md §§1–3 and thoughts/spec_veejay_wizard.md §§1,5–7. Facts from agents/research/research_donor_studio.md §§1–5 (ST-R), agents/research/research_live_controls.md §§3–5, agents/research/research_set_automation.md §§1–5 and agents/research/_adhoc/midi_scene_launch_2026-12-20.md §§1–4. Rev 2 incorporates agents/architecture-skeptic/challenge_studio.md §§1–3. Visual references in scratchpad/studio/before/03-Set-Start-4-1280.png and scratchpad/liveframes/live-editor-ui-2/1280-01-editor-L.png. All contracts below are proposals.

## §1 Constraints
R1–4 govern the control surfaces. Both variants share §§3–6. Keep Vite, React, TypeScript, Web Audio, WebGL2, MediaRecorder and the existing Set document. No donor copy or dependencies. Existing transition assets cover this scope (gl-transitions 2.0.0 MIT). ST-R §5 found no matching donor Studio. Keep one analysis clock, one stage and the current camera, flash and REC chain. No detector, art, device startup or output protocol changes.

## §2 Variant A — Save while stopped, copy while running (M)
Under web/src, ui/Studio.tsx owns view and draft. Reuse field controls from ui/SetList.tsx, ui/BarLength.tsx and stills from editor/Library.tsx. Keep pure draft operations beside setlist.ts. ui/Overlay.tsx and app.ts own workspace visibility, program and input policy. Extend the existing midi.ts and ui/Midi.tsx. Keep library.ts as the only writer. Keep director.ts as the only playback scheduler.

```mermaid
flowchart LR
  Catalog --> Draft
  Draft -->|validated save| Library
  Library -->|saved Set| Arm
  Arm --> Director
  Draft -->|explicit rehearsal| Director
  MIDI --> Take
  ProgramControls --> Take
  Take --> Director
  Audio --> Analysis --> Director
  Director --> Stage --> Canvas --> REC
  Canvas --> Program
  TileCache --> Catalog
```

Studio cannot replace the running Set. Permit append and replacement at another index. Disable blocked commands with «Сначала остановите сет или сохраните копию». Preserve the exact armed Set and cue objects on unrelated writes. Keep existing library rearm. Verify queue and elapsed time across unrelated Set and MIDI saves. Quick Set remains a separate live editing surface, including 186 and intentional live edits. Never display it concurrently. Revalidate the draft on return and invalidate pending direct commands if a live edit removed or replaced their target.

### Variant B — Save new versions during performance (L)
Same files and UI, plus a pinned runtime snapshot in app.ts. Arm captures a detached Set once. All progress, jumps, quick controls and filtering reference that pinned version until Stop or explicit fresh Start. A Save replaces the library version and leaves the pinned version running. Mark changed versions in both views and keep the old ordered rows visible for Take. Protect deletion while live.

```mermaid
flowchart LR
  Draft -->|save| Library
  Library -->|start only| Pinned
  Pinned --> Director
  Pinned --> Pads --> Director
  Pinned --> Status
```

Additional contract for B only is `Pinned = {source: SetList, running: SetList}` with save rebinding the source reference. Risk grows at every consumer of the live index and when the same name denotes different pad maps. Both designs leave desktop hosting and future control windows free to use explicit program commands.

## §3 Authoring and persistence (R2, rev 2)
- Library readiness is `loading | ready | failed`. Publish ready only after mirror resolution, database load, final Set parsing and MIDI reload. A valid empty first run counts as ready. Partial failure stays closed with a visible reason and reload action. Guard the UI and the command boundary for Set writes, Start, rehearsal, direct Take, MIDI Learn/unbind and new pad/bank routing until ready. Do not create a draft from provisional records. Ignore early commands without replay. Stop, exit and ordinary playback remain available.
- `Draft = {base: SetList | null, value: SetList, keys: number[], selected: number | null, dirty: boolean}`. Base is the exact library object at open. New starts empty, with a unique suggested name. Keep draft cues separate from base. Mint session-only row keys, move them with rows and address selection, drag source and callbacks by key. Discard stale commands. Do not assign persisted cue IDs for UI use. Distinguish duplicate Set names by position.
- Opening or switching never arms. Close to show retains the draft in this tab with a dirty indicator on re-entry. Switching drafts, resetting or creating while dirty offers Save, Discard or Cancel. Warn before page unload while dirty. Resolve base by identity on every save and launch. If missing or replaced while closed, allow only Reload or Save As for a dirty draft. A clean draft reloads on re-selection. All Set writes replace changed objects immutably.
- Derive a read-only list of saved, non-trashed scene documents independent of live view/group filters. Filter by name locally. Tile selection updates only the catalog choice. Give each tile a distinct Add action that appends and selects a row, repeatable without losing search. Offer a scene-specific preset list from that row's document, with an explicit default and missing-value labels. Keep names and IDs intact.
- Move by handle or labeled up/down. Reuse insertIndex, adjustForSource and reorder, including no-op drops. Keep focus on the moved row. Use setlist duplicate, targetDrop and deletion semantics in ST-R §1. Select the copy after duplicate, next or previous after removal. Warn with inbound link count before clearing. Display links by current number and name. Preserve the existing authoring rules for text, analysis, mask, effects, transitions, file time, exact positive integral bars (including 186) and Hold. Keep invalid edits visible and prevent submission or switching rows until corrected or cancelled.
- Save only by explicit command. Check name after trimming, reject new collisions, permit unchanged legacy names. Validate the candidate Set using the boot parser and its current scene availability predicate. Reject any omission, changed link, invalid value or dropped authored field with a row-specific reason. Retain unavailable linked rows. Block a lossy unlinked save until repaired or removed. Never synthesize IDs for validation. Save As appends. Save replaces only the original index. Make one setSets call preserving every unrelated object. Rebind to the accepted library reference on success.
- For setSets and setMidi, serialize and persist the immutable candidate locally before publishing it to any consumer. Return an explicit success or error. Only on success replace library state and, for MIDI, the dispatch map. Keep normal success-side mirror and notification behavior. On serialization, quota or storage failure preserve old references, map and draft. Show the reason, end Learn without binding and permit explicit retry. No notification, rearm or mirror of the rejected candidate, including on a later unrelated save. Local success does not establish mirror success. No new storage keys or schema migration.

## §4 Program contract (R3, rev 2)
`start(saved: SetList)`, `stop()`, `take(saved: SetList, row: Cue)`, `rehearse(row: Cue)` and `returnToPlaylist()` are distinct intents. Expose rejection reasons in Russian. No command is an effect of rendering, selection, saving, reconnection or changing bank.

```mermaid
stateDiagram-v2
  Playlist --> LiveSet: Start
  LiveSet --> Playlist: Stop
  LiveSet --> LiveSet: Take or advance
  Playlist --> Rehearsal: Explicit live audition
  Rehearsal --> Playlist: Return or exit
```

- Start a clean, saved, current Set only while disarmed. Show the exact name, first playable position and skipped/missing material before Start. Reject zero playable rows and unresolved requested presets on playable rows, with a repair message. Use armSet once, never combine Start with jump. Stop disarms, cancels queued takes and restores ordinary autopilot. Keep existing manual recovery through Next and Previous. Offer Stop even while editing a different draft. Show the existing quick Set strip's next-bar action distinctly from immediate Take.
- The live Take button resolves a clean draft's selected authored position into the exact armed Set object and cue. A separate live pad view always uses that armed Set. Reject stale references, absent or quarantined scenes, unresolved named presets, invalid positions, the active row (unless suspended), and inputs during fresh entry. Never fall back by scene ID, name or filtered ordinal.
- For each requested preset use one document-only resolver matching playback's first preset-capable node. Compare saved and effective working documents, including unsaved edits. Require the same scene, target node identity and type, and named preset definition. Reject missing or substituted targets with a repair message. Validate every playable row for Studio Start, the chosen row for rehearsal and each direct Take path. Check before accepting and again before the queued command can change the shot. On mismatch cancel with no entry or preset write. Do not instantiate Live for validation. Parameter differences alone do not invalidate a target. Preserve existing automatic and quick-menu playback semantics.
- Use immediate jump semantics on the next Director update, with an explicit manual reason distinct from file timecode. Accept one pending manual Take. Consume it once before file jumps, drop or timer. Replace any older quantized request on acceptance, advance the file crossing cursor even on a suppressed edge. Reject Take with feedback while a step or Take is pending. A later Next/Previous supersedes a pending Take. Clear pending steps, takes and jumps on disarm, including Stop and fresh arm. Invalidate pending commands whose targets disappear on rearm. Avoid a second advance in the same frame. Keep existing fade interruption and same-scene behavior.
- «Репетировать в эфире» requires ordinary playlist, valid selected row, no recording and no pending entry. Explain before launch that this changes live output and may change the working preset as in Set playback. Arm a private one-row copy with Hold, no timecode or drop link. Keep cue treatment and force a rehearsal-only automation lock after entry. No persisted Set, new index, auto-step, preset cycling or global Hold edit. Guard library rearm from displacing rehearsal. Disable editing and performance commands until Return. Keep audio and camera reacting.
- Use the ordinary cue entry path once, except for analysis and text. Read these switches as temporary in-memory overrides during rehearsal. Leave underlying settings untouched and bypass persistent setters. On exit discard the overrides. «Вернуться к автопилоту» disarms, releases cue mask/FX and resumes the ordinary playlist from the current shot. Do this even on early exit, invalidation or Studio teardown. Do not auto-save the working scene. No promise of restoring a previous preset, timer, transition or audio position. Preserve the pre-existing manual lock.

## §5 Workspace, program and preview (R1–3, rev 2)
- «Студия» stays visible on the ordinary toolbar alongside the quick Set command. Give Studio its own visible state outside setPanel/setScreen. Enter from normal mode only. Close transient menus, cancel Learn and transfer focus. Hide and inert ordinary chrome including bottom shortcuts. Do not call Hold, restart audio, request access or change playlist filters. Back to show restores prior focus. Escape consumes one layer at a time, starting with Learn, then popup/dialog, rehearsal, then workspace. Ignore global stage shortcuts, including synthetic ones, while in Studio. Preserve native field editing, Tab, button activation and visible focus. Scope row drag separately from audio file drops.
- At 1280×720 or larger use a fixed-height command row above three joined graphite panes. Left ~260 px searchable two-column real scene stills with names below. Center flexible, upper area the full uncropped program canvas fitted to its source aspect. Beneath it show current Set/position, elapsed or Hold, next actual wait/target, queue, drop and manual takeover via cueStatus. Keep Start or Stop and recovery close to the monitor. Lower area scrolls authored rows with aligned tabular numbers, scene, variant and duration. Right ~300 px selected still and scrollable row inspector, switchable to Pads. Use existing compact Russian typography, quiet separators and clearly labeled controls. Mint fill and «Выбрано» for selection. Amber marker and «В эфире» for program. Distinguish queued targets by arrow and number. Never infer program from draft order. No hover-only actions.
- At ~1024 px combine library, inspector and Pads in a switchable side pane. Keep the monitor and list in view. On smaller widths use a compact monitor and single pane tabs including rows, wrapping toolbar with measured height, scrollable content and persistent exit. Long names truncate with full accessible names. Check 1440×900, 1280×720, 1024 and 390×680, including focus, overlays and return to ordinary controls.
- Fit the existing canvas with CSS only. Keep drawing size policy independent of monitor bounds and unchanged during REC. Reuse Still and tiles for visible IDs and selected row, including invalidation and disposal. Label «Снимок сцены» with preset name separate. A base image cannot claim to show the row treatment. Show honest pending, busy and unavailable states. No hover animation or synchronous readback. Retain context loss handling.
- Studio uses cached MilkDrop stills only. Dispose any prior hover and in-progress bake before enabling Studio scheduling. Skip MilkDrop work in both requests and dispatch, including inherited queued jobs. Leave deferred jobs eligible for the normal editor after exit. Show «Снимок MilkDrop отложен» when uncached. Do not gate on a previous frame's scene ID.
- Cache reads remain free of new work. Gate both new requests (including compilation) and bake draws while hidden, recording or over budget. Apply the late-frame test to actual program draws in the active output mode, e.g. 1.2 times the frame period gives 20 ms at 60 Hz and 40 ms at 30 Hz. Admit at most one new scene ID per eligible frame. Prioritize the selected still then visible IDs. Skip offscreen backlog and preserve deferred feedback. Verify cold and warm program distributions and selected-still completion at both rates.

## §6 Pads and MIDI (R4, rev 2)
- Extend existing target union and parser with note-only `{kind:'pad', index: number}` (0–15) and `{kind:'bank', index: number}` (0–3). Reject malformed or mismatched new records independently. Preserve key, parameter and CC bindings. Reuse library.midi / setMidi, current input owner and its test seam. No permission before «Подключить MIDI». No default mappings.
- Build the dispatch map from the complete validated collection on initial load and each reload. Collapse identical new pairs. Check every new pair against all distinct pairs before excluding any. Disable every new record sharing its input tuple with another target or its target with another tuple, independent of order. Preserve legacy dispatch and relative ordering. Show disabled conflicts and allow explicit removal. No automatic rebind or storage rewrite on load. Learn must consider disabled conflicts too.
- Session bank starts at A. Show mutually exclusive A 1–16, B 17–32, C 33–48, D 49–64 in Studio and a compact live selector with the Set controls. Change bank by click or mapped note only. Never launch from a bank change. Label the 4×4 grid left-to-right, top-to-bottom with position, scene/variant, binding or empty, active and queued status. Resolve zero-based authored index as 16 × bank + pad at press time. Preserve holes. Longer Sets retain normal playback beyond 64. Show the performing Set name, even with another draft open. Without a running Set allow Learn but no launch.
- Take by explicit grid press or learned pad only in ordinary performance or Studio Pads mode. Suppress launch during recovery, rehearsal, other editors, modal prompts, Learn, form editing or hidden page. Check actual focus for MIDI. Never replay rejected inputs on exit. Keep legacy controls in their established contexts. Bank and pad dispatch bypass synthetic keydown. Require a valid three-byte Note On with channel and positive velocity. Ignore malformed bytes, Note Off, zero velocity and CC for launch.
- Show «Назначить» and «Отвязать» separately from launch, with a Learn prompt naming the target and current tuple. Capture one compatible message exclusively. During Learn do not execute any bindings. Never silently replace a tuple or target involving pads or banks in either direction. Show both assignments on conflict and require explicit unbind before retry. Same pair is idempotent. Preserve legacy-only conflict handling. Keep shared kind/channel/number identity across ports. Escape, close, mode change or disconnect cancels Learn without saving. Detach stale handlers on rescan and check current port identity and connected state at delivery. Reconnect restores mappings without firing anything.

## §7 Verification and research gaps
- Exercise both surfaces in an isolated Vite root and fresh Chrome profile with separate /__marks and blocked device access. Use thoughts/spec_studio.md §3, docs/Studio-8.json and the approved local two.wav. Check visible portrait and a real drop swap, then manual recovery, Take and ordinary return. Demonstrate synthetic notes for 1, 16, 17 and 64 on a separate 64-position test Set, including an unavailable earlier row and repeated variants. Verify no Learn transmission, ghost launches, unexpected edits, duplicate advance or program change from browsing. Give Russian instructions covering draft loss on reload, live rehearsal effects, bank numbering and Note Repeat off.
- Preserve pilot §7.1–3 audio, analysis, playlist and controls. Compare drop timing, cold and warm frame intervals, billed work and visual responsiveness with Studio closed/open. Check camera composite and playable recording (§7.4), frame modes (§7.5), lint, typecheck and tests (§7.6). Physical latency, 30-minute rig performance and controller behavior require separate evidence. Lead owns execution and judgment.
- ST-R §3 leaves cold shared GL bake costs and 30 fps starvation unmeasured. If cold bakes compromise playback, prioritize the selected still, defer remaining requests and expose pending state. Verify actual thumbnails, especially before assuming all cached images are available. ST-R §1 does not establish end-to-end mirror acknowledgement. Report local success only.

## §8 Comparison
| Criterion | A | B |
|---|---|---|
| R1, R3 and R4 | Single program order in both views | Both views must distinguish two orders |
| R2 live write | Save a copy, or stop to replace | Replace while old version continues |
| Main risk | Stale draft after separate quick edits | Version drift across all Set consumers |
| Effort | M | L |

## §9 Recommendation
Choose A. One immutable source reference plus session row keys keeps the playing order understandable, preserves the existing quick menu and avoids introducing persisted identity into legacy automation.

## §10 Decision needed
Lead picks A or B. A includes ordinary playlist return from explicit live rehearsal, base-scene stills and a Studio-only guard against replacing the running Set.

## Skeptic response
ST-D2 accepts C1–C9. Checks below are for the lead. No execution or gate judgment here.

| ID | Disposition | Independent check |
|---|---|---|
| C1 | Accept §3. Persist before publishing. | Throw on Set and MIDI writes. Check identity, dispatch, next mirror payload and explicit retry. |
| C2 | Accept §5. Studio skips uncached MilkDrop. | Enter with a started bake. Fade into and out of MilkDrop. No MilkDrop tile draws in Studio. Resume in editor. |
| C3 | Accept §3. Gate on complete hydration. | Delay mirror and database separately, replace index zero and simulate partial failure. No early writes, arm or replay. |
| C4 | Accept §6. Exclude ambiguous new mappings. | Reverse pad/bank, pad/key and duplicate-target order. Equal pairs fire once. Legacy action survives. |
| C5 | Accept §4. Match saved and working preset targets. | Replace or remove an unsaved node. Try Start, rehearsal, row and pad Take. Check unchanged switches and preset writes. |
| C6 | Accept §5. Budget requests and draws by mode. | No new compile requests under REC. Verify selected completion at 30 and 60 Hz. |
| C7 | Accept §3. Apply boot availability rules. | Remove scene before Save. Linked row remains, lossy unlinked write fails. |
| C8 | Accept §4. Disarm clears manual requests. | Step then Stop, step then Take and reverse orders before one update. Verify one winner and reason. |
| C9 | Accept §4. Transient rehearsal switches only. | Compare stored settings before and during rehearsal, then reload and verify ordinary values. |
