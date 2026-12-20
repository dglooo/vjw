## TL;DR

Variant A is verified as one draft editor over the existing stage and Director. Contract tests protect immutable saves, readiness, effective preset lookup, pending-command cleanup and MIDI conflict filtering; isolated Chrome proves the real Russian workflow and Studio-8 theater. C1–C9 each have a targeted negative case.

## Freshness

2026-12-20, matrix mode. Source baseline `aa660ab`; lead-picked Studio A from `agents/system-designer/design_studio.md` §§2–7 rev 2, recheck `agents/architecture-skeptic/challenge_studio.md` §§1,4. Requirements `thoughts/spec_studio.md` §§1–3. No execution or PASS claim.

## §1 Strategy

Use pure unit/contract tests for draft operations, Set validation, storage publication, Director intent ordering and MIDI collection validation. Use existing Vitest seams in `setlist.test.ts`, `library.test.ts`, `director.test.ts`, `midi.test.ts` and `editor/tiles.test.ts`; add focused tests beside the owning module. Use a fresh isolated Chrome profile and the real stage for layout, focus, preview labels, rehearsal, Set start/stop, audio drop and pad movement. Fixture: `docs/Studio-8.json`, real cached scene documents, and `scratchpad/liveframes/slit-dual-drop-check/two.wav`; do not write personal storage or commit audio. Real theater means the visible canvas and Director path, not a mocked second renderer. Browser groups must run at 1440x900, 1280x720, 1024 and 390x680; use 1/16/17/64 as authored pad positions. Performance uses cold and warm tile queues at 60 and 30 Hz, with REC and hidden/visible states. User manually judges visual credibility, Russian clarity and no-cut browsing; lead runs gates and records evidence.

## §2 Matrix

