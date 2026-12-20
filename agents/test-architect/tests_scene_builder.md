## TL;DR

Variant A is tested as one saved compound row with ordered fragments and copy-on-insert semantics. The matrix has 12 targeted cases: 5 automated, 4 browser probes, and 3 manual visual/playback checks. It covers B1–B3 and skeptic findings C1–C9 without claiming hardware behavior.

## Freshness

2026-12-20 · Matrix derived from `thoughts/spec_scene_builder.md` §§1–3, `agents/system-designer/design_scene_builder.md` §§2,4–7 rev2, `agents/architecture-skeptic/challenge_scene_builder.md` §§1,4, and `agents/research/research_donor_scene_builder.md` §§1–6. Lead pick: SB-D2 Variant A. Physical camera/audio/MIDI hardware is unknown and excluded.

## §1 Strategy

Use pure unit/contract tests for the bounded Score/Fragment model, validation, span selection, transient patch restoration and copy identity. Use browser probes against an integrated Vite app for storage, launch, replay, camera demand and legacy compatibility. Use manual visual review for actual photo/Phaser/grid readability, honest labels and camera framing. Fixtures are isolated saved originals plus `scratchpad/liveframes/slit-dual-drop-check/two.wav`; no real devices are requested. Commands use the integrated web worktree and must export `ROOT`, `WT`, `PORT`, and `OUT` before invoking a probe.

## §2 Matrix

```yaml
- req: B1
  test: SB-T1
  layer: contract
  fixture: saved SLIT VISION II Score (16 photo, 8 Phaser+grid, 8 photo)
  bad_input: empty name, zero bars, sparse fragments, or parent bars not equal to fragment sum
  expected: validation rejects the whole Score with fragment index and preserves the last valid draft
  command: cd web && npm test -- src/composition.test.ts -t SB-T1
  threshold: 0 accepted malformed Scores; 1 valid 32-bar Score accepted
  owner: frontend-coder
- req: B1
  test: SB-T2
  layer: browser
  fixture: isolated composition library with one saved 32-bar Score
  bad_input: reload after Save As, rename, delete, or duplicate with a stale draft
  expected: save/reopen/rename/copy work by stable composition ID; stale mutation is blocked and original remains unchanged
  command: cd web && ROOT="$PWD/.." WT="$PWD/.." PORT=5187 OUT="$PWD/../scratchpad/scene-builder/sb-data" node "$WT/scratchpad/studio-check/sb-data.mjs"
  threshold: 4/4 lifecycle assertions; 0 source mutations
  owner: lead
- req: B1
  test: SB-T3
  layer: visual
  fixture: actual SLIT VISION II stage and existing geometry controls
  bad_input: selecting or reordering a fragment while the stage is playing
  expected: timeline shows spans 0–16/16–24/24–32, total 32 bars, active fragment, useful controls only, and selection does not cut output
  command: manual Chrome review at 1280px and 390px; save screenshots under scratchpad/scene-builder/sb-t3/
  threshold: 2 widths reviewed; 0 implicit cuts; all labels readable
  owner: user
- req: B2
  test: SB-T4
  layer: contract
  fixture: VS2, VS3, MilkDrop, SLIT VISION II source documents
  bad_input: unsupported preset/mask/effect combination or unknown nested fragment field
  expected: only applicable controls enumerate; invalid choice is unavailable with a visible reason and cannot launch
  command: cd web && npm test -- src/composition.test.ts src/presetNode.test.ts -t SB-T4
  threshold: 4 sources inspected; 0 fictitious MilkDrop internals exposed
  owner: frontend-coder
- req: B2
  test: SB-T5
  layer: browser
  fixture: configured fake camera frame and cleared camera input
  bad_input: fragment camera hide/show while no camera is ready; selecting a fragment in the editor
  expected: editor makes no capture call; playback hides or inherits only at the active fragment, missing input does not block, and manual preference restores after exit
  command: cd web && ROOT="$PWD/.." WT="$PWD/.." PORT=5188 OUT="$PWD/../scratchpad/scene-builder/sb-render" node "$WT/scratchpad/studio-check/sb-render.mjs"
  threshold: 0 automatic getUserMedia calls; 2 visibility transitions; 1 restoration
  owner: lead
- req: B3
  test: SB-T6
  layer: integration
  fixture: Score 16 photo → 8 Phaser+grid → 8 photo, including two.wav drop fixture
  bad_input: browse, Stop, or re-enter mid-phrase; same source repeated consecutively
  expected: explicit audition plays ordered spans, starts Phaser on authored entry without waiting for a drop, photo is clean on return, and no catch-up or preset churn occurs
  command: cd web && npm test -- src/director.test.ts src/composition.test.ts -t SB-T6
  threshold: 3 ordered spans; 0 implicit cuts; 0 extra parent advances
  owner: frontend-coder
- req: B3
  test: SB-T7
  layer: browser
  fixture: saved Score inserted into an independently dirty Studio Set
  bad_input: rename/delete source composition or switch selected Set after insertion
  expected: Insert copy adds one compound row by value, keeps destination edits, and later source/Set changes cannot alter the inserted sequence
  command: cd web && ROOT="$PWD/.." WT="$PWD/.." PORT=5189 OUT="$PWD/../scratchpad/scene-builder/sb-builder" node "$WT/scratchpad/studio-check/sb-builder.mjs"
  threshold: 1 copied row; 0 shared object identities; 0 unrelated row changes
  owner: lead
- req: B3
  test: SB-T8
  layer: manual
  fixture: running integrated app with existing Set and 4×16 MIDI map
  bad_input: Stop, Return, Set switch, and MIDI launch during or after private audition
  expected: output label distinguishes audition from on-air; Return is always visible; Stop resumes current playlist shot; old Set/MIDI behavior remains intact
  command: cd web && ROOT="$PWD/.." WT="$PWD/.." PORT=5189 OUT="$PWD/../scratchpad/scene-builder/sb-builder" node "$WT/scratchpad/studio-check/sb-builder.mjs"
  threshold: 4 transport actions; 0 data loss; 0 device prompts
  owner: lead
- req: C1
  test: SB-T9
  layer: integration
  fixture: same-source entry and cross-source fade into a compound row
  bad_input: entry begins on a partial bar or late frame tries to catch up multiple fragments
  expected: first fragment starts at phase zero, elapsed is monotone, and each late frame selects only one current half-open span
  command: cd web && npm test -- src/director.test.ts -t SB-T9
  threshold: 0 phase regressions; 0 multi-advance updates
  owner: frontend-coder
- req: C2
  test: SB-T10
  layer: integration
  fixture: two.wav with a simulated downbeat/trust reset during the 32-bar Score
  bad_input: beat offset or clock reset rewinds elapsed or truncates a fragment
  expected: elapsed carries forward once at fallback rate, remains monotone, and completion occurs at the single total-bars threshold
  command: cd web && npm test -- src/director.test.ts -t SB-T10
  threshold: 100% nondecreasing elapsed samples; 1 parent completion
  owner: frontend-coder
- req: C3,C4,C5,C6
  test: SB-T11
  layer: integration
  fixture: active camera frame, photo fragment, typed preset patch, and reused Live frame
  bad_input: camera unavailable, expired dropAt, unknown/event/resource patch key, or draw throwing after transient write
  expected: camera follows inherit/hide without capture changes; photo expires dropAt; invalid patch is rejected atomically; finally restores values, rests, native fields and cached frame; no live processing changes
  command: cd web && ROOT="$PWD/.." WT="$PWD/.." PORT=5188 OUT="$PWD/../scratchpad/scene-builder/sb-render" node "$WT/scratchpad/studio-check/sb-render.mjs"
  threshold: 0 leaked fields; 0 invalid writes; 0 delayed photo flash tails
  owner: frontend-coder
- req: C7,C8,C9
  test: SB-T12
  layer: contract
  fixture: active compound cue, deep-copy insertion, malformed local/mirror composition collection
  bad_input: active object disappears, copied row retains inbound ID, or mirror hydration contains one invalid entry
  expected: position suspends and awaits explicit Take; copy strips inbound ID and remains independent; invalid hydration preserves prior accepted collection and blocks shared writes
  command: cd web && npm test -- src/director.test.ts src/setlist.test.ts src/library.test.ts -t SB-T12
  threshold: 3/3 safeguards; 0 accepted malformed collections
  owner: frontend-coder
```

## §3 Coverage

| Requirement | Coverage | Tests / witness |
|---|---|---|
| B1 authoring, persistence, timeline | covered | SB-T1–T3, SB-T7, SB-T12; `sb-data.mjs`, `sb-builder.mjs`, manual visual review |
| B2 treatments and camera | covered | SB-T4–T5, SB-T11; `sb-render.mjs`, manual review |
| B3 audition, replay, reuse | covered | SB-T6–T8, SB-T12; `sb-clock.mjs`, `sb-builder.mjs`, manual rehearsal |
| C1–C2 clock | covered | SB-T9–T10; director tests and `sb-clock.mjs` |
| C3–C6 rendering safeguards | covered | SB-T4–T5, SB-T11; `sb-render.mjs` |
| C7–C9 identity and hydration | covered | SB-T2, SB-T7, SB-T12; `sb-data.mjs`, `sb-builder.mjs` |

All plan steps SB1.1–SB1.4 and SB2.1 map to test IDs. Verdict: **COVERED**. Hardware remains unknown and out of scope.