```yaml
- req: R1
  test: T1
  layer: browser
  fixture: scratchpad/studio/before/03-Set-Start-4-1280.png
  bad_input: open Studio from a tile click or leave ordinary hotkeys active
  expected: Studio opens as its own state without cutting/arming/restarting audio; Escape closes one layer at a time and returns focus to show
  command: ROOT=$PWD WT=$PWD OUT=$PWD/scratchpad/studio-matrix/t1 PORT=5631 node "$WT/scratchpad/studio-check/studio.mjs"
  threshold: 0 stage cuts; 4 viewport sizes; focus visible on every return
  owner: lead
- req: R1,R3
  test: T2
  layer: browser
  fixture: docs/Studio-8.json
  bad_input: browse, search or select rows while the ordinary playlist is live
  expected: program monitor remains the real canvas and unchanged; selected/queued/on-air labels are distinct; no second renderer or unintended Take
  command: ROOT=$PWD WT=$PWD OUT=$PWD/scratchpad/studio-matrix/t2 PORT=5631 node "$WT/scratchpad/studio-check/studio.mjs"
  threshold: 0 unintended stage transitions; 0 duplicate renderer owners
  owner: lead
- req: R2,R3
  test: T3
  layer: browser
  fixture: docs/Studio-8.json
  bad_input: import a Set with 8 rows, select a row, then click a library tile without explicit rehearsal
  expected: add/repeat/reorder/duplicate/remove and Save/Reopen preserve authored order and fields; tile selection never cuts; explicit rehearsal changes output and Return restores playlist
  command: ROOT=$PWD WT=$PWD OUT=$PWD/scratchpad/studio-matrix/t3 PORT=5631 node "$WT/scratchpad/studio-check/studio.mjs"
  threshold: 8/8 rows round-trip; 0 silent field loss; rehearsal entry and return each occur once
  owner: lead
- req: R3
  test: T4
  layer: browser
  fixture: scratchpad/liveframes/slit-dual-drop-check/two.wav
  bad_input: start Studio-8 with the two-drop fixture and issue Stop during a queued Take
  expected: visible Start/Stop, progress, next target, drop and manual reason; drop advances through the real stage; Stop cancels pending work and restores autopilot
  command: ROOT=$PWD WT=$PWD OUT=$PWD/scratchpad/studio-matrix/t4 PORT=5631 node "$WT/scratchpad/studio-check/studio.mjs"
  threshold: both recorded drops observed; 0 post-Stop queued entry; flash <= 3 onsets/s
  owner: lead
- req: R2
  test: T5
  layer: unit
  fixture: in-memory SetList with duplicate names, Hold and 186 bars
  bad_input: move/duplicate/remove by array index after another row moved
  expected: session keys follow rows; focus and links resolve by key; Hold and exact positive 186 survive round-trip
  command: cd web && npm test -- src/setlist.test.ts
  threshold: all targeted assertions pass; 0 stale-index mutations
  owner: frontend-coder
- req: R2,C7
  test: T6
  layer: contract
  fixture: linked and unlinked rows with one unavailable scene
  bad_input: save a lossy unlinked draft after removing its scene
  expected: boot availability predicate rejects with row reason; linked unavailable row is retained; no synthesized cue ID
  command: cd web && npm test -- src/library.test.ts src/setlist.test.ts
  threshold: failed candidate leaves old Set and draft references identical
  owner: frontend-coder
- req: R2,C1
  test: T7
  layer: contract
  fixture: quota/serialization failure fake storage for Set and MIDI writes
  bad_input: local write throws after candidate construction, then unrelated save occurs
  expected: old library, dispatch map, armed index and mirror payload remain unchanged; error is visible and explicit retry works
  command: cd web && npm test -- src/library.test.ts src/midi.test.ts
  threshold: 0 publication/notification/rearm on failed write
  owner: frontend-coder
- req: R2,C3
  test: T8
  layer: contract
  fixture: delayed mirror plus delayed database with differing index-zero Set
  bad_input: issue Save, Start, rehearsal or Learn before hydration completes
  expected: commands are rejected without replay; ready is published only after all sources resolve; partial failure stays closed with reason
  command: cd web && npm test -- src/library.test.ts
  threshold: 0 early writes, arms or replayed commands
  owner: frontend-coder
- req: R3,C5
  test: T9
  layer: contract
  fixture: saved preset document plus divergent unsaved working node
  bad_input: remove or replace the named preset target before Start, rehearsal and row/pad Take
  expected: same document resolver rejects before entry with no switch or preset write; unchanged target succeeds
  command: cd web && npm test -- src/director.test.ts
  threshold: 0 invalid entries and 0 extra preset writes
  owner: frontend-coder
- req: R3,C8
  test: T10
  layer: unit
  fixture: Director with active row and one pending Next/Take
  bad_input: issue Next then Stop, Stop then Next, and Next then Take before update
  expected: disarm clears all pending commands; conflicting Take is rejected or explicitly replaces; one cue reason and one switch maximum
  command: cd web && npm test -- src/director.test.ts
  threshold: 0 post-Stop entry; <=1 accepted command per update
  owner: frontend-coder
- req: R3,C9
  test: T11
  layer: contract
  fixture: isolated profile with temporary rehearsal text/analysis switches
  bad_input: reload or tear down during rehearsal
  expected: persistent settings are unchanged during and after rehearsal; ordinary playlist values return on exit
  command: cd web && npm test -- src/app.test.ts
  threshold: 0 rehearsal writes to persistent setters
  owner: frontend-coder
- req: R4,C4
  test: T12
  layer: unit
  fixture: MIDI records for pad/bank, pad/key, reversed order and identical pairs
  bad_input: ambiguous records share input tuple or target; malformed index outside 0..15/0..3
  expected: ambiguous new mappings disabled and shown; equal pairs collapse to one; legacy key/CC mapping survives; no auto-rebind
  command: cd web && npm test -- src/midi.test.ts
  threshold: 0 ambiguous launches; 0 malformed records accepted
  owner: frontend-coder
- req: R4
  test: T13
  layer: browser
  fixture: docs/Studio-8.json plus synthetic MIDI seam
  bad_input: send notes before Connect MIDI, while Learn is active, and with invalid targets
  expected: no permission/request before user action; Learn is deliberate; invalid/conflicting targets give feedback and do not launch
  command: ROOT=$PWD WT=$PWD OUT=$PWD/scratchpad/studio-matrix/t13 PORT=5631 node "$WT/scratchpad/studio-check/studio.mjs"
  threshold: 0 surprise launches; 0 device calls before Connect
  owner: lead
- req: R4
  test: T14
  layer: browser
  fixture: docs/Studio-8.json
  bad_input: select software banks A-D and trigger the same physical note layout
  expected: authored positions map exactly: A1=1, A16=16, B1=17, D16=64; bank change alone never launches
  command: ROOT=$PWD WT=$PWD OUT=$PWD/scratchpad/studio-matrix/t14 PORT=5631 node "$WT/scratchpad/studio-check/studio.mjs"
  threshold: 4 bank labels and 4 exact positions; 0 off-by-one launches
  owner: lead
- req: R1,R3,C2
  test: T15
  layer: integration
  fixture: cached and uncached MilkDrop documents
  bad_input: start/continue a cold tile bake while Studio is visible or the stage is in REC/fade
  expected: prior work is disposed, no MilkDrop tile draw/request overlaps active Studio output, uncached item shows deferred label and editor resumes afterward
  command: cd web && npm test -- src/editor/tiles.test.ts
  threshold: 0 overlapping draws; 0 new requests while hidden/REC/over budget
  owner: frontend-coder
- req: R1,R3,C6
  test: T16
  layer: performance
  fixture: cached scene IDs plus one cold selected still
  bad_input: admit offscreen backlog during 60 Hz REC and 30 Hz ordinary output
  expected: selected still is prioritized, at most one new scene ID per eligible frame, cold/warm program remains within mode budget
  command: ROOT=$PWD WT=$PWD OUT=$PWD/scratchpad/studio-matrix/t16 PORT=5631 node "$WT/scratchpad/studio-check/studio-perf.mjs"
  threshold: billed p95 <= 5 ms; late threshold <=20 ms at 60 Hz and <=40 ms at 30 Hz; 0 late frames in 60 s at 1.00x
  owner: lead
- req: R1,R3
  test: T17
  layer: manual
  fixture: scratchpad/studio/before/03-Set-Start-4-1280.png and real stage
  bad_input: inspect at 1440x900, 1280x720, 1024 and 390x680 with long Russian names, unavailable row and focus traversal
  expected: monitor remains useful, controls reachable, no hover-only action, labels distinguish snapshot/preset/selected/on-air, ordinary show remains usable after Close
  command: manual Chrome checklist attached to T1–T4 evidence
  threshold: 4/4 viewports with no clipped primary action; user visual review required
  owner: user
```

## §3 Coverage

Coverage review against `agents/planner/plan_studio.md` §§1–7 (ST-P, `71f5326`). All six implementation steps have matrix IDs; no acceptance requirement is missing. Browser command templates mean absolute exported variables from `web/`: `ROOT` is the main tree, `WT` is the step worktree, `OUT` is a fresh evidence directory, and `PORT` is the isolated Vite port. The final UI observation T17 belongs to the lead (non-creative software verification), not an independent creative gate.

| requirement / risk | plan step | matrix coverage | verdict |
|---|---|---|---|
| R1 workspace, focus, responsive layout | S2.2, S2.3 | T1, T2, T15, T17 | COVERED |
| R2 authoring, persistence, lossless fields | S1.1, S2.3 | T3, T5, T6, T7, T8, T17 | COVERED |
| R3 program, rehearsal, drops, recovery | S1.2, S2.1–2.3, S3.1 | T2–T4, T8–T11, T15–T17 | COVERED |
| R4 MIDI pads, banks, Learn | S1.1, S2.1, S3.1 | T12–T14, T17 | COVERED |
| C1 failed Set/MIDI write publication | S1.1 | T7 | COVERED |
| C2 MilkDrop bake exclusion/disposal | S2.2 | T15 | COVERED |
| C3 readiness and delayed boot | S1.1, S2.1 | T8 | COVERED |
| C4 persisted MIDI conflicts | S3.1 | T12, T13 | COVERED |
| C5 effective working preset target | S1.2, S2.1 | T9 | COVERED |
| C6 compile/draw budget at 30/60 Hz | S2.2 | T15, T16 | COVERED |
| C7 availability-aware lossy validation | S1.1, S2.3 | T6 | COVERED |
| C8 pending step/Take crossing Stop | S1.2, S2.1 | T4, T10 | COVERED |
| C9 rehearsal settings on teardown/reload | S2.1 | T11 | COVERED |
| real theater: Studio-8, two.wav, visible canvas | S2.1–2.3, S3.1 | T2–T4, T17 | COVERED |
| authored positions 1/16/17/64 | S3.1 | T14 | COVERED |
| physical MIDI device, venue latency, hardware RGB | out of scope | none | UNKNOWN (explicitly unverified) |

Step-level check: S1.1 → T6–8; S1.2 → T9–10; S2.1 → T4, T8–11; S2.2 → T1–2, T15–17; S2.3 → T3, T5–6, T17; S3.1 → T12–14. The plan's final §7 runner combines these IDs but does not expand acceptance beyond this matrix.

**Verdict: COVERED** for the software acceptance scope; physical hardware remains UNKNOWN by specification.
